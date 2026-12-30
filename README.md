# Daam Browser Extension (`@daam/extension`)

**Source-Available / Public Source for Transparency (BUSL-1.1)** — The Daam browser extension verifies retail discounts across supported e-commerce, quick-commerce, and pharmacy storefronts.

## Privacy & Consent

- Extension activity is gated behind explicit onboarding clickwrap consent (`"Accept & Enable Daam"`) stored locally under `daam_terms_consent`.
- Reads public catalog prices only; never captures authentication headers, login cookies, passwords, payment/UPI inputs, or checkout pages.
- Legal policies: [Terms of Use](https://daam.odtechlab.com/terms) · [Acceptable Use Policy](https://daam.odtechlab.com/legal/acceptable-use) · [Privacy Policy](https://daam.odtechlab.com/privacy)

## License

Licensed under the **Business Source License 1.1 (`BUSL-1.1`)**. See [LICENSE](./LICENSE), [NOTICE](./NOTICE), and [TRADEMARKS.md](./TRADEMARKS.md).

## Local Setup & Build

Requires **Node.js 22+** and **pnpm**.

```bash
cp .env.example .env
pnpm install
pnpm compile
pnpm build
```

To build for Firefox or package a zip:

```bash
pnpm build:firefox
pnpm zip
```
