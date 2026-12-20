import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

const navMenu = [
  { label: "主页", link: "/", icon: "fas fa-home" },
  { label: "项目", link: "/projects/", icon: "fas fa-folder-open" },
  {
    label: "我的",
    icon: "fas fa-user",
    hide: true,
    children: [
      { label: "动态", link: "/updates/", icon: "fas fa-comment-dots" },
      { label: "学途", link: "/study-journey/", icon: "fas fa-graduation-cap" },
      { label: "赛场", link: "/champions/", icon: "fas fa-trophy" },
      { label: "片刻", link: "/memorable-moments/", icon: "fas fa-camera" },
      { label: "唱片", link: "/music/", icon: "fas fa-compact-disc" }
    ]
  },
  {
    label: "关于",
    icon: "fas fa-circle-info",
    hide: true,
    children: [
      { label: "关于我", link: "/about/", icon: "fas fa-user" },
      { label: "更新日志", link: "/changelog/", icon: "fas fa-clock-rotate-left" }
    ]
  },
  {
    label: "链接",
    icon: "fas fa-link",
    hide: true,
    children: [
      { label: "GitHub", link: "https://github.com/WENTAO2297", icon: "fab fa-github", external: true },
      { label: "阿 b 的博客", link: "https://xbzhong.cn", icon: "fas fa-blog", external: true },
      {
        label: "后台管理",
        link: "https://wentao-blog-admin-production.wentao-gitalk.workers.dev/login",
        icon: "fas fa-gear",
        external: true
      }
    ]
  }
];

const DATE_PATTERN = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/;
const pad2 = (value) => String(value).padStart(2, "0");
function parseBeijingDate(rawValue, rawText) {
  const fromYamlLine = rawText?.match(/^date:\s*['"]?([^\r\n'"]+)['"]?/m)?.[1]?.trim();
  const candidate = fromYamlLine || (typeof rawValue === "string" ? rawValue.trim() : "");
  const matched = candidate.match(DATE_PATTERN);
  let year;
  let month;
  let day;
  let hour = "00";
  let minute = "00";
  let second = "00";
  if (matched) {
    year = matched[1];
    month = pad2(matched[2]);
    day = pad2(matched[3]);
    hour = pad2(matched[4] ?? "00");
    minute = pad2(matched[5] ?? "00");
    second = pad2(matched[6] ?? "00");
  } else if (rawValue instanceof Date && Number.isFinite(rawValue.getTime())) {
    year = String(rawValue.getUTCFullYear());
    month = pad2(rawValue.getUTCMonth() + 1);
    day = pad2(rawValue.getUTCDate());
    hour = pad2(rawValue.getUTCHours());
    minute = pad2(rawValue.getUTCMinutes());
    second = pad2(rawValue.getUTCSeconds());
  } else {
    const parsed = new Date(String(rawValue || Date.now()));
    const safe = Number.isFinite(parsed.getTime()) ? parsed : /* @__PURE__ */ new Date();
    const shanghai = new Date(safe.getTime() + 8 * 36e5);
    year = String(shanghai.getUTCFullYear());
    month = pad2(shanghai.getUTCMonth() + 1);
    day = pad2(shanghai.getUTCDate());
    hour = pad2(shanghai.getUTCHours());
    minute = pad2(shanghai.getUTCMinutes());
    second = pad2(shanghai.getUTCSeconds());
  }
  const dateStr = `${year}-${month}-${day}`;
  const isoLocal = `${dateStr}T${hour}:${minute}:${second}+08:00`;
  const instant = new Date(isoLocal);
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateStr,
    iso: instant.toISOString(),
    timestamp: instant.getTime()
  };
}
function formatShanghaiDate(input) {
  const date = input instanceof Date ? input : new Date(input);
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}
function readPostFileEntries(projectRoot) {
  const postsDir = path.resolve(projectRoot, "source/_posts");
  if (!fs.existsSync(postsDir)) return [];
  const entries = fs.readdirSync(postsDir, { withFileTypes: true }).filter((entry) => entry.isFile() && entry.name.endsWith(".md") && !entry.name.startsWith("."));
  return entries.map((entry) => {
    const filePath = path.join(postsDir, entry.name);
    const slug = entry.name.replace(/\.md$/, "");
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = matter(raw);
    const data = parsed.data || {};
    const dateInfo = parseBeijingDate(data.date, raw);
    const stats = fs.statSync(filePath);
    const updatedInfo = data.updated ? parseBeijingDate(data.updated, raw.replace(/^date:/m, "_date:")) : parseBeijingDate(stats.mtime);
    const urlPath = `/${dateInfo.year}/${dateInfo.month}/${dateInfo.day}/${slug}/`;
    return {
      slug,
      filePath,
      assetDir: path.join(postsDir, slug),
      raw,
      data,
      content: parsed.content,
      dateInfo,
      updatedInfo,
      urlPath
    };
  }).filter((entry) => entry.data.published !== false).sort((a, b) => b.dateInfo.timestamp - a.dateInfo.timestamp || a.slug.localeCompare(b.slug));
}

