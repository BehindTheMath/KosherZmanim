// Ported from KosherJava AstronomicalCalendarTest.java
// KosherZmanim times are Luxon (millisecond precision) in UTC; Java's nanosecond Instants are compared at
// millisecond granularity via assertInstant (see helpers.isoToMillis).
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { AstronomicalCalendar } from '../src/AstronomicalCalendar.ts';
import { SunTimesCalculator } from '../src/util/SunTimesCalculator.ts';
import type { AstronomicalCalculator } from '../src/util/AstronomicalCalculator.ts';
import { GeoLocation } from '../src/util/GeoLocation.ts';
import { MeeusCalculator } from '../src/util/MeeusCalculator.ts';
import { NOAACalculator } from '../src/util/NOAACalculator.ts';
import { SPACalculator } from '../src/util/SPACalculator.ts';
import { IllegalArgumentException } from '../src/polyfills/errors.ts';
import { lakewood, norway, UTC } from './TestLocations.ts';
import { assertInstant, closeTo } from './helpers.ts';

const FIXTURE_DATE = DateTime.utc(2017, 10, 17);

function fixtureCalendar(): AstronomicalCalendar {
  const calendar = new AstronomicalCalendar(lakewood());
  calendar.setLocalDate(FIXTURE_DATE);
  return calendar;
}

/**
 * Asserts that {@code event} at the given place, in a zone a whole number of {@code zoneHours} from UTC, comes out
 * within a second of {@code expectedMillis}. A result on the wrong day is 24 hours off.
 */
function assertEventNear(t: TestContext, label: string, latitude: number, longitude: number, zoneHours: number, date: DateTime,
                         event: (calendar: AstronomicalCalendar) => DateTime | null, expectedMillis: number): void {
  // Java's ZoneOffset.ofHours(zoneHours), as one of Luxon's fixed-offset zones.
  const zone: string = `UTC${zoneHours < 0 ? '-' : '+'}${Math.abs(zoneHours)}`;
  const calendar = new AstronomicalCalendar(new GeoLocation(label, latitude, longitude, zone));
  calendar.setLocalDate(date);
  const actual: DateTime | null = event(calendar);
  t.assert.ok(actual !== null && Math.abs(actual.toMillis() - expectedMillis) < 1000,
      `${label}: ${actual?.toISO()} is not near ${DateTime.fromMillis(expectedMillis, { zone: 'utc' }).toISO()}`);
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

  /**
   * Near the date line a sunrise close to local noon has a UTC time just past 24:00. It must still fall on its own
   * date: Cape Schmidt, Chukotka, on 10 January 2021, where the sun is up for about ten minutes around noon.
   */
  it('polarSunriseNearTheDateLineIsOnItsOwnDate', (t: TestContext) => {
    const anadyr = 'Asia/Anadyr';
    const date: DateTime = DateTime.utc(2021, 1, 10);
    const calculators: AstronomicalCalculator[] = [new NOAACalculator(), new MeeusCalculator(), new SPACalculator()];
    t.plan(calculators.length * 2);
    for (const calculator of calculators) {
      const calendar = new AstronomicalCalendar(new GeoLocation('Cape Schmidt', 68.88, -179.37, anadyr));
      calendar.setLocalDate(date);
      calendar.setAstronomicalCalculator(calculator);
      const sunrise: DateTime = calendar.getSeaLevelSunrise()!.setZone(anadyr);
      const sunset: DateTime = calendar.getSeaLevelSunset()!.setZone(anadyr);
      t.assert.strictEqual(sunrise.toISODate(), date.toISODate(), calculator.getCalculatorName());
      t.assert.ok(sunrise < sunset, calculator.getCalculatorName());
    }
  });

  // One test for each date adjustment in getInstantFromTime. polarSunriseNearTheDateLineIsOnItsOwnDate covers a
  // sunrise at -6 hours local mean time or earlier.

  /** A sunrise just after local midnight, after 18:00 local mean time of the previous day, moves back a day. */
  it('sunriseAfterSixPmLocalMeanTimeMovesBackADay', (t: TestContext) => {
    t.plan(1);
    assertEventNear(t, 'sunrise after 18:00', -70, 35.235, 2, DateTime.utc(2021, 1, 25),
        calendar => calendar.getSeaLevelSunrise(), 1611527037358); // 2021-01-25T00:23:57+02:00
  });

  /** A sunset just before local midnight, before 06:00 local mean time of the date, moves forward a day. */
  it('sunsetBeforeSixAmLocalMeanTimeMovesForwardADay', (t: TestContext) => {
    t.plan(1);
    assertEventNear(t, 'sunset before 06:00', -70, -179.37, -12, DateTime.utc(2021, 1, 23),
        calendar => calendar.getSeaLevelSunset(), 1611488915349); // 2021-01-23T23:48:35-12:00
  });

  /** A sunset near local noon just east of the date line, at +30 hours local mean time or later, moves back a day. */
  it('sunsetAfterThirtyHoursLocalMeanTimeMovesBackADay', (t: TestContext) => {
    t.plan(1);
    assertEventNear(t, 'sunset after 30:00', 68.88, 179, 12, DateTime.utc(2021, 12, 2),
        calendar => calendar.getSeaLevelSunset(), 1638403159563); // 2021-12-02T11:59:19+12:00
  });

  /** Solar midnight before noon local mean time moves forward a day. */
  it('solarMidnightBeforeNoonLocalMeanTimeMovesForwardADay', (t: TestContext) => {
    t.plan(1);
    assertEventNear(t, 'midnight before 12:00', -70, -179.37, -12, DateTime.utc(2021, 1, 1),
        calendar => calendar.getSolarMidnight(), 1609588897446); // 2021-01-02T00:01:37-12:00
  });

  /** Solar noon before 0 hours local mean time moves forward a day. */
  it('solarNoonBeforeMidnightLocalMeanTimeMovesForwardADay', (t: TestContext) => {
    t.plan(1);
    assertEventNear(t, 'noon before 00:00', -70, -179.37, -12, DateTime.utc(2021, 1, 1),
        calendar => calendar.getSunTransit(), 1609545683526); // 2021-01-01T12:01:23-12:00
  });

  /** Solar noon after 24 hours local mean time moves back a day. */
  it('solarNoonAfterTwentyFourHoursLocalMeanTimeMovesBackADay', (t: TestContext) => {
    t.plan(1);
    assertEventNear(t, 'noon after 24:00', -70, 179, 12, DateTime.utc(2021, 9, 14),
        calendar => calendar.getSunTransit(), 1631577581205); // 2021-09-14T11:59:41+12:00
  });
});
