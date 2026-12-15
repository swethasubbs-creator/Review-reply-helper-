# Review Reply Helper

Reply to every customer review in under a minute, and ask for more reviews the fair way.

1. **Reply to a review.** Paste a review and get three replies to choose from: warm, short and formal. Each one mentions what the customer actually talked about (the staff, the wait, the price, the food, the cleanliness, booking or delivery), says sorry plainly when something went wrong, and gives your contact so the conversation moves somewhere private. Edit it, copy it, post it.
2. **Use your own AI if you like.** Add your own Claude API key, or run a local model with Ollama, and get one more reply written for that exact review. It's optional: the templates work with no AI and no account.
3. **Get more reviews.** Paste your Google review link (or Place ID) and get a text message, an email, a line for receipts and a printable counter card with a QR code. All of them ask for an honest review.

It's free, needs no sign-up, and works offline.

Part of [Small Business Kit](https://github.com/Swethasubbs-creator/small-business-kit), free open source tools for small businesses anywhere.

## Who it's for

Owners and managers of cafes, restaurants, salons, clinics, trades and shops who want to answer every review and get more honest ones, without paying for review software.

## Quick start

1. Open the helper in any modern browser and fill in your **Business name** and **Sign replies as**. Add **Where unhappy customers can reach you** so replies to bad reviews offer a real next step.
2. **Reply to a review:** paste **The review**, pick the **Stars**, and press **Write replies**. Edit the one you like and copy it into Google, Yelp or wherever the review is.
3. Optional: with your own AI key set up, **Write one with my AI** drafts a reply that names details from the review.
4. **Get more reviews:** paste **Your review link, or your Google Place ID**, press **Open the link to test it**, then copy one of the ways to ask, **Download QR code** or **Print the card** for your counter.

## Why

People read the replies as much as the reviews. A business that answers every review, calmly and specifically, looks cared for. Most small owners know this and still don't do it, because writing a good reply to an angry review at 10 PM is hard, and "Thanks for your feedback!" on every review looks worse than nothing.

## The rules it keeps

Review sites and regulators are clear about what's not allowed, and the tool is built around that:

- **It never writes reviews.** It writes your replies to reviews, in your name, and asks real customers for honest ones.
- **Ask everyone the same way.** Asking only happy customers ("review gating") is against Google's rules. The request messages go to everyone, and if you edit them to ask only happy customers, the page warns you.
- **No rewards for reviews.** No discounts, draws or freebies. Google's policies and the US FTC rule on fake reviews (2024) ban them. The page warns you if an edit offers one.
- **Honest, not five-star.** The messages ask for an honest review, never a good or 5-star one.
- **Calm in public.** Replies never argue, never ask the customer to change their review, never offer refunds in public, and never repeat order numbers or other details of their visit. The page flags edits that do.
- **Yelp is different.** Yelp asks businesses not to request reviews at all, so the page tells you if you paste a Yelp link.

This is not legal advice. Each review site has its own rules, so check the ones you use.

## What's saved

| Saved in this browser | Never saved |
| --- | --- |
| Your business name, sign-off and contact | Reviews you paste |
| Your review link and preferred tone | Replies you draft |
| Whether the credit line shows on the card | |

Your AI key is kept for this browser session only, unless you tick "Remember on this device". There is no server, account, analytics or cookie.

## When you use your own AI

The page sends the review straight from your browser to the AI you chose: `api.anthropic.com` with your own key, or Ollama running on your own computer. Nothing goes anywhere else, and the page's security policy blocks every other address. Before the review is sent, the reviewer's name is replaced with `[NAME]` and put back afterwards. Your contact and sign-off are added on your device too.

The AI is told to be specific, apologise without arguing, offer nothing in public and invent no facts about your business. Read what it writes before you post it, same as any reply.

## Run it

Open `index.html` in a browser. That's it.

Or serve the folder, which also turns on offline support and lets you install it like an app:

```sh
npx serve .
```

## Tests

```sh
npm install   # only needed for the page tests (jsdom)
npm test
```

The reply, request and AI tests run with plain Node 20+. The page tests drive `index.html` in jsdom and are skipped if it isn't installed.

## Layout

```
index.html            the page
assets/kit.css        shared Small Business Kit styles
assets/app.css        this tool's styles
src/replies.js        reading a review, drafting replies, checking edits
src/ask.js            review links, request messages, the fairness check
src/store.js          what is saved, and what never is
src/kit-ai.js         optional own-key AI (shared across the kit)
src/app.js            the page wiring
vendor/qrcode.js      QR code generator (qrcode-generator 1.4.4, MIT)
sw.js                 offline support
tests/                node:test tests
```

## Common questions

**Will it write reviews for me?** No, and it never will. Fake reviews break the rules of every review site and the law in many places. It only writes replies to real reviews and requests that ask every customer the same way.

**Why can't I ask only happy customers?** Asking only happy customers (review gating) is against Google's rules. The helper warns you if a message does that, or if it offers a reward for a review.

**Is my review text stored?** No. Your business details are saved in this browser; the review you paste isn't.

**Do I need AI?** No. The built-in templates write good replies without it. AI is optional and uses your own key or a model on your own computer.

## Roadmap

Ideas, not promises:

- Translations, starting with the reply templates
- More reply templates for common situations, like wait times and bookings
- Review links for more sites, with a test link for each
- A printable table tent size for the QR card

## Good first issues

- More topics a review can talk about (parking, accessibility, noise), with test reviews.
- Reply templates in more languages.
- Review links for more sites (Facebook, Tripadvisor, Trustpilot), each with that site's rules on asking.
- A table tent layout alongside the counter card.

## Credits

QR codes are made by [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT licensed. See `vendor/LICENSE-qrcode-generator.txt`.

## License

MIT. See [LICENSE](LICENSE).
