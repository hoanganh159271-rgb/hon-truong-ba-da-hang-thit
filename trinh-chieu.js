/* Nội dung nằm trong template của index.html, giữ nguyên thứ tự cả khi thay cỡ chữ. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cover = $('cover'), reader = $('reader');
  const bar = $('progress'), nav = stage.querySelector('.bottom');
  const sizes = [0.84, 0.92, 1, 1.10, 1.22, 1.36, 1.5];
  const pad = number => String(number).padStart(2, '0');
  let size = 2, page = -1, wordCount = 0, noticeTimer, layoutFrame = 0;

  // One section is one slide. Retain the old word anchors for bookmarked links.
  const essay = Array.from($('bai-lam').content.querySelectorAll('section'), section => {
    const {heading, art} = section.dataset;
    // Rejoin the existing fragments with their emphasis intact. No text is fetched.
    const source = document.createElement('p');
    source.className = 'passage';
    section.querySelectorAll('p').forEach((fragment, i) => {
      if (i) source.append(' ');
      const copy = fragment.cloneNode(true);
      source.append(...copy.childNodes);
    });
    const nodes = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);
    while (nodes.nextNode()) {
      const node = nodes.currentNode;
      node.data = node.data.replace(/ +([.;,])/g, '\u202f$1')
                           .replace(/ +– +/g, '\u00a0–\u00a0')
                           .replace(/(\/ \S+) /g, '$1\u00a0');
    }
    const first = wordCount;
    wordCount += source.textContent.trim().split(/\s+/).length;
    return {heading, art, source, first};
  });

  // The cover, questions and answer blocks are direct transcriptions of the document.
  // Each question stays on screen while its answer changes page.
  const decks = [null];
  const lastPage = [0, 0, 0, 0, 0, 0];
  let active = 0, pages = [];
  for (let id = 1; id <= 4; id++) {
    const template = $('phan-' + id);
    const title = template.content.querySelector('header');
    const slides = [], starts = [];
    const name = template.dataset.label;
    template.content.querySelectorAll('section').forEach((section, q) => {
      const question = section.querySelector('h2');
      starts.push(slides.length);
      for (const answer of section.querySelectorAll('div')) {
        const source = document.createElement('div');
        source.className = 'sheet';
        source.append(question.cloneNode(true), answer.cloneNode(true));
        slides.push({source, heading: name, art: 'landscape', q});
      }
    });
    decks.push({name, title, starts, slides});
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = id;
    b.title = name + ' (' + id + ')';
    b.setAttribute('aria-label', 'Phần ' + id + '. ' + name);
    b.addEventListener('click', () => switchPart(id));
    $('part-buttons').append(b);
  }
  decks.push({name: 'Hồn Trương Ba, da hàng thịt', slides: essay});
  const list = $('question-list');
  const questions = $('questions');
  const tabs = Array.from($('part-buttons').children);

  // Measure the actual content after font loading, resizing or changing slides.
  // Fit at the default size. Manual zoom keeps the whole paragraph on this slide.
  function layout() {
    layoutFrame = 0;
    const p = reader.firstElementChild;
    if (!p || !reader.clientWidth || !reader.clientHeight) return;
    const scrollRange = reader.scrollHeight - reader.clientHeight;
    const position = scrollRange > 0 ? reader.scrollTop / scrollRange : 0;
    reader.classList.add('sizing');
    reader.classList.remove('scrollable');
    const h = reader.clientHeight, w = reader.clientWidth;
    const setType = px => p.style.setProperty('--type', px + 'px');
    const isSheet = p.classList.contains('sheet');
    let low = 0, high = isSheet ? Math.min(w * .063, h * .079) : Math.min(w * .083, h * .098);
    // A small vertical allowance keeps diacritics clear of the navigation.
    const room = h - Math.max(4, h * .022);
    while (high - low > .12) {
      const mid = (low + high) / 2;
      setType(mid);
      if (p.getBoundingClientRect().height <= room && p.scrollWidth <= w + 1) low = mid;
      else high = mid;
    }
    setType(Math.max(12, low) * sizes[size]);
    reader.classList.remove('sizing');
    const scrollable = reader.scrollHeight > h + 1;
    reader.classList.toggle('scrollable', scrollable);
    reader.tabIndex = scrollable ? 0 : -1;
    reader.scrollTop = position * (reader.scrollHeight - h);
  }
  function queueLayout() {
    if (!layoutFrame) layoutFrame = requestAnimationFrame(layout);
  }
  function changeSize(n) {
    if (page < 0 || n < 0 || n >= sizes.length || n === size) return;
    size = n;
    $('smaller').disabled = size === 0;
    $('larger').disabled = size === sizes.length - 1;
    layout();
  }

  function label(button, text, key, icon) {
    button.title = text + ' (' + key + ')';
    button.setAttribute('aria-label', text);
    const use = button.querySelector('use');
    if (use) use.setAttribute('href', '#' + icon);
  }
  function oldAnchor() {
    const hit = /^#doc-(\d+)$/.exec(location.hash);
    const anchor = hit ? Number(hit[1]) - 1 : -1;
    if (anchor < 0 || anchor >= wordCount) return -1;
    return essay.findIndex((item, i) => !essay[i+1] || anchor < essay[i+1].first);
  }
  function readAddress() {
    const link = /^#phan-([1-4])(?:-(\d+))?$/.exec(location.hash);
    if (link) {
      const id = Number(link[1]), index = Number(link[2] || 0) - 1;
      render(id, index < decks[id].slides.length ? index : -1, false, false);
    } else if (location.hash === '#hon-truong-ba' || /^#doc-\d+$/.test(location.hash)) {
      render(5, oldAnchor(), false, false);
    } else render(0, -1, false, false);
  }
  function updateAddress() {
    let anchor = '';
    if (active === 5) anchor = page < 0 ? '#hon-truong-ba' : '#doc-' + (pages[page].first + 1);
    else if (active) anchor = '#phan-' + active + (page < 0 ? '' : '-' + (page + 1));
    if (anchor === location.hash) return;
    try { history.replaceState(null, '', location.href.split('#')[0] + anchor); } catch (_) {}
  }
  function switchPart(id) {
    // From a cover, show the other cover. Mid-talk, go straight to the remembered slide.
    render(id, active === id || page < 0 ? -1 : lastPage[id]);
  }

  function questionMenu(open) {
    list.hidden = !open;
    questions.setAttribute('aria-expanded', String(open));
  }
  function jumpButton(text, index, title) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('click', () => render(active, index));
    return b;
  }
  function loadPart(deck) {
    $('work-title').replaceChildren();
    $('work-info').replaceChildren();
    $('jump-list').replaceChildren();
    list.replaceChildren();
    if (!deck.title) return;
    for (const el of deck.title.children) {
      const info = el.matches('.category, .ref');
      $(info ? 'work-info' : 'work-title').append(el.cloneNode(true));
    }
    const caption = document.createElement('span');
    caption.textContent = 'Câu';
    $('jump-list').append(caption);
    deck.starts.forEach((start, q) => {
      const title = 'Câu ' + (q+1);
      $('jump-list').append(jumpButton(q+1, start, title));
      list.append(jumpButton(title, start, title));
    });
    list.append(jumpButton('Về bìa', -1, 'Về bìa phần này (Home)'));
  }

  function render(id, index = -1, animate = true, write = true) {
    const deck = decks[id];
    if (index < -1 || (index >= 0 && (!deck || index >= deck.slides.length))) return;
    questionMenu(false);
    const changed = active !== id;
    active = id;
    pages = deck ? deck.slides : [];
    page = index;
    if (write) updateAddress();
    const hub = !id, old = id === 5, newPart = !hub && !old;
    const onCover = page < 0;
    stage.classList.toggle('library', hub);
    stage.classList.toggle('is-cover', onCover);
    stage.classList.toggle('work', newPart);
    stage.classList.toggle('essay', old);
    $('library').hidden = !hub;
    cover.hidden = !onCover || hub;
    reader.hidden = nav.hidden = onCover;
    $('essay-title').hidden = $('essay-intro').hidden = !old;
    $('parts').hidden = $('jump-list').hidden = $('jump').hidden = !newPart;
    $('home').disabled = hub;
    $('home').title = old && !onCover ? 'Về trang bìa (Home)' : 'Chọn bài (M)';
    $('home').setAttribute('aria-label', hub ? 'Ngữ văn 12T1' : $('home').title);
    $('topic').textContent = hub ? 'Bài trình chiếu' : onCover ? 'Chọn bài' : pages[page].heading;
    document.title = (hub ? 'Bài trình chiếu' : deck.name) + ' · Ngữ văn 12T1';
    if (changed && deck) {
      loadPart(deck);
      tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i+1 === id)));
      bar.max = pages.length;
      $('total').textContent = pad(pages.length);
    }
    reader.classList.remove('scrollable');
    if (onCover) {
      reader.replaceChildren();
      stage.removeAttribute('data-art');
      return;
    }
    const block = pages[page];
    lastPage[id] = page;
    stage.dataset.art = block.art;
    if (newPart) {
      questions.querySelector('span').textContent = 'Câu ' + (block.q+1);
      Array.from(list.children).forEach((b, i) => {
        if (i === block.q) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });
    }
    const p = block.source.cloneNode(true);
    if (animate) p.classList.add('enter');
    reader.replaceChildren(p);
    reader.scrollTop = 0;
    layout();
    $('number').textContent = pad(page+1);
    bar.value = page+1;
    bar.style.setProperty('--read', (page / Math.max(1, pages.length-1) * 100) + '%');
    bar.setAttribute('aria-valuetext', 'Trang ' + (page+1) + ' trên ' + pages.length + ', ' + block.heading);
    if (page === pages.length - 1) label($('next'),'Về trang bìa','Home','restart');
    else label($('next'),'Trang sau','→','arrow');
    label($('prev'), page ? 'Trang trước' : 'Về trang bìa','←','arrow');
  }

  function showNotice(text) {
    clearTimeout(noticeTimer);
    $('notice').textContent = text;
    $('notice').hidden = false;
    noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 2800);
  }
  const isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
  function syncFull() {
    if (isFull()) label($('fullscreen'), 'Thoát toàn màn hình', 'F', 'collapse');
    else label($('fullscreen'), 'Toàn màn hình', 'F', 'expand');
    queueLayout();
  }
  async function toggleFull(silent) {
    const root = document.documentElement;
    try {
      if (isFull()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    } catch (_) {
      if (!silent) showNotice('Trình duyệt này cần bật toàn màn hình từ menu hoặc phím F11.');
    }
    syncFull();
  }
  function start() {
    if (!isFull()) toggleFull(true);
    render(active || 1, 0);
  }
  function move(by) {
    if (!active) {
      if (by > 0) render(1);
      return;
    }
    if (page === -1 && by < 0) render(0);
    else if (page + by >= pages.length) render(active);
    else render(active, page + by);
  }
  $('library').addEventListener('click', e => {
    const link = e.target.closest('[data-deck]');
    if (!link || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    render(Number(link.dataset.deck));
  });
  $('begin').addEventListener('click', start);
  $('home').addEventListener('click', () => render(active===5 && page>=0 ? 5 : 0));
  $('fullscreen').addEventListener('click', () => toggleFull(false));
  $('larger').addEventListener('click', () => changeSize(size+1));
  $('smaller').addEventListener('click', () => changeSize(size-1));
  $('prev').addEventListener('click', () => move(-1));
  $('next').addEventListener('click', () => move(1));
  bar.addEventListener('input', () => render(active, Number(bar.value)-1, false));
  questions.addEventListener('click', () => {
    questionMenu(list.hidden);
    if (!list.hidden) list.querySelector('[aria-current]')?.focus({preventScroll:true});
  });
  stage.addEventListener('click', e => {
    if (!e.target.closest('#jump')) questionMenu(false);
    const control = e.target.closest('button, a');
    if (e.detail && control) control.blur();
  });
  document.addEventListener('focusin', e => {
    if (!e.target.closest('#jump')) questionMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    if (!list.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        questionMenu(false);
        questions.focus();
        return;
      }
      if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const at = Array.from(list.children).indexOf(document.activeElement);
        const delta = ['ArrowLeft','ArrowUp'].includes(e.key) ? -1 : 1;
        list.children[(at + list.children.length + delta) % list.children.length].focus();
        return;
      }
    }
    if (reader.classList.contains('scrollable') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      reader.scrollBy(0, (e.key === 'ArrowDown' ? 1 : -1) * reader.clientHeight * .66);
      return;
    }
    if (e.target.closest('button, a') && (e.key === 'Enter' || e.key === ' ')) {
      if (e.key === ' ' && e.target.closest('a')) {
        e.preventDefault();
        e.target.closest('a').click();
      }
      return;
    }
    if (!active && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const links = Array.from($('library').querySelectorAll('a'));
      const at = links.indexOf(document.activeElement);
      const down = e.key === 'ArrowDown';
      links[at < 0 ? (down ? 0 : links.length-1) : (at + (down ? 1 : -1) + links.length) % links.length].focus();
      return;
    }
    let handled = true;
    switch (e.key) {
      case '1': case '2': case '3': case '4': if (!e.repeat) switchPart(Number(e.key)); break;
      case 'm': case 'M': render(0); break;
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': move(e.shiftKey ? -1 : 1); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace': move(-1); break;
      case 'Enter': if (!active) render(1); else if (page < 0) start(); else move(1); break;
      case 'Home': render(active); break;
      case 'End': if (active) render(active, pages.length-1); break;
      case 'F': case 'f': if (!e.repeat) toggleFull(false); break;
      case '+': case '=': changeSize(size+1); break;
      case '-': case '_': changeSize(size-1); break;
      case '0': changeSize(2); break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  });

  // Horizontal swipes also work on the cover. An ordinary click on text can still select it.
  let touch = null;
  stage.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 && !e.target.closest('button,input,a') ? e.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchcancel', () => { touch = null; }, {passive:true});
  stage.addEventListener('touchend', e => {
    if (!touch || e.touches.length) return;
    const end = e.changedTouches[0], x = end.clientX-touch.clientX, y = end.clientY-touch.clientY;
    touch = null;
    if (Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y)*1.5) move(x < 0 ? 1 : -1);
  }, {passive:true});

  window.addEventListener('hashchange', readAddress);
  window.addEventListener('resize', queueLayout);
  if ('ResizeObserver' in window) new ResizeObserver(queueLayout).observe(reader);
  document.addEventListener('fullscreenchange', syncFull);
  document.addEventListener('webkitfullscreenchange', syncFull);
  readAddress();
  if (document.fonts) {
    Promise.all([document.fonts.load('32px MucVan'),document.fonts.load('italic 32px MucVan'),
      document.fonts.load('700 32px MucVan'),document.fonts.load('italic 700 32px MucVan'),document.fonts.ready])
      .then(queueLayout, queueLayout);
  }
})();
