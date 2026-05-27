import { Hono } from "hono";
import { db } from "../database";
import * as schema from "../database/schema";
import { eq } from "drizzle-orm";
import { generateTweetText, processProductImage } from "../lib/openai";

export const generate = new Hono()
  // Generate tweet text for a product
  .post("/text/:productId", async (c) => {
    const productId = parseInt(c.req.param("productId"));
    const [product] = await db
      .select()
      .from(schema.products)
      .where(eq(schema.products.id, productId));
    if (!product) return c.json({ error: "Product not found" }, 404);

    const text = await generateTweetText({
      name: product.name,
      brand: product.brand,
      releaseDate: product.releaseDate,
      description: product.description,
    });

    // Create or update draft post
    const existing = await db
      .select()
      .from(schema.posts)
      .where(eq(schema.posts.productId, productId));

    let postId: number;
    if (existing.length > 0) {
      await db
        .update(schema.posts)
        .set({ text, status: "draft" })
        .where(eq(schema.posts.productId, productId));
      postId = existing[0].id;
    } else {
      const [created] = await db
        .insert(schema.posts)
        .values({ productId, text, status: "draft" })
        .returning();
      postId = created.id;
    }

    return c.json({ success: true, text, postId }, 200);
  })
  // Generate/process image for a product
  .post("/image/:productId", async (c) => {
    const productId = parseInt(c.req.param("productId"));
    const [product] = await db
      .select()
      .from(schema.products)
      .where(eq(schema.products.id, productId));
    if (!product) return c.json({ error: "Product not found" }, 404);

    let processedImageUrl: string | null = null;
    if (product.imageUrl) {
      processedImageUrl = await processProductImage(
        product.imageUrl,
        product.name,
        product.brand
      );
    } else {
      // Generate image with gpt-image-1 (supports sk-proj- keys)
      const { getSetting } = await import("../lib/settings");
      const apiKey = await getSetting("openai_api_key");
      if (!apiKey) return c.json({ error: "OpenAI APIキーが未設定です" }, 400);

      const prompt = `Beautiful food photography of ${product.name} from ${product.brand}, Japanese convenience store style, appetizing, warm lighting, soft background, Instagram-worthy, professional food styling, square format`;

      const res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-image-1",
          prompt,
          n: 1,
          size: "1024x1024",
          output_format: "png",
        }),
      });

      if (!res.ok) {
        const err = await res.text();
        return c.json({ error: `画像生成エラー: ${err}` }, 500);
      }
      const imgData = await res.json() as any;
      const b64 = imgData.data[0].b64_json;
      // base64 data URLとして保存（UIで直接表示可能）
      processedImageUrl = `data:image/png;base64,${b64}`;
    }

    // Update post with image
    const existing = await db
      .select()
      .from(schema.posts)
      .where(eq(schema.posts.productId, productId));

    if (existing.length > 0) {
      await db
        .update(schema.posts)
        .set({ processedImageUrl })
        .where(eq(schema.posts.productId, productId));
    } else {
      await db.insert(schema.posts).values({
        productId,
        text: "",
        processedImageUrl,
        status: "draft",
      });
    }

    return c.json({ success: true, imageUrl: processedImageUrl }, 200);
  });
