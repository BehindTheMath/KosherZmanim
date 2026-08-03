import { DateTime } from 'luxon';

import { Daf } from './Daf.ts';
import { JewishCalendar } from './JewishCalendar.ts';
import { IllegalArgumentException } from '../polyfills/errors.ts';

/**
 * This class calculates the <a href="https://en.wikipedia.org/wiki/Jerusalem_Talmud">Talmud Yerusalmi</a> <a href=
 * "https://en.wikipedia.org/wiki/Daf_Yomi">Daf Yomi</a> page ({@link Daf}) for the a given date.
 *
 * @author © elihaidv
 * @author © Eliyahu Hershfeld 2017 - 2026
 */
export class YerushalmiYomiCalculator {
  /** Start date of first Daf Yomi Yerushalmi cycle: 1980-02-02 */
  private static readonly DAF_YOMI_START_DAY: DateTime = DateTime.utc(1980, 2, 2);

  /** number of pages (<em>blatt/dafim</em>) in <em>Shas</em> */
  private static readonly WHOLE_SHAS_DAFS: number = 1554;

  /** number of pages (<em>blatt/dafim</em>) per <em>masechta</em> */
  private static readonly BLATT_PER_MASECHTA: number[] = [68, 37, 34, 44, 31, 59, 26, 33, 28, 20, 13, 92, 65, 71, 22,
    22, 42, 26, 26, 33, 34, 22, 19, 85, 72, 47, 40, 47, 54, 48, 44, 37, 34, 44, 9, 57, 37, 19, 13];

  /**
   * Default constructor.
   */
  /*
    public YerushalmiYomiCalculator() {
      // No-op
    }
  */

  /**
   * Returns the <a href="https://en.wikipedia.org/wiki/Daf_Yomi">Daf Yomi</a>
   * <a href="https://en.wikipedia.org/wiki/Jerusalem_Talmud">Yerusalmi</a> page ({@link Daf}) for the given date.
   * The first Daf Yomi cycle started on 15 Shevat (Tu Bishvat), 5740 (February, 2, 1980) and calculations
   * prior to this date will result in an IllegalArgumentException thrown. A null will be returned on Tisha B'Av or
   * Yom Kippur.
   *
   * @param jewishCalendar
   *            the calendar date for calculation
   * @return the {@link Daf} or null if the date is on Tisha B'Av or Yom Kippur.
   *
   * @throws IllegalArgumentException
   *             if the date is prior to the February 2, 1980, the start of the first Daf Yomi Yerushalmi cycle
   */
  public static getDafYomiYerushalmi(jewishCalendar: JewishCalendar): Daf | null {
    const requested: DateTime = jewishCalendar.getLocalDate();

    let masechta: number = 0;
    let dafYomi: Daf;

    // There is no Daf Yomi on Yom Kippur or Tisha B'Av.
    if (jewishCalendar.getYomTovIndex() === JewishCalendar.YOM_KIPPUR
        || jewishCalendar.getYomTovIndex() === JewishCalendar.TISHA_BEAV) {
      return null;
    }

    if (requested < YerushalmiYomiCalculator.DAF_YOMI_START_DAY) {
      throw new IllegalArgumentException(`${requested.toISODate()} is prior to the first Daf Yomi cycle starting on ${YerushalmiYomiCalculator.DAF_YOMI_START_DAY.toISODate()}`);
    }

    let prevCycle: DateTime = YerushalmiYomiCalculator.DAF_YOMI_START_DAY;
    let nextCycle: DateTime = YerushalmiYomiCalculator.getNextCycleStart(prevCycle);

    // Loop through cycles until we reach the requested date
    while (!(requested < nextCycle)) {
      prevCycle = nextCycle;
      nextCycle = this.getNextCycleStart(prevCycle);
    }

    // Days between start of cycle and requested date
    const dafNo: number = YerushalmiYomiCalculator.getDiffBetweenDays(prevCycle, requested);

    const specialDays: number = YerushalmiYomiCalculator.getNumOfSpecialDays(prevCycle, requested);
    let total: number = dafNo - specialDays;

    // Find the daf.
    // eslint-disable-next-line no-restricted-syntax
    for (const blatt of YerushalmiYomiCalculator.BLATT_PER_MASECHTA) {
      if (total < blatt) {
        dafYomi = new Daf(masechta, total + 1);
        break;
      }
      total -= blatt;
      masechta++;
    }

    return dafYomi!;
  }

  /**
   * Returns the start date of the cycle after the one beginning on {@code cycleStart}.
   * The cycle end is inclusive, so skipped days on the tentative end date extend the cycle.
   * @param cycleStart the first day of the current cycle
   * @return the first day of the following cycle
   */
  private static getNextCycleStart(cycleStart: DateTime): DateTime {
    let endDate: DateTime = cycleStart.plus({ days: YerushalmiYomiCalculator.WHOLE_SHAS_DAFS - 1 });
    let specialDays: number = YerushalmiYomiCalculator.getNumOfSpecialDays(cycleStart, endDate);

    while (specialDays > 0) {
      const newStart: DateTime = endDate.plus({ days: 1 });
      endDate = endDate.plus({ days: specialDays });
      specialDays = YerushalmiYomiCalculator.getNumOfSpecialDays(newStart, endDate);
    }

    return endDate.plus({ days: 1 });
  }

  /**
   * Counts the number of "special days" (Yom Kippur, Tisha B’Av) between two dates.
   * @param start the start date for the calculation
   * @param end the end date for the calculation
   * @return the number of special days
   */
  private static getNumOfSpecialDays(start: DateTime, end: DateTime): number {
    const startYear: number = new JewishCalendar(start).getJewishYear();
    const endYear: number = new JewishCalendar(end).getJewishYear();

    let specialDays: number = 0;

    // Loop over each Jewish year in range
    for (let year: number = startYear; year <= endYear; year++) {
      // Create Yom Kippur and Tisha B’Av for that Jewish year
      const yomKippur: JewishCalendar = new JewishCalendar(year, JewishCalendar.TISHREI, 10); // month/day are constants
      const tishaBeav: JewishCalendar = new JewishCalendar(year, JewishCalendar.AV, 9);
      // Check if Tisha B'Av is a Nidche.
      if (tishaBeav.getDayOfWeek() === 7) tishaBeav.plusDays(1);
      yomKippur.setJewishYear(year);
      tishaBeav.setJewishYear(year);

      const ykDate: DateTime = yomKippur.getLocalDate();
      const tbDate: DateTime = tishaBeav.getLocalDate();

      if (this.isBetween(start, ykDate, end)) specialDays++;
      if (this.isBetween(start, tbDate, end)) specialDays++;
    }

    return specialDays;
  }

  /**
   * Checks if a date is after start and on or before end.
   * @param start the start <code>ZonedDateTime</code>
   * @param date the <code>ZonedDateTime</code> to check
   * @param end the end <code>ZonedDateTime</code>
   * @return if the date is between the two dates
   */
  private static isBetween(start: DateTime, date: DateTime, end: DateTime): boolean {
    return start < date && !(end < date);
  }

  /**
   * Returns the number of full days between two <code>ZonedDateTime</code>s.
   * @param start the start <code>ZonedDateTime</code>
   * @param end the end <code>ZonedDateTime</code>
   * @return the number of days between the dates.
   */
  private static getDiffBetweenDays(start: DateTime, end: DateTime): number {
    return end.diff(start, 'days').days;
  }
}
