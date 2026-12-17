import { DateTime, Duration, FixedOffsetZone } from 'luxon';

import { Daf } from './Daf.ts';
import { JewishDate } from './JewishDate.ts';
import { Calendar, type ValueOf } from '../polyfills/Utils.ts'; // We still use the old Calendar.WEEKDAY constants
import { UnsupportedError } from '../polyfills/errors.ts';

const { MONDAY, TUESDAY, THURSDAY, FRIDAY, SATURDAY } = Calendar;

/** The {@link Parshah} members, without the reverse mapping. */
const parshiyos = {
  /** NONE A week without any <em>parshah</em> such as <em>Shabbos Chol Hamoed</em> */
  NONE: 0,
  BERESHIS: 1,
  NOACH: 2,
  LECH_LECHA: 3,
  VAYERA: 4,
  CHAYEI_SARA: 5,
  TOLDOS: 6,
  VAYETZEI: 7,
  VAYISHLACH: 8,
  VAYESHEV: 9,
  MIKETZ: 10,
  VAYIGASH: 11,
  VAYECHI: 12,
  SHEMOS: 13,
  VAERA: 14,
  BO: 15,
  BESHALACH: 16,
  YISRO: 17,
  MISHPATIM: 18,
  TERUMAH: 19,
  TETZAVEH: 20,
  KI_SISA: 21,
  VAYAKHEL: 22,
  PEKUDEI: 23,
  VAYIKRA: 24,
  TZAV: 25,
  SHMINI: 26,
  TAZRIA: 27,
  METZORA: 28,
  ACHREI_MOS: 29,
  KEDOSHIM: 30,
  EMOR: 31,
  BEHAR: 32,
  BECHUKOSAI: 33,
  BAMIDBAR: 34,
  NASSO: 35,
  BEHAALOSCHA: 36,
  SHLACH: 37,
  KORACH: 38,
  CHUKAS: 39,
  BALAK: 40,
  PINCHAS: 41,
  MATOS: 42,
  MASEI: 43,
  DEVARIM: 44,
  VAESCHANAN: 45,
  EIKEV: 46,
  REEH: 47,
  SHOFTIM: 48,
  KI_SEITZEI: 49,
  KI_SAVO: 50,
  NITZAVIM: 51,
  VAYEILECH: 52,
  HAAZINU: 53,
  VZOS_HABERACHA: 54,
  /** The double parshah of Vayakhel &amp; Pekudei */
  VAYAKHEL_PEKUDEI: 55,
  /** The double <em>parshah</em> of Tazria &amp; Metzora */
  TAZRIA_METZORA: 56,
  /** The double <em>parshah</em> of Achrei Mos &amp; Kedoshim */
  ACHREI_MOS_KEDOSHIM: 57,
  /** The double <em>parshah</em> of Behar &amp; Bechukosai */
  BEHAR_BECHUKOSAI: 58,
  /** The double <em>parshah</em> of Chukas &amp; Balak */
  CHUKAS_BALAK: 59,
  /** The double <em>parshah</em> of Matos &amp; Masei */
  MATOS_MASEI: 60,
  /** The double <em>parshah</em> of Nitzavim &amp; Vayelech */
  NITZAVIM_VAYEILECH: 61,
  /** The special <em>parshah</em> of Shekalim */
  SHKALIM: 62,
  /** The special <em>parshah</em> of Zachor */
  ZACHOR: 63,
  /** The special <em>parshah</em> of Para */
  PARA: 64,
  /** The special <em>parshah</em> of Hachodesh */
  HACHODESH: 65,
  /** <em>Shabbos</em> Shuva */
  SHUVA: 66,
  /** <em>Shabbos</em> Shira */
  SHIRA: 67,
  /** <em>Shabbos</em> Hagadol */
  HAGADOL: 68,
  /** <em>Shabbos</em> Chazon */
  CHAZON: 69,
  /** <em>Shabbos</em> Nachamu */
  NACHAMU: 70,
} as const;

/** One of the {@link Parshah} values. */
export type Parshah = ValueOf<typeof parshiyos>;

/**
 * List of <em>parshiyos</em> or special <em>Shabasos</em>. {@link #NONE} indicates a week without a <em>parshah</em>, while the enum for
 * the <em>parshah</em> of {@link #VZOS_HABERACHA} exists for consistency, but is not currently used. The special <em>Shabasos</em> of
 * Shekalim, Zachor, Para, Hachodesh, as well as Shabbos Shuva, Shira, Hagadol, Chazon and Nachamu are also represented in this collection
 * of <em>parshiyos</em>.
 * @see #getSpecialShabbos()
 * @see #getParshah()
 */
export const Parshah: Readonly<typeof parshiyos & Record<Parshah, keyof typeof parshiyos>> = Object.freeze({
  ...parshiyos,
  // The value-to-name reverse mapping a TypeScript enum generates (Parshah[1] === 'BERESHIS'), the equivalent of Java's
  // Parshah.values()[n].name().
  ...Object.fromEntries(Object.entries(parshiyos).map(([name, value]) => [value, name])),
} as typeof parshiyos & Record<Parshah, keyof typeof parshiyos>);

/**
 * The JewishCalendar extends the JewishDate class and adds calendar methods.
 *
 * This open source Java code was originally ported by <a href="https://www.linkedin.com/in/avromf/">Avrom Finkelstein</a>
 * from his C++ code. It was refactored to fit the KosherJava Zmanim API with simplification of the code, enhancements
 * and some bug fixing. The class allows setting whether the holiday and <em>parshah</em> scheme follows the Israel scheme
 * or outside Israel scheme. The default is the outside Israel scheme.
 * The parshah code was ported by Y. Paritcher from his <a href="https://github.com/yparitcher/libzmanim">libzmanim</a> code.
 *
 * @todo Some do not belong in this class, but here is a partial list of what should still be implemented in some form:
 * <ol>
 * <li>Mishna yomis etc</li>
 * </ol>
 *
 * @see java.util.Date
 * @see java.util.Calendar
 * @author © Y. Paritcher 2019 - 2022
 * @author © Avrom Finkelstein 2002
 * @author © Moshe Dicker 2026
 * @author © Eliyahu Hershfeld 2011 - 2026
 */
export class JewishCalendar extends JewishDate {
  /** The 14th day of Nissan, the day before Pesach (Passover). */
  public static readonly EREV_PESACH: number = 0;

  /** The holiday of Pesach (Passover) on the 15th (and 16th out of Israel) day of Nissan. */
  public static readonly PESACH: number = 1;

  /** Chol Hamoed (interim days) of Pesach (Passover) */
  public static readonly CHOL_HAMOED_PESACH: number = 2;

  /** Pesach Sheni, the 14th day of Iyar, a minor holiday. */
  public static readonly PESACH_SHENI: number = 3;

  /** Erev Shavuos (the day before Shavuos), the 5th of Sivan */
  public static readonly EREV_SHAVUOS: number = 4;

  /** Shavuos (Pentecost), the 6th of Sivan */
  public static readonly SHAVUOS: number = 5;

  /** The fast of the 17th day of Tammuz */
  public static readonly SEVENTEEN_OF_TAMMUZ: number = 6;

  /** The fast of the 9th of Av */
  public static readonly TISHA_BEAV: number = 7;

  /** The 15th day of Av, a minor holiday */
  public static readonly TU_BEAV: number = 8;

  /** Erev Rosh Hashana (the day before Rosh Hashana), the 29th of Elul */
  public static readonly EREV_ROSH_HASHANA: number = 9;

  /** Rosh Hashana, the first and second days of Tishrei. */
  public static readonly ROSH_HASHANA: number = 10;

  /** The fast of Gedalyah, the 3rd of Tishrei. */
  public static readonly FAST_OF_GEDALYAH: number = 11;

  /** The 9th day of Tishrei, the day before of Yom Kippur. */
  public static readonly EREV_YOM_KIPPUR: number = 12;

  /** The holiday of Yom Kippur, the 10th day of Tishrei */
  public static readonly YOM_KIPPUR: number = 13;

  /** The 14th day of Tishrei, the day before of Succos/Sukkos (Tabernacles). */
  public static readonly EREV_SUCCOS: number = 14;

  /** The holiday of Succos/Sukkos (Tabernacles), the 15th (and 16th out of Israel) day of Tishrei */
  public static readonly SUCCOS: number = 15;

  /** Chol Hamoed (interim days) of Succos/Sukkos (Tabernacles) */
  public static readonly CHOL_HAMOED_SUCCOS: number = 16;

  /** Hoshana Rabba, the 7th day of Succos/Sukkos that occurs on the 21st of Tishrei. */
  public static readonly HOSHANA_RABBA: number = 17;

  /** Shmini Atzeres, the 8th day of Succos/Sukkos is an independent holiday that occurs on the 22nd of Tishrei. */
  public static readonly SHEMINI_ATZERES: number = 18;

  /** Simchas Torah, the 9th day of Succos/Sukkos, or the second day of Shmini Atzeres that is celebrated
   * {@link #getInIsrael() out of Israel} on the 23rd of Tishrei.
   */
  public static readonly SIMCHAS_TORAH: number = 19;

  // public static final int EREV_CHANUKAH = 20;// probably remove this

  /** The holiday of Chanukah. 8 days starting on the 25th day Kislev. */
  public static readonly CHANUKAH: number = 21;

  /** The fast of the 10th day of Teves. */
  public static readonly TENTH_OF_TEVES: number = 22;

  /** Tu Bishvat on the 15th day of Shevat, a minor holiday. */
  public static readonly TU_BESHVAT: number = 23;

  /** The fast of Esther, usually on the 13th day of Adar (or Adar II on leap years). It is earlier on some years. */
  public static readonly FAST_OF_ESTHER: number = 24;

  /** The holiday of Purim on the 14th day of Adar (or Adar II on leap years). */
  public static readonly PURIM: number = 25;

  /** The holiday of Shushan Purim on the 15th day of Adar (or Adar II on leap years). */
  public static readonly SHUSHAN_PURIM: number = 26;

  /** The holiday of Purim Katan on the 14th day of Adar I on a leap year when Purim is on Adar II, a minor holiday. */
  public static readonly PURIM_KATAN: number = 27;

  /**
   * Rosh Chodesh, the new moon on the first day of the Jewish month, and the 30th day of the previous month in the
   * case of a month with 30 days.
   */
  public static readonly ROSH_CHODESH: number = 28;

  /** Yom HaShoah, Holocaust Remembrance Day, usually held on the 27th of Nissan. If it falls on a Friday, it is moved
   * to the 26th, and if it falls on a Sunday it is moved to the 28th. A {@link #isUseModernHolidays() modern holiday}.
   */
  public static readonly YOM_HASHOAH: number = 29;

