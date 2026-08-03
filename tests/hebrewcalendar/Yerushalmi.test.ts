// Ported from KosherJava UT_YerushalmiTest.java
// Note: JewishCalendar.getDafYomiYerushalmi() is unsupported in KosherZmanim; the static
// YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar) is used instead (see CLAUDE.md).
import { describe, it, type TestContext } from 'node:test';

import { YerushalmiYomiCalculator } from '../../src/hebrewcalendar/YerushalmiYomiCalculator.ts';
import { JewishCalendar } from '../../src/hebrewcalendar/JewishCalendar.ts';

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
});
