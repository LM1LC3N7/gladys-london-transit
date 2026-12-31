# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [0.1.5] - 2026-12-31

### Fixed

- A short failure of the LTC empties the devices and loses events less often. They show 999 or "Unknown"
  after about 3 minutes, three failed reads in a row at least; it was after three failed reads, one
  minute when the refresh interval is 30 seconds. "Departure approaching" forgets the thresholds crossed
  meanwhile only after 5 minutes without a good read.
- "Line status changed" starts, once, for a line that went down or came back while the source was not
  answering, or while its alerts were too old, at the first good read. Such an event was lost after
  three failed reads, or as soon as the alerts were too old.
- A vehicle that left while the reads were failing is not announced any more when they work again.
- States that Gladys does not accept, for instance while it restarts, no longer count as a failure of
  the source.

## [0.1.4] - 2026-12-31

### Fixed

- The lines and directions given with a stop, by the stop search and in the suggestions, could be missing
  or incomplete next to a busy stop, for instance at 2060 (White Oaks Mall Stop 3): Transitous also
  answered for the stops around it, whose departures filled the list. Only the stop itself is asked now.
  The departure times of your devices come from the real time and do not change; the number of requests
  does not either.

## [0.1.3] - 2026-12-31

### Fixed

- Requests that fail together count as one failure (configuration saves during an outage):
  each one doubled the pause of the source, up to 6 hours without data after a
  short outage. A good answer already on its way does not lift the pause any
  more; it puts the count of failures back to one.
- "Departure approaching" trigger: it fires once per departure and threshold. It could start a scene several
  times for one bus when the estimate went back and forth around the threshold (6, 5, 6, 5 minutes).
  An outage or a changed configuration does not announce the same bus again.
- The same trigger: a bus missing from one refresh, just when it crosses the threshold, now fires at
  the next one.
- The same trigger: a bus calling at two quays of a station that share one stop code, less than 10
  minutes apart, is announced once. A loop back at the stop later is announced again.
- The same trigger: when the feed does not number the calls of a trip, both passages of a loop are
  announced.
- The same trigger: a bus missing from the board, then back on it just after its departure, is not
  announced any more.

### Security

- `ws` 8.23.4 in the lock (GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr,
  GHSA-8862-65x6-997w, GHSA-25qv-j4h4-x525);
  the development tools updated there too (`npm audit`: 0).

## [0.1.2] - 2026-12-10

### Fixed

- Line status widget: the title showed "[object Object]".

## [0.1.1] - 2026-12-10

### Added

- First version, derived from gladys-mississauga-transit (the code base shared
  with gladys-stm, gladys-ttc and the other Canadian networks).
- Next departures of every London Transit stop (London, Ontario), in real time, without
  any key or account (LTC GTFS-Realtime TripUpdates).
- Status of the six Express routes (90 to 95), from the LTC service
  alerts, read from their JSON form (the protobuf file was found 18 hours
  old while the JSON one was fresh).
- A service alert naming a stop of an Express route (stop closed, moved, detour)
  is a notice of the route, never a disruption; its message is the alert
  description, on one line, when the title is a generic word ("STOP
  CLOSURE", "DETOUR").
- The closest stops suggested from the house location; stop search by name
  or number, in the stop list shipped with the image; stop names without the
  "- #1234" LTC appends.
- Devices, widgets and texts say "London" ("London – King at Richmond EB"), never "LTC": the data terms exclude the operator's names and marks.
- A line message joins several alerts with " · "; an alerts header dated in the future is as untrusted as an old one; a numeric `route_id` is read.
- Dashboard widgets, scene triggers and scene actions.
- A pause per source after a 429, a 5xx or no answer (1 minute doubling up to
  6 hours, `Retry-After` kept), saved in `/data`; bounded response bodies; the
  configuration read again on `connected` until Gladys answers.

[Unreleased]: https://github.com/LM1LC3N7/gladys-london-transit/compare/v0.1.5...HEAD
[0.1.5]: https://github.com/LM1LC3N7/gladys-london-transit/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/LM1LC3N7/gladys-london-transit/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/LM1LC3N7/gladys-london-transit/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/LM1LC3N7/gladys-london-transit/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/LM1LC3N7/gladys-london-transit/releases/tag/v0.1.1