  /**
   * Yom HaZikaron, Israeli Memorial Day, held a day before Yom Ha'atzmaut.  A {@link #isUseModernHolidays() modern holiday}.
   */
  public static readonly YOM_HAZIKARON: number = 30;

  /** Yom Ha'atzmaut, Israel Independence Day, the 5th of Iyar, but if it occurs on a Friday or Saturday, the holiday is
   * moved back to Thursday, the 3rd of 4th of Iyar, and if it falls on a Monday, it is moved forward to Tuesday the
   * 6th of Iyar.  A {@link #isUseModernHolidays() modern holiday}. */
  public static readonly YOM_HAATZMAUT: number = 31;

  /**
   * Yom Yerushalayim or Jerusalem Day, on 28 Iyar. A {@link #isUseModernHolidays() modern holiday}.
   */
  public static readonly YOM_YERUSHALAYIM: number = 32;

  /** The 33rd day of the Omer, the 18th of Iyar, a minor holiday. */
  public static readonly LAG_BAOMER: number = 33;

  /** The holiday of Purim Katan on the 15th day of Adar I on a leap year when Purim is on Adar II, a minor holiday. */
  public static readonly SHUSHAN_PURIM_KATAN: number = 34;

  /** The day following the last day of Pesach, Shavuos and Sukkos. */
  public static readonly ISRU_CHAG: number = 35;

  /**
   * The day before <em>Rosh Chodesh</em> (moved to Thursday if <em>Rosh Chodesh</em> is on a Friday or <em>Shabbos</em>) in most months.
   * This constant is not actively in use.
   * @see #isYomKippurKatan()
   */
  public static readonly YOM_KIPPUR_KATAN: number = 36;

  /**
   * The Monday, Thursday and Monday after the first <em>Shabbos</em> after <em>Rosh Chodesh Cheshvan</em> and <em>Iyar</em>) are BeHab
   * days. This constant is not actively in use.
   * @see #isBeHaB()
   */
  public static readonly BEHAB: number = 37;

  /**
   * Is the calendar set to Israel, where some holidays have different rules.
   * @see #getInIsrael()
   * @see #setInIsrael(boolean)
   */
  private inIsrael: boolean = false;

  /**
   * Is the calendar set to have Purim <em>demukafim</em>, where Purim is celebrated on Shushan Purim.
   * @see #getIsMukafChoma()
   * @see #setIsMukafChoma(boolean)
   */
  private isMukafChoma: boolean = false;

  /**
   * Is the calendar set to use modern Israeli holidays such as Yom Haatzmaut.
   * @see #isUseModernHolidays()
   * @see #setUseModernHolidays(boolean)
   */
  private useModernHolidays: boolean = false;

  /**
   * An array of <em>parshiyos</em> in the 17 possible combinations.
   */
  public static readonly parshahList: Parshah[][] = [
    [Parshah.NONE, Parshah.VAYEILECH, Parshah.HAAZINU, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL_PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.NONE, Parshah.SHMINI, Parshah.TAZRIA_METZORA, Parshah.ACHREI_MOS_KEDOSHIM, Parshah.EMOR, Parshah.BEHAR_BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM_VAYEILECH],
    [Parshah.NONE, Parshah.VAYEILECH, Parshah.HAAZINU, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL_PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.NONE, Parshah.SHMINI, Parshah.TAZRIA_METZORA, Parshah.ACHREI_MOS_KEDOSHIM, Parshah.EMOR, Parshah.BEHAR_BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NONE, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS_BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM_VAYEILECH],
    [Parshah.NONE, Parshah.HAAZINU, Parshah.NONE, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL_PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.NONE, Parshah.NONE, Parshah.SHMINI, Parshah.TAZRIA_METZORA, Parshah.ACHREI_MOS_KEDOSHIM, Parshah.EMOR, Parshah.BEHAR_BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM],
    [Parshah.NONE, Parshah.HAAZINU, Parshah.NONE, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL, Parshah.PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.NONE, Parshah.SHMINI, Parshah.TAZRIA_METZORA, Parshah.ACHREI_MOS_KEDOSHIM, Parshah.EMOR, Parshah.BEHAR_BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM],
    [Parshah.NONE, Parshah.NONE, Parshah.HAAZINU, Parshah.NONE, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL_PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.NONE, Parshah.SHMINI, Parshah.TAZRIA_METZORA, Parshah.ACHREI_MOS_KEDOSHIM, Parshah.EMOR, Parshah.BEHAR_BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM],
    [Parshah.NONE, Parshah.NONE, Parshah.HAAZINU, Parshah.NONE, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL_PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.NONE, Parshah.SHMINI, Parshah.TAZRIA_METZORA, Parshah.ACHREI_MOS_KEDOSHIM, Parshah.EMOR, Parshah.BEHAR_BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM_VAYEILECH],
    [Parshah.NONE, Parshah.VAYEILECH, Parshah.HAAZINU, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL, Parshah.PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.SHMINI, Parshah.TAZRIA, Parshah.METZORA, Parshah.NONE, Parshah.ACHREI_MOS, Parshah.KEDOSHIM, Parshah.EMOR, Parshah.BEHAR, Parshah.BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NONE, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS_BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM_VAYEILECH],
    [Parshah.NONE, Parshah.VAYEILECH, Parshah.HAAZINU, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL, Parshah.PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.SHMINI, Parshah.TAZRIA, Parshah.METZORA, Parshah.NONE, Parshah.NONE, Parshah.ACHREI_MOS, Parshah.KEDOSHIM, Parshah.EMOR, Parshah.BEHAR, Parshah.BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM],
    [Parshah.NONE, Parshah.HAAZINU, Parshah.NONE, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL, Parshah.PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.SHMINI, Parshah.TAZRIA, Parshah.METZORA, Parshah.ACHREI_MOS, Parshah.NONE, Parshah.KEDOSHIM, Parshah.EMOR, Parshah.BEHAR, Parshah.BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS, Parshah.MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM],
    [Parshah.NONE, Parshah.HAAZINU, Parshah.NONE, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL, Parshah.PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.SHMINI, Parshah.TAZRIA, Parshah.METZORA, Parshah.ACHREI_MOS, Parshah.NONE, Parshah.KEDOSHIM, Parshah.EMOR, Parshah.BEHAR, Parshah.BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS, Parshah.MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM_VAYEILECH],
    [Parshah.NONE, Parshah.NONE, Parshah.HAAZINU, Parshah.NONE, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL, Parshah.PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.SHMINI, Parshah.TAZRIA, Parshah.METZORA, Parshah.NONE, Parshah.ACHREI_MOS, Parshah.KEDOSHIM, Parshah.EMOR, Parshah.BEHAR, Parshah.BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM_VAYEILECH],
    [Parshah.NONE, Parshah.NONE, Parshah.HAAZINU, Parshah.NONE, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL, Parshah.PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.SHMINI, Parshah.TAZRIA, Parshah.METZORA, Parshah.NONE, Parshah.ACHREI_MOS, Parshah.KEDOSHIM, Parshah.EMOR, Parshah.BEHAR, Parshah.BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NONE, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS_BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM_VAYEILECH],
    [Parshah.NONE, Parshah.VAYEILECH, Parshah.HAAZINU, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL_PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.NONE, Parshah.SHMINI, Parshah.TAZRIA_METZORA, Parshah.ACHREI_MOS_KEDOSHIM, Parshah.EMOR, Parshah.BEHAR_BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM_VAYEILECH],
    [Parshah.NONE, Parshah.HAAZINU, Parshah.NONE, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL_PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.NONE, Parshah.SHMINI, Parshah.TAZRIA_METZORA, Parshah.ACHREI_MOS_KEDOSHIM, Parshah.EMOR, Parshah.BEHAR, Parshah.BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM],
    [Parshah.NONE, Parshah.VAYEILECH, Parshah.HAAZINU, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL, Parshah.PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.SHMINI, Parshah.TAZRIA, Parshah.METZORA, Parshah.NONE, Parshah.ACHREI_MOS, Parshah.KEDOSHIM, Parshah.EMOR, Parshah.BEHAR, Parshah.BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM_VAYEILECH],
    [Parshah.NONE, Parshah.VAYEILECH, Parshah.HAAZINU, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL, Parshah.PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.SHMINI, Parshah.TAZRIA, Parshah.METZORA, Parshah.NONE, Parshah.ACHREI_MOS, Parshah.KEDOSHIM, Parshah.EMOR, Parshah.BEHAR, Parshah.BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS, Parshah.MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM],
    [Parshah.NONE, Parshah.NONE, Parshah.HAAZINU, Parshah.NONE, Parshah.NONE, Parshah.BERESHIS, Parshah.NOACH, Parshah.LECH_LECHA, Parshah.VAYERA, Parshah.CHAYEI_SARA, Parshah.TOLDOS, Parshah.VAYETZEI, Parshah.VAYISHLACH, Parshah.VAYESHEV, Parshah.MIKETZ, Parshah.VAYIGASH, Parshah.VAYECHI, Parshah.SHEMOS, Parshah.VAERA, Parshah.BO, Parshah.BESHALACH, Parshah.YISRO, Parshah.MISHPATIM, Parshah.TERUMAH, Parshah.TETZAVEH, Parshah.KI_SISA, Parshah.VAYAKHEL, Parshah.PEKUDEI, Parshah.VAYIKRA, Parshah.TZAV, Parshah.SHMINI, Parshah.TAZRIA, Parshah.METZORA, Parshah.NONE, Parshah.ACHREI_MOS, Parshah.KEDOSHIM, Parshah.EMOR, Parshah.BEHAR, Parshah.BECHUKOSAI, Parshah.BAMIDBAR, Parshah.NASSO, Parshah.BEHAALOSCHA, Parshah.SHLACH, Parshah.KORACH, Parshah.CHUKAS, Parshah.BALAK, Parshah.PINCHAS, Parshah.MATOS_MASEI, Parshah.DEVARIM, Parshah.VAESCHANAN, Parshah.EIKEV, Parshah.REEH, Parshah.SHOFTIM, Parshah.KI_SEITZEI, Parshah.KI_SAVO, Parshah.NITZAVIM_VAYEILECH],
  ];

  /**
   * Is this calendar set to return modern Israeli national holidays. By default, this value is false. The holidays
   * are {@link #YOM_HASHOAH <em>Yom HaShoah</em>}, {@link #YOM_HAZIKARON <em>Yom Hazikaron</em>}, {@link
   * #YOM_HAATZMAUT <em>Yom Ha'atzmaut</em>} and {@link #YOM_YERUSHALAYIM <em>Yom Yerushalayim</em>}.
   *
   * @return the useModernHolidays true if set to return modern Israeli national holidays
   *
   * @see #setUseModernHolidays(boolean)
   */
  public isUseModernHolidays(): boolean {
    return this.useModernHolidays;
  }

