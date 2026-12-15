// Ported from KosherJava AstronomicalCalendarTest.java
// KosherZmanim times are Luxon (millisecond precision) in UTC; Java's nanosecond Instants are compared at
// millisecond granularity via assertInstant (see helpers.isoToMillis).
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { AstronomicalCalendar } from '../src/AstronomicalCalendar.ts';
import { SunTimesCalculator } from '../src/util/SunTimesCalculator.ts';
import { IllegalArgumentException } from '../src/polyfills/errors.ts';
import { lakewood, norway, UTC } from './TestLocations.ts';
import { assertInstant, closeTo } from './helpers.ts';

const FIXTURE_DATE = DateTime.utc(2017, 10, 17);

function fixtureCalendar(): AstronomicalCalendar {
  const calendar = new AstronomicalCalendar(lakewood());
  calendar.setLocalDate(FIXTURE_DATE);
  return calendar;
}

describe('Test AstronomicalCalendar', () => {
  it('sunriseAndSunset', (t: TestContext) => {
    t.plan(4);
    const calendar = fixtureCalendar();
    assertInstant(t, 'sunrise', '2017-10-17T11:09:11.571783718Z', calendar.getSunrise());
    assertInstant(t, 'sunset', '2017-10-17T22:14:38.994862349Z', calendar.getSunset());
    assertInstant(t, 'seaLevelSunrise', '2017-10-17T11:09:51.403184642Z', calendar.getSeaLevelSunrise());
    assertInstant(t, 'seaLevelSunset', '2017-10-17T22:13:59.201432122Z', calendar.getSeaLevelSunset());
  });

  it('transitAndSolarMidnight', (t: TestContext) => {
    t.plan(2);
    const calendar = fixtureCalendar();
    assertInstant(t, 'sunTransit', '2017-10-17T16:42:12.781249470Z', calendar.getSunTransit());
    assertInstant(t, 'solarMidnight', '2017-10-18T04:42:06.833038724Z', calendar.getSolarMidnight());
  });

  it('twilights', (t: TestContext) => {
    t.plan(6);
    const calendar = fixtureCalendar();
    assertInstant(t, 'beginCivil', '2017-10-17T10:42:27.439221886Z', calendar.getBeginCivilTwilight());
    assertInstant(t, 'beginNautical', '2017-10-17T10:10:57.242471901Z', calendar.getBeginNauticalTwilight());
    assertInstant(t, 'beginAstronomical', '2017-10-17T09:39:33.523030241Z', calendar.getBeginAstronomicalTwilight());
    assertInstant(t, 'endCivil', '2017-10-17T22:41:21.435143220Z', calendar.getEndCivilTwilight());
    assertInstant(t, 'endNautical', '2017-10-17T23:12:49.151356447Z', calendar.getEndNauticalTwilight());
    assertInstant(t, 'endAstronomical', '2017-10-17T23:44:09.707296295Z', calendar.getEndAstronomicalTwilight());
  });

  it('temporalHour', (t: TestContext) => {
    t.plan(1);
    // Java: Duration.parse("PT55M20.649853956S") = 3320649.853956 ms. KosherZmanim derives this from
    // millisecond-rounded sea-level times, so allow a sub-millisecond tolerance.
    const temporalHour = fixtureCalendar().getTemporalHour();
    closeTo(t, temporalHour!.toMillis(), 3320649.853956, 1, 'temporalHour');
  });

  // The offset-by-degrees helpers underpin the named twilight methods, so passing the civil zenith (96°)
  // must reproduce civil twilight exactly.
  it('offsetByDegreesMatchesNamedTwilight', (t: TestContext) => {
    t.plan(2);
    const calendar = fixtureCalendar();
    t.assert.strictEqual(calendar.getSunriseOffsetByDegrees(96.0)!.toMillis(), calendar.getBeginCivilTwilight()!.toMillis());
    t.assert.strictEqual(calendar.getSunsetOffsetByDegrees(96.0)!.toMillis(), calendar.getEndCivilTwilight()!.toMillis());
  });

  // Inside the Arctic Circle the sun neither rises nor sets on the summer solstice, so the rise/set based
  // times must be null rather than throw.
  it('polarNoEventReturnsNull', (t: TestContext) => {
    t.plan(2);
    const calendar = new AstronomicalCalendar(norway(UTC));
    calendar.setLocalDate(DateTime.utc(2017, 6, 21));
    t.assert.strictEqual(calendar.getSunrise(), null, 'polar sunrise');
    t.assert.strictEqual(calendar.getSunset(), null, 'polar sunset');
  });

  // The calculation engine is pluggable; the NOAA and USNO algorithms differ slightly, so swapping the
  // calculator must change the result.
  it('swappingCalculatorChangesResult', (t: TestContext) => {
    t.plan(1);
    const noaaSunset = fixtureCalendar().getSunset();

    const sunTimes = fixtureCalendar();
    sunTimes.setAstronomicalCalculator(new SunTimesCalculator());
    const sunTimesSunset = sunTimes.getSunset();

    t.assert.notStrictEqual(noaaSunset!.toMillis(), sunTimesSunset!.toMillis());
  });

  // KosherZmanim-specific: Java's LocalDate cannot be invalid, so an invalid DateTime must not be stored.
  it('setLocalDateRejectsInvalidDate', (t: TestContext) => {
    t.plan(3);
    const calendar = new AstronomicalCalendar(lakewood());
    const before = calendar.getLocalDate();
    t.assert.throws(() => calendar.setLocalDate(DateTime.fromISO('not-a-date')), IllegalArgumentException);
    t.assert.throws(() => calendar.setLocalDate(DateTime.utc(2024, 2, 30)), IllegalArgumentException);
    t.assert.ok(calendar.getLocalDate().equals(before));
  });
});
