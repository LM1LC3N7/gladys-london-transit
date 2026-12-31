# CLAUDE.md

Guidance for Claude Code (and any other contributor) working in this repository.

## What this project is

An **external Gladys Assistant integration** for London Transit (LTC), the
bus service of London (Ontario). It runs as a Docker container next to a
Gladys instance, talks to Gladys through the official SDK
(`@gladysassistant/integration-sdk`, v0.16), and publishes **read-only**
devices: one per watched stop, one for the status of the six LTC Express
routes (90, 91, 92, 93, 94, 95).

Unofficial: not affiliated with nor endorsed by London Transit. Data: the LTC
static GTFS (shipped as a stop table in `gtfs/`), the LTC GTFS-Realtime
TripUpdates and service alerts (keyless), under LTC's Open Data – Terms of
Use, and Transitous (directions, stop descriptions). **No key anywhere. No
LTC logo** (the terms grant no right to its names, crests, logos or official
marks; see TODO.md "Decisions").

**Inactive shared code.** LTC has no docked bike share (`NETWORK.bike` is
null): `src/api/bikes.js` and `src/devices/bikeStation.js` stay, unused, to
keep the code identical to the sister repositories, and so do the `stopFeed`
and `lineAlerts` paths of the TTC, the `scheduleOnly` timetable path (no LTC
route is left out of the real time), the `stopCodeDigits` padding and the
`tidyHeadsign` hook of MiWay. `NETWORK.realtime.keyless` hides every key
setting, button and message.

**Design goal: usable by somebody who is not technical.** Nothing to type to
start: the house location (`location: true`) gives the suggested stops, there
is no key, and the connection status line (`src/status.js`) says what to do
next. Keep it that way: every new setting needs a default that works, and
every failure a message that says what to do.

**Sister integrations.** `gladys-translink` (Vancouver), `gladys-octranspo`
(Ottawa), `gladys-rtc-quebec` (Québec), `gladys-ttc` (Toronto),
`gladys-calgary-transit` (Calgary), `gladys-edmonton-transit` (Edmonton),
`gladys-york-region-transit` (York Region), `gladys-mississauga-transit`
(MiWay) and this one share this code base, derived from `gladys-stm`
(Montréal). Everything that names the network lives in `src/network.js`, its
data in `gtfs/`, its texts in the manifest and the docs. Added here, for the
sisters too: `NETWORK.realtime.alertsFormat: 'json'` (alerts read from the
GTFS-Realtime JSON form, `decodeAlertsJson` in `src/api/gtfsRealtime.js`,
same checks as the protobuf: empty, no header timestamp, stale) and
`NETWORK.realtime.stopAlertsAsNotices` (an alert naming a stop of a line is
a notice of the line, never a disruption).

## Commands

```bash
npm ci
npm test               # node --test --test-timeout=60000, no network access
npm run lint           # eslint
npm run format         # prettier --write .
npm run format:check   # what CI checks
npm run update-stops   # regenerate gtfs/ from the LTC static GTFS (network)
node scripts/mutants.mjs   # mutants of scripts/mutants.json: each must fail the suite
npx github:GladysAssistant/integration-store .   # store admission checks
```

Run `npm test`, `npm run lint` and `npm run format:check` before every commit:
CI (`.github/workflows/ci.yml`) runs the three. The CI minutes are counted:
batch the pushes (one push a day at most, unless asked otherwise).

## Layout