  /**
   * Sets the calendar to return modern Israeli national holidays. By default, this value is false. The holidays are:
   * {@link #YOM_HASHOAH <em>Yom HaShoah</em>}, {@link #YOM_HAZIKARON <em>Yom Hazikaron</em>}, {@link
   * #YOM_HAATZMAUT <em>Yom Ha'atzmaut</em>} and {@link #YOM_YERUSHALAYIM <em>Yom Yerushalayim</em>}.
   *
   * @param useModernHolidays
   *            the useModernHolidays to set
   *
   * @see #isUseModernHolidays()
   */
  public setUseModernHolidays(useModernHolidays: boolean): void {
    this.useModernHolidays = useModernHolidays;
  }

  /**
   * Default constructor will set a default date to the current system date.
   */
  /*
      public JewishCalendar() {
          super();
      }
  */

  /**
   * A constructor that initializes the date to the {@link java.util.Calendar Calendar} parameter.
   *
   * @param zonedDateTime
   *            the <code>ZonedDateTime</code> to set the calendar to
   */
  /*
      public JewishCalendar(ZonedDateTime zonedDateTime) {
          super(zonedDateTime);
      }
  */

  /**
   * A constructor that initializes the date to the {@link java.time.LocalDate LocalDate} parameter.
   *
   * @param localDate
   *            the <code>LocalDate</code> to set the calendar to
   */
  /*
      public JewishCalendar(LocalDate localDate) {
          super(localDate);
      }
  */

  /**
   * Creates a Jewish date based on a Jewish year, month and day of month.
   *
   * @param jewishYear
   *            the Jewish year
   * @param jewishMonth
   *            the Jewish month. The method expects a 1 for Nissan ... 12 for Adar and 13 for Adar II. Use the
   *            constants {@link #NISSAN} ... {@link #ADAR} (or {@link #ADAR_II} for a leap year Adar II) to avoid any
   *            confusion.
   * @param jewishDayOfMonth
   *            the Jewish day of month. If 30 is passed in for a month with only 29 days (for example {@link #IYAR},
   *            or {@link #KISLEV} in a year that {@link #isKislevShort()}), the 29th (last valid date of the month)
   *            will be set
   * @throws IllegalArgumentException
   *             if the day of month is &lt; 1 or &gt; 30, or a year of &lt; 0 is passed in.
   */
  /*
      public JewishCalendar(int jewishYear, int jewishMonth, int jewishDayOfMonth) {
          super(jewishYear, jewishMonth, jewishDayOfMonth);
      }
  */

  /**
   * Creates a Jewish date based on a Jewish date and whether in Israel
   *
   * @param jewishYear
   *            the Jewish year
   * @param jewishMonth
   *            the Jewish month. The method expects a 1 for <em>Nissan</em> ... 12 for <em>Adar</em> and 13 for
   *            <em>Adar II</em>. Use the constants {@link #NISSAN} ... {@link #ADAR} (or {@link #ADAR_II} for a
   *            leap year Adar II) to avoid any confusion.
   * @param jewishDayOfMonth
   *            the Jewish day of month. If 30 is passed in for a month with only 29 days (for example {@link #IYAR},
   *            or {@link #KISLEV} in a year that {@link #isKislevShort()}), the 29th (last valid date of the month)
   *            will be set.
   * @param inIsrael
   *            whether in Israel. This affects <em>Yom Tov</em> calculations
   */
  constructor(jewishYear: number, jewishMonth: number, jewishDayOfMonth: number, inIsrael?: boolean);
  constructor(date: Date);
  constructor(date: DateTime);
  constructor();
  constructor(jewishYearOrDateTimeOrDate?: number | Date | DateTime, jewishMonth?: number, jewishDayOfMonth?: number, inIsrael?: boolean) {
    // @ts-ignore
    super(jewishYearOrDateTimeOrDate, jewishMonth, jewishDayOfMonth);
    if (inIsrael) this.setInIsrael(inIsrael);
  }

  /**
   * Sets whether to use Israel holiday scheme or not. Default is false.
   *
   * @param inIsrael
   *            set to true for calculations for Israel
   *
   * @see #getInIsrael()
   */
  public setInIsrael(inIsrael: boolean): void {
    this.inIsrael = inIsrael;
  }

  /**
   * Gets whether Israel holiday scheme is used or not. The default (if not set) is false.
   *
   * @return if the calendar is set to Israel
   *
   * @see #setInIsrael(boolean)
   */
  public getInIsrael(): boolean {
    return this.inIsrael;
  }

  /**
   * Returns if the city is set as a city surrounded by a wall from the time of Yehoshua, and Shushan Purim
   * should be celebrated as opposed to regular Purim.
   * @return if the city is set as a city surrounded by a wall from the time of Yehoshua, and Shushan Purim
   *         should be celebrated as opposed to regular Purim.
   * @see #setIsMukafChoma(boolean)
   */
  public getIsMukafChoma(): boolean {
    return this.isMukafChoma;
  }

  /**
   * Sets if the location is surrounded by a wall from the time of Yehoshua, and Shushan Purim should be
   * celebrated as opposed to regular Purim. This should be set for Yerushalayim, Shushan and other cities.
   * @param isMukafChoma is the city surrounded by a wall from the time of Yehoshua.
   *
   * @see #getIsMukafChoma()
   */
  public setIsMukafChoma(isMukafChoma: boolean): void {
    this.isMukafChoma = isMukafChoma;
  }

  /**
   * <a href="https://en.wikipedia.org/wiki/Birkat_Hachama">Birkas Hachamah</a> is recited every 28 years based on
   * <em>Tekufas Shmuel</em> (Julian years) that a year is 365.25 days. The <a href="https://en.wikipedia.org/wiki/Maimonides"
   * >Rambam</a> in <a href="https://hebrewbooks.org/pdfpager.aspx?req=14278&amp;st=&amp;pgnum=323">Hilchos Kiddush Hachodesh 9:3</a>
   * states that <em>tekufas Nissan</em> of year 1 was 7 days + 9 hours before <em>molad Nissan</em>. This is calculated as every
   * 10,227 days (28 * 365.25).
   * @return true for a day that <em>Birkas Hachamah</em> is recited.
   */
  public isBirkasHachamah(): boolean {
    // elapsed days since molad ToHu
    let elapsedDays: number = JewishCalendar.getJewishCalendarElapsedDays(this.getJewishYear());
    // elapsed days to the current calendar date
    elapsedDays += this.getDaysSinceStartOfJewishYear();

    /* Molad Nissan year 1 was 177 days after molad tohu of Tishrei. We multiply 29.5 days * 6 months from Tishrei
     * to Nissan = 177. Subtract 7 days since tekufas Nissan was 7 days and 9 hours before the molad as stated in the Rambam
     * and we are now at 170 days. Because getJewishCalendarElapsedDays and getDaysSinceStartOfJewishYear use the value for
     * Rosh Hashana as 1, we have to add 1 day for a total of 171. To this add a day since the tekufah is on a Tuesday
     * night, and we push off the bracha to Wednesday morning, resulting in the 172 used in the calculation.
     */
    // Pure integer math prevents implicit promotion to double. 28 * 365.25 is exactly 10227 days.
    // Using "return elapsedDays % (28 * 365.25) == 172" would break with an integer overflow in Jewish year >= 5,879,101 😀
    return elapsedDays % 10227 === 172; // 28 years of 365.25 days + the offset from molad tohu mentioned above
  }

  /**
   * Return the type of year for <em>parshah</em> calculations. The algorithm follows the
   * <a href="https://hebrewbooks.org/pdfpager.aspx?req=14268&amp;st=&amp;pgnum=222">Luach Arba'ah Shearim</a> in the Tur Ohr Hachaim.
   * @return the type of year for <em>parshah</em> calculations.
   */
  private getParshahYearType(): number {
    // plus one to the original Rosh Hashana of year 1 to get a week starting on Sunday
    let roshHashanaDayOfWeek: number = (JewishCalendar.getJewishCalendarElapsedDays(this.getJewishYear()) + 1) % 7;
    if (roshHashanaDayOfWeek === 0) {
      // convert 0 to 7 for Shabbos for readability
      roshHashanaDayOfWeek = SATURDAY;
    }

    if (this.isJewishLeapYear()) {
      // eslint-disable-next-line default-case
      switch (roshHashanaDayOfWeek) {
        case MONDAY:
          // BaCh
          if (this.isKislevShort()) {
            if (this.getInIsrael()) {
              return 14;
            }
            return 6;
          }

          // BaSh
          if (this.isCheshvanLong()) {
            if (this.getInIsrael()) {
              return 15;
            }
            return 7;
          }
          break;
        // GaK
        case TUESDAY:
          if (this.getInIsrael()) {
            return 15;
          }
          return 7;
        case THURSDAY:
          // HaCh
          if (this.isKislevShort()) {
            return 8;
          }

          // HaSh
          if (this.isCheshvanLong()) {
            return 9;
          }

          break;
        case SATURDAY:
          // ZaCh
          if (this.isKislevShort()) {
            return 10;
          }

          // ZaSh
          if (this.isCheshvanLong()) {
            if (this.getInIsrael()) {
              return 16;
            }
            return 11;
          }

          break;
      }
    } else {
      // not a leap year
      // eslint-disable-next-line default-case
      switch (roshHashanaDayOfWeek) {
        case MONDAY:
          // BaCh
          if (this.isKislevShort()) {
            return 0;
          }

          // BaSh
          if (this.isCheshvanLong()) {
            if (this.getInIsrael()) {
              return 12;
            }
            return 1;
          }

          break;
        case TUESDAY:
          // GaK
          if (this.getInIsrael()) {
            return 12;
          }
          return 1;
        case THURSDAY:
          // HaSh
          if (this.isCheshvanLong()) {
            return 3;
          }

          // HaK
          if (!this.isKislevShort()) {
            if (this.getInIsrael()) {
              return 13;
            }
            return 2;
          }

          break;
        case SATURDAY:
          // ZaCh
          if (this.isKislevShort()) {
            return 4;
          }

          // ZaSh
          if (this.isCheshvanLong()) {
            return 5;
          }

          break;
      }
    }

    // keep the compiler happy
    return -1;
  }

  /**
   * Returns this week's {@link Parshah <em>Parshah</em>} if it is <em>Shabbos</em>. It returns {@link Parshah#NONE} if the date
   * is a weekday or if there is no <em>parshah</em> that week (for example <em>Yom Tov</em> that falls on a <em>Shabbos</em>).
   *
   * @return the current <em>parshah</em>.
   */
  public getParshah(): Parshah {
    if (this.getDayOfWeek() !== SATURDAY) {
      return Parshah.NONE;
    }

    const yearType: number = this.getParshahYearType();
    const roshHashanaDayOfWeek: number = JewishCalendar.getJewishCalendarElapsedDays(this.getJewishYear()) % 7;
    const day: number = roshHashanaDayOfWeek + this.getDaysSinceStartOfJewishYear();

    // negative year should be impossible, but let's cover all bases
    if (yearType >= 0) {
      return JewishCalendar.parshahList[yearType][Math.trunc(day / 7)];
    }

    // keep the compiler happy
    return Parshah.NONE;
  }

