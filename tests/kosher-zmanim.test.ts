import { describe, it, type TestContext } from 'node:test';

import { DateTime } from 'luxon';

import * as KosherZmanim from '../src/kosher-zmanim.ts';

import { omit } from './helpers.ts';

describe('Test kosher-zmanim', () => {
  it('It returns the correct metadata for Basic Zmanim', (t: TestContext) => {
    t.plan(3);
    const date = new Date();
    const locationName: string = 'Lakewood';
    const latitude: number = 40.0821;
    const longitude: number = -74.2097;
    const timeZoneId: string = 'America/New_York';

    const options: KosherZmanim.Options = {
      date,
      timeZoneId,
      locationName,
      latitude,
      longitude,
      elevation: 10,
    };
    const zmanimJson = KosherZmanim.getZmanimJson(options);

    const expected = {
      algorithm: 'US National Oceanic and Atmospheric Administration Algorithm',
      date: DateTime.fromJSDate(date, { zone: timeZoneId }).toFormat('yyyy-MM-dd'),
      elevation: '10.0',
      latitude: latitude.toString(),
      location: locationName,
      longitude: longitude.toString(),
      timeZoneID: timeZoneId,
      type: 'com.kosherjava.zmanim.ZmanimCalendar',
    };

    t.assert.deepStrictEqual(omit(zmanimJson.metadata, ['timeZoneName', 'timeZoneOffset']), expected);
    t.assert.ok(['Eastern Daylight Time', 'Eastern Standard Time'].includes(zmanimJson.metadata.timeZoneName));
    t.assert.ok(['-4.0', '-5.0'].includes(zmanimJson.metadata.timeZoneOffset));
  });

  it('It returns the correct metadata for Comprehensive Zmanim', (t: TestContext) => {
    t.plan(3);
    const date = new Date();
    const latitude: number = 40.0821;
    const longitude: number = -74.2097;
    const timeZoneId: string = 'America/New_York';

    const options: KosherZmanim.Options = {
      date,
      timeZoneId,
      latitude,
      longitude,
      elevation: 10,
      comprehensiveZmanim: true,
    };
    const zmanimJson = KosherZmanim.getZmanimJson(options);

    const expected = {
      algorithm: 'US National Oceanic and Atmospheric Administration Algorithm',
      date: DateTime.fromJSDate(date, { zone: timeZoneId }).toFormat('yyyy-MM-dd'),
      elevation: '10.0',
      latitude: latitude.toString(),
      location: null,
      longitude: longitude.toString(),
      timeZoneID: timeZoneId,
      type: 'com.kosherjava.zmanim.ComprehensiveZmanimCalendar',
    };

    t.assert.deepStrictEqual(omit(zmanimJson.metadata, ['timeZoneName', 'timeZoneOffset']), expected);
    t.assert.ok(['Eastern Daylight Time', 'Eastern Standard Time'].includes(zmanimJson.metadata.timeZoneName));
    t.assert.ok(['-4.0', '-5.0'].includes(zmanimJson.metadata.timeZoneOffset));
  });

  // The date must be the date at the location, not on the host: 03:00 UTC is still the previous evening in New York.
  // The expected values hold whatever the process's TZ is.
  it('It reads the date in the location\'s time zone', (t: TestContext) => {
    t.plan(5);
    const base = { timeZoneId: 'America/New_York', latitude: 40.0821, longitude: -74.2097 };
    const instant = '2026-03-08T03:00:00Z';
    const dateOf = (date?: KosherZmanim.Options['date']): string => KosherZmanim.getZmanimJson({ ...base, date }).metadata.date;

    t.assert.strictEqual(dateOf(new Date(instant)), '2026-03-07');
    t.assert.strictEqual(dateOf(Date.parse(instant)), '2026-03-07');
    t.assert.strictEqual(dateOf(instant), '2026-03-07');
    // A date-only string is that date at the location.
    t.assert.strictEqual(dateOf('2026-03-08'), '2026-03-08');
    // With no date, today at the location, as new ZmanimCalendar(geoLocation) does.
    t.assert.strictEqual(dateOf(), new KosherZmanim.ZmanimCalendar(new KosherZmanim.GeoLocation(null, base.latitude,
        base.longitude, base.timeZoneId)).getLocalDate().toFormat('yyyy-MM-dd'));
  });

  it('It rejects an invalid date', (t: TestContext) => {
    t.plan(2);
    const base = { timeZoneId: 'America/New_York', latitude: 40.0821, longitude: -74.2097 };
    t.assert.throws(() => KosherZmanim.getZmanimJson({ ...base, date: 'not-a-date' }), KosherZmanim.IllegalArgumentException);
    t.assert.throws(() => KosherZmanim.getZmanimJson({ ...base, date: Number.NaN }), KosherZmanim.IllegalArgumentException);
  });
});
