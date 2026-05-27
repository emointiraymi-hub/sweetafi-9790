import { db } from "../database";
import * as schema from "../database/schema";
import { eq } from "drizzle-orm";
import { encrypt, decrypt } from "./crypto";

const ENCRYPTED_KEYS = [
  "x_api_key",
  "x_api_secret",
  "x_access_token",
  "x_access_secret",
  "openai_api_key",
];

export async function getSetting(key: string): Promise<string | null> {
  const [row] = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, key));
  if (!row) return null;
  if (ENCRYPTED_KEYS.includes(key)) {
    try {
      return await decrypt(row.value);
    } catch {
      return row.value;
    }
  }
  return row.value;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const stored = ENCRYPTED_KEYS.includes(key) ? await encrypt(value) : value;
  const existing = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, key));
  if (existing.length > 0) {
    await db
      .update(schema.settings)
      .set({ value: stored, updatedAt: new Date() })
      .where(eq(schema.settings.key, key));
  } else {
    await db.insert(schema.settings).values({ key, value: stored });
  }
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const rows = await db.select().from(schema.settings);
  const result: Record<string, string> = {};
  for (const row of rows) {
    if (ENCRYPTED_KEYS.includes(row.key)) {
      result[row.key] = row.value ? "****" : "";
    } else {
      result[row.key] = row.value;
    }
  }
  return result;
}
