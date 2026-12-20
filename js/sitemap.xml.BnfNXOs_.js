import { g as getAllPosts } from './posts.BG382Uee.js';
import { f as getMemorableMomentsData } from './data.Djr87j22.js';
import { g as getSiteLastUpdated, S as SITE_CONFIG } from './site-config.saawCHPK.js';

const STATIC_ROUTES = [
  "/",
  "/about/",
  "/champions/",
  "/changelog/",
  "/ecust/",
  "/memorable-moments/",
  "/music/",
  "/notes/",
  "/projects/",
  "/study-journey/",
  "/study-journey/jinshan/",
  "/university-life/",
  "/updates/"
];
function escapeXml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
async function getAllSitemapEntries() {
  const today = getSiteLastUpdated();
  const posts = await getAllPosts();
  const { details } = getMemorableMomentsData();
  const entries = STATIC_ROUTES.map((route) => ({
    loc: `${SITE_CONFIG.url}${route}`,
    lastmod: today
  }));
  for (const moment of details) {
    entries.push({
      loc: `${SITE_CONFIG.url}${encodeURI(moment.url)}`,
      lastmod: moment.date || today
    });
  }
  for (const post of posts) {
    entries.push({
      loc: `${SITE_CONFIG.url}${encodeURI(post.urlPath)}`,
      lastmod: post.updatedInfo.dateStr || post.dateInfo.dateStr
    });
  }
  return entries;
}
const GET = async () => {
  const entries = await getAllSitemapEntries();
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
` + entries.map(
    (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>
  </url>`
  ).join("\n") + `
</urlset>
`;
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" }
  });
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  getAllSitemapEntries
}, Symbol.toStringTag, { value: 'Module' }));

export { _page as _, getAllSitemapEntries as g };
