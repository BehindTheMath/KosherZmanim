// Ported from KosherJava UT_DaysInJewishMonth.java
import { describe, it, type TestContext } from 'node:test';

import { JewishDate } from '../../src/hebrewcalendar/JewishDate.ts';

function assertHaser(t: TestContext, year: number): void {
  const jewishDate = new JewishDate();
  jewishDate.setJewishYear(year);
  t.assert.strictEqual(jewishDate.isCheshvanLong(), false);
  t.assert.strictEqual(jewishDate.isKislevShort(), true);
}

function assertHaserLeap(t: TestContext, year: number): void {
  const jewishDate = new JewishDate();
  jewishDate.setJewishYear(year);
  assertHaser(t, year);
  t.assert.strictEqual(jewishDate.isJewishLeapYear(), true);
}

function assertQesidrah(t: TestContext, year: number): void {
  const jewishDate = new JewishDate();
  jewishDate.setJewishYear(year);
  t.assert.strictEqual(jewishDate.isCheshvanLong(), false);
  t.assert.strictEqual(jewishDate.isKislevShort(), false);
}

function assertQesidrahLeap(t: TestContext, year: number): void {
  const jewishDate = new JewishDate();
  jewishDate.setJewishYear(year);
  assertQesidrah(t, year);
  t.assert.strictEqual(jewishDate.isJewishLeapYear(), true);
}

function assertShalem(t: TestContext, year: number): void {
  const jewishDate = new JewishDate();
  jewishDate.setJewishYear(year);
  t.assert.strictEqual(jewishDate.isCheshvanLong(), true);
  t.assert.strictEqual(jewishDate.isKislevShort(), false);
}

function assertShalemLeap(t: TestContext, year: number): void {
  const jewishDate = new JewishDate();
  jewishDate.setJewishYear(year);
  assertShalem(t, year);
  t.assert.strictEqual(jewishDate.isJewishLeapYear(), true);
}

describe('Validate the days in a Hebrew month are correct', () => {
  it('daysInMonthsInHaserYear', (t: TestContext) => {
    t.plan(15);
    assertHaser(t, 5773);
    assertHaser(t, 5777);
    assertHaser(t, 5781);
    assertHaserLeap(t, 5784);
    assertHaserLeap(t, 5790);
    assertHaserLeap(t, 5793);
  });

  it('daysInMonthsInQesidrahYear', (t: TestContext) => {
    t.plan(15);
    assertQesidrah(t, 5769);
    assertQesidrah(t, 5772);
    assertQesidrah(t, 5778);
    assertQesidrah(t, 5786);
    assertQesidrah(t, 5789);
    assertQesidrah(t, 5792);

    assertQesidrahLeap(t, 5782);
  });

  it('daysInMonthsInShalemYear', (t: TestContext) => {
    t.plan(32);
    assertShalem(t, 5770);
    assertShalem(t, 5780);
    assertShalem(t, 5783);
    assertShalem(t, 5785);
    assertShalem(t, 5788);
    assertShalem(t, 5791);
    assertShalem(t, 5794);

    assertShalemLeap(t, 5771);
    assertShalemLeap(t, 5774);
    assertShalemLeap(t, 5776);
    assertShalemLeap(t, 5779);
    assertShalemLeap(t, 5787);
    assertShalemLeap(t, 5795);
  });
});
