# Third-party notices

London Ontario Transit for Gladys (gladys-london-transit)
Copyright 2026 the gladys-london-transit contributors, Apache License 2.0
(see LICENSE).

## Code

This product includes software adapted from:

- gladys-transport-commun-lyonnais
  (https://github.com/prohand/gladys-transport-commun-lyonnais), licensed
  under the Apache License 2.0: src/devices/pollSchedule.js, stateCache.js,
  readings.js, featureRange.js, publish.js, refreshLoop.js, and the
  structure of index.js, src/devices/index.js, src/scenes/ and src/widgets/.
- integration-template-js
  (https://github.com/GladysAssistant/integration-template-js), licensed
  under the Apache License 2.0: the GitHub workflows, the release script, the
  Dockerfile and the lint configuration.
- gladys-mississauga-transit
  (https://github.com/LM1LC3N7/gladys-mississauga-transit),
  gladys-york-region-transit, gladys-stm and their sister integrations,
  licensed under the Apache License 2.0: the rest of the code.

The only runtime dependency, @gladysassistant/integration-sdk, is licensed
under the Apache License 2.0.

## Data

This product includes data derived from the LTC static GTFS
(gtfs/stops.json, gtfs/routes.json), available from London Transit under
LTC's Open Data – Terms of Use:
https://www.londontransit.ca/open-data/ltcs-open-data-terms-of-use/

These data sets are available from LTC under these Terms of Use; see LTC's
Open Data web page: https://www.londontransit.ca/open-data/

The data are provided "as is", without warranty. Their use here does not
suggest any official status, nor that London Transit endorses this software.
No name, crest, logo or other official mark of London Transit is used beyond
naming the source of the data.

Data sources (not distributed with this software), listed on the LTC Open
Data page:

- LTC static GTFS (https://www.londontransit.ca/gtfsfeed/google_transit.zip);
- LTC GTFS-Realtime trip updates and service alerts
  (http://gtfs.ltconline.ca/TripUpdate/TripUpdates.pb,
  http://gtfs.ltconline.ca/Alert/Alerts.json), under the same terms;
- Transitous (https://transitous.org/sources/), community routing service
  built on the LTC timetables and OpenStreetMap (© OpenStreetMap
  contributors, ODbL).

## Trademarks

LTC and London Transit are names and marks of the London Transit Commission;
this integration is unofficial, not affiliated with nor endorsed by London
Transit.
