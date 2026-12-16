/* Nội dung nằm trong template của index.html, giữ nguyên thứ tự cả khi thay cỡ chữ. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cover = $('cover'), reader = $('reader');
  const measure = $('measure'), bar = $('progress'), nav = stage.querySelector('nav');
  const sizes = [0.84, 0.92, 1, 1.10, 1.22, 1.36, 1.5];
  let size = 2, pages = [], page = -1, wordCount = 0, readingAt = -1;
  let noticeTimer, layoutFrame = 0;
  const pad = number => String(number).padStart(2, '0');
  const blocks = Array.from($('bai-lam').content.querySelectorAll('p'), p => {
    const {heading, art} = p.parentElement.dataset;
    const text = p.textContent;
    // Use word positions instead of page numbers to retain the current place after reflow.
    const words = [];
    const matcher = /\S+/g;
    let match;
    while ((match = matcher.exec(text))) words.push(match.index);
    const first = wordCount;
    wordCount += words.length;
    let offset = 0;
    const runs = Array.from(p.childNodes, node => {
      const start = offset;
      offset += node.textContent.length;
      return {start, end:offset, tag:node.nodeType === 1 ? node.localName : ''};
    });
    return {heading, art, kind:p.className, text, words, runs, first};
  });

  function paragraph(block, a, b) {
    const p = document.createElement('p');
    p.className = 'passage ' + block.kind + (a ? ' continued' : '');
    const start = block.words[a];
    const end = block.words[b] || block.text.length;
    for (const run of block.runs) {
      if (run.end <= start || run.start >= end) continue;
      const left = Math.max(run.start, start), right = Math.min(run.end, end);
      const part = block.text.slice(left, right).replace(/\s+([;,.])/g, '\u00a0$1');
      const text = right === end ? part.trimEnd() : part;
      if (!text) continue;
      if (!run.tag) p.append(document.createTextNode(text));
      else {
        const span = document.createElement(run.tag);
        if (block.kind === 'citation' && text.includes(' / ')) {
          const verses = text.split(' / ');
          span.append(verses[0] + ' /', document.createElement('br'), ' ' + verses[1]);
        } else span.textContent = text;
        p.append(span);
      }
    }
    return p;
  }

  // Keep edited passages together wherever possible. For smaller screens, measure
  // the actual typeface and prefer a sentence or clause boundary near the middle.
  function paginate(block, height) {
    const last = block.words.length;
    let a = 0;
    const fits = b => {
      const p = paragraph(block, a, b);
      measure.replaceChildren(p);
      return p.getBoundingClientRect().height <= height && p.scrollWidth <= measure.clientWidth + 1;
    };
    while (a < last) {
      let b = last;
      if (!fits(b)) {
        let lo = a + 1, hi = last;
        while (lo + 1 < hi) {
          const mid = Math.floor((lo + hi) / 2);
          if (fits(mid)) lo = mid;
          else hi = mid;
        }
        const capacity = lo - a;
        const goal = a + (last - a) / Math.ceil((last - a) / capacity);
        let best = -Infinity;
        b = lo;
        for (let i = Math.max(a + 1, a + Math.floor(capacity * .46)); i <= lo; i++) {
          const before = block.text.slice(block.words[i-1], block.words[i]).trim();
          const after = block.text.slice(block.words[i], block.words[i+1]).trim();
          if (/^[;.,:!?]/.test(after) || /^(?:–|\/)$/.test(before) || /^(?:–|\/)$/.test(after)) continue;
          const pause = /[.!?]["”)]?$/.test(before) && !/V\.G\./.test(before) ? 4 :
                        /[;:]["”)]?$/.test(before) ? 2.6 : /,$/.test(before) ? 1.7 : 0;
          const splitName = /^[A-ZĐÀ-Ỹ]/.test(before) && /^[A-ZĐÀ-Ỹ]/.test(after) && !pause;
          const balance = Math.abs(i - goal) / capacity;
          const score = pause - balance * 7 - (splitName ? 2 : 0) - (last-i < capacity*.30 ? 4 : 0);
          if (score > best) { best = score; b = i; }
        }
        if (b !== lo && !fits(b)) b = lo;
      }
      pages.push({block, a, b, first:block.first+a, end:block.first+b});
      a = b;
    }
  }

  function updateSize() {
    stage.style.setProperty('--scale', sizes[size]);
    $('smaller').disabled = size === 0;
    $('larger').disabled = size === sizes.length - 1;
  }

  function layout() {
    layoutFrame = 0;
    const height = measure.getBoundingClientRect().height - 3;
    if (height < 40 || !measure.clientWidth) return;
    pages = [];
    for (const block of blocks) paginate(block, height);
    measure.replaceChildren();
    bar.max = pages.length;
    $('total').textContent = pad(pages.length);
    const index = pages.findIndex(p => readingAt >= p.first && readingAt < p.end);
    display(index, false, true);
  }
  function queueLayout() {
    if (!layoutFrame) layoutFrame = requestAnimationFrame(layout);
  }
  function changeSize(n) {
    if (page < 0 || n < 0 || n >= sizes.length || n === size) return;
    size = n;
    updateSize();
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
    return anchor >= 0 && anchor < wordCount ? anchor : -1;
  }
  function display(index, animate = true, keepPosition = false) {
    if (index < -1 || index >= pages.length) return;
    page = index;
    const onCover = page === -1;
    if (!keepPosition) {
      readingAt = onCover ? -1 : pages[page].first;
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
      stage.removeAttribute('data-style');
      return;
    }
    const {block, a, b} = pages[page];
    stage.dataset.art = block.art;
    stage.dataset.style = block.kind;
    $('topic').textContent = block.heading;
    $('home').title = 'Về trang bìa (Home)';
    $('home').setAttribute('aria-label', block.heading + '. Về trang bìa');
    const p = paragraph(block, a, b);
    if (animate) p.classList.add('enter');
    reader.replaceChildren(p);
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
    if (e.target === bar && ['ArrowRight','ArrowDown','ArrowUp','ArrowLeft'].includes(e.key)) return;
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

  window.addEventListener('hashchange', () => { readingAt = currentHash(); queueLayout(); });
  window.addEventListener('resize', queueLayout);
  if ('ResizeObserver' in window) new ResizeObserver(queueLayout).observe(measure);
  document.addEventListener('fullscreenchange', syncFull);
  document.addEventListener('webkitfullscreenchange', syncFull);
  readingAt = currentHash();
  updateSize();
  layout();
  if (document.fonts) {
    Promise.all([document.fonts.load('32px MucVan'),document.fonts.load('italic 32px MucVan'),document.fonts.ready])
      .then(queueLayout, queueLayout);
  }
})();
