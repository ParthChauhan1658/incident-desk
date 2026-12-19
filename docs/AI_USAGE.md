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