import { DateTime } from 'luxon';

import { IntegerUtils, Utils } from '../polyfills/Utils.ts';
import { IllegalArgumentException } from '../polyfills/errors.ts';

/**
 * The default transliterated month names, duplicated from {@link HebrewDateFormatter#getTransliteratedMonthList()}
 * to avoid a circular dependency between {@link JewishDate} and {@link HebrewDateFormatter}. Used only to build an
 * error message in {@link JewishDate.validateJewishDate} and for {@link JewishDate.toString}.
 */
const TRANSLITERATED_MONTHS: string[] = ['Nissan', 'Iyar', 'Sivan', 'Tammuz', 'Av', 'Elul', 'Tishrei', 'Cheshvan',
  'Kislev', 'Teves', 'Shevat', 'Adar', 'Adar II', 'Adar I'];

/**
 * The JewishDate is the base calendar class, that supports maintenance of a {@link LocalDate}
 * instance along with the corresponding Jewish date. This class can use the standard Java Date and Calendar
 * classes for setting and maintaining the dates, but it does not subclass these classes or use them internally
 * in any calculations. This class also does not have a concept of a time (which the Date class does). Please
 * note that the calendar does not currently support dates prior to 1/1/1 Gregorian. Also keep in mind that the
 * Gregorian calendar started on October 15, 1582, so any calculations prior to that are suspect (at least from
 * a Gregorian perspective). While 1/1/1 Gregorian and forward are technically supported, any calculations prior to <a
 * href="https://en.wikipedia.org/wiki/Hillel_II">Hillel II's (Hakatan's</a>) calendar (4119 in the Jewish Calendar / 359
 * CE Julian as recorded by <a href="https://en.wikipedia.org/wiki/Hai_Gaon">Rav Hai Gaon</a>) would be just an
 * approximation.
 *
 * This open source Java code was written by <a href="https://www.linkedin.com/in/avromf/">Avrom Finkelstein</a> from his C++
 * code. It was refactored to fit the KosherJava Zmanim API with simplification of the code, enhancements and some bug
 * fixing.
 *
 * Some of Avrom's original C++ code was translated from
 * <a href="https://web.archive.org/web/20120124134148/http://emr.cs.uiuc.edu/~reingold/calendar.C">C/C++ code</a> in
 * <a href="https://www.calendarists.com">Calendrical Calculations</a> by Nachum Dershowitz and Edward M.
 * Reingold, Software-- Practice &amp; Experience, vol. 20, no. 9 (September, 1990), pp. 899- 928. Any method with the mark
 * "ND+ER" indicates that the method was taken from this source with minor modifications.
 *
 * If you are looking for a class that implements a Jewish calendar version of the Calendar class, one is available from
 * the <a href="https://site.icu-project.org/" >ICU (International Components for Unicode)</a> project, formerly part of
 * IBM's DeveloperWorks.
 *
 * @see JewishCalendar
 * @see HebrewDateFormatter
 * @see java.util.Date
 * @see java.util.Calendar
 * @author © Avrom Finkelstein 2002
 * @author © Moshe Dicker 2026
 * @author © Eliyahu Hershfeld 2011 - 2026
 */
export class JewishDate {
  /**
   * Value of the month field indicating Nissan, the first numeric month of the year in the Jewish calendar. With the year
   * starting at {@link #TISHREI}, it would actually be the 7th (or 8th in a {@link #isJewishLeapYear() leap year}) month of
   * the year.
   */
  public static readonly NISSAN: number = 1;

  /**
   * Value of the month field indicating Iyar, the second numeric month of the year in the Jewish calendar. With the year starting
   * at {@link #TISHREI}, it would actually be the 8th (or 9th in a {@link #isJewishLeapYear() leap year}) month of the year.
   */
  public static readonly IYAR: number = 2;

  /**
   * Value of the month field indicating Sivan, the third numeric month of the year in the Jewish calendar. With the year starting
   * at {@link #TISHREI}, it would actually be the 9th (or 10th in a {@link #isJewishLeapYear() leap year}) month of the year.
   */
  public static readonly SIVAN: number = 3;

  /**
   * Value of the month field indicating Tammuz, the fourth numeric month of the year in the Jewish calendar. With the year
   * starting at {@link #TISHREI}, it would actually be the 10th (or 11th in a {@link #isJewishLeapYear() leap year}) month of the
   * year.
   */
  public static readonly TAMMUZ: number = 4;

  /**
   * Value of the month field indicating Av, the fifth numeric month of the year in the Jewish calendar. With the year starting at
   * {@link #TISHREI}, it would actually be the 11th (or 12th in a {@link #isJewishLeapYear() leap year}) month of the year.
   */
  public static readonly AV: number = 5;

  /**
   * Value of the month field indicating Elul, the sixth numeric month of the year in the Jewish calendar. With the year starting
   * at {@link #TISHREI}, it would actually be the 12th (or 13th in a {@link #isJewishLeapYear() leap year}) month of the year.
   */
  public static readonly ELUL: number = 6;

  /**
   * Value of the month field indicating Tishrei, the seventh numeric month of the year in the Jewish calendar. With the year
   * starting at this month, it would actually be the 1st month of the year.
   */
  public static readonly TISHREI: number = 7;

  /**
   * Value of the month field indicating Cheshvan/marcheshvan, the eighth numeric month of the year in the Jewish calendar. With
   * the year starting at {@link #TISHREI}, it would actually be the 2nd month of the year.
   */
  public static readonly CHESHVAN: number = 8;

  /**
   * Value of the month field indicating Kislev, the ninth numeric month of the year in the Jewish calendar. With the year starting
   * at {@link #TISHREI}, it would actually be the 3rd month of the year.
   */
  public static readonly KISLEV: number = 9;

  /**
   * Value of the month field indicating Teves, the tenth numeric month of the year in the Jewish calendar. With the
   * year starting at {@link #TISHREI}, it would actually be the 4th month of the year.
   */
  public static readonly TEVES: number = 10;

  /**
   * Value of the month field indicating Shevat, the eleventh numeric month of the year in the Jewish calendar. With
   * the year starting at {@link #TISHREI}, it would actually be the 5th month of the year.
   */
  public static readonly SHEVAT: number = 11;

  /**
   * Value of the month field indicating Adar (or Adar I in a {@link #isJewishLeapYear() leap year}), the twelfth
   * numeric month of the year in the Jewish calendar. With the year starting at {@link #TISHREI}, it would actually
   * be the 6th month of the year.
   */
  public static readonly ADAR: number = 12;

  /**
   * Value of the month field indicating Adar II, the leap (intercalary or embolismic) thirteenth (Undecimber) numeric
   * month of the year added in Jewish {@link #isJewishLeapYear() leap year}). The leap years are years 3, 6, 8, 11,
   * 14, 17 and 19 of a 19-year cycle. With the year starting at {@link #TISHREI}, it would actually be the 7th month
   * of the year.
   */
  public static readonly ADAR_II: number = 13;

  /**
   * the Jewish epoch using the RD (Rata Die/Fixed Date or Reingold Dershowitz) day used in Calendrical Calculations.
   * Day 1 is January 1, 0001 of the Gregorian calendar
   */
  private static readonly JEWISH_EPOCH: number = -1373429;

  /** The number  of <em>chalakim</em> (18) in a minute. */
  private static readonly CHALAKIM_PER_MINUTE: number = 18;

  /** The number  of <em>chalakim</em> (1080) in an hour. */
  private static readonly CHALAKIM_PER_HOUR: number = 1080;

  /** The number of <em>chalakim</em> (25,920) in a 24-hour day. */
  private static readonly CHALAKIM_PER_DAY: number = 25920; // 24 * 1080

  /** The number  of <em>chalakim</em> in an average Jewish month. A month has 29 days, 12 hours and 793
   * <em>chalakim</em> (44 minutes and 3.3 seconds) for a total of 765,433 <em>chalakim</em> */
  private static readonly CHALAKIM_PER_MONTH: number = 765433; // (29 * 24 + 12) * 1080 + 793

