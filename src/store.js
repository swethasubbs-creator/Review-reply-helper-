/*
 * Review Reply Helper — saving settings in this browser.
 *
 * Saved: your business name, how you sign replies, a contact for unhappy
 * customers, your review link and your preferred tone.
 * Never saved: the reviews you paste or the replies you write.
 *
 * Part of Small Business Kit. MIT License.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ReviewStore = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KEY = 'sbk.review-reply-helper.v1';
  const TONES = ['warm', 'short', 'formal'];
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

  function defaults() {
    return { business: '', signoff: '', contact: '', link: '', tone: 'warm', showCredit: true };
  }

  function sanitize(d) {
    d = d && typeof d === 'object' ? d : {};
    const base = defaults();
    return {
      business: str(d.business, 120),
      signoff: str(d.signoff, 80),
      contact: str(d.contact, 160),
      link: str(d.link, 1000),
      tone: TONES.includes(d.tone) ? d.tone : base.tone,
      showCredit: typeof d.showCredit === 'boolean' ? d.showCredit : base.showCredit,
    };
  }

  function load(storage) {
    try {
      const raw = storage.getItem(KEY);
      return raw ? sanitize(JSON.parse(raw)) : defaults();
    } catch (_) {
      return defaults();
    }
  }

  function save(storage, data) {
    try {
      storage.setItem(KEY, JSON.stringify(sanitize(data)));
      return true;
    } catch (_) {
      return false;
    }
  }

  return { KEY, TONES, defaults, sanitize, load, save };
}));
