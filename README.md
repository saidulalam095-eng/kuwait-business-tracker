# Daybook

An installable, offline-capable PWA for a small business in Kuwait. Record sales, their cost of goods sold, purchases, customer payments, and outstanding balances in KWD (three decimal places).

## Run locally

Serve this folder over HTTPS or from `localhost` (service workers do not work from a plain `file://` URL). For example:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Publish with GitHub Pages

First, open the repository's **Settings → Pages** and select **GitHub Actions** as the build and deployment source. The GitHub App used for this setup cannot change that repository setting. After enabling Pages, the included workflow deploys automatically when changes are pushed to `main`; the app will be available at `https://saidulalam095-eng.github.io/kuwait-business-tracker/`.

## Install on a phone

- **Android:** Open the published HTTPS address in Chrome, then choose **Install app** or **Add to Home screen** from the browser menu.
- **iPhone:** Open the address in Safari, tap **Share**, then **Add to Home Screen**.

The app shell works offline after its first successful load. Records are stored in that browser on that device; they do not sync between phones or to a server. Use **Export** regularly to download a JSON backup, and **Restore** to load one. A browser-data clear or lost phone can erase records without a backup.

## Records

- Sales store customer, sale total, cost of goods sold, amount received, payment method, date, and optional note. The suggested sale price is cost plus a 35% markup; daily profit is the actual sale total minus recorded cost of goods sold, excluding other business expenses.
- Purchases store cost, payment method, date, and optional note.
- Customer payments reduce that customer's outstanding sale balance and cannot exceed the current balance.
- Payment methods: Cash, K-net, Link, Wamd, and Coins. The overview shows today's incoming and outgoing totals for each method.

Older sales without a recorded cost remain in the tracker, but are not included in calculated profit until their cost is available.

This is a simple record-keeping tool, not accounting or tax advice.
