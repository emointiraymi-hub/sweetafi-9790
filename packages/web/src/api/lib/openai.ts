import { getSetting } from "./settings";

async function getOpenAIKey(): Promise<string> {
  const key = await getSetting("openai_api_key");
  if (!key) throw new Error("OpenAI APIキーが設定されていません");
  return key;
}

// Generate tweet text for a product
export async function generateTweetText(product: {
  name: string;
  brand: string;
  releaseDate?: string | null;
  description?: string | null;
}): Promise<string> {
  const apiKey = await getOpenAIKey();

  const prompt = `あなたはスイーツ情報を発信するXアカウントの投稿担当です。
以下の商品情報をもとに、Xに投稿するツイートを日本語で作成してください。

ルール:
- 140文字以内
- テンポよく短い文体（体言止め・箇条書きOK）
- 絵文字を2〜3個使う
- 末尾に必ず「#PR」を付ける
- 発売日がある場合は強調する
- バズを狙うワクワク感のある表現

商品名: ${product.name}
ブランド: ${product.brand}
${product.releaseDate ? `発売日: ${product.releaseDate}` : ""}
${product.description ? `説明: ${product.description}` : ""}

ツイートのみ出力してください（説明文不要）:`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 200,
      temperature: 0.8,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI API error: ${err}`);
  }

  const data = await res.json() as any;
  return data.choices[0].message.content.trim();
}

// Process image: add SNS-friendly frame/background using OpenAI image edit
export async function processProductImage(
  imageUrl: string,
  productName: string,
  brand: string
): Promise<string> {
  const apiKey = await getOpenAIKey();

  // First, fetch the original image and convert to base64
  const imgRes = await fetch(imageUrl, {
    signal: AbortSignal.timeout(10000),
    headers: { "User-Agent": "SweetsBot/1.0" },
  });
  if (!imgRes.ok) throw new Error("画像の取得に失敗しました");

  const imgBuffer = await imgRes.arrayBuffer();
  const base64 = Buffer.from(imgBuffer).toString("base64");
  const mimeType = imgRes.headers.get("content-type") || "image/jpeg";

  // Use DALL-E to generate a styled version
  const prompt = `A beautiful SNS-ready food photography style image for "${productName}" by ${brand}. 
Warm pastel background with soft bokeh, elegant food styling, Instagram aesthetic, 
appetizing presentation, soft warm lighting. The image should look professional and 
mouth-watering for social media. Square format.`;

  const genRes = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "dall-e-3",
      prompt,
      n: 1,
      size: "1024x1024",
    }),
  });

  if (!genRes.ok) {
    const err = await genRes.text();
    throw new Error(`DALL-E API error: ${err}`);
  }

  const genData = await genRes.json() as any;
  return genData.data[0].url;
}
