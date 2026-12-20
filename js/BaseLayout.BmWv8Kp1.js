import { b as createAstro, c as createComponent, d as addAttribute, e as renderScript, a as renderTemplate, m as maybeRenderHead, r as renderComponent, f as renderSlot, g as renderHead, u as unescapeHTML } from './astro/server.28a_LnTs.js';
import 'piccolore';
import 'clsx';
/* empty css                         */
import { S as SITE_CONFIG, f as fullUrlFor, g as getSiteLastUpdated } from './site-config.D5EHtAzp.js';
import { f as getMemorableMomentsData, h as getListedProjects, c as getHomeFeatures, a as getChampionships, g as getAboutPage, k as safeJsonForHtml } from './data.Djr87j22.js';
import { r as resolveIcon, a as getPostCount } from './posts.BwAXAiFY.js';
import fs from 'node:fs';
import path from 'node:path';

const $$Astro$8 = createAstro("https://wentao2297.github.io");
const $$ClientRouter = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$8, $$props, $$slots);
  Astro2.self = $$ClientRouter;
  const { fallback = "animate" } = Astro2.props;
  return renderTemplate`<meta name="astro-view-transitions-enabled" content="true"><meta name="astro-view-transitions-fallback"${addAttribute(fallback, "content")}>${renderScript($$result, "/home/runner/work/myblog-source/myblog-source/node_modules/astro/components/ClientRouter.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/runner/work/myblog-source/myblog-source/node_modules/astro/components/ClientRouter.astro", void 0);

function images(...urls) {
  return [...new Set(urls.filter((url) => !!url && /^\/(?!\/).*\.webp(?:[?#].*)?$/i.test(url)))];
}
function momentPreview(cover, thumbnail) {
  return cover || (thumbnail?.includes("/thumbs/") ? thumbnail : void 0);
}
let builtManifest;
function getRouteHeroImages() {
  if (builtManifest) return builtManifest;
  const { moments, details } = getMemorableMomentsData();
  const projects = getListedProjects();
  const { featuredMoments, featuredProjects } = getHomeFeatures(details, projects);
  const champion = getChampionships()[0];
  const manifest = {
    "/": images(
      ...featuredMoments.map((m) => momentPreview(m.cover, m.photos[0]?.thumbnail.src)),
      ...featuredProjects.map((p) => p.cover)
    ),
    "/about/": images(getAboutPage().bannerSrc),
    "/projects/": images(...projects.map((p) => p.cover)),
    "/champions/": images(champion?.cover, champion?.mvp?.image),
    "/memorable-moments/": images(...moments.slice(0, 4).map((m) => momentPreview(m.cover, m.photos[0])))
  };
  for (const moment of details) {
    manifest[moment.url] = images(momentPreview(moment.cover, moment.photos[0]?.thumbnail.src));
  }
  builtManifest = manifest;
  return manifest;
}

const $$Astro$7 = createAstro("https://wentao2297.github.io");
const $$Icon = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$7, $$props, $$slots);
  Astro2.self = $$Icon;
  const { name, class: className = "", style } = Astro2.props;
  const { iconName, w, d, widthEm, extraClasses } = resolveIcon(name);
  return renderTemplate`${maybeRenderHead()}<i${addAttribute(["site-icon", `fa-${iconName}`, ...extraClasses, className], "class:list")}${addAttribute(style, "style")} aria-hidden="true"> <svg${addAttribute(`0 0 ${w} 512`, "viewBox")}${addAttribute(`${widthEm}em`, "width")} height="1em" fill="currentColor" focusable="false" aria-hidden="true"> <path${addAttribute(d, "d")}></path> </svg> </i>`;
}, "/home/runner/work/myblog-source/myblog-source/src/components/Icon.astro", void 0);

const $$Astro$6 = createAstro("https://wentao2297.github.io");
const $$MenuItems = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$6, $$props, $$slots);
  Astro2.self = $$MenuItems;
  const { currentPath = "/", showIcons = true } = Astro2.props;
  function normalize(p) {
    const n = p.replace(/\/index\.html$/, "/").replace(/\/+$/, "");
    return n || "/";
  }
  const normCurrent = normalize(currentPath);
  const STUDY_JOURNEY_SUBROUTES = ["/ecust", "/notes", "/university-life"];
  function isLinkActive(link) {
    if (/^https?:\/\//i.test(link)) return false;
    const normLink = normalize(link);
    if (normLink === "/") return normCurrent === "/";
    if (normCurrent === normLink || normCurrent.startsWith(`${normLink}/`)) return true;
    if (normLink === "/study-journey") {
      return STUDY_JOURNEY_SUBROUTES.some((prefix) => normCurrent === prefix || normCurrent.startsWith(`${prefix}/`));
    }
    return false;
  }
  return renderTemplate`${maybeRenderHead()}<div class="menus_items"> ${SITE_CONFIG.navMenu.map((item) => {
    if (!item.children) {
      const active = item.link ? isLinkActive(item.link) : false;
      return renderTemplate`<div class="menus_item"> <a${addAttribute(["site-page", { active }], "class:list")}${addAttribute(item.link, "href")}${addAttribute(active ? "page" : void 0, "aria-current")}> ${showIcons && item.icon && renderTemplate`${renderComponent($$result, "Icon", $$Icon, { "name": `fa-fw ${item.icon}` })}`} <span>${` ${item.label}`}</span> </a> </div>`;
    }
    const hasActiveChild = item.children.some((child) => isLinkActive(child.link));
    return renderTemplate`<div class="menus_item"> <span${addAttribute(["site-page", "group", { hide: item.hide, active: hasActiveChild }], "class:list")} role="button" tabindex="0" aria-haspopup="true" aria-expanded="false"> ${showIcons && item.icon && renderTemplate`${renderComponent($$result, "Icon", $$Icon, { "name": `fa-fw ${item.icon}` })}`} <span>${` ${item.label}`}</span> ${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-chevron-down" })} </span> <ul class="menus_item_child"> ${item.children.map((child) => {
      const childActive = isLinkActive(child.link);
      return renderTemplate`<li> <a${addAttribute(["site-page", "child", { active: childActive }], "class:list")}${addAttribute(child.link, "href")}${addAttribute(child.external ? "_blank" : void 0, "target")}${addAttribute(child.external ? "noopener noreferrer" : void 0, "rel")}${addAttribute(childActive ? "page" : void 0, "aria-current")}> ${showIcons && child.icon && renderTemplate`${renderComponent($$result, "Icon", $$Icon, { "name": `fa-fw ${child.icon}` })}`} <span>${` ${child.label}`}</span> </a> </li>`;
    })} </ul> </div>`;
  })} </div>`;
}, "/home/runner/work/myblog-source/myblog-source/src/components/MenuItems.astro", void 0);

const $$NavProfile = createComponent(($$result, $$props, $$slots) => {
  const months = Array.from({ length: 12 }, (_, index) => index + 1);
  const weeks = Array.from({ length: 48 }, (_, index) => index);
  const timeUnits = ["\u5E74", "\u6708", "\u65E5", "\u65F6", "\u5206", "\u79D2"];
  const currentYear = (/* @__PURE__ */ new Date()).getFullYear();
  return renderTemplate`${maybeRenderHead()}<section id="nav-profile" class="nav-profile" aria-label="站点信息" tabindex="-1" hidden${addAttribute(SITE_CONFIG.runtimeDateIso, "data-start")} data-usage-url="/data/codex-usage.json"${addAttribute(SITE_CONFIG.codexUsageApiUrl, "data-usage-api")}> <div class="nav-profile__body"> <div class="nav-profile__activity"> <div class="nav-profile__months" aria-hidden="true"> ${months.map((month) => renderTemplate`<span>${month}</span>`)} </div> <div class="nav-profile__heatmap" role="img" aria-label="Codex 最近48周 Token用量，正在加载"> ${weeks.map(() => renderTemplate`<span class="nav-profile__week" data-level="0" title="Token用量正在加载"></span>`)} </div> </div> <div class="nav-profile__stats"> <div class="nav-profile__since"> <strong>已运行</strong> <span>自 ${SITE_CONFIG.runtimeDateLabel}</span> </div> <div class="nav-profile__runtime" aria-label="网站运行时长"> ${timeUnits.map((unit, index) => renderTemplate`<span> <strong${addAttribute(index, "data-profile-time")}>--</strong> <small>${unit}</small> </span>`)} </div> </div> </div> <button class="nav-profile__year" type="button" aria-label="翻转年进度，查看时间提醒" aria-pressed="false"> <span class="nav-profile__year-inner"> <span class="nav-profile__year-front" aria-hidden="false"> <span class="nav-profile__progress-label"> <span>今年已过</span> <strong data-profile-percent="year">--%</strong> </span> <progress max="100" value="0" data-profile-progress="year" aria-label="今年已过"></progress> </span> <span class="nav-profile__year-back" aria-hidden="true"> <span> <span data-profile-year>${currentYear}</span>
