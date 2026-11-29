# PRESSING — a multi-artist music marketplace

Independent artists register, open their own branded storefront, upload music,
set prices and sell directly to fans. Fans discover music across the whole
marketplace, preview it, buy without an account (or download free releases),
and keep a library that works on any device. The platform takes a configurable
commission (10% by default); artists see their earnings, pending balance and
withdrawals. Administrators run the marketplace: moderation, verification,
featured content, transactions, payouts, categories and commission.

```
Next.js 15 (App Router, React 19, TypeScript) · SQLite via node:sqlite (Postgres-ready schema)
Private file storage · ffmpeg transcoding · Stripe / Paystack / Flutterwave payment adapters
```

## Quick start

Requires **Node ≥ 22.13** (uses the built-in `node:sqlite`) and **ffmpeg** (for the
sample audio and for transcoding uploads).

```bash
npm install
npm run setup        # synthesise sample audio + booklets/films (~2 min), then seed the DB
npm run dev          # http://localhost:3000
```

Demo accounts (password `pressing-demo`):

| Login | Role | What you'll see |
|---|---|---|
| `admin@pressing.demo` | Administrator | `/admin`: review queue (1 release + 1 report), 2 verification requests, 1 payout request |
| `thegenesis@pressing.demo` | Artist (verified) | Dashboard, earnings & withdrawals, upload flow, storefront editor |
| `northavenue@pressing.demo` | Artist (unverified) | A release waiting in moderation; free mixtape |
| `fan@pressing.demo` | Customer | Library with three purchases (one Exclusive Edition), wishlist, follows |

Or create your own artist at `/signup?role=artist`. It walks you through the 6-step onboarding.

Every artist in `scripts/catalog.mjs` has a login: `<slug>@pressing.demo`.

With no payment keys configured, checkout uses a **clearly-labelled sandbox
gateway** so the full purchase → download loop can be tried locally. Emails go
to `storage/outbox` and are viewable at `/dev/outbox`.

## Roles

| Role | Can | Area |
|---|---|---|
| **Customer** (`fan` in the DB) | Buy or download releases, see orders, receipts and downloads, follow artists, keep a wishlist. An account is optional. | `/library` |
| **Artist** | Manage only their own storefront, releases, prices and earnings, and request payouts | `/dashboard` |
| **Administrator** | Manage the whole marketplace. Every action is written to `audit_log`. | `/admin` |

Pages call `artistPage()` or `adminPage()`. APIs check `currentArtist()` or
`requireAdmin()`, and every artist query is scoped by `artist_id`, so artists
cannot touch each other's data (covered by the end-to-end run below).

## Marketplace flows

* **Artist registration → onboarding** (`/signup?role=artist` → `/onboarding`): name and unique store URL (checked live), country, genres, profile photo, cover image and accent colour, bio and statement, website and socials, payout method (mobile money or bank; only the last 4 digits are stored), and an optional verification request.
* **Moderation:** releases from **unverified** artists go to `moderation = 'pending'` when published and appear only once an admin approves them. Verified artists publish instantly. Admins can request changes (with a note the artist sees), remove a release, or restore it. Fans can report releases.
* **Visibility rule:** a release is public only when `status='published' AND moderation='approved' AND artist.status='active'`. This is enforced in listings, release pages, previews, checkout, sitemap and search.
* **Free releases:** an edition priced at 0 checks out with email only (no payment provider) and is delivered the same way as paid releases. Name-your-price tips go through the normal payment path.
* **Commission:** `settings.commissionBps` (admin-editable at `/admin/settings`). Each `order_item` stores the `commission_bps` and `artist_cents` it was sold at, so changing the rate never rewrites past earnings. The split is shown to fans on the release page and at checkout, to artists in the upload flow and ledger, and on receipts.
* **Earnings:** lifetime = artist share of paid sales; **pending** = sales younger than the holding period (default 7 days); **available** = lifetime − pending − requested − paid-out payouts. Refunds remove a sale automatically, because only `paid` orders count.

