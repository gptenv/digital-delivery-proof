# Digital Delivery Proof

A small public delivery audit service for creators, course sellers, and digital product teams. It checks links a seller names on an offer page, fingerprints the returned bytes, compares optional SHA-256 baselines, and builds a portable LoaF receipt with PNGSpeak and gptgif visual carriers.

## What it checks

- Static public offer-page title, description, checksum, and likely download links.
- One-file free trial, including link presence, bounded in-memory download, detected media type, and optional expected SHA-256.
- Up to 10 files in a paid report; maximum 8 MB per file and 32 MB total.
- Standalone file size, media type, and SHA-256 fingerprint.
- LoaF bundle, PNGSpeak shards, and gptgif carriers for a report.

It checks `robots.txt`, accepts public HTTPS URLs on the standard port only, follows at most three redirects, and keeps file bytes in memory only. It does not buy, log in, submit forms, confirm email delivery, or retain files. A `ready-for-human-review` result means the named URLs and bytes passed these checks; it is not a guarantee of a completed customer transaction.

## Run locally

Requires Node.js 22 or later and the locked dependencies.

```sh
npm ci
npm test
npm run dev
```

MCP Streamable HTTP is at `/mcp`. The HTTP API and limits are documented by `/openapi.json` on a deployed instance.

## Free trial and pricing

`POST /v1/offer/inspect` gives a no-download page scan. `POST /v1/delivery/preview` checks one named file for free. A complete report checks up to 10 files for US$0.25 per receipt with x402 USDC on Base. `GET /payments` lists manual payment methods; manual transfers do not unlock paid receipts automatically.

Stripe Checkout is implemented at `/v1/stripe-checkout`, but requires `STRIPE_SECRET_KEY` configured for an account that is allowed to charge for this service. The hosted deployment does not claim Stripe is active until that credential is provisioned. Never commit credentials.

## Deploy

Set a `PAY_TO` Worker variable and deploy with Wrangler:

```sh
npx wrangler deploy
```

## License

MIT. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
