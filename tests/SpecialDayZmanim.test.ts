// Ported from KosherJava SpecialDayZmanimTest.java
// Location- and date-gated zmanim of ComprehensiveZmanimCalendar: chametz times (Erev Pesach), Kidush
// Levana / molad times (lunar-month windows), and the polar zmanim (Arctic polar day/night).
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { ComprehensiveZmanimCalendar } from '../src/ComprehensiveZmanimCalendar.ts';
import { lakewood, norway } from './TestLocations.ts';
import { assertInstant } from './helpers.ts';

function calendarFor(date: DateTime): ComprehensiveZmanimCalendar {
  const calendar = new ComprehensiveZmanimCalendar(lakewood());
  calendar.setLocalDate(date);
  return calendar;
}

function norwayCalendarFor(date: DateTime): ComprehensiveZmanimCalendar {
  const calendar = new ComprehensiveZmanimCalendar(norway('Europe/Oslo'));
  calendar.setLocalDate(date);
  return calendar;
}

// 14 Nissan 5777 (Erev Pesach) falls on 2017-04-10.
const EREV_PESACH = DateTime.utc(2017, 4, 10);
// 2017-06-21 (summer solstice) is inside the polar day at the Norway fixture: no ordinary sunrise or sunset.
const NORWAY_POLAR_DAY = DateTime.utc(2017, 6, 21);
const ORDINARY_DAY = DateTime.utc(2017, 10, 17);