```
index.js                      builds the SDK object, starts src/app.js
src/app.js                    SDK wiring: handlers, lifecycle, status (tested on a fake Gladys)
src/network.js                the network: operator, feeds, key, lines, bike share
src/config.js                 defaults, type coercion, watch-list mini-syntax, request estimate
src/configLoader.js           getConfig() on `connected`, tried again until it answers
src/api/http.js               fetch with timeout, User-Agent, pause per source (/data), bounded bodies
src/api/stops.js              the stop table (gtfs/): code → stop_ids, search, nearby, route labels
src/api/gtfsRealtime.js       minimal GTFS-Realtime decoder (watched stops only; alerts)
src/api/realtime.js           operator feeds (key or open): departures, feed caches, errors
src/api/lines.js              line status from the service alerts (GTFS-RT or translated JSON)
src/api/bikes.js              bike share GBFS client, per-cycle cache, station search
src/api/transitous.js         Transitous: departures of a stop code, descriptions
src/status.js                 the connection status line: what the user must do next
src/devices/index.js          device registry (typed + suggested + created) + manifest actions
src/devices/suggestions.js    the stops and bike stations closest to the house
src/devices/stop.js           one device per watched stop
src/devices/lineStatus.js     the line status device
src/devices/bikeStation.js    one device per watched bike station
src/devices/pollSchedule.js   drops the poll ticks inside the configured interval
src/devices/stateCache.js     drops the states that did not move since the last read
src/devices/publish.js        publishes only to the features the created device has
src/devices/readings.js       last reading per device, shared with the widgets
src/devices/refreshLoop.js    the container's own ticker over the created devices
src/devices/outage.js         3 failed reads and 3 min: unknown states, status line
src/scenes/triggers.js        scene events, computed between two polls of a device
src/scenes/actions.js         scene actions: a fresh read handed to the scene
src/widgets/index.js          dashboard widgets
scripts/update-stops.mjs      generates gtfs/ from the static GTFS (ZIP + CSV, no dependency)
gtfs/                         the stop table, shipped with the image
test/                         node:test suites; helpers: fake SDK, fetch stub, GTFS-RT encoder, fixtures
docs/en.md, docs/fr.md        user documentation (re-hosted by Gladys)
gladys-assistant-integration.json   the store manifest
```

Keep the separation: `index.js` holds no transit logic, `src/api/` only reads
the sources, `src/devices/` only turns a reading into features, `src/scenes/`
and `src/widgets/` only turn a blueprint's `read` into events, outputs and
cards.

## Data sources: what is known and how

- **Static GTFS**: `www.londontransit.ca/gtfsfeed/google_transit.zip`
  (4.8 MB), listed on `londontransit.ca/open-data/`. Checked on the GTFS of
  2026-11 ("2026 November_20261111", valid 2026-11-29 to 2027-02-06): 1,947
  stops, 1,941 with a `stop_code` of 1 to 4 digits ("20", "1086"), distinct
  from the `stop_id` ("ADELADA1", "KINGRICH"); the 6 without code are
  temporary stops ("… (Temp Stop)", ids `T…`), left out by the table. Names
  end with " - #<code>", dropped by `stopNameOf`; double spaces are folded.
  No station rows.
- **Routes**: `route_id` equals the short name, with a leading zero under 10
  ("01", "02", "90", "102"); `routeLabel` drops the zero. The Express routes
  are 90 to 95 (one colour, F89D53, in routes.txt; headsigns "Express to …",
  the 93 included in practice).
- **Real time**: `http://gtfs.ltconline.ca/TripUpdate/TripUpdates.pb`,
  keyless, **plain HTTP only** (port 443 resets the connection, 2026-12-10),
  `Content-Type: file/download`, 0.8 MB, rebuilt about every 10 s
  (Last-Modified 01:45:05, 01:45:15, 01:45:25 on 2026-12-10). Same stop_ids,
  trip_ids and route_ids as the static GTFS (2026-12-10: 12,500 of 12,562
  stop time updates on a stop of the table; the rest on temporary stops).
  VehiclePositions exists, unused. Each feed also exists as `.json`.
