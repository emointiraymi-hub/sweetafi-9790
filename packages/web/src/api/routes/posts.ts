import { Hono } from "hono";
import { db } from "../database";
import * as schema from "../database/schema";
import { eq, desc } from "drizzle-orm";
import { postTweet } from "../lib/twitter";

export const posts = new Hono()
  .get("/", async (c) => {
    const status = c.req.query("status");
    const rows = await db
      .select({
        post: schema.posts,
        product: schema.products,
      })
      .from(schema.posts)
      .leftJoin(schema.products, eq(schema.posts.productId, schema.products.id))
      .orderBy(desc(schema.posts.createdAt));
    const filtered = status
      ? rows.filter((r) => r.post.status === status)
      : rows;
    return c.json({ posts: filtered }, 200);
  })
  .get("/:id", async (c) => {
    const id = parseInt(c.req.param("id"));
    const [row] = await db
      .select({
        post: schema.posts,
        product: schema.products,
      })
      .from(schema.posts)
      .leftJoin(schema.products, eq(schema.posts.productId, schema.products.id))
      .where(eq(schema.posts.id, id));
    if (!row) return c.json({ error: "Not found" }, 404);
    return c.json({ post: row }, 200);
  })
  .patch("/:id", async (c) => {
    const id = parseInt(c.req.param("id"));
    const body = await c.req.json<{
      text?: string;
      scheduledAt?: string;
      status?: string;
    }>();
    const update: any = {};
    if (body.text !== undefined) update.text = body.text;
    if (body.scheduledAt !== undefined)
      update.scheduledAt = new Date(body.scheduledAt);
    if (body.status !== undefined) update.status = body.status;
    await db.update(schema.posts).set(update).where(eq(schema.posts.id, id));
    return c.json({ success: true }, 200);
  })
  // Manually post to X
  .post("/:id/post", async (c) => {
    const id = parseInt(c.req.param("id"));
    const [row] = await db
      .select()
      .from(schema.posts)
      .where(eq(schema.posts.id, id));
    if (!row) return c.json({ error: "Not found" }, 404);
    if (!row.text) return c.json({ error: "投稿文が空です" }, 400);

    try {
      const result = await postTweet(row.text);
      await db
        .update(schema.posts)
        .set({
          status: "posted",
          postedAt: new Date(),
          xPostId: result.id,
          errorMessage: null,
        })
        .where(eq(schema.posts.id, id));
      return c.json({ success: true, xPostId: result.id }, 200);
    } catch (e) {
      await db
        .update(schema.posts)
        .set({ status: "error", errorMessage: String(e) })
        .where(eq(schema.posts.id, id));
      return c.json({ error: String(e) }, 500);
    }
  })
  .delete("/:id", async (c) => {
    const id = parseInt(c.req.param("id"));
    await db.delete(schema.posts).where(eq(schema.posts.id, id));
    return c.json({ success: true }, 200);
  });
