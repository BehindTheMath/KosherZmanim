// Ported from KosherJava util/SerializationRegressionTest.java
// KosherZmanim intentionally does not implement XML serialization (Zman.toXML is unsupported and throws
// UnsupportedError, see CLAUDE.md), so the XML-output assertions are replaced by asserting that documented contract.
// The sub-second precision test is ported directly.
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { AstronomicalCalendar } from '../../src/AstronomicalCalendar.ts';
import { GeoLocation } from '../../src/util/GeoLocation.ts';
import { Zman } from '../../src/util/Zman.ts';
import { UnsupportedError } from '../../src/polyfills/errors.ts';

const GEOMETRIC_ZENITH = 90;

describe('Test SerializationRegression', () => {
  it('zmanToXmlIsUnsupported', (t: TestContext) => {
    t.plan(1);
    const geoLocation = new GeoLocation('Lakewood', 40.0828, -74.2094, 'America/New_York');
    const zman = new Zman(DateTime.fromISO('2026-03-23T10:56:01.123Z', { zone: 'utc' }), geoLocation, 'Sunrise');
    t.assert.throws(() => zman.toXML(), UnsupportedError);
  });

  // Java asserts on both toXML() and toString(). toXML() is unsupported here, so that half asserts the throw.
  it('zmanWithoutGeoLocationStillSerializesAndFormats', (t: TestContext) => {
    t.plan(2);
    const zman = new Zman(DateTime.fromISO('2026-03-23T10:56:01.123Z', { zone: 'utc' }), 'Sunrise');

    t.assert.throws(() => zman.toXML(), UnsupportedError);
    t.assert.ok(zman.toString().includes('GeoLocation:\tnull'));
  });

  it('astronomicalCalendarPreservesSubSecondPrecision', (t: TestContext) => {
    t.plan(3);
    const astronomicalCalendar = new AstronomicalCalendar(
        new GeoLocation('Lakewood', 40.0828, -74.2094, 'America/New_York'),
    );

    const utcSunrise = astronomicalCalendar.getUTCSunrise(GEOMETRIC_ZENITH);
    const expectedEpochMillis = Math.round(utcSunrise * 3600000);
    const actualEpochMillis = astronomicalCalendar.getSunrise()!.toMillis() % (24 * 3600000);

    t.assert.notStrictEqual(expectedEpochMillis % 1000, 0);
    t.assert.notStrictEqual(actualEpochMillis % 1000, 0);
    t.assert.ok(Math.abs(expectedEpochMillis - actualEpochMillis) < 1000);
  });
});