居然过去这么多天了？有没有好好珍惜时间呢？
</span> </span> </span> </button> </section>`;
}, "/home/runner/work/myblog-source/myblog-source/src/components/NavProfile.astro", void 0);

const $$Astro$5 = createAstro("https://wentao2297.github.io");
const $$DockMusicPlayer = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$5, $$props, $$slots);
  Astro2.self = $$DockMusicPlayer;
  const DEFAULT_MUSIC_API_BASE = "https://wentao-blog-admin-production.wentao-gitalk.workers.dev/api/public/music";
  const configuredMusicApi = SITE_CONFIG.musicApiBaseUrl;
  const {
    musicApiBaseUrl = configuredMusicApi.trim() ? configuredMusicApi.trim() : DEFAULT_MUSIC_API_BASE
  } = Astro2.props;
  const hasMusicShelfPage = fs.existsSync(path.resolve(process.cwd(), "src/pages/music.astro"));
  const shelfHref = hasMusicShelfPage ? "/music/" : void 0;
  return renderTemplate`${maybeRenderHead()}<div id="dock-music-player" class="capsule-music" data-playing="false" data-demo-vinyl="true" data-playlist-open="false"${addAttribute(musicApiBaseUrl, "data-music-api")}${addAttribute(SITE_CONFIG.avatar, "data-default-avatar")}> <button class="capsule-tool capsule-music__trigger" type="button" data-dock-music-toggle aria-controls="dock-music-panel" aria-expanded="false" aria-label="音乐播放器" title="音乐播放器"> <span class="capsule-music__trigger-icon" aria-hidden="true"> <svg class="capsule-music__note-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"> <path d="M9 18V6.2a1 1 0 0 1 .76-.97l8.5-2.1A1 1 0 0 1 19.5 4.1V15.5"></path> <circle cx="6.75" cy="18" r="2.25"></circle> <circle cx="17.25" cy="15.5" r="2.25"></circle> </svg> <span class="capsule-music__live-bars"> <i></i><i></i><i></i> </span> </span> </button> <div id="dock-music-panel" class="capsule-music__panel" role="region" aria-label="音乐播放控制面板" hidden> <div class="capsule-music__inner"> <div class="capsule-music__folio"> <span class="capsule-music__folio-state"> <span class="capsule-music__folio-dot" aria-hidden="true"></span> <span class="capsule-music__folio-text" data-dock-music-badge>音乐</span> </span> <button class="capsule-music__close" type="button" data-dock-music-close aria-label="收起播放器"> <svg viewBox="0 0 24 24" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"> <path d="M6 6l12 12M18 6 6 18"></path> </svg> </button> </div> <div class="capsule-music__head"> <div class="capsule-music__cover-btn" data-dock-music-play role="button" tabindex="0" aria-pressed="false" aria-label="播放或暂停"> <img${addAttribute(SITE_CONFIG.avatar, "src")} alt="" width="54" height="54" loading="lazy" decoding="async" data-dock-music-cover> <span class="capsule-music__cover-overlay" aria-hidden="true"> <span class="capsule-music__play-icon capsule-music__play-icon--play"> <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"> <path d="M8.2 5.3a1.2 1.2 0 0 1 1.84-1.02l9.7 6.18a1.2 1.2 0 0 1 0 2.04l-9.7 6.18A1.2 1.2 0 0 1 8.2 17.66V5.3z"></path> </svg> </span> <span class="capsule-music__play-icon capsule-music__play-icon--pause"> <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"> <rect x="6.5" y="5" width="3.8" height="14" rx="1.6"></rect> <rect x="13.7" y="5" width="3.8" height="14" rx="1.6"></rect> </svg> </span> </span> </div> <div class="capsule-music__meta"> <p class="capsule-music__title" data-dock-music-title>音乐</p> <p class="capsule-music__subtitle" data-dock-music-status aria-live="polite">暂无曲目</p> <p class="capsule-music__lyric" data-dock-music-lyric aria-live="polite" hidden></p> </div> </div> <div class="capsule-music__progress" data-dock-music-progress-wrap> <input class="capsule-music__seek" type="range" min="0" max="100" step="0.1" value="0" data-dock-music-seek aria-label="播放进度" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"> <div class="capsule-music__times"> <span class="capsule-music__time" data-dock-music-current>00:00</span> <span class="capsule-music__time" data-dock-music-duration>00:00</span> </div> </div> <div class="capsule-music__transport" data-dock-music-transport> <button class="capsule-music__icon-btn capsule-music__mode-btn" type="button" data-dock-music-mode data-mode="list" aria-label="播放模式：列表循环" title="列表循环"> <svg class="capsule-music__mode-icon capsule-music__mode-icon--list" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M17 2.5 20.5 6 17 9.5"></path> <path d="M3.5 11v-1a4 4 0 0 1 4-4h13"></path> <path d="M7 21.5 3.5 18 7 14.5"></path> <path d="M20.5 13v1a4 4 0 0 1-4 4h-13"></path> </svg> <svg class="capsule-music__mode-icon capsule-music__mode-icon--one" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M17 2.5 20.5 6 17 9.5"></path> <path d="M3.5 11v-1a4 4 0 0 1 4-4h13"></path> <path d="M7 21.5 3.5 18 7 14.5"></path> <path d="M20.5 13v1a4 4 0 0 1-4 4h-13"></path> <path d="M11.2 10.4 12.4 9.5v5"></path> </svg> <svg class="capsule-music__mode-icon capsule-music__mode-icon--shuffle" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M16 3h5v5"></path> <path d="M4 20 21 3"></path> <path d="M21 16v5h-5"></path> <path d="M15 15 21 21"></path> <path d="M4 4l5 5"></path> </svg> </button> <div class="capsule-music__transport-main"> <button class="capsule-music__icon-btn" type="button" data-dock-music-prev aria-label="上一首" title="上一首"> <svg viewBox="0 0 24 24" width="14.5" height="14.5" fill="currentColor" aria-hidden="true"> <rect x="4.5" y="5.5" width="2.1" height="13" rx="1.05"></rect> <path d="M18.3 6.1a1.25 1.25 0 0 0-1.92-1.05l-8.1 5.4a1.25 1.25 0 0 0 0 2.1l8.1 5.4a1.25 1.25 0 0 0 1.92-1.05V6.1z"></path> </svg> </button> <button class="capsule-music__play-circle" type="button" data-dock-music-play aria-pressed="false" aria-label="播放" title="播放"> <span class="capsule-music__play-icon capsule-music__play-icon--play"> <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"> <path d="M8.2 5.3a1.2 1.2 0 0 1 1.84-1.02l9.7 6.18a1.2 1.2 0 0 1 0 2.04l-9.7 6.18A1.2 1.2 0 0 1 8.2 17.66V5.3z"></path> </svg> </span> <span class="capsule-music__play-icon capsule-music__play-icon--pause"> <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"> <rect x="6.5" y="5" width="3.8" height="14" rx="1.6"></rect> <rect x="13.7" y="5" width="3.8" height="14" rx="1.6"></rect> </svg> </span> </button> <button class="capsule-music__icon-btn" type="button" data-dock-music-next aria-label="下一首" title="下一首"> <svg viewBox="0 0 24 24" width="14.5" height="14.5" fill="currentColor" aria-hidden="true"> <rect x="17.4" y="5.5" width="2.1" height="13" rx="1.05"></rect> <path d="M5.7 6.1a1.25 1.25 0 0 1 1.92-1.05l8.1 5.4a1.25 1.25 0 0 1 0 2.1l-8.1 5.4A1.25 1.25 0 0 1 5.7 16.9V6.1z"></path> </svg> </button> </div> <div class="capsule-music__volume" data-dock-music-volume-wrap> <div class="capsule-music__volume-tray"> <input class="capsule-music__volume-slider" type="range" min="0" max="1" step="0.02" value="0.85" data-dock-music-volume aria-label="音量"> </div> <button class="capsule-music__icon-btn capsule-music__mute-btn" type="button" data-dock-music-mute data-muted="false" aria-pressed="false" aria-label="静音" title="静音"> <svg class="capsule-music__vol-icon capsule-music__vol-icon--on" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M11 5 6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19V5z"></path> <path d="M15.2 8.8a4.5 4.5 0 0 1 0 6.4"></path> <path d="M18.2 6.2a8.2 8.2 0 0 1 0 11.6"></path> </svg> <svg class="capsule-music__vol-icon capsule-music__vol-icon--muted" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M11 5 6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19V5z"></path> <path d="m16 9.5 5 5"></path> <path d="m21 9.5-5 5"></path> </svg> </button> </div> </div> <div class="capsule-music__controls capsule-music__footer"> <button class="capsule-music__play-btn capsule-music__demo-btn" type="button" data-dock-music-play aria-pressed="false" aria-label="播放音乐"> <span class="capsule-music__play-icon capsule-music__play-icon--play"> <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"> <path d="M8.2 5.3a1.2 1.2 0 0 1 1.84-1.02l9.7 6.18a1.2 1.2 0 0 1 0 2.04l-9.7 6.18A1.2 1.2 0 0 1 8.2 17.66V5.3z"></path> </svg> </span> <span class="capsule-music__play-icon capsule-music__play-icon--pause"> <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"> <rect x="6.5" y="5" width="3.8" height="14" rx="1.6"></rect> <rect x="13.7" y="5" width="3.8" height="14" rx="1.6"></rect> </svg> </span> <span data-dock-music-btn-label>播放</span> </button> <button class="capsule-music__playlist-toggle" type="button" data-dock-music-playlist-toggle aria-expanded="false" aria-controls="dock-music-playlist" hidden> <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M4 6h12"></path> <path d="M4 11h12"></path> <path d="M4 16h8"></path> <path d="M17 17.5V10l3.5-1"></path> <circle cx="15.5" cy="17.5" r="1.5"></circle> </svg> <span data-dock-music-playlist-label>歌单 · 0</span> <svg class="capsule-music__playlist-chevron" viewBox="0 0 24 24" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="m7 10 5 5 5-5"></path> </svg> </button> <a class="capsule-music__shelf-link"${addAttribute(shelfHref, "href")} data-dock-music-shelf-url="/music/"> <span>音乐页</span> <svg class="capsule-music__shelf-arrow" viewBox="0 0 24 24" width="11.5" height="11.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M7 17 17 7"></path> <path d="M9 7h8v8"></path> </svg> </a> </div> <div id="dock-music-playlist" class="capsule-music__playlist" aria-hidden="true"> <div class="capsule-music__playlist-clip"> <ul class="capsule-music__playlist-list" role="listbox" aria-label="歌单" data-dock-music-playlist-list></ul> </div> </div> </div> </div> </div>`;
}, "/home/runner/work/myblog-source/myblog-source/src/components/DockMusicPlayer.astro", void 0);

const $$Astro$4 = createAstro("https://wentao2297.github.io");
const $$HeaderNav = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$4, $$props, $$slots);
  Astro2.self = $$HeaderNav;
  const { headerClass, globalPageType, pageTitle, currentPath } = Astro2.props;
  const isPost = globalPageType === "post";
  return renderTemplate`${maybeRenderHead()}<header id="page-header"${addAttribute(headerClass, "class")} data-astro-transition-persist="site-header"> <nav id="nav"${addAttribute(["show", { "capsule-has-reading-context": isPost }], "class:list")}> <span id="blog-info"> <a class="nav-site-title" href="/" aria-controls="nav-profile" aria-expanded="false"${addAttribute(`${SITE_CONFIG.title}\uFF0C\u5411\u4E0B\u65B9\u5411\u952E\u5C55\u5F00\u7AD9\u70B9\u4FE1\u606F`, "aria-label")}> <span class="site-name">${SITE_CONFIG.title}</span> <span class="nav-signature" aria-hidden="true"> <img${addAttribute(SITE_CONFIG.avatar, "src")} alt="" width="24" height="24">
