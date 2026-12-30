import { renderHome, renderBlog, renderPost, renderLegal, render404, renderAbout, renderService, findService, timelineService } from './render.js';

// Шлях сторінки в HTML. Використовується і сайтом, і переглядом в адмінці
export function renderPath(content, rawPath, opts = {}) {
  const u = new URL(rawPath || '/', 'http://x');
  const p = u.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  if (p === '/') return { status: 200, html: renderHome(content, opts) };
  if (p === '/about') return { status: 200, html: renderAbout(content, opts) };
  if (p === '/hodyna-u-krisli') { const sp = timelineService(content); if (sp) return { status: 200, html: renderService(content, sp, { ...opts, timeline: true }) }; }
  if (p === '/privacy') return { status: 200, html: renderLegal(content, 'privacy', opts) };
  if (p === '/oferta') return { status: 200, html: renderLegal(content, 'offer', opts) };
  if (p === '/blog') return { status: 200, html: renderBlog(content, { ...opts, page: Number(u.searchParams.get('page')) || 1 }) };
  const m = p.match(/^\/blog\/([a-z0-9-]+)$/);
  if (m) { const html = renderPost(content, m[1], opts); if (html) return { status: 200, html }; }
  // Сторінки послуг. Адреса кожної задається в адмінці, наприклад /cholovicha-stryzhka
  const sm = p.match(/^\/([a-z0-9-]+)$/);
  const sp = sm && findService(content, sm[1]);
  if (sp) return { status: 200, html: renderService(content, sp, opts) };
  return { status: 404, html: render404(content, opts) };
}
