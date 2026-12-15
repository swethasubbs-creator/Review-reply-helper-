/*
 * Review Reply Helper — writing replies to customer reviews.
 *
 * Works with no AI: it reads the review for what the customer talked about
 * (the team, waiting, price, quality, cleanliness, booking, delivery, the
 * feel of the place) and builds short, specific replies from that.
 * check() looks over any reply, written here or by an AI, for things that
 * cause trouble: offering something for a review, asking for it to be
 * changed, arguing, or sharing details.
 *
 * Part of Small Business Kit. MIT License.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ReviewReplies = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const POSITIVE = /\b(great|good|love|loved|lovely|amazing|awesome|excellent|fantastic|friendly|helpful|kind|quick|fast|delicious|tasty|fresh|clean|recommend|best|perfect|wonderful|nice|happy|pleasant|easy|polite|professional|cozy|worth|fair|beautiful|attentive|thank|thanks)\b/gi;
  const NEGATIVE = /\b(bad|terrible|awful|horrible|worst|rude|slow|cold|dirty|disappointed|disappointing|never|overpriced|expensive|pricey|late|wrong|broken|broke|unhelpful|unprofessional|ignored|waited|waiting|noisy|loud|smell|smelled|mess|messy|poor|stale|burnt|missing|refused|cancelled|canceled|lost|damaged|soggy|bland|worse|avoid|meh|mediocre|nightmare|rushed|overcharged|overcharge|impossible|annoying|unfriendly|cramped|crowded|dismissive|ruined|botched|uneven|patchy|brassy|frizzy|uncomfortable|unacceptable|ridiculous)\b/gi;
  const NEGATION = /\b(not|wasn't|isn't|weren't|didn't|don't|no|never|hardly)\s+(\w+\s+)?$/i;

  /**
   * What a review can be about. praise/problem are sentences for a reply.
   * They promise nothing specific, so an owner can post them as they are.
   */
  const TOPICS = [
    {
      id: 'staff', label: 'The team',
      words: /\b(staff|team|server|servers|waiter|waitress|cashier|employee|employees|barista|stylist|technician|tech|receptionist|owner|manager|service|served|serving|friendly|rude|helpful|attentive|polite|welcom\w*)\b/i,
      praise: ["I'll pass your kind words on to the team.", 'The team will be really glad to hear this.', 'Thank you for noticing the team. They care a lot.'],
      problem: ["That isn't how we want anyone to be treated, and I'll talk it through with the team.", "I'm sorry you didn't get the welcome you deserved. I'll follow up with the team."],
    },
    {
      id: 'wait', label: 'Waiting and speed',
      words: /\b(wait|waited|waiting|slow|quick|quickly|fast|on time|late|delay|delayed|forever|hour|hours|minutes|line|queue|took ages|prompt)\b/i,
      praise: ['Glad we kept things quick for you.', 'Happy it was quick and easy.'],
      problem: ["Waiting that long isn't okay, and we're looking at how to fix it.", "I'm sorry about the wait. That's not the experience we want you to have."],
    },
    {
      id: 'price', label: 'Price and value',
      words: /\b(price|prices|priced|pricey|expensive|overpriced|cheap|value|worth|cost|costs|affordable|reasonable|charge|charged|charges|overcharged|bill|billed)\b/i,
      praise: ['Glad you felt it was good value.', "Happy it felt worth it. We try hard to keep prices fair."],
      problem: ["I'm sorry about the charge. I'd like to go over the bill with you and understand what went wrong.", "I hear you on the price. We try to keep it fair, and I'd like to understand what felt off."],
    },
    {
      id: 'quality', label: 'What they got',
      words: /\b(food|meal|dish|dishes|coffee|tea|drink|drinks|taste|tasted|tasty|delicious|fresh|cold|stale|burnt|bland|portion|portions|quality|product|products|item|items|haircut|cut|colour|color|work|job|repair|fix|fixed|result|results)\b/i,
      praise: ['So glad you enjoyed it.', 'Really glad you liked it.', 'Happy it turned out the way you hoped.'],
      problem: ["What you got wasn't up to our standard.", "That isn't the quality we aim for. Thank you for telling us."],
    },
    {
      id: 'clean', label: 'Cleanliness',
      words: /\b(clean|dirty|messy|mess|tidy|smell|smelled|smelly|washroom|bathroom|restroom|toilet|sticky|dust|dusty|hygien\w*)\b/i,
      praise: ['Thanks for noticing. We work hard to keep it that way.'],
      problem: ["Thank you for telling us. We're looking at our cleaning right away."],
    },
    {
      id: 'booking', label: 'Booking',
      words: /\b(appointment|appointments|booking|booked|book|reservation|reserved|schedule|scheduled|rescheduled|cancel|cancelled|canceled|availability)\b/i,
      praise: ['Glad booking was easy.'],
      problem: ["I'm sorry the booking didn't go smoothly. We're looking at how it happened."],
    },
    {
      id: 'delivery', label: 'Delivery',
      words: /\b(deliver|delivery|delivered|shipping|shipped|arrived|arrival|package|parcel|courier|tracking|pickup|pick up|curbside)\b/i,
      praise: ['Glad it reached you safely.'],
      problem: ["I'm sorry about the delivery. That's not what we want for anyone."],
    },
    {
      id: 'place', label: 'The feel of the place',
      words: /\b(atmosphere|vibe|vibes|cozy|cosy|music|loud|noisy|quiet|decor|ambiance|ambience|space|seating|patio|parking|comfortable|uncomfortable)\b/i,
      praise: ['Glad you liked the feel of the place.'],
      problem: ["Thanks for the feedback on the space. It's something we can work on."],
    },
  ];

  const OPENERS = {
    positive: ['Thank you so much for this review!', 'Thank you for taking the time to write this.', 'This made our day. Thank you.'],
    mixed: ['Thank you for the honest review.', 'Thanks for taking the time to tell us how it went.', 'Thank you for the balanced feedback.'],
    negative: ["I'm sorry your visit wasn't what it should have been.", 'Thank you for telling us, and I\'m sorry we let you down.', "I'm really sorry to read this."],
  };

  const CLOSERS = {
    positive: ['Hope to see you again soon.', "We'd love to see you back.", 'See you next time!'],
    mixed: ["We hope you'll give us another try.", 'We hope to do better next time.', 'Thanks again for the feedback.'],
    negative: ["I'd like to make this right.", "We'd like the chance to put this right.", "I'd like to hear more and fix this."],
  };

  const TONES = { warm: 'Warm', short: 'Short', formal: 'More formal' };

  // ------------------------------------------------------------ reading a review

  const clean = (v, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');

  // Words that show a reviewer is a business, not a person, so "Hi Bright,"
  // doesn't go out to Bright Smile Dental.
  const BUSINESS_WORDS = /\b(cafe|café|coffee|bakery|restaurant|bar|grill|kitchen|pizza|salon|spa|studio|barber|gym|fitness|clinic|dental|dentist|medical|health|pharmacy|plumbing|electric|construction|contracting|roofing|landscaping|cleaning|services?|solutions|consulting|group|company|co|corp|corporation|inc|ltd|llc|llp|limited|shop|store|market|boutique|agency|media|design|realty|properties|motors|auto|hotel|inn|school|academy|church|foundation|association|club|team|official)\b/i;

  function firstName(name) {
    const raw = clean(name, 80).trim();
    if (/[\d&@/]/.test(raw) || BUSINESS_WORDS.test(raw) || raw.split(/\s+/).length > 3) return '';
    const n = raw.replace(/[^\p{L}\p{M}' .-]/gu, '').trim();
    if (!n) return '';
    const first = n.split(/\s+/)[0];
    return /^[\p{L}][\p{L}\p{M}'-]*$/u.test(first) && first.length > 1 ? first : '';
  }

  function score(text) {
    let s = 0;
    const count = (re, sign) => {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        const negated = NEGATION.test(text.slice(Math.max(0, m.index - 20), m.index));
        s += negated ? -sign : sign;
      }
    };
    count(POSITIVE, 1);
    count(NEGATIVE, -1);
    return s;
  }

  function band(rating, text) {
    const r = Number(rating);
    if (r >= 4 && r <= 5) return 'positive';
    if (r === 3) return 'mixed';
    if (r >= 1 && r <= 2) return 'negative';
    const s = score(text);
    if (s >= 2) return 'positive';
    if (s <= -1) return 'negative';
    return 'mixed';
  }

  const sentences = (text) => clean(text).split(/(?<=[.!?])\s+|\n+|,?\s+\bbut\b\s+|,?\s+and\s+(?=(?:the|my|our|their|it|they|we|service|staff)\b)|;\s*|,\s*(?:though|however|although)\s+/i).map((x) => x.trim()).filter(Boolean);

  /**
   * What the review talks about, in the order it comes up, with whether
   * that part reads as praise or a problem.
   */
  function analyze(review, rating) {
    const text = clean(review);
    const b = band(rating, text);
    const found = [];
    sentences(text).forEach((sen) => {
      TOPICS.forEach((t) => {
        if (found.some((f) => f.id === t.id) || !t.words.test(sen)) return;
        const s = score(sen);
        let tone = s > 0 ? 'praise' : s < 0 ? 'problem' : null;
        // "The haircut was fine" in a 3-star review is neither praise nor a problem.
        if (!tone) tone = b === 'negative' ? 'problem' : b === 'mixed' ? 'neutral' : 'praise';
        found.push({ id: t.id, label: t.label, tone });
      });
    });
    return { band: b, topics: found };
  }

  // ------------------------------------------------------------ writing replies

  // In an unhappy review, answer what they got, the wait and the bill before
  // the booking; in a mixed one, answer the problem before the praise.
  const PROBLEM_ORDER = ['quality', 'wait', 'price', 'staff', 'clean', 'delivery', 'place', 'booking'];
  function forReply(topics, b) {
    const usable = topics.filter((t) => t.tone !== 'neutral');
    if (b === 'positive') return usable;
    const rank = (t) => (t.tone === 'problem' ? 0 : 100) + PROBLEM_ORDER.indexOf(t.id);
    return usable.slice().sort((x, y) => rank(x) - rank(y));
  }

  const pick = (list, i) => list[((i % list.length) + list.length) % list.length];

  function contactLine(contact, b) {
    const c = clean(contact, 160).trim();
    if (b === 'negative') return c ? `Could you get in touch at ${c} so we can talk it through?` : 'Please get in touch with us directly so we can talk it through.';
    if (b === 'mixed' && c) return `If you'd like to tell us more, you can reach us at ${c}.`;
    return '';
  }

  /**
   * Three replies, each a different length and tone.
   * ctx: { review, rating, reviewer, business, signoff, contact }
   */
  function draft(ctx) {
    ctx = ctx || {};
    const { band: b, topics } = analyze(ctx.review, ctx.rating);
    const first = firstName(ctx.reviewer);
    const business = clean(ctx.business, 120).trim();
    const signoff = clean(ctx.signoff, 80).trim();
    const sign = [signoff, business].filter(Boolean).join(', ');
    const picked = forReply(topics, b).slice(0, 2);
    const topicLine = (i) => picked.map((f, j) => {
      const t = TOPICS.find((x) => x.id === f.id);
      return pick(t[f.tone], i + j);
    });

    const variants = [
      { tone: 'warm', i: 0 },
      { tone: 'short', i: 1 },
      { tone: 'formal', i: 2 },
    ].map(({ tone, i }) => {
      const parts = [];
      if (tone === 'formal') parts.push(first ? `Dear ${first},` : 'Hello,');
      else if (first) parts.push(`Hi ${first},`);
      const body = [];
      body.push(pick(OPENERS[b], i));
      const lines = topicLine(i);
      body.push(...(tone === 'short' ? lines.slice(0, 1) : lines));
      const contact = contactLine(ctx.contact, b);
      if (b === 'negative') {
        body.push(pick(CLOSERS.negative, i));
        body.push(contact);
      } else {
        if (contact && tone !== 'short') body.push(contact);
        body.push(pick(CLOSERS[b], i));
      }
      parts.push(dropRepeats(body.filter(Boolean).join(' ')));
      if (sign) parts.push(tone === 'short' ? `- ${sign}` : `${sign}`);
      return { tone, label: TONES[tone], text: parts.join('\n\n') };
    });
    return { band: b, topics, replies: variants };
  }

  /** Drops a sentence that says again what an earlier one already said. */
  function dropRepeats(text) {
    const seen = [];
    const norm = (x) => x.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    return text.split(/(?<=[.!?])\s+/).filter((sentence) => {
      const n = norm(sentence);
      if (!n) return false;
      if (seen.some((prev) => prev.includes(n))) return false;
      seen.push(n);
      return true;
    }).join(' ');
  }

  // ------------------------------------------------------------ checking a reply

  const RULES = [
    {
      id: 'incentive',
      re: /\b(discount|coupon|voucher|promo code|gift card|% off|percent off|on the house|in exchange|free (?:meal|drink|coffee|item|dessert|visit|session|service|gift)|comp(?:ed|ing)? (?:your|the))\b/i,
      say: "Offering money off or something free in a public reply can look like paying for a better review. Sort out refunds and make-goods privately.",
    },
    {
      id: 'change-review',
      re: /\b(change|update|edit|remove|delete|take down|reconsider|revise|raise)\b[^.!?\n]{0,40}\b(review|rating|stars?)\b/i,
      say: "Don't ask the reviewer to change or remove their review. Fix the problem, and let them decide.",
    },
    {
      id: 'argue',
      re: /\b(you should have|your fault|you're wrong|you are wrong|actually,? you|liar|lying|lie\b|fake review|never (?:even )?(?:came|visited|been here)|we have no record)/i,
      say: "Stay calm in public, even if the review seems unfair. If you think it's fake, report it through the review site instead of saying so in the reply.",
    },
    {
      id: 'details',
      re: /\b\d[\d -]{5,}\d\b|\border\s*#?\s*\d+|\b(table|invoice|receipt)\s*#?\s*\d+/i,
      say: 'Leave out order numbers and other details of their visit. Everyone can read this reply.',
    },
    {
      id: 'placeholder',
      re: /\[[A-Z][A-Z ]*\]/,
      say: 'Fill in or remove the part in square brackets.',
    },
  ];

  function check(reply, ctx) {
    const text = clean(reply, 8000);
    const contact = clean(ctx && ctx.contact, 160).trim();
    const without = contact ? text.split(contact).join(' ') : text;
    const out = RULES.filter((r) => r.re.test(r.id === 'details' ? without : text)).map((r) => ({ id: r.id, say: r.say }));
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    if (words > 120) out.push({ id: 'long', say: `It's ${words} words. People skim long replies, so try for under 100.` });
    return out;
  }

  // ------------------------------------------------------------ with the owner's own AI

  function aiPrompt(ctx, notes) {
    ctx = ctx || {};
    const { band: b, topics } = analyze(ctx.review, ctx.rating);
    let review = clean(ctx.review, 3000);
    const name = clean(ctx.reviewer, 80).trim();
    if (name) {
      review = review.split(name).join('[NAME]');
      const f = firstName(name);
      if (f) review = review.split(f).join('[NAME]');
    }
    const system = [
      'You help a small business owner reply to an online review from a customer, in the owner\'s own voice.',
      'Write one reply of under 90 words. Mention something specific from the review. Sound like a real person, not a company.',
      'For a complaint: say sorry without arguing or making excuses, and invite them to get in touch privately using [CONTACT].',
      'Never offer discounts, refunds, gifts or anything else in the reply, and never ask them to change or remove their review.',
      'Never invent facts about the business, its policies or what will happen next. Never mention details about the customer that are not in the review.',
      'Use [NAME] for the customer\'s first name if you greet them, and end with [SIGNOFF] on its own line.',
      'Reply with the text of the reply only.',
    ].join(' ');
    const tone = TONES[ctx.tone] || TONES.warm;
    const stars = Number(ctx.rating) >= 1 && Number(ctx.rating) <= 5 ? `${Number(ctx.rating)} out of 5 stars` : 'no star rating given';
    const about = topics.length ? topics.map((t) => `${t.label.toLowerCase()} (${t.tone})`).join(', ') : 'nothing specific';
    const prompt = [
      `Tone: ${tone}. Rating: ${stars}. This reads as ${b}. It talks about: ${about}.`,
      notes ? `The owner adds: ${clean(notes, 500)}` : '',
      '',
      'Review:',
      review,
    ].filter((x, i) => x || i === 2).join('\n');
    return { system, prompt };
  }

  function fromAI(answer, ctx) {
    ctx = ctx || {};
    let t = clean(String(answer || ''), 4000).replace(/\r/g, '').trim();
    t = t.replace(/^["“”']+|["“”']+$/g, '').trim();
    const sign = [clean(ctx.signoff, 80).trim(), clean(ctx.business, 120).trim()].filter(Boolean).join(', ');
    const first = firstName(ctx.reviewer);
    t = t.split('[NAME]').join(first || 'there');
    t = t.split('[SIGNOFF]').join(sign);
    const contact = clean(ctx.contact, 160).trim();
    t = t.split('[CONTACT]').join(contact || 'us directly');
    return t.replace(/\n{3,}/g, '\n\n').trim();
  }

  return { TOPICS, TONES, firstName, score, band, analyze, draft, check, aiPrompt, fromAI };
}));
