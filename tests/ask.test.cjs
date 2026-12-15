'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../src/ask.js');
const S = require('../src/store.js');

test('review links: https links, Place IDs, and things that are not links', () => {
  assert.equal(A.link('https://g.page/r/abc123/review').url, 'https://g.page/r/abc123/review');
  assert.equal(A.link('http://g.page/r/abc').url, 'https://g.page/r/abc');
  assert.equal(A.link('g.page/r/abc').url, 'https://g.page/r/abc');
  const id = 'ChIJN1t_tDeuEmsRUsoyG83frY4';
  assert.equal(A.link(id).url, A.GOOGLE_WRITE + id);
  assert.equal(A.link(id).google, true);
  assert.ok(A.link('javascript:alert(1)').error);
  assert.ok(A.link('not a link').error);
  assert.ok(A.link('https://user:pw@example.com').error);
  assert.equal(A.link('').error, '');
  assert.match(A.link('https://www.yelp.com/writeareview/biz/x').warn, /Yelp/);
});

test('ready-made requests ask everyone for an honest review and pass their own check', () => {
  const m = A.messages({ business: 'Corner Cafe', signoff: 'Ana', url: 'https://g.page/r/abc' });
  [m.text, m.email.body, m.email.subject, m.receipt, m.card.line].forEach((t) => {
    assert.deepEqual(A.lint(t), [], t);
  });
  assert.match(m.text, /honest review/);
  assert.match(m.text, /https:\/\/g\.page\/r\/abc/);
  assert.match(m.email.body, /Good or bad/);
});

test('without a link, the requests show where it goes', () => {
  assert.match(A.messages({}).text, /\[YOUR REVIEW LINK\]/);
});

test('lint catches review gating, asking for 5 stars and incentives', () => {
  const ids = (t) => A.lint(t).map((w) => w.id);
  assert.deepEqual(ids('If you were happy with us, please leave a review'), ['gating']);
  assert.deepEqual(ids('Leave us a 5-star review!'), ['rating']);
  assert.deepEqual(ids('Leave a review and get 10% off'), ['incentive']);
  assert.deepEqual(ids('Review us to enter to win a gift card'), ['incentive']);
  assert.deepEqual(ids('Feel free to leave an honest review'), []);
});

test('settings: only business details are saved, never reviews', () => {
  const m = new Map();
  const st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
  assert.deepEqual(S.load(st), S.defaults());
  S.save(st, { business: 'Corner Cafe', review: 'secret review text', tone: 'nope', showCredit: false });
  const back = S.load(st);
  assert.equal(back.business, 'Corner Cafe');
  assert.equal(back.tone, 'warm');
  assert.equal(back.showCredit, false);
  assert.ok(!m.get(S.KEY).includes('secret review text'));
  m.set(S.KEY, '{broken');
  assert.deepEqual(S.load(st), S.defaults());
});
