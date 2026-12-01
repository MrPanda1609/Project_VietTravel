import { cp, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';

const topics = {
  'diem-den': 'Điểm đến',
  'dong-chay': 'Dòng chảy',
  'truyen-thong': 'Du lịch truyền thống',
  'am-thuc': 'Ẩm thực',
};
const navigation = [
  ['#bai-viet', 'Diễn đàn'],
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
    else if (block.gallery) {
      if (!Array.isArray(block.gallery) || block.gallery.length !== 2) throw new Error(slug + ' cần đúng hai ảnh trong cặp.');
      block.gallery.forEach(image => validateImage(image, slug));
    } else if (!usableText(block.p) && !usableText(block.heading)) throw new Error(slug + ' có khối nội dung trống.');
  }
  if (!related.every(id => id !== slug && bySlug.has(id))) throw new Error(slug + ' có bài đọc tiếp không hợp lệ.');
  if (!sources.every(source => validUrl(source.url) && usableText(source.label))) throw new Error(slug + ' có nguồn không hợp lệ.');
}
const featured = articles.filter(article => article.section === 'featured');
if (featured.length !== 1) throw new Error('Chọn đúng một bài có section là featured.');

const widthFor = {
  hero: '(max-width: 900px) 94vw, (max-width: 1366px) 63vw, 820px',
  row: '(max-width: 560px) 36vw, (max-width: 900px) 32vw, 320px',
  trend: '(max-width: 720px) 100px, 190px',
  trip: '(max-width: 720px) 78vw, (max-width: 1366px) 27vw, 365px',
  'read-next': '(max-width: 1366px) 28vw, 387px',
  promo: '350px',
  story: '(max-width: 900px) 94vw, (max-width: 1366px) 58vw, 789px',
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
    facebook: '<path fill="currentColor" stroke="none" d="M14.1 22v-8.8h3l.45-3.45H14.1V7.6c0-1 .28-1.7 1.73-1.7h1.85V2.8a24 24 0 0 0-2.7-.14c-2.68 0-4.51 1.64-4.51 4.65v2.44h-3v3.45h3V22z"/>',
    phone: '<path d="m9 3 2 5-3 2a13 13 0 0 0 6 6l2-3 5 2v3a3 3 0 0 1-3 3A17 17 0 0 1 3 6a3 3 0 0 1 3-3z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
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
        <div class="account-actions">
          <button type="button" disabled title="Tính năng chưa khả dụng">Đăng nhập</button>
          <button type="button" disabled title="Tính năng chưa khả dụng">Đăng ký</button>
        </div>
        <form class="search" action="${home}#ket-qua" role="search">
          <label class="visually-hidden" for="tu-khoa">Tìm bài viết</label>
          <input type="search" id="tu-khoa" name="q" placeholder="Bạn muốn đi đâu...?" maxlength="120" enterkeyhint="search">
          <button type="submit" aria-label="Tìm kiếm">${glyph('search', root)}</button>
        </form>
        <div class="utilities">
          <span class="social-placeholder" role="img" aria-label="Facebook">${glyph('facebook', root)}</span>
          <a href="${home}?chuyen-muc=diem-den#ket-qua" aria-label="Điểm đến" title="Điểm đến">${glyph('pin', root)}</a>
          <a href="#toa-soan" aria-label="Liên hệ tòa soạn" title="Liên hệ tòa soạn">${glyph('phone', root)}</a>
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
  const showDescription = kind !== 'related';
  return `<a class="entry-link entry-link--${kind}" href="${hrefFor(article, root)}">
    <div class="entry-media">${photo(article.cover, root, widthFor[kind], { eager: kind === 'hero', decorative: true })}</div>
    <div class="entry-text">
      <${heading} class="entry-title">${escape(article.title)}</${heading}>
      ${kind === 'hero' || (kind === 'read-next' && article.section === 'featured') ? '<p class="feature-category"><strong>Chuyên mục:</strong> ' + escape(article.category) + '</p>' : ''}
      ${showDescription ? '<p class="entry-summary">' + escape(article.summary) + '</p>' : ''}
      ${['row', 'hero', 'trend', 'read-next'].includes(kind) ? byline(article, root, 'entry-category') : ''}
    </div>
  </a>`;
}

const storyRows = articles.filter(article => article.section === 'stories');
const trends = articles.filter(article => article.trend).sort((a, b) => a.trend - b.trend);
const trips = articles.filter(article => article.section === 'trips');
const sea = { file: 'ha-long-toan-canh.webp', alt: '', width: 1538, height: 1023 };
const bayTour = bySlug.get('du-lich-ha-long');
const sampleComments = [
  ['lang-lua-van-phuc', 'KieuTranggg', 'Lụa đẹp lắm á cả nhà :>>>, em mua ở đây nhiều rồi.'],
  ['phap-lam-hue', 'Levi', 'Bài viết khiến mình cảm thấy thực sự thích thú về dòng nghệ thuật này.'],
  ['giu-sac-tho-cam', 'PhuongThanh', 'Đẹp quá ò!!'],
  ['tra-sen-tay-ho', 'PhuongThanh', 'Trà sen Tây Hồ thơm thật sự rất cuốn, hương sen nhẹ nhàng mà tinh tế. Mình thích cái vị trà thanh, hậu vị thoang thoảng mùi sen. Thưởng thức mới cảm nhận được sự cầu kỳ của người làm trà.'],
];

function byline(article, root, className) {
  return article.author ? '<p class="' + className + '">' + glyph('avatar', root) + ' Tác giả: ' + escape(article.author) + '</p>' : '';
}

