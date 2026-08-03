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
      ['NJ Standard Date', '2017-10-17', 'NJ', 11.13593689],
      ['LA Standard Date', '2017-10-17', 'LA', 14.00756754],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 4.11873932],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 19.68293143],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 9.38998685],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 18.60534965],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 12.95741199],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 9.44912615],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), ZENITH, true));
    }
  });

  it('getUTCSunset', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 22.24099415],
      ['LA Standard Date', '2017-10-17', 'LA', 1.31843857],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 15.64512300],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 8.56367402],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 21.53102552],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 5.65791427],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 20.21191830],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 0.58028674],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunset(date(iso), geo(loc), ZENITH, true));
    }
  });

  it('getUTCNoon', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 16.69350885],
      ['LA Standard Date', '2017-10-17', 'LA', 19.66696009],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 9.87817106],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', 11.42056214],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 2.12799525],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 15.46051831],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 0.13165740],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 16.58459266],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 17.01689317],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCNoon(date(iso), geo(loc)));
    }
  });

  it('getUTCMidnight', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 4.69189152],
      ['LA Standard Date', '2017-10-17', 'LA', 7.66535335],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 21.87680310],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', 23.42238534],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 14.12642351],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 3.46446119],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 12.13348552],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 4.58641480],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 5.01835716],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCMidnight(date(iso), geo(loc)));
    }
  });

  it('getTimeAtAzimuth', (t: TestContext) => {
    const cases: ArgCase[] = [
      ['NJ East', '2017-10-17', 'NJ', 90.0, 9.96630382],
      ['NJ West', '2017-10-17', 'NJ', 270.0, 23.43696229],
      ['LA East', '2017-10-17', 'LA', 90.0, 12.71802376],
      ['LA West', '2017-10-17', 'LA', 270.0, 2.63792595],
      ['Sydney East', '2020-02-29', 'SYDNEY', 90.0, 20.92601636],
      ['Sydney West', '2020-02-29', 'SYDNEY', 270.0, 7.34685680],
      ['Macapa East No Cross', '2000-01-01', 'MACAPA', 90.0, NO_EVENT],
      ['Polar East', '2017-06-21', 'NORWAY', 90.0, 6.01986373],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, azimuth, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getTimeAtAzimuth(date(iso), geo(loc), azimuth));
    }
  });

  it('getSolarElevation', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Noon', '2017-10-17 12:00:00', 'NJ', 8.24142367],
      ['NJ Evening', '2017-10-17 18:30:00', 'NJ', 33.57165658],
      ['LA Evening', '2017-10-17 20:00:00', 'LA', 46.19391692],
      ['Polar Midnight', '2017-06-21 00:00:00', 'NORWAY', 3.98549481],
      ['Sydney Morning', '2020-02-29 20:00:00', 'SYDNEY', 2.89087872],
      ['Macapa Local Noon', '2000-01-01 15:00:00', 'MACAPA', 65.99118480],
      ['Suva Afternoon', '2023-06-21 02:00:00', 'SUVA', 40.24649656],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      closeTo(t, calculator().getSolarElevation(instant(iso), geo(loc)), expected, DELTA, label);
    }
  });

  it('getSolarAzimuth', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Noon', '2017-10-17 12:00:00', 'NJ', 110.13757333],
      ['NJ Evening', '2017-10-17 18:30:00', 'NJ', 212.62157928],
      ['LA Evening', '2017-10-17 20:00:00', 'LA', 187.12533185],
      ['Polar Midnight', '2017-06-21 00:00:00', 'NORWAY', 8.01127958],
      ['Sydney Morning', '2020-02-29 20:00:00', 'SYDNEY', 97.32308776],
      ['Macapa Local Noon', '2000-01-01 15:00:00', 'MACAPA', 164.22300003],
      ['Suva Afternoon', '2023-06-21 02:00:00', 'SUVA', 325.62786587],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      closeTo(t, calculator().getSolarAzimuth(instant(iso), geo(loc)), expected, DELTA, label);
    }
  });

  it('getUTCSunriseAtZenith', (t: TestContext) => {
    const cases: ArgCase[] = [
      ['NJ Civil', '2017-10-17', 'NJ', 96.0, 10.70943974],
      ['NJ Nautical', '2017-10-17', 'NJ', 102.0, 10.17613961],
      ['NJ Astronomical', '2017-10-17', 'NJ', 108.0, 9.64457480],
      ['Sydney Civil', '2020-02-29', 'SYDNEY', 96.0, 19.27874463],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, zenith, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), zenith, true));
    }
  });

  it('getUTCSunriseWithoutElevationAdjustment', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ No Elev Adj', '2017-10-17', 'NJ', 11.17344334],
      ['Jerusalem No Elev Adj', '1955-02-26', 'JERUSALEM', 4.18885558],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), ZENITH, false));
    }
  });

  it('getUTCSunriseWithDeltaTDisabled', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ dT off', '2017-10-17', 'NJ', 11.13586818],
      ['Jerusalem dT off', '1955-02-26', 'JERUSALEM', 4.11871824],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      const calc = calculator();
      calc.setApplyDeltaT(false);
      assertUtcHour(t, label, expected, calc.getUTCSunrise(date(iso), geo(loc), ZENITH, true));
    }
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
    closeTo(t, nrelCalculator().getSolarElevation(nrelInstant(), nrelLocation()), 39.888378, 0.001,
        'NREL published topocentric elevation');
  });

  it('getSolarAzimuthNrelReference', (t: TestContext) => {
    t.plan(1);
    closeTo(t, nrelCalculator().getSolarAzimuth(nrelInstant(), nrelLocation()), 194.340241, 0.001,
        'NREL published topocentric azimuth');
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