  /**
   * Days from the beginning of Sunday till <em>molad BaHaRaD</em>. Calculated as 1 day, 5 hours and 204 <em>chalakim</em> =
   * (24 + 5) * 1080 + 204 = 31524
   */
  private static readonly CHALAKIM_MOLAD_TOHU: number = 31524;

  /**
   * A short year where both {@link #CHESHVAN} and {@link #KISLEV} are 29 days.
   *
   * @see #getCheshvanKislevKviah()
   * @see HebrewDateFormatter#getFormattedKviah(int)
   */
  public static readonly CHASERIM: number = 0;

  /**
   * An ordered year where {@link #CHESHVAN} is 29 days and {@link #KISLEV} is 30 days.
   *
   * @see #getCheshvanKislevKviah()
   * @see HebrewDateFormatter#getFormattedKviah(int)
   */
  public static readonly KESIDRAN: number = 1;

  /**
   * A long year where both {@link #CHESHVAN} and {@link #KISLEV} are 30 days.
   *
   * @see #getCheshvanKislevKviah()
   * @see HebrewDateFormatter#getFormattedKviah(int)
   */
  public static readonly SHELAIMIM: number = 2;

  /** the internal Jewish month. */
  private jewishMonth!: number;

  /** the internal Jewish day. */
  private jewishDay!: number;

  /** the internal Jewish year. */
  private jewishYear!: number;

  /** the internal count of <em>molad</em> hours. */
  private moladHours: number = 0;

  /** the internal count of <em>molad</em> minutes. */
  private moladMinutes: number = 0;

  /** the internal count of <em>molad chalakim</em>. */
  private moladChalakim: number = 0;

  /**
   * Returns the <em>molad</em> hours. Only a JewishDate object populated with {@link #getMolad()},
   * {@link #setJewishDate(int, int, int, int, int, int)} or {@link #setMoladHours(int)} will have this field
   * populated. A regular JewishDate object will have this field set to 0.
   *
   * @return the <em>molad</em> hours
   * @see #setMoladHours(int)
   * @see #getMolad()
   * @see #setJewishDate(int, int, int, int, int, int)
   */
  public getMoladHours(): number {
    return this.moladHours;
  }

  /**
   * Sets the <em>molad</em> hours.
   *
   * @param moladHours the <em>molad</em> hours to set
   * @see #getMoladHours()
   * @see #getMolad()
   * @see #setJewishDate(int, int, int, int, int, int)
   *
   */
  public setMoladHours(moladHours: number): void {
    this.moladHours = moladHours;
  }

  /**
   * Returns the <em>molad</em> minutes. Only an object populated with {@link #getMolad()},
   * {@link #setJewishDate(int, int, int, int, int, int)} or {@link #setMoladMinutes(int)} will have these fields populated.
   * A regular JewishDate object will have this field set to 0.
   *
   * @return the <em>molad</em> minutes
   * @see #setMoladMinutes(int)
   * @see #getMolad()
   * @see #setJewishDate(int, int, int, int, int, int)
   */
  public getMoladMinutes(): number {
    return this.moladMinutes;
  }

  /**
   * Sets the <em>molad</em> minutes. The expectation is that the traditional minute-less <em>chalakim</em> will be broken out to
   * minutes and {@link #setMoladChalakim(int) <em>chalakim</em> / parts} , so 793 (TaShTZaG) parts would have the minutes set to
   * 44 and <em>chalakim</em> to 1.
   *
   * @param moladMinutes the molad minutes to set
   * @see #getMoladMinutes()
   * @see #setMoladChalakim(int)
   * @see #getMolad()
   * @see #setJewishDate(int, int, int, int, int, int)
   *
   */
  public setMoladMinutes(moladMinutes: number): void {
    this.moladMinutes = moladMinutes;
  }

  /**
   * Sets the <em>molad</em> chalakim/parts. The expectation is that the traditional minute-less <em>chalakim</em> will be broken
   * out to {@link #setMoladMinutes(int) minutes} and chalakim, so 793 (TaShTZaG) parts would have the minutes set to 44 and
   * <em>chalakim</em> to 1.
   *
   * @param moladChalakim the <em>molad chalakim</em> / parts to set
   * @see #getMoladChalakim()
   * @see #setMoladMinutes(int)
   * @see #getMolad()
   * @see #setJewishDate(int, int, int, int, int, int)
   *
   */
  public setMoladChalakim(moladChalakim: number): void {
    this.moladChalakim = moladChalakim;
  }

  /**
   * Returns the <em>molad chalakim</em> / parts. Only an object populated with {@link #getMolad()},
   * {@link #setJewishDate(int, int, int, int, int, int)} or {@link #setMoladChalakim(int)} will have these fields
   * populated. A regular JewishDate object will have this field set to 0.
   *
   * @return the <em>molad chalakim</em> / parts
   * @see #setMoladChalakim(int)
   * @see #getMolad()
   * @see #setJewishDate(int, int, int, int, int, int)
   */
  public getMoladChalakim(): number {
    return this.moladChalakim;
  }

  /** 1 == Sunday, 2 == Monday, etc... */
  private dayOfWeek!: number;

  /** Returns the absolute date (days since January 1, 0001 of the Gregorian calendar).
   * @see #getAbsDate()
   * @see #setAbsDate(int)
   */
  private gregorianAbsDate!: number;

  /**
   * Returns the number of days in a given month in a given year and month.
   *
   * @param year the year (only impacts February)
   * @param month the month. As with other cases in this class, this is 1-based, not zero-based.
   * @return the number of days in the month in the given year
   */
  private static getLastDayOfGregorianMonth(year: number, month: number): number {
    return DateTime.utc(year, month).daysInMonth;
  }

  /**
   * Computes the Gregorian date from the absolute date. ND+ER
   * @param absDate the absolute date
   * @return the {@code LocalDate}.
   */
  private static absDateToDate(absDate: number): DateTime {
    let year: number = Math.floor(absDate / 366); // Search forward year by year from approximate year
    while (absDate >= JewishDate.gregorianDateToAbsDate(year + 1, 1, 1)) {
      year++;
    }

    let month: number = 1; // Search forward month by month from January
    while (absDate > JewishDate.gregorianDateToAbsDate(year, month, JewishDate.getLastDayOfGregorianMonth(year, month))) {
      month++;
    }

    const dayOfMonth: number = absDate - JewishDate.gregorianDateToAbsDate(year, month, 1) + 1;
    return DateTime.utc(year, month, dayOfMonth);
  }

  /**
   * Returns the absolute date (days since January 1, 0001 of the Gregorian calendar).
   *
   * @return the number of days since January 1, 1
   */
  public getAbsDate(): number {
    return this.gregorianAbsDate;
  }

  /**
   * Computes the absolute date from a Gregorian date. ND+ER
   *
   * @param year the Gregorian year
   * @param month the Gregorian month. Unlike the Java Calendar where January has the value of 0,This expects a 1 for January
   * @param dayOfMonth the day of the month (1st, 2nd, etc...)
   * @return the absolute Gregorian day
   */
  private static gregorianDateToAbsDate(year: number, month: number, dayOfMonth: number): number {
    let absDate: number = dayOfMonth;
    for (let m: number = month - 1; m > 0; m--) {
      absDate += JewishDate.getLastDayOfGregorianMonth(year, m); // days in prior months of the year
    }

    const y = year - 1;
    // Floor division, so that year 0, a leap year, gets its leap day
    return (absDate // days this year
      + 365 * y // days in previous years ignoring leap days
      + Math.floor(y / 4) // Julian leap days before this year
      - Math.floor(y / 100) // minus prior century years
      + Math.floor(y / 400)); // plus prior years divisible by 400
  }

