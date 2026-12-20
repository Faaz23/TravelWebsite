# Travelite — travel search, itinerary planning & booking demo

A full-stack travel application based on the original Travelite website, retaining its logo and travel photography. Search real travel providers, optionally retrieve flight and accommodation offers through a server-side Duffel integration, explore destinations, build itineraries and manage separate demo reservations.

**Latest implementation:** [react-development](https://github.com/Faaz23/TravelWebsite/tree/react-development) · **Original website:** [main](https://github.com/Faaz23/TravelWebsite/tree/main)

## Screenshots

| Flight search | Hotel search |
| --- | --- |
| ![Flight search and results](docs/screenshots/flight-search.jpg) | ![Hotel search and results](docs/screenshots/hotel-search.jpg) |

![Reservation dashboard with confirmed demo flight and hotel](docs/screenshots/booking-dashboard.jpg)

## What you can do

### Real travel search (`/travel`)

- Search flights by airport/city code, dates, adults, cabin and trip type; search hotels by city, dates, guests and rooms.
- With no API key, generate search links to Skyscanner, Google Flights, Booking.com and Google Hotels. Check actual availability and prices on the external provider and book there.
- With an approved Duffel configuration, retrieve flight options and accommodation results on the server, filter and compare up to three offers, and preserve the original quoted currencies.
- Clearly distinguish external search (no retrieved inventory), Duffel sandbox (test offers), and explicitly enabled live provider results. Provider failures are reported, not silently replaced with fictional quotes.

External links start a **new provider search**, not a reservation of a particular offer. Confirm the prefilled dates, passengers and final price on the provider. Travelite does not create genuine orders, issue tickets or make payments for live travel.

### Separate booking sandbox (`/booking`)

- Search sample flight routes across 12 airports, with one-way/round-trip dates, traveler count and cabin class.
- Search fictional hotels in 10 cities, specify check-in/out, guests and rooms; calculate nightly totals.
- Filter by stops or hotel class, sort and compare up to three offers.
- Review a server-calculated total, complete a simulated checkout or optional Stripe sandbox checkout, and receive a booking reference.
- View and filter persistent reservation history, cancel simulated bookings and view confirmation details.
- Explore the original destination catalogue using an interactive illustrated world map and landmark photography. Select a destination to open the existing trip planner or filter the catalogue. Homepage motion uses IntersectionObserver, a subtle hero parallax and eased desktop mouse-wheel scrolling; native touch, keyboard and reduced-motion behavior are preserved. Save favourites, plan itineraries and calculate budgets.
- Search worldwide cities via Open-Meteo geocoding (GeoNames data, subject to availability and attribution); generic itineraries use fixed illustrative allowances, not local pricing.

**Demo inventory only:** flights, hotels, schedules and prices are fictional, and no real tickets or hotel reservations are issued. No real payment keys, passenger documents, card data or sensitive information are required. No account is required for the portfolio demo. A private HTTP-only guest-session cookie scopes guest reservations; optional username/password accounts allow signed-in reservations to be retrieved from another browser.

### Accounts, language and API reference

- Register or sign in at `/account` using a fictional username, display name and password. Bookings made while signed in belong to that account and persist across browsers. Guest reservations are kept separate; they are not silently migrated.
- Switch between English and German using the navigation toggle. The preference persists in browser storage. Core interface labels are translated; provider content, some dynamic descriptions and API errors remain in English.
- Explore the interactive API reference at `/docs`, including a working itinerary quote example, and download the [OpenAPI 3.1 specification](public/openapi.json).

## Quick start (Windows / macOS / Linux)

Install Git and Node.js **22.13+** (Node.js 24 LTS recommended). The default demo needs no database installation, API credentials or multiple terminals.

```powershell
cd $HOME
git clone -b react-development https://github.com/Faaz23/TravelWebsite.git Travelite-Dev
cd Travelite-Dev
npm.cmd ci
npm.cmd run start
```

Open [http://localhost:3000](http://localhost:3000). On macOS/Linux, use `npm` instead of `npm.cmd` and `cd ~`. For future updates from the same directory: `git pull --ff-only origin react-development`, then `npm ci`, then `npm run start`.

### Demo walkthrough

1. Open **Real travel search** from the homepage, or navigate to [http://localhost:3000/travel](http://localhost:3000/travel). Search Berlin → Paris using future dates, then choose an external travel provider.
2. Switch to **Hotels** and select a city; open a hotel search on a real provider.
3. For the independent checkout demo, open [http://localhost:3000/booking](http://localhost:3000/booking). Search sample flights or hotels, compare and filter results, then select an offer and confirm a simulated reservation.
4. Open **Bookings**: demo reservations are stored in the database. Reload the page, open the details and cancel a simulated reservation.
5. The original trip planner continues to work independently. Choose Paris, five days and two travelers to see a €1,420 illustrative budget.

## Architecture

| Layer | Implementation |
|---|---|
| Web | Next.js App Router, React, TypeScript, Tailwind CSS |
| Travel search | Next.js route handler, Duffel flights/stays adapters, external provider handoff |
| Booking API | Next.js route handlers, shared validation, server-side offer calculation |
| Account access | Server-side account sessions, scrypt password hashes, HTTP-only cookies, SQLite/PostgreSQL |
| Internationalization | English/German dictionaries, persisted locale |
| API documentation | OpenAPI 3.1, interactive reference |
| Default booking persistence | Node built-in SQLite (file-backed, no installation) |
| Optional full-stack mode | PostgreSQL, Spring Boot REST, Spring JDBC for destination rates |
| Payments | Simulated payments (default), optional Stripe Checkout sandbox with verified session and signed webhook support |
| Delivery | Docker Compose, GitHub Actions |
| Testing | Node test runner, Playwright, Spring Boot MockMvc (H2) and PostgreSQL CI |

```mermaid
flowchart LR
  Browser --> Next[Next.js application]
  Next --> Travel[Travel search API]
  Travel --> Duffel[Optional Duffel provider]
  Browser --> External[External travel providers]
  Next --> Account[Account and session API]
  Account --> DB
  Next --> Search[Demo search and booking API]
  Search --> DB[(SQLite or PostgreSQL)]
  Search --> Stripe[Optional Stripe test Checkout]
  Stripe --> Webhook[Signed webhook]
  Webhook --> DB
  Next --> Quote[Itinerary quote API]
  Quote --> Spring[Optional Spring Boot service]
  Spring --> PG[(PostgreSQL rates)]
```

Booking history is persisted on the server; favourite destinations and itinerary drafts remain in browser storage. Clearing the guest-session cookie creates a new private session. Account sessions expire after seven days and are revoked on sign-out. Account reservations are isolated from guest reservations. The account feature is for fictional portfolio data, not a production identity service.

### API endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | /api/travel-search | Report configured search mode |
| POST | /api/travel-search | Validate and search provider offers or generate external search links |
| POST | /api/search | Validate and search demo flights/hotels |
| GET | /api/bookings | List only the current guest or account's bookings; report sandbox availability |
| POST | /api/bookings | Server-price and create booking (idempotent by session/request ID) |
| PATCH | /api/bookings | Cancel simulated reservations or verify/resume Stripe checkout |
| POST | /api/stripe/webhook | Verify signed Stripe test events |
| POST | /api/quote | Itinerary budget estimate |
| GET | /api/account | Current signed-in account |
| POST | /api/account | Register, log in or log out |
| PATCH | /api/account | Edit signed-in display name |

Server responses do not trust browser prices or booking status. Booking ownership is checked on every reservation action with a hashed opaque session identifier. The SQL layer uses parameter binding and unique constraints. Stripe confirmation requires a bound test session, matching amount/currency and paid status. The checkout return page also verifies the provider session.

### Optional PostgreSQL & Java full-stack setup

Install Docker Desktop, copy `.env.example` to `.env` and add a unique local `TRAVELITE_DB_PASSWORD`. Do not commit the file.

```powershell
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000) once the API is ready. This mode stores reservations and destination rates in PostgreSQL. Database and API ports are not published to the host. Stop without deleting stored data with `docker compose down`.

Without Docker, set `DATABASE_URL` for reservation storage and separately configure the Spring service with `TRAVELITE_DB_URL`, `TRAVELITE_DB_USER`, `TRAVELITE_DB_PASSWORD`; run `mvn -f backend/pom.xml spring-boot:run`. Set `TRAVELITE_API_URL=http://127.0.0.1:8080` for the itinerary route if using Spring.

### Optional Duffel travel API

The default external-search mode requires no account. To test the API connection locally, create a Duffel account and obtain a **test** access token from the provider. Add it to the ignored local file `.env.local` (never commit or share the token):

```dotenv
DUFFEL_ACCESS_TOKEN=your_duffel_test_access_token
DUFFEL_ENABLE_LIVE_SEARCH=false
```

Restart and open `/travel`. A valid test token shows Duffel sandbox results; these are not actual prices or bookable inventory. Flight and hotel search availability depends on the account and supplier support. Actual provider calls require credentials; automated tests exercise the adapters with mocked provider responses, not a live account.

**Live search is intentionally disabled by default.** Do not enable it for a public search-only portfolio without confirming that the provider approves this use case and reviewing account pricing: Duffel may charge excess-search fees and may not be suitable for metasearch without bookings. If approved, activate your provider account, use the authorized live token and explicitly set `DUFFEL_ENABLE_LIVE_SEARCH=true` locally. Even then, results are attributed provider quotes, not real bookings made in Travelite. A small in-process search limit is not a production billing or abuse-control solution.

See [Duffel API documentation](https://duffel.com/docs), [pricing](https://duffel.com/pricing) and [search-to-book ratio guidance](https://duffel.com/docs/guides/look-to-book-ratio). Real order issuance requires a separately authorized booking integration and operational safeguards.

### Optional Stripe sandbox

Default simulated checkout works without any key. To try Stripe-hosted test checkout, set these in **your local** `.env.local` (never commit, never paste actual keys into a public chat):

```dotenv
STRIPE_SECRET_KEY=your_sandbox_secret_key
TRAVELITE_PUBLIC_URL=http://localhost:3000
```

The application rejects live keys. Restart and select **Stripe test checkout**; use only the payment provider's documented test card. Following a successful test payment, the returned booking is verified by the backend. A pending session can be resumed or verified from **Bookings**.

For signed event delivery, configure Stripe CLI or the dashboard for the `checkout.session.completed` event routed to `/api/stripe/webhook`, with the signing secret in `STRIPE_WEBHOOK_SECRET`. The app does not issue real refunds or reservations. Cancellation is implemented only for simulated payments. See [Stripe's test cards](https://docs.stripe.com/testing) and [checkout fulfillment](https://docs.stripe.com/checkout/fulfillment).

### Deployment (optional)

A hosted portfolio demo can run without Duffel or Stripe credentials. Use the existing Dockerfile on a container-capable host, or configure a Node.js host with `npm ci && npm run build` and start command `npm run serve`. The latter runs the production server rather than the development server.

Set `TRAVELITE_PUBLIC_URL` to the final HTTPS origin, `DUFFEL_ENABLE_LIVE_SEARCH=false`, and `DATABASE_URL` to a persistent PostgreSQL database supplied by the host. Alternatively, persist the SQLite file via a writable volume; use a single instance in that mode. Keep all credentials in the hosting provider's secret configuration. Set the database access controls, backups and resource limits before opening the demo to the public. Do not collect real traveler details. The application does not currently have a verified public deployment URL.

### Verification

```bash
npm ci
npm test
npm run build
npm run typecheck
npx playwright install chromium
npm run test:e2e
mvn -f backend/pom.xml verify
```

Tests cover price calculation, invalid dates and guests, request replay and ownership, data persistence, rejecting forged Stripe confirmations, destination filtering, interactive map selection, worldwide city planning (mocked geocoding), responsive layout, simulated flight/hotel checkout and cancellation, provider-mode gating, mocked travel API responses, search validation and external travel search links. The CI workflow additionally tests the booking and account contracts against a PostgreSQL service. Account tests cover password verification, revocation, guest/account isolation and cross-browser reservation access. Browser tests also cover locale persistence and the interactive API example.

## Security / limitations

The legacy client-side flight API request is disabled on this branch. Any previously exposed credential should be revoked/rotated at the provider; removing it from current source does not remove it from Git history or the original branch. The original main branch is preserved. The legacy static HTML is retained for reference.

This is a portfolio application, not a production travel agency. The default mode links to external travel search; the optional Duffel adapter retrieves provider inventory only with an authorized configuration. Live provider responses have not been verified without valid live credentials. The separate demo booking engine deliberately generates clearly labelled sample data. Travelite does not issue real tickets, create real hotel reservations or process live payments. The demo account implementation uses salted scrypt hashes, server-side hashed session tokens and origin checks. It has no password recovery, email verification or account deletion, and its in-process rate limits are not distributed. Before production customer use, add a complete identity lifecycle, retention controls, distributed abuse/rate limiting, provider agreements, billing protections and operational monitoring. Use fictional test data only.
