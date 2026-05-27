import { Hono } from "hono";
import { db } from "../database";
import * as schema from "../database/schema";
import { crawlAllSources } from "../lib/rss";
import { eq } from "drizzle-orm";

export const crawl = new Hono()
  .post("/", async (c) => {
    const results = await crawlAllSources();
    let totalNew = 0;
    const logs: any[] = [];

    for (const { brand, items, error } of results) {
      if (error) {
        await db.insert(schema.crawlLogs).values({
          source: brand,
          itemsFound: 0,
          itemsNew: 0,
          status: "error",
          errorMessage: error,
        });
        logs.push({ brand, status: "error", error });
        continue;
      }

      let newCount = 0;
      for (const item of items) {
        // Check if already exists by source URL
        const existing = await db
          .select()
          .from(schema.products)
          .where(eq(schema.products.sourceUrl, item.link));
        if (existing.length > 0) continue;

        await db.insert(schema.products).values({
          name: item.title.slice(0, 200),
          brand,
          releaseDate: item.pubDate
            ? new Date(item.pubDate).toLocaleDateString("ja-JP")
            : null,
          imageUrl: item.imageUrl || null,
          sourceUrl: item.link,
          description: item.description || null,
          status: "pending",
        });
        newCount++;
        totalNew++;
      }

      await db.insert(schema.crawlLogs).values({
        source: brand,
        itemsFound: items.length,
        itemsNew: newCount,
        status: "ok",
      });
      logs.push({ brand, found: items.length, new: newCount, status: "ok" });
    }

    return c.json({ success: true, totalNew, logs }, 200);
  })
  .get("/logs", async (c) => {
    const logs = await db
      .select()
      .from(schema.crawlLogs)
      .orderBy(schema.crawlLogs.id);
    return c.json({ logs }, 200);
  });
