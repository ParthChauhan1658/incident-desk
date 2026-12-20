# AI Development Log (Code0)

Tool: Used the Code0 VS Code extension in Planned mode (so it outlines changes first and only writes files after approval), powered by Claude (Sonnet 5.5).

## Task 1: Mongoose models (User, Service, Incident, Alert)
- What I asked Code0: I asked Code0 to create four Mongoose models—User, Service, Incident, and Alert—with all fields, enums, defaults, and a partial unique index on Incident (service + fingerprint, scoped only to triggered or acknowledged incidents). I also set strict boundaries: only create those four files under server/src/models/, don't touch anything else, and don't open .env.

- What Code0 produced: It started with a plan listing the four files, a risk note (partial indexes using $in require MongoDB 6.0+), and a verification command. After I approved the plan, it generated the models on a separate Git branch and explicitly flagged what it hadn't tested—real database behavior for indexes and defaults.

- What I verified myself: I read through all four files and double-checked the details:
    1. Service.ingestToken uses a default function so every service gets its own token.
    2. Incident's partial unique index has the right filter.
    3. Enums for severity and status match the spec.
    4. Defaults line up (alertCount: 1, Date.now for firstSeenAt and lastSeenAt).
    5. User.email is unique and lowercased.
    6. git status showed only the expected files changed.
From there, I wrote a sync-indexes.js script to create and print indexes against MongoDB Atlas, then confirmed in Compass that the partial index was actually created as unique, partial, and compound.

- What I changed myself: I added index: true to Alert.service since the dashboard will need to query by service to count alerts per user.

- Issues I found: After the first sync-indexes.js run, Compass showed the collections in test instead of incidentdesk. My .env MONGO_URI was missing the database name, so MongoDB fell back to test. Adding /incidentdesk and re-running the script fixed it. That was on my config, not Code0—its plan couldn't have caught it without connecting to the database.

- Final outcome: All four models and their indexes are live and verified in incidentdesk, and Atlas accepting the index cleared the MongoDB 6.0+ risk.

## Task 2: Services CRUD
- What I asked Code0: I asked Code0 to build the full Services CRUD (list, create, get, update, delete, and rotate-token) in serviceController.js and routes/services.js, and to mount the routes in app.js. I told it to follow the existing patterns (ApiError, validate, and auth middleware), not to open .env, and to touch only those three files.

- What Code0 produced: Using Planned mode on a new branch with Claude (Sonnet 5.5), it wrote a plan first and then the code. It ran 10/10 checks using a temporary in-memory MongoDB script and passed the change through the Security Reviewer agent. The reviewer found no issues, though it only read the code statically rather than executing it.

- Issue during Code0's run: The first test run failed because the in-memory DB didn't spin up within 10 seconds. Code0 bumped the timeout inside its own test script without modifying any repo code.

- What I verified myself:
    1. Checked git status and git diff to confirm only the three expected files changed.
    2. Read through both files line by line.
    3. Tested everything manually in Postman: create, list, get, malformed ID (400), update (confirmed Zod blocked ingestToken and user), empty {} body, rotate-token (verified the new token persisted in the DB), invalid body (400), and deleting an already-deleted record (404).
    4. Cross-user checks: GET and DELETE on another user's service returned 404, and the other user's list returned an empty array.

- Final outcome: Committed as 3c35ccc, merged into main, and pushed.

- Known limitations: Deletion isn't wrapped in a transaction yet (if it fails midway, it'll need a retry), and manual cascade testing is still pending until the ingest flow is built. ingestToken is also returned in plain text in responses since it's only visible to the owner.

## Task 3: Incident reads, post-mortem editing and dashboard summary
- What I asked Code0: I asked Code0 to build the incident read endpoints (list with filters and pagination, get a single incident, and alerts), post-mortem editing (PUT), and the dashboard summary endpoint (/api/dashboard/summary). I told it to follow the existing patterns, leave the existing acknowledge/resolve code untouched, and not open .env.

- Issue caught in Code0's plan: My prompt got cut off at the end when I pasted it. Code0 flagged that the request ended mid-sentence at "Keep the code simple, with". Before approving, I sent a follow-up clarifying both constraints (keep the code simple with short comments, and do not open .env). Code0 resubmitted the updated plan with those included, and then I approved it.

- What Code0 produced: A 3-task plan across 5 files, along with a temporary in-memory MongoDB script that passed 35 checks. It also called out two things it didn't cover: concurrent requests weren't tested, and reviewer agents weren't run on this change.

- What I verified myself:
    1. Checked git status and git diff to confirm only the 5 expected files changed.
    2. Read through all five files line by line, confirming the existing acknowledge/resolve logic wasn't modified.
    3. Tested everything in Postman:
        - Dashboard metrics: Checked the dashboard numbers against values worked out from my test data (MTTA 13.7, MTTR 14.9, noise reduction 40%).
        - List and detail: Verified sorting, filtering, invalid query params (400), the populated service on get, and the alerts listing.
        - Access and edge cases: Cross-user detail, alerts and PUT all returned 404; a partial post-mortem edit worked (Zod stripped ingestToken while summary and impact were preserved); re-saving as final didn't duplicate the timeline entry; and PUT on an unresolved incident returned 409.

