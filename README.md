# Incident Desk

A lightweight incident management app built with the MERN stack. It receives alerts from monitoring tools through a webhook, groups repeated alerts into a single incident, tracks each incident through a simple lifecycle, and drafts a post-mortem when the incident is resolved.

## The problem

When something breaks, monitoring tools often send the same alert many times. A team ends up with a noisy inbox, no clear owner, and no record of how long the problem lasted. Incident Desk turns that stream of alerts into a short list of incidents. Each one has a status, a timeline and numbers such as time to acknowledge and time to resolve.

## Features

- **Accounts:** sign up and log in with JWT. Every user only sees their own services, incidents and alerts.
- **Services:** create a service (name, environment, owner). Each gets a secret ingest URL that can be rotated. Deleting a service also deletes its alerts and incidents.
- **Alert ingestion:** a public webhook, `POST /api/ingest/:token`. It validates the body and is rate limited (120 requests per minute per IP).
- **Deduplication:** alerts with the same service, source and title are grouped into one open incident. Its alert count goes up and its severity can only rise. If the incident was already resolved, the same alert opens a new incident. This is safe under concurrent requests because of a partial unique index in MongoDB.
- **Incident lifecycle:** triggered, then acknowledged, then resolved, with a timeline of who did what and when. Moving to an invalid state returns `409`.
- **Post-mortem:** a draft is created automatically on resolve (summary, impact, root cause, action items). It can be edited and marked final.
- **Dashboard:** open incidents, open incidents by severity, total incidents and alerts, average MTTA and MTTR, and a noise reduction percentage.
- **Incident list:** filters for status, severity and service, with paging.
- **Validation and errors:** request bodies and queries are validated with Zod. Every error uses the same shape: `{ "error": { "code": "...", "message": "..." } }`.

## Tech stack

| Layer | What is used |
|---|---|
| Frontend | React (Vite), react-router-dom, plain CSS |
| Backend | Node.js and Express 5 |
| Database | MongoDB (Atlas) with Mongoose |
| Auth and validation | JWT (jsonwebtoken), bcryptjs, Zod, express-rate-limit, cors |
| Tests | Jest, Supertest, mongodb-memory-server |
| Tooling | ESLint, nodemon, Git and GitHub, the Code0 VS Code extension |

## Architecture

```mermaid
flowchart LR
    Tool[Monitoring tool] -->|POST /api/ingest/:token| API
    Browser[React app] -->|/api/... with JWT| API
    subgraph Server[Express API]
        API[Routes] --> Ctrl[Controllers]
        Ctrl --> Dedup[processAlert: fingerprint and dedup]
        Ctrl --> Models[Mongoose models]
        Dedup --> Models
    end
    Models --> DB[(MongoDB Atlas)]
```

In development the React app runs on port 5173 and Vite proxies every `/api` request to the Express server on port 5000, so the browser only talks to one origin.

### Folder structure

```
incident-desk/
├── client/                  React app (Vite)
│   └── src/
│       ├── api.js           fetch helper (adds the token, throws ApiError)
│       ├── authContext.js, AuthProvider.jsx   login state
│       ├── useApi.js, useAction.js            hooks for GET requests and button actions
│       ├── components/      small shared parts (layout, badges, tables, forms)
│       └── pages/           one file per screen
├── server/
│   ├── src/
│   │   ├── config/          database connection
│   │   ├── middleware/      auth, validation, error handler
│   │   ├── models/          User, Service, Incident, Alert
│   │   ├── controllers/     request handling
│   │   ├── routes/          URL to controller mapping
│   │   └── utils/           ApiError, fingerprint, processAlert
│   ├── scripts/             sync-indexes.js
│   └── tests/               Jest and Supertest suites
├── scripts/send-alerts.sh   demo script that sends sample alerts
└── docs/                    AI_USAGE.md and screenshots
```

### Data model

- **User:** name, unique lowercase email, password hash.
- **Service:** belongs to a user. Has a name, environment, owner name and a random ingest token.
- **Incident:** belongs to a service. Has a fingerprint, severity, status, alert count, first and last seen times, an embedded timeline and an embedded post-mortem.
- **Alert:** the raw alert as it arrived. Every alert is kept, even when it is grouped into an existing incident.

### How an alert becomes an incident

