// Ported from KosherJava UT_YerushalmiTest.java
// Note: JewishCalendar.getDafYomiYerushalmi() is unsupported in KosherZmanim; the static
// YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar) is used instead (see CLAUDE.md).
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { YerushalmiYomiCalculator } from '../../src/hebrewcalendar/YerushalmiYomiCalculator.ts';
import { JewishCalendar } from '../../src/hebrewcalendar/JewishCalendar.ts';

function assertDaf(t: TestContext, date: DateTime, masechtaNumber: number, daf: number): void {
  const dafYomi = YerushalmiYomiCalculator.getDafYomiYerushalmi(new JewishCalendar(date));
  t.assert.strictEqual(dafYomi?.getMasechtaNumber(), masechtaNumber, date.toISODate());
  t.assert.strictEqual(dafYomi?.getDaf(), daf, date.toISODate());
}

describe('Test UT_Yerushalmi', () => {
  it('testCorrectDaf1', (t: TestContext) => {
    t.plan(2);
    const jewishCalendar = new JewishCalendar(5777, JewishCalendar.ELUL, 10);
    t.assert.strictEqual(YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar)!.getDaf(), 8);
    t.assert.strictEqual(YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar)!.getMasechtaNumber(), 29);
  });

  it('testCorrectDaf2', (t: TestContext) => {
    t.plan(2);
    const jewishCalendar = new JewishCalendar(5744, JewishCalendar.KISLEV, 1);
    t.assert.strictEqual(YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar)!.getDaf(), 26);
    t.assert.strictEqual(YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar)!.getMasechtaNumber(), 32);
  });

  it('testCorrectDaf3', (t: TestContext) => {
    t.plan(2);
    const jewishCalendar = new JewishCalendar(5782, JewishCalendar.SIVAN, 1);
    t.assert.strictEqual(YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar)!.getDaf(), 15);
    t.assert.strictEqual(YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar)!.getMasechtaNumber(), 33);
  });

  it('testCorrectSpecialDate', (t: TestContext) => {
    t.plan(3);
    let jewishCalendar = new JewishCalendar(5775, JewishCalendar.TISHREI, 10);
    t.assert.strictEqual(YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar), null);

    jewishCalendar = new JewishCalendar(5783, JewishCalendar.AV, 9);
    t.assert.strictEqual(YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar), null);

    jewishCalendar = new JewishCalendar(5775, JewishCalendar.AV, 10); // 9 Av delayed to Sunday 10 Av
    t.assert.strictEqual(YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar), null);
  });

  /**
   * The cycle ending in 2172 is extended for Tisha B'Av 5932. It still has every daf, ending with Niddah 13 on
   * 7 August 2172.
   */
  it('testCycleExtendedForTishaBav', (t: TestContext) => {
    t.plan(6);
    assertDaf(t, DateTime.utc(2172, 8, 6), 38, 12);
    assertDaf(t, DateTime.utc(2172, 8, 7), 38, 13);
    assertDaf(t, DateTime.utc(2172, 8, 8), 0, 1);
  });

  /**
   * Tisha B'Av 6240 falls the day before the last daf of a cycle. The cycle still has every daf, ending with
   * Niddah 13 on 16 August 2480, and the next one starts with Berachos 1.
   */
  it('testCycleWithTishaBavBeforeItsLastDaf', (t: TestContext) => {
    t.plan(7);
    assertDaf(t, DateTime.utc(2480, 8, 14), 38, 12);
    t.assert.strictEqual(YerushalmiYomiCalculator.getDafYomiYerushalmi(new JewishCalendar(DateTime.utc(2480, 8, 15))), null);
    assertDaf(t, DateTime.utc(2480, 8, 16), 38, 13);
    assertDaf(t, DateTime.utc(2480, 8, 17), 0, 1);
  });
});
