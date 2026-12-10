# London Ontario Transit (LTC) for Gladys

External integration for [Gladys Assistant](https://gladysassistant.com) that
brings London Transit (LTC), the bus service of London (Ontario), into your
smart home:

- **next LTC bus departures in real time** for every stop;
- **status of the LTC Express routes** (90 to 95), from the LTC service
  alerts.

**Nothing to configure, no key, no account:** the integration reads the
location of the house from Gladys and offers the closest stops in the
Discover tab, named the way people know them ("LTC – Natural Science (102 →
Downtown via Richmond)").

**Unofficial**: not affiliated with, nor endorsed by, London Transit. LTC and
London Transit are names and marks of the London Transit Commission; no LTC
logo is used (LTC's Open Data Terms of Use grant no right to its names,
crests, logos or official marks). Data available from LTC under
[LTC's Open Data – Terms of Use](https://www.londontransit.ca/open-data/ltcs-open-data-terms-of-use/)
([LTC Open Data](https://www.londontransit.ca/open-data/)).

User documentation: [français](docs/fr.md) · [English](docs/en.md).

## What you get in Gladys

| Kind                  | Content                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------- |
| Devices               | one per stop (minutes to wait, route, summary), one for Express (status + message per route) |
| Dashboard widgets     | departures board, Express route status                                                       |
| Scene triggers        | departure approaching (1–15 min), route disrupted / restored / notice                        |
| Scene actions         | read the next departures of a stop, read the status of an Express route                      |
| Configuration buttons | find a stop by name                                                                          |

Requires Gladys **5.3.0** or later.

## How it works

- **The stop table** (`gtfs/stops.json`, `gtfs/routes.json`) is generated
  from the LTC static GTFS (`www.londontransit.ca/gtfsfeed/google_transit.zip`)
  by `npm run update-stops` and ships with the image. It answers the stop
  search and the "near my home" suggestions without any request. The stop
  code (on the sign, "1086") is not the stop_id of the feeds ("KINGRICH"):
  the table maps one to the other. Temporary stops have no code and are left
  out.
- **Departures**: the LTC GTFS-Realtime TripUpdates
  (`gtfs.ltconline.ca/TripUpdate/TripUpdates.pb`, open, no key, plain HTTP
  only), read once a minute for every watched stop at once (never under 30 s;
  LTC rebuilds it about every 10 s). Same stop, trip and route ids as the
  static GTFS.
- **Express route status**: the LTC GTFS-Realtime service alerts, read from
  `gtfs.ltconline.ca/Alert/Alerts.json` every 2 minutes. On 2026-12-10 the
  protobuf `Alerts.pb` was 18 hours old (an alert missing) while the JSON one
  was rebuilt with the TripUpdates. A header older than 10 minutes makes
  every route `Unknown`. LTC names a stop in nearly every alert, detours
  included: an alert naming a stop of a route is a notice of that route,
  never a disruption.
- **Directions and stop descriptions**: [Transitous](https://transitous.org/sources/).
- **Politeness**: a User-Agent naming the integration, one read of each feed
  per interval whatever the number of stops, bodies bounded (8 MB), and a
  pause per source after a 429, a 5xx or no answer (1 minute doubling up to
  6 hours, `Retry-After` kept), saved in `/data/pauses.json`.

## Development

```bash
npm install
npm test               # node --test, no network access
npm run lint           # ESLint
npm run format:check   # Prettier, as the CI runs it
npm run update-stops   # regenerate gtfs/ from the LTC static GTFS
node scripts/mutants.mjs   # the mutants of scripts/mutants.json, each must fail a test
npx github:GladysAssistant/integration-store .   # store admission checks
```

The project follows the official
[integration template](https://github.com/GladysAssistant/integration-template-js):
Node 22+, ES modules, the Gladys SDK as the only runtime dependency, a Docker
image published to GHCR by the Release workflow. It shares its code with
[gladys-mississauga-transit](https://github.com/LM1LC3N7/gladys-mississauga-transit),
[gladys-york-region-transit](https://github.com/LM1LC3N7/gladys-york-region-transit),
[gladys-stm](https://github.com/LM1LC3N7/gladys-stm),
[gladys-ttc](https://github.com/LM1LC3N7/gladys-ttc) and the other Canadian
networks: the network lives in `src/network.js`. See [CLAUDE.md](CLAUDE.md)
for the architecture and the conventions.

### Publishing a version

1. In GitHub: **Actions → Release → Run workflow**. It bumps the version
   everywhere, rolls the changelog, tags, builds the multi-arch image
   (`linux/amd64`, `linux/arm64`) and creates the GitHub Release.
2. The first time only: make the GHCR package **public**
   (`github.com/LM1LC3N7/gladys-london-transit/pkgs/container/gladys-london-transit`
   → Package settings → Change visibility). The store refuses an image it
   cannot pull.
3. Add the topic `gladys-assistant-integration` to the repository: the store
   indexer picks the integration up within the hour.

## Data and licences

- Stop list, real time and alerts: data available from London Transit under
  [LTC's Open Data – Terms of Use](https://www.londontransit.ca/open-data/ltcs-open-data-terms-of-use/)
  (worldwide, royalty-free, perpetual, non-exclusive licence to copy, modify,
  publish and distribute for any lawful purpose, commercial included;
  acknowledgement optional but encouraged; no right to the names, crests,
  logos or official marks of London Transit; no endorsement implied; provided
  "as is"). Feeds listed on the [LTC Open Data](https://www.londontransit.ca/open-data/)
  page.
- Directions and stop descriptions: [Transitous](https://transitous.org/sources/)
  (free community service; the integration sends a User-Agent naming it and
  caches every description for a day).
- Code: Apache License 2.0. Parts of `src/devices/` are adapted from
  [prohand/gladys-transport-commun-lyonnais](https://github.com/prohand/gladys-transport-commun-lyonnais)
  (Apache-2.0), see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
