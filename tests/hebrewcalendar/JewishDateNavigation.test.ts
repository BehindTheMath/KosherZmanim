// Ported from KosherJava UT_JewishDateNavigation.java
import { describe, it, type TestContext } from 'node:test';

import { JewishDate } from '../../src/hebrewcalendar/JewishDate.ts';

describe('Test JewishDate navigation', () => {
  it('jewishForwardMonthToMonth', (t: TestContext) => {
    t.plan(3);
    const jewishDate = new JewishDate();
    jewishDate.setJewishDate(5771, 1, 1);
    const localDate = jewishDate.getLocalDate();
    t.assert.strictEqual(localDate.day, 5);
    t.assert.strictEqual(localDate.month, 4); // Month.APRIL
    t.assert.strictEqual(localDate.year, 2011);
  });

  it('computeRoshHashana5771', (t: TestContext) => {
    t.plan(3);
    // At one point, this test was failing as the JewishDate class spun through a never-ending loop...
    const jewishDate = new JewishDate();
    jewishDate.setJewishDate(5771, 7, 1);
    const localDate = jewishDate.getLocalDate();
    t.assert.strictEqual(localDate.day, 9);
    t.assert.strictEqual(localDate.month, 9); // Month.SEPTEMBER
    t.assert.strictEqual(localDate.year, 2010);
  });

  it('addYearsUsesConfiguredAdarMonthWhenMovingToLeapYear', (t: TestContext) => {
    t.plan(6);
    const adarAlephDate = new JewishDate();
    adarAlephDate.setJewishDate(5783, JewishDate.ADAR, 10);
    adarAlephDate.plusYears(1, true);
    t.assert.strictEqual(adarAlephDate.getJewishYear(), 5784);
    t.assert.strictEqual(adarAlephDate.getJewishMonth(), JewishDate.ADAR);
    t.assert.strictEqual(adarAlephDate.getJewishDayOfMonth(), 10);

    const adarBeisDate = new JewishDate();
    adarBeisDate.setJewishDate(5783, JewishDate.ADAR, 10);
    adarBeisDate.plusYears(1, false);
    t.assert.strictEqual(adarBeisDate.getJewishYear(), 5784);
    t.assert.strictEqual(adarBeisDate.getJewishMonth(), JewishDate.ADAR_II);
    t.assert.strictEqual(adarBeisDate.getJewishDayOfMonth(), 10);
  });
});
