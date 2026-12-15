'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../src/replies.js');

const ctx = { business: 'Corner Cafe', signoff: 'Ana', contact: 'hello@cornercafe.example' };

test('reads the mood from stars, or from the words when there are none', () => {
  assert.equal(R.band(5, ''), 'positive');
  assert.equal(R.band(3, 'great'), 'mixed');
  assert.equal(R.band(1, 'great'), 'negative');
  assert.equal(R.band('', 'Lovely staff and great coffee'), 'positive');
  assert.equal(R.band('', 'Terrible. Waited forever and the food was cold.'), 'negative');
});

test('finds what the review talks about, and whether each part is good or a problem', () => {
  const a = R.analyze('Nice place, but pricey for what you get. Coffee was good.', 3);
  assert.deepEqual(a.topics.map((t) => [t.id, t.tone]), [['price', 'problem'], ['quality', 'praise']]);
  const b = R.analyze('The food was not good and the server was lovely', '');
  assert.deepEqual(b.topics.map((t) => [t.id, t.tone]), [['quality', 'problem'], ['staff', 'praise']]);
});

test('happy review: three replies that thank, mention specifics and sign off', () => {
  const d = R.draft({ ...ctx, review: 'Amazing coffee and the staff were so friendly!', rating: 5, reviewer: 'Jordan Lee' });
  assert.equal(d.replies.length, 3);
  d.replies.forEach((r) => {
    assert.match(r.text, /Jordan/);
    assert.ok(!/Lee/.test(r.text), 'first name only');
    assert.match(r.text, /Ana, Corner Cafe/);
    assert.equal(R.check(r.text, ctx).length, 0, r.text);
  });
  assert.match(d.replies[0].text, /team/i);
  assert.match(d.replies[0].text, /enjoyed|liked/);
});

test('complaint: says sorry, names the problem and moves it somewhere private', () => {
  const d = R.draft({ ...ctx, review: 'Waited 40 minutes for a cold sandwich. The cashier was rude.', rating: 1, reviewer: 'Sam' });
  d.replies.forEach((r) => {
    assert.match(r.text, /sorry/i);
    assert.match(r.text, /hello@cornercafe\.example/);
    assert.ok(!/see you|love to see/i.test(r.text));
    assert.equal(R.check(r.text, ctx).length, 0, r.text);
  });
  assert.match(d.replies[0].text, /wait/i);
});

test('without a contact, a complaint reply still asks them to get in touch directly', () => {
  const d = R.draft({ review: 'Rude and slow.', rating: 1 });
  assert.match(d.replies[0].text, /get in touch with us directly/);
});

test('a review about nothing specific still gets a sensible reply', () => {
  const d = R.draft({ review: 'Meh.', rating: 3 });
  assert.equal(d.topics.length, 0);
  assert.ok(d.replies[0].text.length > 20);
});

test('odd names are left out rather than guessed', () => {
  assert.equal(R.firstName('Jordan Lee'), 'Jordan');
  assert.equal(R.firstName('J.'), '');
  assert.equal(R.firstName('@@@'), '');
  assert.equal(R.firstName('José García'), 'José');
});

test('check warns about offers, asks to change a review, arguing, details and length', () => {
  const ids = (t) => R.check(t, ctx).map((w) => w.id);
  assert.deepEqual(ids('Here is 20% off your next visit.'), ['incentive']);
  assert.deepEqual(ids('Please update your review once we fix it.'), ['change-review']);
  assert.deepEqual(ids('This is a fake review, you never came here.'), ['argue']);
  assert.deepEqual(ids('Your order #48213 was late.'), ['details']);
  assert.deepEqual(ids('Hi [NAME], thanks!'), ['placeholder']);
  assert.deepEqual(ids(`Thanks ${'so '.repeat(130)}much`), ['long']);
  assert.deepEqual(ids('Thanks! Reach us at hello@cornercafe.example or 416-555-0199.'), ['details']);
  assert.deepEqual(R.check('Call us on 416-555-0199.', { contact: '416-555-0199' }), []);
});

test('the AI request hides the reviewer name and carries the rules', () => {
  const p = R.aiPrompt({ review: 'Jordan Lee here. Jordan loved it.', reviewer: 'Jordan Lee', rating: 5 }, 'we just opened');
  assert.ok(!/Jordan/.test(p.prompt));
  assert.match(p.prompt, /\[NAME\]/);
  assert.match(p.prompt, /we just opened/);
  assert.match(p.system, /Never offer discounts/);
  assert.match(p.system, /never ask them to change or remove/);
});

test('AI answers get the real name, sign-off and contact put back', () => {
  const t = R.fromAI('"Hi [NAME], sorry. Reach us at [CONTACT].\n\n\n[SIGNOFF]"', { ...ctx, reviewer: 'Sam Roy' });
  assert.equal(t, 'Hi Sam, sorry. Reach us at hello@cornercafe.example.\n\nAna, Corner Cafe');
});
