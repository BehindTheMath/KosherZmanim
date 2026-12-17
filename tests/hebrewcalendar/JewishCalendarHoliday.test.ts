// Ported from KosherJava JewishCalendarHolidayTest.java
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { JewishDate } from '../../src/hebrewcalendar/JewishDate.ts';
import { JewishCalendar, Parshah } from '../../src/hebrewcalendar/JewishCalendar.ts';
import { HebrewDateFormatter } from '../../src/hebrewcalendar/HebrewDateFormatter.ts';

const greg = (year: number, month: number, day: number): DateTime => DateTime.utc(year, month, day);

describe('JewishCalendar holiday / special-day predicates', () => {
  it('roshHashanaAndTzomGedaliah', (t: TestContext) => {
    t.plan(4);
    const date = new JewishCalendar(greg(2023, 9, 16));
    t.assert.strictEqual(date.isRoshHashana(), true);

    date.plusDays(1);
    t.assert.strictEqual(date.isRoshHashana(), true);

    date.plusDays(1); // Tzom Gedaliah (3 Tishrei)
    t.assert.strictEqual(date.isRoshHashana(), false);
    t.assert.strictEqual(date.isTaanis(), true);
  });

  it('parshah', (t: TestContext) => {
    t.plan(3);
    const formatter = new HebrewDateFormatter();
    t.assert.strictEqual(formatter.formatParshah(new JewishCalendar(greg(2023, 10, 14))), 'Bereshis');

    const hebrew = new HebrewDateFormatter();
    hebrew.setHebrewFormat(true);
    t.assert.strictEqual(hebrew.formatParshah(new JewishCalendar(greg(2023, 10, 14))), 'בראשית');

    t.assert.strictEqual(formatter.formatParshah(new JewishCalendar(greg(2024, 2, 17))), 'Terumah');
  });

  it('purimAndShushanPurim', (t: TestContext) => {
    t.plan(5);
    const date = new JewishCalendar();

    // 14 Adar in a non-leap year: Purim in unwalled cities, but Shushan Purim (15th) in walled cities.
    date.setJewishDate(5783, JewishDate.ADAR, 14);
    t.assert.strictEqual(date.isPurim(), true);
    date.setIsMukafChoma(true);
    t.assert.strictEqual(date.isPurim(), false);

    // 15 Adar: Shushan Purim, observed as Purim in walled cities.
    date.plusDays(1);
    t.assert.strictEqual(date.isPurim(), true);
    date.setIsMukafChoma(false);
    t.assert.strictEqual(date.isPurim(), false);

    // In a leap year Purim falls in Adar II, so Adar (I) 14 is not Purim.
    date.setJewishDate(5784, JewishDate.ADAR, 14);
    t.assert.strictEqual(date.isPurim(), false);
  });

  it('assurBemelacha', (t: TestContext) => {
    t.plan(2);
    // Yom Kippur (10 Tishrei) is assur bemelacha.
    const yomKippur = new JewishCalendar(5784, JewishDate.TISHREI, 10);
    t.assert.strictEqual(yomKippur.isAssurBemelacha(), true);

    // An ordinary weekday is not.
    const weekday = new JewishCalendar(5784, JewishDate.CHESHVAN, 5);
    t.assert.strictEqual(weekday.isAssurBemelacha(), false);
  });

  // Java's Map.get() returns null for a parshah missing from a custom list.
  it('formatParshahReturnsNullForMissingKey', (t: TestContext) => {
    t.plan(1);
    const formatter = new HebrewDateFormatter();
    formatter.setTransliteratedParshiyosList({} as Record<Parshah, string>);
    t.assert.strictEqual(formatter.formatParshah(Parshah.BERESHIS), null);
  });
});
