# EstateHub — Real Estate Marketplace & Property Management Platform

Full-stack capstone project: **Angular 22** (frontend) · **Node.js / Express 5** (REST API v1) · **MongoDB Atlas** · **Socket.io** · **Cloudinary**.

| | URL |
|---|---|
| Frontend (Vercel) | `https://<your-app>.vercel.app` |
| Backend API (Vercel) | `https://<your-api>.vercel.app` |
| Health check | `https://<your-api>.vercel.app/api/health` |

## Test credentials (created by `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | admin@estatehub.com | Password123 |
| Agent (Staff) | agent@estatehub.com | Password123 |
| Buyer (User) | buyer@estatehub.com | Password123 |

## Architecture
```mermaid
flowchart LR
  B[Browser - Angular SPA on Vercel] -- HTTPS REST /api/v1 --> API[Express API on Vercel (serverless)]
  B -- WebSocket --> API
  API --> DB[(MongoDB Atlas)]
  API --> C[Cloudinary - images]
  API --> M[SMTP - reminder e-mails]
  J[node-cron jobs] --- API
  GH[GitHub Actions CI] --> API
```

## Data model (9 collections)
`User` 1—* `Property` · `Property` *—* `Amenity` · `User` *—* `Property` via `Favorite` · `Inquiry` (User→Property→Agent) · `ViewingAppointment` (Client, Agent, Property) · `Message` (User→User) · `Notification` (User) · `RefreshToken` (User).
Indexes: `Property(propertyType, listingType, price)`, `Property(location)`, text index, `Favorite(user, property)` unique, `ViewingAppointment(status, date, reminderSent)`, etc.

## Features
- **RBAC (3 roles)** enforced in backend middleware (`protect` + `authorize`), JWT access token (15 min) + **rotating refresh tokens** with reuse detection, bcrypt (cost 12).
- **Advanced workflows:** (1) Cloudinary image upload, (2) chat + notifications (WebSockets on a long-lived host, polling on Vercel), (3) background jobs via Vercel Cron (daily viewing reminders, weekly admin report), (4) Leaflet/OpenStreetMap map, (5) viewing-appointment booking flow.
- **Dashboard:** Admin analytics with 4 Chart.js charts, server-side paginated + filtered user table.
- **Search:** multi-criteria filters, sorting, server-side pagination (`X-Total-Count` headers).
- **Security:** Helmet, strict CORS allow-list, rate limiting, zod validation (whitelisting), XSS sanitisation, NoSQL-operator stripping, upload type/size limits, no secrets in Git.

## Quick local demo (no database, no .env)
Windows: double-click `START-HERE.bat` (see `START-HERE.txt`). Uses a built-in temporary MongoDB (`npm run demo`).

## Local development
```bash
# backend
cd backend && cp .env.example .env     # fill MONGO_URI + JWT_SECRET
npm install && npm run seed && npm run dev      # http://localhost:3000

# frontend
cd frontend && npm install --legacy-peer-deps && npm start   # http://localhost:4200
```

## Tests
```bash
cd backend  && npm test                 # 38 integration tests (Jest + Supertest + in-memory MongoDB)
cd frontend && npx ng test --no-watch   # 23 unit tests (Vitest)
```

## Deployment on Vercel (2 projects from the same repo)
1. **MongoDB Atlas** – free M0 cluster, DB user, Network Access `0.0.0.0/0`. Copy the connection string (with `/estatehub` as DB name).
2. **Cloudinary** – free account; copy cloud name / API key / API secret.
3. **Seed the production DB once** – after deploying the API, send a `POST` request to `https://<api>.vercel.app/api/v1/jobs/seed` with the header `Authorization: Bearer <CRON_SECRET>`. Never put the secret in the URL. Seeding is idempotent and does not wipe existing data.
4. **Push to GitHub** (`main` branch).
5. **Vercel project #1 – API**: *Add New → Project* → import the repo → **Root Directory = `backend`** → Framework "Other". Environment variables:
   `MONGO_URI`, `JWT_SECRET` (long random), `CORS_ORIGINS` (set after step 6), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CRON_SECRET` (long random), optional `SMTP_*`. Deploy, then open `https://<api>.vercel.app/api/health`.
6. **Vercel project #2 – Frontend**: import the same repo → **Root Directory = `frontend`** (Angular is auto-detected, config in `frontend/vercel.json`). Env var: `API_URL = https://<api>.vercel.app` (no trailing slash). Deploy.
7. Back in project #1 set `CORS_ORIGINS = https://<frontend>.vercel.app` (no trailing slash) and **Redeploy**.
8. **CI/CD** – every push to `main` redeploys both projects automatically (Vercel Git integration); `.github/workflows/ci.yml` runs all tests on every push/PR.

### Vercel-specific notes
- **No WebSockets on Vercel serverless**: the build sets `realtime=false`, so chat and notifications use polling (8 s / 30 s).
- **Background jobs** run through Vercel Cron (`backend/vercel.json`): daily viewing reminders (07:00 UTC) and a weekly admin report (Mon 08:00 UTC), authenticated with `CRON_SECRET`. Hobby plan allows daily crons only.
- **Upload limit**: a Vercel function accepts max ~4.5 MB per request, so upload 1–3 compressed images (≤1 MB each) per listing.
- Cold starts add ~1 s to the first request; open `/api/health` before a demo.

## API (base `/api/v1`)
`auth`: signup, login, refresh, logout, profile, agents · `properties`: list (filters + pagination), get, create, update, delete · `inquiries`: create, my, received, :id/status · `appointments`: create, my, received, :id/status · `favorites`: list, add, remove · `messages`: conversations, with/:id, send · `notifications`: list, read-all · `amenities`: list, create (admin) · `admin`: stats, users, users/:id.
