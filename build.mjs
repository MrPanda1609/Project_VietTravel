import { cp, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';

const topics = {
  'diem-den': 'Điểm đến',
  'dong-chay': 'Dòng chảy',
  'truyen-thong': 'Du lịch truyền thống',
  'am-thuc': 'Ẩm thực',
};
const navigation = [
  ['#bai-viet', 'Bài viết'],
  ['?chuyen-muc=diem-den#ket-qua', '#Điểm đến', 'diem-den'],
  ['?chuyen-muc=dong-chay#ket-qua', '#Dòng chảy', 'dong-chay'],
  ['#xu-huong', '#Xu hướng'],
  ['?chuyen-muc=truyen-thong#ket-qua', '#Du lịch truyền thống', 'truyen-thong'],
  ['?chuyen-muc=am-thuc#ket-qua', '#Ẩm thực', 'am-thuc'],
];
const sections = new Set(['featured', 'stories', 'trips']);
const filenames = await readdir('content');
const assets = await readdir('public/images');
const articles = await Promise.all(filenames.filter(file => file.endsWith('.json')).map(async file => ({
  ...JSON.parse(await readFile('content/' + file, 'utf8')),
  slug: file.slice(0, -5),
})));
articles.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
const bySlug = new Map(articles.map(article => [article.slug, article]));

const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const matchSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const matchFile = /^[a-z0-9-]+\.(webp|jpg|jpeg|png|avif)$/;
const usableText = value => typeof value === 'string' && value.trim().length > 0;
const validUrl = value => typeof value === 'string' && URL.canParse(value) && ['https:', 'http:'].includes(new URL(value).protocol);

function validateImage(image, slug) {
  if (!matchFile.test(image?.file) || !assets.includes(image.file) || !usableText(image.alt)) {
    throw new Error(slug + ' có ảnh thiếu tệp hoặc mô tả alt.');
  }
  if (image.credit && (!usableText(image.credit.author) || !validUrl(image.credit.url) ||
    (image.credit.licenseUrl && !validUrl(image.credit.licenseUrl)))) {
    throw new Error(slug + ' có nguồn ảnh không hợp lệ.');
  }
}

for (const article of articles) {
  const { slug, title, summary, category, section, body, related = [], sources = [] } = article;
  if (!matchSlug.test(slug) || ![title, summary, category].every(usableText) || !sections.has(section) ||
    !Number.isFinite(article.order) || !Array.isArray(article.topics) ||
    !article.topics.every(topic => Object.hasOwn(topics, topic)) || !Array.isArray(body) || !body.length) {
    throw new Error('Kiểm tra tiêu đề, chuyên mục và nội dung bài ' + slug);
  }
  validateImage(article.cover, slug);
  for (const block of body) {
    if (block.image) validateImage(block.image, slug);
    else if (!usableText(block.p) && !usableText(block.heading)) throw new Error(slug + ' có khối nội dung trống.');
  }
  if (!related.every(id => id !== slug && bySlug.has(id))) throw new Error(slug + ' có bài đọc tiếp không hợp lệ.');
  if (!sources.every(source => validUrl(source.url) && usableText(source.label))) throw new Error(slug + ' có nguồn không hợp lệ.');
}
const featured = articles.filter(article => article.section === 'featured');
if (featured.length !== 1) throw new Error('Chọn đúng một bài có section là featured.');

const widthFor = {
  hero: '(max-width: 900px) 94vw, (max-width: 1366px) 63vw, 820px',
  row: '(max-width: 560px) 36vw, (max-width: 900px) 32vw, 320px',
  trend: '110px',
  trip: '(max-width: 560px) 92vw, (max-width: 900px) 44vw, 365px',
  story: '(max-width: 1050px) 94vw, 1000px',
  related: '(max-width: 560px) 92vw, 360px',
};

function photo(image, root, sizes, { eager = false, decorative = false } = {}) {
  const name = image.file.slice(0, image.file.lastIndexOf('.'));
  const widths = assets.map(file => file.match(new RegExp('^' + name + '-(\\d+)\\.webp$')))
    .filter(Boolean).map(match => Number(match[1])).sort((a, b) => a - b);
  const path = root + 'images/';
  const responsive = widths.length && image.width
    ? ' srcset="' + widths.map(width => path + name + '-' + width + '.webp ' + width + 'w').concat(path + image.file + ' ' + image.width + 'w').join(', ') + '" sizes="' + sizes + '"'
    : '';
  const dimensions = image.width && image.height ? ' width="' + Number(image.width) + '" height="' + Number(image.height) + '"' : '';
  return '<img src="' + path + escape(image.file) + '"' + responsive + dimensions + ' alt="' +
    (decorative ? '' : escape(image.alt)) + '" decoding="async"' + (eager ? ' fetchpriority="high"' : ' loading="lazy"') + '>';
}

function glyph(name, root) {
  if (['avatar', 'calendar', 'pin', 'menu'].includes(name)) {
    return '<img class="glyph glyph--' + name + '" src="' + root + 'images/' + name + '.png" alt="" aria-hidden="true">';
  }
  const paths = {
    search: '<circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.4 4.4"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
    story: '<rect x="5" y="4" width="14" height="16" rx="1.5"/><path d="M8.5 8.5h7m-7 4h7m-7 4h4"/>',
    trip: '<path d="M8.5 8V6.5A1.5 1.5 0 0 1 10 5h4a1.5 1.5 0 0 1 1.5 1.5V8M8 8v11m8-11v11"/><rect x="4" y="8" width="16" height="11" rx="2"/>',
  };
  return '<svg class="glyph glyph--' + name + '" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
}

function header(root) {
  const home = root + 'index.html';
  const navLinks = navigation.map(([href, label, topic]) =>
    '<a href="' + home + href + '"' + (topic ? ' data-topic-link="' + topic + '"' : '') + '>' + label + '</a>').join('');
  const date = new Date();
  const dateFormat = new Intl.DateTimeFormat('vi-VN', { weekday:'long', day:'numeric', month:'numeric', year:'numeric', timeZone:'Asia/Ho_Chi_Minh' });
  return `
  <a class="skip" href="#noi-dung">Đến nội dung</a>
  <header class="masthead">
    <div class="bar">
      <div class="bar-inner">
        <a class="home-pill" href="${home}">Trang chủ</a>
        <form class="search" action="${home}#ket-qua" role="search">
          <label class="visually-hidden" for="tu-khoa">Tìm bài viết</label>
          <input type="search" id="tu-khoa" name="q" placeholder="Bạn muốn đi đâu...?" maxlength="120" enterkeyhint="search">
          <button type="submit" aria-label="Tìm kiếm">${glyph('search', root)}</button>
        </form>
        <div class="utilities">
          <a href="${home}#bai-viet" aria-label="Bài viết" title="Bài viết">${glyph('story', root)}</a>
          <a href="${home}?chuyen-muc=diem-den#ket-qua" aria-label="Điểm đến" title="Điểm đến">${glyph('pin', root)}</a>
          <a href="${home}#chuyen-di" aria-label="Gợi ý chuyến đi" title="Gợi ý chuyến đi">${glyph('trip', root)}</a>
        </div>
        <a class="wordmark" href="${home}" aria-label="Vietnam Travel, trang chủ">
          <img src="${root}images/wordmark.png" alt="" width="147" height="54">
        </a>
      </div>
    </div>
    <div class="nav">
      <nav class="nav-inner" aria-label="Chuyên mục">
        <details class="menu">
          <summary aria-label="Mở chuyên mục">${glyph('menu', root)}</summary>
          <div class="menu-panel">${navLinks}</div>
        </details>
        <div class="category-links">${navLinks}</div>
        <div class="today">${glyph('calendar', root)}<time data-today>${dateFormat.format(date)}</time></div>
      </nav>
    </div>
  </header>`;
}

function page({ root = '', title, description, body }) {
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#001452">
  <meta name="description" content="${escape(description)}">
  <title>${escape(title)}</title>
  <link rel="icon" href="${root}images/avatar.png" type="image/png">
  <link rel="stylesheet" href="${root}styles.css">
  <script defer src="${root}site.js"></script>
</head>
<body>
${header(root)}
${body}
</body>
</html>
`;
}

const hrefFor = (article, root) => root + 'bai-viet/' + article.slug + '.html';
function entry(article, kind, root = '') {
  const heading = { hero: 'h1', row: 'h2' }[kind] || 'h3';
  const showDescription = !['trend', 'related'].includes(kind);
  return `<a class="entry-link entry-link--${kind}" href="${hrefFor(article, root)}">
    <div class="entry-media">${photo(article.cover, root, widthFor[kind], { eager: kind === 'hero', decorative: true })}</div>
    <div class="entry-text">
      <${heading} class="entry-title">${escape(article.title)}</${heading}>
      ${kind === 'hero' ? '<p class="feature-category"><strong>Chuyên mục</strong> ' + escape(article.category) + '</p>' : ''}
      ${showDescription ? '<p class="entry-summary">' + escape(article.summary) + '</p>' : ''}
      ${kind === 'row' ? '<span class="entry-category">' + glyph('avatar', root) + escape(article.category) + '</span>' : ''}
    </div>
  </a>`;
}

const storyRows = articles.filter(article => article.section === 'stories');
const trends = articles.filter(article => article.trend).sort((a, b) => a.trend - b.trend);
const trips = articles.filter(article => article.section === 'trips');
const sea = { file: 'ha-long-toan-canh.webp', alt: '', width: 1538, height: 1023 };
const home = page({
  title: 'Vietnam Travel | Câu chuyện và điểm đến',
  description: 'Câu chuyện về sắc chàm, làng nghề, ẩm thực và những chuyến đi ở Việt Nam.',
  body: `<main id="noi-dung">
  <div data-home>
    <div class="magazine layout-wrap">
      <div class="feed">
        <a class="browse" href="#bai-viet">
          ${glyph('avatar', '')}<span>Khám phá các bài viết…</span>
        </a>
        <article class="featured">${entry(featured[0], 'hero')}</article>
        <section id="bai-viet" class="story-list" aria-label="Bài viết">
          ${storyRows.map(article => '<article>' + entry(article, 'row') + '</article>').join('')}
        </section>
      </div>
      <aside class="trending" id="xu-huong" aria-labelledby="tieu-de-xu-huong">
        <h2 id="tieu-de-xu-huong">Xu hướng</h2>
        <div class="trending-list">${trends.map(article => entry(article, 'trend')).join('')}</div>
      </aside>
    </div>
    <section class="trips" id="chuyen-di" aria-labelledby="tieu-de-chuyen-di">
      <div class="sea-photo" aria-hidden="true">${photo(sea, '', '100vw', { decorative: true })}</div>
      <div class="layout-wrap trips-inner">
        <h2 id="tieu-de-chuyen-di">Gợi ý chuyến đi</h2>
        <div class="trip-panel">${trips.map(article => entry(article, 'trip')).join('')}</div>
      </div>
    </section>
  </div>
  <section class="results layout-wrap" id="ket-qua" data-results hidden aria-labelledby="results-title">
    <a class="back-link" href="index.html">${glyph('back', '')} Xem tất cả bài viết</a>
    <h1 id="results-title" tabindex="-1">Kết quả tìm kiếm</h1>
    <p data-empty hidden>Không tìm thấy bài viết phù hợp.</p>
    <ul class="results-list"></ul>
    <template id="results-items">
      ${articles.map(article => '<li data-topics="' + escape(article.topics.join(' ')) + '">' + entry(article, 'row') + '</li>').join('')}
    </template>
  </section>
  </main>`,
});

function figure(image, root, eager = false) {
  const credit = image.credit;
  const attribution = credit ? ' <span class="image-credit">Ảnh <a href="' + escape(credit.url) + '">' + escape(credit.author) + '</a>' +
    (credit.license ? ' · ' + (credit.licenseUrl ? '<a href="' + escape(credit.licenseUrl) + '">' + escape(credit.license) + '</a>' : escape(credit.license)) : '') +
    (credit.changes ? ' · ' + escape(credit.changes) : '') + '.</span>' : '';
  return '<figure class="' + (eager ? 'article-cover' : 'article-photo') + '">' +
    photo(image, root, widthFor.story, { eager }) +
    (image.caption || credit ? '<figcaption>' + escape(image.caption || '') + attribution + '</figcaption>' : '') + '</figure>';
}

function articlePage(article) {
  const root = '../';
  const body = article.body.map(block => {
    if (block.p) return '<p>' + escape(block.p) + '</p>';
    if (block.heading) return '<h2>' + escape(block.heading) + '</h2>';
    return figure(block.image, root);
  }).join('');
  return page({
    root,
    title: article.title + ' | Vietnam Travel',
    description: article.summary,
    body: `<main id="noi-dung" class="reading layout-wrap">
      <a class="back-link" href="../index.html#bai-viet">${glyph('back', root)} Tất cả bài viết</a>
      <article class="article">
        <header class="article-header">
          <h1>${escape(article.title)}</h1>
          <p class="article-category">${escape(article.category)}</p>
          <p class="article-lead">${escape(article.summary)}</p>
          ${article.author ? '<p class="article-author">' + glyph('avatar', root) + escape(article.author) + '</p>' : ''}
        </header>
        ${figure(article.cover, root, true)}
        <div class="article-body">${body}
          ${article.sources?.length ? '<div class="article-sources"><h2>Nguồn tham khảo</h2><ul>' +
            article.sources.map(source => '<li><a href="' + escape(source.url) + '">' + escape(source.label) + '</a></li>').join('') + '</ul></div>' : ''}
        </div>
      </article>
      ${article.related?.length ? '<section class="related" aria-labelledby="doc-tiep"><h2 id="doc-tiep">Đọc tiếp</h2><div>' +
        article.related.map(slug => entry(bySlug.get(slug), 'related', root)).join('') + '</div></section>' : ''}
    </main>`,
  });
}

await mkdir('dist/bai-viet', { recursive: true });
await cp('public', 'dist', { recursive: true });
for (const file of await readdir('dist/bai-viet')) {
  if (file.endsWith('.html') && !bySlug.has(file.slice(0, -5))) await unlink('dist/bai-viet/' + file);
}
await Promise.all([
  writeFile('dist/index.html', home),
  ...articles.map(article => writeFile('dist/bai-viet/' + article.slug + '.html', articlePage(article))),
]);
console.log('Đã tạo trang chủ và ' + articles.length + ' trang bài viết trong dist.');
