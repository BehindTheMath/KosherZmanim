// Ported from KosherJava AstronomicalCalendarRegressionTest.java
// Covers local-mean-time / DST edge cases. Java's LocalTime argument is represented by a Luxon DateTime
// whose clock components are read; nanosecond Instants are compared at millisecond granularity.
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { AstronomicalCalendar } from '../src/AstronomicalCalendar.ts';
import { GeoLocation } from '../src/util/GeoLocation.ts';

// Luxon 1.x takes the zone inside the object passed to fromObject (not a second argument).
const localTime = (hour: number, minute = 0): DateTime => DateTime.fromObject({ hour, minute, zone: 'utc' });

describe('Test AstronomicalCalendarRegression', () => {
  it('localMeanTimeForLateEveningStaysOnRequestedLocalDate', (t: TestContext) => {
    t.plan(2);
    const geoLocation = new GeoLocation('Chicago', 41.8781, -87.6298, 'America/Chicago');
    const astronomicalCalendar = new AstronomicalCalendar(geoLocation);
    const localDate = DateTime.fromObject({ year: 2026, month: 6, day: 1, zone: 'utc' });
    astronomicalCalendar.setLocalDate(localDate);

    const actual = astronomicalCalendar.getLocalMeanTime(localTime(23, 0));
    const civilTime = DateTime.fromObject({ year: 2026, month: 6, day: 1, hour: 23, zone: geoLocation.getZoneId() });
    const expected = civilTime.toMillis() - geoLocation.getLocalMeanTimeOffset(civilTime);

    t.assert.strictEqual(actual.toMillis(), expected);
    // The instant, viewed in the location's zone, must still fall on the requested civil date.
    t.assert.strictEqual(actual.setZone(geoLocation.getZoneId()).toFormat('yyyy-MM-dd'), '2026-06-01');
  });

  it('localMeanTimeUsesOffsetAtRequestedTimeOnDstTransitionDate', (t: TestContext) => {
    t.plan(2);
    const geoLocation = new GeoLocation('New York', 40.7128, -74.0060, 'America/New_York');
    const astronomicalCalendar = new AstronomicalCalendar(geoLocation);
    const localDate = DateTime.fromObject({ year: 2026, month: 3, day: 8, zone: 'utc' });
    astronomicalCalendar.setLocalDate(localDate);

    const actual = astronomicalCalendar.getLocalMeanTime(localTime(12, 0));
    const civilTime = DateTime.fromObject({ year: 2026, month: 3, day: 8, hour: 12, zone: geoLocation.getZoneId() });
    const expected = civilTime.toMillis() - geoLocation.getLocalMeanTimeOffset(civilTime);

    t.assert.strictEqual(actual.toMillis(), expected);
    // Java asserts the local clock time is 12:56:01.440 in the location's zone.
    t.assert.strictEqual(actual.setZone(geoLocation.getZoneId()).toFormat('HH:mm:ss.SSS'), '12:56:01.440');
  });
});