  /**
   * Returns if the year is a Jewish leap year. Years 3, 6, 8, 11, 14, 17 and 19 in the 19-year cycle are leap years.
   *
   * @param year the Jewish year.
   * @return true if it is a leap year
   * @see #isJewishLeapYear()
   */
  public static isJewishLeapYear(year: number): boolean {
    return ((7 * year) + 1) % 19 < 7;
  }

  /**
   * Returns if the year the calendar is set to is a Jewish leap year. Years 3, 6, 8, 11, 14, 17 and 19 in the 19-year
   * cycle are leap years.
   *
   * @return true if it is a leap year
   * @see #isJewishLeapYear(int)
   */
  public isJewishLeapYear(): boolean {
    return JewishDate.isJewishLeapYear(this.getJewishYear());
  }

  /**
   * Returns the last month of a given Jewish year. This will be 12 on a non {@link #isJewishLeapYear(int) leap year}
   * or 13 on a leap year.
   *
   * @param year the Jewish year.
   * @return 12 on a non leap year or 13 on a leap year
   * @see #isJewishLeapYear(int)
   */
  private static getLastMonthOfJewishYear(year: number): number {
    return JewishDate.isJewishLeapYear(year) ? JewishDate.ADAR_II : JewishDate.ADAR;
  }

  /**
   * Returns the number of days elapsed from the Sunday prior to the start of the Jewish calendar to the mean
   * conjunction of Tishri of the Jewish year.
   *
   * @param year the Jewish year
   * @return the number of days elapsed from prior to the <em>molad Tohu BaHaRaD</em> (Be = Monday, <em>Ha</em> = 5
   *         hours and <em>RaD</em> = 204 <em>chalakim</em> / parts) prior to the start of the Jewish calendar, to
   *         the mean conjunction of Tishri of the Jewish year. BeHaRaD is 23:11:20 on Sunday night(5 hours 204/1080
   *         <em>chalakim</em> after sunset on Sunday evening).
   */
  public static getJewishCalendarElapsedDays(year: number): number {
    const chalakimSince: number = JewishDate.getChalakimSinceMoladTohu(year, JewishDate.TISHREI);
    const moladDay: number = Math.trunc(chalakimSince / JewishDate.CHALAKIM_PER_DAY);
    const moladParts: number = Math.trunc(chalakimSince - moladDay * JewishDate.CHALAKIM_PER_DAY);
    // delay Rosh Hashana for the 4 dechiyos
    return JewishDate.addDechiyos(year, moladDay, moladParts);
  }

  /**
   * Adds the 4 dechiyos for <em>molad</em> Tishrei. These are:
   * <ol>
   * <li><em>Lo ADU Rosh</em> - Rosh Hashana can't fall on a Sunday, Wednesday or Friday. If the <em>molad</em> fell on one
   * of these days, Rosh Hashana is delayed to the following day.</li>
   * <li><em>Molad Zaken</em> - If the <em>molad</em> of Tishrei falls after 12 noon, Rosh Hashana is delayed to the following
   * day. If the following day is <em>ADU</em>, it will be delayed an additional day.</li>
   * <li><em>GaTRaD</em> - If on a non leap year the <em>molad</em> of Tishrei falls on a Tuesday (Ga) on or after 9 hours
   * (<em>T</em>) and (<em>RaD</em> 204 <em>chalakim</em> it is delayed till Thursday (one day delay, plus one day for
   * <em>Lo ADU Rosh</em>)</li>
   * <li><em>BeTuTaKPaT</em> - if the year following a leap year falls on a Monday (<em>Be</em>) on or after 15 hours
   * (<em>Tu</em>) and 589 <em>chalakim</em> (<em>TaKPaT</em>) it is delayed till Tuesday</li>
   * </ol>
   *
   * @param year the year
   * @param moladDay the <em>molad</em> day
   * @param moladParts the <em>molad</em> parts
   * @return the number of elapsed days in the JewishCalendar adjusted for the 4 dechiyos.
   */
  private static addDechiyos(year: number, moladDay: number, moladParts: number): number {
    let roshHashanaDay: number = moladDay; // if no dechiyos
    // delay Rosh Hashana for the dechiyos of the Molad - new moon 1 - Molad Zaken, 2- GaTRaD 3- BeTuTaKPaT
    if ((moladParts >= 19440) // Dechiya of Molad Zaken - molad is >= midday (18 hours * 1080 chalakim)
      || (((moladDay % 7) === 2) // start Dechiya of GaTRaD - Ga = is a Tuesday
        && (moladParts >= 9924) // TRaD = 9 hours, 204 parts or later (9 * 1080 + 204)
        && !JewishDate.isJewishLeapYear(year)) // of a non-leap year - end Dechiya of GaTRaD
      || (((moladDay % 7) === 1) // start Dechiya of BeTuTaKPaT - Be = is on a Monday
        && (moladParts >= 16789) // TUTaKPaT part of BeTuTaKPaT = 15 hours, 589 parts or later (15 * 1080 + 589)
        && (JewishDate.isJewishLeapYear(year - 1)))) { // in a year following a leap year - end Dechiya of BeTuTaKPaT
      roshHashanaDay += 1; // Then postpone Rosh HaShanah one day
    }
    // start 4th Dechiya - Lo ADU Rosh - Rosh Hashana can't occur on A- sunday, D- Wednesday, U - Friday
    if (((roshHashanaDay % 7) === 0) // If Rosh HaShanah would occur on Sunday,
      || ((roshHashanaDay % 7) === 3) // or Wednesday,
      || ((roshHashanaDay % 7) === 5)) { // or Friday - end 4th Dechiya - Lo ADU Rosh
      roshHashanaDay++; // Then postpone it one (more) day
    }
    return roshHashanaDay;
  }

  /**
   * Returns the number of <em>chalakim</em> (parts - 1080 to the hour) from the original hypothetical <em>Molad Tohu</em>
   * to the year and month passed in.
   *
   * @param year the Jewish year
   * @param month the Jewish month the Jewish month, with the month numbers starting from Nissan. Use the JewishDate constants such
   *         as {@link JewishDate#TISHREI}.
   * @return the number of <em>chalakim</em> (parts - 1080 to the hour) from the original hypothetical <em>Molad Tohu</em>
   */
  private static getChalakimSinceMoladTohu(year: number, month: number): number {
    const y = year - 1;
    // Jewish lunar month = 29 days, 12 hours and 793 chalakim
    // chalakim since Molad Tohu BeHaRaD - 1 day, 5 hours and 204 chalakim
    const monthOfYear: number = JewishDate.getJewishMonthOfYear(year, month);
    const monthsElapsed: number = (235 * Math.trunc(y / 19)) // Months in complete 19-year lunar (Metonic) cycles so far
      + (12 * (y % 19)) // Regular months in this cycle
      + Math.trunc((7 * (y % 19) + 1) / 19) // Leap months this cycle
      + (monthOfYear - 1); // add elapsed months till the start of the molad of the month
    // return chalakim prior to BeHaRaD + number of chalakim since
    return JewishDate.CHALAKIM_MOLAD_TOHU + (JewishDate.CHALAKIM_PER_MONTH * monthsElapsed);
  }

  /**
   * Returns the number of <em>chalakim</em> (parts - 1080 to the hour) from the original hypothetical <em>Molad Tohu</em>
   * to the Jewish year and month that this Object is set to.
   *
   * @return the number of <em>chalakim</em> (parts - 1080 to the hour) from the original hypothetical <em>Molad Tohu</em>
   */
  public getChalakimSinceMoladTohu(): number {
    return JewishDate.getChalakimSinceMoladTohu(this.jewishYear, this.jewishMonth);
  }

