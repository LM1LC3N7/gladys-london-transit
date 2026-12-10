// -----------------------------------------------------------------------------
// The stop table (gtfs/) and the script that generates it.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import {
  fold,
  normalizeRoute,
  routeLabel,
  searchStops,
  stopByCode,
  stopsNear,
} from '../src/api/stops.js';
import {
  buildRoutes,
  buildStops,
  parseCsv,
  routeLabel as gtfsRouteLabel,
  zipEntries,
} from '../scripts/update-stops.mjs';
import { NETWORK, stopNameOf, tidyName } from '../src/network.js';

test('a stop code gives its name, its position and its GTFS stop_ids', () => {
  const stop = stopByCode('1086');
  assert.equal(stop.name, 'King at Richmond EB');
  assert.deepEqual(stop.ids, ['KINGRICH']);
  assert.deepEqual(stop.query, ['KINGRICH']);
  assert.equal(stop.scheduleOnly, false);
  // LTC codes have no fixed length ("20", "1222"): never padded.
  assert.equal(stopByCode('1222').name, 'Natural Science');
  assert.equal(stopByCode(' 1222 '), stopByCode('1222'));
  assert.equal(stopByCode('20').name, 'Adelaide at Ada NB');
  assert.equal(stopByCode('0020'), null);
  assert.equal(stopByCode('12a'), null);
  // The temporary stops have no stop_code: not in the table, nor their id.
  assert.equal(stopByCode('TDUNFLO1'), null);
  assert.equal(stopByCode('KINGRICH'), null);
  assert.equal(stopByCode('00000'), null);
});

test('route ids become the labels riders use', () => {
  assert.equal(routeLabel('17'), '17');
  assert.equal(routeLabel('90'), '90');
  // LTC writes the routes under 10 with a leading zero: "02" is the 2.
  assert.equal(routeLabel('02'), '2');
  assert.equal(routeLabel('nope'), null);
  assert.equal(normalizeRoute(' 017 '), '17');
  assert.equal(normalizeRoute('0'), '0');
  assert.equal(normalizeRoute('45a'), '45A');
});

test('the stops near a point come closest first, within the radius', () => {
  // Natural Science.
  const near = stopsNear({ lat: 43.010172, lon: -81.273174 }, 350);
  assert.ok(near.length > 1);
  assert.ok(near.every((stop) => stop.distance <= 350));
  assert.deepEqual(
    near.map((stop) => stop.distance),
    [...near.map((stop) => stop.distance)].sort((a, b) => a - b),
  );
  assert.equal(near[0].code, '1222');
});

test('the search matches every word of the query, or the code itself', () => {
  // Two stops of a crossing share a name, not a code.
  const codes = searchStops('richmond at cheapside').map((stop) => stop.code);
  assert.ok(codes.includes('1464') && codes.includes('1465'), codes.join());
  assert.equal(searchStops('1086')[0].code, '1086');
  assert.deepEqual(searchStops('   '), []);
  assert.equal(fold('Côte-des-Neiges'), 'cote des neiges');
});

test('the feed names, in capitals, read in mixed case; acronyms stay', () => {
  assert.equal(tidyName('WELLINGTON / BASELINE'), 'Wellington / Baseline');
  assert.equal(tidyName('LHSC UNIVERSITY HOSPITAL NB'), 'LHSC University Hospital NB');
  // A name already in mixed case is the operator's choice (LTC's are).
  assert.equal(tidyName('Adelaide at Ada NB'), 'Adelaide at Ada NB');
  // LTC names end with the stop number, dropped (the device shows it apart);
  // a double space inside is one.
  assert.equal(stopNameOf('Adelaide at Ada NB - #20'), 'Adelaide at Ada NB');
  assert.equal(stopNameOf('Adelaide at Central  NB - #22'), 'Adelaide at Central NB');
  assert.equal(stopNameOf('Masonville Place Stop #4 - #1143'), 'Masonville Place Stop #4');
  assert.equal(stopNameOf('Natural Science'), 'Natural Science');
  assert.equal(stopByCode('22').name, 'Adelaide at Central NB');
  // LTC routes lose their leading zero ("01" is the 1), not the others.
  assert.equal(
    gtfsRouteLabel({ route_id: '01', route_short_name: '01', route_long_name: 'Route 1' }),
    '1',
  );
  assert.equal(
    gtfsRouteLabel({ route_id: '90', route_short_name: '90', route_long_name: 'Route 90' }),
    '90',
  );
});

