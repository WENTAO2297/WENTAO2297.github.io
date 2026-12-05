import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import matter from 'gray-matter';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSlug from 'rehype-slug';
import rehypeKatex from 'rehype-katex';
import rehypeShiki from '@shikijs/rehype';
import rehypeStringify from 'rehype-stringify';
import { bundledLanguages } from 'shiki';
import 'katex/contrib/mhchem';

const navMenu = [
  { label: "主页", link: "/", icon: "fas fa-home" },
  { label: "项目", link: "/projects/", icon: "fas fa-folder-open" },
  {
    label: "我的",
    icon: "fas fa-user",
    hide: true,
    children: [
      { label: "动态", link: "/updates/", icon: "fas fa-comment-dots" },
      { label: "求学之路", link: "/study-journey/", icon: "fas fa-graduation-cap" },
      { label: "Champions", link: "/champions/", icon: "fas fa-trophy" },
      { label: "Memorable Moments", link: "/memorable-moments/", icon: "fas fa-camera" }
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

const require$3 = createRequire(import.meta.url);
const astroPkg = require$3("astro/package.json");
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
  astroVersion: astroPkg.version,
  contentSections: {
    notes: "课程笔记",
    essays: "随笔"
  },
  footerSince: 2025,
  error404: {
    subtitle: "页面未找到"},
  fallbackImages: {
    avatar: "/img/friend_404.gif"},
  postCopyright: {
    license: "CC BY-NC-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-nc-sa/4.0/"
  },
  codexUsageApiUrl: "https://wentao-blog-admin-production.wentao-gitalk.workers.dev/api/public/codex-usage",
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
    jsUrl: "https://cdn.jsdelivr.net/npm/gitalk@1.8.0/dist/gitalk.min.js",
    cssUrl: "https://cdn.jsdelivr.net/npm/gitalk@1.8.0/dist/gitalk.min.css",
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

const ICONS = {
  "brands:github": { w: 512, d: "M174 397C174 399 172 401 169 401C165 401 163 400 163 397C163 395 165 394 168 394C171 394 174 395 174 397ZM143 393C142 395 144 397 147 398C150 399 153 398 153 396C154 394 152 392 149 391C146 390 144 391 143 393ZM187 391C184 392 182 394 182 396C183 398 185 399 188 399C191 398 193 396 193 394C193 392 190 391 187 391ZM253 8C114 8 8 113 8 252C8 363 78 458 178 491C190 494 195 486 195 479C195 473 195 439 195 418C195 418 125 433 110 388C110 388 98 359 82 351C82 351 59 336 84 336C84 336 109 338 122 362C144 400 181 389 195 383C197 367 204 356 211 349C155 343 99 335 99 238C99 211 106 197 122 180C120 173 111 146 125 112C146 105 194 139 194 139C214 133 236 130 257 130C278 130 300 133 320 139C320 139 368 105 389 112C402 146 394 173 391 180C407 197 417 211 417 238C417 335 358 343 302 349C311 357 319 372 319 395C319 429 319 471 319 479C319 485 324 493 336 491C436 458 504 363 504 252C504 113 392 8 253 8ZM105 353C104 354 104 356 106 358C108 360 110 360 111 359C112 358 112 356 110 354C109 352 107 352 105 353ZM94 345C94 346 95 348 97 349C98 350 100 349 101 348C102 347 101 345 99 344C97 344 95 344 94 345ZM127 380C125 382 126 385 128 387C130 389 133 389 135 388C136 386 135 383 133 381C131 379 128 379 127 380ZM115 366C114 367 114 369 115 372C117 374 120 375 121 374C123 373 123 370 121 368C120 365 117 364 115 366Z" },
  "regular:calendar-alt": { w: 448, d: "M120 0C133 0 144 11 144 24V64H304V24C304 11 315 0 328 0C341 0 352 11 352 24V64H384C419 64 448 93 448 128V416C448 451 419 480 384 480H64C29 480 0 451 0 416V128C0 93 29 64 64 64H96V24C96 11 107 0 120 0ZM384 432C393 432 400 425 400 416V352H312V432H384ZM400 304V224H312V304H400ZM264 304V224H184V304H264ZM136 304V224H48V304H136ZM48 352V416C48 425 55 432 64 432H136V352H48ZM184 352V432H264V352H184ZM120 112H64C55 112 48 119 48 128V176H400V128C400 119 393 112 384 112H120Z" },
  "regular:comment-dots": { w: 512, d: "M0 240C0 294 19 345 52 385L3 474C1 478 0 482 0 487C0 501 11 512 26 512C30 512 33 511 37 510L153 460C185 473 220 480 256 480C397 480 512 373 512 240C512 108 397 0 256 0C115 0 0 108 0 240ZM94 408C103 391 101 370 89 355C63 322 48 283 48 240C48 137 138 48 256 48C374 48 464 137 464 240C464 343 374 432 256 432C226 432 197 426 172 416C160 411 146 411 135 416L76 441L94 408ZM144 272C162 272 176 258 176 240C176 222 162 208 144 208C126 208 112 222 112 240C112 258 126 272 144 272ZM288 240C288 222 274 208 256 208C238 208 224 222 224 240C224 258 238 272 256 272C274 272 288 258 288 240ZM368 272C386 272 400 258 400 240C400 222 386 208 368 208C350 208 336 222 336 240C336 258 350 272 368 272Z" },
  "regular:file-alt": { w: 384, d: "M64 48H176V136C176 176 208 208 248 208H336V448C336 457 329 464 320 464H64C55 464 48 457 48 448V64C48 55 55 48 64 48ZM224 68 316 160H248C235 160 224 149 224 136V68ZM64 0C29 0 0 29 0 64V448C0 483 29 512 64 512H320C355 512 384 483 384 448V187C384 170 377 153 365 141L243 19C231 7 215 0 198 0H64ZM120 256C107 256 96 267 96 280C96 293 107 304 120 304H264C277 304 288 293 288 280C288 267 277 256 264 256H120ZM120 352C107 352 96 363 96 376C96 389 107 400 120 400H264C277 400 288 389 288 376C288 363 277 352 264 352H120Z" },
  "regular:image": { w: 448, d: "M64 80C55 80 48 87 48 96V416C48 425 55 432 64 432H384C393 432 400 425 400 416V96C400 87 393 80 384 80H64ZM0 96C0 61 29 32 64 32H384C419 32 448 61 448 96V416C448 451 419 480 384 480H64C29 480 0 451 0 416V96ZM128 128C146 128 160 142 160 160C160 178 146 192 128 192C110 192 96 178 96 160C96 142 110 128 128 128ZM264 200C273 200 280 205 285 212L365 348C369 355 369 364 365 372C361 379 353 384 344 384H104C95 384 87 379 83 371C79 363 79 354 84 346L140 266C145 260 152 256 160 256C168 256 175 260 180 266L197 291L243 212C248 205 256 200 264 200Z" },
  "regular:lightbulb": { w: 384, d: "M297 291C321 265 336 230 336 192C336 113 272 48 192 48C113 48 48 113 48 192C48 230 63 265 88 291C109 314 132 345 141 384H243C252 345 275 314 297 291ZM331 324C308 349 288 379 288 414V432C288 476 252 512 208 512H176C132 512 96 476 96 432V414C96 379 76 349 53 324C20 290 0 243 0 192C0 86 86 0 192 0C298 0 384 86 384 192C384 243 364 290 331 324ZM144 184C144 197 133 208 120 208C107 208 96 197 96 184C96 135 135 96 184 96C197 96 208 107 208 120C208 133 197 144 184 144C162 144 144 162 144 184Z" },
  "solid:adjust": { w: 512, d: "M448 256C448 150 362 64 256 64V448C362 448 448 362 448 256ZM0 256C0 115 115 0 256 0C397 0 512 115 512 256C512 397 397 512 256 512C115 512 0 397 0 256Z" },
  "solid:arrow-right": { w: 512, d: "M503 279C515 266 515 246 503 233L343 73C330 61 310 61 297 73C285 86 285 106 297 119L403 224H32C14 224 0 238 0 256C0 274 14 288 32 288H403L297 393C285 406 285 426 297 439C310 451 330 451 343 439L503 279Z" },
  "solid:arrow-up": { w: 384, d: "M215 17C202 5 182 5 169 17L9 177C-3 190 -3 210 9 223C22 235 42 235 55 223L160 117V488C160 506 174 520 192 520C210 520 224 506 224 488V117L329 223C342 235 362 235 375 223C387 210 387 190 375 177L215 17Z" },
  "solid:bars": { w: 448, d: "M0 96C0 78 14 64 32 64H416C434 64 448 78 448 96C448 114 434 128 416 128H32C14 128 0 114 0 96ZM0 256C0 238 14 224 32 224H416C434 224 448 238 448 256C448 274 434 288 416 288H32C14 288 0 274 0 256ZM448 416C448 434 434 448 416 448H32C14 448 0 434 0 416C0 398 14 384 32 384H416C434 384 448 398 448 416Z" },
  "solid:blog": { w: 512, d: "M224 24C224 11 235 0 248 0C394 0 512 118 512 264C512 277 501 288 488 288C475 288 464 277 464 264C464 145 367 48 248 48C235 48 224 37 224 24ZM80 96C107 96 128 118 128 144V368C128 395 150 416 176 416C203 416 224 395 224 368C224 342 203 320 176 320C167 320 160 313 160 304V240C160 231 167 224 176 224C256 224 320 289 320 368C320 448 256 512 176 512C97 512 32 448 32 368V144C32 118 54 96 80 96ZM248 96C341 96 416 171 416 264C416 277 405 288 392 288C379 288 368 277 368 264C368 198 314 144 248 144C235 144 224 133 224 120C224 107 235 96 248 96Z" },
  "solid:camera": { w: 512, d: "M149 65 139 96H64C29 96 0 125 0 160V416C0 451 29 480 64 480H448C483 480 512 451 512 416V160C512 125 483 96 448 96H373L363 65C356 45 338 32 317 32H195C174 32 156 45 149 65ZM256 192C309 192 352 235 352 288C352 341 309 384 256 384C203 384 160 341 160 288C160 235 203 192 256 192Z" },
  "solid:chart-line": { w: 512, d: "M64 64C64 46 50 32 32 32C14 32 0 46 0 64V400C0 444 36 480 80 480H480C498 480 512 466 512 448C512 430 498 416 480 416H80C71 416 64 409 64 400V64ZM471 151C483 138 483 118 471 105C458 93 438 93 425 105L320 211L263 153C250 141 230 141 217 153L121 249C109 262 109 282 121 295C134 307 154 307 167 295L240 221L297 279C310 291 330 291 343 279L471 151Z" },
  "solid:chevron-down": { w: 448, d: "M201 407C214 419 234 419 247 407L439 215C451 202 451 182 439 169C426 157 406 157 393 169L224 339L55 169C42 157 22 157 9 169C-3 182 -3 202 9 215L201 407Z" },
  "solid:chevron-left": { w: 320, d: "M9 233C-3 246 -3 266 9 279L201 471C214 483 234 483 247 471C259 458 259 438 247 425L77 256L247 87C259 74 259 54 247 41C234 29 214 29 201 41L9 233Z" },
  "solid:chevron-right": { w: 320, d: "M311 233C324 246 324 266 311 279L119 471C107 483 86 483 74 471C61 458 61 438 74 425L243 256L74 87C61 74 61 54 74 41C86 29 107 29 119 41L311 233Z" },
  "solid:circle-arrow-left": { w: 512, d: "M256 512C397 512 512 397 512 256C512 115 397 0 256 0C115 0 0 115 0 256C0 397 115 512 256 512ZM135 239 215 159C224 150 240 150 249 159C258 168 258 184 249 193L210 232H360C373 232 384 243 384 256C384 269 373 280 360 280H210L249 319C258 328 258 344 249 353C240 362 224 362 215 353L135 273C126 263 126 248 135 239Z" },
  "solid:circle-exclamation": { w: 512, d: "M256 512C115 512 0 397 0 256C0 115 115 0 256 0C397 0 512 115 512 256C512 397 397 512 256 512ZM256 320C238 320 224 334 224 352C224 370 238 384 256 384C274 384 288 370 288 352C288 334 274 320 256 320ZM256 128C238 128 223 144 225 162L232 266C233 278 243 288 256 288C269 288 279 278 280 266L287 162C289 144 274 128 256 128Z" },
  "solid:circle-info": { w: 512, d: "M256 512C397 512 512 397 512 256C512 115 397 0 256 0C115 0 0 115 0 256C0 397 115 512 256 512ZM224 160C224 142 238 128 256 128C274 128 288 142 288 160C288 178 274 192 256 192C238 192 224 178 224 160ZM216 224H264C277 224 288 235 288 248V336H296C309 336 320 347 320 360C320 373 309 384 296 384H216C203 384 192 373 192 360C192 347 203 336 216 336H240V272H216C203 272 192 261 192 248C192 235 203 224 216 224Z" },
  "solid:circle-user": { w: 512, d: "M399 384C377 346 335 320 288 320H224C177 320 135 346 113 384C148 423 199 448 256 448C313 448 364 423 399 384ZM0 256C0 115 115 0 256 0C397 0 512 115 512 256C512 397 397 512 256 512C115 512 0 397 0 256ZM256 272C296 272 328 240 328 200C328 160 296 128 256 128C216 128 184 160 184 200C184 240 216 272 256 272Z" },
  "solid:clock-rotate-left": { w: 576, d: "M288 64C394 64 480 150 480 256C480 362 394 448 288 448C223 448 165 416 130 366C120 351 100 348 86 358C71 368 68 388 78 402C124 469 201 512 288 512C429 512 544 397 544 256C544 115 429 0 288 0C202 0 127 42 80 107V80C80 62 66 48 48 48C30 48 16 62 16 80V192C16 210 30 224 48 224H73C73 224 74 224 74 224H160C178 224 192 210 192 192C192 174 178 160 160 160H122C155 103 217 64 288 64ZM312 152C312 139 301 128 288 128C275 128 264 139 264 152V256C264 262 267 269 271 273L343 345C352 354 368 354 377 345C386 336 386 320 377 311L312 246V152Z" },
  "solid:comment-dots": { w: 512, d: "M256 480C397 480 512 373 512 240C512 108 397 0 256 0C115 0 0 108 0 240C0 294 19 344 52 385L3 477C-2 486 -1 497 6 504C13 512 24 514 34 510L152 459C184 473 219 480 256 480ZM128 208C146 208 160 222 160 240C160 258 146 272 128 272C110 272 96 258 96 240C96 222 110 208 128 208ZM256 208C274 208 288 222 288 240C288 258 274 272 256 272C238 272 224 258 224 240C224 222 238 208 256 208ZM352 240C352 222 366 208 384 208C402 208 416 222 416 240C416 258 402 272 384 272C366 272 352 258 352 240Z" },
  "solid:comments": { w: 576, d: "M384 144C384 241 298 320 192 320C165 320 140 315 117 306L35 349C26 354 15 352 7 345C-1 338 -2 326 3 317L38 250C14 220 0 184 0 144C0 47 86 -32 192 -32C298 -32 384 47 384 144ZM384 512C290 512 212 450 195 368C315 367 420 281 431 165C514 185 576 254 576 336C576 376 562 412 538 442L573 509C578 518 576 530 569 537C562 545 550 546 541 541L459 498C436 507 411 512 384 512Z" },
  "solid:cube": { w: 512, d: "M224 -3C244 -14 269 -14 288 -3L464 99C484 110 496 132 496 154V357C496 380 484 401 464 413L288 515C269 526 244 526 224 515L49 413C29 402 17 380 17 358V155C17 132 29 111 49 99L224 -3ZM432 358V191L288 274V441L432 358Z" },
  "solid:envelope": { w: 512, d: "M48 64C22 64 0 86 0 112C0 127 7 141 19 150L227 306C244 319 268 319 285 306L493 150C505 141 512 127 512 112C512 86 491 64 464 64H48ZM0 196V384C0 419 29 448 64 448H448C483 448 512 419 512 384V196L314 345C280 370 233 370 198 345L0 196Z" },
  "solid:file-alt": { w: 384, d: "M0 64C0 29 29 0 64 0H214C231 0 247 7 259 19L365 125C377 137 384 154 384 171V448C384 483 355 512 320 512H64C29 512 0 483 0 448V64ZM208 59V152C208 165 219 176 232 176H326L208 59ZM120 256C107 256 96 267 96 280C96 293 107 304 120 304H264C277 304 288 293 288 280C288 267 277 256 264 256H120ZM120 352C107 352 96 363 96 376C96 389 107 400 120 400H264C277 400 288 389 288 376C288 363 277 352 264 352H120Z" },
  "solid:folder-open": { w: 576, d: "M56 226 32 296V96C32 61 61 32 96 32H235C249 32 262 37 274 45L312 74C317 78 324 80 331 80H448C484 80 512 109 512 144V160H147C106 160 69 186 56 226ZM478 448H99C66 448 43 416 54 385L102 241C108 221 126 208 147 208H526C559 208 582 240 571 271L523 415C517 435 498 448 478 448Z" },
  "solid:gear": { w: 512, d: "M195 10C198 -5 211 -16 226 -16H286C301 -16 315 -5 318 10L332 80C346 86 359 93 371 102L439 80C454 75 469 81 477 94L507 146C514 159 512 176 500 186L447 233C448 241 448 248 448 256C448 264 448 271 447 279L500 326C512 336 514 353 507 366L477 418C469 431 454 437 439 432L371 410C359 419 346 427 332 433L318 503C315 517 302 528 286 528H227C211 528 198 517 195 503L181 433C167 427 154 419 142 410L74 432C59 437 43 431 36 418L6 366C-2 353 1 336 12 326L66 279C65 271 64 264 64 256C64 248 65 241 66 233L12 186C1 176 -2 159 6 146L36 94C43 81 59 75 74 80L141 102C153 93 167 86 181 79L195 10ZM256 336C300 336 336 300 336 256C336 212 300 176 256 176C212 176 176 212 176 256C176 300 212 336 256 336Z" },
  "solid:graduation-cap": { w: 576, d: "M48 196 257 282C267 286 277 288 288 288C299 288 309 286 319 282L561 182C570 178 576 170 576 160C576 150 570 142 561 138L319 38C309 34 299 32 288 32C277 32 267 34 257 38L15 138C6 142 0 150 0 160V456C0 469 11 480 24 480C37 480 48 469 48 456V196ZM96 268V384C96 437 182 480 288 480C394 480 480 437 480 384V267L337 326C322 333 305 336 288 336C271 336 255 333 239 326L96 267ZM96 268Z" },
  "solid:history": { w: 576, d: "M288 64C394 64 480 150 480 256C480 362 394 448 288 448C223 448 165 416 130 366C120 351 100 348 86 358C71 368 68 388 78 402C124 469 201 512 288 512C429 512 544 397 544 256C544 115 429 0 288 0C202 0 127 42 80 107V80C80 62 66 48 48 48C30 48 16 62 16 80V192C16 210 30 224 48 224H73C73 224 74 224 74 224H160C178 224 192 210 192 192C192 174 178 160 160 160H122C155 103 217 64 288 64ZM312 152C312 139 301 128 288 128C275 128 264 139 264 152V256C264 262 267 269 271 273L343 345C352 354 368 354 377 345C386 336 386 320 377 311L312 246V152Z" },
  "solid:home": { w: 512, d: "M278 9C266 -3 247 -3 234 9L10 217C1 226 -3 240 2 252C7 264 19 272 32 272H48V448C48 483 77 512 112 512H400C435 512 464 483 464 448V272H480C493 272 505 264 510 252C515 240 511 226 502 217L278 9ZM240 320H272C299 320 320 342 320 368V464H192V368C192 342 214 320 240 320Z" },
  "solid:inbox": { w: 512, d: "M92 32C60 32 33 55 28 87L1 281C0 284 0 287 0 290V416C0 451 29 480 64 480H448C483 480 512 451 512 416V290C512 287 512 284 511 281L484 87C479 55 452 32 420 32H92ZM92 96H420L448 288H388C376 288 365 295 359 306L345 334C340 345 328 352 316 352H196C184 352 173 345 167 334L153 306C148 295 137 288 124 288H64L92 96Z" },
  "solid:link": { w: 576, d: "M420 96C403 96 387 101 373 109C357 93 339 79 318 69C346 45 382 32 420 32C506 32 576 102 576 189C576 230 560 270 530 299L459 370C430 400 390 416 349 416C262 416 192 346 192 260C192 258 192 257 192 255C193 237 207 223 225 224C243 224 257 239 256 257C256 258 256 259 256 259C256 311 298 352 349 352C373 352 397 342 414 325L485 254C502 236 512 213 512 188C512 137 471 96 420 96ZM275 173C273 173 271 171 270 170C257 164 243 160 228 160C203 160 180 170 162 187L91 258C74 276 64 299 64 324C64 375 105 416 157 416C173 416 189 412 203 404C219 420 237 433 258 443C230 467 194 480 157 480C70 480 0 410 0 324C0 282 17 242 46 213L117 142C146 113 186 96 228 96C314 96 384 167 384 253C384 254 384 256 384 257C384 275 369 289 351 288C334 288 320 273 320 255C320 255 320 254 320 253C320 219 302 190 275 174ZM275 173Z" },
  "solid:list-ul": { w: 512, d: "M48 144C75 144 96 123 96 96C96 69 75 48 48 48C21 48 0 69 0 96C0 123 21 144 48 144ZM192 64C174 64 160 78 160 96C160 114 174 128 192 128H480C498 128 512 114 512 96C512 78 498 64 480 64H192ZM192 224C174 224 160 238 160 256C160 274 174 288 192 288H480C498 288 512 274 512 256C512 238 498 224 480 224H192ZM192 384C174 384 160 398 160 416C160 434 174 448 192 448H480C498 448 512 434 512 416C512 398 498 384 480 384H192ZM48 464C75 464 96 443 96 416C96 389 75 368 48 368C21 368 0 389 0 416C0 443 21 464 48 464ZM96 256C96 229 75 208 48 208C21 208 0 229 0 256C0 283 21 304 48 304C75 304 96 283 96 256Z" },
  "solid:map-marker-alt": { w: 384, d: "M0 189C0 84 86 0 192 0C298 0 384 84 384 189C384 308 264 451 214 505C202 518 182 518 170 505C120 451 0 308 0 189ZM192 256C227 256 256 227 256 192C256 157 227 128 192 128C157 128 128 157 128 192C128 227 157 256 192 256Z" },
  "solid:moon": { w: 512, d: "M256 0C115 0 0 115 0 256C0 397 115 512 256 512C325 512 387 485 433 441C441 434 443 423 439 414C435 404 425 399 415 399C410 400 405 400 400 400C298 400 216 318 216 216C216 144 258 81 318 51C327 47 332 37 331 27C330 17 323 9 313 6C294 2 275 0 256 0Z" },
  "solid:music": { w: 512, d: "M468 7C476 13 480 22 480 32V336C480 380 437 416 384 416C331 416 288 380 288 336C288 292 331 256 384 256C395 256 406 258 416 261V144L192 194V400C192 444 149 480 96 480C43 480 0 444 0 400C0 356 43 320 96 320C107 320 118 322 128 325V96C128 81 138 68 153 65L441 1C451 -1 461 1 468 7Z" },
  "solid:palette": { w: 512, d: "M512 256C512 257 512 258 512 259C512 295 478 320 442 320H344C318 320 296 342 296 368C296 371 296 375 297 378C299 388 304 398 308 408C314 422 320 435 320 450C320 482 298 511 267 512C263 512 260 512 256 512C115 512 0 397 0 256C0 115 115 0 256 0C397 0 512 115 512 256ZM128 288C128 270 114 256 96 256C78 256 64 270 64 288C64 306 78 320 96 320C114 320 128 306 128 288ZM128 192C146 192 160 178 160 160C160 142 146 128 128 128C110 128 96 142 96 160C96 178 110 192 128 192ZM288 96C288 78 274 64 256 64C238 64 224 78 224 96C224 114 238 128 256 128C274 128 288 114 288 96ZM384 192C402 192 416 178 416 160C416 142 402 128 384 128C366 128 352 142 352 160C352 178 366 192 384 192Z" },
  "solid:paste": { w: 512, d: "M64 0C29 0 0 29 0 64V384C0 419 29 448 64 448H176V224C176 162 226 112 288 112H352V64C352 29 323 0 288 0H64ZM248 112H104C91 112 80 101 80 88C80 75 91 64 104 64H248C261 64 272 75 272 88C272 101 261 112 248 112ZM288 160C253 160 224 189 224 224V448C224 483 253 512 288 512H448C483 512 512 483 512 448V283C512 266 505 249 493 237L435 179C423 167 407 160 390 160H288Z" },
  "solid:pause": { w: 384, d: "M48 32C22 32 0 54 0 80V432C0 459 22 480 48 480H112C139 480 160 459 160 432V80C160 54 139 32 112 32H48ZM272 32C246 32 224 54 224 80V432C224 459 246 480 272 480H336C363 480 384 459 384 432V80C384 54 363 32 336 32H272Z" },
  "solid:play": { w: 448, d: "M91 37C79 30 64 30 52 38C39 45 32 58 32 72V440C32 454 40 467 52 474C64 482 79 482 91 475L427 291C440 284 448 271 448 256C448 241 440 228 427 221L91 37Z" },
  "solid:search": { w: 512, d: "M416 208C416 254 401 296 376 331L503 457C515 470 515 490 503 503C490 515 470 515 457 503L331 376C296 401 254 416 208 416C93 416 0 323 0 208C0 93 93 0 208 0C323 0 416 93 416 208ZM208 352C288 352 352 288 352 208C352 128 288 64 208 64C128 64 64 128 64 208C64 288 128 352 208 352Z" },
  "solid:sort-amount-down": { w: 576, d: "M247 375 151 471C138 483 118 483 105 471L9 375C-3 362 -3 342 9 329C22 317 42 317 55 329L96 371V64C96 46 110 32 128 32C146 32 160 46 160 64V371L201 329C214 317 234 317 247 329C259 342 259 362 247 375ZM320 480C302 480 288 466 288 448C288 430 302 416 320 416H352C370 416 384 430 384 448C384 466 370 480 352 480H320ZM320 352C302 352 288 338 288 320C288 302 302 288 320 288H416C434 288 448 302 448 320C448 338 434 352 416 352H320ZM320 224C302 224 288 210 288 192C288 174 302 160 320 160H480C498 160 512 174 512 192C512 210 498 224 480 224H320ZM320 96C302 96 288 82 288 64C288 46 302 32 320 32H544C562 32 576 46 576 64C576 82 562 96 544 96H320Z" },
  "solid:sort-amount-up": { w: 576, d: "M151 41C138 29 118 29 105 41L9 137C-3 150 -3 170 9 183C22 195 42 195 55 183L96 141V448C96 466 110 480 128 480C146 480 160 466 160 448V141L201 183C214 195 234 195 247 183C259 170 259 150 247 137L151 41ZM320 480H352C370 480 384 466 384 448C384 430 370 416 352 416H320C302 416 288 430 288 448C288 466 302 480 320 480ZM320 352H416C434 352 448 338 448 320C448 302 434 288 416 288H320C302 288 288 302 288 320C288 338 302 352 320 352ZM320 224H480C498 224 512 210 512 192C512 174 498 160 480 160H320C302 160 288 174 288 192C288 210 302 224 320 224ZM320 96H544C562 96 576 82 576 64C576 46 562 32 544 32H320C302 32 288 46 288 64C288 82 302 96 320 96Z" },
  "solid:spinner": { w: 512, d: "M208 48C208 21 229 0 256 0C283 0 304 21 304 48C304 75 283 96 256 96C229 96 208 75 208 48ZM208 464C208 437 229 416 256 416C283 416 304 437 304 464C304 491 283 512 256 512C229 512 208 491 208 464ZM48 208C75 208 96 229 96 256C96 283 75 304 48 304C21 304 0 283 0 256C0 229 21 208 48 208ZM416 256C416 229 437 208 464 208C491 208 512 229 512 256C512 283 491 304 464 304C437 304 416 283 416 256ZM75 369C94 350 124 350 143 369C162 388 162 418 143 437C124 456 94 456 75 437C56 418 56 388 75 369ZM75 75C94 56 124 56 143 75C162 94 162 124 143 143C124 162 94 162 75 143C56 124 56 94 75 75ZM437 369C456 388 456 418 437 437C418 456 388 456 369 437C350 418 350 388 369 369C388 350 418 350 437 369Z" },
  "solid:square-arrow-up-right": { w: 448, d: "M384 32C419 32 448 61 448 96V416C448 451 419 480 384 480H64C29 480 0 451 0 416V96C0 61 29 32 64 32H384ZM272 296C272 309 283 320 296 320C309 320 320 309 320 296V184C320 171 309 160 296 160H184C171 160 160 171 160 184C160 197 171 208 184 208H238L135 311C126 320 126 336 135 345C145 354 160 354 169 345L272 242V296Z" },
  "solid:stream": { w: 512, d: "M0 96C0 78 14 64 32 64H416C434 64 448 78 448 96C448 114 434 128 416 128H32C14 128 0 114 0 96ZM64 256C64 238 78 224 96 224H480C498 224 512 238 512 256C512 274 498 288 480 288H96C78 288 64 274 64 256ZM448 416C448 434 434 448 416 448H32C14 448 0 434 0 416C0 398 14 384 32 384H416C434 384 448 398 448 416Z" },
  "solid:sun": { w: 576, d: "M178 -10C186 -13 194 -12 201 -8L289 50L376 -8C383 -12 391 -13 399 -10C406 -7 411 -1 413 7L434 111L537 131C545 133 552 138 555 146C558 153 557 162 552 168L494 256L552 344C557 351 558 359 555 366C552 374 545 379 537 381L434 401L413 505C411 513 406 519 399 522C391 525 383 524 376 520L288 462L201 520C194 524 186 525 178 522C171 519 165 513 164 505L143 401L40 381C32 379 25 374 22 366C19 359 20 350 25 344L83 256L25 168C20 162 19 153 22 146C25 138 32 133 40 131L143 111L164 7C166 -1 171 -7 178 -10ZM208 256C208 212 244 176 288 176C332 176 368 212 368 256C368 300 332 336 288 336C244 336 208 300 208 256ZM416 256C416 185 359 128 288 128C217 128 160 185 160 256C160 327 217 384 288 384C359 384 416 327 416 256Z" },
  "solid:times": { w: 384, d: "M55 73C43 61 22 61 10 73C-3 86 -3 106 10 119L147 256L10 393C-3 406 -3 426 10 439C22 451 43 451 55 439L193 301L330 439C342 451 363 451 375 439C388 426 388 406 375 393L238 256L375 119C388 106 388 86 375 73C363 61 342 61 330 73L193 211L55 73Z" },
  "solid:trophy": { w: 512, d: "M144 0H368C395 0 416 22 415 48C415 54 415 59 415 64H464C490 64 513 86 511 114C504 218 451 275 393 304C378 313 362 319 346 323C326 352 305 367 288 375V448H352C370 448 384 462 384 480C384 498 370 512 352 512H160C143 512 128 498 128 480C128 462 143 448 160 448H224V375C208 367 188 353 169 327C151 322 131 315 111 304C57 273 8 216 1 114C-1 86 22 64 48 64H98C98 59 97 54 97 48C96 22 118 0 144 0ZM102 112H49C55 197 94 239 134 262C120 224 108 176 102 112ZM380 257C421 233 457 191 463 112H411C405 173 394 220 380 257Z" },
  "solid:user": { w: 448, d: "M224 248C290 248 344 194 344 128C344 62 290 8 224 8C158 8 104 62 104 128C104 194 158 248 224 248ZM194 304C96 304 16 384 16 482C16 499 29 512 46 512H402C419 512 432 499 432 482C432 384 352 304 254 304H194Z" },
  "solid:wrench": { w: 576, d: "M509 99C517 91 530 93 534 103C540 121 544 140 544 160C544 248 472 320 384 320C367 320 350 317 334 312L147 499C119 527 73 527 45 499C17 471 17 425 45 397L232 210C227 194 224 178 224 160C224 72 296 0 384 0C404 0 423 4 441 11C451 14 453 27 445 35L357 123C354 126 352 130 352 135V176C352 185 359 192 368 192H409C414 192 418 190 421 187L509 99Z" },
  "solid:xmark": { w: 384, d: "M55 73C43 61 22 61 10 73C-3 86 -3 106 10 119L147 256L10 393C-3 406 -3 426 10 439C22 451 43 451 55 439L193 301L330 439C342 451 363 451 375 439C388 426 388 406 375 393L238 256L375 119C388 106 388 86 375 73C363 61 342 61 330 73L193 211L55 73Z" }
};
const STYLE_PREFIX_MAP = {
  fas: "solid",
  "fa-solid": "solid",
  far: "regular",
  "fa-regular": "regular",
  fab: "brands",
  "fa-brands": "brands"
};
const UTILITY_CLASSES = /* @__PURE__ */ new Set(["fa-fw", "fa-spin", "fa-pulse"]);
function escapeHtmlAttr(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function resolveIcon(spec) {
  const tokens = String(spec || "").trim().split(/\s+/).filter(Boolean);
  let style = "solid";
  let iconName = "";
  const extraClasses = [];
  for (const token of tokens) {
    if (token in STYLE_PREFIX_MAP) {
      style = STYLE_PREFIX_MAP[token];
    } else if (UTILITY_CLASSES.has(token)) {
      extraClasses.push(token);
    } else if (token.startsWith("fa-") && !iconName) {
      iconName = token.slice(3);
    } else if (!token.startsWith("fa-") && !iconName) {
      iconName = token;
    } else {
      extraClasses.push(token);
    }
  }
  const key = `${style}:${iconName}`;
  const glyph = ICONS[key];
  if (!glyph) {
    throw new Error(`Unknown inline SVG icon requested: "${spec}" (resolved key: "${key}")`);
  }
  const widthEm = Number((glyph.w / 512).toFixed(4)).toString();
  return {
    key,
    style,
    iconName,
    w: glyph.w,
    d: glyph.d,
    widthEm,
    extraClasses
  };
}
function renderIconHtml(spec, extraClass = "", styleAttr = "") {
  const resolved = resolveIcon(spec);
  const classes = [
    "site-icon",
    `fa-${resolved.iconName}`,
    ...resolved.extraClasses,
    ...String(extraClass || "").trim().split(/\s+/).filter(Boolean)
  ];
  const stylePart = styleAttr ? ` style="${escapeHtmlAttr(styleAttr)}"` : "";
  return `<i class="${escapeHtmlAttr(classes.join(" "))}"${stylePart} aria-hidden="true"><svg viewBox="0 0 ${resolved.w} 512" width="${resolved.widthEm}em" height="1em" fill="currentColor" focusable="false" aria-hidden="true"><path d="${escapeHtmlAttr(resolved.d)}"/></svg></i>`;
}

const excluded = new Set(['pre', 'script', 'style', 'noscript', 'template', 'svg', 'nav']);

/** Count article prose before code toolbars and the page's table of contents are added.
 * @param {import('hast').Root} tree
 */
function estimateReadingTime(tree) {
  let han = 0;
  let words = 0;
  let formulas = 0;

  /** @param {import('hast').Root | import('hast').RootContent} node */
  function visit(node) {
    if (node.type === 'text') {
      han += node.value.match(/\p{Script=Han}/gu)?.length ?? 0;
      words += node.value.match(/[\p{Script=Latin}\p{N}]+(?:[-_'’][\p{Script=Latin}\p{N}]+)*/gu)?.length ?? 0;
      return;
    }
    if (node.type === 'element') {
      const classes = Array.isArray(node.properties.className) ? node.properties.className : [];
      if (excluded.has(node.tagName) || node.properties.hidden || classes.includes('katex-mathml')) return;
      // A display formula wraps a second .katex span containing both MathML and HTML.
      if (node.tagName === 'math' || classes.includes('katex') || classes.includes('katex-display') || classes.includes('katex-error')) {
        formulas++;
        return;
      }
    }
    if ('children' in node) node.children.forEach(visit);
  }

  visit(tree);
  // Budget three Chinese character-equivalents for a glance at each formula.
  const chineseUnits = han + formulas * 3;
  return {
    wordCount: chineseUnits + words,
    readingMinutes: Math.max(1, Math.round(chineseUnits / 400 + words / 220)),
  };
}

const require$2 = createRequire(import.meta.url);
const PROJECT_ROOT$1 = path.resolve(process.cwd());
const SOURCE_ROOT = path.join(PROJECT_ROOT$1, "source");
const { readImageDimensions } = require$2(path.join(PROJECT_ROOT$1, "scripts/lib/image-intrinsics.js"));
function escapeHtmlText(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function preprocessMathDelimiters(source) {
  const lines = source.split(/\r?\n/);
  let inCodeFence = false;
  const transformOutsideInlineCode = (line, fn) => line.split(/(`[^`]*`)/g).map((part, idx) => idx % 2 === 1 ? part : fn(part)).join("");
  return lines.map((line) => {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      return line;
    }
    if (inCodeFence) return line;
    return transformOutsideInlineCode(line, (segment) => {
      let out = segment.replace(/\\\((.+?)\\\)/g, (_m, inner) => `$${inner.trim()}$`).replace(/\\\[(.+?)\\\]/g, (_m, inner) => `$$${inner.trim()}$$`);
      const isStandaloneDisplayLine = /^\s*\$\$[\s\S]*\$\$\s*$/.test(out) || /^\s*\$\$\s*$/.test(out);
      if (!isStandaloneDisplayLine && out.includes("$$")) {
        out = out.replace(/(?<!\\)\$\$/g, "$");
      }
      return out;
    });
  }).join("\n");
}
function normalizeCodeFences(source) {
  return source.replace(/^(\s*```)([^\r\n]*)$/gm, (_full, fence, info) => {
    const trimmed = info.trim();
    if (!trimmed) return fence;
    const lang = trimmed.split(/\s+/)[0].toLowerCase();
    const safeLang = lang === "text" || lang === "plain" || lang === "plaintext" ? "text" : Object.prototype.hasOwnProperty.call(bundledLanguages, lang) ? lang : "text";
    return `${fence}${safeLang}`;
  });
}
function buildTocTreeHtml(headings) {
  if (!headings.length) return "";
  const rootNodes = [];
  const stack = [];
  for (const heading of headings) {
    const node = { heading, children: [] };
    while (stack.length && stack[stack.length - 1].heading.depth >= heading.depth) {
      stack.pop();
    }
    if (stack.length) {
      stack[stack.length - 1].children.push(node);
    } else {
      rootNodes.push(node);
    }
    stack.push(node);
  }
  const renderNodes = (nodes, isRoot) => {
    if (!nodes.length) return "";
    const listClass = isRoot ? "toc" : "toc-child";
    const items = nodes.map((node) => {
      const href = `#${encodeURIComponent(node.heading.id)}`;
      const childrenHtml = renderNodes(node.children, false);
      return `<li class="toc-item toc-level-${node.heading.depth}"><a class="toc-link" href="${href}"><span class="toc-text">${escapeHtmlText(node.heading.text)}</span></a>` + childrenHtml + "</li>";
    }).join("");
    return `<ol class="${listClass}">${items}</ol>`;
  };
  return renderNodes(rootNodes, true);
}
function extractHeadingsAndAnnotate() {
  const headingsSymbol = Symbol.for("wentao.headings");
  return (tree, file) => {
    const headings = [];
    const visit = (node) => {
      if (node.type === "element" && /^h[1-6]$/.test(String(node.tagName || ""))) {
        const depth = Number(String(node.tagName).slice(1));
        const props = node.properties || {};
        const id = String(props.id || "").trim();
        const text = extractNodeText(node).trim();
        if (id && text) {
          headings.push({ depth, id, text });
        }
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          if (child && typeof child === "object") visit(child);
        }
      }
    };
    if (tree && typeof tree === "object") visit(tree);
    file.data[headingsSymbol] = headings;
    file.data.headings = headings;
  };
}
function extractNodeText(node) {
  if (node.type === "text") return String(node.value || "");
  if (!Array.isArray(node.children)) return "";
  return node.children.map((child) => child && typeof child === "object" ? extractNodeText(child) : "").join("");
}
const recordReadingTime = () => (tree, file) => {
  file.data.reading = estimateReadingTime(tree);
};
const frameArticlePhotos = () => (tree) => {
  function visit(parent) {
    parent.children.forEach((child, index) => {
      if (child.type !== "element") return;
      const { tagName, properties } = child;
      if (tagName === "picture" || tagName === "svg" || String(properties.className).split(/[,\s]+/).includes("swiper-slide")) return;
      if (tagName !== "img") {
        visit(child);
      } else if (/\.(?:webp|jpe?g|avif)(?:$|[?#])/i.test(String(properties.src)) && !(Number(properties.width) > 0 && Number(properties.width) <= 64)) {
        parent.children[index] = {
          type: "element",
          tagName: "span",
          properties: { className: ["article-photo-frame"] },
          children: [child]
        };
      }
    });
  }
  visit(tree);
};
const processorPromise = Promise.resolve(
  unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkRehype, { allowDangerousHtml: true }).use(rehypeRaw).use(rehypeSlug).use(extractHeadingsAndAnnotate).use(rehypeKatex, { strict: false, throwOnError: false }).use(recordReadingTime).use(frameArticlePhotos).use(rehypeShiki, {
    theme: "github-light",
    colorReplacements: {
      "#24292e": "#332f2a",
      "#d73a49": "#88402f",
      "#e36209": "#79502d",
      "#6f42c1": "#51476d",
      "#005cc5": "#31546c",
      "#032f62": "#3b5b48",
      "#6a737d": "#686156"
    },
    fallbackLanguage: "text",
    addLanguageClass: true
  }).use(rehypeStringify, { allowDangerousHtml: true })
);
function wrapTablesAndCodeBlocks(html) {
  const withCodeChrome = html.replace(
    /<pre\b([^>]*\bclass="[^"]*\bshiki\b[^"]*"[^>]*)>([\s\S]*?)<\/pre>/gi,
    (_full, attrs, inner) => {
      const langMatch = attrs.match(/\blanguage-([a-z0-9_+-]+)/i) || inner.match(/<code\b[^>]*\bclass="[^"]*\blanguage-([a-z0-9_+-]+)/i);
      const lang = (langMatch?.[1] || "code").toUpperCase();
      return `<figure class="highlight ${lang.toLowerCase()}"><div class="highlight-tools"><span class="code-lang">${escapeHtmlText(lang)}</span><button type="button" class="copy-button" aria-label="复制代码" title="复制代码">${renderIconHtml("fas fa-paste")}<span class="copy-button__label">复制</span></button></div><pre${attrs}>${inner}</pre></figure>`;
    }
  );
  return withCodeChrome.replace(/<table>([\s\S]*?)<\/table>/gi, '<div class="table-wrap"><table>$1</table></div>');
}
function decorateArticleImages(html, slug, postUrlPath) {
  const assetRoot = path.resolve(SOURCE_ROOT, "_posts", slug);
  const baseUrl = new URL(postUrlPath, "https://wentao2297.github.io");
  let imgIndex = 0;
  return html.replace(/<img\b[^>]*>/gi, (original) => {
    let tag = original;
    const isFirst = imgIndex++ === 0;
    const desiredLoading = slug === "STM32" && isFirst ? "eager" : "lazy";
    if (/\bloading\s*=/i.test(tag)) {
      if (slug === "STM32" && isFirst) {
        tag = tag.replace(/\bloading\s*=\s*(["'])[^"']*\1/i, 'loading="eager"');
      }
    } else {
      tag = tag.replace(/(\s*\/?>)$/, ` loading="${desiredLoading}"$1`);
    }
    if (!/\bdecoding\s*=/i.test(tag)) {
      tag = tag.replace(/(\s*\/?>)$/, ' decoding="async"$1');
    }
    if (/\s(?:width|height)\s*=/i.test(tag)) return tag;
    const srcMatch = tag.match(/\bsrc\s*=\s*(["'])([^"']+)\1/i);
    if (!srcMatch) return tag;
    try {
      const imageUrl = new URL(srcMatch[2], baseUrl);
      if (imageUrl.origin !== baseUrl.origin) return tag;
      const decodedPathname = decodeURIComponent(imageUrl.pathname);
      if (!/\.(?:png|webp)$/i.test(decodedPathname)) return tag;
      const file = decodedPathname.startsWith(postUrlPath) ? path.resolve(assetRoot, decodedPathname.slice(postUrlPath.length)) : path.resolve(SOURCE_ROOT, `.${decodedPathname}`);
      if (!file.startsWith(SOURCE_ROOT + path.sep) || !fs.existsSync(file)) return tag;
      const size = readImageDimensions(file);
      if (size) {
        tag = tag.replace(
          /(\s*\/?>)$/,
          ` width="${size.width}" height="${size.height}" data-article-intrinsic$1`
        );
      }
    } catch {
    }
    return tag;
  });
}
async function renderPostMarkdown(rawMarkdown, slug, postUrlPath) {
  const prepared = normalizeCodeFences(preprocessMathDelimiters(rawMarkdown));
  const processor = await processorPromise;
  const vfile = await processor.process(prepared);
  const headings = Array.isArray(vfile.data.headings) ? vfile.data.headings : [];
  const rawHtml = String(vfile);
  const withChrome = wrapTablesAndCodeBlocks(rawHtml);
  const html = decorateArticleImages(withChrome, slug, postUrlPath);
  const hasMath = /class="katex(?:-display)?[\s"]/.test(html);
  const hasCode = /<figure\s+class="highlight\b/.test(html);
  return {
    html,
    reading: vfile.data.reading,
    tocHtml: buildTocTreeHtml(headings),
    headings,
    hasMath,
    hasCode
  };
}

const require$1 = createRequire(import.meta.url);
const PROJECT_ROOT = path.resolve(process.cwd());
const { stripHtmlToText } = require$1(path.join(PROJECT_ROOT, "scripts/lib/search-index.js"));
let cachedPostsPromise = null;
let cachedPostsSignature = "";
function getPostsSignature() {
  const postsDir = path.join(PROJECT_ROOT, "source/_posts");
  try {
    const entries = fs.readdirSync(postsDir).filter((name) => name.endsWith(".md")).sort();
    return entries.map((name) => {
      const stat = fs.statSync(path.join(postsDir, name));
      return `${name}:${stat.size}:${Math.trunc(stat.mtimeMs)}`;
    }).join("|");
  } catch {
    return "";
  }
}
function getPostCount() {
  const postsDir = path.join(PROJECT_ROOT, "source/_posts");
  try {
    return fs.readdirSync(postsDir).filter((name) => name.endsWith(".md")).length;
  } catch {
    return 0;
  }
}
async function buildAllPosts() {
  const entries = readPostFileEntries(PROJECT_ROOT);
  const renderedPosts = await Promise.all(
    entries.map(async (entry) => {
      const rendered = await renderPostMarkdown(entry.content, entry.slug, entry.urlPath);
      const section = String(entry.data.section || "").trim();
      const sectionLabel = section && SITE_CONFIG.contentSections[section] || section;
      const plainText = stripHtmlToText(rendered.html);
      const isUpdated = entry.updatedInfo.dateStr !== entry.dateInfo.dateStr;
      const description = String(entry.data.description || "").trim();
      const excerpt = (description || plainText).replace(/\s+/g, " ").trim().slice(0, 150);
      const post = {
        slug: entry.slug,
        title: String(entry.data.title || entry.slug).trim(),
        description,
        section,
        sectionLabel,
        urlPath: entry.urlPath,
        dateInfo: entry.dateInfo,
        updatedInfo: entry.updatedInfo,
        topImg: entry.data.top_img === true,
        cover: String(entry.data.cover || "").trim(),
        mathjax: Boolean(entry.data.mathjax),
        autodrivingSwiper: Boolean(entry.data.autodriving_swiper),
        comments: entry.data.comments !== false,
        copyright: entry.data.copyright !== false,
        aside: entry.data.aside !== false,
        tocNumber: typeof entry.data.toc_number === "boolean" ? entry.data.toc_number : void 0,
        tocExpand: typeof entry.data.toc_expand === "boolean" ? entry.data.toc_expand : void 0,
        tocSimple: typeof entry.data.toc_style_simple === "boolean" ? entry.data.toc_style_simple : void 0,
        html: rendered.html,
        plainText,
        excerpt,
        wordCount: rendered.reading.wordCount,
        readingMinutes: rendered.reading.readingMinutes,
        isUpdated,
        tocHtml: rendered.tocHtml,
        headings: rendered.headings,
        hasMath: rendered.hasMath,
        hasCode: rendered.hasCode,
        prev: null,
        next: null
      };
      return post;
    })
  );
  const toSummary = (p) => p ? {
    slug: p.slug,
    title: p.title,
    description: p.description,
    section: p.section,
    sectionLabel: p.sectionLabel,
    urlPath: p.urlPath,
    dateInfo: p.dateInfo,
    updatedInfo: p.updatedInfo,
    topImg: p.topImg,
    cover: p.cover,
    mathjax: p.mathjax,
    autodrivingSwiper: p.autodrivingSwiper,
    comments: p.comments,
    copyright: p.copyright,
    aside: p.aside,
    tocNumber: p.tocNumber,
    tocExpand: p.tocExpand,
    tocSimple: p.tocSimple
  } : null;
  renderedPosts.forEach((post, index) => {
    post.prev = toSummary(renderedPosts[index + 1]);
    post.next = toSummary(renderedPosts[index - 1]);
  });
  return renderedPosts;
}
function getAllPosts() {
  if (process.env.NODE_ENV === "development") {
    const signature = getPostsSignature();
    if (!cachedPostsPromise || signature !== cachedPostsSignature) {
      cachedPostsSignature = signature;
      cachedPostsPromise = buildAllPosts();
    }
    return cachedPostsPromise;
  }
  if (!cachedPostsPromise) {
    cachedPostsPromise = buildAllPosts();
  }
  return cachedPostsPromise;
}

export { SITE_CONFIG as S, getSiteLastUpdated as a, getPostCount as b, fullUrlFor as f, getAllPosts as g, resolveIcon as r };