  /**
   * Converts the {@link JewishDate#NISSAN} based constants used by this class to numeric month starting from
   * {@link JewishDate#TISHREI}. This is required for <em>molad</em> calculations.
   *
   * @param year The Jewish year
   * @param month The Jewish Month
   * @return the Jewish month of the year starting with Tishrei
   */
  private static getJewishMonthOfYear(year: number, month: number): number {
    const isLeapYear: boolean = JewishDate.isJewishLeapYear(year);
    return ((month + (isLeapYear ? 6 : 5)) % (isLeapYear ? 13 : 12)) + 1;
  }

  /**
   * Validates the components of a Jewish date for validity. It will throw an {@link IllegalArgumentException} if the Jewish
   * date is earlier than 18 Teves, 3761 (1/1/1 Gregorian), a month &lt; 1 or &gt; 12 (or 13 on a {@link #isJewishLeapYear(int)
   * leap year}), the day of month is &lt; 1 or &gt; 30, an hour &lt; 0 or &gt; 23, a minute &lt; 0 or &gt; 59 or
   * <em>chalakim</em> &lt; 0 or &gt; 17. For larger a larger number of <em>chalakim</em> such as 793 (TaShTzaG) break the
   * <em>chalakim</em> into minutes (18 <em>chalakim</em> per minutes, so it would be 44 minutes and 1 <em>chelek</em> in the
   * case of 793 / <em>TaShTzaG</em>).
   *
   * @param year the Jewish year to validate. It will reject any year &lt;= 3761 (lower than the year 1 Gregorian).
   * @param month the Jewish month to validate. It will reject a month &lt; 1 or &gt; 12 (or 13 on a leap year) .
   * @param dayOfMonth the day of the Jewish month to validate. It will reject any value &lt; 1 or &gt; 30 TODO: check calling
   *         methods to see if there is any reason that the class can validate that 30 is invalid for some months.
   * @param hours the hours (for <em>molad</em> calculations). It will reject an hour &lt; 0 or &gt; 23
   * @param minutes the minutes (for <em>molad</em> calculations). It will reject a minute &lt; 0 or &gt; 59
   * @param chalakim the <em>chalakim</em> / parts (for <em>molad</em> calculations). It will reject a <em>chalakim</em> &lt; 0 or
   *         &gt; 17. For larger numbers such as 793 (<em>TaShTzaG</em>) break the <em>chalakim</em> into minutes (18
   *         <em>chalakim</em> per minutes, so it would be 44  minutes and 1 <em>chelek</em> in the case of 793 / <em>TaShTzaG</em>)
   *
   * @throws IllegalArgumentException if a Jewish date earlier than 18 Teves, 3761 (1/1/1 Gregorian), a month &lt; 1 or &gt; 12 (or
   *         13 on a leap year), the day of month is &lt; 1 or &gt; 30, an hour &lt; 0 or &gt; 23, a minute &lt; 0 or &gt; 59 or
   *         <em>chalakim</em> &lt; 0 or &gt; 17. For larger a larger number of <em>chalakim</em> such as 793 (<em>TaShTzaG</em>)
   *         break the <em>chalakim</em> into minutes (18 <em>chalakim</em> per minutes, so it would be 44 minutes and 1
   *         <em>chelek</em> in the case of 793 (<em>TaShTzaG</em>).
   */
  private static validateJewishDate(year: number, month: number, dayOfMonth: number, hours: number, minutes: number, chalakim: number): void {
    if (month < JewishDate.NISSAN || month > JewishDate.getLastMonthOfJewishYear(year)) {
      throw new IllegalArgumentException(`The Jewish month has to be between 1 and 12 (or 13 on a leap year). ${month} is invalid for the year ${year}.`);
    }
    const monthLength: number = JewishDate.getDaysInJewishMonth(year, month);
    if (dayOfMonth < 1 || dayOfMonth > monthLength) {
      const monthName: string = TRANSLITERATED_MONTHS[month];
      throw new IllegalArgumentException(`The Jewish day of month can't be < 1 or > ${monthLength} for the month index ${monthName}, day  ${dayOfMonth} is invalid.`);
    }
    // reject dates prior to 18 Teves, 3761 (1/1/1 AD). This restriction can be relaxed if the date coding is
    // changed/corrected
    if ((year < 3761) || (year === 3761 && (month >= JewishDate.TISHREI && month < JewishDate.TEVES))
      || (year === 3761 && month === JewishDate.TEVES && dayOfMonth < 18)) {
      throw new IllegalArgumentException(`A Jewish date earlier than 18 Teves, 3761 (1/1/1 Gregorian) can't be set. ${year}, ${month}, ${dayOfMonth} is invalid.`);
    }
    if (hours < 0 || hours > 23) {
      throw new IllegalArgumentException(`Hours < 0 or > 23 can't be set. ${hours} is invalid.`);
    }

    if (minutes < 0 || minutes > 59) {
      throw new IllegalArgumentException(`Minutes < 0 or > 59 can't be set. ${minutes} is invalid.`);
    }

    if (chalakim < 0 || chalakim > 17) {
      throw new IllegalArgumentException(`Chalakim/parts < 0 or > 17 can't be set. ${chalakim} is invalid. For larger numbers such as 793 (TaShTzaG) break the <em>chalakim</em> into minutes (18 chalakim per minutes, so it would be 44 minutes and 1 chelek in the case of 793 (TaShTzaG)`);
    }
  }

  /**
   * Returns the number of days for a given Jewish year. ND+ER
   *
   * @param year the Jewish year
   * @return the number of days for a given Jewish year.
   * @see #isCheshvanLong()
   * @see #isKislevShort()
   */
  public static getDaysInJewishYear(year: number): number {
    return JewishDate.getJewishCalendarElapsedDays(year + 1) - JewishDate.getJewishCalendarElapsedDays(year);
  }

  /**
   * Returns the number of days for the current year that the calendar is set to.
   *
   * @return the number of days for the Object's current Jewish year.
   * @see #isCheshvanLong()
   * @see #isKislevShort()
   * @see #isJewishLeapYear()
   */
  public getDaysInJewishYear(): number {
    return JewishDate.getDaysInJewishYear(this.getJewishYear());
  }

  /**
   * Returns if Cheshvan is long in a given Jewish year. The method name isLong is done since in a Kesidran (ordered)
   * year Cheshvan is short. ND+ER
   *
   * @param year the year
   * @return true if Cheshvan is long in Jewish year.
   * @see #isCheshvanLong()
   * @see #getCheshvanKislevKviah()
   */
  private static isCheshvanLong(year: number): boolean {
    return JewishDate.getDaysInJewishYear(year) % 10 === 5;
  }

  /**
   * Returns if Cheshvan is long (30 days VS 29 days) for the current year that the calendar is set to. The method
   * name isLong is done since in a Kesidran (ordered) year Cheshvan is short.
   *
   * @return true if Cheshvan is long for the current year that the calendar is set to
   * @see #isCheshvanLong()
   */
  public isCheshvanLong(): boolean {
    return JewishDate.isCheshvanLong(this.getJewishYear());
  }

  /**
   * Returns if Kislev is short (29 days VS 30 days) in a given Jewish year. The method name isShort is done since in
   * a Kesidran (ordered) year Kislev is long. ND+ER
   *
   * @param year the Jewish year
   * @return true if Kislev is short for the given Jewish year.
   * @see #isKislevShort()
   * @see #getCheshvanKislevKviah()
   */
  private static isKislevShort(year: number): boolean {
    return JewishDate.getDaysInJewishYear(year) % 10 === 3;
  }

  /**
   * Returns if the Kislev is short for the year that this class is set to. The method name isShort is done since in a
   * Kesidran (ordered) year Kislev is long.
   *
   * @return true if Kislev is short for the year that this class is set to
   */
  public isKislevShort(): boolean {
    return JewishDate.isKislevShort(this.getJewishYear());
  }

