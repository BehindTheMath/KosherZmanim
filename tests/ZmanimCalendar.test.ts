// Ported from KosherJava ZmanimCalendarTest.java
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { ZmanimCalendar } from '../src/ZmanimCalendar.ts';
import { IllegalStateException } from '../src/polyfills/errors.ts';
import { lakewood } from './TestLocations.ts';
import { assertInstant, closeTo } from './helpers.ts';

const FIXTURE_DATE = DateTime.utc(2017, 10, 17);

function fixtureCalendar(): ZmanimCalendar {
  const calendar = new ZmanimCalendar(lakewood());
  calendar.setLocalDate(FIXTURE_DATE);
  return calendar;
}

describe('Test ZmanimCalendar', () => {
  it('alosAndMisheyakir', (t: TestContext) => {
    t.plan(2);
    const calendar = fixtureCalendar();
    assertInstant(t, 'alos16.1', '2017-10-17T09:49:30.219906135Z', calendar.getAlos16Point1Degrees());
    assertInstant(t, 'alos72', '2017-10-17T09:57:51.403184642Z', calendar.getAlos72Minutes());
  });

  it('sofZmanShmaAndTfila', (t: TestContext) => {
    t.plan(4);
    const calendar = fixtureCalendar();
    assertInstant(t, 'sofZmanShmaGRA', '2017-10-17T13:55:53.352746510Z', calendar.getSofZmanShmaGRA());
    assertInstant(t, 'sofZmanShmaMGA72', '2017-10-17T13:19:53.352746510Z', calendar.getSofZmanShmaMGA72Minutes());
    assertInstant(t, 'sofZmanTfilaGRA', '2017-10-17T14:51:14.002600466Z', calendar.getSofZmanTfilaGRA());
    assertInstant(t, 'sofZmanTfilaMGA72', '2017-10-17T14:27:14.002600466Z', calendar.getSofZmanTfilaMGA72Minutes());
  });

  it('chatzos', (t: TestContext) => {
    t.plan(3);
    const calendar = fixtureCalendar();
    assertInstant(t, 'chatzosHayom', '2017-10-17T16:42:12.781249470Z', calendar.getChatzosHayom());
    assertInstant(t, 'chatzosHayomAsHalfDay', '2017-10-17T16:41:55.302308378Z', calendar.getChatzosHayomAsHalfDay());
    assertInstant(t, 'chatzosHalayla', '2017-10-18T04:42:06.833038724Z', calendar.getChatzosHalayla());
  });

  it('minchaAndPlag', (t: TestContext) => {
    t.plan(3);
    const calendar = fixtureCalendar();
    assertInstant(t, 'minchaGedolaGRA', '2017-10-17T17:09:35.627235356Z', calendar.getMinchaGedolaGRA());
    assertInstant(t, 'minchaKetanaGRA', '2017-10-17T19:55:37.576797224Z', calendar.getMinchaKetanaGRA());
    assertInstant(t, 'plagHaminchaGRA', '2017-10-17T21:04:48.389114669Z', calendar.getPlagHaminchaGRA());
  });

  it('candleLightingAndTzais', (t: TestContext) => {
    t.plan(3);
    const calendar = fixtureCalendar();
    assertInstant(t, 'candleLighting', '2017-10-17T21:55:59.201432122Z', calendar.getCandleLighting());
    assertInstant(t, 'tzais72', '2017-10-17T23:25:59.201432122Z', calendar.getTzais72Minutes());
    assertInstant(t, 'tzaisGeonim8.5', '2017-10-17T22:54:29.772724455Z', calendar.getTzaisGeonim8Point5Degrees());
  });

  it('shaahZmanis', (t: TestContext) => {
    t.plan(2);
    const calendar = fixtureCalendar();
    // Durations derived from millisecond-rounded times; allow a sub-millisecond tolerance.
    closeTo(t, calendar.getShaahZmanisGRA()!.toMillis(), 3320649.853956, 1, 'shaahZmanisGRA');
    closeTo(t, calendar.getShaahZmanis72Minutes()!.toMillis(), 4040649.853956, 1, 'shaahZmanis72');
  });

  // Toggling setUseElevation must change the sunrise/sunset-based zmanim, since the elevation adjustment
  // shifts the underlying sunrise. Written relative to the default so it does not depend on that default.
  it('elevationToggleAffectsZmanim', (t: TestContext) => {
    t.plan(1);
    const calendar = fixtureCalendar();
    const defaultSetting = calendar.isUseElevation();
    const atDefault = calendar.getSofZmanShmaGRA();

    calendar.setUseElevation(!defaultSetting);
    const toggled = calendar.getSofZmanShmaGRA();

    t.assert.notStrictEqual(atDefault!.toMillis(), toggled!.toMillis());
  });

  // As in KosherJava, a null tzais (such as in polar regions) is only an error when it is needed, on Shabbos or Yom Tov.
  // Then an IllegalStateException is thrown rather than guessing. Erev Shabbos needs only sunset.
  it('isAssurBemelachaWithNullTzais', (t: TestContext) => {
    t.plan(4);
    const calendar = fixtureCalendar(); // Tuesday
    const noon = DateTime.utc(2017, 10, 17, 16);
    t.assert.strictEqual(calendar.isAssurBemelacha(noon, null, false), false);

    calendar.setLocalDate(DateTime.utc(2017, 10, 21)); // Shabbos
    const shabbosNoon = noon.plus({ days: 4 });
    t.assert.throws(() => calendar.isAssurBemelacha(shabbosNoon, null, false), IllegalStateException);

    calendar.setLocalDate(DateTime.utc(2017, 10, 20)); // erev Shabbos
    const fridayNoon = noon.plus({ days: 3 });
    t.assert.strictEqual(calendar.isAssurBemelacha(fridayNoon, null, false), false);
    t.assert.strictEqual(calendar.isAssurBemelacha(calendar.getSunset()!.plus({ minutes: 1 }), null, false), true);
  });
});
