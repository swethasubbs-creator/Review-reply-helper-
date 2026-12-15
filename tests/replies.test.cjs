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

// ------------------------------------------------------------ salon owner
const salon = { business: 'Glow Hair Studio', contact: 'hello@glow.example' };

test('salon: a 1-star review about a wait and a bad colour is answered on both', () => {
  const d = R.draft({ ...salon, reviewer: 'Jessica M.', rating: 1,
    review: 'Waited 40 minutes past my appointment and then the stylist rushed my color. It came out brassy orange, not the ash blonde I asked for. Never again.' });
  const warm = d.replies[0].text;
  assert.match(warm, /^Hi Jessica,/);
  assert.match(warm, /up to our standard/, 'the colour is answered first');
  assert.match(warm, /wait/);
  assert.doesNotMatch(warm, /booking/, 'the booking is not the main complaint');
});

test('salon: an unexpected charge gets an apology, not thanks', () => {
  const d = R.draft({ ...salon, reviewer: 'Tom', rating: 2,
    review: 'Rude receptionist, and they charged me for a deep conditioning I never asked for.' });
  assert.match(d.replies[0].text, /sorry about the charge/);
  assert.doesNotMatch(d.replies[0].text, /being straight with us/);
});

test('salon: a business reviewer is not greeted by its first word', () => {
  for (const name of ['Bright Smile Dental', 'Maple Street Bakery', 'Smith & Sons', 'Studio 54']) {
    assert.equal(R.firstName(name), '', name);
  }
  assert.equal(R.firstName('Jessica M.'), 'Jessica');
});

test('salon: a 3-star "fine, but parking is a nightmare" answers the parking, not praise', () => {
  const d = R.draft({ ...salon, rating: 3, review: 'Haircut was fine but parking is a nightmare.' });
  const warm = d.replies[0].text;
  assert.doesNotMatch(warm, /glad you (enjoyed|liked)/i);
  assert.match(warm, /work on/);
});

test('every built-in reply sentence passes the reply checker', () => {
  for (const t of R.TOPICS) {
    for (const line of [...t.praise, ...t.problem]) assert.deepEqual(R.check(line, {}), [], line);
  }
});

test('salon: no reply says the same thing twice', () => {
  const review = 'Booked a balayage for my wedding. Waited 40 minutes past my appointment, the colour came out brassy and I was overcharged $60 more than the quote. Stylist was nice but rushed. Not coming back.';
  for (const rating of [1, 2, 3, 4, 5, null]) {
    const d = R.draft({ ...salon, rating, review, reviewer: 'Dana Lee', signoff: 'Ana, owner' });
    for (const r of d.replies) {
      const sentences = r.text.split(/(?<=[.!?])\s+/).map((x) => x.toLowerCase().replace(/[^a-z ]/g, '').trim()).filter(Boolean);
      assert.equal(new Set(sentences).size, sentences.length, r.text);
      assert.ok((r.text.match(/thank you for telling us/gi) || []).length <= 1, r.text);
    }
  }
});