## Kwacha pricing for Zambian fans

Catalogue prices are stored in USD. Zambian fans see and pay in Zambian Kwacha (ZMW):

* **Who sees ZMW:** visitors whose CDN geo header says Zambia (`x-vercel-ip-country`, `cf-ipcountry` or `x-country-code`), or whose browser locale is Zambian (`en-ZM` and similar). Anyone can switch between `$ USD` and `K ZMW` in the nav, the footer or the checkout summary; the choice is saved in a `pr_cur` cookie. Choosing **Zambia** as the country at checkout also switches to Kwacha and selects mobile money.
* **Conversion:** uses `zmwPerUsd` (default 25, set by an admin at `/admin/settings`; `ZMW_PER_USD` in `.env` gives the initial value). Prices round to whole Kwacha, so a $9 release shows as K225. "Name your price" amounts are typed in Kwacha.
* **What's charged:** the server recalculates the Kwacha total from USD prices and the rate (the client never supplies the amount), then charges ZMW when the provider supports it: **Flutterwave** (required for Zambian mobile money), **Stripe** and the sandbox. **Paystack** can't charge ZMW, so the buyer is charged the USD price and checkout says so before they pay. The payment record stores the charged currency and amount, and fulfilment checks both.
* **Artist earnings stay in USD.** Each sale records the USD price and the artist's share, so earnings, commission and payouts don't change with the exchange rate. Receipts and order history show what the fan actually paid (e.g. "K400 ≈ $16.00").
* **The rate is not live:** update it as the market moves, or connect a rates API to `setSetting("zmwPerUsd", …)`.

## What's built

| Area | Route | Notes |
|---|---|---|
| Homepage | `/` | Cinematic hero with spinning record, live purchase ticker, featured releases, genres, best sellers, "why buy direct", artist spotlight, exclusives, closing CTA |
| Discovery | `/discover` | Live search (artists, titles, tracks), genre, format, exclusives, sort by newest / best selling / price |
| Artists | `/artists`, `/artist/[slug]` | Storefront themed with the artist's accent colour: banner, portrait, featured release, discography, bio, statement, follow-by-email |
| Release | `/release/[slug]` | Large artwork, previews for every track, edition picker (Standard / Deluxe / Exclusive with limited stock), name-your-price, per-track purchase, wishlist, sticky mobile buy bar, JSON-LD |
| Player | everywhere | Persistent, queue, seek, volume, Media Session (lock-screen controls), space bar, full-screen mobile player; 30 s previews, or full tracks for owners |
| Checkout | `/checkout` | One page, guest-only: email, country, card / mobile money / bank. Server re-prices the bag |
| Success | `/checkout/success` | Confirms server-verified payment, ZIP downloads per format |
| Library | `/library`, `/library/[slug]` | Collection, orders and receipts, download history, following, wishlist; per-file and ZIP downloads, full-length streaming |
| Auth | `/login`, `/signup` | scrypt passwords, httpOnly sessions; fan or artist |
| Onboarding | `/onboarding` | 6-step artist setup with a live storefront preview |
| Earnings | `/dashboard/earnings` | Available and pending balance, withdraw, payout history, per-sale ledger with commission |
| Admin | `/admin/*` | Overview (GMV, commission, owed to artists, queues, **platform status**), moderation, artists, releases, featured content, customers, transactions and refunds, payouts, categories, commission and settings, audit log |
| Dashboard | `/dashboard/*` | Overview KPIs and recent purchases, release management (publish / unpublish, prices, limits), 5-step upload wizard, storefront editor, analytics (earnings over time, conversion funnel, sales by release / edition, supporter countries, downloads, repeat buyers) |
| For artists | `/sell` | Pitch page for artists |
| SEO | `sitemap.xml`, `robots.txt` | Per-page metadata, canonical URLs, MusicAlbum / MusicGroup JSON-LD |

## Architecture

