import { Hono } from "hono";
import { db } from "../database";
import * as schema from "../database/schema";
import { eq, desc } from "drizzle-orm";

export const products = new Hono()
  .get("/", async (c) => {
    const status = c.req.query("status");
    let query = db.select().from(schema.products);
    const rows = await db
      .select()
      .from(schema.products)
      .orderBy(desc(schema.products.createdAt));
    const filtered = status ? rows.filter((r) => r.status === status) : rows;
    return c.json({ products: filtered }, 200);
  })
  .get("/:id", async (c) => {
    const id = parseInt(c.req.param("id"));
    const [product] = await db
      .select()
      .from(schema.products)
      .where(eq(schema.products.id, id));
    if (!product) return c.json({ error: "Not found" }, 404);
    return c.json({ product }, 200);
  })
  .patch("/:id/status", async (c) => {
    const id = parseInt(c.req.param("id"));
    const { status } = await c.req.json<{ status: string }>();
    if (!["pending", "approved", "skipped"].includes(status)) {
      return c.json({ error: "Invalid status" }, 400);
    }
    await db
      .update(schema.products)
      .set({ status })
      .where(eq(schema.products.id, id));
    return c.json({ success: true }, 200);
  })
  .delete("/:id", async (c) => {
    const id = parseInt(c.req.param("id"));
    await db.delete(schema.products).where(eq(schema.products.id, id));
    return c.json({ success: true }, 200);
  });