function composer(root) {
  return '<div class="composer">' + glyph('avatar', root) +
    '<button type="button" disabled title="Tính năng chưa khả dụng">Viết bài, chia sẻ, đặt câu hỏi...</button></div>';
}

function sidebar(root) {
  return `<div class="magazine-sidebar">
    <aside class="trending" id="xu-huong" aria-labelledby="tieu-de-xu-huong">
      <h2 id="tieu-de-xu-huong">Xu hướng</h2>
      <div class="trending-list">${trends.map(article => entry(article, 'trend', root)).join('')}</div>
    </aside>
    ${entry(bayTour, 'promo', root)}
    <section class="sample-comments" aria-labelledby="tieu-de-binh-luan">
      <h2 id="tieu-de-binh-luan">Bình luận</h2>
      ${sampleComments.map(([slug, name, message]) => {
        const article = bySlug.get(slug);
        return `<article class="sample-comment">
          <h3><a href="${hrefFor(article, root)}">${escape(article.title)}</a></h3>
          <div class="comment-byline">${glyph('avatar', root)} <strong>${escape(name)}</strong></div>
          <blockquote>${escape(message)}<time datetime="2026-08-08">8 tháng 8 năm 2026</time></blockquote>
        </article>`;
      }).join('')}
    </section>
    <aside class="ad-slot" aria-label="Vị trí quảng cáo">ADS</aside>
  </div>`;
}

function tripsAndFooter(root) {
  return `<div class="travel-end">
    <div class="sea-photo" aria-hidden="true">${photo(sea, root, '100vw', { decorative: true })}</div>
    <section class="trips layout-wrap" id="chuyen-di" aria-labelledby="tieu-de-chuyen-di">
      <div class="trip-panel">
        <h2 id="tieu-de-chuyen-di">Đặt vé ngay!</h2>
        <div class="trip-grid" role="group" aria-label="Ba tour du lịch" tabindex="0">${trips.map(article => entry(article, 'trip', root)).join('')}</div>
      </div>
    </section>
    <footer class="editorial-footer layout-wrap" id="toa-soan">
      <address>
        <h2>Tòa soạn Tạp chí VietnamTravel</h2>
        <p>${glyph('pin', root)} Đ/C: Số 14, ngách 15/105 Thụy Khuê, phường Tây Hồ, Hà Nội.</p>
        <p>${glyph('phone', root)} <span>(024) 62815xxx</span> <span>Hotline: 098 2222 xxx</span></p>
        <p>${glyph('mail', root)} <a href="mailto:toasoan@vntravel.org.vn">toasoan@vntravel.org.vn</a></p>
        <p>${glyph('globe', root)} <a href="https://vntravel.org.vn/">https://vntravel.org.vn/</a></p>
      </address>
      <a href="${root}index.html" aria-label="Vietnam Travel, trang chủ"><img src="${root}images/wordmark-footer.png" alt="" width="1176" height="432" loading="lazy" decoding="async"></a>
    </footer>
  </div>`;
}

const home = page({
  title: 'Vietnam Travel | Câu chuyện và điểm đến',
  description: 'Câu chuyện về sắc chàm, làng nghề, ẩm thực và những chuyến đi ở Việt Nam.',
  body: `<main id="noi-dung">
  <div data-home>
    <div class="magazine layout-wrap">
      <div class="feed">
        ${composer('')}
        <article class="featured">${entry(featured[0], 'hero')}</article>
        <section id="bai-viet" class="story-list" aria-labelledby="tieu-de-bai-viet">
          <h2 id="tieu-de-bai-viet">Du lịch truyền thống</h2>
          ${storyRows.map(article => '<article>' + entry(article, 'row') + '</article>').join('')}
        </section>
        <section class="home-read-next" aria-labelledby="tieu-de-doc-tiep">
          <h2 id="tieu-de-doc-tiep">Đọc tiếp</h2>
          <div>${[featured[0], bySlug.get('giu-sac-tho-cam')].map(article => entry(article, 'read-next')).join('')}</div>
        </section>
      </div>
      ${sidebar('')}
    </div>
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
  ${tripsAndFooter('')}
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
    if (block.gallery) return '<div class="article-gallery">' + block.gallery.map(image => figure(image, root)).join('') + '</div>';
    return figure(block.image, root);
  }).join('');
  return page({
    root,
    title: article.title + ' | Vietnam Travel',
    description: article.summary,
    body: `<main id="noi-dung">
      <div class="magazine reading layout-wrap">
      <div class="feed">
      ${composer(root)}
      <article class="article">
        <header class="article-header">
          <h1>${escape(article.title)}</h1>
          <p class="article-category"><strong>Chuyên mục:</strong> ${escape(article.category)}</p>
          <p class="article-lead">${escape(article.summary)}</p>
        </header>
        ${figure(article.cover, root, true)}
        <div class="article-body">${body}
          ${byline(article, root, 'article-author')}
          ${article.sources?.length ? '<div class="article-sources"><h2>Nguồn tham khảo</h2><ul>' +
            article.sources.map(source => '<li><a href="' + escape(source.url) + '">' + escape(source.label) + '</a></li>').join('') + '</ul></div>' : ''}
        </div>
      </article>
      ${article.related?.length ? '<section class="related" aria-labelledby="doc-tiep"><h2 id="doc-tiep">Đọc tiếp</h2><div>' +
        article.related.map(slug => entry(bySlug.get(slug), 'related', root)).join('') + '</div></section>' : ''}
      </div>
      ${sidebar(root)}
      </div>
      ${tripsAndFooter(root)}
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
