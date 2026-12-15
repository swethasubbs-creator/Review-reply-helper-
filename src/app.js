/*
 * Review Reply Helper — the page.
 * Nothing is posted or sent for you. Replies and requests are copied by the
 * owner and posted from their own accounts. The only network call is to the
 * owner's own AI, when they turn it on and press the button.
 * Part of Small Business Kit. MIT License.
 */
(function () {
  'use strict';

  const R = window.ReviewReplies;
  const A = window.ReviewAsk;
  const S = window.ReviewStore;
  const AI = window.KitAI;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const SVG_NS = 'http://www.w3.org/2000/svg';

  let state = S.load(window.localStorage);
  let aiCfg = AI.defaults();
  let qrMatrix = null; // { size, dark(r, c) } for the current link

  // ---------------------------------------------------------------- helpers

  /** Build an element. Text is always set as text, never parsed as HTML. */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    });
    kids.flat(Infinity).forEach((c) => {
      if (c === null || c === undefined || c === false || c === '') return;
      el.append(c instanceof Node ? c : String(c));
    });
    return el;
  }

  let toastTimer = null;
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3600);
  }

  function save() {
    if (!S.save(window.localStorage, state)) toast("Couldn't save in this browser. Your work is still on screen.");
  }

  async function copy(text, done) {
    try {
      await navigator.clipboard.writeText(text);
      toast(done);
    } catch (_) {
      toast('Select the text and copy it yourself. This browser blocked copying.');
    }
  }

  const field = (f, n) => f.elements.namedItem(n);

  // ---------------------------------------------------------------- tabs

  function showTab(name, focus) {
    $$('[role="tab"]').forEach((t) => {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    $$('[role="tabpanel"]').forEach((p) => { p.hidden = p.id !== `panel-${name}`; });
    if (name === 'ask') renderAsk();
    try { history.replaceState(null, '', `#${name}`); } catch (_) { /* file:// */ }
  }

  $('.app-tabs').addEventListener('click', (e) => {
    const t = e.target.closest('[role="tab"]');
    if (t) showTab(t.dataset.tab);
  });
  $('.app-tabs').addEventListener('keydown', (e) => {
    const tabs = $$('[role="tab"]');
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    let j = null;
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
    if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
    if (j !== null) { e.preventDefault(); showTab(tabs[j].dataset.tab, true); }
  });

  // ---------------------------------------------------------------- your details

  function renderYou() {
    const f = $('#youForm');
    field(f, 'business').value = state.business;
    field(f, 'signoff').value = state.signoff;
    field(f, 'contact').value = state.contact;
    $('#youSummary').textContent = state.business ? `· ${state.business}` : '· add once, used in every reply';
    $('#you').open = !state.business;
  }

  $('#youForm').addEventListener('input', () => {
    const f = $('#youForm');
    state.business = field(f, 'business').value;
    state.signoff = field(f, 'signoff').value;
    state.contact = field(f, 'contact').value;
    save();
    $('#youSummary').textContent = state.business ? `· ${state.business}` : '· add once, used in every reply';
    if (!$('#panel-ask').hidden) renderAsk();
  });
  $('#youForm').addEventListener('submit', (e) => e.preventDefault());

  // ---------------------------------------------------------------- replies

  function ctx() {
    return {
      review: $('#rReview').value,
      rating: $('#rRating').value,
      reviewer: $('#rName').value,
      business: state.business,
      signoff: state.signoff,
      contact: state.contact,
      tone: state.tone,
    };
  }

  function warningsFor(text) {
    return R.check(text, { contact: state.contact });
  }

  function replyItem(label, text) {
    const area = h('textarea', { class: 'kit-textarea app-reply-text', rows: 7, 'aria-label': `${label} reply`, value: text });
    const warn = h('ul', { class: 'app-warn', 'aria-live': 'polite' });
    const showWarn = () => warn.replaceChildren(...warningsFor(area.value).map((w) => h('li', { text: w.say })));
    area.addEventListener('input', showWarn);
    showWarn();
    return h('li', { class: 'kit-card app-reply' },
      h('div', { class: 'app-reply-head' },
        h('strong', { text: label }),
        h('button', { type: 'button', class: 'kit-btn kit-btn--sm', onclick: () => copy(area.value, 'Copied. Paste it as your reply.') }, 'Copy')),
      area,
      warn);
  }

  function readLine(an) {
    const mood = { positive: 'Reads as happy', mixed: 'Reads as mixed', negative: 'Reads as unhappy' }[an.band];
    if (!an.topics.length) return `${mood}. It doesn't mention anything specific, so the replies are general. Add a detail yourself if you can.`;
    return `${mood}. Talks about: ${an.topics.map((t) => `${t.label.toLowerCase()} (${t.tone === 'praise' ? 'good' : t.tone === 'neutral' ? 'so-so' : 'a problem'})`).join(', ')}.`;
  }

  function draftReplies() {
    const c = ctx();
    if (!c.review.trim()) {
      toast('Paste a review first.');
      $('#rReview').focus();
      return;
    }
    const d = R.draft(c);
    $('#rRead').textContent = readLine(d);
    $('#replies').replaceChildren(...d.replies.map((r) => replyItem(r.label, r.text)));
    $('#repliesEmpty').hidden = true;
  }

  async function aiDraft() {
    const c = ctx();
    if (!c.review.trim()) {
      toast('Paste a review first.');
      $('#rReview').focus();
      return;
    }
    if (!AI.isReady(aiCfg)) {
      toast('Set up your AI first, under "Use your own AI".');
      return;
    }
    const btn = $('#aiDraftBtn');
    btn.disabled = true;
    btn.textContent = 'Writing...';
    try {
      const answer = await AI.complete(aiCfg, R.aiPrompt(c, $('#aiNotes').value));
      const text = R.fromAI(answer, c);
      if (!text) throw new Error('The AI sent back nothing. Try again.');
      $('#replies').prepend(replyItem('From your AI', text));
      $('#repliesEmpty').hidden = true;
    } catch (err) {
      toast(err && err.message ? err.message : 'The AI could not write a reply just now.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Write one with my AI';
    }
  }

  function clearReply() {
    $('#rReview').value = '';
    $('#rName').value = '';
    $('#rRating').value = '';
    $('#rRead').textContent = '';
    $('#replies').replaceChildren();
    $('#repliesEmpty').hidden = false;
    $('#rReview').focus();
  }

  // ---------------------------------------------------------------- asking

  function makeQr(text) {
    if (!text || typeof window.qrcode !== 'function') return null;
    const qr = window.qrcode(0, 'M');
    if (window.qrcode.stringToBytesFuncs && window.qrcode.stringToBytesFuncs['UTF-8']) window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
    qr.addData(text);
    qr.make();
    const size = qr.getModuleCount();
    return { size, dark: (r, c) => qr.isDark(r, c) };
  }

  function qrSvg(m) {
    const quiet = 4;
    const n = m.size + quiet * 2;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-hidden', 'true');
    const bg = document.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('width', n);
    bg.setAttribute('height', n);
    bg.setAttribute('fill', '#fff');
    svg.append(bg);
    let d = '';
    for (let r = 0; r < m.size; r += 1) {
      for (let c = 0; c < m.size; c += 1) if (m.dark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    }
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', '#000');
    svg.append(path);
    return svg;
  }

  function askBlock(title, text, rows) {
    const area = h('textarea', { class: 'kit-textarea', rows: rows || 4, 'aria-label': title, value: text });
    const warn = h('ul', { class: 'app-warn', 'aria-live': 'polite' });
    const showWarn = () => warn.replaceChildren(...A.lint(area.value).map((w) => h('li', { text: w.say })));
    area.addEventListener('input', showWarn);
    showWarn();
    return h('div', { class: 'app-ask' },
      h('div', { class: 'app-reply-head' },
        h('strong', { text: title }),
        h('button', { type: 'button', class: 'kit-btn kit-btn--sm', onclick: () => copy(area.value, 'Copied.') }, 'Copy')),
      area,
      warn);
  }

  function renderAsk() {
    const input = $('#aLink').value;
    const res = A.link(input);
    const url = res.url || '';
    const hint = $('#aLinkHint');
    if (res.error) {
      hint.textContent = res.error;
      hint.classList.add('app-bad');
    } else {
      hint.classList.remove('app-bad');
      hint.replaceChildren(...(res.warn
        ? [res.warn]
        : res.google && /^[A-Za-z0-9_-]{20,}$/.test(input.trim())
          ? ['Made a Google review link from your Place ID. Test it before you print.']
          : ['In your Google Business Profile, choose ', h('strong', { text: 'Ask for reviews' }), ' and copy the link.']));
    }
    const test = $('#aTest');
    test.hidden = !url;
    test.href = url || '#';

    const msg = A.messages({ business: state.business, signoff: state.signoff, url });
    $('#asks').replaceChildren(
      askBlock('Text message', msg.text, 4),
      askBlock('Email', `Subject: ${msg.email.subject}\n\n${msg.email.body}`, 9),
      askBlock('Receipt or invoice line', msg.receipt, 2),
    );

    $('#cardHeading').textContent = msg.card.heading;
    $('#cardLine').textContent = msg.card.line;
    $('#cardCredit').hidden = !state.showCredit;
    $('#creditToggle').checked = state.showCredit;

    qrMatrix = url ? makeQr(url) : null;
    $('#qr').replaceChildren(qrMatrix ? qrSvg(qrMatrix) : h('p', { class: 'kit-hint', text: 'Add your review link to make a QR code.' }));
    $('#printCard').disabled = !qrMatrix;
    $('#downloadQr').disabled = !qrMatrix;
  }

  $('#aLink').addEventListener('input', () => {
    state.link = $('#aLink').value;
    save();
    renderAsk();
  });

  $('#creditToggle').addEventListener('change', () => {
    state.showCredit = $('#creditToggle').checked;
    save();
    $('#cardCredit').hidden = !state.showCredit;
  });

  function downloadQr() {
    if (!qrMatrix) return;
    const name = `${(state.business || 'review').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'review'}-qr`;
    const saveFile = (blob, ext) => {
      const a = h('a', { href: URL.createObjectURL(blob), download: `${name}.${ext}` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    const quiet = 4;
    const scale = 12;
    const n = (qrMatrix.size + quiet * 2) * scale;
    const canvas = document.createElement('canvas');
    const g = canvas.getContext && canvas.getContext('2d');
    if (g && canvas.toBlob) {
      canvas.width = n;
      canvas.height = n;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, n, n);
      g.fillStyle = '#000';
      for (let r = 0; r < qrMatrix.size; r += 1) {
        for (let c = 0; c < qrMatrix.size; c += 1) if (qrMatrix.dark(r, c)) g.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
      canvas.toBlob((blob) => { if (blob) saveFile(blob, 'png'); });
    } else {
      const svg = qrSvg(qrMatrix);
      svg.setAttribute('xmlns', SVG_NS);
      saveFile(new Blob([svg.outerHTML], { type: 'image/svg+xml' }), 'svg');
    }
  }

  // ---------------------------------------------------------------- actions

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const act = b.dataset.action;
    if (act === 'draft') draftReplies();
    else if (act === 'ai-draft') aiDraft();
    else if (act === 'clear') clearReply();
    else if (act === 'print-card') { if (qrMatrix) window.print(); }
    else if (act === 'download-qr') downloadQr();
  });

  // ---------------------------------------------------------------- start

  renderYou();
  $('#aLink').value = state.link;
  try {
    const panel = AI.mountPanel($('#aiPanel'), (cfg) => {
      aiCfg = cfg;
      $('#aiDraftBtn').hidden = !AI.isReady(aiCfg);
    });
    aiCfg = panel.get();
  } catch (_) { aiCfg = AI.defaults(); }
  $('#aiDraftBtn').hidden = !AI.isReady(aiCfg);
  const start = (location.hash || '').slice(1);
  showTab(start === 'ask' ? 'ask' : 'reply');

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
  }
}());
