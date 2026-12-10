// -----------------------------------------------------------------------------
// Payloads shared by the suites. The Transitous ones follow
// api.transitous.org (trimmed to the fields the integration reads); the
// alerts are the GTFS-Realtime message in its JSON form, as LTC serves
// Alert/Alerts.json (src/network.js says why not the .pb).
//
// Stops are network landmarks of the stop table (gtfs/stops.json). The stop
// code (on the sign) is not the stop_id (in the feeds):
//   1086   King at Richmond EB         KINGRICH
//   1144   Masonville Place Stop #5    MASOSTO5
//   1143   Masonville Place Stop #4    MASOSTO4   (Express 90 calls there)
//   1142   Masonville Place Stop #3    MASOSTO3
//   1222   Natural Science             NATSCI
// The routes the tests make call there (17, 2, 3, 34, 90, 93…) are synthetic:
// the real feed writes the routes under 10 with a leading zero ("02" is the
// 2). The Express routes of the lines device are 90 to 95.
// -----------------------------------------------------------------------------

import { NETWORK } from '../../src/network.js';

// --- Service alerts ------------------------------------------------------------

/** The route_id of a line of NETWORK.lines. */
export const routeOf = (lineId) => NETWORK.lines.find((line) => line.id === lineId).routeIds[0];

/** An alert about a whole route (no stop named). */
export function lineAlert(lineId, text = '90 Express: detour on Wellington Rd.', extra = {}) {
  return {
    effect: 1, // NO_SERVICE
    severity: 3,
    informedEntities: [{ agencyId: '1', routeId: routeOf(lineId) }],
    headerText: [{ text, language: 'en' }],
    ...extra,
  };
}

/** A TranslatedString in JSON. */
const translated = (list = []) => ({
  translation: list.map(({ text, language }) => ({ text, language: language ?? null })),
});

/**
 * An alerts feed, as the JSON text LTC serves. Dated now by default: a feed
 * older than 10 minutes makes every line unknown (src/api/lines.js). The
 * alerts are given in the decoded shape (camelCase), written snake_case.
 */
export function alertsFeed(alerts = [], timestamp = Math.floor(Date.now() / 1000)) {
  return JSON.stringify({
    header: { gtfs_realtime_version: '2.0', incrementality: 0, timestamp },
    entity: alerts.map((alert, index) => ({
      id: `alert-${index}`,
      is_deleted: false,
      trip_update: null,
      vehicle: null,
      alert: {
        active_period: (alert.activePeriods ?? []).map(({ start, end }) => ({ start, end })),
        informed_entity: (alert.informedEntities ?? []).map((entity) => ({
          agency_id: entity.agencyId ?? '',
          route_id: entity.routeId ?? '',
          route_type: 0,
          trip: null,
          stop_id: entity.stopId ?? '',
          direction_id: 0,
        })),
        cause: alert.cause ?? 1,
        effect: alert.effect ?? 8,
        url: null,
        header_text: translated(alert.headerText),
        description_text: translated(alert.descriptionText),
        severity_level: alert.severity ?? 1,
      },
    })),
  });
}

// --- Transitous ---------------------------------------------------------------

/**
 * /v5/stoptimes for one stop: departures `minutes` from `now` (ms). The
 * default route is the 17, leaving from King at Richmond EB.
 */
export function stopTimesPayload(now, entries) {
  const iso = (ms) => new Date(ms).toISOString();
  const prefix = NETWORK.transitousPrefix;
  return {
    stopTimes: entries.map(
      (
        {
          minutes,
          routeId = '17',
          shortName = '17',
          headsign = 'Downtown',
          stopId = 'KINGRICH',
          delayMinutes = 0,
          cancelled = false,
          realTime = false,
          pickupType = 'NORMAL',
        },
        index,
      ) => ({
        place: {
          name: 'King at Richmond EB',
          stopId: `${prefix}${stopId}`,
          departure: iso(now + (minutes + delayMinutes) * 60_000),
          scheduledDeparture: iso(now + minutes * 60_000),
          pickupType,
        },
        realTime,
        headsign,
        tripId: `20261011_04:31_${prefix}T${index}`,
        routeId: `${prefix}${routeId}`,
        routeShortName: shortName,
        cancelled,
        tripCancelled: false,
      }),
    ),
  };
}
