import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import YAML from 'yaml';
import sharp from 'sharp';
import matter from 'gray-matter';

const require$1 = createRequire(import.meta.url);
const PROJECT_ROOT = path.resolve(process.cwd());
const SOURCE_ROOT = path.join(PROJECT_ROOT, "source");
const DATA_DIR = path.join(SOURCE_ROOT, "_data");
const { readImageDimensions } = require$1(path.join(PROJECT_ROOT, "scripts/lib/image-intrinsics.js"));
const {
  asText,
  isValidSlug,
  normalizePhotos,
  sortMomentsByDate,
  splitParagraphs,
  toDateText
} = require$1(path.join(PROJECT_ROOT, "scripts/lib/memorable-moments.js"));
const { safeJsonForHtml } = require$1(path.join(PROJECT_ROOT, "scripts/lib/safe-json.js"));
const { normalizeUpdates } = require$1(path.join(PROJECT_ROOT, "scripts/updates-helper.js"));
function readYamlData(filename, fallback) {
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) return fallback;
  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = YAML.parse(raw);
  return parsed ?? fallback;
}
function resolveSourceAsset(publicPath) {
  if (!publicPath || !publicPath.startsWith("/") || publicPath.startsWith("//")) return null;
  try {
    const file = path.resolve(SOURCE_ROOT, `.${decodeURIComponent(publicPath)}`);
    return file.startsWith(SOURCE_ROOT + path.sep) ? file : null;
  } catch {
    return null;
  }
}
function resolveMomentThumbnail(photoSrc, { isCover = false } = {}) {
  const thumbSrc = isCover ? photoSrc : String(photoSrc || "").replace(/\/([^/]+)\.[^/.]+$/, "/thumbs/$1.webp");
  const thumbFile = resolveSourceAsset(thumbSrc);
  let candidateSrc = thumbSrc;
  let candidateFile = thumbFile;
  if (!isCover && thumbFile && !fs.existsSync(thumbFile)) {
    candidateSrc = photoSrc;
    candidateFile = resolveSourceAsset(photoSrc);
    console.warn(`[memorable-moments] 缩略图不存在，已回退原图：${thumbSrc}（可运行 npm run optimize:moment-thumbnails 生成）`);
  }
  const thumbnail = { src: candidateSrc };
  if (candidateFile && fs.existsSync(candidateFile)) {
    try {
      const dims = readImageDimensions(candidateFile);
      if (dims) {
        thumbnail.width = dims.width;
        thumbnail.height = dims.height;
      }
    } catch {
    }
  }
  return thumbnail;
}
async function findCoverOriginal(cover, photos) {
  const exact = photos.find((photo) => photo.src === cover.src || photo.thumbnail.src === cover.src);
  if (exact || !photos.length) return exact;
  const file = resolveSourceAsset(cover.src);
  if (!file || !fs.existsSync(file)) return;
  const dimensions = cover.width && cover.height ? cover : await sharp(file).metadata();
  if (!dimensions.width || !dimensions.height) return;
  const scale = 64 / Math.max(dimensions.width, dimensions.height);
  const width = Math.max(1, Math.round(dimensions.width * scale));
  const height = Math.max(1, Math.round(dimensions.height * scale));
  const sample = (path2) => sharp(path2).rotate().resize(width, height, { fit: "cover" }).removeAlpha().toColourspace("srgb").raw().toBuffer();
  const reference = await sample(file);
  for (const photo of photos) {
    const candidate = resolveSourceAsset(photo.thumbnail.src);
    if (!candidate || !fs.existsSync(candidate)) continue;
    const pixels = await sample(candidate);
    if (reference.every((value, i) => Math.abs(value - pixels[i]) <= 6)) return photo;
  }
}
async function getMomentAlbumPhotos({ cover, photos }) {
  if (!cover) return photos;
  const thumbnail = resolveMomentThumbnail(cover, { isCover: true });
  const original = await findCoverOriginal(thumbnail, photos);
  const lead = { thumbnail, src: original?.src || cover, caption: original?.caption || "" };
  return [lead, ...photos.filter((photo) => photo.src !== original?.src)];
}
function getProjects() {
  const data = readYamlData("projects.yml", []);
  return Array.isArray(data) ? data : [];
}
function getListedProjects() {
  return getProjects().filter((project) => !project.placeholder);
}
function getHomeFeatures(details = getMemorableMomentsData().details, projects = getListedProjects()) {
  const scenicPriority = /* @__PURE__ */ new Map([
    ["tokyo-trip-2025-10-16-21", 0],
    ["gem-concert-2025-09-13", 1],
    ["guangzhou-trip-2025-10-02", 2],
    ["shanghai-major-241214-241215", 3],
    ["qingdao-trip-2025-01-20", 4]
  ]);
  const rank = (item) => scenicPriority.get(item.slug) ?? scenicPriority.size;
  const featuredMoments = details.filter((item) => item.cover || item.photos.length).sort((a, b) => rank(a) - rank(b)).slice(0, 5);
  return { featuredMoments, featuredProjects: projects.slice(0, 2) };
}
function getAboutPage() {
  const { content, data } = matter.read(path.join(SOURCE_ROOT, "about/index.md"));
  const banner = content.match(/<img\b[^>]*\sclass\s*=\s*(["'])[^"']*\babout-profile-banner__image\b[^"']*\1[^>]*>/i)?.[0];
  const bannerSrc = banner?.match(/\ssrc\s*=\s*(["'])([^"']+)\1/i)?.[2];
  return { content, title: String(data.title || "关于我"), bannerSrc };
}
function getChangelog() {
  const data = readYamlData("changelog.yml", []);
  return Array.isArray(data) ? data : [];
}
function getUpdates() {
  const data = readYamlData("updates.yml", {});
  return normalizeUpdates(data?.items, (msg) => console.warn(`[updates] ${msg}`));
}
function getJinshanMemories() {
  const data = readYamlData("jinshan-memories.yml", {});
  const photos = Array.isArray(data?.photos) ? data.photos : [];
  return photos.map((item) => asText(item).trim()).filter(Boolean);
}
function getJinshanMemoryItems() {
  return getJinshanMemories().map((photoSrc) => {
    const thumbSrc = photoSrc.replace(/\/([^/]+)\.[^/.]+$/, "/thumbs/$1.webp");
    const thumbFile = resolveSourceAsset(thumbSrc);
    const hasThumb = Boolean(thumbFile && fs.existsSync(thumbFile));
    const resolvedThumb = hasThumb ? thumbSrc : photoSrc;
    const dimFile = hasThumb ? thumbFile : resolveSourceAsset(photoSrc);
    const item = { src: photoSrc, thumb: resolvedThumb };
    if (dimFile && fs.existsSync(dimFile)) {
      try {
        const dims = readImageDimensions(dimFile);
        if (dims) {
          item.width = dims.width;
          item.height = dims.height;
        }
      } catch {
      }
    }
    return item;
  });
}
function getProjectSpaces(pageKey) {
  const data = readYamlData(
    "project-spaces.yml",
    {}
  );
  const current = data?.pages?.[pageKey] || {};
  return {
    title: asText(current.title).trim(),
    items: Array.isArray(current.items) ? current.items : []
  };
}
function getChampionships() {
  const data = readYamlData("championships.yml", []);
  const list = Array.isArray(data) ? data : [];
  return list.slice().sort(
    (a, b) => new Date(b.date || `${b.year}-01-01`).getTime() - new Date(a.date || `${a.year}-01-01`).getTime()
  );
}
function shortEndDate(start, end) {
  if (start.slice(0, 7) === end.slice(0, 7)) return end.slice(8);
  if (start.slice(0, 4) === end.slice(0, 4)) return end.slice(5).replace("-", ".");
  return end.replaceAll("-", ".");
}
function getMemorableMomentsData() {
  const data = readYamlData("memorable-moments.yml", {});
  const rawItems = Array.isArray(data?.items) ? data.items : [];
  const sorted = sortMomentsByDate(rawItems);
  const moments = sorted.map((item, index) => {
    const rawSlug = asText(item.slug || item.id || `moment-${String(index + 1).padStart(2, "0")}`).trim();
    const slug = rawSlug.replace(/[\\/]+/g, "-").replace(/\s+/g, "-");
    const detailEnabled = item.detail_enabled === true;
    const url = detailEnabled && isValidSlug(item.slug) ? `/memorable-moments/${slug}/` : "";
    const photos = normalizePhotos(item.photos).map((photo) => resolveMomentThumbnail(photo.src).src);
    return {
      id: asText(item.id).trim(),
      slug,
      url,
      date: toDateText(item.date),
      date_end: toDateText(item.date_end),
      time: asText(item.time).trim(),
      location: asText(item.location || item.place).trim(),
      title: asText(item.title).trim(),
      description: asText(item.description).trim(),
      detail_enabled: detailEnabled,
      cover: asText(item.cover).trim(),
      photos
    };
  });
  const idOwners = /* @__PURE__ */ new Map();
  const slugOwners = /* @__PURE__ */ new Map();
  sorted.forEach((item, index) => {
    const id = asText(item?.id).trim();
    if (id && !idOwners.has(id)) idOwners.set(id, index);
  });
  const details = [];
  sorted.forEach((item, index) => {
    if (!item || item.detail_enabled !== true) return;
    const id = asText(item.id).trim();
    const slug = asText(item.slug).trim();
    const title = asText(item.title).trim();
    const date = toDateText(item.date);
    if (!id || !slug || !isValidSlug(slug) || slugOwners.has(slug) || idOwners.get(id) !== index || !title || !date) {
      return;
    }
    slugOwners.set(slug, index);
    const photos = normalizePhotos(item.photos).map((photo) => ({
      ...photo,
      thumbnail: resolveMomentThumbnail(photo.src)
    }));
    const rawBgm = typeof item.bgm === "string" || typeof item.bgm === "number" ? String(item.bgm).trim() : "";
    const bgm = rawBgm || void 0;
    details.push({
      id,
      slug,
      url: `/memorable-moments/${slug}/`,
      title,
      date,
      date_end: toDateText(item.date_end),
      time: asText(item.time).trim(),
      location: asText(item.location || item.place).trim(),
      description: asText(item.description).trim(),
      cover: asText(item.cover).trim(),
      detail_enabled: true,
      photos,
      reflection: [...splitParagraphs(item.context), ...splitParagraphs(item.reflection)],
      quote: asText(item.quote).trim(),
      ...bgm ? { bgm } : {}
    });
  });
  return {
    title: asText(data?.title).trim() || "Memorable Moments",
    moments,
    details
  };
}

export { getChampionships as a, getChangelog as b, getHomeFeatures as c, getUpdates as d, getMomentAlbumPhotos as e, getMemorableMomentsData as f, getAboutPage as g, getListedProjects as h, getProjectSpaces as i, getJinshanMemoryItems as j, safeJsonForHtml as k, shortEndDate as s };