- **Line status**: `http://gtfs.ltconline.ca/Alert/Alerts.json`, the
  GTFS-Realtime message in JSON (snake_case: `header.timestamp`,
  `entity[].alert.informed_entity[].route_id`, `header_text.translation[]`,
  `severity_level`…). **Not `Alerts.pb`**: on 2026-12-10 at 01:36 UTC it was
  dated 2026-12-09 07:15 (header and Last-Modified) with 48 alerts, while the
  JSON was dated 01:36 with 49. 49 alerts, all naming a route AND a stop
  (effects 1, 4, 7, 9); titles are generic words in capitals ("STOP
  CLOSURE" 41, "DETOUR" 6, "STOP LOCATION UPDATE", "SERVICE NOTICE"), the
  news is in the description, in lines (CR LF): `NETWORK.realtime.tidyAlerts`
  makes the flattened description the message. Express routes named on
  2026-12-10: 90 (stop closures), 91, 92, 94 (detours), 95.
- **Headsigns** (Transitous, from the static GTFS): "102 → Downtown via
  Richmond", "02 → 2A Argyle Mall via Hale & Trafalgar", "Express to
  Masonville Mall": read as they come, no hook.
- **The decoder** (`src/api/gtfsRealtime.js`) is the sisters' one,
  cross-checked against `gtfs-realtime-bindings` 2.2.0. Re-run such a check
  if you touch the wire-format code. `decodeAlertsJson` is new here.
- **Transitous**: ids are `ca-on-London-Transit_<stop_id>`
  (`ca-on-London-Transit_KINGRICH`), LTC real time included
  (`realTime: true`). Usage policy: open-source non-commercial, User-Agent
  with a contact, stay light — keep the caches.
- **Politeness** (`src/api/http.js`): every request names the integration;
  a 429, a 5xx or no answer pauses that source (origin + path) for 1 minute
  doubling to 6 hours, never shorter than `Retry-After` (capped at 6 h);
  pauses run on the monotonic clock and are saved in `/data/pauses.json`
  dated on the wall clock; bodies are read up to 8 MB (errors 64 KB).
- Requests in flight together that fail together are one failure
  (`failuresInARow`: only a request sent after the last failure adds to the
  count); a good answer already on its way keeps the pause and puts the count back
  to one.
- "Departure approaching" fires once per passage (`passage` of a departure: its
  trip and its call at the stop) and threshold; the thresholds fired survive
  a long outage (5 min) and a configuration change (`forgetSceneReading`), not a
  restart.

## Conventions

- ES modules, Node >= 22, no runtime dependency besides the SDK. Do not add
  one without a strong reason (the 256 MB sandbox is why the GTFS-RT decoder is
  hand-written).
- Prettier decides formatting; ESLint decides the rest.
- Comments explain **why**, in full sentences, in English.
- Every user-visible string in the manifest, actions and widgets is bilingual
  (`{ en, fr }`); text features follow the `language` setting.
- **External ids, feature keys, manifest keys are forever**: Gladys keys the
  devices, their history, the scenes and the dashboards on them. The line ids
  of `src/network.js` (`90`, `91`, `92`, `93`, `94`, `95`) are feature keys.
- **Features follow the core model.** Every feature has a numeric `min` and
  `max` (0/0 for text, `src/devices/featureRange.js`), `read_only` and
  `has_feedback`: Gladys answers HTTP 422 otherwise
  (`test/helpers/coreFeature.js` checks every device kind). Every device
  carries `poll_frequency` and `should_poll: true`: Gladys 5.3 polls them,
  and `src/devices/refreshLoop.js` covers the devices created before.
- **Created devices** are rebuilt from their params (`stop_code`, `routes`,
  `station_id`): never rename those params.
- **Versions belong to the Release workflow**: never edit `version` in
  `package.json` / the manifest, nor the `docker_image` tag, by hand.
- **Changelog**: every user-visible change adds a line under
  `## [Unreleased]` in `CHANGELOG.md`.
- **Never commit a personal stop**: use network landmarks in examples and
  tests (King at Richmond EB = 1086 / KINGRICH, Masonville Place Stop #4 =
  1143 / MASOSTO4 with the 90 Express, Stop #5 = 1144, Natural Science =
  1222 / NATSCI at Western University, the test house).
- Tests never touch the network: `test/helpers/stubFetch.js` routes `fetch`.
  They do read the real `gtfs/` table: a regeneration that drops a landmark
  shows there.

## Roadmap ideas

- Vehicle positions (`gtfs.ltconline.ca/Vehicle/VehiclePositions.pb`), if a
  "where is my bus" feature is wanted.
- Go back to `Alerts.pb` if LTC keeps it as fresh as the JSON one (smaller,
  same decoder as the sisters).
- Ask the Transitous team for an explicit OK before the integration gets many
  users (their policy asks to be contacted for heavy use).
- Screenshots in the user documentation.
