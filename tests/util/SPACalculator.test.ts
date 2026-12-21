// Ported from KosherJava util/SPACalculatorTest.java
// Coverage for SPACalculator, the NREL Solar Position Algorithm engine. Includes a Tier-A independently
// verifiable anchor: the published NREL reference case (Reda & Andreas, NREL/TP-560-34302).
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { SPACalculator } from '../../src/util/SPACalculator.ts';
import { GeoLocation } from '../../src/util/GeoLocation.ts';
import { IllegalArgumentException } from '../../src/polyfills/errors.ts';
import { geo, UTC } from '../TestLocations.ts';
import { closeTo } from '../helpers.ts';

const DELTA = 1e-8;
const ZENITH = 90.0;
const NO_EVENT = Number.NaN;

const calculator = (): SPACalculator => new SPACalculator();
const date = (iso: string): DateTime => DateTime.fromISO(iso, { zone: 'utc' });
const instant = (s: string): DateTime => DateTime.fromFormat(s, 'yyyy-MM-dd HH:mm:ss', { zone: 'utc' });

function assertUtcHour(t: TestContext, label: string, expected: number, actual: number): void {
  if (Number.isNaN(expected)) {
    t.assert.ok(Number.isNaN(actual), `${label} should have no event (NaN)`);
  } else {
    closeTo(t, actual, expected, DELTA, label);
  }
}

type HourCase = [label: string, iso: string, loc: string, expected: number];
type ArgCase = [label: string, iso: string, loc: string, arg: number, expected: number];