  /**
   * Returns the Cheshvan and Kislev kviah (whether a Jewish year is short, regular or long). It will return
   * {@link #SHELAIMIM} if both cheshvan and kislev are 30 days, {@link #KESIDRAN} if Cheshvan is 29 days and Kislev
   * is 30 days and {@link #CHASERIM} if both are 29 days.
   *
   * @return {@link #SHELAIMIM} if both cheshvan and kislev are 30 days, {@link #KESIDRAN} if Cheshvan is 29 days and
   *         Kislev is 30 days and {@link #CHASERIM} if both are 29 days.
   * @see #isCheshvanLong()
   * @see #isKislevShort()
   */
  public getCheshvanKislevKviah(): number {
    if (this.isCheshvanLong() && !this.isKislevShort()) {
      return JewishDate.SHELAIMIM;
    } else if (!this.isCheshvanLong() && this.isKislevShort()) {
      return JewishDate.CHASERIM;
    }
    return JewishDate.KESIDRAN;
  }

  /**
   * Returns the number of days of a Jewish month for a given month and year.
   *
   * @param year the Jewish Year
   * @param month the Jewish month
   * @return the number of days for a given Jewish month
   */
  private static getDaysInJewishMonth(year: number, month: number): number {
    const shortMonths = [
      JewishDate.IYAR,
      JewishDate.TAMMUZ,
      JewishDate.ELUL,
      JewishDate.ADAR_II,
    ];
    if (shortMonths.includes(month)
      || ((month === JewishDate.CHESHVAN) && !(JewishDate.isCheshvanLong(year)))
      || ((month === JewishDate.KISLEV) && JewishDate.isKislevShort(year)) || (month === JewishDate.TEVES)
      || ((month === JewishDate.ADAR) && !(JewishDate.isJewishLeapYear(year)))) {
      return 29;
    }
    return 30;
  }

  /**
   * Returns the number of days of the Jewish month that the calendar is currently set to.
   *
   * @return the number of days for the Jewish month that the calendar is currently set to.
   */
  public getDaysInJewishMonth(): number {
    return JewishDate.getDaysInJewishMonth(this.getJewishYear(), this.getJewishMonth());
  }

  /**
   * Computes and sets the Jewish date fields based on the provided absolute (Gregorian) date. The date may be before
   * January 1, 0001, as the <em>molad</em> of Teves 3761 is, on December 12, 0000.
   * @param gregorianAbsDate the Gregorian absolute date.
   */
  private setAbsDate(gregorianAbsDate: number): void {
    this.gregorianAbsDate = gregorianAbsDate;
    // Approximation from below
    this.jewishYear = Math.trunc((this.gregorianAbsDate - JewishDate.JEWISH_EPOCH) / 366);
    // Search forward for year from the approximation
    while (this.gregorianAbsDate >= JewishDate.jewishDateToAbsDate(this.jewishYear + 1, JewishDate.TISHREI, 1)) {
      this.jewishYear++;
    }
    // Search forward for month from either Tishri or Nissan.
    if (this.gregorianAbsDate < JewishDate.jewishDateToAbsDate(this.jewishYear, JewishDate.NISSAN, 1)) {
      this.jewishMonth = JewishDate.TISHREI; // Start at Tishri
    } else {
      this.jewishMonth = JewishDate.NISSAN; // Start at Nissan
    }
    while (this.gregorianAbsDate > JewishDate.jewishDateToAbsDate(this.jewishYear, this.jewishMonth, this.getDaysInJewishMonth())) {
      this.jewishMonth++;
    }
    // Calculate the day by subtraction
    this.jewishDay = this.gregorianAbsDate - JewishDate.jewishDateToAbsDate(this.jewishYear, this.jewishMonth, 1) + 1;

    // day of week, with floorMod so that a date before January 1, 0001 gets the right day
    this.dayOfWeek = (((this.gregorianAbsDate % 7) + 7) % 7) + 1;
  }

  /**
   * Returns the absolute date of Jewish date. ND+ER
   *
   * @param year the Jewish year. The year can't be negative
   * @param month the Jewish month starting with Nissan. Nissan expects a value of 1 etc. until Adar with a value of 12. For a
   *         leap year, 13 will be the expected value for Adar II. Use the constants {@link JewishDate#NISSAN} etc.
   * @param dayOfMonth the Jewish day of month. valid values are 1-30. If the day of month is set to 30 for a month that only
   *         has 29 days, the day will be set as 29.
   * @return the absolute date of the Jewish date.
   */
  private static jewishDateToAbsDate(year: number, month: number, dayOfMonth: number): number {
    const elapsed: number = JewishDate.getDaysSinceStartOfJewishYear(year, month, dayOfMonth);
    // add elapsed days this year + Days in prior years + Days elapsed before absolute year 1
    return elapsed + JewishDate.getJewishCalendarElapsedDays(year) + JewishDate.JEWISH_EPOCH;
  }

  /**
   * Returns the <em>molad</em> for a given year and month. Returns a JewishDate {@link Object} set to the date of the <em>molad</em>
   * with the {@link #getMoladHours() hours}, {@link #getMoladMinutes() minutes} and {@link #getMoladChalakim()
   * chalakim} set. In the current implementation, it sets the <em>molad</em> time based on a midnight date rollover. This
   * means that Rosh Chodesh Adar II, 5771 with a <em>molad</em> of 7 <em>chalakim</em> past midnight on Shabbos 29 Adar I / March 5,
   * 2011 12:00 AM and 7 chalakim, will have the following values: hours: 0, minutes: 0, Chalakim: 7.
   *
   * @return a JewishDate {@link Object} set to the date of the <em>molad</em> with the {@link #getMoladHours() hours},
   *         {@link #getMoladMinutes() minutes} and {@link #getMoladChalakim() <em>chalakim</em>} set.
   */
  public getMolad(): JewishDate {
    const moladDate: JewishDate = new JewishDate(this.getChalakimSinceMoladTohu());
    if (moladDate.getMoladHours() >= 6) {
      moladDate.plusDays(1);
    }
    moladDate.setMoladHours((moladDate.getMoladHours() + 18) % 24);
    return moladDate;
  }

  /**
   * Returns the number of days from the Jewish epoch from the number of <em>chalakim</em> from the epoch passed in.
   *
   * @param chalakim the number of <em>chalakim</em> since the beginning of Sunday prior to BaHaRaD
   * @return the number of days from the Jewish epoch
   */
  private static moladToAbsDate(chalakim: number): number {
    return Math.trunc(chalakim / JewishDate.CHALAKIM_PER_DAY) + JewishDate.JEWISH_EPOCH;
  }

  /**
   * Constructor that creates a JewishDate based on a <em>molad</em> passed in. The <em>molad</em> would be the number of
   * <em>chalakim</em> / parts starting at the beginning of Sunday prior to the <em>Molad Tohu BeHaRaD</em> (<em>Be</em> =
   * Monday, <em>Ha</em> = 5 hours and <em>RaD</em> = 204 <em>chalakim</em> / parts) - prior to the start of the Jewish
   * calendar. <em>BeHaRaD</em> is 23:11:20 on Sunday night(5 hours 204/1080 <em>chalakim</em> after sunset on Sunday evening).
   *
   * @param molad the number of <em>chalakim</em> since the beginning of Sunday prior to BaHaRaD
   */

  /*
      public JewishDate(molad: number) {
          this.setAbsDate(JewishDate.moladToAbsDate(molad));
          const conjunctionDay: number = Math.trunc(molad / JewishDate.CHALAKIM_PER_DAY);
          let chalakim: number = Math.trunc(molad - conjunctionDay * JewishDate.CHALAKIM_PER_DAY);
          this.setMoladHours(Math.trunc(chalakim / JewishDate.CHALAKIM_PER_HOUR));
          chalakim = chalakim - (this.getMoladHours() * JewishDate.CHALAKIM_PER_HOUR);
          this.setMoladMinutes(Math.trunc(chalakim / JewishDate.CHALAKIM_PER_MINUTE));
          this.setMoladChalakim(chalakim - this.moladMinutes * JewishDate.CHALAKIM_PER_MINUTE);
      }
  */

