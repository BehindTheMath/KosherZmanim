// Ported from KosherJava util/MeeusCalculatorTest.java
// Regression coverage for MeeusCalculator, the higher-accuracy Jean Meeus (VSOP87) engine with ΔT support.
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { MeeusCalculator } from '../../src/util/MeeusCalculator.ts';
import { GeoLocation } from '../../src/util/GeoLocation.ts';
import { IllegalArgumentException } from '../../src/polyfills/errors.ts';
import { geo, UTC } from '../TestLocations.ts';
import { closeTo } from '../helpers.ts';

const DELTA = 1e-8;
const ZENITH = 90.0;
const NO_EVENT = Number.NaN;

const calculator = (): MeeusCalculator => new MeeusCalculator();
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

describe('Test MeeusCalculator', () => {
  it('getUTCSunrise', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 11.13565507],
      ['LA Standard Date', '2017-10-17', 'LA', 14.00730639],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 4.11849856],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 19.68266925],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 9.38974837],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 18.60510228],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 12.95697826],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 9.44873166],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), ZENITH, true));
    }
  });

  it('getUTCSunset', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 22.24115497],
      ['LA Standard Date', '2017-10-17', 'LA', 1.31857880],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 15.64527430],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 8.56381339],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 21.53114700],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 5.65803778],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 20.21223110],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 0.58039250],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunset(date(iso), geo(loc), ZENITH, true));
    }
  });

  it('getUTCNoon', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 16.69344845],
      ['LA Standard Date', '2017-10-17', 'LA', 19.66689969],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 9.87812628],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', 11.42050168],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 2.12793408],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 15.46045983],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 0.13159547],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 16.58453220],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 17.01674900],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCNoon(date(iso), geo(loc)));
    }
  });

  it('getUTCMidnight', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 4.69183111],
      ['LA Standard Date', '2017-10-17', 'LA', 7.66529295],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 21.87675832],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', 23.42232487],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 14.12636235],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 3.46440271],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 12.13342359],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 4.58635433],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 5.01821298],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCMidnight(date(iso), geo(loc)));
    }
  });

  it('getTimeAtAzimuth', (t: TestContext) => {
    const cases: ArgCase[] = [
      ['NJ East', '2017-10-17', 'NJ', 90.0, 9.96630242],
      ['NJ West', '2017-10-17', 'NJ', 270.0, 23.43696025],
      ['LA East', '2017-10-17', 'LA', 90.0, 12.71802243],
      ['LA West', '2017-10-17', 'LA', 270.0, 2.63792382],
      ['Sydney East', '2020-02-29', 'SYDNEY', 90.0, 20.92601400],
      ['Sydney West', '2020-02-29', 'SYDNEY', 270.0, 7.34685529],
      ['Macapa East No Cross', '2000-01-01', 'MACAPA', 90.0, NO_EVENT],
      ['Polar East', '2017-06-21', 'NORWAY', 90.0, 6.01986159],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, azimuth, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getTimeAtAzimuth(date(iso), geo(loc), azimuth));
    }
  });

  it('getSolarElevation', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Noon', '2017-10-17 12:00:00', 'NJ', 8.24234881],
      ['NJ Evening', '2017-10-17 18:30:00', 'NJ', 33.57213757],
      ['LA Evening', '2017-10-17 20:00:00', 'LA', 46.19473579],
      ['Polar Midnight', '2017-06-21 00:00:00', 'NORWAY', 3.98711013],
      ['Sydney Morning', '2020-02-29 20:00:00', 'SYDNEY', 2.89445709],
      ['Macapa Local Noon', '2000-01-01 15:00:00', 'MACAPA', 65.99208585],
      ['Suva Afternoon', '2023-06-21 02:00:00', 'SUVA', 40.24688524],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      closeTo(t, calculator().getSolarElevation(instant(iso), geo(loc)), expected, DELTA, label);
    }
  });

  it('getSolarAzimuth', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Noon', '2017-10-17 12:00:00', 'NJ', 110.13820751],
      ['NJ Evening', '2017-10-17 18:30:00', 'NJ', 212.62255322],
      ['LA Evening', '2017-10-17 20:00:00', 'LA', 187.12661462],
      ['Polar Midnight', '2017-06-21 00:00:00', 'NORWAY', 8.01211355],
      ['Sydney Morning', '2020-02-29 20:00:00', 'SYDNEY', 97.32257044],
      ['Macapa Local Noon', '2000-01-01 15:00:00', 'MACAPA', 164.22488663],
      ['Suva Afternoon', '2023-06-21 02:00:00', 'SUVA', 325.62695543],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      closeTo(t, calculator().getSolarAzimuth(instant(iso), geo(loc)), expected, DELTA, label);
    }
  });

  it('getUTCSunriseAtZenith', (t: TestContext) => {
    const cases: ArgCase[] = [
      ['NJ Civil', '2017-10-17', 'NJ', 96.0, 10.70916170],
      ['NJ Nautical', '2017-10-17', 'NJ', 102.0, 10.17586674],
      ['NJ Astronomical', '2017-10-17', 'NJ', 108.0, 9.64430764],
      ['Sydney Civil', '2020-02-29', 'SYDNEY', 96.0, 19.27848095],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, zenith, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), zenith, true));
    }
  });

  it('getUTCSunriseWithoutElevationAdjustment', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ No Elev Adj', '2017-10-17', 'NJ', 11.17316120],
      ['Jerusalem No Elev Adj', '1955-02-26', 'JERUSALEM', 4.18861444],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), ZENITH, false));
    }
  });

  it('getUTCSunriseWithDeltaTDisabled', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ dT off', '2017-10-17', 'NJ', 11.13563996],
      ['Jerusalem dT off', '1955-02-26', 'JERUSALEM', 4.11850671],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      const calc = calculator();
      calc.setApplyDeltaT(false);
      assertUtcHour(t, label, expected, calc.getUTCSunrise(date(iso), geo(loc), ZENITH, true));
    }
  });

  /**
   * Days when the Sun only just reaches the zenith, around midnight. Using the Sun's declination at noon the zenith looks
   * out of reach, but using the declination at solar midnight it is reached, so these return a time rather than NaN.
   */
  it('getUTCSunRiseSetWhenOnlyJustReached', (t: TestContext) => {
    const london = new GeoLocation('London', 51.5074, -0.1278, 0, UTC);
    const arctic = new GeoLocation('Arctic', 75.51550698948259, -0.9961193842273985, 1516.0617032522935, UTC);
    const cases: [label: string, location: GeoLocation, iso: string, zenith: number, sunrise: boolean, expected: number][] = [
      ['London 16.1\u00b0 alos, Sun just reaches it', london, '2024-06-03', 106.1, true, 0.17268715],
      ['London 18\u00b0 tzais, Sun just reaches it', london, '2024-07-20', 108.0, false, 23.85897993],
      ['75.5\u00b0N sunrise just after midnight', arctic, '2093-04-22', ZENITH, true, 0.22098753],
    ];
    t.plan(cases.length);
    for (const [label, location, iso, zenith, sunrise, expected] of cases) {
      const actual: number = sunrise
        ? calculator().getUTCSunrise(date(iso), location, zenith, zenith === ZENITH)
        : calculator().getUTCSunset(date(iso), location, zenith, zenith === ZENITH);
      assertUtcHour(t, label, expected, actual);
    }
  });

  it('getTimeAtAzimuthRejectsUnsupportedAzimuth', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => calculator().getTimeAtAzimuth(date('2017-10-17'), geo('NJ'), 123.0), IllegalArgumentException);
  });

  it('getCalculatorName', (t: TestContext) => {
    t.plan(1);
    t.assert.strictEqual(calculator().getCalculatorName(), 'Jean Meeus Higher-Accuracy (VSOP87) Algorithm');
  });
});
