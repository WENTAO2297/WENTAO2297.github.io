import { b as createAstro, c as createComponent, m as maybeRenderHead, d as addAttribute, a as renderTemplate } from './astro/server.28a_LnTs.js';
import 'piccolore';
import 'clsx';
import { S as SITE_CONFIG } from './site-config.saawCHPK.js';

const $$Astro = createAstro("https://wentao2297.github.io");
const $$RssSubscribeBox = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro, $$props, $$slots);
  Astro2.self = $$RssSubscribeBox;
  const { variant = "notes", class: className = "" } = Astro2.props;
  const feedPath = "/notes/rss.xml";
  const feedUrl = `${SITE_CONFIG.url}${feedPath}`;
  return renderTemplate`${maybeRenderHead()}<aside${addAttribute(["rss-subscribe-box", `rss-subscribe-box--${variant}`, className], "class:list")} aria-label="RSS 订阅"> <div class="rss-subscribe-box__head"> <div class="rss-subscribe-box__copy"> <span class="rss-subscribe-box__kicker">RSS 2.0 · 纸面小报</span> <h2 class="rss-subscribe-box__title">订阅这份小报</h2> <p class="rss-subscribe-box__desc">
把这份地址放进 NetNewsWire、Follow、Reeder 或 Inoreader 等 RSS 阅读器，新笔记与随笔发布即达，无算法打扰。
</p> </div> <div class="rss-subscribe-box__actions"> <a class="rss-subscribe-box__btn rss-subscribe-box__btn--primary"${addAttribute(feedPath, "href")} target="_blank" rel="noopener"> <span>打开 RSS 源</span> <span aria-hidden="true">→</span> </a> <button type="button" class="rss-subscribe-box__btn rss-subscribe-box__btn--copy"${addAttribute(feedUrl, "data-copy-text")} data-copied-label="已复制地址" aria-label="复制 RSS 订阅地址">
复制订阅地址
</button> </div> </div> <div class="rss-subscribe-box__url-row"> <span class="rss-subscribe-box__url-label">订阅地址</span> <code class="rss-subscribe-box__url">${feedUrl}</code> </div> </aside>`;
}, "/home/runner/work/myblog-source/myblog-source/src/components/RssSubscribeBox.astro", void 0);

export { $$RssSubscribeBox as $ };