  /**
   * Returns the upcoming {@link Parshah <em>Parshah</em>} regardless of if it is the weekday or <em>Shabbos</em> (where next
   * Shabbos's <em>Parshah</em> will be returned. This is unlike {@link #getParshah()} that returns {@link Parshah#NONE} if
   * the date is not <em>Shabbos</em>. If the upcoming <em>Shabbos</em> is a <em>Yom Tov</em> and has no <em>Parshah</em>, the
   * following week's <em>parshah</em> will be returned.
   *
   * @return the upcoming <em>parshah</em>.
   */
  public getUpcomingParshah(): Parshah {
    const clone: JewishCalendar = this.clone() as JewishCalendar;
    const daysToShabbos: number = (Calendar.SATURDAY - this.getDayOfWeek() + 7) % 7;
    if (this.getDayOfWeek() !== Calendar.SATURDAY) {
      clone.plusDays(daysToShabbos);
    } else {
      clone.plusDays(7);
    }
    while (clone.getParshah() === Parshah.NONE) { // Yom Kippur / Sukkos or Pesach with 2 potential non-parshah Shabbosim in a row
      clone.plusDays(7);
    }
    return clone.getParshah();
  }

  /**
   * Returns a {@link Parshah <em>Parshah</em>} enum if the <em>Shabbos</em> is one of the four <em>parshiyos</em> of {@link
   * Parshah#SHKALIM <em>Shkalim</em>}, {@link Parshah#ZACHOR <em>Zachor</em>}, {@link Parshah#PARA <em>Para</em>}, {@link
   * Parshah#HACHODESH <em>Hachodesh</em>}, or five other special <em>Shabbasos</em> of {@link Parshah#HAGADOL <em>Hagadol</em>},
   * {@link Parshah#CHAZON <em>Chazon</em>}, {@link Parshah#NACHAMU <em>Nachamu</em>}, {@link Parshah#SHUVA <em>Shuva</em>},
   * {@link Parshah#SHIRA <em>Shira</em>}, or {@link Parshah#NONE Parshah.NONE} for a regular <em>Shabbos</em> (or any weekday).
   *
   * @return one of the four <em>parshiyos</em> of {@link Parshah#SHKALIM <em>Shkalim</em>}, {@link Parshah#ZACHOR <em>Zachor</em>},
   *   {@link Parshah#PARA <em>Para</em>}, {@link Parshah#HACHODESH <em>Hachodesh</em>}, or five other special <em>Shabbasos</em>
   *   of {@link Parshah#HAGADOL <em>Hagadol</em>}, {@link Parshah#CHAZON <em>Chazon</em>}, {@link Parshah#NACHAMU <em>Nachamu</em>},
   *   {@link Parshah#SHUVA <em>Shuva</em>}, {@link Parshah#SHIRA <em>Shira</em>}, or {@link Parshah#NONE Parshah.NONE} for a regular
   *   <em>Shabbos</em> (or any weekday).
   */
  public getSpecialShabbos(): Parshah {
    if (this.getDayOfWeek() === SATURDAY) {
      if (((this.getJewishMonth() === JewishCalendar.SHEVAT && !this.isJewishLeapYear())
              || (this.getJewishMonth() === JewishCalendar.ADAR && this.isJewishLeapYear()))
          && [25, 27, 29].includes(this.getJewishDayOfMonth())) {
        return Parshah.SHKALIM;
      }

      if ((this.getJewishMonth() === JewishCalendar.ADAR && !this.isJewishLeapYear())
          || this.getJewishMonth() === JewishCalendar.ADAR_II) {
        if (this.getJewishDayOfMonth() === 1) {
          return Parshah.SHKALIM;
        }

        if ([8, 9, 11, 13].includes(this.getJewishDayOfMonth())) {
          return Parshah.ZACHOR;
        }

        if ([18, 20, 22, 23].includes(this.getJewishDayOfMonth())) {
          return Parshah.PARA;
        }

        if ([25, 27, 29].includes(this.getJewishDayOfMonth())) {
          return Parshah.HACHODESH;
        }
      }

      if (this.getJewishMonth() === JewishCalendar.NISSAN) {
        if (this.getJewishDayOfMonth() === 1) {
          return Parshah.HACHODESH;
        }

        if (this.getJewishDayOfMonth() >= 8 && this.getJewishDayOfMonth() <= 14) {
          return Parshah.HAGADOL;
        }
      }

      if (this.getJewishMonth() === JewishCalendar.AV) {
        if (this.getJewishDayOfMonth() >= 4 && this.getJewishDayOfMonth() <= 9) {
          return Parshah.CHAZON;
        }

        if (this.getJewishDayOfMonth() >= 10 && this.getJewishDayOfMonth() <= 16) {
          return Parshah.NACHAMU;
        }
      }

      if (this.getJewishMonth() === JewishCalendar.TISHREI) {
        if (this.getJewishDayOfMonth() >= 3 && this.getJewishDayOfMonth() <= 8) {
          return Parshah.SHUVA;
        }
      }

      if (this.getParshah() === Parshah.BESHALACH) {
        return Parshah.SHIRA;
      }
    }

    return Parshah.NONE;
  }

  /**
   * Returns an index of the Jewish holiday or fast day for the current day, or a -1 if there is no holiday for this day.
   * There are constants in this class representing each <em>Yom Tov</em>. Formatting of the <em>Yomim tovim</em> is done
   * in the {@link HebrewDateFormatter#formatYomTov(JewishCalendar)}.
   *
   * @todo Consider using enums instead of the constant ints.
   *
   * @return the index of the holiday such as the constant {@link #LAG_BAOMER} or {@link #YOM_KIPPUR} or a -1 if it is not a holiday.
   *
   * @see HebrewDateFormatter#formatYomTov(JewishCalendar)
   */
  public getYomTovIndex(): number {
    const day: number = this.getJewishDayOfMonth();
    const dayOfWeek: number = this.getDayOfWeek();

    // check by month (starting from Nissan)
    // eslint-disable-next-line default-case
    switch (this.getJewishMonth()) {
      case JewishCalendar.NISSAN:
        if (day === 14) {
          return JewishCalendar.EREV_PESACH;
        } else if (day === 15 || day === 21 || (!this.inIsrael && (day === 16 || day === 22))) {
          return JewishCalendar.PESACH;
        } else if ((day >= 17 && day <= 20) || (day === 16 && this.inIsrael)) {
          return JewishCalendar.CHOL_HAMOED_PESACH;
        } else if ((day === 22 && this.inIsrael) || (day === 23 && !this.inIsrael)) {
          return JewishCalendar.ISRU_CHAG;
        }

        if (this.isUseModernHolidays()
            && ((day === 26 && dayOfWeek === Calendar.THURSDAY) || (day === 28 && dayOfWeek === Calendar.MONDAY)
                || (day === 27 && dayOfWeek !== Calendar.SUNDAY && dayOfWeek !== Calendar.FRIDAY))) {
          return JewishCalendar.YOM_HASHOAH;
        }
        break;
      case JewishCalendar.IYAR:
        if (this.isUseModernHolidays()
            && ((day === 4 && dayOfWeek === Calendar.TUESDAY) || ((day === 3 || day === 2) && dayOfWeek === Calendar.WEDNESDAY)
                || (day === 5 && dayOfWeek === Calendar.MONDAY))) {
          return JewishCalendar.YOM_HAZIKARON;
        }

        // if 5 Iyar falls on Wed, Yom Haatzmaut is that day. If it falls on Friday or Shabbos, it is moved back to
        // Thursday. If it falls on Monday it is moved to Tuesday
        if (this.isUseModernHolidays() && ((day === 5 && dayOfWeek === Calendar.WEDNESDAY)
            || ((day === 4 || day === 3) && dayOfWeek === Calendar.THURSDAY) || (day === 6 && dayOfWeek === Calendar.TUESDAY))) {
          return JewishCalendar.YOM_HAATZMAUT;
        }

        if (day === 14) {
          return JewishCalendar.PESACH_SHENI;
        }

        if (day === 18) {
          return JewishCalendar.LAG_BAOMER;
        }

        if (this.isUseModernHolidays() && day === 28) {
          return JewishCalendar.YOM_YERUSHALAYIM;
        }
        break;
      case JewishCalendar.SIVAN:
        if (day === 5) {
          return JewishCalendar.EREV_SHAVUOS;
        } else if (day === 6 || (day === 7 && !this.inIsrael)) {
          return JewishCalendar.SHAVUOS;
        } else if ((day === 7 && this.inIsrael) || (day === 8 && !this.inIsrael)) {
          return JewishCalendar.ISRU_CHAG;
        }
        break;
      case JewishCalendar.TAMMUZ:
        // push off the fast day if it falls on Shabbos
        if ((day === 17 && dayOfWeek !== Calendar.SATURDAY) || (day === 18 && dayOfWeek === Calendar.SUNDAY)) {
          return JewishCalendar.SEVENTEEN_OF_TAMMUZ;
        }
        break;
      case JewishCalendar.AV:
        // if Tisha B'av falls on Shabbos, push off until Sunday
        if ((dayOfWeek === Calendar.SUNDAY && day === 10) || (dayOfWeek !== Calendar.SATURDAY && day === 9)) {
          return JewishCalendar.TISHA_BEAV;
        } else if (day === 15) {
          return JewishCalendar.TU_BEAV;
        }
        break;
      case JewishCalendar.ELUL:
        if (day === 29) {
          return JewishCalendar.EREV_ROSH_HASHANA;
        }
        break;
      case JewishCalendar.TISHREI:
        if (day === 1 || day === 2) {
          return JewishCalendar.ROSH_HASHANA;
        } else if ((day === 3 && dayOfWeek !== Calendar.SATURDAY) || (day === 4 && dayOfWeek === Calendar.SUNDAY)) {
          // push off Tzom Gedalia if it falls on Shabbos
          return JewishCalendar.FAST_OF_GEDALYAH;
        } else if (day === 9) {
          return JewishCalendar.EREV_YOM_KIPPUR;
        } else if (day === 10) {
          return JewishCalendar.YOM_KIPPUR;
        } else if (day === 14) {
          return JewishCalendar.EREV_SUCCOS;
        }

        if (day === 15 || (day === 16 && !this.inIsrael)) {
          return JewishCalendar.SUCCOS;
        }

        if ((day >= 16 && day <= 20)) {
          return JewishCalendar.CHOL_HAMOED_SUCCOS;
        }

        if (day === 21) {
          return JewishCalendar.HOSHANA_RABBA;
        }

        if (day === 22) {
          return JewishCalendar.SHEMINI_ATZERES;
        }

        if (day === 23 && !this.inIsrael) {
          return JewishCalendar.SIMCHAS_TORAH;
        }

        if ((day === 23 && this.inIsrael) || (day === 24 && !this.inIsrael)) {
          return JewishCalendar.ISRU_CHAG;
        }

        break;
      case JewishCalendar.KISLEV: // no yomtov in CHESHVAN
        if (day >= 25) {
          return JewishCalendar.CHANUKAH;
        }
        break;
      case JewishCalendar.TEVES:
        if (day === 1 || day === 2 || (day === 3 && this.isKislevShort())) {
          return JewishCalendar.CHANUKAH;
        } else if (day === 10) {
          return JewishCalendar.TENTH_OF_TEVES;
        }
        break;
      case JewishCalendar.SHEVAT:
        if (day === 15) {
          return JewishCalendar.TU_BESHVAT;
        }
        break;
      case JewishCalendar.ADAR:
        if (!this.isJewishLeapYear()) {
          // if 13th Adar falls on Friday or Shabbos, push back to Thursday
          if (((day === 11 || day === 12) && dayOfWeek === Calendar.THURSDAY)
              || (day === 13 && !(dayOfWeek === Calendar.FRIDAY || dayOfWeek === Calendar.SATURDAY))) {
            return JewishCalendar.FAST_OF_ESTHER;
          }

          if (day === 14) {
            return JewishCalendar.PURIM;
          } else if (day === 15) {
            return JewishCalendar.SHUSHAN_PURIM;
          }
        } else {
          // else if a leap year
          if (day === 14) {
            return JewishCalendar.PURIM_KATAN;
          }

          if (day === 15) {
            return JewishCalendar.SHUSHAN_PURIM_KATAN;
          }
        }
        break;
      case JewishCalendar.ADAR_II:
        // if 13th Adar falls on Friday or Shabbos, push back to Thursday
        if (((day === 11 || day === 12) && dayOfWeek === Calendar.THURSDAY)
            || (day === 13 && !(dayOfWeek === Calendar.FRIDAY || dayOfWeek === Calendar.SATURDAY))) {
          return JewishCalendar.FAST_OF_ESTHER;
        }

        if (day === 14) {
          return JewishCalendar.PURIM;
        } else if (day === 15) {
          return JewishCalendar.SHUSHAN_PURIM;
        }
        break;
    }
    // if we get to this stage, then there are no holidays for the given date return -1
    return -1;
  }

