/*
 * Review Reply Helper — asking customers for reviews, fairly.
 *
 * The rules this follows, from Google's review policies and the US FTC's
 * 2024 rule on fake reviews:
 * - ask every customer the same way, not only the happy ones;
 * - never ask for a good or 5-star review;
 * - never offer anything in return for a review;
 * - never write reviews yourself or have staff or friends write them.
 * Yelp asks businesses not to request reviews at all, so this is for
 * Google and other sites that allow asking.
 *
 * Part of Small Business Kit. MIT License.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ReviewAsk = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const clean = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');

  const GOOGLE_WRITE = 'https://search.google.com/local/writereview?placeid=';

  /**
   * Turn what the owner pasted into a review link.
   * Accepts a full https link, or a Google Place ID.
   * Returns { url } or { error }.
   */
  function link(input) {
    const v = clean(input, 1000).trim();
    if (!v) return { error: '' };
    if (/^[A-Za-z0-9_-]{20,}$/.test(v)) return { url: GOOGLE_WRITE + v, google: true };
    let u;
    try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`); } catch (_) { return { error: "That doesn't look like a link." }; }
    if (u.protocol === 'http:') u.protocol = 'https:';
    if (u.protocol !== 'https:') return { error: 'Use a link that starts with https://' };
    if (!/\./.test(u.hostname)) return { error: "That doesn't look like a link." };
    if (u.username || u.password) return { error: "That doesn't look like a review link." };
    const host = u.hostname.toLowerCase();
    const warn = /(^|\.)yelp\./.test(host) ? 'Yelp asks businesses not to request reviews at all. Consider a Google link instead.' : '';
    return { url: u.toString(), google: /(^|\.)(google\.[a-z.]+|g\.page|goo\.gl)$/.test(host), warn };
  }

  /** Ready-to-use requests. Every one asks for an honest review from everyone. */
  function messages(ctx) {
    ctx = ctx || {};
    const business = clean(ctx.business, 120).trim() || 'us';
    const signoff = clean(ctx.signoff, 80).trim();
    const url = clean(ctx.url, 1000).trim() || '[YOUR REVIEW LINK]';
    const sign = signoff ? `${signoff}${business !== 'us' ? `, ${business}` : ''}` : (business !== 'us' ? business : '');
    return {
      text: `Hi, thanks for choosing ${business}! If you have a minute, would you leave us an honest review? It helps other people find us: ${url}${sign ? ` - ${sign}` : ''}`,
      email: {
        subject: `How did we do?`,
        body: [
          'Hi,',
          '',
          `Thank you for choosing ${business}. If you have a minute, we'd really value an honest review. Good or bad, it helps us get better and helps other people find us.`,
          '',
          url,
          '',
          'Thank you,',
          sign || business,
        ].join('\n'),
      },
      card: {
        heading: 'How did we do?',
        line: `Scan to leave ${business === 'us' ? 'us' : business} an honest review. Thank you!`,
      },
      receipt: `How did we do? Leave an honest review: ${url}`,
    };
  }

  const RULES = [
    {
      id: 'gating',
      re: /\b(if you (?:were|are|felt|had) (?:happy|satisfied|pleased|great)|only if|if you (?:liked|loved|enjoyed)|happy customers?)\b/i,
      say: 'Ask everyone the same way. Asking only happy customers breaks Google\'s rules and can get your reviews taken down.',
    },
    {
      id: 'rating',
      re: /\b(5|five)[- ]?stars?\b|\b(positive|good|great|glowing|nice) review\b/i,
      say: 'Ask for an honest review, not a good or 5-star one.',
    },
    {
      id: 'incentive',
      re: /\b(discount|coupon|voucher|promo code|gift card|% off|percent off|prize|enter to win|giveaway|draw|raffle|reward|points|cashback|cash back)\b|(?<!feel )\bfree\b/i,
      say: 'Don\'t offer anything for a review. Google\'s rules and the US FTC rule on reviews ban it, and it can cost you every review you have.',
    },
  ];

  function lint(text) {
    const t = clean(text, 8000);
    return RULES.filter((r) => r.re.test(t)).map((r) => ({ id: r.id, say: r.say }));
  }

  return { GOOGLE_WRITE, link, messages, lint };
}));
