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

- Sales store customer, sale price, amount received, payment method, date, and optional note. The tracker estimates cost at 65% of the sale price and gross profit at 35%; this is a fixed estimate, not item-specific accounting.
- Purchases store cost, payment method, date, and optional note.
- Expenses are recorded separately by category (staff salary, shop rent, fridge or bike repair, mobile bill, meals, or other), payment method, date, and optional note. The monthly report shows gross sales profit separately from these expenses; it does not calculate net profit.
- Customer payments reduce that customer's outstanding sale balance and cannot exceed the current balance.
- Payment methods: Cash, K-net, Link, Wamd, and Coins. The overview shows today's incoming and outgoing totals for each method.

The 65% cost and 35% profit estimates apply to both new and existing sales.

This is a simple record-keeping tool, not accounting or tax advice.
