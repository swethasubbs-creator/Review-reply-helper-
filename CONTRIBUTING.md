# Contributing

Thanks for helping. Owners use this to speak to their customers in public, so the bar is: replies sound like a person, they never break a review site's rules, and nothing a customer wrote is saved.

## Ground rules

- **Never generate reviews.** This tool writes replies to reviews and fair requests for honest ones. Changes that write, suggest or "improve" reviews won't be accepted.
- **No gating, no incentives.** Request messages ask every customer the same way and offer nothing in return. Keep the fairness checks in `src/ask.js` and `src/replies.js`, and add a test for any new rule.
- **Never save reviews or replies.** `src/store.js` has no field for them, and a test checks that.
- **AI stays optional and the owner's own.** No shared keys, no proxy server. Requests go only to the addresses in the page's security policy.
- **No runtime dependencies** beyond the vendored QR generator. Plain HTML, CSS and JavaScript.
- **Accessible by default.** Every input has a label, everything works with a keyboard, and colours keep at least 4.5:1 contrast.
- **Plain words.** Write for a shop owner, not a marketer.

## Getting set up

```sh
git clone https://github.com/Swethasubbs-creator/review-reply-helper.git
cd review-reply-helper
npm install
npm test
npx serve .
```

## Making a change

1. Open an issue first for anything bigger than a small fix.
2. Create a branch, make the change, and add or update tests. For new reply wording, add a test review that uses it.
3. Run `npm test`.
4. If you changed any file the page loads, bump `VERSION` in `sw.js`.
5. Open a pull request that says what changed and why.

Please use made-up reviews and names in tests and issues, never real ones.

## Shared design

`assets/kit.css` and `src/kit-ai.js` are shared by every tool in Small Business Kit. Tool-specific styling goes in `assets/app.css`.

## Reporting a security problem

If you find a way for typed text to run as code, or for data to go anywhere other than the AI the owner chose, please open an issue titled "Security" without the details, and the maintainer will get in touch to arrange a private report.
