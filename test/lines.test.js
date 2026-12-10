// -----------------------------------------------------------------------------
// The Express route status, from the LTC GTFS-Realtime service alerts (JSON).
// -----------------------------------------------------------------------------

import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyAlert,
  fetchLineStatus,
  boundMessage,
  isActive,
  MAX_MESSAGE,
  LINE_STATUS,
  parseAlerts,
  pickText,
} from '../src/api/lines.js';
import { clearRealtimeCache } from '../src/api/realtime.js';
import { decodeAlertsJson } from '../src/api/gtfsRealtime.js';
import { normalizeConfig } from '../src/config.js';
import { NETWORK } from '../src/network.js';
import { alertsFeed, lineAlert, routeOf } from './helpers/fixtures.js';
import { restoreFetch, stubFetch } from './helpers/stubFetch.js';

const NOW_MS = 1_760_100_000_000;
const NOW = NOW_MS / 1000;
const ALERTS = new URL(NETWORK.realtime.alertsUrl).pathname;

const feedAt = (alerts) => alertsFeed(alerts, NOW);
const statuses = (status) => Object.fromEntries(status.lines.map((line) => [line.id, line.status]));
const read = (alerts, language = 'en') =>
  parseAlerts(decodeAlertsJson(alertsFeed(alerts)), { language, now: NOW_MS });

beforeEach(() => clearRealtimeCache());
afterEach(() => restoreFetch());

test('no alert: every line runs normally', () => {
  const status = read([]);
  assert.ok(status.lines.every((line) => line.status === LINE_STATUS.NORMAL && !line.message));
  assert.deepEqual(
    status.lines.map((line) => line.id),
    NETWORK.lines.map((line) => line.id),
  );
});

test('a line alert disrupts its line only, with its message', () => {
  const status = read([lineAlert('90')], 'fr');
  assert.equal(statuses(status)['90'], LINE_STATUS.DISRUPTED);
  assert.equal(statuses(status)['92'], LINE_STATUS.NORMAL);
  // No French text: the English one rather than nothing.
  assert.equal(
    status.lines.find((line) => line.id === '90').message,
    '90 Express: detour on Wellington Rd.',
  );
});

test('accessibility and future alerts leave the line running', () => {
  const status = read([
    // An elevator: an accessibility issue.
    lineAlert('92', 'Elevator out of service', { effect: 11 }),
    // Next weekend's closure, announced today.
    lineAlert('90', 'Weekend closure', {
      activePeriods: [{ start: NOW + 86_400 * 5, end: NOW + 86_400 * 6 }],
    }),
  ]);
  assert.ok(status.lines.every((line) => line.status === LINE_STATUS.NORMAL));
});

test('an LTC alert naming a stop of the route is a notice, never a disruption', () => {
  // LTC names a stop in every alert, a detour included (where it starts).
  const closed = lineAlert('94', 'Dundas at Egerton EB will be closed.', {
    effect: 1, // NO_SERVICE, at that stop
    severity: 4,
    informedEntities: [{ routeId: routeOf('94'), stopId: 'TEGEDUN2' }],
  });
  const status = read([closed]);
  assert.equal(statuses(status)['94'], LINE_STATUS.NOTICE);
  assert.equal(
    status.lines.find((line) => line.id === '94').message,
    'Dundas at Egerton EB will be closed.',
  );
  assert.equal(statuses(status)['90'], LINE_STATUS.NORMAL);
  // A route-wide alert of the same line still wins over the stop notice.
  const both = read([closed, lineAlert('94', 'No service on route 94.')]);
  assert.equal(statuses(both)['94'], LINE_STATUS.DISRUPTED);
  assert.equal(both.lines.find((line) => line.id === '94').message, 'No service on route 94.');
  // The sisters' rule, kept in the code: a stop alert leaves the line alone.
  const sisters = parseAlerts(decodeAlertsJson(alertsFeed([closed])), {
    language: 'en',
    now: NOW_MS,
    stopAlertsAsNotices: false,
  });
  assert.equal(statuses(sisters)['94'], LINE_STATUS.NORMAL);
});

test('a detour is a notice, the worst status wins, messages of that status only', () => {
  const status = read([
    lineAlert('94', 'Buses run on a modified schedule.', { effect: 6 }),
    lineAlert('92', 'Detour on Adelaide.', { effect: 4 }),
    lineAlert('92', 'No service between Masonville and Victoria Hospital.'),
  ]);
  assert.equal(statuses(status)['94'], LINE_STATUS.NOTICE);
  const express = status.lines.find((line) => line.id === '92');
  assert.equal(express.status, LINE_STATUS.DISRUPTED);
  assert.equal(express.message, 'No service between Masonville and Victoria Hospital.');
});

test('helpers: texts, periods, effects', () => {
  const texts = [
    { text: 'Hello', language: 'en-CA' },
    { text: 'Bonjour', language: 'fr' },
  ];
  assert.equal(pickText(texts, 'fr'), 'Bonjour');
  assert.equal(pickText(texts, 'en'), 'Hello');
  assert.equal(pickText([{ text: 'Only' }], 'fr'), 'Only');
  assert.equal(pickText(undefined, 'fr'), '');
  assert.equal(isActive({ activePeriods: [] }, NOW), true);
  assert.equal(isActive({ activePeriods: [{ start: NOW - 10 }] }, NOW), true);
  assert.equal(isActive({ activePeriods: [{ end: NOW - 10 }] }, NOW), false);
  assert.equal(classifyAlert({ effect: 3 }), LINE_STATUS.DISRUPTED);
  assert.equal(classifyAlert({ effect: 7, severity: 4 }), LINE_STATUS.DISRUPTED);
  assert.equal(classifyAlert({ effect: 7 }), LINE_STATUS.NOTICE);
});