  /**
   * Returns true if the current day is <em>Yom Tov</em>. The method returns true even for holidays such as {@link #CHANUKAH}
   * and minor ones such as {@link #TU_BEAV} and {@link #PESACH_SHENI}. <em>Erev Yom Tov</em> (with the exception of
   * {@link #HOSHANA_RABBA} and <em>erev</em> the second days of {@link #PESACH}) returns false, as do {@link #isTaanis() fast
   * days} besides {@link #YOM_KIPPUR}. Use {@link #isAssurBemelacha()} to find the days that have a prohibition of work.
   *
   * @return true if the current day is a Yom Tov
   *
   * @see #getYomTovIndex()
   * @see #isErevYomTov()
   * @see #isErevYomTovSheni()
   * @see #isTaanis()
   * @see #isAssurBemelacha()
   * @see #isCholHamoed()
   */
  public isYomTov(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    if ((this.isErevYomTov() && !(holidayIndex === JewishCalendar.HOSHANA_RABBA || holidayIndex === JewishCalendar.CHOL_HAMOED_PESACH))
        || (this.isTaanis() && holidayIndex !== JewishCalendar.YOM_KIPPUR) || holidayIndex === JewishCalendar.ISRU_CHAG) {
      return false;
    }

    return this.getYomTovIndex() !== -1;
  }

  /**
   * Returns true if the <em>Yom Tov</em> day has a <em>melacha</em> (work) prohibition. This method will return false for a
   * non-<em>Yom Tov</em> day, even if it is <em>Shabbos</em>.
   *
   * @return if the <em>Yom Tov</em> day has a <em>melacha</em> (work) prohibition.
   */
  public isYomTovAssurBemelacha(): boolean {
    const yamimTovimAssurBemelacha = [
      JewishCalendar.PESACH,
      JewishCalendar.SHAVUOS,
      JewishCalendar.SUCCOS,
      JewishCalendar.SHEMINI_ATZERES,
      JewishCalendar.SIMCHAS_TORAH,
      JewishCalendar.ROSH_HASHANA,
      JewishCalendar.YOM_KIPPUR,
    ];
    const holidayIndex: number = this.getYomTovIndex();
    return yamimTovimAssurBemelacha.includes(holidayIndex);
  }

  /**
   * Returns true if it is <em>Shabbos</em> or if it is a <em>Yom Tov</em> day that has a <em>melacha</em> (work)  prohibition.
   *
   * @return if the day is a <em>Yom Tov</em> that is <em>assur bemlacha</em> or <em>Shabbos</em>
   */
  public isAssurBemelacha(): boolean {
    return this.getDayOfWeek() === SATURDAY || this.isYomTovAssurBemelacha();
  }

  /**
   * Returns if <em>melacha</em> is permissible at night at the end of a day that was {@link #isAssurBemelacha()} (i.e. that the
   * following day is not <em>assur bemelacha</em>). If it is a case of a <em>Yom Tov</em> night that falls on a <em>motzai
   * Shabbos</em> that has <em>havdalah</em> in <em>kiddush</em>, false will be returned. Don't rely on this to determine if
   * <em>havdalah</em> should be recited.
   *
   * @return {@code true} if <em>melacha</em> is permissible at night at the end of a day that was {@link #isAssurBemelacha()}.
   * @see #isAssurBemelacha()
   */
  public isTonightMutarBemelacha(): boolean {
    if (!this.isAssurBemelacha()) {
      return false;
    }
    const tomorrow: JewishCalendar = this.clone() as JewishCalendar;
    tomorrow.plusDays(1);
    return !tomorrow.isAssurBemelacha();
  }

  /**
   * Returns true if the day has candle lighting. This will return true on <em>Erev Shabbos</em>, <em>Erev Yom Tov</em>, the
   * first day of <em>Rosh Hashana</em> and the first days of <em>Yom Tov</em> out of Israel. It is identical
   * to calling {@link #isTomorrowShabbosOrYomTov()}.
   *
   * @return if the day has candle lighting.
   *
   * @see #isTomorrowShabbosOrYomTov()
   */
  public hasCandleLighting(): boolean {
    return this.isTomorrowShabbosOrYomTov();
  }

  /**
   * Returns true if tomorrow is <em>Shabbos</em> or <em>Yom Tov</em>. This will return true on <em>Erev Shabbos</em>,
   * <em>Erev Yom Tov</em>, the first day of <em>Rosh Hashana</em> and <em>erev</em> the first days of <em>Yom Tov</em>
   * out of Israel. It is identical to calling {@link #hasCandleLighting()}.
   *
   * @return will return if the next day is <em>Shabbos</em> or <em>Yom Tov</em>.
   *
   * @see #hasCandleLighting()
   */
  public isTomorrowShabbosOrYomTov(): boolean {
    return this.getDayOfWeek() === FRIDAY || this.isErevYomTov() || this.isErevYomTovSheni();
  }

  /**
   * Returns true if the day is the second day of <em>Yom Tov</em>. This impacts the second day of <em>Rosh Hashana</em> everywhere and
   * the second days of Yom Tov in <em>chutz laaretz</em> (out of Israel).
   *
   * @return  if the day is the second day of <em>Yom Tov</em>.
   */
  public isErevYomTovSheni(): boolean {
    return (this.getJewishMonth() === JewishCalendar.TISHREI && (this.getJewishDayOfMonth() === 1))
        || (!this.getInIsrael()
            && ((this.getJewishMonth() === JewishCalendar.NISSAN && [15, 21].includes(this.getJewishDayOfMonth()))
                || (this.getJewishMonth() === JewishCalendar.TISHREI && [15, 22].includes(this.getJewishDayOfMonth()))
                || (this.getJewishMonth() === JewishCalendar.SIVAN && this.getJewishDayOfMonth() === 6)));
  }

  /**
   * Returns true if the current day is <em>Aseres Yemei Teshuva</em>.
   *
   * @return if the current day is <em>Aseres Yemei Teshuva</em>
   */
  public isAseresYemeiTeshuva(): boolean {
    return this.getJewishMonth() === JewishCalendar.TISHREI && this.getJewishDayOfMonth() <= 10;
  }

  /**
   * Returns true if the current day is <em>Pesach</em> (either  the <em>Yom Tov</em> of <em>Pesach</em> or<em>Chol Hamoed Pesach</em>).
   *
   * @return true if the current day is <em>Pesach</em> (either  the <em>Yom Tov</em> of <em>Pesach</em> or<em>Chol Hamoed Pesach</em>).
   * @see #isYomTov()
   * @see #isCholHamoedPesach()
   * @see #PESACH
   * @see #CHOL_HAMOED_PESACH
   */
  public isPesach(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.PESACH || holidayIndex === JewishCalendar.CHOL_HAMOED_PESACH;
  }

  /**
   * Returns true if the current day is <em>Chol Hamoed</em> of <em>Pesach</em>.
   *
   * @return true if the current day is <em>Chol Hamoed</em> of <em>Pesach</em>
   * @see #isYomTov()
   * @see #isPesach()
   * @see #CHOL_HAMOED_PESACH
   */
  public isCholHamoedPesach(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.CHOL_HAMOED_PESACH;
  }

  /**
   * Returns true if the current day is <em>Shavuos</em>.
   *
   * @return true if the current day is <em>Shavuos</em>.
   * @see #isYomTov()
   * @see #SHAVUOS
   */
  public isShavuos(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.SHAVUOS;
  }

  /**
   * Returns true if the current day is <em>Rosh Hashana</em>.
   *
   * @return true if the current day is <em>Rosh Hashana</em>.
   * @see #isYomTov()
   * @see #ROSH_HASHANA
   */
  public isRoshHashana(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.ROSH_HASHANA;
  }

  /**
   * Returns true if the current day is <em>Yom Kippur</em>.
   *
   * @return true if the current day is <em>Yom Kippur</em>.
   * @see #isYomTov()
   * @see #YOM_KIPPUR
   */
  public isYomKippur(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.YOM_KIPPUR;
  }