  /**
   * returns the number of days from Rosh Hashana of the date passed in, to the full date passed in.
   *
   * @return the number of days
   */
  public getDaysSinceStartOfJewishYear(): number {
    return JewishDate.getDaysSinceStartOfJewishYear(this.getJewishYear(), this.getJewishMonth(), this.getJewishDayOfMonth());
  }

  /**
   * returns the number of days from Rosh Hashana of the date passed in, to the full date passed in.
   *
   * @param year the Jewish year
   * @param month the Jewish month
   * @param dayOfMonth the day in the Jewish month
   * @return the number of days
   */
  private static getDaysSinceStartOfJewishYear(year: number, month: number, dayOfMonth: number): number {
    let elapsedDays: number = dayOfMonth;
    // Before Tishrei (from Nissan to Tishrei), add days in prior months
    if (month < JewishDate.TISHREI) {
      // this year before and after Nissan.
      for (let m: number = JewishDate.TISHREI; m <= JewishDate.getLastMonthOfJewishYear(year); m++) {
        elapsedDays += JewishDate.getDaysInJewishMonth(year, m);
      }
      for (let m: number = JewishDate.NISSAN; m < month; m++) {
        elapsedDays += JewishDate.getDaysInJewishMonth(year, m);
      }
    } else { // Add days in prior months this year
      for (let m: number = JewishDate.TISHREI; m < month; m++) {
        elapsedDays += JewishDate.getDaysInJewishMonth(year, m);
      }
    }
    return elapsedDays;
  }

  constructor(jewishYear: number, jewishMonth: number, jewishDayOfMonth: number);
  constructor(molad: number);
  constructor(date: Date);
  constructor(date: DateTime);
  constructor();
  constructor(jewishYearOrDateTimeOrDateOrMolad?: number | Date | DateTime, jewishMonth?: number, jewishDayOfMonth?: number) {
    if (jewishYearOrDateTimeOrDateOrMolad === undefined) {
      this.resetDate();
    } else if (jewishMonth !== undefined) {
      this.setJewishDate(jewishYearOrDateTimeOrDateOrMolad as number, jewishMonth, jewishDayOfMonth!);
    } else if (jewishYearOrDateTimeOrDateOrMolad instanceof Date) {
      this.setGregorianDate(DateTime.fromJSDate(jewishYearOrDateTimeOrDateOrMolad));
    } else if (DateTime.isDateTime(jewishYearOrDateTimeOrDateOrMolad)) {
      this.setGregorianDate(jewishYearOrDateTimeOrDateOrMolad);
    } else if (typeof jewishYearOrDateTimeOrDateOrMolad === 'number') {
      const molad = jewishYearOrDateTimeOrDateOrMolad;
      this.setAbsDate(JewishDate.moladToAbsDate(molad));
      const conjunctionDay: number = Math.trunc(molad / JewishDate.CHALAKIM_PER_DAY);
      let chalakim: number = Math.trunc(molad - conjunctionDay * JewishDate.CHALAKIM_PER_DAY);
      this.setMoladHours(Math.trunc(chalakim / JewishDate.CHALAKIM_PER_HOUR));
      chalakim -= this.getMoladHours() * JewishDate.CHALAKIM_PER_HOUR;
      this.setMoladMinutes(Math.trunc(chalakim / JewishDate.CHALAKIM_PER_MINUTE));
      this.setMoladChalakim(chalakim - this.moladMinutes * JewishDate.CHALAKIM_PER_MINUTE);
    }
  }

  /**
   * Creates a Jewish date based on a Jewish year, month and day of month.
   *
   * @param jewishYear the Jewish year
   * @param jewishMonth the Jewish month. The method expects a 1 for Nissan ... 12 for Adar and 13 for Adar II. Use the constants
   *         {@link #NISSAN} ... {@link #ADAR} (or {@link #ADAR_II} for a leap year Adar II) to avoid any confusion.
   * @param jewishDayOfMonth the Jewish day of month. If 30 is passed in for a month with only 29 days (for example {@link #IYAR},
   *         or {@link #KISLEV} in a year that {@link #isKislevShort()}), the 29th (last valid date of the month) will be set.
   * @throws IllegalArgumentException if the day of month is &lt; 1 or &gt; 30, or a year of &lt; 0 is passed in.
   */
  /*
      public JewishDate(jewishYear: number, jewishMonth: number, jewishDayOfMonth: number) {
          this.setJewishDate(jewishYear, jewishMonth, jewishDayOfMonth);
      }
  */

  /**
   * Default constructor will set a default date to the current system date.
   */
  /*
      public JewishDate() {
          this.resetDate();
      }
  */

  /**
   * A constructor that initializes the date to the {@link ZonedDateTime} parameter.
   *
   * @param zonedDateTime the <code>ZonedDateTime</code> to set the calendar to
   */
  /*
  public JewishDate(ZonedDateTime zonedDateTime) {
    setGregorianDate(zonedDateTime);
  }
  */

  /**
   * A constructor that initializes the date to the {@link LocalDate} parameter.
   *
   * @param localDate the <code>LocalDate</code> to set the calendar to
   */
  /*
  public JewishDate(LocalDate localDate) {
    setGregorianDate(localDate);
  }
  */

  /**
   * Sets the date based on a {@link ZonedDateTime} object. Modifies the Jewish date as well.
   *
   * @param zonedDateTime the {@link ZonedDateTime} to set the calendar to
   */
  /*
      public setGregorianDate(zonedDateTime: ZonedDateTime): void {
        this.setGregorianDate(zonedDateTime.toLocalDate());
      }
  */

  /**
   * Sets the date based on a {@link LocalDate} object. Modifies the Jewish date as well.
   *
   * @param localDate the <code>LocalDate</code> to set the calendar to
   * @throws IllegalArgumentException if the date would fall prior to the year 1 AD
   */
  public setGregorianDate(localDate: DateTime): void {
    const absDate: number = JewishDate.gregorianDateToAbsDate(localDate.year, localDate.month, localDate.day);
    if (absDate <= 0) {
      throw new IllegalArgumentException('Dates in the BC era are not supported');
    }
    this.setAbsDate(absDate); // convert to Jewish date
  }

  /**
   * Sets the Jewish Date and updates the Gregorian date accordingly.
   *
   * @param year the Jewish year. The year can't be negative
   * @param month the Jewish month starting with Nissan. A value of 1 is expected for Nissan ... 12 for Adar and 13 for Adar II.
   *         Use the constants {@link #NISSAN} ... {@link #ADAR} (or {@link #ADAR_II} for a leap year Adar II) to avoid any
   *         confusion.
   * @param dayOfMonth the Jewish day of month. valid values are 1-30. If the day of month is set to 30 for a month that only
   *         has 29 days, the day will be set as 29.
   * @throws IllegalArgumentException if a Jewish date earlier than 18 Teves, 3761 (1/1/1 Gregorian), a month &lt; 1 or &gt; 12
   *         (or 13 on a leap year) or the day of month is &lt; 1 or &gt; 30 is passed in
   */
  /*
      public setJewishDate(year: number, month: number, dayOfMonth: number): void {
          this.setJewishDate(year, month, dayOfMonth, this.getMoladHours(), this.getMoladMinutes(), this.getMoladChalakim());
      }
  */