test('an LTC generic title gives way to the description, on one line', async () => {
  const described = (lineId, title, description, stopId) =>
    lineAlert(lineId, title, {
      effect: 4, // DETOUR: a notice
      informedEntities: [{ routeId: routeOf(lineId), ...(stopId ? { stopId } : {}) }],
      descriptionText: description === null ? [] : [{ text: description, language: 'en' }],
    });
  stubFetch({
    [ALERTS]: feedAt([
      described(
        '94',
        'DETOUR',
        'Route 94 Eastbound is on detour.\r\nEast on Dundas, R-Egerton\r\n',
        'TEGEDUN2',
      ),
      described('90', 'STOP CLOSURE', 'The following stops will be closed:\r\n Wellington NB'),
      // A real title is kept; a generic title without description too, tidied.
      described('91', 'Oxford at Highbury EB moved', 'Long text.'),
      described('95', 'SERVICE NOTICE', null),
    ]),
  });
  const status = await fetchLineStatus(normalizeConfig(), { now: NOW_MS });
  const message = (id) => status.lines.find((line) => line.id === id).message;
  assert.equal(message('94'), 'Route 94 Eastbound is on detour. East on Dundas, R-Egerton');
  assert.equal(message('90'), 'The following stops will be closed: Wellington NB');
  assert.equal(message('91'), 'Oxford at Highbury EB moved');
  assert.equal(message('95'), 'Service Notice');
  assert.equal(statuses(status)['94'], LINE_STATUS.NOTICE);
});

test('the status is read from the open alerts feed, without a key', async () => {
  const calls = stubFetch({ [ALERTS]: feedAt([lineAlert('90')]) });
  const status = await fetchLineStatus(normalizeConfig(), { now: NOW_MS });
  assert.equal(statuses(status)['90'], LINE_STATUS.DISRUPTED);
  assert.equal(calls[0].url, NETWORK.realtime.alertsUrl);
  // Some operators refuse a strict protobuf Accept header (HTTP 406): */* is kept.
  assert.match(calls[0].headers.Accept, /\*\/\*/);
  // LTC: the fresh alerts are the JSON ones (src/network.js).
  assert.match(calls[0].url, /Alerts\.json$/);
  assert.match(calls[0].headers.Accept, /^application\/json/);
});

test('only the generic titles give way, and only when every title is one', () => {
  const tidy = (titles, description = 'What happens.') =>
    NETWORK.realtime.tidyAlerts({
      timestamp: 1,
      alerts: [
        {
          headerText: titles.map((text) => ({ text, language: 'en' })),
          descriptionText: [{ text: description, language: 'en' }],
        },
      ],
    }).alerts[0].headerText[0].text;
  assert.equal(tidy(['STOP CLOSURE']), 'What happens.');
  assert.equal(tidy(['detour']), 'What happens.');
  assert.equal(tidy(['STOP LOCATION UPDATE']), 'What happens.');
  // A title saying more is kept, as written.
  assert.equal(tidy(['STOP CLOSURE: Oxford at Highbury']), 'STOP CLOSURE: Oxford at Highbury');
  assert.equal(tidy(['Detour on Dundas']), 'Detour on Dundas');
  // A mix keeps its titles.
  assert.equal(tidy(['DETOUR', 'Detour on Dundas']), 'DETOUR');
  // A blank description does not replace a title.
  assert.equal(tidy(['DETOUR'], ' \r\n '), 'Detour');
  // A huge text is cut before the regular expressions run.
  assert.ok(tidy(['DETOUR'], 'x '.repeat(100_000)).length <= 2_000);
});

test('the messages of one line are told apart, not run together', () => {
  const status = read([
    lineAlert('90', 'The following stops will be closed: A'),
    lineAlert('90', 'The following stops will be closed: B'),
  ]);
  assert.equal(
    status.lines.find((line) => line.id === '90').message,
    'The following stops will be closed: A · The following stops will be closed: B',
  );
});

test('the real-time feeds are read in plain HTTP (the server resets HTTPS)', async () => {
  assert.match(NETWORK.realtime.alertsUrl, /^http:\/\/gtfs\.ltconline\.ca\//);
  assert.match(NETWORK.realtime.tripUpdatesUrl, /^http:\/\/gtfs\.ltconline\.ca\//);
  const calls = stubFetch({ [ALERTS]: feedAt([]) });
  await fetchLineStatus(normalizeConfig(), { now: NOW_MS });
  assert.equal(new URL(calls[0].url).protocol, 'http:');
});

test('the message of a line is bounded, cut at a word', () => {
  const long = Array.from({ length: 4000 }, (_, index) => `word${index}`).join(' ');
  const status = read([lineAlert('90', long)]);
  const message = status.lines.find((line) => line.id === '90').message;
  assert.ok(message.length <= MAX_MESSAGE, `length ${message.length}`);
  assert.ok(message.length > MAX_MESSAGE - 20);
  assert.ok(message.endsWith('…'));
  assert.match(message.slice(0, -1), /word\d+$/);
  assert.equal(boundMessage('short'), 'short');
  assert.equal(boundMessage('x'.repeat(MAX_MESSAGE)), 'x'.repeat(MAX_MESSAGE));
  assert.equal(boundMessage('x'.repeat(MAX_MESSAGE + 1)).length, MAX_MESSAGE);
});
