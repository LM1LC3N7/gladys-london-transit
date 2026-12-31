# TODO

## Decisions

- **Outage** (2026-12-31, from gladys-edmonton-transit): 3 failed reads in a row
  and 170 s since the first; the approaches are forgotten after 5 min of
  failures. The pauses of `src/api/http.js` (1, 2, 4… min after a 429 or a 5xx)
  make a failure of 4 min last about 7 min here: some thresholds are still lost
  then.
- **"Departure approaching" (2026-12-31)**: `src/scenes/triggers.js` follows a
  passage: one run, its calls less than 10 minutes apart when the code covers
  several stops. The memory is lost at a restart. An event Gladys refuses is not
  sent again. The recorded feed (2026-12-31) numbers every call
  (`stop_sequence`), always the same way.
- **Version 0.1.0** set by hand in package.json, the lock, the manifest and
  `docker_image` (first release; the Release workflow takes over after). No
  test pins it (`test/release.test.js` only checks that the four agree).
- **Base**: gladys-mississauga-transit (the neighbour named by the lot,
  published and reviewed APPROVED at lot 30, r1 fixes in: monotonic age of
  the readings, line message bounded to 500 characters, headsign cut to 200),
  copied whole: `src/app.js` tested outside `index.js`,
  `src/devices/outage.js`, empty / headerless / stale alerts never "Normal",
  growing pause per source after 429/5xx (`Retry-After` kept), bounded
  bodies, monotonic clock, category `transport`, 30 s floor. Only
  `src/network.js`, `gtfs/`, the texts, the tests' landmarks and the
  additions below differ.
- **Access and terms re-checked 2026-12-10**: the LTC Open Data page
  (`londontransit.ca/open-data/`) lists the static GTFS and the GTFS-RT
  TripUpdates, Alerts and VehiclePositions (`.pb` and `.json`), all 200
  without key, account or form. "LTC's Open Data – Terms of Use" read in
  full: worldwide, royalty-free, perpetual, non-exclusive licence to copy,
  modify, publish, translate, distribute, commercial use included;
  acknowledgement optional (done anyway: link to the terms and to the Open
  Data page in the docs, the README, THIRD_PARTY_NOTICES.md and the manifest);
  exempted: the names, crests, logos and official marks of London Transit;
  no suggestion of official status or endorsement; "as is". Not revocable
  (unlike MiWay's).
- **Plain HTTP for the real time**: `gtfs.ltconline.ca` resets TLS on port
  443 (2026-12-10); the feeds are public and no secret or personal data
  travels (the request carries only the User-Agent). The static GTFS is
  HTTPS. Said in the docs.
- **Alerts from `Alerts.json`, not `Alerts.pb`**: the `.pb` was 18 hours old
  (header and Last-Modified 2026-12-09 07:15, 48 alerts) while the `.json`
  was rebuilt with the TripUpdates (49 alerts). Reading the `.pb` would have
  made every Express route `Unknown` (header > 10 min) most of the day.
  `decodeAlertsJson` maps the JSON to the decoder's shape (strict integers,
  empty strings = unset, own-property reads only, 2,000 entities at most);
  the same `readAlertsFeed` checks follow (empty body, no header timestamp,
  stale header → `Unknown`).
- **Stop-level alerts are notices** (`stopAlertsAsNotices`): every LTC alert
  names a route AND a stop, detours included. With the sisters' rule (only
  route-wide alerts count) the Express device would read `Normal` during a
  detour of the 94. An alert on a stop of a route is a notice, never a
  disruption (a stop closed with effect NO_SERVICE is not a route out of
  service); a route-wide alert of the same route still wins.
- **Alert texts**: generic capital titles ("STOP CLOSURE", "DETOUR", "STOP
  LOCATION UPDATE", "SERVICE NOTICE") give way to the description, flattened
  to one line (CR LF in the feed), cut to 2,000 characters before any regex,
  then to 500 at a word as in the sisters. A generic title without
  description is tidied ("Service Notice").
- **No logo, cover without logo**: the terms exclude the names, crests,
  logos and official marks of London Transit; the cover is the generated bus
  card of the sisters, in colours of its own (slate and orange, not LTC's
  blue and green). Trademark notice ("LTC and London Transit are names and
  marks of the London Transit Commission; unofficial, not affiliated nor
  endorsed") in README, docs/en.md, docs/fr.md and THIRD_PARTY_NOTICES.md.
- **Name** "London Ontario Transit" in the store (22 characters):
  descriptive, and tells it apart from London (UK). No displayed name carries
  "LTC" (the terms exclude the names and marks): device prefix "London – ",
  `NETWORK.operator` "London", manifest, widgets and labels in "London"
  (r1, I1; a test forbids it). "LTC" stays only in the trademark notice and
  the data attribution, where it names the source.
- **Repository name** `gladys-london-transit` kept (r1 M6, decision of the
  orchestrator): a city name plus a generic word, like
  gladys-york-region-transit.
- **Lines device** "London – Express": the six Express routes, ids `90` to `95`
  (forever; route_id equals the short name). Named "90 Express"… without the
  corridor names, which the GTFS does not carry (route_long_name is "Route
  90").
- **Stop codes**: 1 to 4 digits, never padded (`stopCodeDigits: null`); the
  code on the sign is not the stop_id of the feeds, the table maps them.
  Names lose the " - #1234" LTC appends.
- **Landmarks** (tests, docs): King at Richmond EB 1086, Masonville Place
  Stop #4 1143 (90 Express), Natural Science 1222 (the test house).
- **Tests**: no real response is committed; fixtures are synthetic
  (`test/helpers/gtfsRealtimeEncoder.js`, `alertsFeed` writes the LTC JSON
  shape). The live feeds were read from the VM once (results in CLAUDE.md
  "Data sources").
- **Workflows**: the template's `.github/` is kept as created; nothing
  changed by hand.
- **Dockerfile**: the neighbour's (copies `gtfs/`, `LICENSE` and
  `THIRD_PARTY_NOTICES.md`).
- **No `keywords`** in the manifest; `countries: ["CA"]` with
  `gladys_version: ">=5.3.0"`.

## Open questions for Louis

- None.

## Next

- Mutants: the 32 of `scripts/mutants.json` killed on 2026-12-10 (MiWay's
  padding and headsign mutants removed, 12 LTC ones added: JSON decoder, stop
  notices, alert texts, stop names). Dropped as equivalent here: "a typed code
  not canonicalized" (LTC codes are never padded, the canonical code is the
  trimmed one) and a `noticed.delete` guard in `parseAlerts` (the worst status
  wins anyway; the guard was removed). Run them again after a change of a
  guard.
- Check a route-wide LTC alert (no stop) when one comes: none on 2026-12-10.
- If LTC fixes `Alerts.pb`, consider going back to it (smaller).
- Review r2 minors of the neighbour still open here too: scene doc note that
  999 also means outage, live next-retry delay, bilingual error for a cut
  body, frozen TripUpdates header (> 10 min) treated as stale, Express alerts
  at stop level (done here by `stopAlertsAsNotices`).

## Next patch

Next patch (review r2 minors): pin the 5-minute future-header tolerance with +4 min / +6 min tests; document the future-header rule in docs/en.md and docs/fr.md.

Next patch: retry once an event Gladys refuses (rule 3 of _lots/lot33/regle-scenes.md); a restart forgets the thresholds already sent

Next patch: say in the docs (EN, FR) that after an outage a threshold may start late, and advise {{minutes}} in the message
