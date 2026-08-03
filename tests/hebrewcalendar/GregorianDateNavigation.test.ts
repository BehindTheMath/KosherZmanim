// Ported from KosherJava UT_GregorianDateNavigation.java
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { JewishDate } from '../../src/hebrewcalendar/JewishDate.ts';

// Java uses zoneless LocalDate; KosherZmanim's JewishDate reads only the year/month/day
// components, so a UTC DateTime at midnight is the faithful equivalent.
const greg = (year: number, month: number, day: number): DateTime => DateTime.utc(year, month, day);

describe('Checks that we can roll forward & backward the gregorian dates', () => {
  it('gregorianForwardMonthToMonth', (t: TestContext) => {
    t.plan(57);

    let hebrewDate = new JewishDate(greg(2011, 1, 31));
    t.assert.strictEqual(hebrewDate.getJewishYear(), 5771);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 11);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 26);

    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 2);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 11);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 27);

    hebrewDate = new JewishDate(greg(2011, 2, 28));
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 2);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 28);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 12);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 24);

    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 3);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 12);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 25);

    hebrewDate = new JewishDate(greg(2011, 3, 31));
    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 4);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 13);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 26);

    hebrewDate = new JewishDate(greg(2011, 4, 30));
    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 5);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 1);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 27);

    hebrewDate = new JewishDate(greg(2011, 5, 31));
    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 6);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 2);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 28);

    hebrewDate = new JewishDate(greg(2011, 6, 30));
    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 7);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 3);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 29);

    hebrewDate = new JewishDate(greg(2011, 7, 31));
    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 8);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 5);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 1);

    hebrewDate = new JewishDate(greg(2011, 8, 31));
    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 9);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 6);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 2);

    hebrewDate = new JewishDate(greg(2011, 9, 30));
    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 10);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 7);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 3);

    hebrewDate = new JewishDate(greg(2011, 10, 31));
    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 11);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishYear(), 5772);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 8);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 4);

    hebrewDate = new JewishDate(greg(2011, 11, 30));
    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 12);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 9);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 5);

    hebrewDate = new JewishDate(greg(2011, 12, 31));
    hebrewDate.plusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().year, 2012);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 1);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 1);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 10);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 6);
  });

  it('gregorianBackwardMonthToMonth', (t: TestContext) => {
    t.plan(50);

    const hebrewDate = new JewishDate(greg(2011, 1, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().year, 2010);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 12);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 31);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 10);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 24);

    hebrewDate.setGregorianDate(greg(2010, 12, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 11);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 30);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 9);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 23);

    hebrewDate.setGregorianDate(greg(2010, 11, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 10);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 31);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 8);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 23);

    hebrewDate.setGregorianDate(greg(2010, 10, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 9);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 30);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 7);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 22);

    hebrewDate.setGregorianDate(greg(2010, 9, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 8);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 31);
    t.assert.strictEqual(hebrewDate.getJewishYear(), 5770);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 6);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 21);

    hebrewDate.setGregorianDate(greg(2010, 8, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 7);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 31);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 5);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 20);

    hebrewDate.setGregorianDate(greg(2010, 7, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 6);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 30);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 4);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 18);

    hebrewDate.setGregorianDate(greg(2010, 6, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 5);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 31);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 3);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 18);

    hebrewDate.setGregorianDate(greg(2010, 5, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 4);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 30);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 2);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 16);

    hebrewDate.setGregorianDate(greg(2010, 4, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 3);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 31);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 1);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 16);

    hebrewDate.setGregorianDate(greg(2010, 3, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 2);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 28);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 12);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 14);

    hebrewDate.setGregorianDate(greg(2010, 2, 1));
    hebrewDate.minusDays(1);
    t.assert.strictEqual(hebrewDate.getLocalDate().month, 1);
    t.assert.strictEqual(hebrewDate.getLocalDate().day, 31);
    t.assert.strictEqual(hebrewDate.getJewishMonth(), 11);
    t.assert.strictEqual(hebrewDate.getJewishDayOfMonth(), 16);
  });
});
