import { Hono } from "hono";
import { cors } from "hono/cors";
import { crawl } from "./routes/crawl";
import { products } from "./routes/products";
import { generate } from "./routes/generate";
import { posts } from "./routes/posts";
import { settings } from "./routes/settings";
import { automation } from "./routes/automation";

const app = new Hono()
  .basePath("api")
  .use(cors({ origin: "*" }))
  .get("/health", (c) => c.json({ status: "ok" }, 200))
  .route("/crawl", crawl)
  .route("/products", products)
  .route("/generate", generate)
  .route("/posts", posts)
  .route("/settings", settings)
  .route("/automation", automation);

export type AppType = typeof app;
export default app;
