import { getSetting } from "./settings";

// X (Twitter) API v2 posting via OAuth 1.0a
// Using simple HMAC-SHA1 signing

async function hmacSha1(key: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    encoder.encode(message)
  );
  return Buffer.from(signature).toString("base64");
}

function percentEncode(str: string): string {
  return encodeURIComponent(str)
    .replace(/!/g, "%21")
    .replace(/'/g, "%27")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29")
    .replace(/\*/g, "%2A");
}

async function buildOAuthHeader(
  method: string,
  url: string,
  params: Record<string, string>,
  credentials: {
    apiKey: string;
    apiSecret: string;
    accessToken: string;
    accessSecret: string;
  }
): Promise<string> {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("hex");
  const timestamp = Math.floor(Date.now() / 1000).toString();

  const oauthParams: Record<string, string> = {
    oauth_consumer_key: credentials.apiKey,
    oauth_nonce: nonce,
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: timestamp,
    oauth_token: credentials.accessToken,
    oauth_version: "1.0",
  };

  const allParams = { ...params, ...oauthParams };
  const sortedParams = Object.entries(allParams)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${percentEncode(k)}=${percentEncode(v)}`)
    .join("&");

  const baseString = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(sortedParams),
  ].join("&");

  const signingKey = `${percentEncode(credentials.apiSecret)}&${percentEncode(credentials.accessSecret)}`;
  const signature = await hmacSha1(signingKey, baseString);

  const headerParts = { ...oauthParams, oauth_signature: signature };
  const headerStr = Object.entries(headerParts)
    .map(([k, v]) => `${percentEncode(k)}="${percentEncode(v)}"`)
    .join(", ");

  return `OAuth ${headerStr}`;
}

export async function postTweet(text: string): Promise<{ id: string; text: string }> {
  const [apiKey, apiSecret, accessToken, accessSecret] = await Promise.all([
    getSetting("x_api_key"),
    getSetting("x_api_secret"),
    getSetting("x_access_token"),
    getSetting("x_access_secret"),
  ]);

  if (!apiKey || !apiSecret || !accessToken || !accessSecret) {
    throw new Error("X APIキーが設定されていません");
  }

  const url = "https://api.twitter.com/2/tweets";
  const body = JSON.stringify({ text });
  const oauthHeader = await buildOAuthHeader(
    "POST",
    url,
    {},
    { apiKey, apiSecret, accessToken, accessSecret }
  );

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: oauthHeader,
    },
    body,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`X API error: ${res.status} ${err}`);
  }

  const data = await res.json() as any;
  return { id: data.data.id, text: data.data.text };
}

export async function verifyXCredentials(): Promise<{ valid: boolean; username?: string; error?: string }> {
  const [apiKey, apiSecret, accessToken, accessSecret] = await Promise.all([
    getSetting("x_api_key"),
    getSetting("x_api_secret"),
    getSetting("x_access_token"),
    getSetting("x_access_secret"),
  ]);

  if (!apiKey || !apiSecret || !accessToken || !accessSecret) {
    return { valid: false, error: "APIキーが未設定です" };
  }

  try {
    const url = "https://api.twitter.com/2/users/me";
    const oauthHeader = await buildOAuthHeader(
      "GET",
      url,
      {},
      { apiKey, apiSecret, accessToken, accessSecret }
    );
    const res = await fetch(url, {
      headers: { Authorization: oauthHeader },
    });
    if (!res.ok) {
      const err = await res.text();
      return { valid: false, error: `認証失敗: ${res.status}` };
    }
    const data = await res.json() as any;
    return { valid: true, username: data.data?.username };
  } catch (e) {
    return { valid: false, error: String(e) };
  }
}