  /**
   * Sets the Jewish Date and updates the Gregorian date accordingly.
   *
   * @param year the Jewish year. The year can't be negative
   * @param month the Jewish month starting with Nissan. A value of 1 is expected for Nissan ... 12 for Adar and 13 for Adar II.
   *         Use the constants {@link #NISSAN} ... {@link #ADAR} (or {@link #ADAR_II} for a leap year Adar II) to avoid any
   *         confusion.
   * @param dayOfMonth the Jewish day of month. valid values are 1-30. If the day of month is set to 30 for a month that only
   *         has 29 days, the day will be set as 29.
   * @param hours the hour of the day. Used for <em>molad</em> calculations
   * @param minutes the minutes. Used for <em>molad</em> calculations
   * @param chalakim the <em>chalakim</em> / parts. Used for <em>molad</em> calculations. The <em>chalakim</em> should not exceed
   *         17. Minutes should be used for larger numbers.
   *
   * @throws IllegalArgumentException if a Jewish date earlier than 18 Teves, 3761 (1/1/1 Gregorian), a month &lt; 1 or &gt; 12 (or
   *         13 on a leap year), the day of month is &lt; 1 or &gt; 30, an hour &lt; 0 or &gt; 23, a minute &lt; 0 &gt; 59 or
   *         <em>chalakim</em> &lt; 0 &gt; 17. For larger a larger number of <em>chalakim</em> such as 793 (<em>TaShTzaG</em>)
   *         break the <em>chalakim</em> into minutes (18 <em>chalakim</em> per minutes, so it would be 44 minutes and 1
   *         <em>chelek</em> in the case of 793 (<em>TaShTzaG</em>).
   */
  public setJewishDate(year: number, month: number, dayOfMonth: number, hours: number, minutes: number, chalakim: number): void;
  public setJewishDate(year: number, month: number, dayOfMonth: number): void;
  public setJewishDate(year: number, month: number, dayOfMonth: number, hours: number = this.getMoladHours(),
                       minutes: number = this.getMoladMinutes(), chalakim: number = this.getMoladChalakim()): void {
    JewishDate.validateJewishDate(year, month, dayOfMonth, hours, minutes, chalakim);

    this.jewishYear = year;
    this.jewishMonth = month;
    this.jewishDay = dayOfMonth;
    this.moladHours = hours;
    this.moladMinutes = minutes;
    this.moladChalakim = chalakim;

    this.gregorianAbsDate = JewishDate.jewishDateToAbsDate(this.jewishYear, this.jewishMonth, this.jewishDay); // reset Gregorian date

    this.dayOfWeek = Math.abs(this.gregorianAbsDate % 7) + 1; // reset day of week
  }

  /**
   * Returns this object's date as a {@link LocalDate} object.
   *
   * <em>Note:</em> Luxon has no zoneless <code>LocalDate</code> equivalent, so the date is returned as a UTC
   * {@link DateTime} at midnight. Only the year, month and day are meaningful.
   *
   * @return The {@link LocalDate}
   */
  public getLocalDate(): DateTime {
    return JewishDate.absDateToDate(this.getAbsDate());
  }

  /**
   * Resets this date to the current system date.
   */
  public resetDate(): void {
    this.setGregorianDate(DateTime.local());
  }

  /**
   * Returns a string containing the Jewish date in the form, "day Month, year" e.g. "21 Shevat, 5729". For more
   * complex formatting, use the formatter classes.
   *
   * This functionality is duplicated from {@link HebrewDateFormatter} to avoid circular dependencies.
   *
   * @return the Jewish date in the form "day Month, year" e.g. "21 Shevat, 5729"
   * @see HebrewDateFormatter#format(JewishDate)
   */
  public toString(): string {
    let formattedMonth: string;
    if (this.isJewishLeapYear() && this.jewishMonth === JewishDate.ADAR) {
      formattedMonth = TRANSLITERATED_MONTHS[13]!; // return Adar I, not Adar in a leap year
    } else {
      formattedMonth = TRANSLITERATED_MONTHS[this.jewishMonth - 1]!;
    }

    return `${this.getJewishDayOfMonth()} ${formattedMonth}, ${this.getJewishYear()}`;
  }

  /**
   * Subtracts the number of days passed in from the currently set date.
   * @param days the number of days to subtract.
   * @see plusDays(int)
   */
  public minusDays(days: number): void {
    if (days < 1) {
      throw new IllegalArgumentException('The number of days to subtract must be greater than zero.');
    }
    const absDate: number = this.getAbsDate() - days;
    if (absDate <= 0) {
      throw new IllegalArgumentException('Dates in the BC era are not supported');
    }
    this.setAbsDate(absDate);
  }

  /**
   * Add the number of days passed in to the currently set date.
   * @param days the number of days to add.
   * @see minusDays(int)
   */
  public plusDays(days: number): void {
    if (days < 1) {
      throw new IllegalArgumentException('The number of days to add must be greater than zero. Use minusDays(int) to subtract days.');
    }
    this.setAbsDate(this.getAbsDate() + days);
  }

  /**
   * Add the number of months passed in to the currently set date. If the day of the month prior to addition is the 30th, and
   * the target month only has 29 days, the date will be clamped to the 29th.
   * @param months the number of months to add.
   * @see minusMonths(int)
   */
  public plusMonths(months: number): void {
    if (months < 1) {
      throw new IllegalArgumentException('The number of months to add must be greater than zero. Use minusMonths(int) to subtract months.');
    }
    let year: number = this.getJewishYear();
    let month: number = this.getJewishMonth();
    for (let i: number = 0; i < months; i++) {
      if (month === JewishDate.ELUL) {
        month = JewishDate.TISHREI;
        year++;
      } else if ((!JewishDate.isJewishLeapYear(year) && month === JewishDate.ADAR)
        || (JewishDate.isJewishLeapYear(year) && month === JewishDate.ADAR_II)) {
        month = JewishDate.NISSAN;
      } else {
        month++;
      }
    }
    const day: number = Math.min(this.getJewishDayOfMonth(), JewishDate.getDaysInJewishMonth(year, month));
    this.setJewishDate(year, month, day);
  }

  /**
   * Subtracts the number of months passed in to the currently set date. If the day of the month prior to subtraction
   * is the 30th, and the target month only has 29 days, the date will be clamped to the 29th.
   * @param months the number of months to subtract.
   * @see plusMonths(int)
   */
  public minusMonths(months: number): void {
    if (months < 1) {
      throw new IllegalArgumentException('The number of months to subtract must be greater than zero.');
    }

    let year: number = this.getJewishYear();
    let month: number = this.getJewishMonth();
    for (let i: number = 0; i < months; i++) {
      if (month === JewishDate.TISHREI) {
        month = JewishDate.ELUL;
        year--;
      } else if (month === JewishDate.NISSAN) {
        month = JewishDate.getLastMonthOfJewishYear(year);
      } else if (!JewishDate.isJewishLeapYear(year) && month === JewishDate.ADAR) {
        month = JewishDate.SHEVAT;
      } else {
        month--;
      }
    }
    const day: number = Math.min(this.getJewishDayOfMonth(), JewishDate.getDaysInJewishMonth(year, month));
    this.setJewishDate(year, month, day);
  }

