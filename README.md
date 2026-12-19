# Travelite — travel search, planning & booking demo

A full-stack travel application based on the original Travelite website, retaining its logo and travel photography. Explore destinations, compare simulated flight and hotel offers, build an itinerary, complete a test checkout and manage reservations.

**Latest implementation:** [react-development](https://github.com/Faaz23/TravelWebsite/tree/react-development) · **Original website:** [main](https://github.com/Faaz23/TravelWebsite/tree/main)

## Screenshots

| Flight search | Hotel search |
| --- | --- |
| ![Flight search and results](docs/screenshots/flight-search.jpg) | ![Hotel search and results](docs/screenshots/hotel-search.jpg) |

![Reservation dashboard with confirmed demo flight and hotel](docs/screenshots/booking-dashboard.jpg)

## What you can do

- Search sample flight routes across 12 airports, with one-way/round-trip dates, traveler count and cabin class.
- Search fictional hotels in 10 cities, specify check-in/out, guests and rooms; calculate nightly totals.
- Filter by stops or hotel class, sort and compare up to three offers.
- Review a server-calculated total, complete a simulated checkout or optional Stripe sandbox checkout, and receive a booking reference.
- View and filter persistent reservation history, cancel simulated bookings and view confirmation details.
- Explore the original destination catalogue, save favourites, plan itineraries and calculate budgets.

**Demo inventory only:** flights, hotels, schedules and prices are fictional, and no real tickets or hotel reservations are issued. No real payment keys, passenger documents, card data or sensitive information are required. No authentication account is required for the portfolio demo: a private HTTP-only guest-session cookie scopes reservations on the server.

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

1. Open **Flights & hotels** from the homepage. Berlin → Paris, round trip and future dates are preselected.
2. Search flights, compare or filter results, select a flight and confirm the demo checkout.
3. Switch to **Hotels** and search a city; select a property and complete a reservation.
4. Open **Bookings**: both reservations are stored in the database. Reload the page, open the details and cancel a simulated reservation.
5. The original trip planner continues to work independently. Choose Paris, five days and two travelers to see a €1,420 illustrative budget.

## Architecture

| Layer | Implementation |
|---|---|
| Web | Next.js App Router, React, TypeScript, Tailwind CSS |
| Booking API | Next.js route handlers, shared validation, server-side offer calculation |
| Default booking persistence | Node built-in SQLite (file-backed, no installation) |
| Optional full-stack mode | PostgreSQL, Spring Boot REST, Spring JDBC for destination rates |
| Payments | Simulated payments (default), optional Stripe Checkout sandbox with verified session and signed webhook support |
| Delivery | Docker Compose, GitHub Actions |
| Testing | Node test runner, Playwright, Spring Boot MockMvc (H2) and PostgreSQL CI |

```mermaid
flowchart LR
  Browser --> Next[Next.js application]
  Next --> Search[REST search and booking API]
  Search --> DB[(SQLite or PostgreSQL)]
  Search --> Stripe[Optional Stripe test Checkout]
  Stripe --> Webhook[Signed webhook]
  Webhook --> DB
  Next --> Quote[Itinerary quote API]
  Quote --> Spring[Optional Spring Boot service]
  Spring --> PG[(PostgreSQL rates)]
```

Booking history is persisted on the server; favourite destinations and itinerary drafts remain in browser storage. Clearing the guest-session cookie creates a new private session. This is a guest-demo architecture, not a production customer-account service.

### API endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | /api/search | Validate and search demo flights/hotels |
| GET | /api/bookings | List only the current guest's bookings; report sandbox availability |
| POST | /api/bookings | Server-price and create booking (idempotent by session/request ID) |
| PATCH | /api/bookings | Cancel simulated reservations or verify/resume Stripe checkout |
| POST | /api/stripe/webhook | Verify signed Stripe test events |
| POST | /api/quote | Itinerary budget estimate |

Server responses do not trust browser prices or booking status. Booking ownership is checked on every reservation action with a hashed opaque session identifier. The SQL layer uses parameter binding and unique constraints. Stripe confirmation requires a bound test session, matching amount/currency and paid status. The checkout return page also verifies the provider session.

### Optional PostgreSQL & Java full-stack setup

Install Docker Desktop, copy `.env.example` to `.env` and add a unique local `TRAVELITE_DB_PASSWORD`. Do not commit the file.

```powershell
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000) once the API is ready. This mode stores reservations and destination rates in PostgreSQL. Database and API ports are not published to the host. Stop without deleting stored data with `docker compose down`.

Without Docker, set `DATABASE_URL` for reservation storage and separately configure the Spring service with `TRAVELITE_DB_URL`, `TRAVELITE_DB_USER`, `TRAVELITE_DB_PASSWORD`; run `mvn -f backend/pom.xml spring-boot:run`. Set `TRAVELITE_API_URL=http://127.0.0.1:8080` for the itinerary route if using Spring.

### Optional Stripe sandbox

Default simulated checkout works without any key. To try Stripe-hosted test checkout, set these in **your local** `.env.local` (never commit, never paste actual keys into a public chat):

```dotenv
STRIPE_SECRET_KEY=your_sandbox_secret_key
TRAVELITE_PUBLIC_URL=http://localhost:3000
```

The application rejects live keys. Restart and select **Stripe test checkout**; use only the payment provider's documented test card. Following a successful test payment, the returned booking is verified by the backend. A pending session can be resumed or verified from **Bookings**.

For signed event delivery, configure Stripe CLI or the dashboard for the `checkout.session.completed` event routed to `/api/stripe/webhook`, with the signing secret in `STRIPE_WEBHOOK_SECRET`. The app does not issue real refunds or reservations. Cancellation is implemented only for simulated payments. See [Stripe's test cards](https://docs.stripe.com/testing) and [checkout fulfillment](https://docs.stripe.com/checkout/fulfillment).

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

Tests cover price calculation, invalid dates and guests, request replay and ownership, data persistence, rejecting forged Stripe confirmations, destination filtering, responsive layout, simulated flight/hotel checkout and cancellation. The CI workflow additionally tests the booking contract against a PostgreSQL service.

## Security / limitations

The legacy client-side flight API request is disabled on this branch. Any previously exposed credential should be revoked/rotated at the provider; removing it from current source does not remove it from Git history or the original branch. The original main branch is preserved. The legacy static HTML is retained for reference.

This is a demo, not a production travel agency: no live flight or hotel inventory, actual ticket issuance, production accounts or payment processing. The search engine deliberately generates clearly labelled sample data and never sends requests to a travel provider. The optional Stripe integration needs a valid test key; live provider integration and a public database-backed deployment are separate tasks. Before public service use, add authentication, retention controls, abuse/rate limiting, provider agreements and operational monitoring.
