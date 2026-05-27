import { Hono } from "hono";
import { db } from "../database";
import * as schema from "../database/schema";
import { crawlAllSources } from "../lib/rss";
import { generateTweetText } from "../lib/openai";
import { postTweet } from "../lib/twitter";
import { getSetting, setSetting } from "../lib/settings";
import { eq } from "drizzle-orm";

// Run full automation pipeline: crawl → generate → post
// forcePost: trueのとき auto_post_enabled設定に関係なく投稿まで実行
export async function runAutomationPipeline(forcePost = false): Promise<{
  crawled: number;
  generated: number;
  posted: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let crawled = 0;
  let generated = 0;
  let posted = 0;

  // 1. Crawl & save to DB + crawlLogs
  const crawlResults = await crawlAllSources();
  for (const { brand, items, error } of crawlResults) {
    if (error) {
      await db.insert(schema.crawlLogs).values({
        source: brand,
        itemsFound: 0,
        itemsNew: 0,
        status: "error",
        errorMessage: error,
      });
      errors.push(`Crawl ${brand}: ${error}`);
      continue;
    }

    let newCount = 0;
    for (const item of items) {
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
      crawled++;
    }

    await db.insert(schema.crawlLogs).values({
      source: brand,
      itemsFound: items.length,
      itemsNew: newCount,
      status: "ok",
    });
  }

  // 2. Generate text for ALL pending products (no limit)
  const pending = await db
    .select()
    .from(schema.products)
    .where(eq(schema.products.status, "pending"));

  for (const product of pending) {
    try {
      const text = await generateTweetText({
        name: product.name,
        brand: product.brand,
        releaseDate: product.releaseDate,
        description: product.description,
      });

      const existingPost = await db
        .select()
        .from(schema.posts)
        .where(eq(schema.posts.productId, product.id));

      if (existingPost.length === 0) {
        await db.insert(schema.posts).values({
          productId: product.id,
          text,
          status: "draft",
        });
      } else {
        await db
          .update(schema.posts)
          .set({ text, status: "draft" })
          .where(eq(schema.posts.productId, product.id));
      }

      await db
        .update(schema.products)
        .set({ status: "approved" })
        .where(eq(schema.products.id, product.id));

      generated++;
    } catch (e) {
      errors.push(`Generate ${product.name}: ${String(e)}`);
    }
  }

  // 3. Post: 「今すぐ実行」(forcePost=true) または auto_post_enabled=true のとき
  const autoPost = await getSetting("auto_post_enabled");
  if (forcePost || autoPost === "true") {
    const drafts = await db
      .select()
      .from(schema.posts)
      .where(eq(schema.posts.status, "draft"))
      .limit(1); // スパム防止のため1件/回

    for (const post of drafts) {
      if (!post.text) continue;
      try {
        const result = await postTweet(post.text);
        await db
          .update(schema.posts)
          .set({
            status: "posted",
            postedAt: new Date(),
            xPostId: result.id,
            errorMessage: null,
          })
          .where(eq(schema.posts.id, post.id));
        posted++;
      } catch (e) {
        await db
          .update(schema.posts)
          .set({ status: "error", errorMessage: String(e) })
          .where(eq(schema.posts.id, post.id));
        errors.push(`Post ${post.id}: ${String(e)}`);
      }
    }
  }

  await setSetting("last_auto_run", new Date().toISOString());
  return { crawled, generated, posted, errors };
}

export const automation = new Hono()
  // 「今すぐ実行」: 投稿まで強制実行
  .post("/run", async (c) => {
    const body = await c.req.json().catch(() => ({})) as { forcePost?: boolean };
    const result = await runAutomationPipeline(body.forcePost ?? true);
    return c.json({ success: true, ...result }, 200);
  })
  // 定期cron用: auto_post_enabled設定に従う
  .post("/run-cron", async (c) => {
    const result = await runAutomationPipeline(false);
    return c.json({ success: true, ...result }, 200);
  })
  .get("/status", async (c) => {
    const autoEnabled = await getSetting("auto_post_enabled");
    const cronInterval = await getSetting("cron_interval_hours");
    const lastRun = await getSetting("last_auto_run");

    const stats = {
      pendingProducts: await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.status, "pending"))
        .then((r) => r.length),
      draftPosts: await db
        .select()
        .from(schema.posts)
        .where(eq(schema.posts.status, "draft"))
        .then((r) => r.length),
      postedCount: await db
        .select()
        .from(schema.posts)
        .where(eq(schema.posts.status, "posted"))
        .then((r) => r.length),
    };

    return c.json(
      {
        autoEnabled: autoEnabled === "true",
        cronIntervalHours: cronInterval || "6",
        lastRun: lastRun || null,
        stats,
      },
      200
    );
  });
