# Travelite

A travel planning portfolio project built around the original Travelite website, branding and destination imagery. Explore destinations, estimate a trip budget, generate an itinerary and simulate a booking.

**Development branch:** `react-development` · **Original website:** [main](https://github.com/Faaz23/TravelWebsite/tree/main)

## Features

- Responsive destination catalogue with regional filters, search and favourites
- Trip planner with departure date, number of travelers, length of stay and server-validated budget estimates in EUR
- Suggested day-by-day itinerary and cost breakdown
- Saved trips and simulated booking history (stored locally in your browser)
- Original logo, photography and travel guide links
- Optional Java API backed by a PostgreSQL destination-rate table

All prices are illustrative sample rates. There are no real flights, hotel reservations, payments, customer accounts or payment credentials.

## Quick start (Windows / macOS / Linux)

Install Node.js 22.12+ and Git. The default demo needs no database, Docker, external API credentials, or multiple terminals.

```powershell
cd $HOME
git clone -b react-development https://github.com/Faaz23/TravelWebsite.git Travelite-Dev
cd Travelite-Dev
npm.cmd ci
npm.cmd run start
```

Open [http://localhost:3000](http://localhost:3000). On macOS/Linux, use `npm` instead of `npm.cmd` and `cd ~`. For future updates from the same directory: `git pull --ff-only`, then `npm ci` if dependencies changed, then `npm run start`.

Choose Paris, a future date, five days and two travelers. Expect an illustrative total of €1,420 (€370 transport + €1,050 stay/daily costs). Save the itinerary or simulate a booking, then reload to verify My trips. Test filters and favorites from Explore.

## Architecture and stack

| Layer | Implementation |
|---|---|
| Web | Next.js App Router, React, TypeScript, Tailwind CSS |
| Standalone API | Next.js route handler, shared validation and seed catalogue |
| Optional backend | Java 21, Spring Boot REST, Spring JDBC |
| Optional database | PostgreSQL, idempotent schema/rate initialization |
| Delivery | Docker Compose, GitHub Actions workflow |
| Tests | Node test runner, Playwright, Spring Boot MockMvc (H2 test database) |

Default mode: browser → Next.js quote route → deterministic sample rate catalogue. Optional full-stack mode: browser → Next.js quote route → Spring Boot → PostgreSQL rates. The browser never connects directly to the database. Saved trips remain in local browser storage in both modes. The optional Java service and Compose configuration require separate verification; the standalone demo does not depend on them.

### Optional full-stack setup

Install Docker Desktop, then from the repository root copy `.env.example` to `.env` and add a unique local `TRAVELITE_DB_PASSWORD`. Do not commit the file.

```powershell
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000) once the API is ready. This mode uses PostgreSQL rates for estimates; the catalogue remains seeded with fictional prices. Database and API ports are not published to the host. Stop without deleting stored rates using `docker compose down`.

Without Docker, run PostgreSQL locally and set `TRAVELITE_DB_URL`, `TRAVELITE_DB_USER`, `TRAVELITE_DB_PASSWORD` before running `mvn -f backend/pom.xml spring-boot:run`. Set `TRAVELITE_API_URL=http://127.0.0.1:8080` in `.env.local` for Next.js.

### API

- `POST /api/quote`: origin, destinationId, departure (ISO date), days (1–30), travelers (1–9). Returns an estimated EUR total and breakdown.
- Java service: `GET /api/destinations`, `GET /api/health`, `POST /api/quote`.

### Verification commands

```bash
npm ci
npm test
npm run build
npm run typecheck
npx playwright install chromium
npm run test:e2e
mvn -f backend/pom.xml verify
```

Browser tests cover the saved trip, sample booking, favourites, filtering and responsive layout. Java tests cover quote validation and database-backed rates using H2. GitHub Actions is configured to run frontend and backend checks on development branch commits.

## Security / limitations

The legacy client-side flight API request is disabled on this branch. Any previously exposed credential should be revoked/rotated at the provider; removing it from current source does not remove it from Git history or the original branch. No live API key is required. The original main branch is preserved. The legacy static HTML is retained for reference. It is not the maintained runtime; launch the Next.js app for the new features.

This is a demo, not a production booking platform: no account authentication, external flight availability, real payments or server-side personal trip storage. Do not enter sensitive personal details. Itineraries repeat suggested activities for longer trips, and rates are intentionally illustrative.
