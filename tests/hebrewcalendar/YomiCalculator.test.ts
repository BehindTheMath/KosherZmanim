// Ported from KosherJava YomiCalculatorTest.java
// Note: JewishCalendar.getDafYomiBavli() is unsupported in KosherZmanim; the static
// YomiCalculator.getDafYomiBavli(jewishCalendar) is used instead (see CLAUDE.md).
import { describe, it, type TestContext } from 'node:test';

import { Daf } from '../../src/hebrewcalendar/Daf.ts';
import { YomiCalculator } from '../../src/hebrewcalendar/YomiCalculator.ts';
import { JewishDate } from '../../src/hebrewcalendar/JewishDate.ts';
import { JewishCalendar } from '../../src/hebrewcalendar/JewishCalendar.ts';

describe('Test YomiCalculator', () => {
  it('testCorrectDaf1', (t: TestContext) => {
    t.plan(2);
    const jewishCalendar: JewishCalendar = new JewishCalendar(5685, JewishDate.KISLEV, 12);
    const daf: Daf = YomiCalculator.getDafYomiBavli(jewishCalendar);
    t.assert.strictEqual(daf.getMasechtaNumber(), 5);
    t.assert.strictEqual(daf.getDaf(), 2);
  });

  it('testCorrectDaf2', (t: TestContext) => {
    t.plan(2);
    const jewishCalendar: JewishCalendar = new JewishCalendar(5736, JewishDate.ELUL, 26);
    const daf: Daf = YomiCalculator.getDafYomiBavli(jewishCalendar);
    t.assert.strictEqual(daf.getMasechtaNumber(), 4);
    t.assert.strictEqual(daf.getDaf(), 14);
  });

  it('testCorrectDaf3', (t: TestContext) => {
    t.plan(2);
    const jewishCalendar: JewishCalendar = new JewishCalendar(5777, JewishDate.ELUL, 10);
    const daf: Daf = YomiCalculator.getDafYomiBavli(jewishCalendar);
    t.assert.strictEqual(daf.getMasechtaNumber(), 23);
    t.assert.strictEqual(daf.getDaf(), 47);
  });
});