Wentao
</span> </a> <a${addAttribute(["nav-page-title", { "is-hidden": !isPost }], "class:list")} href="#body-wrap" title="回到文章顶部" aria-label="当前阅读章节，点击回到文章顶部"> <span class="nav-page-title__dot" aria-hidden="true"></span> <span class="site-name nav-page-title__text" data-reading-heading>${pageTitle || SITE_CONFIG.title}</span> </a> </span> ${renderComponent($$result, "NavProfile", $$NavProfile, {})} <div id="menus"> <div class="capsule-menu-surface" aria-label="主导航"> ${renderComponent($$result, "MenuItems", $$MenuItems, { "currentPath": currentPath, "showIcons": false })} <button id="toggle-menu" type="button" aria-label="打开菜单" aria-controls="sidebar-menus" aria-expanded="false"> <span class="site-page"> ${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-bars fa-fw" })} </span> </button> </div> </div> <div class="capsule-tools" aria-label="站点工具"> <div id="capsule-search-panel" class="capsule-search-shell dashboard-search-shell" aria-label="站内搜索"> <form class="dashboard-search" role="search" aria-label="站内搜索" data-search-live="true"> <button class="dashboard-search__submit" type="submit" data-capsule-search aria-label="搜索" title="搜索" aria-expanded="false" aria-controls="capsule-search-input"> ${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-search" })} </button> <input id="capsule-search-input" class="dashboard-search__input" type="search" role="combobox" aria-autocomplete="list" placeholder="搜索" autocomplete="off" aria-label="搜索标题、描述或内容" aria-controls="capsule-search-options" aria-expanded="false"> </form> </div> ${renderComponent($$result, "DockMusicPlayer", $$DockMusicPlayer, { "musicApiBaseUrl": SITE_CONFIG.musicApiBaseUrl })} <button id="capsule-theme-toggle" class="capsule-tool capsule-theme-toggle" type="button" data-theme-toggle aria-label="切换墨纸夜读" aria-pressed="false" title="切换墨纸夜读"> <span class="theme-icon theme-icon--moon" aria-hidden="true">${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-moon" })}</span> <span class="theme-icon theme-icon--sun" aria-hidden="true">${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-sun" })}</span> </button> </div> <div id="capsule-search-results" class="dashboard-search-results" aria-hidden="true" hidden> <p class="dashboard-search-results__status" aria-live="polite"></p> <ul id="capsule-search-options" class="dashboard-search-results__list" role="listbox" aria-label="搜索结果"></ul> </div> <span class="capsule-reading-progress" aria-hidden="true"> <span class="capsule-reading-progress__bar"></span> </span> </nav> </header>`;
}, "/home/runner/work/myblog-source/myblog-source/src/components/HeaderNav.astro", "self");

var __freeze$1 = Object.freeze;
var __defProp$1 = Object.defineProperty;
var __template$1 = (cooked, raw) => __freeze$1(__defProp$1(cooked, "raw", { value: __freeze$1(cooked.slice()) }));
var _a$1;
const $$Astro$3 = createAstro("https://wentao2297.github.io");
const $$PaperOpening = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$3, $$props, $$slots);
  Astro2.self = $$PaperOpening;
  return renderTemplate(_a$1 || (_a$1 = __template$1(["", `<div id="paper-opening" aria-hidden="true"> <div class="opening-leaf"> <div class="opening-signature">Wentao</div> <div class="opening-rule"><span></span></div> <div class="opening-caption"> <span data-opening-percent>00%</span> </div> </div> </div> <script>
  (() => {
    const root = document.documentElement;
    if (!root.hasAttribute('data-paper-opening')) return;
    const gutter = window.innerWidth - root.getBoundingClientRect().width;
    if (gutter <= 0) return;
    root.style.setProperty('--opening-gutter', gutter + 'px');
    const curtain = document.getElementById('paper-opening');
    curtain.setAttribute('data-gutter', '');
    const saved = history.state;
    if (CSS.supports('selector(::-webkit-scrollbar)') && (saved?.scrollX || saved?.scrollY)) {
      // Astro restores a history entry on the viewport. Until reveal the body owns that position.
      document.addEventListener('DOMContentLoaded', () => {
        if (curtain.isConnected) document.body.scrollTo({ left: saved.scrollX, top: saved.scrollY, behavior: 'instant' });
      }, { once: true });
    }
    document.addEventListener('paper:opening-complete', () => root.style.removeProperty('--opening-gutter'), { once: true });
  })();
