import { DateTime } from 'luxon';

import { Daf } from './Daf.ts';
import { JewishCalendar } from './JewishCalendar.ts';
import { IllegalArgumentException } from '../polyfills/errors.ts';

/**
 * This class calculates the Daf Yomi Bavli page (daf) for a given date. To calculate Daf Yomi Yerushalmi
 * use the {@link YerushalmiYomiCalculator}. The library may cover Mishna Yomi etc. at some point in the future.
 *
 * @author © Bob Newell (original C code)
 * @author © Eliyahu Hershfeld 2011 - 2026
 */
export class YomiCalculator {
  /**
   * The start date of the first Daf Yomi Bavli cycle of September 11, 1923 / Rosh Hashana 5684.
   */
  private static readonly dafYomiStartDate: DateTime = DateTime.utc(1923, 9, 11);

  /** The start date of the first Daf Yomi Bavli cycle in the Julian calendar. Used internally for calculations. */
  private static readonly dafYomiJulianStartDay: number = YomiCalculator.getJulianDay(YomiCalculator.dafYomiStartDate);

  /**
   * The date that the pagination for the Daf Yomi <em>Maseches Shekalim</em> changed to use the commonly used Vilna
   * Shas pagination from the no longer commonly available Zhitomir / Slavuta Shas used by Rabbi Meir Shapiro.
   */
  private static readonly shekalimChangeDate: DateTime = DateTime.utc(1975, 6, 24);

  /** The Julian date that the cycle for Shekalim changed.
   * @see #getDafYomiBavli(JewishCalendar) for details.
   */
  private static readonly shekalimJulianChangeDay: number = YomiCalculator.getJulianDay(YomiCalculator.shekalimChangeDate);

  /**
   * Default constructor.
   */
  /*
    public YomiCalculator() {
      // nothing here
    }
  */

  /**
   * Returns the <a href="https://en.wikipedia.org/wiki/Daf_yomi">Daf Yomi</a> <a
   * href="https://en.wikipedia.org/wiki/Talmud">Bavli</a> {@link Daf} for a given date. The first Daf Yomi cycle
   * started on Rosh Hashana 5684 (September 11, 1923) and calculations prior to this date will result in an
   * IllegalArgumentException thrown. For historical calculations (supported by this method), it is important to note
   * that a change in length of the cycle was instituted starting in the eighth Daf Yomi cycle beginning on June 24,
   * 1975. The Daf Yomi Bavli cycle has a single masechta of the Talmud Yerushalmi - Shekalim as part of the cycle.
   * Unlike the Bavli where the number of daf per masechta was standardized since the original <a
   * href="https://en.wikipedia.org/wiki/Daniel_Bomberg">Bomberg Edition</a> published from 1520 - 1523, there is no
   * uniform page length in the Yerushalmi. The early cycles had the Yerushalmi Shekalim length of 13 days following the
   * <a href=
   * "https://he.wikipedia.org/wiki/%D7%93%D7%A4%D7%95%D7%A1_%D7%A1%D7%9C%D7%90%D7%95%D7%95%D7%99%D7%98%D7%90">Slavuta/Zhytomyr</a>
   * Shas used by <a href="https://en.wikipedia.org/wiki/Meir_Shapiro">Rabbi Meir Shapiro</a>. With the start of the eighth Daf Yomi
   * cycle beginning on June 24, 1975, the length of the Yerushalmi Shekalim was changed from 13 to 22 daf to follow
   * the <a href="https://en.wikipedia.org/wiki/Vilna_Edition_Shas">Vilna Shas</a> that is in common use today.
   *
   * @param jewishCalendar
   *            The JewishCalendar date for calculation. TODO: this can be changed to use a regular GregorianCalendar since
   *            there is nothing specific to the JewishCalendar in this class.
   * @return the {@link Daf}.
   *
   * @throws IllegalArgumentException
   *             if the date is prior to the September 11, 1923, the start date of the first Daf Yomi cycle.
   */
  public static getDafYomiBavli(jewishCalendar: JewishCalendar): Daf {
    /*
     * The number of daf per masechta. Since the number of blatt in Shekalim changed on the 8th Daf Yomi cycle
     * beginning on June 24, 1975, from 13 to 22, the actual calculation for blattPerMasechta[4] will later be
     * adjusted based on the cycle.
     */
    const blattPerMasechta: number[] = [64, 157, 105, 121, 22, 88, 56, 40, 35, 31, 32, 29, 27, 122, 112, 91, 66, 49, 90, 82,
      119, 119, 176, 113, 24, 49, 76, 14, 120, 110, 142, 61, 34, 34, 28, 22, 4, 9, 5, 73];

    const date: DateTime = jewishCalendar.getLocalDate();

    let dafYomi: Daf;
    const julianDay: number = this.getJulianDay(date);
    let cycleNo: number;
    let dafNo: number;
    if (date < YomiCalculator.dafYomiStartDate) {
      // TODO: should we return a null or throw an IllegalArgumentException?
      throw new IllegalArgumentException(`${date.toISODate()} is prior to organized Daf Yomi Bavli cycles that started on ${YomiCalculator.dafYomiStartDate.toISODate()}`);
    }
    if ((date > YomiCalculator.shekalimChangeDate) || date.equals(YomiCalculator.shekalimChangeDate)) {
      cycleNo = 8 + Math.trunc((julianDay - YomiCalculator.shekalimJulianChangeDay) / 2711);
      dafNo = ((julianDay - YomiCalculator.shekalimJulianChangeDay) % 2711);
    } else {
      cycleNo = 1 + Math.trunc((julianDay - YomiCalculator.dafYomiJulianStartDay) / 2702);
      dafNo = ((julianDay - YomiCalculator.dafYomiJulianStartDay) % 2702);
    }

    let total: number = 0;
    let masechta: number = -1;
    let blatt: number;

    /* Fix Shekalim for old cycles. */
    if (cycleNo <= 7) {
      blattPerMasechta[4] = 13;
    }
    /* Finally find the daf. */
    // eslint-disable-next-line no-restricted-syntax
    for (const blattInMasechta of blattPerMasechta) {
      masechta++;
      total = total + blattInMasechta - 1;
      if (dafNo < total) {
        blatt = 1 + blattInMasechta - (total - dafNo);
        /* Fiddle with the weird ones near the end. */
        if (masechta === 36) {
          blatt += 21;
        } else if (masechta === 37) {
          blatt += 24;
        } else if (masechta === 38) {
          blatt += 32;
        }
        dafYomi = new Daf(masechta, blatt);
        break;
      }
    }

    return dafYomi!;
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Julian_day">Julian day</a> from a Java Calendar.
   *
   * @param localDate
   *            The Java {@link java.time.LocalDate} of the date to be calculated
   * @return the Julian day number corresponding to the date
   */
  private static getJulianDay(date: DateTime): number {
    let { year, month } = date;
    const { day } = date;

    if (month <= 2) {
      year -= 1;
      month += 12;
    }

    const a: number = Math.trunc(year / 100);
    const b: number = 2 - a + Math.trunc(a / 4);
    return Math.trunc(Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + b - 1524.5);
  }
}
