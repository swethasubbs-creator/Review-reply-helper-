// Drives the real page in a simulated browser (jsdom).
// Needs `npm install` first; skipped when jsdom isn't installed.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

let JSDOM = null;
try { ({ JSDOM } = require('jsdom')); } catch (_) { /* optional */ }
const SKIP = !JSDOM && 'run npm install to enable';

const ROOT = path.join(__dirname, '..');
const KEY = 'sbk.review-reply-helper.v1';

function memoryStorage(initial) {
  const m = new Map(Object.entries(initial || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

async function openPage(saved, opts = {}) {
  const local = memoryStorage(saved ? { [KEY]: JSON.stringify(saved) } : null);
  const session = memoryStorage(opts.session);
  const dom = await JSDOM.fromFile(path.join(ROOT, 'index.html'), {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    beforeParse(w) {
      Object.defineProperty(w, 'localStorage', { value: local });
      Object.defineProperty(w, 'sessionStorage', { value: session });
      w.print = () => { w.printed = true; };
      w.fetches = [];
      w.fetch = opts.fetch ? (url, init) => { w.fetches.push({ url, init }); return opts.fetch(url, init); } : () => { throw new Error('no network requests unless the owner turns on AI'); };
      w.copied = null;
      Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async (t) => { w.copied = t; } } });
    },
  });
  await new Promise((resolve) => dom.window.addEventListener('load', resolve));
  const w = dom.window;
  const $ = (s) => w.document.querySelector(s);
  const $$ = (s) => Array.from(w.document.querySelectorAll(s));
  const fire = (el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
  const set = (el, value) => { el.value = value; fire(el, 'input'); fire(el, 'change'); };
  const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
  return { w, $, $$, set, fire, click, wait, local };
}

test('details are asked for once, then saved; the review itself is never saved', { skip: SKIP }, async () => {
  const { $, $$, set, click, local } = await openPage();
  assert.equal($('#you').open, true);
  set($('#yBusiness'), 'Corner Cafe');
  set($('#ySignoff'), 'Ana');
  set($('#yContact'), 'hello@cornercafe.example');
  set($('#rReview'), 'Waited 40 minutes and the coffee was cold. Secret detail 123.');
  $('#rRating').value = '1';
  click($('[data-action="draft"]'));
  assert.equal($$('#replies li').length, 3);
  const first = $('#replies textarea').value;
  assert.match(first, /sorry/i);
  assert.match(first, /hello@cornercafe\.example/);
  assert.match(first, /Ana, Corner Cafe/);
  assert.match($('#rRead').textContent, /unhappy/);
  const saved = local.getItem(KEY);
  assert.ok(saved.includes('Corner Cafe'));
  assert.ok(!saved.includes('Secret detail'));
});

test('copying a reply copies what is in the box, edits included', { skip: SKIP }, async () => {
  const { $, set, click, wait, w } = await openPage({ business: 'Corner Cafe' });
  assert.equal($('#you').open, false);
  set($('#rReview'), 'Lovely staff!');
  click($('[data-action="draft"]'));
  const box = $('#replies textarea');
  set(box, `${box.value} Edited.`);
  click($('#replies .app-reply-head button'));
  await wait();
  assert.match(w.copied, /Edited\.$/);
});

test('editing a reply shows a warning when it offers something or asks to change the review', { skip: SKIP }, async () => {
  const { $, set, click } = await openPage();
  set($('#rReview'), 'Slow.');
  click($('[data-action="draft"]'));
  const box = $('#replies textarea');
  set(box, 'Sorry! Here is 20% off if you update your review.');
  const warns = $('#replies .app-warn').textContent;
  assert.match(warns, /paying for a better review/);
  assert.match(warns, /change or remove/);
});

test('an empty review asks for one, and clear empties everything', { skip: SKIP }, async () => {
  const { $, $$, set, click } = await openPage();
  click($('[data-action="draft"]'));
  assert.match($('#toast').textContent, /Paste a review/);
  set($('#rReview'), 'Great!');
  click($('[data-action="draft"]'));
  click($('[data-action="clear"]'));
  assert.equal($('#rReview').value, '');
  assert.equal($$('#replies li').length, 0);
  assert.equal($('#repliesEmpty').hidden, false);
});

test('the AI button only appears once the owner sets up their own AI, and sends no key elsewhere', { skip: SKIP }, async () => {
  const answer = { content: [{ type: 'text', text: 'Hi [NAME], thank you! [SIGNOFF]' }], stop_reason: 'end_turn' };
  const cfg = { provider: 'anthropic', apiKey: 'sk-ant-test', model: 'claude-opus-5-5', remember: false };
  const { $, $$, set, click, wait, w } = await openPage({ business: 'Corner Cafe', signoff: 'Ana' }, {
    session: { 'sbk.ai.v1': JSON.stringify(cfg) },
    fetch: async () => ({ ok: true, status: 200, json: async () => answer }),
  });
  assert.equal($('#aiDraftBtn').hidden, false);
  set($('#rName'), 'Jordan Lee');
  set($('#rReview'), 'Jordan Lee says the coffee was great');
  click($('#aiDraftBtn'));
  await wait(20);
  assert.equal(w.fetches.length, 1);
  assert.equal(w.fetches[0].url, 'https://api.anthropic.com/v1/messages');
  const body = JSON.parse(w.fetches[0].init.body);
  assert.ok(!JSON.stringify(body).includes('Jordan'));
  assert.match($$('#replies textarea')[0].value, /^Hi Jordan, thank you! Ana, Corner Cafe$/);
});

test('without AI set up there is no AI button and no network request', { skip: SKIP }, async () => {
  const { $ } = await openPage();
  assert.equal($('#aiDraftBtn').hidden, true);
});

test('a review link makes requests that pass the fairness check, and a QR code', { skip: SKIP }, async () => {
  const { $, $$, set, click, local } = await openPage({ business: 'Corner Cafe', signoff: 'Ana' });
  click($('#tab-ask'));
  assert.equal($('#panel-ask').hidden, false);
  assert.equal($('#printCard').disabled, true);
  set($('#aLink'), 'https://g.page/r/abc123/review');
  assert.ok($('#qr svg'));
  assert.ok($('#qr path').getAttribute('d').length > 100);
  const boxes = $$('#asks textarea');
  assert.equal(boxes.length, 3);
  boxes.forEach((b) => assert.match(b.value, /g\.page\/r\/abc123/));
  assert.equal($$('#asks .app-warn li').length, 0);
  assert.equal($('#aTest').getAttribute('href'), 'https://g.page/r/abc123/review');
  assert.equal($('#printCard').disabled, false);
  click($('#printCard'));
  assert.equal($('#printCard').ownerDocument.defaultView.printed, true);
  assert.ok(local.getItem(KEY).includes('g.page/r/abc123'));
});

test('editing a request to ask only happy customers or offer a discount shows a warning', { skip: SKIP }, async () => {
  const { $, set, click } = await openPage();
  click($('#tab-ask'));
  set($('#aLink'), 'https://g.page/r/abc');
  const box = $('#asks textarea');
  set(box, 'If you were happy, leave us a 5-star review and get 10% off!');
  const warns = $('#asks .app-warn').textContent;
  assert.match(warns, /Ask everyone/);
  assert.match(warns, /honest review/);
  assert.match(warns, /Don't offer anything/);
});

test('a link that is not https is refused, and the credit line can be switched off', { skip: SKIP }, async () => {
  const { $, set, click, fire, local } = await openPage();
  click($('#tab-ask'));
  set($('#aLink'), 'javascript:alert(1)');
  assert.equal($('#qr svg'), null);
  assert.match($('#aLinkHint').textContent, /https/);
  assert.equal($('#cardCredit').hidden, false);
  $('#creditToggle').checked = false;
  fire($('#creditToggle'), 'change');
  assert.equal($('#cardCredit').hidden, true);
  assert.ok(local.getItem(KEY).includes('"showCredit":false'));
});

test('saved text shows as text, not HTML', { skip: SKIP }, async () => {
  const { $, $$, set, click } = await openPage({ business: '<img src=x onerror=alert(1)>' });
  set($('#rReview'), '<b>bold</b> great');
  click($('[data-action="draft"]'));
  assert.equal($$('#replies img, #replies b').length, 0);
  click($('#tab-ask'));
  assert.equal($$('#qrCard img').length, 0);
  assert.match($('#cardLine').textContent, /<img/);
});