```
src/
  app/                  pages + route handlers (api/*)
  components/           AppProvider (player + bag + toasts), Player, BuyPanel, CheckoutForm,
                        UploadWizard, StoreEditor, charts, …
  lib/
    schema.sql          data model (artists, releases, tracks, files, editions, customers,
                        orders, order_items, payments, entitlements, downloads, follows,
                        wishlist, events)
    db.ts               node:sqlite wrapper (swap for a Postgres client; SQL is portable)
    auth.ts             users, scrypt hashing, sessions
    payments.ts         provider adapters + method routing
    orders.ts           server-side pricing, pending orders, idempotent fulfilment
    library.ts          guest library access (order keys, signed magic links)
    downloads.ts        edition → file entitlements, signed short-lived download URLs
    storage.ts          private file storage with HTTP Range (swap for S3/R2/GCS)
    zip.ts              dependency-free streaming ZIP
    transcode.ts        ffmpeg: MP3/WAV/FLAC + 30 s previews for uploads
    analytics.ts        artist dashboard queries
    art.ts              generative cover / portrait / banner SVGs for the sample data
scripts/
  catalog.mjs           sample artists, releases, editions, tracklists
  generate-media.mjs    synthesises original audio with ffmpeg, booklets (PDF), films (MP4)
  seed.mjs              builds the DB + six months of sample sales history
```

### How a purchase works

1. `POST /api/checkout` re-prices the bag from the database (client prices are never
   trusted), checks limited-edition stock, creates a **pending** order and asks the
   chosen provider for a hosted payment page. A random library key for the order
   is set as an httpOnly cookie; only its hash is stored.
2. The buyer pays on Stripe / Paystack / Flutterwave.
3. The provider calls `POST /api/payments/webhook/{provider}`. The signature is
   verified (Stripe HMAC-SHA256 with timestamp tolerance, Paystack HMAC-SHA512,
   Flutterwave secret hash), and Paystack/Flutterwave transactions are re-verified via
   their API. `fulfil()` checks the amount and currency against what was charged,
   then marks the order paid, creates **entitlements**, increments edition sales
   and sends the receipt email, all idempotently.
4. The buyer returns to `/api/checkout/return`, which verifies the payment again
   if the webhook hasn't landed yet, then unlocks the library for that browser.
   A redirect alone never grants access.

### How downloads are protected

* Masters live in `DATA_DIR/files`, never under `/public`. Only 30 s preview clips are publicly reachable.
* Download links are HMAC-signed, expire after `DOWNLOAD_LINK_TTL_MINUTES`, and are bound to an entitlement.
* The download route also requires the visitor's library identity to own that entitlement, the order to be `paid` (refunds revoke access), and the per-file limit (`DOWNLOAD_LIMIT_PER_FILE`) not to be reached.
* Full-length streaming (`/api/stream/:track`) checks ownership per track, including whether bonus tracks are in the purchased edition.

### Library access without accounts

Guests reach their library from the browser they paid in (order-key cookie), or
from a signed magic link in the receipt email (365 days) or requested at
`/library` (72 hours). The magic-link request answers the same way whether or not
an email has purchases. If a fan later creates an account, purchases are linked
only after they prove ownership with a cookie or emailed link, never by matching
email alone.

## Deploy on Railway

The repo includes a `Dockerfile` (Node 22 + ffmpeg) and `railway.json`, so Railway builds it automatically from GitHub.