<\/script> `])), maybeRenderHead());
}, "/home/runner/work/myblog-source/myblog-source/src/components/PaperOpening.astro", void 0);

const $$Astro$2 = createAstro("https://wentao2297.github.io");
const $$MobileSidebar = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$2, $$props, $$slots);
  Astro2.self = $$MobileSidebar;
  const { postCount, currentPath } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<div id="sidebar" data-astro-transition-persist="site-sidebar"> <div id="menu-mask"></div> <div id="sidebar-menus"> <div class="mobile-menu-profile"> <div class="avatar-img text-center"> <img${addAttribute(SITE_CONFIG.avatar, "src")} alt="avatar" width="110" height="110"> </div> <div class="mobile-menu-profile__meta"> <div class="mobile-menu-name">${SITE_CONFIG.author}</div> <div class="mobile-menu-tagline">${SITE_CONFIG.description}</div> <div class="mobile-menu-posts" aria-label="文章数量"> <span class="mobile-menu-posts__count">${postCount}</span> <span class="mobile-menu-posts__label">Posts</span> </div> </div> </div> ${renderComponent($$result, "MenuItems", $$MenuItems, { "currentPath": currentPath, "showIcons": true })} <div class="mobile-menu-footer"> <div class="mobile-menu-footer__inner"> <div class="mobile-menu-footer__actions"> <button class="mobile-theme-toggle" type="button" data-theme-toggle aria-label="切换墨纸夜读" aria-pressed="false"> <span class="theme-icon theme-icon--moon" aria-hidden="true">${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-moon" })}</span> <span class="theme-icon theme-icon--sun" aria-hidden="true">${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-sun" })}</span> <span class="mobile-theme-toggle__label" data-theme-label>墨纸夜读</span> </button> <button class="mobile-music-toggle" type="button" data-mobile-music-toggle aria-label="播放音乐" aria-pressed="false" title="播放音乐"> <span class="mobile-music-toggle__icon" aria-hidden="true">${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-music" })}</span> <span class="mobile-music-toggle__label" data-mobile-music-label>音乐</span> </button> </div> <button id="mobile-menu-close" class="mobile-menu-close" type="button" aria-label="关闭菜单"> ${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-xmark" })} <span class="mobile-menu-close__label">关闭</span> </button> </div> </div> </div> </div>`;
}, "/home/runner/work/myblog-source/myblog-source/src/components/MobileSidebar.astro", "self");

