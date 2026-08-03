// Ported from KosherJava util/SunTimesCalculatorTest.java
// The SunTimesCalculator (USNO "Almanac for Computers" algorithm) returns NaN for polar noon/midnight
// and does not implement elevation/azimuth/time-at-azimuth (those throw UnsupportedError in KosherZmanim).
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { SunTimesCalculator } from '../../src/util/SunTimesCalculator.ts';
import { UnsupportedError } from '../../src/polyfills/errors.ts';
import { geo } from '../TestLocations.ts';
import { closeTo } from '../helpers.ts';

const DELTA = 1e-8;
const ZENITH = 90.0;
const NO_EVENT = Number.NaN;

const calculator = (): SunTimesCalculator => new SunTimesCalculator();
const date = (iso: string): DateTime => DateTime.fromISO(iso, { zone: 'utc' });

function assertUtcHour(t: TestContext, label: string, expected: number, actual: number): void {
  if (Number.isNaN(expected)) {
    t.assert.ok(Number.isNaN(actual), `${label} should have no event (NaN)`);
  } else {
    closeTo(t, actual, expected, DELTA, label);
  }
}

type HourCase = [label: string, iso: string, loc: string, expected: number];
type ZenithCase = [label: string, iso: string, loc: string, zenith: number, expected: number];

describe('Test SunTimesCalculator', () => {
  it('getUTCSunrise', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 11.12643745],
      ['LA Standard Date', '2017-10-17', 'LA', 14.00076197],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 4.11037446],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 19.68724563],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 9.39464043],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 18.60351329],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 12.95527929],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 9.43972880],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), ZENITH, true));
    }
  });

  it('getUTCSunset', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 22.25383390],
      ['LA Standard Date', '2017-10-17', 'LA', 1.32889810],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 15.65101844],
      ['Norway Polar Solstice', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 8.56114598],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 21.53593703],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 5.65641338],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 20.20896383],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 0.57971462],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunset(date(iso), geo(loc), ZENITH, true));
    }
  });

  it('getUTCNoon', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 16.69011947],
      ['LA Standard Date', '2017-10-17', 'LA', 19.66482200],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 9.88071908],
      ['Norway Polar No Noon', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 2.12420286],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 15.46529012],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 0.12996327],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 16.58212152],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 17.00973685],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCNoon(date(iso), geo(loc)));
    }
  });

  it('getUTCMidnight', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ Standard Date', '2017-10-17', 'NJ', 4.69011947],
      ['LA Standard Date', '2017-10-17', 'LA', 7.66482200],
      ['Jerusalem Hist. Date', '1955-02-26', 'JERUSALEM', 21.88071908],
      ['Norway Polar No Midnight', '2017-06-21', 'NORWAY', NO_EVENT],
      ['Sydney Leap Day', '2020-02-29', 'SYDNEY', 14.12420286],
      ['Macapa Equator New Year', '2000-01-01', 'MACAPA', 3.46529012],
      ['Suva Fiji Solstice', '2023-06-21', 'SUVA', 12.12996327],
      ['Ushuaia Southern Winter', '2017-06-21', 'USHUAIA', 4.58212152],
      ['NJ Future DeltaT', '2100-07-04', 'NJ', 5.00973685],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCMidnight(date(iso), geo(loc)));
    }
  });

  it('getUTCSunriseAtZenith', (t: TestContext) => {
    const cases: ZenithCase[] = [
      ['NJ Civil', '2017-10-17', 'NJ', 96.0, 10.70056986],
      ['NJ Nautical', '2017-10-17', 'NJ', 102.0, 10.16784691],
      ['NJ Astronomical', '2017-10-17', 'NJ', 108.0, 9.63665090],
      ['Sydney Civil', '2020-02-29', 'SYDNEY', 96.0, 19.28346936],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, zenith, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), zenith, true));
    }
  });

  it('getUTCSunriseWithoutElevationAdjustment', (t: TestContext) => {
    const cases: HourCase[] = [
      ['NJ No Elev Adj', '2017-10-17', 'NJ', 11.16388056],
      ['Jerusalem No Elev Adj', '1955-02-26', 'JERUSALEM', 4.18050398],
    ];
    t.plan(cases.length);
    for (const [label, iso, loc, expected] of cases) {
      assertUtcHour(t, label, expected, calculator().getUTCSunrise(date(iso), geo(loc), ZENITH, false));
    }
  });

  it('getTimeAtAzimuthUnsupported', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => calculator().getTimeAtAzimuth(date('2017-10-17'), geo('NJ'), 90.0), UnsupportedError);
  });

  it('getSolarElevationUnsupported', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => calculator().getSolarElevation(date('2017-10-17T12:00:00Z'), geo('NJ')), UnsupportedError);
  });

  it('getSolarAzimuthUnsupported', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => calculator().getSolarAzimuth(date('2017-10-17T12:00:00Z'), geo('NJ')), UnsupportedError);
  });

  it('getCalculatorName', (t: TestContext) => {
    t.plan(1);
    t.assert.strictEqual(calculator().getCalculatorName(), 'US Naval Almanac Algorithm');
  });
});
