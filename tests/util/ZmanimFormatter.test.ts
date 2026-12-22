// KosherZmanim-specific regressions for ZmanimFormatter (KosherJava has no ZmanimFormatterTest).
// Expected values are KosherJava's output for the same inputs.
import { describe, it, type TestContext } from 'node:test';
import { DateTime, Duration } from 'luxon';

import { ZmanimCalendar } from '../../src/ZmanimCalendar.ts';
import { ComprehensiveZmanimCalendar } from '../../src/ComprehensiveZmanimCalendar.ts';
import { GeoLocation } from '../../src/util/GeoLocation.ts';
import { ZmanimFormatter } from '../../src/util/ZmanimFormatter.ts';
import { SunTimesCalculator } from '../../src/util/SunTimesCalculator.ts';
import { UnsupportedError } from '../../src/polyfills/errors.ts';

class ShortDurationCalendar extends ZmanimCalendar {
  // eslint-disable-next-line class-methods-use-this
  public getShortDuration(): Duration {
    return Duration.fromMillis(500);
  }
}

function zmanimFor(zoneId: string): Record<string, string> {
  const calendar = new ZmanimCalendar(new GeoLocation('x', 51.5, -0.1, zoneId));
  calendar.setLocalDate(DateTime.utc(2024, 1, 15));
  return ZmanimFormatter.toJSON(calendar).BasicZmanim as Record<string, string>;
}

describe('Test ZmanimFormatter', () => {
  // Java's ZmanimFormatter(ZoneId) delegates to SEXAGESIMAL_SECONDS_FORMAT: no zero-padded hours, no millis.
  it('zoneOnlyConstructorUsesSexagesimalSecondsFormat', (t: TestContext) => {
    t.plan(2);
    const formatter = new ZmanimFormatter('UTC');
    t.assert.strictEqual(formatter.format(Duration.fromMillis(5403531)), '1:30:03');
    t.assert.strictEqual(formatter.format(Duration.fromMillis(-5403531)), '-1:30:03');
  });

  // The overload is chosen by the first argument's type, so an empty pattern still selects the three-argument form.
  it('threeArgConstructorKeepsEmptyPattern', (t: TestContext) => {
    t.plan(3);
    const formatter = new ZmanimFormatter(ZmanimFormatter.XSD_DURATION_FORMAT, '', 'America/New_York');
    t.assert.strictEqual(formatter.getZoneId(), 'America/New_York');
    t.assert.strictEqual(formatter.getDateTimeFormatter(), '');
    t.assert.strictEqual(formatter.format(Duration.fromMillis(5_400_000)), 'PT1H30M');
  });

  // Java's "XXX" offset pattern renders a zero offset as "Z" rather than "+00:00".
  it('toJsonRendersZeroOffsetAsZ', (t: TestContext) => {
    t.plan(2);
    const zmanim = zmanimFor('Europe/London');
    t.assert.strictEqual(zmanim.Sunrise, '2024-01-15T07:59:42Z');
    t.assert.strictEqual(zmanim.SeaLevelSunset, '2024-01-15T16:19:58Z');
  });

  it('toJsonRendersNonZeroOffset', (t: TestContext) => {
    t.plan(2);
    const zmanim = zmanimFor('America/New_York');
    t.assert.strictEqual(zmanim.Sunrise, '2024-01-15T02:59:42-05:00');
    t.assert.strictEqual(zmanim.SeaLevelSunset, '2024-01-15T11:19:58-05:00');
  });

  // Java serializes every Duration getter, however short.
  it('toJsonIncludesShortDurations', (t: TestContext) => {
    t.plan(1);
    const calendar = new ShortDurationCalendar(new GeoLocation('x', 51.5, -0.1, 'UTC'));
    calendar.setLocalDate(DateTime.utc(2024, 1, 15));
    const zmanim = ZmanimFormatter.toJSON(calendar).BasicZmanim as Record<string, string>;
    t.assert.strictEqual(zmanim.ShortDuration, 'PT0.5S');
  });

  // Java's toJSON() catches an exception from any one getter (printStackTrace) and still emits the rest. With
  // SunTimesCalculator, which has no getTimeAtAzimuth()/getSolarElevation(), the five polar zmanim throw.
  it('toJsonSkipsAGetterThatThrows', (t: TestContext) => {
    t.plan(4);
    const errorLog = t.mock.method(console, 'error', () => {});
    const calendar = new ComprehensiveZmanimCalendar(new GeoLocation('Longyearbyen', 78.22, 15.65, 'Arctic/Longyearbyen'));
    calendar.setAstronomicalCalculator(new SunTimesCalculator());
    calendar.setLocalDate(DateTime.utc(2026, 6, 21));

    const zmanim = ZmanimFormatter.toJSON(calendar).Zmanim as Record<string, string>;
    t.assert.strictEqual(errorLog.mock.callCount(), 5);
    t.assert.ok(errorLog.mock.calls.every(call => call.arguments[0] instanceof UnsupportedError));
    t.assert.deepStrictEqual(Object.keys(zmanim).filter(key => key.startsWith('Polar')), []);
    t.assert.strictEqual(zmanim.Alos16Point1Degrees, 'N/A');
  });
});