const $$Astro$1 = createAstro("https://wentao2297.github.io");
const $$Rightside = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$1, $$props, $$slots);
  Astro2.self = $$Rightside;
  const { showToc = false, hasComments = false } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<div id="rightside"> <div id="rightside-config-show"> ${showToc && renderTemplate`<button id="mobile-toc-button" class="close" type="button" title="目录" aria-controls="card-toc" aria-expanded="false" onclick="window.toggleMobileToc && window.toggleMobileToc()"> ${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-list-ul" })} </button>`} ${hasComments && renderTemplate`<a id="to_comment" href="#post-comment" title="直达评论"> ${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-comments" })} </a>`} <button id="go-up" type="button" title="回到顶部"> ${renderComponent($$result, "Icon", $$Icon, { "name": "fas fa-arrow-up" })} </button> </div> </div>`;
}, "/home/runner/work/myblog-source/myblog-source/src/components/Rightside.astro", void 0);

var __freeze = Object.freeze;
var __defProp = Object.defineProperty;
var __template = (cooked, raw) => __freeze(__defProp(cooked, "raw", { value: __freeze(cooked.slice()) }));
var _a, _b;
const $$Astro = createAstro("https://wentao2297.github.io");
const $$BaseLayout = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro, $$props, $$slots);
  Astro2.self = $$BaseLayout;
  const {
    title = "",
    description = SITE_CONFIG.description,
    globalPageType = "page",
    pageType = "",
    aside = false,
    showToc = false,
    hasComments = false,
    hasMath = false,
    ogType = globalPageType === "post" ? "article" : "website",
    ogImage = SITE_CONFIG.avatar,
    datePublished,
    dateModified,
    canonicalPath
  } = Astro2.props;
  const postCount = getPostCount();
  const currentPath = canonicalPath || Astro2.url.pathname;
  const canonicalUrl = fullUrlFor(currentPath);
  const ogImageUrl = fullUrlFor(ogImage || SITE_CONFIG.avatar);
  const twitterCard = ogImageUrl === fullUrlFor(SITE_CONFIG.avatar) ? "summary" : "summary_large_image";
  const tabTitle = globalPageType === "home" || !title ? SITE_CONFIG.title : `${title} | ${SITE_CONFIG.title}`;
  const metaDescription = (description || SITE_CONFIG.description).slice(0, 150);
  const isHomeDashboard = globalPageType === "home";
  const isPaperPage = !isHomeDashboard;
  const latestYear = Number(getSiteLastUpdated().slice(0, 4));
  const copyrightYears = latestYear > SITE_CONFIG.footerSince ? `${SITE_CONFIG.footerSince}\u2013${latestYear}` : `${SITE_CONFIG.footerSince}`;
  const bodyClass = [isHomeDashboard && "home-dashboard-body", isPaperPage && "paper-page"].filter(Boolean).join(" ");
  const baseType = globalPageType === "post" ? "post" : "page";
  const typedClass = pageType ? `${baseType} type-${pageType}` : baseType;
  const bodyWrapClass = `${typedClass}${isHomeDashboard ? " home-dashboard-page" : ""}`;
  const headerClass = isHomeDashboard ? "not-top-img fixed home-dashboard-header" : "not-top-img fixed";
  const jsonLd = globalPageType === "post" && datePublished ? {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: title,
    url: canonicalUrl,
    image: ogImageUrl,
    datePublished,
    dateModified: dateModified || datePublished,
    author: [
      {
        "@type": "Person",
        name: SITE_CONFIG.author,
        url: SITE_CONFIG.url
      }
    ]
  } : isHomeDashboard ? {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_CONFIG.title,
    alternateName: [new URL(SITE_CONFIG.url).hostname],
    url: `${SITE_CONFIG.url}/`
  } : null;
  return renderTemplate(_b || (_b = __template(["<html", '> <head><meta charset="UTF-8"><meta http-equiv="X-UA-Compatible" content="IE=edge"><meta name="viewport" content="width=device-width, initial-scale=1.0,viewport-fit=cover">', "<title>", '</title><meta name="author"', '><meta name="copyright"', '><meta name="format-detection" content="telephone=no"><meta name="theme-color" content="#f4f1ea"><meta name="description"', '><meta property="og:type"', '><meta property="og:title"', '><meta property="og:url"', '><meta property="og:site_name"', '><meta property="og:description"', '><meta property="og:locale" content="zh_CN"><meta property="og:image"', '><meta property="article:author"', '><meta name="twitter:card"', '><meta name="twitter:image"', ">", '<script id="route-hero-images" type="application/json">', '<\/script><link rel="icon" type="image/svg+xml"', '><link rel="icon" type="image/png" sizes="32x32"', '><link rel="shortcut icon"', '><link rel="apple-touch-icon" sizes="180x180"', '><link rel="canonical"', '><link rel="alternate" type="application/rss+xml"', "", `><script id="theme-bootstrap">
      (() => {
        const root = document.documentElement;
        let stored = null;
        try { stored = localStorage.getItem('wentao-theme'); } catch {}
        const mode = stored === 'dark' || stored === 'light'
          ? stored
          : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        root.dataset.theme = mode;
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', mode === 'dark' ? '#171513' : '#f4f1ea');
      })();
    <\/script><script id="paper-opening-bootstrap"`, `>
      (() => {
        const root = document.documentElement;
        root.classList.add('js');
        window.GLOBAL_CONFIG = window.GLOBAL_CONFIG || { localSearch: { path: '/search-index.json' } };
        if (document.currentScript.dataset.pageType === 'post' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        try {
          if (sessionStorage.getItem('paper-opening-seen') === '1') return;
        } catch {}

        // Start the clock before first paint, independently of the deferred app bundle.
        const started = performance.now();
        root.dataset.paperOpening = 'active';
        const finish = () => {
          if (!window.paperOpening) return;
          clearTimeout(deadline);
          clearTimeout(failsafe);
          const curtain = document.getElementById('paper-opening');
          // Read the fragment or history offset before removing the temporary scroll container.
          const body = curtain?.hasAttribute('data-gutter') ? document.body : null;
          const left = body?.scrollLeft || 0;
          const top = body?.scrollTop || 0;
          curtain?.remove();
          delete root.dataset.paperOpening;
          if (left || top) window.scrollTo({ left, top, behavior: 'instant' });
          delete window.paperOpening;
          try { sessionStorage.setItem('paper-opening-seen', '1'); } catch {}
          document.dispatchEvent(new Event('paper:opening-complete'));
        };
        const reveal = () => {
          if (root.dataset.paperOpening !== 'active') return;
          const curtain = document.getElementById('paper-opening');
          if (curtain) {
            curtain.style.setProperty('--opening-fill', '1');
            curtain.querySelector('[data-opening-percent]').textContent = '100%';
          }
          root.dataset.paperOpening = 'exiting';
        };
        const deadline = setTimeout(reveal, 4980);
        const failsafe = setTimeout(finish, 5800);
        window.paperOpening = { started, reveal, finish };
      })();
    <\/script><link rel="preconnect" href="https://fonts.loli.net" crossorigin><link rel="preconnect" href="https://gstatic.loli.net" crossorigin><link id="paper-serif-sheet" rel="stylesheet" href="https://fonts.loli.net/css2?family=Noto+Serif+SC:wght@400;500;600;700&display=swap" media="print" onload="this.setAttribute('media', 'all')">`, "", "", "</head> <body", '> <a class="skip-link" href="#content-inner">\u8DF3\u81F3\u6B63\u6587</a> ', ' <div id="paper-navigation-progress" aria-hidden="true" data-astro-transition-persist="paper-navigation-progress"></div> ', ' <div id="body-wrap"', "> ", ' <div id="page-shell-meta"', ' data-header-style=""', "", "> ", ' </div> <main id="content-inner"', "", "", "", "> ", " ", " </main> ", " </div> ", " ", " </body> </html>"])), addAttribute(SITE_CONFIG.language, "lang"), renderSlot($$result, $$slots["head"]), tabTitle, addAttribute(SITE_CONFIG.author, "content"), addAttribute(SITE_CONFIG.author, "content"), addAttribute(metaDescription, "content"), addAttribute(ogType, "content"), addAttribute(title || SITE_CONFIG.title, "content"), addAttribute(canonicalUrl, "content"), addAttribute(SITE_CONFIG.title, "content"), addAttribute(metaDescription, "content"), addAttribute(ogImageUrl, "content"), addAttribute(SITE_CONFIG.author, "content"), addAttribute(twitterCard, "content"), addAttribute(ogImageUrl, "content"), jsonLd && renderTemplate(_a || (_a = __template(['<script type="application/ld+json">', "<\/script>"])), unescapeHTML(safeJsonForHtml(jsonLd))), unescapeHTML(safeJsonForHtml(getRouteHeroImages())), addAttribute(SITE_CONFIG.faviconSvg, "href"), addAttribute(SITE_CONFIG.favicon32, "href"), addAttribute(SITE_CONFIG.favicon, "href"), addAttribute(SITE_CONFIG.appleTouchIcon, "href"), addAttribute(canonicalUrl, "href"), addAttribute(SITE_CONFIG.title, "title"), addAttribute(`${SITE_CONFIG.url}/notes/rss.xml`, "href"), addAttribute(globalPageType, "data-page-type"), hasMath && renderTemplate`<link rel="stylesheet" href="/vendor/katex/katex.min.css">`, renderComponent($$result, "ClientRouter", $$ClientRouter, {}), renderHead(), addAttribute(bodyClass, "class"), renderComponent($$result, "PaperOpening", $$PaperOpening, {}), renderComponent($$result, "MobileSidebar", $$MobileSidebar, { "postCount": postCount, "currentPath": currentPath }), addAttribute(bodyWrapClass, "class"), renderComponent($$result, "HeaderNav", $$HeaderNav, { "headerClass": headerClass, "globalPageType": globalPageType, "pageTitle": title || SITE_CONFIG.title, "currentPath": currentPath }), addAttribute(headerClass, "data-header-class"), addAttribute(globalPageType, "data-page-type"), addAttribute(title || SITE_CONFIG.title, "data-page-title"), isHomeDashboard && renderTemplate`<h1 class="title-seo">${title || SITE_CONFIG.title}</h1>`, addAttribute(["layout", { "hide-aside": !aside, "home-dashboard-content": isHomeDashboard }], "class:list"), addAttribute(bodyClass, "data-body-class"), addAttribute(bodyWrapClass, "data-body-wrap-class"), addAttribute(globalPageType, "data-page-type"), renderSlot($$result, $$slots["default"]), renderSlot($$result, $$slots["aside"]), isPaperPage && renderTemplate`<footer class="paper-footer"> <span>© ${copyrightYears} Wentao</span> <span class="paper-footer__sep" aria-hidden="true">·</span> <a class="paper-footer__link" href="/notes/rss.xml" target="_blank" rel="noopener">RSS</a> </footer>`, renderComponent($$result, "Rightside", $$Rightside, { "showToc": showToc, "hasComments": hasComments }), renderScript($$result, "/home/runner/work/myblog-source/myblog-source/src/layouts/BaseLayout.astro?astro&type=script&index=0&lang.ts"));
}, "/home/runner/work/myblog-source/myblog-source/src/layouts/BaseLayout.astro", "self");

export { $$BaseLayout as $, $$Icon as a };