- Final outcome: Committed as ce54254, merged into main, and pushed.

- Known limitations:
    1. If a post-mortem edit and a resolve happen at the exact same moment, the draft can overwrite the edit.
    2. summary, impact, and rootCause don't have length limits yet.
    3. MTTA excludes incidents that went straight from triggered to resolved.
    4. Concurrent request testing is still pending.

## Task 4: Automated tests
- What I asked Code0: I asked Code0 to add automated backend tests using Jest, Supertest, and mongodb-memory-server across 6 suites (auth, services, ingest/dedup, rate limit, incidents, and dashboard). I set strict constraints: don't open .env, don't import server.js, don't modify anything under server/src, and if a test fails due to a source bug, report it instead of silently fixing it.

- Which agent wrote the tests: Code0 noted that it wrote the tests directly rather than using the Test Writer agent, and that no reviewer agents ran on this change.

- What Code0 produced: 6 suites with 31 tests, all passing in roughly 17 seconds, with no test exposing a source bug. It included a test-only workaround in helpers.js: passing runtimeAdapters: { os: require('os') }, because Jest struggled with a MongoDB driver module.

- Potential bugs Code0 flagged: While reading processAlert.js, Code0 pointed out two race conditions that the initial suite didn't reproduce:
    1. Concurrent high and critical alerts could overwrite critical.
    2. If an incident got resolved mid-retry during deduplication, the request could return a 500.

- What I verified myself:
    1. Ran git diff --stat main to confirm only server/package.json and server/tests/ changed.
    2. Read through helpers.js and ingest.test.js.
    3. Ran npm test myself to confirm all 31 initial tests passed.

- What I changed myself:
    1. Fix for the first bug: Replaced the read-then-save flow with an atomic conditional update (filtering on severity: { $in: lower }), and added a test running 5 rounds of 4 parallel alerts to verify critical sticks.
    2. Fix for the second bug: Expanded the single retry into a 3-attempt loop, returning 503 if it still fails.
    3. All 32 tests now pass.

- Final outcome: Landed across commits 6968594 (tests merged), 03517dd (severity fix and test), and 0c7ebf0 (retry fix).

- Known limitations:
    1. There is no deterministic test for the retry fix, since the race doesn't reliably reproduce. It is covered mainly by regression checks against the existing suite.
    2. The severity race test is probabilistic and timing-dependent.
    3. Frontend tests are still not in place.

## Task 5: React frontend
- What I asked Code0: I asked Code0 to build the full React frontend: login/signup, dashboard, services, a filtered incidents list, incident detail, and a post-mortem editor. I set strict guardrails: don't touch server/, api.js, or the auth context files, add no new dependencies, and don't open .env.

- What Code0 produced: A plan, all the pages, components and hooks, and a clean lint and build. It also ran a PR Reviewer pass (the first attempt stalled trying to run shell commands, so a second run used read-only tools). The reviewer caught three minor UI issues, which were fixed before I wrapped up:
    1. The post-mortem "Saved" indicator could appear over text I was still typing.
    2. Rapidly switching filters could flash stale rows without a "Loading..." state.
    3. A few buttons lacked loading labels.

- What I verified myself:
    1. Ran npm run lint and npm run build directly.
    2. Walked through the full flow in the browser:
        - Signup, creating a service, and sending an alert with the Copy curl snippet in Git Bash (first created: true, then the duplicate returned created: false with alertCount: 2).
        - Filtering incidents, acknowledging, resolving, and saving a post-mortem, then confirming it persisted after a reload.
        - Cross-checking the dashboard metrics (1.9, 7.4 and 50%) against my test data.
        - Logout and the auth guard, and the wrong-password error.
        - Rotating a token (the old URL returned 401 INVALID_TOKEN), and deleting a service.
    3. Read useApi.js, useAction.js and ProtectedRoute.jsx and can explain how they work: the counter that ignores stale responses, why loading is derived from the path while busy tracks a single button, and why the auth loading check comes before the redirect.

- What I changed myself: Nothing in Code0's generated code was modified by me in this task. (For context, I had already written api.js and the auth context on my own earlier.)

- Final outcome: Committed as b2fbf11, merged into main, and pushed.

- Known limitations:
    1. Copy curl uses Bash quoting (works in Git Bash, macOS and Linux, not in PowerShell or cmd).
    2. The ingest URL is relative to the frontend origin, so it relies on the dev proxy.
    3. Auto-generated post-mortem summaries show timestamps as UTC ISO strings.
    4. No automated frontend tests yet.
    5. No service edit form yet.
    6. Ingest tokens are displayed in plain text in the UI.