describe('Test SPACalculator', () => {
  it('getUTCSunrise', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 11.13593479],
      ['LA Standard Date', '2017-10-17', 'LA', 14.00756564],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 4.11873531],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 19.68292944],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 9.38998717],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 18.60534641],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 12.95741136],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 9.44905416],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), ZENITH, true));
    }
  });

  it('getUTCSunset', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 22.24099364],
      ['LA Standard Date', '2017-10-17', 'LA', 1.31843788],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 15.64511647],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 8.56367311],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 21.53102585],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 5.65791097],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 20.21191650],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 0.58022832],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunset(date(iso), geo(loc), ZENITH, true));
    }
  });

  it('getUTCNoon', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 16.69350757],
      ['LA Standard Date', '2017-10-17', 'LA', 19.66695881],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 9.87816576],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', 11.42056091],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 2.12799374],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 15.46051863],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 0.13165412],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 16.58459142],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 17.01682783],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCNoon(date(iso), geo(loc)));
    }
  });

  it('getUTCMidnight', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 4.69189023],
      ['LA Standard Date', '2017-10-17', 'LA', 7.66535207],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 21.87679780],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', 23.42238409],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 14.12642200],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 3.46446150],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 12.13348221],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 4.58641356],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 5.01829184],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCMidnight(date(iso), geo(loc)));
    }
  });

  it('getTimeAtAzimuth', (t: TestContext) => {
    const cases: ArgCase[] = [
      ['NJ East', '2017-10-17', 'NJ', 90.0, 9.96630489],
      ['NJ West', '2017-10-17', 'NJ', 270.0, 23.43696124],
      ['LA East', '2017-10-17', 'LA', 90.0, 12.71802515],
      ['LA West', '2017-10-17', 'LA', 270.0, 2.63792459],
      ['Sydney East', '2020-02-29', 'SYDNEY', 90.0, 20.92601768],
      ['Sydney West', '2020-02-29', 'SYDNEY', 270.0, 7.34685571],
      ['Macapa East No Cross', '2000-01-01', 'MACAPA', 90.0, NO_EVENT],
      ['Polar East', '2017-06-21', 'NORWAY', 90.0, 6.01986389],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, azimuth, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getTimeAtAzimuth(date(iso), geo(loc), azimuth));
    }
  });

  it('getSolarElevation', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Noon', '2017-10-17 12:00:00', 'NJ', 8.24144641],
      ['NJ Evening', '2017-10-17 18:30:00', 'NJ', 33.57166079],
      ['LA Evening', '2017-10-17 20:00:00', 'LA', 46.19392802],
      ['Polar Midnight', '2017-06-21 00:00:00', 'NORWAY', 3.98549992],
      ['Sydney Morning', '2020-02-29 20:00:00', 'SYDNEY', 2.89090468],
      ['Macapa Local Noon', '2000-01-01 15:00:00', 'MACAPA', 65.99118866],
      ['Suva Afternoon', '2023-06-21 02:00:00', 'SUVA', 40.24646972],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      closeTo(t, calculator().getSolarElevation(instant(iso), geo(loc)), expected, DELTA, label);
    }
  });

  it('getSolarAzimuth', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Noon', '2017-10-17 12:00:00', 'NJ', 110.13757702],
      ['NJ Evening', '2017-10-17 18:30:00', 'NJ', 212.62160660],
      ['LA Evening', '2017-10-17 20:00:00', 'LA', 187.12536114],
      ['Polar Midnight', '2017-06-21 00:00:00', 'NORWAY', 8.01129603],
      ['Sydney Morning', '2020-02-29 20:00:00', 'SYDNEY', 97.32308820],
      ['Macapa Local Noon', '2000-01-01 15:00:00', 'MACAPA', 164.22298555],
      ['Suva Afternoon', '2023-06-21 02:00:00', 'SUVA', 325.62781823],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      closeTo(t, calculator().getSolarAzimuth(instant(iso), geo(loc)), expected, DELTA, label);
    }
  });

  it('getUTCSunriseAtZenith', (t: TestContext) => {
    const cases: ArgCase[] = [
      ['NJ Civil', '2017-10-17', 'NJ', 96.0, 10.70943766],
      ['NJ Nautical', '2017-10-17', 'NJ', 102.0, 10.17613755],
      ['NJ Astronomical', '2017-10-17', 'NJ', 108.0, 9.64457274],
      ['Sydney Civil', '2020-02-29', 'SYDNEY', 96.0, 19.27874263],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, zenith, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), zenith, true));
    }
  });

  it('getUTCSunriseWithoutElevationAdjustment', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ No Elev Adj', '2017-10-17', 'NJ', 11.17344124],
      ['Jerusalem No Elev Adj', '1955-02-26', 'JERUSALEM', 4.18885159],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), ZENITH, false));
    }
  });

  it('getUTCSunriseWithDeltaTDisabled', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ dT off', '2017-10-17', 'NJ', 11.13586773],
      ['Jerusalem dT off', '1955-02-26', 'JERUSALEM', 4.11871827],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      const calc = calculator();
      calc.setApplyDeltaT(false);
      assertUtcHour(t, label, expected, calc.getUTCSunrise(date(iso), geo(loc), ZENITH, true));
    }
  });

  /**
   * Near the poles the closed-form first guess can say an event happens on a day the Sun only almost reaches the requested angle.
   * The secant search then never converges; it must report no event (NaN), not its last guess. Example from the kosher-rust
   * comparison: on 2127-03-14 at -77.2688, -92.8693 (3965 m) the Sun only gets about 10.04 degrees below the horizon, so there is no
   * 10.2 degree (misheyakir) time.
   */
  it('unconvergedRiseSetIsNoEvent', (t: TestContext) => {
    t.plan(1);
    const location = new GeoLocation('Unconverged', -77.2688, -92.8693, 3965, 'UTC');
    const actual: number = calculator().getUTCSunrise(date('2127-03-14'), location, 100.2, true);
    t.assert.ok(Number.isNaN(actual), `expected NaN but got ${actual}`);
  });

  it('getTimeAtAzimuthRejectsUnsupportedAzimuth', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => calculator().getTimeAtAzimuth(date('2017-10-17'), geo('NJ'), 123.0), IllegalArgumentException);
  });

  // Tier-A independently verifiable reference: the published NREL Solar Position Algorithm example
  // (Reda & Andreas, NREL/TP-560-34302). 2003-10-17 12:30:30 local (tz -7 => 19:30:30 UTC).
  const nrelCalculator = (): SPACalculator => {
    const calc = new SPACalculator();
    calc.setDeltaTOverride(67.0);
    calc.setPressure(820);
    calc.setTemperature(11);
    return calc;
  };
  const nrelInstant = (): DateTime => instant('2003-10-17 19:30:30');
  const nrelLocation = (): GeoLocation => new GeoLocation('NREL Reference', 39.742476, -105.1786, 1830.14, UTC);

  it('getSolarElevationNrelReference', (t: TestContext) => {
    t.plan(1);
    closeTo(t, nrelCalculator().getSolarElevation(nrelInstant(), nrelLocation()), 39.888378, 0.001, 'NREL published topocentric elevation');
  });

  it('getSolarAzimuthNrelReference', (t: TestContext) => {
    t.plan(1);
    closeTo(t, nrelCalculator().getSolarAzimuth(nrelInstant(), nrelLocation()), 194.340241, 0.001, 'NREL published topocentric azimuth');
  });

  it('defaultsAndSetters', (t: TestContext) => {
    t.plan(8);
    const calc = new SPACalculator();
    t.assert.ok(calc.isApplyDeltaT());
    t.assert.strictEqual(calc.getDeltaTOverride(), null);
    closeTo(t, calc.getPressure(), 1013.25, 0);
    closeTo(t, calc.getTemperature(), 10.0, 0);

    calc.setDeltaTOverride(67.0);
    calc.setPressure(820);
    calc.setTemperature(11);
    calc.setApplyDeltaT(false);

    t.assert.strictEqual(calc.getDeltaTOverride(), 67.0);
    closeTo(t, calc.getPressure(), 820.0, 0);
    closeTo(t, calc.getTemperature(), 11.0, 0);
    t.assert.ok(!calc.isApplyDeltaT());
  });

  it('getCalculatorName', (t: TestContext) => {
    t.plan(1);
    t.assert.strictEqual(calculator().getCalculatorName(), 'NREL Solar Position Algorithm');
  });

  // Java compares the ΔT override with Objects.equals() on a Double: NaN equals NaN, and 0.0 differs from -0.0.
  it('equalsComparesDeltaTOverrideLikeDoubleEquals', (t: TestContext) => {
    t.plan(2);
    const a = new SPACalculator();
    const b = new SPACalculator();
    a.setDeltaTOverride(NaN);
    b.setDeltaTOverride(NaN);
    t.assert.ok(a.equals(b));
    a.setDeltaTOverride(0);
    b.setDeltaTOverride(-0);
    t.assert.ok(!a.equals(b));
  });
});
