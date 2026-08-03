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
      date: DateTime.fromJSDate(date).toFormat('yyyy-MM-dd'),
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
      date: DateTime.fromJSDate(date).toFormat('yyyy-MM-dd'),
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
});
