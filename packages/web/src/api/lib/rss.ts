// Google News RSS crawler for sweets/food new products

export interface RssItem {
  title: string;
  link: string;
  pubDate: string;
  description: string;
  imageUrl?: string;
}

const RSS_SOURCES = [
  {
    brand: "セブン-イレブン",
    url: "https://news.google.com/rss/search?q=セブンイレブン+スイーツ+新商品&hl=ja&gl=JP&ceid=JP:ja",
  },
  {
    brand: "ファミリーマート",
    url: "https://news.google.com/rss/search?q=ファミリーマート+スイーツ+新商品&hl=ja&gl=JP&ceid=JP:ja",
  },
  {
    brand: "ローソン",
    url: "https://news.google.com/rss/search?q=ローソン+スイーツ+新商品&hl=ja&gl=JP&ceid=JP:ja",
  },
  {
    brand: "スターバックス",
    url: "https://news.google.com/rss/search?q=スターバックス+新作+スイーツ&hl=ja&gl=JP&ceid=JP:ja",
  },
  {
    brand: "マクドナルド",
    url: "https://news.google.com/rss/search?q=マクドナルド+新作+スイーツ+デザート&hl=ja&gl=JP&ceid=JP:ja",
  },
  {
    brand: "ミスタードーナツ",
    url: "https://news.google.com/rss/search?q=ミスタードーナツ+新商品&hl=ja&gl=JP&ceid=JP:ja",
  },
  {
    brand: "イオン",
    url: "https://news.google.com/rss/search?q=イオン+トップバリュ+スイーツ+新商品&hl=ja&gl=JP&ceid=JP:ja",
  },
  {
    brand: "ファミレス",
    url: "https://news.google.com/rss/search?q=ガスト+デニーズ+スイーツ+新作&hl=ja&gl=JP&ceid=JP:ja",
  },
];

function extractImageFromDescription(description: string): string | undefined {
  const imgMatch = description.match(/<img[^>]+src="([^"]+)"/);
  return imgMatch?.[1];
}

function extractTextFromHtml(html: string): string {
  // CDATAセクションを展開
  let text = html.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  // HTMLタグを除去
  text = text.replace(/<[^>]+>/g, "");
  // HTMLエンティティをデコード
  text = text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
  return text.trim();
}

function parseReleaseDate(title: string, pubDate: string): string {
  // Try to find date patterns in title
  const patterns = [
    /(\d{1,2})月(\d{1,2})日/,
    /(\d{4})年(\d{1,2})月(\d{1,2})日/,
  ];
  for (const pattern of patterns) {
    const m = title.match(pattern);
    if (m) return m[0];
  }
  // Fall back to pubDate
  try {
    return new Date(pubDate).toLocaleDateString("ja-JP");
  } catch {
    return pubDate;
  }
}

export async function fetchRssFeed(
  url: string
): Promise<RssItem[]> {
  const res = await fetch(url, {
    headers: { "User-Agent": "SweetsBot/1.0" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`RSS fetch failed: ${res.status}`);
  const xml = await res.text();

  const items: RssItem[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const title = extractTextFromHtml(
      block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || ""
    );
    const link =
      block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ||
      block.match(/<link[^>]*href="([^"]+)"/)?.[1] ||
      "";
    const pubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "";
    const description =
      block.match(/<description>([\s\S]*?)<\/description>/)?.[1] || "";
    const imageUrl = extractImageFromDescription(description);

    if (title && link) {
      items.push({
        title,
        link,
        pubDate,
        description: extractTextFromHtml(description).slice(0, 300),
        imageUrl,
      });
    }
  }

  return items.slice(0, 5); // max 5 per source
}

export async function crawlAllSources(): Promise<
  { brand: string; items: RssItem[]; error?: string }[]
> {
  const results = await Promise.allSettled(
    RSS_SOURCES.map(async ({ brand, url }) => {
      const items = await fetchRssFeed(url);
      return { brand, items };
    })
  );

  return results.map((r, i) => {
    if (r.status === "fulfilled") return r.value;
    return { brand: RSS_SOURCES[i].brand, items: [], error: String(r.reason) };
  });
}
