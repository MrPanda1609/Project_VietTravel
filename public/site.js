const menu = document.querySelector('.menu');
const menuToggle = menu.querySelector('summary');

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menuToggle.focus();
  }
});
document.addEventListener('click', event => {
  if (menu.open && (!menu.contains(event.target) || event.target.closest('.menu-panel a'))) {
    menu.open = false;
  }
});

for (const close of document.querySelectorAll('.ad-close')) {
  close.hidden = false;
  close.addEventListener('click', () => {
    const ad = close.closest('.ad-slot');
    ad.previousElementSibling.querySelector('h2').focus({ preventScroll: true });
    ad.hidden = true;
  });
}

const today = document.querySelector('[data-today]');
today.textContent = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh',
}).format(new Date());

const results = document.querySelector('[data-results]');
const search = document.getElementById('tu-khoa');
const topicLinks = Array.from(document.querySelectorAll('.category-links [data-topic-link]'));

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

function renderResults() {
  const params = new URLSearchParams(location.search);
  const query = (params.get('q') || '').trim().slice(0, 120);
  const topic = topicLinks.find(link => link.dataset.topicLink === params.get('chuyen-muc'));
  if (!results) return;
  search.value = query;
  if (!query && !topic) return;

  const collection = document.getElementById('results-items').content;
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const matching = Array.from(collection.children).filter(item => {
    const searchText = normalize(item.textContent);
    const matchesTopic = !topic || item.dataset.topics.split(' ').includes(topic.dataset.topicLink);
    return matchesTopic && words.every(word => searchText.includes(word));
  });

  results.querySelector('ul').replaceChildren(...matching.map(item => item.cloneNode(true)));
  results.querySelector('[data-empty]').hidden = matching.length > 0;
  const title = results.querySelector('h1');
  if (!query && topic) title.textContent = topic.textContent.slice(1);
  if (topic) {
    document.querySelectorAll('[data-topic-link="' + topic.dataset.topicLink + '"]').forEach(link => {
      link.setAttribute('aria-current', 'page');
    });
  }
  document.querySelector('[data-home]').hidden = true;
  results.hidden = false;
  if (location.hash === '#ket-qua') title.focus({ preventScroll: true });
}

renderResults();