  /**
   * Returns true if the current day is <em>Succos</em> (either  the <em>Yom Tov</em> of <em>Succos</em> or<em>Chol Hamoed Succos</em>).
   * It will return false for {@link #isShminiAtzeres() Shmini Atzeres} and {@link #isSimchasTorah() Simchas Torah}.
   *
   * @return true if the current day is <em>Succos</em> (either  the <em>Yom Tov</em> of <em>Succos</em> or<em>Chol Hamoed Succos</em>.
   * @see #isYomTov()
   * @see #isCholHamoedSuccos()
   * @see #isHoshanaRabba()
   * @see #SUCCOS
   * @see #CHOL_HAMOED_SUCCOS
   * @see #HOSHANA_RABBA
   */
  public isSuccos(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.SUCCOS || holidayIndex === JewishCalendar.CHOL_HAMOED_SUCCOS
        || holidayIndex === JewishCalendar.HOSHANA_RABBA;
  }

  /**
   * Returns true if the current day is <em>Hoshana Rabba</em>.
   *
   * @return true if the current day is <em>Hoshana Rabba</em>.
   * @see #isYomTov()
   * @see #HOSHANA_RABBA
   */
  public isHoshanaRabba(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.HOSHANA_RABBA;
  }

  /**
   * Returns true if the current day is <em>Shmini Atzeres</em>.
   *
   * @return true if the current day is <em>Shmini Atzeres</em>.
   * @see #isYomTov()
   * @see #SHEMINI_ATZERES
   */
  public isShminiAtzeres(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.SHEMINI_ATZERES;
  }

  /**
   * Returns true if the current day is <em>Simchas Torah</em>. This will always return false if {@link #getInIsrael() in Israel}
   *
   * @return true if the current day is <em>Shmini Atzeres</em>.
   * @see #isYomTov()
   * @see #SIMCHAS_TORAH
   */
  public isSimchasTorah(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    // if in Israel, Holiday index of SIMCHAS_TORAH will not be returned by getYomTovIndex()
    return holidayIndex === JewishCalendar.SIMCHAS_TORAH;
  }

  /**
   * Returns true if the current day is <em>Chol Hamoed</em> of <em>Succos</em>.
   *
   * @return true if the current day is <em>Chol Hamoed</em> of <em>Succos</em>
   * @see #isYomTov()
   * @see #CHOL_HAMOED_SUCCOS
   */
  public isCholHamoedSuccos(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.CHOL_HAMOED_SUCCOS || holidayIndex === JewishCalendar.HOSHANA_RABBA;
  }

  /**
   * Returns true if the current day is <em>Chol Hamoed</em> of <em>Pesach</em> or <em>Succos</em>.
   *
   * @return true if the current day is <em>Chol Hamoed</em> of <em>Pesach</em> or <em>Succos</em>
   * @see #isYomTov()
   * @see #CHOL_HAMOED_PESACH
   * @see #CHOL_HAMOED_SUCCOS
   */
  public isCholHamoed(): boolean {
    return this.isCholHamoedPesach() || this.isCholHamoedSuccos();
  }

  /**
   * Returns true if the current day is <em>Erev Yom Tov</em>. The method returns true for <em>Erev</em> - <em>Pesach</em>
   * (first and last days), <em>Shavuos</em>, <em>Rosh Hashana</em>, <em>Yom Kippur</em>, <em>Succos</em> and <em>Hoshana
   * Rabba</em>.
   *
   * @return true if the current day is <em>Erev</em> - <em>Pesach</em>, <em>Shavuos</em>, <em>Rosh Hashana</em>, <em>Yom
   * Kippur</em>, <em>Succos</em> and <em>Hoshana Rabba</em>.
   * @see #isYomTov()
   * @see #isErevYomTovSheni()
   */
  public isErevYomTov(): boolean {
    const erevYomTov = [
      JewishCalendar.EREV_PESACH,
      JewishCalendar.EREV_SHAVUOS,
      JewishCalendar.EREV_ROSH_HASHANA,
      JewishCalendar.EREV_YOM_KIPPUR,
      JewishCalendar.EREV_SUCCOS,
      JewishCalendar.HOSHANA_RABBA,
    ];
    const holidayIndex: number = this.getYomTovIndex();
    return erevYomTov.includes(holidayIndex)
        || (holidayIndex === JewishCalendar.CHOL_HAMOED_PESACH && this.getJewishDayOfMonth() === 20);
  }

  /**
   * Returns true if the current day is <em>Erev Rosh Chodesh</em>. Returns false for <em>Erev Rosh Hashana</em>.
   *
   * @return true if the current day is <em>Erev Rosh Chodesh</em>. Returns false for <em>Erev Rosh Hashana</em>.
   * @see #isRoshChodesh()
   */
  public isErevRoshChodesh(): boolean {
    // Erev Rosh Hashana is not Erev Rosh Chodesh.
    return (this.getJewishDayOfMonth() === 29 && this.getJewishMonth() !== JewishCalendar.ELUL);
  }

  /**
   * Returns true if the current day is <em>Yom Kippur Katan</em>. Returns false for <em>Erev Rosh Hashana</em>,
   * <em>Erev Rosh Chodesh Cheshvan</em>, <em>Teves</em> and <em>Iyyar</em>. If <em>Erev Rosh Chodesh</em> occurs
   * on a Friday or <em>Shabbos</em>, <em>Yom Kippur Katan</em> is moved back to Thursday.
   *
   * @return true if the current day is <em>Erev Rosh Chodesh</em>. Returns false for <em>Erev Rosh Hashana</em>.
   * @see #isRoshChodesh()
   */
  public isYomKippurKatan(): boolean {
    const dayOfWeek: number = this.getDayOfWeek();
    const month: number = this.getJewishMonth();
    const day: number = this.getJewishDayOfMonth();

    if (month === JewishDate.ELUL || month === JewishDate.TISHREI || month === JewishDate.KISLEV || month === JewishDate.NISSAN) {
      return false;
    }

    if (day === 29 && dayOfWeek !== Calendar.FRIDAY && dayOfWeek !== Calendar.SATURDAY) {
      return true;
    }

    return (day === 27 || day === 28) && dayOfWeek === Calendar.THURSDAY;
  }