const SITE_CONFIG = {
  title: "WENTAO's Blog",
  description: "在这里记录我的日常",
  author: "文韬",
  language: "zh-CN",
  url: "https://wentao2297.github.io",
  avatar: "/images/logo.webp",
  faviconSvg: "/images/favicon.svg?v=2",
  favicon: "/images/favicon.ico?v=2",
  favicon32: "/images/favicon-32x32.png?v=2",
  appleTouchIcon: "/images/apple-touch-icon.png?v=2",
  runtimeDateIso: "2025-11-23T10:00:00.000Z",
  runtimeDateLabel: "2025.11.23",
  contentSections: {
    notes: "课程笔记",
    essays: "随笔"
  },
  footerSince: 2025,
  error404: {
    subtitle: "页面未找到"
  },
  postCopyright: {
    license: "CC BY-NC-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-nc-sa/4.0/"
  },
  codexUsageApiUrl: "https://wentao-blog-admin-production.wentao-gitalk.workers.dev/api/public/codex-usage",
  viewsApiBaseUrl: "https://wentao-blog-admin-production.wentao-gitalk.workers.dev/api/public/views",
  reactionsApiBaseUrl: "https://wentao-blog-admin-production.wentao-gitalk.workers.dev/api/public/reactions",
  musicApiBaseUrl: "https://wentao-blog-admin-production.wentao-gitalk.workers.dev/api/public/music",
  gitalk: {
    // Public OAuth metadata. The real client secret stays in the Cloudflare Worker.
    clientId: "Ov23lifO1LE4R4z1TQTv",
    clientSecret: "server-side-secret",
    repo: "myblog-comments",
    owner: "WENTAO2297",
    admin: "WENTAO2297",
    proxy: "https://wentao-gitalk-oauth.wentao-gitalk.workers.dev",
    language: "zh-CN",
    perPage: 10,
    pagerDirection: "last",
    distractionFreeMode: false,
    createIssueManually: false,
    labels: "Gitalk,Blog Comment",
    jsUrl: "/vendor/gitalk/gitalk.min.js",
    cssUrl: "/vendor/gitalk/gitalk.min.css",
    themeCssUrl: "/css/gitalk-theme.css"
  },
  social: [
    {
      icon: "fab fa-github",
      link: "https://github.com/WENTAO2297",
      title: "Github",
      color: "#24292e"
    }
  ],
  homeSocialCopy: [
    {
      brand: "tiktok",
      value: "Cue2297",
      message: "抖音号已复制",
      ariaLabel: "复制抖音号",
      title: "复制抖音号"
    },
    {
      brand: "gmail",
      value: "a22972544@gmail.com",
      message: "邮箱已复制",
      ariaLabel: "复制邮箱",
      title: "复制邮箱"
    }
  ],
  navMenu
};
function getSiteLastUpdated() {
  return formatShanghaiDate(/* @__PURE__ */ new Date());
}
function fullUrlFor(pathOrUrl) {
  if (!pathOrUrl) return SITE_CONFIG.url;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const clean = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${SITE_CONFIG.url}${clean}`;
}

export { SITE_CONFIG as S, fullUrlFor as f, getSiteLastUpdated as g, readPostFileEntries as r };
