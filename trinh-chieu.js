/* Nội dung nằm trong template của index.html, giữ nguyên thứ tự cả khi thay cỡ chữ. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cover = $('cover'), reader = $('reader');
  const bar = $('progress'), nav = stage.querySelector('nav');
  const sizes = [0.84, 0.92, 1, 1.10, 1.22, 1.36, 1.5];
  const pad = number => String(number).padStart(2, '0');
  let size = 2, page = -1, wordCount = 0, noticeTimer, layoutFrame = 0;

  // One section is one slide. Retain the old word anchors for bookmarked links.
  const pages = Array.from($('bai-lam').content.querySelectorAll('section'), section => {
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
  // Override the legacy range and hidden measurement container in the static template.
  const oldMeasure = $('measure');
  if (oldMeasure) oldMeasure.remove();
  bar.max = pages.length;
  $('total').textContent = pad(pages.length);

  // Measure the actual paragraph after font loading, resizing or changing slides.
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
    let low = 0, high = Math.min(w * .083, h * .098);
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
  function currentHash() {
    const hit = /^#doc-(\d+)$/.exec(location.hash);
    const anchor = hit ? Number(hit[1]) - 1 : -1;
    if (anchor < 0 || anchor >= wordCount) return -1;
    return pages.findIndex((item, i) => !pages[i+1] || anchor < pages[i+1].first);
  }
  function display(index, animate = true, keepPosition = false) {
    if (index < -1 || index >= pages.length) return;
    page = index;
    const onCover = page === -1;
    if (!keepPosition) {
      const readingAt = onCover ? -1 : pages[page].first;
      const target = location.href.split('#')[0] + (onCover ? '' : '#doc-' + (readingAt + 1));
      try { history.replaceState(null, '', target); } catch (_) { /* Available offline without history access. */ }
    }
    stage.classList.toggle('is-cover', onCover);
    cover.hidden = !onCover;
    reader.hidden = nav.hidden = onCover;
    $('home').disabled = onCover;
    if (onCover) {
      reader.replaceChildren();
      $('topic').textContent = 'Nghị luận văn học';
      $('home').removeAttribute('title');
      $('home').removeAttribute('aria-label');
      stage.removeAttribute('data-art');
      reader.classList.remove('scrollable');
      return;
    }
    const block = pages[page];
    stage.dataset.art = block.art;
    $('topic').textContent = block.heading;
    $('home').title = 'Về trang bìa (Home)';
    $('home').setAttribute('aria-label', block.heading + '. Về trang bìa');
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
    display(0);
  }
  $('begin').addEventListener('click', start);
  $('home').addEventListener('click', () => display(-1));
  $('fullscreen').addEventListener('click', () => toggleFull(false));
  $('larger').addEventListener('click', () => changeSize(size+1));
  $('smaller').addEventListener('click', () => changeSize(size-1));
  $('prev').addEventListener('click', () => display(page-1));
  $('next').addEventListener('click', () => display(page === pages.length-1 ? -1 : page+1));
  bar.addEventListener('input', () => display(Number(bar.value)-1, false));

  // Pointer clicks must not leave the space bar bound to a size or fullscreen button.
  stage.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (event.detail && button) button.blur();
  });
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    if (reader.classList.contains('scrollable') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      reader.scrollBy(0, (e.key === 'ArrowDown' ? 1 : -1) * reader.clientHeight * .66);
      return;
    }
    if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return;
    let handled = true;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ':
        display(page + (e.shiftKey ? -1 : 1)); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace': display(page-1); break;
      case 'Enter': if (page < 0) start(); else display(page+1); break;
      case 'Home': display(-1); break;
      case 'End': display(pages.length-1); break;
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
    touch = e.touches.length === 1 && !e.target.closest('button,input') ? e.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchcancel', () => { touch = null; }, {passive:true});
  stage.addEventListener('touchend', e => {
    if (!touch || e.touches.length) return;
    const end = e.changedTouches[0], x = end.clientX-touch.clientX, y = end.clientY-touch.clientY;
    touch = null;
    if (Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y)*1.5) display(page + (x < 0 ? 1 : -1));
  }, {passive:true});

  window.addEventListener('hashchange', () => display(currentHash(), false, true));
  window.addEventListener('resize', queueLayout);
  if ('ResizeObserver' in window) new ResizeObserver(queueLayout).observe(reader);
  document.addEventListener('fullscreenchange', syncFull);
  document.addEventListener('webkitfullscreenchange', syncFull);
  display(currentHash(), false, true);
  if (document.fonts) {
    Promise.all([document.fonts.load('32px MucVan'),document.fonts.load('italic 32px MucVan'),document.fonts.ready])
      .then(queueLayout, queueLayout);
  }
})();