  /**
   * The Monday, Thursday and Monday after the first <em>Shabbos</em> after {@link #isRoshChodesh() <em>Rosh Chodesh</em>}
   * {@link JewishDate#CHESHVAN <em>Cheshvan</em>} and {@link JewishDate#IYAR <em>Iyar</em>} are <a href=
   * "https://outorah.org/p/41334/"> <em>BeHaB</em></a> days. If the last Monday of Iyar's BeHaB coincides with {@link
   * #PESACH_SHENI <em>Pesach Sheni</em>}, the method currently considers it both <em>Pesach Sheni</em> and <em>BeHaB</em>.
   * As seen in an Ohr Sameach  article on the subject <a href="https://ohr.edu/this_week/insights_into_halacha/9340">The
   * unknown Days: BeHaB Vs. Pesach Sheini?</a> there are some customs that delay the day to various points in the future.
   * @return true if the day is <em>BeHaB</em>.
   */
  public isBeHaB(): boolean {
    const dayOfWeek: number = this.getDayOfWeek();
    const month: number = this.getJewishMonth();
    const day: number = this.getJewishDayOfMonth();

    if (month === JewishDate.CHESHVAN || month === JewishDate.IYAR) {
      if ((dayOfWeek === Calendar.MONDAY && day > 4 && day < 18)
          || (dayOfWeek === Calendar.THURSDAY && day > 7 && day < 14)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Return true if the day is a Taanis (fast day). Return true for <em>17 of Tammuz</em>, <em>Tisha B'Av</em>,
   * <em>Yom Kippur</em>, <em>Fast of Gedalyah</em>, <em>10 of Teves</em> and the <em>Fast of Esther</em>.
   *
   * @return true if today is a fast day
   */
  public isTaanis(): boolean {
    const taaniyos = [
      JewishCalendar.SEVENTEEN_OF_TAMMUZ,
      JewishCalendar.TISHA_BEAV,
      JewishCalendar.YOM_KIPPUR,
      JewishCalendar.FAST_OF_GEDALYAH,
      JewishCalendar.TENTH_OF_TEVES,
      JewishCalendar.FAST_OF_ESTHER,
    ];
    const holidayIndex: number = this.getYomTovIndex();
    return taaniyos.includes(holidayIndex);
  }

  /**
   * Return true if the day is <em>Taanis Bechoros</em> (on <em>Erev Pesach</em>). It will return true for the 14th
   * of <em>Nissan</em> if it is not on <em>Shabbos</em>, or if the 12th of <em>Nissan</em> occurs on a Thursday.
   *
   * @return true if today is <em>Taanis Bechoros</em>.
   */
  public isTaanisBechoros(): boolean {
    const day: number = this.getJewishDayOfMonth();
    const dayOfWeek: number = this.getDayOfWeek();
    // on 14 Nissan unless that is Shabbos where the fast is moved back to Thursday
    return this.getJewishMonth() === JewishCalendar.NISSAN && ((day === 14 && dayOfWeek !== Calendar.SATURDAY)
        || (day === 12 && dayOfWeek === Calendar.THURSDAY));
  }

  /**
   * Returns the day of <em>Chanukah</em> or -1 if it is not <em>Chanukah</em>.
   *
   * @return the day of <em>Chanukah</em> or -1 if it is not <em>Chanukah</em>.
   * @see #isChanukah()
   */
  public getDayOfChanukah(): number {
    const day: number = this.getJewishDayOfMonth();

    if (this.isChanukah()) {
      if (this.getJewishMonth() === JewishCalendar.KISLEV) {
        return day - 24;
      }
      // teves
      return this.isKislevShort() ? day + 5 : day + 6;
    }
    return -1;
  }

  /**
   * Returns true if the current day is one of the 8 days of <em>Chanukah</em>.
   *
   * @return if the current day is one of the 8 days of <em>Chanukah</em>.
   *
   * @see #getDayOfChanukah()
   */
  public isChanukah(): boolean {
    return this.getYomTovIndex() === JewishCalendar.CHANUKAH;
  }

  /**
   * Returns if the day is Purim (<a href="https://en.wikipedia.org/wiki/Purim#Shushan_Purim">Shushan Purim</a>
   * in a mukaf choma and regular Purim in a non-mukaf choma).
   * @return if the day is Purim (Shushan Purim in a mukaf choma and regular Purim in a non-mukaf choma)
   *
   * @see #getIsMukafChoma()
   * @see #setIsMukafChoma(boolean)
   */
  public isPurim(): boolean {
    return this.isMukafChoma
        ? this.getYomTovIndex() === JewishCalendar.SHUSHAN_PURIM
        : this.getYomTovIndex() === JewishCalendar.PURIM;
  }

  /**
   * Returns if the day is Rosh Chodesh. Rosh Hashana will return false
   *
   * @return true if it is Rosh Chodesh. Rosh Hashana will return false
   */
  public isRoshChodesh(): boolean {
    // Rosh Hashana is not rosh chodesh. Elul never has 30 days
    return (this.getJewishDayOfMonth() === 1 && this.getJewishMonth() !== JewishCalendar.TISHREI) || this.getJewishDayOfMonth() === 30;
  }

  /**
   * Returns if the day is <em>Shabbos</em> and Sunday is <em>Rosh Chodesh</em>.
   *
   * @return true if it is <em>Shabbos</em> and Sunday is <em>Rosh Chodesh</em>.
   * @todo There is more to tweak in this method (it does not cover all cases and opinions), and it may be removed.
   */
  public isMacharChodesh(): boolean {
    return (this.getDayOfWeek() === SATURDAY && (this.getJewishDayOfMonth() === 30 || this.getJewishDayOfMonth() === 29));
  }

  /**
   * Returns if the day is <em>Shabbos Mevorchim</em>.
   *
   * @return true if it is <em>Shabbos Mevorchim</em>.
   */
  public isShabbosMevorchim(): boolean {
    return this.getDayOfWeek() === SATURDAY
        && this.getJewishDayOfMonth() >= 23
        && this.getJewishDayOfMonth() <= 29
        && this.getJewishMonth() !== JewishCalendar.ELUL;
  }

  /**
   * Returns the int value of the <em>Omer</em> day or -1 if the day is not in the <em>Omer</em>.
   *
   * @return The <em>Omer</em> count as an int or -1 if it is not a day of the <em>Omer</em>.
   */
  public getDayOfOmer(): number {
    let omer: number = -1; // not a day of the Omer
    const month: number = this.getJewishMonth();
    const day: number = this.getJewishDayOfMonth();

    // if Nissan and second day of Pesach and on
    if (month === JewishCalendar.NISSAN && day >= 16) {
      omer = day - 15;
      // if Iyar
    } else if (month === JewishCalendar.IYAR) {
      omer = day + 15;
      // if Sivan and before Shavuos
    } else if (month === JewishCalendar.SIVAN && day < 6) {
      omer = day + 44;
    }
    return omer;
  }

  /**
   * Returns if the day is Tisha Be'Av (the 9th of Av).
   * @return if the day is Tisha Be'Av (the 9th of Av).
   */
  public isTishaBav(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.TISHA_BEAV;
  }

  /**
   * Returns the <em>molad</em> in Standard Time in Yerushalayim as a Date. The traditional calculation uses local time.
   * This method subtracts 20.94 minutes (20 minutes and 56.496 seconds) from the local time (of <em>Har Habayis</em>
   * with a longitude of 35.2354&deg; is 5.2354&deg; away from the %15 timezone longitude) to get to standard time. This
   * method intentionally uses standard time and not daylight savings time. Java will implicitly format the time to the
   * default (or set) Timezone.
   *
   * @return the Date representing the moment of the <em>molad</em> in Yerushalayim standard time (GMT + 2)
   */
  public getMoladAsInstant(): DateTime {
    const molad: JewishDate = this.getMolad();

    // Standard time offset for Jerusalem: GMT+2
    // The raw point in time must be generated using standard time. Using "Asia/Jerusalem" timezone will result in the time
    // being incorrectly off by an hour in the summer due to DST. Proper adjustment for the actual time in DST will be done
    // by the formatter class used to display the Instant.
    const jerusalemStandardOffset = FixedOffsetZone.instance(2 * 60);

    // Compute molad seconds from chalakim
    const moladSeconds: number = molad.getMoladChalakim() * 10 / 3; // Compute molad seconds from chalakim
    const seconds: number = Math.trunc(moladSeconds);
    const millis: number = Math.trunc((moladSeconds - seconds) * 1000); // convert remainder to millis

    // Construct ZonedDateTime in standard time (GMT+2) from the molad's date and time
    const moladLocalDate: DateTime = molad.getLocalDate();
    const moladZdt: DateTime = DateTime.fromObject({
      year: moladLocalDate.year,
      month: moladLocalDate.month,
      day: moladLocalDate.day,
      hour: molad.getMoladHours(),
      minute: molad.getMoladMinutes(),
      second: seconds,
      millisecond: millis,
      zone: jerusalemStandardOffset,
    });

    // Har Habayis at a longitude of 35.2354 offset vs longitude 35 in standard time, so we subtract the time difference
    // of 20.94 minutes (20 minutes and 56 seconds and 496 millis) to get to Standard time from local mean time
    const jerusalemStandardTimeOffset = Duration.fromObject({
      minutes: 20,
      seconds: 56,
      milliseconds: 496,
    });

    // Apply offset and return precise instant
    return moladZdt.minus(jerusalemStandardTimeOffset);
  }

  /**
   * Returns the earliest time of <em>Kiddush Levana</em> calculated as 3 days after the molad. This method returns the time
   * even if it is during the day when <em>Kiddush Levana</em> can't be said. Callers of this method should consider
   * displaying the next <em>tzais</em> if the <em>zman</em> is between <em>alos</em> and <em>tzais</em>.
   *
   * @return the Date representing the moment 3 days after the molad.
   *
   * @see com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getTchilasZmanKidushLevana3Days()
   * @see com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getTchilasZmanKidushLevana3Days(Instant, Instant)
   */
  public getTchilasZmanKidushLevana3Days(): DateTime {
    return this.getMoladAsInstant().plus({ hours: 72 }); // 3 days after the molad
  }

  /**
   * Returns the earliest time of <em>Kiddush Levana</em> calculated as 7 days after the <em>molad</em> as mentioned
   * by the <a href="https://en.wikipedia.org/wiki/Yosef_Karo">Mechaber</a>. See the <a
   * href="https://en.wikipedia.org/wiki/Yoel_Sirkis">Bach's</a> opinion on this time. This method returns the time
   * even if it is during the day when <em>Kiddush Levana</em> can't be said. Callers of this method should consider
   * displaying the next <em>tzais</em> if the <em>zman</em> is between <em>alos</em> and <em>tzais</em>.
   *
   * @return the Date representing the moment 7 days after the molad.
   *
   * @see com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getTchilasZmanKidushLevana7Days()
   * @see com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getTchilasZmanKidushLevana7Days(Instant, Instant)
   */
  public getTchilasZmanKidushLevana7Days(): DateTime {
    return this.getMoladAsInstant().plus({ hours: 168 }); // 7 days after the molad
  }

  /**
   * Returns the latest time of Kiddush Levana according to the <a
   * href="https://en.wikipedia.org/wiki/Yaakov_ben_Moshe_Levi_Moelin">Maharil's</a> opinion that it is calculated as
   * halfway between <em>molad</em> and <em>molad</em>. This adds half the 29 days, 12 hours and 793 <em>chalakim</em>
   * time between <em>molad</em> and <em>molad</em> (14 days, 18 hours, 22 minutes and 666 milliseconds) to the month's
   * <em>molad</em>. This method returns the time even if it is during the day when <em>Kiddush Levana</em> can't be
   * recited. Callers of this method should consider displaying <em>alos</em> before this time if the <em>zman</em> is
   * between <em>alos</em> and <em>tzais</em>.
   *
   * @return the Date representing the moment halfway between <em>molad</em> and <em>molad</em>.
   *
   * @see #getSofZmanKidushLevana15Days()
   * @see com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getSofZmanKidushLevanaBetweenMoldos()
   * @see com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getSofZmanKidushLevanaBetweenMoldos(Instant, Instant)
   */
  public getSofZmanKidushLevanaBetweenMoldos(): DateTime {
    const molad: DateTime = this.getMoladAsInstant();

    // Duration for half of the lunar month:
    // 14 days, 18 hours, 22 minutes, 1 second, 666 milliseconds
    const halfLunarMonth: Duration = Duration.fromObject({
      days: 14,
      hours: 18,
      minutes: 22,
      seconds: 1,
      milliseconds: 666,
    });

    return molad.plus(halfLunarMonth);
  }

  /**
   * Returns the latest time of <em>Kiddush Levana</em> calculated as 15 days after the <em>molad.</em> This is the
   * opinion brought down in the Shulchan Aruch (Orach Chaim 426). It should be noted that some opinions hold that
   * the <a href="https://en.wikipedia.org/wiki/Moses_Isserles">Rema</a> who brings down the <a
   * href="https://en.wikipedia.org/wiki/Yaakov_ben_Moshe_Levi_Moelin">Maharil's</a> opinion of calculating it as
   * {@link #getSofZmanKidushLevanaBetweenMoldos() half way between <em>molad</em> and <em>molad</em>} is of the
   * opinion of the Mechaber as well. Also see the Aruch Hashulchan. For additional details on the subject, See Rabbi
   * Dovid Heber's very detailed writeup in Siman Daled (chapter 4) of <a
   * href="https://www.worldcat.org/oclc/461326125">Shaarei Zmanim</a>. This method returns the time even if it is during
   * the day when <em>Kiddush Levana</em> can't be said. Callers of this method should consider displaying <em>alos</em>
   * before this time if the <em>zman</em> is between <em>alos</em> and <em>tzais</em>.
   *
   * @return the Date representing the moment 15 days after the <em>molad</em>.
   * @see #getSofZmanKidushLevanaBetweenMoldos()
   * @see com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getSofZmanKidushLevana15Days()
   * @see com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getSofZmanKidushLevana15Days(Instant, Instant)
   */
  public getSofZmanKidushLevana15Days(): DateTime {
    return this.getMoladAsInstant().plus({ hours: 24 * 15 });
  }

  /**
   * Returns the <em>Daf Yomi (Bavli)</em> for the date that the calendar is set to. See the
   * {@link HebrewDateFormatter#formatDafYomiBavli(Daf)} for the ability to format the <em>daf</em> in
   * Hebrew or transliterated <em>masechta</em> names.
   *
   * @deprecated This depends on a circular dependency. Use <pre>YomiCalculator.getDafYomiBavli(jewishCalendar)</pre> instead.
   * @return the daf as a {@link Daf}
   */
  // eslint-disable-next-line class-methods-use-this
  public getDafYomiBavli(): Daf {
    // return YomiCalculator.getDafYomiBavli(this);
    throw new UnsupportedError('This method is not supported, due to a circular dependency. Use `YomiCalculator.getDafYomiBavli(jewishCalendar)` instead');
  }

  /**
   * Returns the <em>Daf Yomi (Yerushalmi)</em> for the date that the calendar is set to. See the
   * {@link HebrewDateFormatter#formatDafYomiYerushalmi(Daf)} for the ability to format the <em>daf</em>
   * in Hebrew or transliterated <em>masechta</em> names.
   *
   * @deprecated This depends on a circular dependency. Use <pre>YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar)</pre> instead.
   * @return the daf as a {@link Daf}
   */
  // eslint-disable-next-line class-methods-use-this
  public getDafYomiYerushalmi(): Daf {
    // return YerushalmiYomiCalculator.getDafYomiYerushalmi(this);
    throw new UnsupportedError('This method is not supported, due to a circular dependency. Use `YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar)` instead');
  }

  /**
   * Returns the elapsed days since <em>Tekufas Tishrei</em>. This uses <em>Tekufas Shmuel</em> (identical to the <a href=
   * "https://en.wikipedia.org/wiki/Julian_year_(astronomy)">Julian Year</a> with a solar year length of 365.25 days).
   * The notation used below is D = days, H = hours and C = chalakim. <em><a href="https://en.wikipedia.org/wiki/Molad"
   * >Molad</a> BaHaRad</em> was 2D,5H,204C or 5H,204C from the start of <em>Rosh Hashana</em> year 1. For <em>molad
   * Nissan</em> add 177D, 4H and 438C (6 * 29D, 12H and 793C), or 177D,9H,642C after <em>Rosh Hashana</em> year 1.
   * <em>Tekufas Nissan</em> was 7D, 9H and 642C before <em>molad Nissan</em> according to the Rambam, or 170D, 0H and
   * 0C after <em>Rosh Hashana</em> year 1. <em>Tekufas Tishrei</em> was 182D and 3H (365.25 / 2) before <em>tekufas
   * Nissan</em>, or 12D and 15H before <em>Rosh Hashana</em> of year 1. Outside of Israel we start reciting <em>Tal
   * Umatar</em> in <em>Birkas Hashanim</em> from 60 days after <em>tekufas Tishrei</em>. The 60 days include the day of
   * the <em>tekufah</em> and the day we start reciting <em>Tal Umatar</em>. 60 days from the tekufah == 47D and 9H
   * from <em>Rosh Hashana</em> year 1.
   *
   * @return the number of elapsed days since <em>tekufas Tishrei</em>.
   *
   * @see com.kosherjava.zmanim.hebrewcalendar.TefilaRules#isVeseinTalUmatarStartDate(JewishCalendar)
   * @see com.kosherjava.zmanim.hebrewcalendar.TefilaRules#isVeseinTalUmatarStartingTonight(JewishCalendar)
   * @see com.kosherjava.zmanim.hebrewcalendar.TefilaRules#isYaalehVeyavoRecited(JewishCalendar)
   * @see #getTekufa()
   * @see #getTekufaAsInstant(boolean)
   */
  public getTekufasTishreiElapsedDays(): number {
    // Days since Rosh Hashana year 1. Add 1/2 day as the first tekufas tishrei was 9 hours into the day. This allows all
    // 4 years of the secular leap year cycle to share 47 days. Truncate 47D and 9H to 47D for simplicity.
    const days: number = JewishCalendar.getJewishCalendarElapsedDays(this.getJewishYear())
        + (this.getDaysSinceStartOfJewishYear() - 1) + 0.5;
    // days of completed solar years
    const solar: number = (this.getJewishYear() - 1) * 365.25;
    return Math.floor(days - solar);
  }

  /**
   * Calculates the hours for when the <a href="https://en.wikipedia.org/wiki/Tekufah"><em>Tekufa</em></a> (season) changes.
   * There are 4 <em>tekufos</em> a year: Nissan/Spring, Tammuz/Summer, Tishri/Fall, and Teves/Winter. This calculation is
   * according to <a href="https://en.wikipedia.org/wiki/Samuel_of_Nehardea">Shmuel</a> in <a href=
   * "https://hebrewbooks.org/shas.aspx?mesechta=3&daf=56">Eruvin 56a</a>, which is a more rounded up version of <a href=
   * "https://en.wikipedia.org/wiki/Adda_bar_Ahavah">Rav Adda's</a> calculation. This calculation follows the Levush in the end of Siman 428,
   * who writes that the hours to calculate the tekufa are based on regular clock hours and not proportional hours, and that the time
   * for the tekufa are based on 6 hours after the previous day's Midday. The <a href=
   * "https://en.wikipedia.org/wiki/Moses_Isserles">Rama</a> writes in <a href=
   * "https://hebrewbooks.org/pdfpager.aspx?req=67715&st=&pgnum=218">Yoreh De'ah 116:5</a> that one should not drink water during
   * the <em>tekufa</em> change. <a href="https://en.wikipedia.org/wiki/Ovadia_Yosef">Rabbi Ovadia Yosef</a> (Halichot Olam,
   * Chelek 7, Page 183) recommends to abstain from drinking water for a range of 1 hour (30 minutes before and after the
   * <em>tekufa</em> event).
   *
   * @return the number of hours into the Hebrew day that the <em>tekufa</em> (season) change takes place as a {code Double}, or
   *         {@code null} if the <em>tekufa</em> does not occur on current day. For example: 19.5 would mean that the
   *         <em>tekufa</em> occurs 19 hours and a half into the Hebrew date, or 13 and a half hours (-6 hours) into the Gregorian
   *         date.
   */
  private getTekufa(): number | null {
    /** the number of days Tekufas Tishrei occurs before JEWISH_EPOCH */
    const INITIAL_TEKUFA_OFFSET: number = 12.625;

    /** total days since first Tekufas Tishrei event */
    const days: number = JewishCalendar.getJewishCalendarElapsedDays(this.getJewishYear())
        + this.getDaysSinceStartOfJewishYear() + INITIAL_TEKUFA_OFFSET - 1;

    /** total days elapsed since the start of solar year */
    const solarDaysElapsed: number = days % 365.25;
    /** the number of days that have passed since a tekufa event */
    const tekufaDaysElapsed: number = solarDaysElapsed % 91.3125;
    if (tekufaDaysElapsed > 0 && tekufaDaysElapsed <= 1) { // if the tekufa happens in the upcoming 24 hours
      // rationalize the tekufa event to number of hours since start of jewish day
      return ((1 - tekufaDaysElapsed) * 24) % 24;
    }
    return null;
  }

  /**
   * Returns an {@code Instant} if the current day has a <a href="https://en.wikipedia.org/wiki/Tekufah"><em>Tekufa</em></a>
   * (season) change. The {@code Instant} will contain the time that the <em>tekufa</em> (season) is arriving. If this method is
   * called on a day without a <em>tekufa</em> change, it will return a {@code null}. The default implementation of this method
   * will return the <em>tekufa</em> change according to the calculations of the <a href="https://zmanim.online/">Luach Itim
   * Lebinah</a> following <a href="https://en.wikipedia.org/wiki/Yechiel_Michel_Tucazinsky">Rabbi Yechiel Michel Tucazinsky</a>.
   * However, there is also the opinion of <a href=
   * "https://he.wikipedia.org/wiki/%D7%99%D7%95%D7%A0%D7%94_%D7%9E%D7%A8%D7%A6%D7%91%D7%9A">Rabbi Yonah Merzbach</a>, who
   * calculates the <em>tekufa</em> based on Local Mean Time (LMT) in Israel which causes a ~21-minute difference. It should be
   * noted that this method only covers two opinions of how to calculate the tekufa (based on 6 hours after Midday of the day
   * before the tekufa). The <a href="https://en.wikipedia.org/wiki/Asher_ben_Jehiel">Rosh</a> (Tosafos HaRosh <a href=
   * "https://www.sefaria.org/Tosafot_HaRosh_on_Berakhot.3b.6?lang=he">Berachos 3b</a>) is of the opinion that the calculation
   * starts at sunset and to use proportional hours. While the <a href="https://en.wikipedia.org/wiki/Simeon_ben_Zemah_Duran"
   * >Tashbetz</a> (Shut Tashbetz <a href="https://hebrewbooks.org/pdfpager.aspx?req=1381&st=&pgnum=91">Chelek 1, Siman 109</a>)
   * is also of the opinion that the calculation starts at sunset, however, his opinion is to use regular hours.
   * @param useLocalMeanTime if true, removes ~21 minutes from the time of the <em>tekufa</em> calculated by Rabbi Yechiel Michel
   *         Tucazinsky, and will follow the opinion of Rabbi Yonah Merzbach.
   * @return an Instant with the time that the <em>tekufa</em> (season) changes or a {@code null} on a day with no <em>tekufa</em>
   *         change.
   * @see #getTekufa()
   */
  public getTekufaAsInstant(useLocalMeanTime: boolean): DateTime | null {
    let hours: number | null = this.getTekufa();
    if (hours === null) return null;

    // The tekufa Date must be generated using standard time. Using "Asia/Jerusalem" timezone will result in the time being
    // incorrectly off by an hour in the summer due to DST. Proper adjustment for the actual time in DST will be done by the
    // formatter class used to display the Instant.
    const yerushalayimStandardTZ: FixedOffsetZone = FixedOffsetZone.instance(2 * 60); // GMT+2

    hours -= 6; // minus 6 hours because the hebrew date starts at sunset which is at 6PM

    let tekufaDate: DateTime = this.getLocalDate();
    if (hours < 0) {
      hours += 24;
      tekufaDate = tekufaDate.minus({ days: 1 });
    }

    const minutes: number = Math.trunc((hours - Math.trunc(hours)) * 60);

    const tekufaDateTime: DateTime = DateTime.fromObject({
      year: tekufaDate.year,
      month: tekufaDate.month,
      day: tekufaDate.day,
      hour: Math.trunc(hours),
      minute: minutes,
      zone: yerushalayimStandardTZ,
    });

    // Har Habayis at a longitude of 35.2354 offset vs longitude 35 in standard time, so we subtract the time difference
    // of 20.94 minutes (20 minutes and 56 seconds and 496 millis) to get to Standard time from local mean time
    if (useLocalMeanTime) {
      const jerusalemStandardTimeOffset: Duration = Duration.fromObject({
        minutes: 20,
        seconds: 56,
        milliseconds: 496,
      });
      return tekufaDateTime.minus(jerusalemStandardTimeOffset).toUTC();
    }
    return tekufaDateTime.toUTC();
  }

  /**
   * Returns true if the current day is <em>Isru Chag</em>. The method returns true for the day following <em>Pesach</em>
   * <em>Shavuos</em> and <em>Succos</em>. It utilizes {@see #getInIsrael()} to return the proper date.
   *
   * @return true if the current day is <em>Isru Chag</em>. The method returns true for the day following <em>Pesach</em>
   * <em>Shavuos</em> and <em>Succos</em>. It utilizes {@see #getInIsrael()} to return the proper date.
   */
  public isIsruChag(): boolean {
    const holidayIndex: number = this.getYomTovIndex();
    return holidayIndex === JewishCalendar.ISRU_CHAG;
  }

  /**
   * Indicates whether some other object is "equal to" this one.
   * @see Object#equals(Object)
   */
  public override equals(object: object): boolean {
    if (this === object as JewishCalendar) return true;
    if (object == null || this.constructor !== object.constructor) return false;

    const jewishCalendar: JewishCalendar = object as JewishCalendar;
    return this.getAbsDate() === jewishCalendar.getAbsDate() && this.getInIsrael() === jewishCalendar.getInIsrael();
  }
}