  /**
   * Add the number of years passed in to the currently set date. If the current month is Adar on a non-leap year,
   * and the year after the addition will be a leap year, passing <code>true</code> to the useAdarAlephForLeapYear
   * parameter will set the month to Adar I, and passing <code>false</code> will forward it to Adar II. The
   * useAdarAlephForLeapYear will be ignored if the month is not Adar. If the current year is a leap year and it is
   * currently Adar I or Adar II and the year it is being increased to is also a leap year, the same Adar will be used.
   * If it is being increased to a non-leap year, the month will be set to Adar. It is important to keep in mind when
   * calculating <em>yahrzits</em> that are on the 30th and the target year only has 29 days, that the date will be set
   * to the 29th, something that may nt be desirable.
   * @param years the number of years to add
   * @param useAdarAlephForLeapYear if set to true and the current month is Adar on a non-leap year and it is being moved
   *         forward to a leap year, it will be set to Adar I, and if set to false it will set to Adar II. This will be ignored if
   *         the month is not set to Adar.
   * @see minusYears(int, boolean)
   */
  public plusYears(years: number, useAdarAlephForLeapYear: boolean): void {
    if (years < 1) {
      throw new IllegalArgumentException('The number of years to add has to be greater than zero. Use minusYears(int, boolean) to subtract years.');
    }

    const targetYear: number = this.getJewishYear() + years;
    // If we are in the month of Adar in a non-leap year and we are skipping
    // to a year that is a leap year, we will use useAdarAlephForLeapYear to
    // decide which month to skip to.
    let month: number;
    if (this.getJewishMonth() === JewishDate.ADAR && !JewishDate.isJewishLeapYear(this.getJewishYear())
      && JewishDate.isJewishLeapYear(targetYear)) {
      month = useAdarAlephForLeapYear ? JewishDate.ADAR : JewishDate.ADAR_II;
    } else {
      // If we are in JewishDate.ADAR_II, this will clamp the month to 12 (JewishDate.ADAR)
      month = Math.min(this.getJewishMonth(), JewishDate.getLastMonthOfJewishYear(targetYear));
    }
    // Clamp to final day of the month
    const day: number = Math.min(this.getJewishDayOfMonth(), JewishDate.getDaysInJewishMonth(targetYear, month));
    this.setJewishDate(targetYear, month, day);
  }

  /**
   * Subtract the number of years passed in to the currently set date. If the current month is Adar on a non-leap year,
   * and the year after the subtraction will be a leap year, passing <code>true</code> to the useAdarAlephForLeapYear
   * parameter will set the month to Adar I, and passing <code>false</code> will set it to Adar II. The
   * useAdarAlephForLeapYear will be ignored if the current month is not Adar on a non-leap year. If the current year
   * is a leap year and it is currently Adar I or Adar II and the year it is being decreased to is also a leap year,
   * the same Adar will be used. If it is being decreased to a non-leap year, the month will be set to Adar.
   * @param years the number of years to subtract
   * @param useAdarAlephForLeapYear if set to true and the current month is Adar on a non-leap year and it is being
   *         subtracted to a leap year, it will be set to Adar I, and if set to false it will set to Adar II. This will
   *         be ignored if the month is not set to Adar.
   * @see plusYears(int, boolean)
   */
  public minusYears(years: number, useAdarAlephForLeapYear: boolean): void {
    if (years < 1) {
      throw new IllegalArgumentException('The number of years to subtract has to be greater than zero.');
    }

    const targetYear: number = this.getJewishYear() - years;
    // If we are in the month of Adar in a non-leap year and we are skipping
    // to a year that is a leap year, we will use useAdarAlephForLeapYear to
    // decide which month to skip to.
    let month: number;
    if (this.getJewishMonth() === JewishDate.ADAR && !JewishDate.isJewishLeapYear(this.getJewishYear()) && JewishDate.isJewishLeapYear(targetYear)) {
      if (useAdarAlephForLeapYear) {
        month = JewishDate.ADAR;
      } else {
        month = JewishDate.ADAR_II;
      }
    } else {
      // If we are in JewishDate.ADAR_II, this will clamp the month to 12 (JewishDate.ADAR)
      month = Math.min(this.getJewishMonth(), JewishDate.getLastMonthOfJewishYear(targetYear));
    }
    // Clamp to final day of the month
    const day: number = Math.min(this.getJewishDayOfMonth(), JewishDate.getDaysInJewishMonth(targetYear, month));
    this.setJewishDate(targetYear, month, day);
  }

  /**
   * Indicates whether some other object is "equal to" this one.
   * @see Object#equals(Object)
   */
  public equals(object: object): boolean {
    if (this === object as JewishDate) {
      return true;
    }
    if (object == null || this.constructor !== object.constructor) {
      return false;
    }
    const jewishDate: JewishDate = object as JewishDate;
    return this.gregorianAbsDate === jewishDate.getAbsDate();
  }

  /**
   * Compares two dates as per the compareTo() method in the Comparable interface. Returns a value less than 0 if this
   * date is "less than" (before) the date, greater than 0 if this date is "greater than" (after) the date, or 0 if
   * they are equal.
   */
  public compareTo(jewishDate: JewishDate): number {
    return IntegerUtils.compare(this.gregorianAbsDate, jewishDate.getAbsDate());
  }

  /**
   * Returns the Jewish month 1-12 (or 13 years in a leap year). The month count starts with 1 for Nissan and goes to
   * 13 for Adar II
   *
   * @return the Jewish month from 1 to 12 (or 13 years in a leap year). The month count starts with 1 for Nissan and
   *         goes to 13 for Adar II
   */
  public getJewishMonth(): number {
    return this.jewishMonth;
  }

  /**
   * Returns the Jewish day of month.
   *
   * @return the Jewish day of the month
   */
  public getJewishDayOfMonth(): number {
    return this.jewishDay;
  }

  /**
   * Returns the Jewish year.
   *
   * @return the Jewish year
   */
  public getJewishYear(): number {
    return this.jewishYear;
  }

  /**
   * Returns the day of the week as a number between 1-7.
   *
   * @return the day of the week as a number between 1-7.
   */
  public getDayOfWeek(): number {
    return this.dayOfWeek;
  }

  /**
   * Setter for the Jewish month that is passed in. If the day of month is currently the 30th and the month is being set to
   * a month that only has 29 days, the day of month will be <a href="https://en.wikipedia.org/wiki/Clamp_(function)"
   * >clamped</a> to the 29th of the month.
   * @param month the month to be set
   */
  public setJewishMonth(month: number): void {
    const year: number = this.getJewishYear();
    const day: number = Math.min(JewishDate.getDaysInJewishMonth(year, month), this.getJewishDayOfMonth());
    this.setJewishDate(year, month, day);
  }

  /**
   * Setter for the Jewish year of the passed in that will <a href="https://en.wikipedia.org/wiki/Clamp_(function)"
   * >clamp</a> the day to the month to the lesser of the current day and the max number of days in the month (if set
   * to the 30th).
   *
   * Note that if you are using this for a yahrzeit (or any other reason)on the 30th of the month that will not always have
   * 30 days, such as {@link #CHESHVAN} or {@link #KISLEV} or {@link #ADAR ADAR I} on a leap year and the next year is a
   * non-leap year, you must clone your date or once it is set to the 29th, the next time you forward it to a year that has
   * 30 days, the calendar will incorrectly be forwarded a year from the 29th to the 29th and not the 30th that you may expect.
   * @param year the year to set.
   */
  public setJewishYear(year: number): void {
    const month: number = Math.min(this.getJewishMonth(), JewishDate.getLastMonthOfJewishYear(year));
    const day: number = Math.min(this.getJewishDayOfMonth(), JewishDate.getDaysInJewishMonth(year, month));
    this.setJewishDate(year, month, day);
  }

  /**
   * Setter for the Jewish day of the month that will be <a href="https://en.wikipedia.org/wiki/Clamp_(function)"
   * >clamped</a> to the lesser of the number passed in or the max number of days in the month.
   * @param dayOfMonth the day of the month to set the date to.
   */
  public setJewishDayOfMonth(dayOfMonth: number): void {
    this.setJewishDate(this.getJewishYear(), this.getJewishMonth(), dayOfMonth);
  }

  /**
   * A method that creates a <a href="https://en.wikipedia.org/wiki/Object_copy#Deep_copy">deep copy</a> of the object.
   *
   * @see Object#clone()
   */
  public clone(): JewishDate {
    // Mirrors Java's Object#clone(): a shallow field copy that preserves the runtime class, so that cloning a
    // subclass (such as JewishCalendar) returns an instance of that subclass along with its own state.
    const clone: JewishDate = Utils.clonePreservingPrototype(this);
    clone.setAbsDate(this.getAbsDate());
    clone.setMoladHours(this.getMoladHours());
    clone.setMoladMinutes(this.getMoladMinutes());
    clone.setMoladChalakim(this.getMoladChalakim());

    return clone;
  }
}
