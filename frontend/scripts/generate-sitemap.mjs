
import { writeFile } from "node:fs/promises";

const SITE_URL = "https://anivault-beta.vercel.app";
const BACKEND_URL = "http://localhost:10000";

const MAX_ANIME = 100;
const MAX_PAGES = 20;

const animeIds = new Set();

async function generateSitemap() {
  let page = 1;

  console.log("Generating AniVault sitemap...");

  while (animeIds.size < MAX_ANIME && page <= MAX_PAGES) {
    console.log(`Fetching anime page ${page}...`);

    const response = await fetch(
      `${BACKEND_URL}/api/anime/top?page=${page}`,
      {
        signal: AbortSignal.timeout(30000),
      }
    );

    if (!response.ok) {
      throw new Error(`API failed: ${response.status}`);
    }

    const result = await response.json();

    if (!Array.isArray(result.data) || !result.data.length) {
      throw new Error("No anime data received.");
    }

    for (const anime of result.data) {
      const id = Number(anime.mal_id);

      if (Number.isSafeInteger(id) && id > 0) {
        animeIds.add(id);
      }

      if (animeIds.size >= MAX_ANIME) {
        break;
      }
    }

    if (!result.pagination?.has_next_page) {
      break;
    }

    page++;

    // Avoid sending requests too quickly
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  if (animeIds.size < MAX_ANIME) {
    throw new Error("Not enough anime IDs. Sitemap unchanged.");
  }

  const urls = [
    `${SITE_URL}/`,
    ...Array.from(animeIds).map(
      (id) => `${SITE_URL}/anime/${id}`
    ),
  ];

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) => `  <url>
    <loc>${url}</loc>
  </url>`
  )
  .join("\n")}
</urlset>
`;

  await writeFile(
    new URL("../public/sitemap.xml", import.meta.url),
    sitemap,
    "utf8"
  );

  console.log("Sitemap generated successfully!");
  console.log(`Anime URLs: ${animeIds.size}`);
  console.log(`Total URLs: ${urls.length}`);
}

generateSitemap().catch((error) => {
  console.error("Sitemap generation failed:", error.message);
  process.exitCode = 1;
});