test('the CSV parser handles quotes, commas in fields and a byte order mark', () => {
  const rows = parseCsv('﻿stop_id,stop_name\r\n1,"Main St, ""North"""\n2,Plain\n');
  assert.deepEqual(rows, [
    { stop_id: '1', stop_name: 'Main St, "North"' },
    { stop_id: '2', stop_name: 'Plain' },
  ]);
});

test('the stop table groups the platforms of a station under its code', () => {
  const rows = parseCsv(
    [
      'stop_id,stop_code,stop_name,stop_lat,stop_lon,location_type,parent_station',
      'S,3009,RIDEAU,45.4262,-75.6917,1,',
      'A,3009,RIDEAU A,45.4261,-75.6916,0,S',
      'B,3009,RIDEAU B,45.4263,-75.6918,0,S',
      'E,,RIDEAU ENTRANCE,45.4263,-75.6918,2,S',
      'X,0513,WOODROFFE / STRANDHERD,45.27,-75.75,0,',
      'Y,0513,STRANDHERD / WOODROFFE,45.27,-75.75,0,',
      'Z,,NO CODE,45,-75,0,',
    ].join('\n'),
  );
  const stops = buildStops(rows, (row) => row.stop_name);
  assert.deepEqual(stops, [
    ['0513', 'WOODROFFE / STRANDHERD', 45.27, -75.75, ['X', 'Y'], ['X', 'Y']],
    ['3009', 'RIDEAU', 45.4262, -75.6917, ['S', 'A', 'B'], ['S']],
  ]);
  assert.equal(gtfsRouteLabel({ route_id: '1', route_short_name: '099' }), '99');
  // A network versioning its route_ids (ETS): the short name maps too.
  assert.deepEqual(
    buildRoutes([
      { route_id: '201-20786', route_short_name: '201' },
      { route_id: '201-20801', route_short_name: '201' },
      { route_id: '7', route_short_name: '7' },
    ]),
    { 7: '7', 201: '201', '201-20786': '201', '201-20801': '201' },
  );
  assert.equal(
    gtfsRouteLabel({ route_id: '2', route_short_name: '', route_long_name: 'Expo Line' }),
    'Expo Line',
  );
});

test('the ZIP reader finds a deflated file in an archive', () => {
  const name = Buffer.from('stops.txt');
  const content = Buffer.from('stop_id\n1\n');
  const data = deflateRawSync(content);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(content.length, 22);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(content.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt32LE(0, 42);
  const centralOffset = local.length + name.length + data.length;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(centralOffset, 16);
  const zip = Buffer.concat([local, name, data, central, name, end]);
  const entries = zipEntries(zip);
  assert.equal(entries.get('stops.txt')().toString(), 'stop_id\n1\n');
  assert.throws(() => zipEntries(Buffer.alloc(40)), /Not a ZIP/);
});

test('the LTC Open Data terms travel with the data and every text', async () => {
  const { readFileSync } = await import('node:fs');
  const url = NETWORK.gtfs.termsUrl;
  assert.equal(url, 'https://www.londontransit.ca/open-data/ltcs-open-data-terms-of-use/');
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  for (const path of ['README.md', 'docs/en.md', 'docs/fr.md', 'THIRD_PARTY_NOTICES.md']) {
    assert.ok(read(path).includes(url), `${path} lacks the terms URL`);
  }
  for (const path of ['gtfs/stops.json', 'gtfs/routes.json']) {
    assert.equal(JSON.parse(read(path)).terms, url, `${path} lacks the terms field`);
  }
  assert.ok(read('scripts/update-stops.mjs').includes('NETWORK.gtfs.termsUrl'));
});