1. The webhook receives `POST /api/ingest/:token`. The token identifies the service, so this route does not use a login.
2. The rate limiter runs first, then the body is validated (title, severity, source, message).
3. A fingerprint is computed: `sha256(serviceId | source | title)`, with source and title trimmed and lowercased.
4. If an open incident (triggered or acknowledged) has the same service and fingerprint, it is updated in one atomic MongoDB operation: the alert count goes up and last seen is refreshed. If the new alert has a higher severity, a second conditional update raises it. Severity never goes down.
5. If no open incident exists, a new one is created. A partial unique index on `{service, fingerprint}` for open incidents makes sure two parallel requests cannot create two incidents. The request that loses the race gets a duplicate key error and tries again (up to 3 attempts, then `503`).
6. The raw alert is always saved.
7. The response is `201` for a new incident and `200` when it was grouped.

### Dashboard numbers

- **MTTA** (mean time to acknowledge) is acknowledged time minus first seen time, averaged over acknowledged incidents.
- **MTTR** (mean time to resolve) is resolved time minus first seen time, averaged over resolved incidents.
- **Noise reduction** is `(1 - incidents / alerts) x 100`.

### API overview

| Area | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Auth | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me` |
| Services | `GET/POST /api/services`, `GET/PUT/DELETE /api/services/:id`, `POST /api/services/:id/rotate-token` |
| Ingest (no login) | `POST /api/ingest/:token` |
| Incidents | `GET /api/incidents`, `GET /api/incidents/:id`, `GET /api/incidents/:id/alerts`, `POST /api/incidents/:id/acknowledge`, `POST /api/incidents/:id/resolve`, `PUT /api/incidents/:id/postmortem` |
| Dashboard | `GET /api/dashboard/summary` |

All routes except health, signup, login and ingest need a `Authorization: Bearer <token>` header.

### Design decisions

- **Other users' data returns 404, not 403,** so the API does not reveal that a record exists.
- **Status changes are atomic.** The current status is part of the update filter, so two people clicking Resolve at the same time cannot both succeed.
- **One error format** for the whole API, so the frontend has a single way to show errors.

## Setup

### Requirements

- Node.js and npm (developed on Node 24)
- A MongoDB database: a free MongoDB Atlas cluster, or a local MongoDB server
- Git Bash, macOS or Linux if you want to use the demo script (see below)

### 1. Clone and install

```bash
git clone https://github.com/ParthChauhan1658/incident-desk.git
cd incident-desk
npm --prefix server install
npm --prefix client install
```

### 2. Configure the server

Copy `server/.env.example` to `server/.env` and fill it in:

```
PORT=5000
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/incidentdesk
JWT_SECRET=<a long random string>
```

- Keep the database name (`incidentdesk` above) at the end of `MONGO_URI`. Without it MongoDB uses a database called `test`.
- For a local MongoDB, use `MONGO_URI=mongodb://localhost:27017/incidentdesk`.
- You can create a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- Optional: if your network blocks the Atlas `mongodb+srv` lookup (error `querySrv ECONNREFUSED`), add `DNS_SERVERS=8.8.8.8,1.1.1.1`.
- The `.env` file is ignored by git. Never commit it.

### 3. Create the indexes (optional)

Mongoose creates indexes when the server connects. To create and print them yourself, run this inside `server`:

```bash
node scripts/sync-indexes.js
```

The important one is the partial unique index on open incidents, which makes deduplication safe.

## Run

