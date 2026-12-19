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