1. **Add a volume** to the service, mounted at **`/data`**. It holds the database, uploads and audio; without it, everything is wiped on each deploy.
2. **Set variables:**
   * `APP_SECRET`: 32+ random characters (required; the app won't start without it).
   * `APP_URL`: your public URL, e.g. `https://pressing-production.up.railway.app`.
   * `DEMO_MODE=true`: for a public demo, turns on the clearly-labelled sandbox checkout and the `/dev/outbox` email viewer. **Remove it** once you add real payment keys.
   * Optional: `SEED_DEMO=false` to start with an empty marketplace instead of the sample catalogue.
3. **Networking → Generate Domain**, target port **3000**.
4. **First boot takes a few minutes:** on an empty volume `scripts/start.sh` synthesises the sample catalogue and seeds the database. Later deploys start in seconds and keep all data.

## Going to production

1. **Secrets:** set `APP_SECRET` (32+ random bytes) and `APP_URL`. The app refuses to start in production without `APP_SECRET`.
2. **Payments:** fill in at least one provider in `.env` (see `.env.example`) and point its webhook at `/api/payments/webhook/<provider>`:
   * `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`: cards, Apple Pay and Google Pay worldwide
   * `PAYSTACK_SECRET_KEY` (+ `PAYSTACK_CURRENCY`, `PAYSTACK_USD_RATE`): cards, bank, USSD and mobile money in NG, GH, KE, ZA and CI
   * `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_HASH`: M-Pesa, MTN, Airtel, Zamtel and cards across Africa

   The sandbox gateway is **hard-disabled when `NODE_ENV=production`**, whatever `PAYMENTS_SANDBOX` says. With no provider configured, checkout returns an error and never marks anything paid.
3. **Email:** set `RESEND_API_KEY` and `EMAIL_FROM`, or replace `lib/email.ts` with SES or Postmark.
4. **Scale-out swaps** (each sits behind a small module boundary):
   * `lib/db.ts`: move to Postgres. `schema.sql` is plain SQL with no SQLite-only features apart from `datetime('now')`.
   * `lib/storage.ts`: move to S3, R2 or GCS, and serve downloads through pre-signed URLs or a CDN instead of streaming them through the app.
   * `lib/transcode.ts`: move from inside the upload request to a background job queue.
   * Artwork is served from `/api/art`. Put a CDN in front of it.

## Operational vs simulated

| | Status |
|---|---|
| Accounts, roles, sessions, onboarding | **Operational** |
| Uploads, private storage, transcoding, previews | **Operational** (needs ffmpeg) |
| Catalogue, moderation, reports, featured content, categories, search | **Operational** |
| Downloads (signed links, ownership, limits, refund revocation) | **Operational** |
| Commission ledger, pending and available balances, payout *requests* | **Operational** |
| Payments | **Simulated** (sandbox) until Stripe, Paystack or Flutterwave keys are set, then live |
| Payout *transfers* | **Simulated.** Admins mark requests paid. Connect Flutterwave Transfers or Stripe Connect to move money. |
| Refunds to the buyer | **Simulated.** Refunding revokes access and earnings; return the money in the provider dashboard. |
| Email | **Simulated** (dev outbox) until `RESEND_API_KEY` is set |
| Sample data | 14 fictional artists and 23 releases with synthesised audio; sales history is generated (`provider = 'seed'`) |

The same table is shown live (it reads the current configuration) on the admin overview.

## Database upgrades

`src/lib/db.ts` runs idempotent additive migrations on startup, adding new
columns to databases created by earlier versions. New tables are created from
`schema.sql`. The `settings` and `genres` tables fall back to built-in defaults
when empty. Move to Drizzle or Prisma migrations when you switch to Postgres.

## Known limitations

* **Sample audio:** the demo tracks are original 45-second sketches synthesised by ffmpeg. Tracklists show the album's intended running times.
* **Payout transfers are simulated** (see above). Balances, requests and history are real records.
* **Only USD and ZMW** are supported for display. Adding another currency means adding it to `src/lib/currency.ts` and setting a rate for it.
* **Some marketing copy on `/sell` says "90%"** as a fixed figure. Pages that show fans and artists their actual split use the live commission setting.
* **Local-currency pricing for Paystack** uses a fixed rate from `PAYSTACK_USD_RATE`. Use a live rate source before launch.
* **Limited-edition stock is checked at checkout and counted at payment.** Two buyers paying for the last copy at the same moment can oversell it by one. Add a reservation with a short TTL if that matters.
* **Admin actions are single-step.** There's no bulk editing yet.