describe('Test SpecialDayZmanim', () => {
  it('chametzTimesOnErevPesach', (t: TestContext) => {
    t.plan(12);
    const calendar = calendarFor(EREV_PESACH);

    // All ten sof zman achilas/biur chametz opinions must produce a time on Erev Pesach.
    t.assert.notStrictEqual(calendar.getSofZmanAchilasChametzGRA(), null);
    t.assert.notStrictEqual(calendar.getSofZmanAchilasChametzMGA72Minutes(), null);
    t.assert.notStrictEqual(calendar.getSofZmanAchilasChametzMGA72MinutesZmanis(), null);
    t.assert.notStrictEqual(calendar.getSofZmanAchilasChametzMGA16Point1Degrees(), null);
    t.assert.notStrictEqual(calendar.getSofZmanAchilasChametzBaalHatanya(), null);
    t.assert.notStrictEqual(calendar.getSofZmanBiurChametzGRA(), null);
    t.assert.notStrictEqual(calendar.getSofZmanBiurChametzMGA72Minutes(), null);
    t.assert.notStrictEqual(calendar.getSofZmanBiurChametzMGA72MinutesZmanis(), null);
    t.assert.notStrictEqual(calendar.getSofZmanBiurChametzMGA16Point1Degrees(), null);
    t.assert.notStrictEqual(calendar.getSofZmanBiurChametzBaalHatanya(), null);

    // Regression on the GRA opinions; biur (end of the 5th hour) is one shaah zmanis after achilas (end of the 4th).
    assertInstant(t, 'achilasGRA', '2017-04-10T14:47:45.675920561Z', calendar.getSofZmanAchilasChametzGRA());
    assertInstant(t, 'biurGRA', '2017-04-10T15:53:07.762314340Z', calendar.getSofZmanBiurChametzGRA());
  });

  it('chametzTimesAreNullOnAnOrdinaryDay', (t: TestContext) => {
    t.plan(2);
    const calendar = calendarFor(ORDINARY_DAY);
    t.assert.strictEqual(calendar.getSofZmanAchilasChametzGRA(), null);
    t.assert.strictEqual(calendar.getSofZmanBiurChametzGRA(), null);
  });

  it('zmanMoladAndTchilasKidushLevana', (t: TestContext) => {
    t.plan(3);
    // The molad of Cheshvan 5778 (the moment itself falls on 2017-10-20).
    assertInstant(t, 'zmanMolad', '2017-10-20T09:52:00.170666666Z', calendarFor(DateTime.utc(2017, 10, 20)).getZmanMolad());

    // Earliest Kidush Levana: 3 days and 7 days after the molad.
    assertInstant(t, 'tchilas3Days', '2017-10-23T09:52:00.170666666Z',
        calendarFor(DateTime.utc(2017, 10, 23)).getTchilasZmanKidushLevana3Days());
    assertInstant(t, 'tchilas7Days', '2017-10-27T09:52:00.170666666Z',
        calendarFor(DateTime.utc(2017, 10, 27)).getTchilasZmanKidushLevana7Days());
  });

  it('sofZmanKidushLevana', (t: TestContext) => {
    t.plan(2);
    // Latest Kidush Levana for the month whose molad was in late September 2017 (sayable through 2017-10-05).
    assertInstant(t, 'sof15Days', '2017-10-05T21:07:56.837333333Z',
        calendarFor(DateTime.utc(2017, 10, 5)).getSofZmanKidushLevana15Days());
    assertInstant(t, 'sofBetweenMoldos', '2017-10-05T15:29:58.503333333Z',
        calendarFor(DateTime.utc(2017, 10, 5)).getSofZmanKidushLevanaBetweenMoldos());
  });

  it('kidushLevanaIsNullOutsideItsWindow', (t: TestContext) => {
    t.plan(3);
    // 2017-10-17 is past the previous month's sof zman and before the next month's tchilas zman.
    const calendar = calendarFor(ORDINARY_DAY);
    t.assert.strictEqual(calendar.getZmanMolad(), null);
    t.assert.strictEqual(calendar.getTchilasZmanKidushLevana3Days(), null);
    t.assert.strictEqual(calendar.getSofZmanKidushLevana15Days(), null);
  });

  it('polarZmanimDuringPolarDay', (t: TestContext) => {
    t.plan(7);
    const calendar = norwayCalendarFor(NORWAY_POLAR_DAY);

    // Precondition: there is genuinely no sunrise/sunset here, which is what activates the polar alternatives.
    t.assert.strictEqual(calendar.getSunrise(), null);
    t.assert.strictEqual(calendar.getSunset(), null);

    // Ben Ish Chai: use the sun's crossing of due east (90) / due west (270) as the "sunrise"/"sunset".
    assertInstant(t, 'polarSunriseBenIshChai', '2017-06-21T06:01:13.021342105Z', calendar.getPolarSunriseBenIshChai());
    assertInstant(t, 'polarSunsetBenIshChai', '2017-06-21T16:49:17.587975180Z', calendar.getPolarSunsetBenIshChai());
    assertInstant(t, 'polarPlagBenIshChai', '2017-06-21T15:41:47.112284232Z', calendar.getPolarPlagHaminchaBenIshChai());

    // Teshuvos Vehanhagos: during polar summer the start of day is chatzos halayla.
    assertInstant(t, 'polarStartOfDayTeshuvos', '2017-06-21T23:25:21.765329979Z',
        calendar.getPolarStartOfDayTeshuvosVehanhagos());
    assertInstant(t, 'polarPlagTeshuvos', '2017-06-21T20:55:21.765329979Z',
        calendar.getPolarPlagHaminchaTeshuvosVehanhagos());
  });

  it('polarZmanimAreNullWhereSunRisesAndSets', (t: TestContext) => {
    t.plan(5);
    // At the temperate Lakewood fixture the sun rises and sets normally, so the polar alternatives do not apply.
    const calendar = calendarFor(ORDINARY_DAY);
    t.assert.strictEqual(calendar.getPolarSunriseBenIshChai(), null);
    t.assert.strictEqual(calendar.getPolarSunsetBenIshChai(), null);
    t.assert.strictEqual(calendar.getPolarPlagHaminchaBenIshChai(), null);
    t.assert.strictEqual(calendar.getPolarStartOfDayTeshuvosVehanhagos(), null);
    t.assert.strictEqual(calendar.getPolarPlagHaminchaTeshuvosVehanhagos(), null);
  });
});
