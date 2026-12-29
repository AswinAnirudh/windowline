# Windowline

Windowline helps a small operations team decide whether two maintenance changes can safely share a time slot. A database upgrade and a traffic shift might have different owners and titles but both touch the API gateway. The calendar shows the shared service, both owners' windows and the exact overlap so the team can negotiate a new time.

![Windowline weekly calendar showing six maintenance windows and one API gateway conflict](docs/calendar.png)

## Run the demo

Install Node.js 22.12 or later and Git. From a terminal, run the following commands.

```sh
git clone https://github.com/AswinAnirudh/windowline.git
cd windowline
npm ci
npm run demo
```

Open [Windowline on localhost](http://127.0.0.1:4100). The first run downloads a MongoDB Community Server binary for your platform. Allow time and disk space for the download. The demo starts a real loopback-only MongoDB process, builds the React client and serves it through Express. Changes persist under `.local/demo-db/`. Starting the demo again adds any missing sample windows for the current UTC week and preserves edits to existing samples.

### Two-minute walkthrough

1. Find **API gateway** in **Conflict watch**. The seeded Tuesday changes overlap from 14:30 to 15:00 UTC.
2. Select **Gateway traffic shift** in that card. Set its start to **15:00** on the same Tuesday, leave its end at 16:00 and save. Both changes now show **Clear**. Refresh to verify the edit persisted.
3. Filter by **Identity** to find the key rotation. Clear the filter, navigate to the next week and schedule a window with an owner, affected service and notes.
4. Open the new window and cancel it. The row stays visible as **Cancelled** and drops out of planned hours, service activity and conflict calculations.

## Features

- Weekly UTC calendar with previous, next and current-week navigation.
- Create, edit, reschedule and cancel windows affecting one or more services.
- Search by change title, owner or service and combine search with a service filter.
- See each conflicting pair once, its common services and its overlapping interval.
- Review window counts, distinct services, conflict pairs and total planned change-hours. Concurrent windows contribute their individual durations to the total. Only time inside the selected week counts.
- Detect stale edits and ask the editor to reopen the latest version.

## Architecture

The React client calls an Express JSON API running on Node.js. The API validates input and uses the official MongoDB driver to persist one document per change. Vite provides the development server and production build. Lucide supplies interface icons.

| Location | Responsibility |
| --- | --- |
| `client/` | Weekly dashboard, filters, edit dialog and API feedback |
| `server/app.js` | Calendar reads, creates, versioned updates and cancellations |
| `server/validation.js` | Allowed services, text limits, timestamp format and duration checks |
| `server/db.js` | MongoDB connection and time-range index |
| `shared/calendar.js` | UTC week arithmetic, service catalog and overlap detection |
| `scripts/` | Repeatable sample data and local demo startup |
| `tests/` | API/database integration tests and a browser workflow |

### How a collision is detected

MongoDB returns windows that start before the end of the selected week and end after its start. This also finds a Sunday change that continues into Monday. The server skips cancelled changes and orders the remaining ones by start time. For each window, it checks later windows until their start reaches its end. A pair conflicts when the intervals intersect and the service lists have at least one name in common. Back-to-back windows are valid because the end is exclusive. Reading the calendar recalculates conflicts from the latest window records.

Each edit uses the ID and the displayed version in one MongoDB update filter and increments the version with the write. If another editor already saved or cancelled that window, the API returns HTTP 409. The client refreshes the calendar behind the dialog and tells the editor to reopen the record.

### API

| Method and route | Result |
| --- | --- |
| `GET /api/calendar?week=2026-12-21` | Windows intersecting the requested Monday-based week, plus conflict pairs |
| `POST /api/windows` | Creates a validated change and returns it with HTTP 201 |
| `PUT /api/windows/:id` | Replaces editable fields using the supplied version |
| `POST /api/windows/:id/cancel` | Cancels the window using the supplied version |

Create requests accept `title`, `owner`, `services`, `start`, `end` and optional `notes`. Timestamps use UTC ISO strings with milliseconds, such as `2026-12-22T15:00:00.000Z`. The maximum duration is 24 hours. Updates also require the last-read positive integer `version`. Cancellation requires only `version`. API errors have an `error` string.

## Develop against your own MongoDB

1. Start a local MongoDB server or obtain an Atlas connection URI. Run `npm ci` in the project root.
2. Copy `.env.example` to `.env` and set `MONGODB_URI` and `MONGODB_DB`. The default database is `windowline`.
3. Run `npm run seed` to add examples, then `npm run dev`. Open the local URL printed by Vite. Vite forwards API requests to port 4100.
4. For a production build served locally, stop the dev servers, run `npm run build`, then `npm start`. Open [the Express app](http://127.0.0.1:4100).

The demo always uses its own database. Development and production commands load `.env` for the external database. If you change the Express port in development, also set the shell variable `API_ORIGIN` for Vite.

## Tests

```sh
npm test
npx playwright install chromium
npm run test:ui
```

Both suites start an isolated MongoDB process. The API tests cover validation, persistence, repeatable seeding, exact overlap times, adjacent intervals, cross-week reads, cancellation and simultaneous updates. The browser test builds the production app, filters and edits seeded windows, checks the result after reload, creates and cancels a new window, and opens the editor at a mobile viewport. If Chrome is already installed, setting the environment variable `BROWSER_CHANNEL=chrome` uses it for the browser test.

## Code0 development activities

During review, the local indexer bundled with the installed Frigga Code0 VS Code extension (version 2.3.9) was run directly on the application source from the initial commit. It cataloged 22 files, 22 symbols and four Express routes. The three activities below used that static catalog. The runtime evidence comes from the application's own tests.

### 1. Trace a reschedule from React to MongoDB

Code0's HTTP call catalog located the `/api/windows` path in `client/WindowDialog.jsx`. Its route catalog located `PUT /api/windows/:id` in `server/app.js`. Reading those two locations showed how the dialog appends the record ID and the server saves the new time. The browser test now reschedules **Gateway traffic shift**, reloads the page, checks the displayed **15:00–16:00 UTC** interval and independently reads the MongoDB document. Both the displayed time and the stored start timestamp matched the edit. [Browser test](tests/browser.js)

### 2. Check the exact minute a conflict clears

Code0's import graph linked the calendar API to `shared/calendar.js`, and its symbol index located `collisions` on line 22 of the reviewed commit. The function stops comparing a pair when the later window starts at or after the earlier window's end. The seeded API test confirmed one shared-service conflict from **14:30 to 15:00 UTC**. In Chrome, moving the traffic shift to **15:00** cleared the conflict, including after a reload. [Conflict calculation](shared/calendar.js) · [API tests](tests/api.test.js)

### 3. Test whether an edit can overwrite a cancellation

Code0 indexed the edit and cancellation routes in the same file and located the nested `update` function. Inspecting both handlers showed that they share a MongoDB filter requiring the current version and an active window. The concurrent-edit test returned one HTTP 200 and one HTTP 409. A new regression test then attempted to edit an already cancelled window using its **latest** version. The API returned 409, and a direct database read confirmed that the owner, version and cancellation flag were preserved. [Update handler](server/app.js) · [Regression test](tests/api.test.js)

One catalog entry needed independent checking. Code0 classified the validation message “Select at least one service from the catalog” as a database read. Reading `server/validation.js` showed that it throws an HTTP 400 error. The database assertions above check the real MongoDB collection directly.

## Scope and limitations

Windowline is a single-workspace demonstration intended for local use. Anyone with access to the running app can edit all windows. The service catalog is fixed, and the calendar uses UTC throughout. Conflicts are advisory so teams can record and discuss overlapping plans. Updates appear on reload, week navigation or a local save. Pairwise comparison can take quadratic time in a week with many simultaneous changes. The app has no integration with infrastructure and does not execute maintenance operations.
