// -----------------------------------------------------------------------------
// The transit network this integration serves: London Transit (LTC), the bus
// service of London (Ontario), with its Express routes.
//
// Everything that names the operator, its feeds or its lines lives here, so
// the rest of the code reads "the network", "the bike share", "the lines" —
// and the sister integrations (TransLink, OC Transpo, RTC Québec, TTC,
// Calgary Transit, ETS Edmonton, YRT, MiWay) differ from this one by this
// file, their gtfs/ folder and their texts, not by their logic.
// -----------------------------------------------------------------------------

/**
 * The LTC real-time server: open GTFS-Realtime feeds, no key. It answers in
 * plain HTTP only (port 443 resets the connection, checked 2026-12-10): the
 * data is public, nothing secret travels.
 */
const FEEDS = 'http://gtfs.ltconline.ca';

/** Words of the stop names that stay in capitals once tidied. */
const ACRONYMS = new Set(['LHSC', 'UWO', 'CPR', 'CNR', 'EB', 'WB', 'NB', 'SB', 'II', 'III']);

/**
 * A name of the feed, written in capitals ("YONGE / ELGIN MILLS"), as riders
 * read it on the signs: "Yonge / Elgin Mills". A name already in mixed
 * case is kept.
 * @param {string} text
 */
export function tidyName(text) {
  const value = String(text ?? '').trim();
  if (/[a-z]/.test(value)) return value;
  return value
    .toLowerCase()
    .replace(/(^|[\s/(&-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase())
    .replace(/\b\p{L}+\b/gu, (word) =>
      ACRONYMS.has(word.toUpperCase()) ? word.toUpperCase() : word,
    );
}

/**
 * LTC stop names end with the stop number ("Adelaide at Ada NB - #20"); the
 * device shows the number apart, the name goes without it.
 * @param {string} text
 */
export function stopNameOf(text) {
  return tidyName(
    String(text ?? '')
      .replace(/\s*-\s*#\s*\d+\s*$/, '')
      .replace(/\s+/g, ' '),
  );
}

/** The longest alert text read before tidying: the message is cut at 500 anyway. */
const MAX_ALERT_TEXT = 2_000;

/**
 * An LTC alert text: lines joined by CR LF ("The following stops will be
 * closed:\r\nBase Line west of Wellington EB\r\n"), read as one line.
 * @param {unknown} text
 */
export function flattenAlertText(text) {
  return String(text ?? '')
    .slice(0, MAX_ALERT_TEXT)
    .replace(/\s+/g, ' ')
    .trim();
}

/** The generic titles LTC gives its alerts: the news is in the description. */
const GENERIC_TITLE =
  /^(STOP CLOSURE|DETOUR|STOP LOCATION UPDATE|SERVICE NOTICE|SERVICE CHANGE|NOTICE)$/i;

export const NETWORK = {
  /** The operator, as riders call it. */
  operator: 'London',
  /** The device names start with it: "London – King at Richmond EB". */
  stopPrefix: 'London – ',
  /** The language of the texts when the user did not choose one. */
  defaultLanguage: 'en',
  /** LTC stop numbers have no fixed length ("20", "1234"): no padding. */
  stopCodeDigits: null,

  /**
   * The static GTFS the stop table (gtfs/stops.json, gtfs/routes.json) is
   * generated from, by `npm run update-stops`: LTC's own archive, listed on
   * its Open Data page, under "LTC's Open Data – Terms of Use" (worldwide,
   * royalty-free, perpetual licence, redistribution allowed).
   */
  gtfs: {
    url: 'https://www.londontransit.ca/gtfsfeed/google_transit.zip',
    // The terms the redistributed stop table stays under; written into gtfs/*.json.
    termsUrl: 'https://www.londontransit.ca/open-data/ltcs-open-data-terms-of-use/',
    // "Adelaide at Ada NB - #20": the number goes, the name stays.
    stopName: (row) => stopNameOf(row.stop_name),
    // Every stop of the feed is an LTC stop; the temporary stops without a
    // stop_code ("Dundas at Florence EB (Temp Stop)") are left out by the
    // table: nothing to type for them.
    keepStop: () => true,
    // Every route is in the TripUpdates.
    scheduleOnlyRoutes: [],
    // The short names are the numbers riders read, without the leading zero
    // ("01" is the 1): the generic label does it.
    routeLabel: () => null,
  },

  /** Transitous ids are the GTFS ids behind this prefix: `ca-on-London-Transit_ADELADA1`. */
  transitousPrefix: 'ca-on-London-Transit_',

  /**
   * The LTC real time, open: no key, no account. The GTFS-Realtime
   * TripUpdates cover every route with the stop_ids, trip_ids and route_ids
   * of the static GTFS.
   *
   * The service alerts are read from `Alerts.json`, not `Alerts.pb`: on
   * 2026-12-10 the protobuf file was 18 hours old (header and Last-Modified of
   * the evening before, one alert missing) while the JSON one, the same
   * GTFS-Realtime message in JSON, was rebuilt with the TripUpdates. The
   * staleness check of the header applies to the JSON the same way.
   */
  realtime: {
    keyless: true,
    keyLabel: null,
    portal: 'https://www.londontransit.ca/open-data/',
    tripUpdatesUrl: `${FEEDS}/TripUpdate/TripUpdates.pb`,
    alertsUrl: `${FEEDS}/Alert/Alerts.json`,
    alertsFormat: 'json',
    /**
     * Every LTC alert names a route AND a stop, a detour included (the stop
     * where it starts): an alert naming a stop of a watched route counts as a
     * notice for the route, never as a disruption (a closed stop is not a
     * route out of service).
     */
    stopAlertsAsNotices: true,
    /**
     * The request of one feed: nothing to add.
     * @param {string} url
     */
    authorize: (url) => ({ url, headers: {} }),
    /**
     * LTC titles its alerts with a generic word in capitals ("STOP CLOSURE",
     * "DETOUR") and writes what happens in the description, in lines: a
     * generic title gives way to the description, flattened to one line. Any
     * other title, or a generic one without description, is kept (in
     * capitals tidied).
     * @param {{ timestamp: number, alerts: object[] }} feed
     */
    tidyAlerts: (feed) => ({
      ...feed,
      alerts: feed.alerts.map((alert) => {
        const titles = alert.headerText ?? [];
        const generic =
          titles.length > 0 &&
          titles.every((entry) => GENERIC_TITLE.test(String(entry?.text ?? '').trim()));
        const description = (alert.descriptionText ?? [])
          .map((entry) => ({ ...entry, text: flattenAlertText(entry?.text) }))
          .filter((entry) => entry.text);
        if (generic && description.length > 0) return { ...alert, headerText: description };
        return {
          ...alert,
          headerText: titles.map((entry) => ({
            ...entry,
            text: flattenAlertText(generic ? tidyName(entry?.text) : entry?.text),
          })),
        };
      }),
    }),
  },

  /**
   * The LTC Express routes whose alerts make the "lines" device. `routeIds`
   * are the GTFS route_id values. The `id` keys are forever: Gladys keys the
   * features, the history and the scenes on them.
   */
  lines: ['90', '91', '92', '93', '94', '95'].map((id) => ({
    id,
    routeIds: [id],
    name: { en: `${id} Express`, fr: `${id} Express` },
  })),
  /** "Express" in the device and widget names. */
  linesName: { en: 'Express', fr: 'Express' },

  /** LTC has no docked bike share of its own. */
  bike: null,

  /** The search example of the "Find a stop" answers: a network landmark. */
  examples: { search: 'Masonville' },
};
