// Ported from KosherJava util/NOAACalculatorTest.java
// Regression coverage for NOAACalculator, the library's default sunrise/sunset engine. Expected values
// are the library's own current output asserted to 8 decimals.
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { NOAACalculator } from '../../src/util/NOAACalculator.ts';
import { GeoLocation } from '../../src/util/GeoLocation.ts';
import { IllegalArgumentException } from '../../src/polyfills/errors.ts';
import { geo, UTC } from '../TestLocations.ts';
import { closeTo } from '../helpers.ts';

const DELTA = 1e-8;
const ZENITH = 90.0; // AstronomicalCalculator.GEOMETRIC_ZENITH
const NO_EVENT = Number.NaN;

const calculator = (): NOAACalculator => new NOAACalculator();
const date = (iso: string): DateTime => DateTime.fromISO(iso, { zone: 'utc' });
const instant = (isoDateTime: string): DateTime => DateTime.fromFormat(isoDateTime, 'yyyy-MM-dd HH:mm:ss', { zone: 'utc' });

function assertUtcHour(t: TestContext, label: string, expected: number, actual: number): void {
  if (Number.isNaN(expected)) {
    t.assert.ok(Number.isNaN(actual), `${label} should have no event (NaN)`);
  } else {
    closeTo(t, actual, expected, DELTA, label);
  }
}

type HourCase = [label: string, iso: string, loc: string, expected: number];

describe('Test NOAACalculator', () => {
  it('getUTCSunrise', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 11.13540831],
      ['LA Standard Date', '2017-10-17', 'LA', 14.00704301],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 4.11872483],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 19.68246214],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 9.39008078],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 18.60488873],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 12.95743787],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 9.44903860],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      const actual = calculator().getUTCSunrise(date(iso), geo(loc), ZENITH, true);
      assertUtcHour(t, label, expected, actual);
    }
  });

  it('getUTCSunset', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 22.24081501],
      ['LA Standard Date', '2017-10-17', 'LA', 1.31823827],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 15.64544001],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 8.56373515],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 21.53146217],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 5.65781259],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 20.21256620],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 0.58065990],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      const actual = calculator().getUTCSunset(date(iso), geo(loc), ZENITH, true);
      assertUtcHour(t, label, expected, actual);
    }
  });

  it('getUTCNoon', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 16.69315478],
      ['LA Standard Date', '2017-10-17', 'LA', 19.66659743],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 9.87832210],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', 11.42090460],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 2.12779094],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 15.46078241],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 0.13137581],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 16.58492880],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 17.01703523],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      const actual = calculator().getUTCNoon(date(iso), geo(loc));
      assertUtcHour(t, label, expected, actual);
    }
  });

  it('getUTCMidnight', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 4.69150247],
      ['LA Standard Date', '2017-10-17', 'LA', 7.66495567],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 21.87692914],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', 23.42271259],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 14.12619634],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 3.46470789],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 12.13318970],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 4.58673539],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 5.01848806],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      const actual = calculator().getUTCMidnight(date(iso), geo(loc));
      assertUtcHour(t, label, expected, actual);
    }
  });

  it('getTimeAtAzimuth', (t: TestContext) => {
    const cases: [string, string, string, number, number][] = [
      ['NJ East', '2017-10-17', 'NJ', 90.0, 9.96599151],
      ['NJ West', '2017-10-17', 'NJ', 270.0, 23.43667951],
      ['LA East', '2017-10-17', 'LA', 90.0, 12.71769344],
      ['LA West', '2017-10-17', 'LA', 270.0, 2.63764230],
      ['Sydney East', '2020-02-29', 'SYDNEY', 90.0, 20.92605878],
      ['Sydney West', '2020-02-29', 'SYDNEY', 270.0, 7.34651923],
      ['Macapa East No Cross', '2000-01-01', 'MACAPA', 90.0, NO_EVENT],
      ['Polar East', '2017-06-21', 'NORWAY', 90.0, 6.02028371],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, azimuth, expected] of cases) {
      const actual = calculator().getTimeAtAzimuth(date(iso), geo(loc), azimuth);
      assertUtcHour(t, label, expected, actual);
    }
  });

  it('getSolarElevation', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Noon', '2017-10-17 12:00:00', 'NJ', 8.24496867],
      ['NJ Evening', '2017-10-17 18:30:00', 'NJ', 33.56992906],
      ['LA Evening', '2017-10-17 20:00:00', 'LA', 46.19384884],
      ['Polar Midnight', '2017-06-21 00:00:00', 'NORWAY', 3.98724677],
      ['Sydney Morning', '2020-02-29 20:00:00', 'SYDNEY', 2.89748529],
      ['Macapa Local Noon', '2000-01-01 15:00:00', 'MACAPA', 65.99072692],
      ['Suva Afternoon', '2023-06-21 02:00:00', 'SUVA', 40.24513182],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      const actual = calculator().getSolarElevation(instant(iso), geo(loc));
      closeTo(t, actual, expected, DELTA, label);
    }
  });

  it('getSolarAzimuth', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Noon', '2017-10-17 12:00:00', 'NJ', 110.14145579],
      ['NJ Evening', '2017-10-17 18:30:00', 'NJ', 212.62717267],
      ['LA Evening', '2017-10-17 20:00:00', 'LA', 187.13298966],
      ['Polar Midnight', '2017-06-21 00:00:00', 'NORWAY', 8.00635444],
      ['Sydney Morning', '2020-02-29 20:00:00', 'SYDNEY', 97.32262775],
      ['Macapa Local Noon', '2000-01-01 15:00:00', 'MACAPA', 164.21440268],
      ['Suva Afternoon', '2023-06-21 02:00:00', 'SUVA', 325.62368833],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      const actual = calculator().getSolarAzimuth(instant(iso), geo(loc));
      closeTo(t, actual, expected, DELTA, label);
    }
  });

  it('getUTCSunriseAtZenith', (t: TestContext) => {
    const cases: [string, string, string, number, number][] = [
      ['NJ Civil', '2017-10-17', 'NJ', 96.0, 10.70891556],
      ['NJ Nautical', '2017-10-17', 'NJ', 102.0, 10.17562194],
      ['NJ Astronomical', '2017-10-17', 'NJ', 108.0, 9.64406486],
      ['Sydney Civil', '2020-02-29', 'SYDNEY', 96.0, 19.27827196],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, zenith, expected] of cases) {
      const actual = calculator().getUTCSunrise(date(iso), geo(loc), zenith, true);
      assertUtcHour(t, label, expected, actual);
    }
  });

  it('getUTCSunriseWithoutElevationAdjustment', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ No Elev Adj', '2017-10-17', 'NJ', 11.17291440],
      ['Jerusalem No Elev Adj', '1955-02-26', 'JERUSALEM', 4.18884065],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      const actual = calculator().getUTCSunrise(date(iso), geo(loc), ZENITH, false);
      assertUtcHour(t, label, expected, actual);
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
      ['London 16.1\u00b0 alos, Sun just reaches it', london, '2024-06-03', 106.1, true, 0.17183556],
      ['London 18\u00b0 tzais, Sun just reaches it', london, '2024-07-20', 108.0, false, 23.85934340],
      ['75.5\u00b0N sunrise just after midnight', arctic, '2093-04-22', ZENITH, true, 0.21591651],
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
    t.assert.strictEqual(calculator().getCalculatorName(), 'US National Oceanic and Atmospheric Administration Algorithm');
  });
});