Start the backend (http://localhost:5000):

```bash
cd server
npm run dev
```

Start the frontend in a second terminal (http://localhost:5173):

```bash
cd client
npm run dev
```

Open http://localhost:5173, sign up, and create a service. The frontend sends every `/api` request to port 5000 through the Vite proxy. If you change `PORT`, update the proxy target in `client/vite.config.js` too.

### Run the tests

```bash
cd server
npm test
```

The backend tests use an in-memory MongoDB (`mongodb-memory-server`), so they do not need Atlas or a `.env` file. There are 32 tests in 6 suites. For the frontend, run `npm run lint` and `npm run build` inside `client`.

## Try it with sample alerts

1. In the app, open **Services** and create a service.
2. Click **Copy curl** on the service and run the copied command in Git Bash, macOS or Linux. It sends one alert to the ingest URL. The command uses Bash quoting, so it does not work as typed in PowerShell or cmd.
3. Send the same command again. The response changes from `"created": true` to `"created": false` and the alert count goes up, because the alert was grouped into the same incident.
4. To fill the app with more data, copy the ingest URL of your service and run the demo script from the repository root:

```bash
bash scripts/send-alerts.sh "http://localhost:5173/api/ingest/<your-token>"
```

It sends seven alerts that become four incidents (one of them with a rising severity).

## Screenshots

**Dashboard**

![Dashboard](docs/screenshots/01-dashboard.png)

**Services and ingest URL**

![Services](docs/screenshots/02-services.png)

**Incidents list**

![Incidents](docs/screenshots/03-incidents.png)

**Resolved incident with a post-mortem**

![Incident detail](docs/screenshots/04-incident-detail.png)

## AI development experience

I built this project with the Code0 VS Code extension in Planned mode, powered by Claude (Sonnet 5.5). The full task-by-task log, with what I verified and changed each time, is in [docs/AI_USAGE.md](docs/AI_USAGE.md).

- **Setup:** Code0 in Planned mode. I reviewed and approved each plan before any code was written, kept each task on its own branch, and merged only after checking the changes.
- **How I wrote prompts:** Every prompt set strict guardrails: which files may change, not to open `.env`, and to report source bugs instead of silently fixing them.
- **What went well:** The planning step caught a truncated prompt before anything ran (Task 3). The Security Reviewer (Task 2) found no issues, and the PR Reviewer (Task 5) found three small UI bugs that were fixed. Code0 also spotted two race conditions in `processAlert.js` just by reading the code.
- **What fell short:** Code0 did not use the Test Writer agent for the test suite. The PR Reviewer's first run stalled trying to use shell commands. Code0 only flagged the two race conditions, so I implemented the fixes myself.
- **Code not generated by Code0:** the fingerprinting logic, deduplication (`processAlert.js`), the ingest endpoint, the acknowledge and resolve lifecycle, signup and login, and the frontend `api.js` and auth context.
- **How I verified everything:** manual checks in Postman and MongoDB Compass, running `npm test` myself, checking `git status` and `git diff` after every task, and walking through the full flow in the browser.
- **Key takeaway:** Code0 works best as a fast, reviewable partner when you box it in with clear constraints. You still have to verify the database, the diffs and the edge cases yourself.

## Code0 tasks

| # | Task | What Code0 did | What I verified or changed |
|---|---|---|---|
| 1 | Mongoose models (User, Service, Incident, Alert) | Wrote the four models with enums, defaults and a partial unique index. Flagged that real database behaviour was untested. | Read all four files, wrote `sync-indexes.js`, and confirmed the index in Compass. Added `index: true` on `Alert.service`. Found my own `MONGO_URI` was missing the database name. |
| 2 | Services CRUD | Built list, create, get, update, delete and rotate-token. Ran 10 checks on a temporary in-memory database and a Security Reviewer pass (no issues). | Read both files line by line, tested every route in Postman, including cross-user access (404). |
| 3 | Incident reads, post-mortem editing, dashboard summary | Planned 5 files, built them, and ran 35 checks. Its plan showed my pasted prompt was cut off, and I fixed that before approving. | Read all five files, checked the dashboard numbers against my own test data, and tested filters, paging, errors and cross-user access in Postman. |
| 4 | Automated tests | Wrote 31 tests in 6 suites (Jest, Supertest, mongodb-memory-server) and flagged two race conditions in `processAlert.js`. | Ran the tests myself and fixed both races (an atomic severity update and a 3-attempt retry). Added a parallel-alert test, so there are now 32 tests. |
| 5 | React frontend | Built all pages, components and two hooks. A PR Reviewer pass found three small UI bugs, which were fixed. | Ran lint and build, walked through every screen in the browser, and read the `useApi`, `useAction` and `ProtectedRoute` code. |

## Known limitations

- Ingest tokens are stored and shown in plain text. A production version would store only a hash.
- Deleting a service removes its alerts, incidents and the service in separate steps, not in a transaction. A failure halfway needs a retry.
- If someone saves a post-mortem at the exact moment the incident is resolved, the auto-drafted text can overwrite the edit.
- Summary, impact, root cause, service name and owner name have no length limits.
- MTTA only counts incidents that were acknowledged, so an incident resolved straight from triggered is left out of it.
- The retry fix in deduplication has no deterministic test, because the race is hard to reproduce. The severity race test is probabilistic.
- There are no automated frontend tests.
- The UI has no form to edit a service.
- The auto-drafted post-mortem summary shows the detection time as a UTC ISO string.
- **Copy curl** uses Bash quoting, so it does not work as typed in PowerShell or cmd. The ingest URL it shows points at the frontend origin and relies on the Vite dev proxy, and there is no production deployment setup.
- The login token is kept in `localStorage` and lasts 7 days. There are no teams or roles: each user only sees their own data.