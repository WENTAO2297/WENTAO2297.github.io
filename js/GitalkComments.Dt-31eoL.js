import { c as createComponent, m as maybeRenderHead, d as addAttribute, e as renderScript, a as renderTemplate } from './astro/server.28a_LnTs.js';
import 'piccolore';
import 'clsx';
import { S as SITE_CONFIG } from './site-config.ni5px6my.js';

const $$GitalkComments = createComponent(($$result, $$props, $$slots) => {
  const g = SITE_CONFIG.gitalk;
  return renderTemplate`${maybeRenderHead()}<section id="post-comment" aria-label="评论区"> <div class="comment-head"> <h2 class="comment-headline">评论</h2> </div> <div class="comment-wrap"> <div> <div id="gitalk-container"${addAttribute(g.clientId, "data-gitalk-client-id")}${addAttribute(g.clientSecret, "data-gitalk-client-secret")}${addAttribute(g.repo, "data-gitalk-repo")}${addAttribute(g.owner, "data-gitalk-owner")}${addAttribute(g.admin, "data-gitalk-admin")}${addAttribute(g.proxy, "data-gitalk-proxy")}${addAttribute(g.language, "data-gitalk-language")}${addAttribute(g.perPage, "data-gitalk-per-page")}${addAttribute(g.pagerDirection, "data-gitalk-pager-direction")}${addAttribute(String(g.distractionFreeMode), "data-gitalk-distraction-free")}${addAttribute(String(g.createIssueManually), "data-gitalk-create-manually")}${addAttribute(g.labels, "data-gitalk-labels")}${addAttribute(SITE_CONFIG.url, "data-gitalk-site-url")}${addAttribute(g.jsUrl, "data-gitalk-js")}${addAttribute(g.cssUrl, "data-gitalk-css")}${addAttribute(g.themeCssUrl, "data-gitalk-theme-css")}></div> </div> </div> </section> ${renderScript($$result, "/home/runner/work/myblog-source/myblog-source/src/components/GitalkComments.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/runner/work/myblog-source/myblog-source/src/components/GitalkComments.astro", void 0);

export { $$GitalkComments as $ };
