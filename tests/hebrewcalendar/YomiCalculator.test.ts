// Ported from KosherJava YomiCalculatorTest.java
// Note: JewishCalendar.getDafYomiBavli() is unsupported in KosherZmanim; the static
// YomiCalculator.getDafYomiBavli(jewishCalendar) is used instead (see CLAUDE.md).
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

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

  // KosherZmanim-specific regression: the 7th cycle (1968-01-30 to 1975-06-23) still uses the 13-blatt Shekalim.
  // The cycle number must be truncated like Java's integer division, or 7.x fails the `cycleNo <= 7` check and
  // every daf from Shekalim onward is shifted. Expected values are KosherJava's.
  it('seventhCycleUsesShortShekalim', (t: TestContext) => {
    t.plan(6);
    const cases: [number, number, number, number, number][] = [
      [1968, 1, 30, 0, 2],
      [1970, 1, 1, 10, 4],
      [1975, 6, 23, 39, 73],
    ];
    for (const [year, month, day, masechta, blatt] of cases) {
      const daf: Daf = YomiCalculator.getDafYomiBavli(new JewishCalendar(DateTime.utc(year, month, day)));
      t.assert.strictEqual(daf.getMasechtaNumber(), masechta, `${year}-${month}-${day} masechta`);
      t.assert.strictEqual(daf.getDaf(), blatt, `${year}-${month}-${day} daf`);
    }
  });
});
