(function () {
  'use strict';
  var root = document.documentElement;
  var system = matchMedia('(prefers-color-scheme: dark)');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function applyTheme(mode) {
    root.dataset.mode = mode;
    root.dataset.theme = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode;
    document.querySelector('meta[name="theme-color"]').content = root.dataset.theme === 'dark' ? '#13090d' : '#fff9f7';
    document.querySelectorAll('[data-set-theme]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.setTheme === mode));
    });
  }
  function changeTheme(mode) {
    if (mode === root.dataset.mode && (mode !== 'system' || root.dataset.theme === (system.matches ? 'dark' : 'light'))) return;
    if (document.startViewTransition && !reduced.matches) document.startViewTransition(function () { applyTheme(mode); });
    else applyTheme(mode);
  }
  applyTheme(root.dataset.mode || 'system');
  document.querySelectorAll('[data-set-theme]').forEach(function (button) {
    button.addEventListener('click', function () {
      var mode = button.dataset.setTheme;
      try { localStorage.setItem('amanic-theme', mode); } catch (_) {}
      changeTheme(mode);
    });
  });
  system.addEventListener('change', function () { if (root.dataset.mode === 'system') changeTheme('system'); });

  var menu = document.getElementById('mobile-menu');
  var toggle = document.querySelector('.menu-button');
  function closeMenu() { menu.hidden = true; toggle.setAttribute('aria-expanded','false'); toggle.setAttribute('aria-label','Open menu'); }
  toggle.addEventListener('click', function () {
    menu.hidden = !menu.hidden;
    toggle.setAttribute('aria-expanded',String(!menu.hidden));
    toggle.setAttribute('aria-label',menu.hidden ? 'Open menu' : 'Close menu');
  });
  menu.querySelectorAll('a').forEach(function (link) { link.addEventListener('click',closeMenu); });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && !menu.hidden) { closeMenu(); toggle.focus(); } });
  document.addEventListener('click', function (event) { if (!menu.hidden && !event.target.closest('.site-header')) closeMenu(); });
  root.classList.add('js');
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduced.matches) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) { entry.target.classList.add('in-view'); observer.unobserve(entry.target); } });
    }, { threshold:.08, rootMargin:'0px 0px -30px 0px' });
    items.forEach(function (item) { observer.observe(item); });
  } else items.forEach(function (item) { item.classList.add('in-view'); });
  document.querySelectorAll('[data-copy]').forEach(function (button) {
    button.addEventListener('click', function () {
      var text = button.closest('.code-block').querySelector('code').textContent;
      navigator.clipboard.writeText(text).then(function () {
        button.textContent = 'Copied';
        setTimeout(function () { button.textContent = 'Copy'; }, 2000);
      }).catch(function () { button.textContent = 'Select the command to copy'; });
    });
  });
  var search = document.getElementById('search-input');
  if (!search) return;
  var results = document.getElementById('search-results');
  var count = document.getElementById('search-count');
  function render(data) {
    var query = search.value.trim().toLocaleLowerCase();
    var words = query.split(/\s+/).filter(Boolean);
    var matches = data.filter(function (entry) {
      var haystack = [entry.title,entry.description,entry.type].concat(entry.keywords || []).join(' ').toLocaleLowerCase();
      return words.every(function (word) { return haystack.includes(word); });
    });
    count.textContent = matches.length + (matches.length === 1 ? ' result' : ' results') + (query ? ' for “' + search.value.trim() + '”' : '');
    results.replaceChildren();
    if (!matches.length) {
      var empty = document.createElement('p'); empty.textContent = 'Nothing matched. Try a project name, platform or feature.'; results.append(empty);
    }
    matches.forEach(function (entry) {
      var card = document.createElement('a'), type = document.createElement('span'), title = document.createElement('h2'), desc = document.createElement('p'), go = document.createElement('span');
      card.className = 'result-card'; card.href = entry.url;
      type.className = 'eyebrow'; type.textContent = entry.type;
      title.textContent = entry.title; desc.textContent = entry.description;
      go.className = 'go'; go.textContent = 'Explore ↗';
      card.append(type,title,desc,go); results.append(card);
    });
  }
  fetch('../projects.json').then(function (response) {
    if (!response.ok) throw Error('Search index unavailable');
    return response.json();
  }).then(function (data) {
    if (!Array.isArray(data)) throw Error('Invalid search index');
    search.addEventListener('input',function () { render(data); });
    var initial = new URLSearchParams(location.search).get('q');
    if (initial) search.value = initial.slice(0,200);
    render(data);
  }).catch(function () { count.textContent = 'Search is temporarily unavailable. Use the project links below.'; });
}());
