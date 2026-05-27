import { Hono } from "hono";
import { getAllSettings, getSetting, setSetting } from "../lib/settings";
import { verifyXCredentials } from "../lib/twitter";

export const settings = new Hono()
  .get("/", async (c) => {
    const data = await getAllSettings();
    return c.json({ settings: data }, 200);
  })
  .post("/", async (c) => {
    const body = await c.req.json<Record<string, string>>();
    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined && value !== null) {
        await setSetting(key, String(value));
      }
    }
    return c.json({ success: true }, 200);
  })
  .post("/verify-x", async (c) => {
    const result = await verifyXCredentials();
    return c.json(result, 200);
  });
