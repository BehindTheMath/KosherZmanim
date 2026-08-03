// Ported from KosherJava CalendarEqualityRegressionTest.java
// KosherZmanim has no hashCode() (JavaScript has no hashCode contract), so the hashCode assertions from the
// Java test are omitted; the equals()/clone() behavior they guard is covered here.
import { describe, it, type TestContext } from 'node:test';

import { AstronomicalCalendar } from '../src/AstronomicalCalendar.ts';
import { ZmanimCalendar } from '../src/ZmanimCalendar.ts';
import { ComprehensiveZmanimCalendar } from '../src/ComprehensiveZmanimCalendar.ts';
import { GeoLocation } from '../src/util/GeoLocation.ts';

const lakewood = (): GeoLocation => new GeoLocation('Lakewood', 40.0828, -74.2094, 'America/New_York');

describe('Test CalendarEqualityRegression', () => {
  it('astronomicalCalendarCloneRemainsEqual', (t: TestContext) => {
    t.plan(1);
    const astronomicalCalendar = new AstronomicalCalendar(lakewood());
    astronomicalCalendar.getAstronomicalCalculator().setRefraction(0.6);
    astronomicalCalendar.getAstronomicalCalculator().setSolarRadius(0.3);
    astronomicalCalendar.getAstronomicalCalculator().setEarthRadius(6400);

    const clone = astronomicalCalendar.clone();
    t.assert.ok(astronomicalCalendar.equals(clone));
  });

  it('zmanimCalendarEqualityIncludesZmanimSettings', (t: TestContext) => {
    t.plan(2);
    const zmanimCalendar = new ZmanimCalendar(lakewood());
    const clone = zmanimCalendar.clone() as ZmanimCalendar;
    t.assert.ok(zmanimCalendar.equals(clone));

    clone.setUseElevation(true);
    clone.setUseAstronomicalChatzosForOtherZmanim(true);
    clone.setCandleLightingOffset(40);
    t.assert.ok(!zmanimCalendar.equals(clone));
  });

  it('comprehensiveZmanimCalendarEqualityIncludesAteretTorahOffset', (t: TestContext) => {
    t.plan(2);
    const comprehensiveZmanimCalendar = new ComprehensiveZmanimCalendar(lakewood());
    const clone = comprehensiveZmanimCalendar.clone() as ComprehensiveZmanimCalendar;
    t.assert.ok(comprehensiveZmanimCalendar.equals(clone));

    clone.setAteretTorahSunsetOffset(30);
    t.assert.ok(!comprehensiveZmanimCalendar.equals(clone));
  });
});
