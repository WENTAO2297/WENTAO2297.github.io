import { c as createComponent, a as renderTemplate, d as addAttribute, m as maybeRenderHead } from './astro/server.28a_LnTs.js';
import 'piccolore';
import 'clsx';
import { S as SITE_CONFIG } from './posts.CpZG1w6Z.js';

var __freeze = Object.freeze;
var __defProp = Object.defineProperty;
var __template = (cooked, raw) => __freeze(__defProp(cooked, "raw", { value: __freeze(cooked.slice()) }));
var _a;
const $$GitalkComments = createComponent(($$result, $$props, $$slots) => {
  const g = SITE_CONFIG.gitalk;
  return renderTemplate(_a || (_a = __template(["", '<section id="post-comment" aria-label="\u8BC4\u8BBA\u533A"> <div class="comment-head"> <h2 class="comment-headline">\u8BC4\u8BBA</h2> </div> <div class="comment-wrap"> <div> <div id="gitalk-container"', "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", '></div> </div> </div> </section> <script data-astro-rerun defer src="/js/gitalk-comments.js"><\/script>'])), maybeRenderHead(), addAttribute(g.clientId, "data-gitalk-client-id"), addAttribute(g.clientSecret, "data-gitalk-client-secret"), addAttribute(g.repo, "data-gitalk-repo"), addAttribute(g.owner, "data-gitalk-owner"), addAttribute(g.admin, "data-gitalk-admin"), addAttribute(g.proxy, "data-gitalk-proxy"), addAttribute(g.language, "data-gitalk-language"), addAttribute(g.perPage, "data-gitalk-per-page"), addAttribute(g.pagerDirection, "data-gitalk-pager-direction"), addAttribute(String(g.distractionFreeMode), "data-gitalk-distraction-free"), addAttribute(String(g.createIssueManually), "data-gitalk-create-manually"), addAttribute(g.labels, "data-gitalk-labels"), addAttribute(SITE_CONFIG.url, "data-gitalk-site-url"), addAttribute(g.jsUrl, "data-gitalk-js"), addAttribute(g.cssUrl, "data-gitalk-css"), addAttribute(g.themeCssUrl, "data-gitalk-theme-css"));
}, "/home/runner/work/myblog-source/myblog-source/src/components/GitalkComments.astro", void 0);

export { $$GitalkComments as $ };
