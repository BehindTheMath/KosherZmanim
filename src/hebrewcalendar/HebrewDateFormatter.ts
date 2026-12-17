import type { DateTimeFormatOptions } from 'luxon';

import { Daf } from './Daf.ts';
import { JewishDate } from './JewishDate.ts';
import { JewishCalendar, Parshah } from './JewishCalendar.ts';
import { IllegalArgumentException } from '../polyfills/errors.ts';

/**
 * The HebrewDateFormatter class formats a {@link JewishDate}. The class formats Jewish dates, numbers, <em>Daf Yomi</em>
 * (<em>Bavli</em> and <em>Yerushalmi</em>), the <em>Omer</em>, <em>Parshas Hashavua</em> (including the special <em>parshiyos</em>
 * of <em>Shekalim</em>, <em>Zachor</em>, <em>Parah</em> and <em>Hachodesh</em>), <em>Yomim Tovim</em> in Hebrew or Latin chars, and
 * has various settings. Sample full date output includes (using various options):
 * <ul>
 * <li>21 Shevat, 5729</li>
 * <li>כא שבט תשכט</li>
 * <li>כ״א שבט ה׳תשכ״ט</li>
 * <li>כ״א שבט תש״פ or כ״א שבט תש״ף</li>
 * <li>כ׳ שבט ו׳ אלפים</li>
 * </ul>
 *
 * @see JewishDate
 * @see JewishCalendar
 * @author &copy; Eliyahu Hershfeld 2011 - 2026
 */
export class HebrewDateFormatter {
  /**
   * See {@link #isHebrewFormat()} and {@link #setHebrewFormat(boolean)}.
   */
  private hebrewFormat: boolean = false;

  /**
   * See {@link #isUseLongHebrewYears()} and {@link #setUseLongHebrewYears(boolean)}.
   */
  private useLonghebrewYears: boolean = false;

  /**
   * See {@link #isUseGershGershayim()} and {@link #setUseGershGershayim(boolean)}.
   */

  private useGershGershayim: boolean = true;
  /**
   * See {@link #isLongWeekFormat()} and {@link #setLongWeekFormat(boolean)}.
   */

  private longWeekFormat: boolean = true;
  /**
   * See {@link #isUseFinalFormLetters()} and {@link #setUseFinalFormLetters(boolean)}.
   */

  private useFinalFormLetters: boolean = false;

  /**
   * The internal DateFormat. See {@link #isLongWeekFormat()} and {@link #setLongWeekFormat(boolean)}.
   */
  private weekFormat: DateTimeFormatOptions | null = { weekday: 'long' };

  /**
   * List of transliterated parshiyos using the default <em>Ashkenazi</em> pronunciation. For information on the format, see
   * {@link #getTransliteratedParshiyosList()}.
   *
   * @see #getTransliteratedParshiyosList()
   * @see #setTransliteratedParshiyosList(EnumMap)
   * @see #HebrewDateFormatter() where the map is initially set.
   */
  private transliteratedParshahMap: Record<Parshah, string> = {
    [Parshah.NONE]: '',
    [Parshah.BERESHIS]: 'Bereshis',
    [Parshah.NOACH]: 'Noach',
    [Parshah.LECH_LECHA]: 'Lech Lecha',
    [Parshah.VAYERA]: 'Vayera',
    [Parshah.CHAYEI_SARA]: 'Chayei Sara',
    [Parshah.TOLDOS]: 'Toldos',
    [Parshah.VAYETZEI]: 'Vayetzei',
    [Parshah.VAYISHLACH]: 'Vayishlach',
    [Parshah.VAYESHEV]: 'Vayeshev',
    [Parshah.MIKETZ]: 'Miketz',
    [Parshah.VAYIGASH]: 'Vayigash',
    [Parshah.VAYECHI]: 'Vayechi',
    [Parshah.SHEMOS]: 'Shemos',
    [Parshah.VAERA]: 'Vaera',
    [Parshah.BO]: 'Bo',
    [Parshah.BESHALACH]: 'Beshalach',
    [Parshah.YISRO]: 'Yisro',
    [Parshah.MISHPATIM]: 'Mishpatim',
    [Parshah.TERUMAH]: 'Terumah',
    [Parshah.TETZAVEH]: 'Tetzaveh',
    [Parshah.KI_SISA]: 'Ki Sisa',
    [Parshah.VAYAKHEL]: 'Vayakhel',
    [Parshah.PEKUDEI]: 'Pekudei',
    [Parshah.VAYIKRA]: 'Vayikra',
    [Parshah.TZAV]: 'Tzav',
    [Parshah.SHMINI]: 'Shmini',
    [Parshah.TAZRIA]: 'Tazria',
    [Parshah.METZORA]: 'Metzora',
    [Parshah.ACHREI_MOS]: 'Achrei Mos',
    [Parshah.KEDOSHIM]: 'Kedoshim',
    [Parshah.EMOR]: 'Emor',
    [Parshah.BEHAR]: 'Behar',
    [Parshah.BECHUKOSAI]: 'Bechukosai',
    [Parshah.BAMIDBAR]: 'Bamidbar',
    [Parshah.NASSO]: 'Nasso',
    [Parshah.BEHAALOSCHA]: 'Beha\'aloscha',
    [Parshah.SHLACH]: 'Sh\'lach',
    [Parshah.KORACH]: 'Korach',
    [Parshah.CHUKAS]: 'Chukas',
    [Parshah.BALAK]: 'Balak',
    [Parshah.PINCHAS]: 'Pinchas',
    [Parshah.MATOS]: 'Matos',
    [Parshah.MASEI]: 'Masei',
    [Parshah.DEVARIM]: 'Devarim',
    [Parshah.VAESCHANAN]: 'Vaeschanan',
    [Parshah.EIKEV]: 'Eikev',
    [Parshah.REEH]: 'Re\'eh',
    [Parshah.SHOFTIM]: 'Shoftim',
    [Parshah.KI_SEITZEI]: 'Ki Seitzei',
    [Parshah.KI_SAVO]: 'Ki Savo',
    [Parshah.NITZAVIM]: 'Nitzavim',
    [Parshah.VAYEILECH]: 'Vayeilech',
    [Parshah.HAAZINU]: 'Ha\'Azinu',
    [Parshah.VZOS_HABERACHA]: 'Vezos Habracha',
    [Parshah.VAYAKHEL_PEKUDEI]: 'Vayakhel Pekudei',
    [Parshah.TAZRIA_METZORA]: 'Tazria Metzora',
    [Parshah.ACHREI_MOS_KEDOSHIM]: 'Achrei Mos Kedoshim',
    [Parshah.BEHAR_BECHUKOSAI]: 'Behar Bechukosai',
    [Parshah.CHUKAS_BALAK]: 'Chukas Balak',
    [Parshah.MATOS_MASEI]: 'Matos Masei',
    [Parshah.NITZAVIM_VAYEILECH]: 'Nitzavim Vayeilech',
    [Parshah.SHKALIM]: 'Shekalim',
    [Parshah.ZACHOR]: 'Zachor',
    [Parshah.PARA]: 'Parah',
    [Parshah.HACHODESH]: 'Hachodesh',
    [Parshah.SHUVA]: 'Shuva',
    [Parshah.SHIRA]: 'Shira',
    [Parshah.HAGADOL]: 'Hagadol',
    [Parshah.CHAZON]: 'Chazon',
    [Parshah.NACHAMU]: 'Nachamu',
  };

  /**
   * An {@link EnumMap} of Hebrew <em>parshiyos</em>. The list includes double and special <em>parshiyos</em> and contains<br>
   * <code>&rlm;בראשית, נח, לך לך,וירא, חיי שרה,תולדות, ויצא, וישלח,וישב, מקץ, ויגש, ויחי,שמות, וארא, בא, בשלח,יתרו, משפטים, תרומה,תצוה, כי תשא, ויקהל,פקודי,
   * ויקרא, צו,שמיני, תזריע, מצרע,אחרי מות, קדושים,אמור, בהר, בחקתי,במדבר, נשא, בהעלתך,שלח לך, קרח, חוקת, בלק,פינחס, מטות, מסעי,דברים, ואתחנן, עקב,ראה, שופטים, כי תצא,כי
   * תבוא, נצבים, וילך,האזינו, וזאת הברכה,ויקהל פקודי, תזריעמצרע, אחרי מותקדושים, בהר בחקתי,חוקת בלק, מטות מסעי,נצבים וילך,
   * שקלים,זכור, פרה, החדש,שובה,שירה,הגדול,חזון,נחמו</code>
   */
  private readonly hebrewParshahMap: Record<Parshah, string> = {
    [Parshah.NONE]: '',
    [Parshah.BERESHIS]: 'בראשית',
    [Parshah.NOACH]: 'נח',
    [Parshah.LECH_LECHA]: 'לך לך',
    [Parshah.VAYERA]: 'וירא',
    [Parshah.CHAYEI_SARA]: 'חיי שרה',
    [Parshah.TOLDOS]: 'תולדות',
    [Parshah.VAYETZEI]: 'ויצא',
    [Parshah.VAYISHLACH]: 'וישלח',
    [Parshah.VAYESHEV]: 'וישב',
    [Parshah.MIKETZ]: 'מקץ',
    [Parshah.VAYIGASH]: 'ויגש',
    [Parshah.VAYECHI]: 'ויחי',
    [Parshah.SHEMOS]: 'שמות',
    [Parshah.VAERA]: 'וארא',
    [Parshah.BO]: 'בא',
    [Parshah.BESHALACH]: 'בשלח',
    [Parshah.YISRO]: 'יתרו',
    [Parshah.MISHPATIM]: 'משפטים',
    [Parshah.TERUMAH]: 'תרומה',
    [Parshah.TETZAVEH]: 'תצוה',
    [Parshah.KI_SISA]: 'כי תשא',
    [Parshah.VAYAKHEL]: 'ויקהל',
    [Parshah.PEKUDEI]: 'פקודי',
    [Parshah.VAYIKRA]: 'ויקרא',
    [Parshah.TZAV]: 'צו',
    [Parshah.SHMINI]: 'שמיני',
    [Parshah.TAZRIA]: 'תזריע',
    [Parshah.METZORA]: 'מצרע',
    [Parshah.ACHREI_MOS]: 'אחרי מות',
    [Parshah.KEDOSHIM]: 'קדושים',
    [Parshah.EMOR]: 'אמור',
    [Parshah.BEHAR]: 'בהר',
    [Parshah.BECHUKOSAI]: 'בחקתי',
    [Parshah.BAMIDBAR]: 'במדבר',
    [Parshah.NASSO]: 'נשא',
    [Parshah.BEHAALOSCHA]: 'בהעלתך',
    [Parshah.SHLACH]: 'שלח לך',
    [Parshah.KORACH]: 'קרח',
    [Parshah.CHUKAS]: 'חוקת',
    [Parshah.BALAK]: 'בלק',
    [Parshah.PINCHAS]: 'פינחס',
    [Parshah.MATOS]: 'מטות',
    [Parshah.MASEI]: 'מסעי',
    [Parshah.DEVARIM]: 'דברים',
    [Parshah.VAESCHANAN]: 'ואתחנן',
    [Parshah.EIKEV]: 'עקב',
    [Parshah.REEH]: 'ראה',
    [Parshah.SHOFTIM]: 'שופטים',
    [Parshah.KI_SEITZEI]: 'כי תצא',
    [Parshah.KI_SAVO]: 'כי תבוא',
    [Parshah.NITZAVIM]: 'נצבים',
    [Parshah.VAYEILECH]: 'וילך',
    [Parshah.HAAZINU]: 'האזינו',
    [Parshah.VZOS_HABERACHA]: 'וזאת הברכה',
    [Parshah.VAYAKHEL_PEKUDEI]: 'ויקהל פקודי',
    [Parshah.TAZRIA_METZORA]: 'תזריע מצרע',
    [Parshah.ACHREI_MOS_KEDOSHIM]: 'אחרי מות קדושים',
    [Parshah.BEHAR_BECHUKOSAI]: 'בהר בחקתי',
    [Parshah.CHUKAS_BALAK]: 'חוקת בלק',
    [Parshah.MATOS_MASEI]: 'מטות מסעי',
    [Parshah.NITZAVIM_VAYEILECH]: 'נצבים וילך',
    [Parshah.SHKALIM]: 'שקלים',
    [Parshah.ZACHOR]: 'זכור',
    [Parshah.PARA]: 'פרה',
    [Parshah.HACHODESH]: 'החדש',
    [Parshah.SHUVA]: 'שובה',
    [Parshah.SHIRA]: 'שירה',
    [Parshah.HAGADOL]: 'הגדול',
    [Parshah.CHAZON]: 'חזון',
    [Parshah.NACHAMU]: 'נחמו',
  };

  /**
   * Returns if the {@link #formatDayOfWeek(JewishDate)} will use the long format such as ראשון or short such as א when formatting
   * the day of week in {@link #isHebrewFormat() Hebrew}.
   *
   * @return the longWeekFormat
   * @see #setLongWeekFormat(boolean)
   * @see #formatDayOfWeek(JewishDate)
   */
  public isLongWeekFormat(): boolean {
    return this.longWeekFormat;
  }

  /**
   * Setting to control if the {@link #formatDayOfWeek(JewishDate)} will use the long format such as ראשון or short such as א when
   * formatting the day of week in {@link #isHebrewFormat() Hebrew}.
   *
   * @param longWeekFormat the longWeekFormat to set
   */
  public setLongWeekFormat(longWeekFormat: boolean): void {
    this.longWeekFormat = longWeekFormat;

    this.weekFormat = {
      weekday: longWeekFormat ? 'long' : 'short',
    };
  }

  /**
   * The <a href="https://en.wikipedia.org/wiki/Geresh#Punctuation_mark">gersh</a> character is the ׳ char that is similar to a
   * single quote and is used in formatting Hebrew numbers.
   */
  private static readonly GERESH: string = '׳';

  /**
   * The <a href="https://en.wikipedia.org/wiki/Gershayim#Punctuation_mark">gershyim</a> character is the ״ char that is similar
   * to a double quote and is used in formatting Hebrew numbers.
   */
  private static readonly GERSHAYIM: string = '״';

  /**
   * Transliterated month names that default to <code>["Nissan", "Iyar", "Sivan", "Tammuz", "Av", "Elul", "Tishrei", "Cheshvan",
   * "Kislev", "Teves", "Shevat", "Adar", "Adar II", "Adar I" ]</code>.
   * @see #getTransliteratedMonthList()
   * @see #setTransliteratedMonthList(String[])
   */
  private transliteratedMonths: string[] = ['Nissan', 'Iyar', 'Sivan', 'Tammuz', 'Av', 'Elul', 'Tishrei', 'Cheshvan',
    'Kislev', 'Teves', 'Shevat', 'Adar', 'Adar II', 'Adar I'];

  /**
   * The Hebrew omer prefix charachter. It defaults to ב producing בעומר, but can be set to ל to produce לעומר (or any other prefix).
   * @see #getHebrewOmerPrefix()
   * @see #setHebrewOmerPrefix(String)
   */
  private hebrewOmerPrefix: string = 'ב';

  /**
   * The default value for formatting "Shabbos" (Saturday) when transliterated.
   * @see #getTransliteratedShabbosDayOfWeek()
   * @see #setTransliteratedShabbosDayOfWeek(String)
   */
  private transliteratedShabbosDayOfWeek: string = 'Shabbos';

  /**
   * Returns the day of Shabbos transliterated into Latin chars. The default uses Ashkenazi pronunciation "Shabbos". This can be
   * overwritten using the {@link #setTransliteratedShabbosDayOfWeek(String)}. It is uesd by {@link #formatDayOfWeek(JewishDate)}.
   *
   * @return the transliteratedShabbos. The default list of months uses Ashkenazi pronunciation "Shabbos".
   * @see #setTransliteratedShabbosDayOfWeek(String)
   * @see #formatDayOfWeek(JewishDate)
   */
  public getTransliteratedShabbosDayOfWeek(): string {
    return this.transliteratedShabbosDayOfWeek;
  }

  /**
   * Setter to override the default transliterated name of "Shabbos" to alternate spelling such as "Shabbat" used by
   * the {@link #formatDayOfWeek(JewishDate)}.
   *
   * @param transliteratedShabbos the transliteratedShabbos to set
   * @see #getTransliteratedShabbosDayOfWeek()
   * @see #formatDayOfWeek(JewishDate)
   */
  public setTransliteratedShabbosDayOfWeek(transliteratedShabbos: string): void {
    this.transliteratedShabbosDayOfWeek = transliteratedShabbos;
  }

  /**
   * See {@link #getTransliteratedHolidayList()} and {@link #setTransliteratedHolidayList(String[])}.
   */
  private transliteratedHolidays: string[] = ['Erev Pesach', 'Pesach', 'Chol Hamoed Pesach', 'Pesach Sheni',
    'Erev Shavuos', 'Shavuos', 'Seventeenth of Tammuz', 'Tishah B\'Av', 'Tu B\'Av', 'Erev Rosh Hashana',
    'Rosh Hashana', 'Fast of Gedalyah', 'Erev Yom Kippur', 'Yom Kippur', 'Erev Succos', 'Succos',
    'Chol Hamoed Succos', 'Hoshana Rabbah', 'Shemini Atzeres', 'Simchas Torah', 'Erev Chanukah', 'Chanukah',
    'Tenth of Teves', 'Tu B\'Shvat', 'Fast of Esther', 'Purim', 'Shushan Purim', 'Purim Katan', 'Rosh Chodesh',
    'Yom HaShoah', 'Yom Hazikaron', 'Yom Ha\'atzmaut', 'Yom Yerushalayim', 'Lag B\'Omer', 'Shushan Purim Katan',
    'Isru Chag'];

  /**
   * Returns the array of <em>Yomim Tovim</em> (holidays) transliterated into Latin chars. This is used by the {@link
   * #formatYomTov(JewishCalendar)} when formatting the <em>Yom Tov</em> String. The default list of months usesnAshkenazi
   * pronunciation in typical American English spelling. The default list is currently
   * <code>["Erev Pesach", "Pesach", "Chol Hamoed Pesach", "Pesach Sheni", "Erev Shavuos", "Shavuos", "Seventeenth of Tammuz",
   * "Tishah B'Av", "Tu B'Av", "Erev Rosh Hashana", "Rosh Hashana", "Fast of Gedalyah", "Erev Yom Kippur", "Yom Kippur", "Erev
   * Succos", "Succos", "Chol Hamoed Succos", "Hoshana Rabbah", "Shemini Atzeres", "Simchas Torah", "Erev Chanukah", "Chanukah",
   * "Tenth of Teves", "Tu B'Shvat", "Fast of Esther", "Purim", "Shushan Purim",m"Purim Katan", "Rosh Chodesh", "Yom HaShoah",
   * "Yom Hazikaron", "Yom Ha'atzmaut", "Yom Yerushalayim", "Lag B'Omer", "Shushan Purim Katan", "Isru Chag"]</code>.
   *
   * @return the array of transliterated <em>Yomim Tovim</em> (holidays).
   * @see #setTransliteratedMonthList(String[])
   * @see #formatYomTov(JewishCalendar)
   * @see #isHebrewFormat()
   */
  public getTransliteratedHolidayList(): string[] {
    return this.transliteratedHolidays;
  }

  /**
   * Sets the array of <em>Yomim Tovim</em> (holidays) transliterated into Latin chars. This is used by the
   * {@link #formatYomTov(JewishCalendar)} when formatting the <em>Yom Tov</em> String. The list uses the following order and uses
   * the spelling as follows.
   * <code>["Erev Pesach", "Pesach", "Chol Hamoed Pesach", "Pesach Sheni", "Erev Shavuos", "Shavuos", "Seventeenth of Tammuz",
   * "Tishah B'Av", "Tu B'Av", "Erev Rosh Hashana", "Rosh Hashana", "Fast of Gedalyah", "Erev Yom Kippur", "Yom Kippur", "Erev
   * Succos", "Succos", "Chol Hamoed Succos", "Hoshana Rabbah", "Shemini Atzeres", "Simchas Torah", "Erev Chanukah", "Chanukah",
   * "Tenth of Teves", "Tu B'Shvat", "Fast of Esther", "Purim", "Shushan Purim", "Purim Katan", "Rosh Chodesh", "Yom HaShoah",
   * "Yom Hazikaron", "Yom Ha'atzmaut", "Yom Yerushalayim", "Lag B'Omer", "Shushan Purim Katan", "Isru Chag"]</code>.
   *
   * @param transliteratedHolidays the transliteratedHolidays to set. Ensure that the sequence exactly matches the list returned
   *         by the default.
   */
  public setTransliteratedHolidayList(transliteratedHolidays: string[]): void {
    this.transliteratedHolidays = transliteratedHolidays;
  }

  /**
   * Hebrew <em>Yomim Tovim</em> (holidays) array in the following format.<br>
   * <code>&rlm;["ערב פסח", "פסח", "חול המועד פסח", "פסח שני", "ערב שבועות", "שבועות", "שבעה עשר בתמוז", "תשעה באב", "ט״ו באב", "ערב ראש השנה", "ראש השנה",
   * "צום גדליה", "ערב יום כיפור", "יום כיפור", "ערב סוכות", "סוכות", "חול המועד סוכות", "הושענא רבה", "שמיני עצרת", "שמחת תורה", "ערב חנוכה", "חנוכה", "עשרה בטבת",
   * "ט״ו בשבט", "תענית אסתר", "פורים", "שושן פורים", "פורים קטן", "ראש חודש", "יום השואה", "יום הזיכרון", "יום העצמאות", "יום ירושלים", "ל״ג בעומר", "שושן פורים קטן"]</code>
   */
  private readonly hebrewHolidays: string[] = ['ערב פסח', 'פסח',
    'חול המועד פסח',
    'פסח שני', 'ערב שבועות',
    'שבועות',
    'שבעה עשר בתמוז',
    'תשעה באב', 'ט״ו באב',
    'ערב ראש השנה',
    'ראש השנה', 'צום גדליה',
    'ערב יום כיפור',
    'יום כיפור', 'ערב סוכות',
    'סוכות',
    'חול המועד סוכות',
    'הושענא רבה',
    'שמיני עצרת',
    'שמחת תורה', 'ערב חנוכה',
    'חנוכה', 'עשרה בטבת',
    'ט״ו בשבט', 'תענית אסתר',
    'פורים', 'שושן פורים',
    'פורים קטן', 'ראש חודש',
    'יום השואה',
    'יום הזיכרון',
    'יום העצמאות',
    'יום ירושלים',
    'ל״ג בעומר',
    'שושן פורים קטן',
    'אסרו חג'];

  /** The transliterated <em>tekufa</em> names. */
  private readonly transliteratedTekufaNames: readonly string[] = ['Tishrei', 'Teves', 'Nissan', 'Tammuz'];

  /** The <em>tekufa</em> names. */
  private readonly tekufaNames: readonly string[] = ['תשרי', 'טבת', 'ניסן', 'תמוז'];

  /**
   * Formats the <em>Yom Tov</em> (holiday) in Hebrew or transliterated Latin characters.
   *
   * @param jewishCalendar the JewishCalendar
   * @return the formatted <em>Yom Tov</em> (holiday) or an empty String if the day is not a <em>Yom Tov</em> (holiday).
   * @see #isHebrewFormat()
   */
  public formatYomTov(jewishCalendar: JewishCalendar): string {
    const index: number = jewishCalendar.getYomTovIndex();
    if (index === JewishCalendar.CHANUKAH) {
      const dayOfChanukah: number = jewishCalendar.getDayOfChanukah();
      return this.hebrewFormat
          ? (`${this.formatHebrewNumber(dayOfChanukah)} ${this.hebrewHolidays[index]}`)
          : (`${this.transliteratedHolidays[index]} ${dayOfChanukah}`);
    }
    if (index === -1) return '';
    return this.hebrewFormat ? this.hebrewHolidays[index] : this.transliteratedHolidays[index];
  }

  /**
   * Formats a day as Rosh Chodesh in the format of in the format of ראש חודש שבט or Rosh Chodesh Shevat. If it is not Rosh Chodesh,
   * an empty <code>String</code> will be returned.
   * @param jewishCalendar the JewishCalendar
   * @return The formatted <code>String</code> in the format of ראש חודש שבט or Rosh Chodesh Shevat. If it is not Rosh Chodesh, an
   *         empty <code>String</code> will be returned.
   */
  public formatRoshChodesh(jewishCalendar: JewishCalendar): string {
    if (!jewishCalendar.isRoshChodesh()) return '';

    let formattedRoshChodesh: string;
    let month: number = jewishCalendar.getJewishMonth();
    if (jewishCalendar.getJewishDayOfMonth() === 30) {
      if (month < JewishCalendar.ADAR || (month === JewishCalendar.ADAR && jewishCalendar.isJewishLeapYear())) {
        month++;
      } else { // roll to Nissan
        month = JewishCalendar.NISSAN;
      }
    }

    // This method is only about formatting, so we shouldn't make any changes to the params passed in...
    // eslint-disable-next-line @typescript-eslint/naming-convention
    const _jewishCalendar = jewishCalendar.clone() as JewishCalendar;
    _jewishCalendar.setJewishMonth(month);
    formattedRoshChodesh = this.hebrewFormat ? this.hebrewHolidays[JewishCalendar.ROSH_CHODESH]
        : this.transliteratedHolidays[JewishCalendar.ROSH_CHODESH];
    formattedRoshChodesh += ` ${this.formatMonth(_jewishCalendar)}`;
    return formattedRoshChodesh;
  }

  /**
   * Returns if the formatter is set to use Hebrew formatting in the various formatting methods.
   *
   * @return the hebrewFormat
   * @see #setHebrewFormat(boolean)
   * @see #format(JewishDate)
   * @see #formatDayOfWeek(JewishDate)
   * @see #formatMonth(JewishDate)
   * @see #formatOmer(JewishCalendar)
   * @see #formatYomTov(JewishCalendar)
   */
  public isHebrewFormat(): boolean {
    return this.hebrewFormat;
  }

  /**
   * Sets the formatter to format in Hebrew in the various formatting methods.
   *
   * @param hebrewFormat <code>true</code> to format in Hebrew.
   * @see #isHebrewFormat()
   * @see #format(JewishDate)
   * @see #formatDayOfWeek(JewishDate)
   * @see #formatMonth(JewishDate)
   * @see #formatOmer(JewishCalendar)
   * @see #formatYomTov(JewishCalendar)
   */
  public setHebrewFormat(hebrewFormat: boolean): void {
    this.hebrewFormat = hebrewFormat;
  }

  /**
   * Returns the Hebrew Omer prefix. By default it is the letter ב producing בעומר, but it can be set to ל to produce לעומר (or any
   * other prefix) using the {@link #setHebrewOmerPrefix(String)}.
   *
   * @return the hebrewOmerPrefix
   * @see #hebrewOmerPrefix
   * @see #setHebrewOmerPrefix(String)
   * @see #formatOmer(JewishCalendar)
   */
  public getHebrewOmerPrefix(): string {
    return this.hebrewOmerPrefix;
  }

  /**
   * Method to set the Hebrew Omer prefix. By default it is the letter ב producing בעומר, but it can be set to ל to format it לעומר
   * (or any other prefix).
   * @param hebrewOmerPrefix the hebrewOmerPrefix to set. You can set it to ל to produce to לעומר.
   * @see #hebrewOmerPrefix
   * @see #getHebrewOmerPrefix()
   * @see #formatOmer(JewishCalendar)
   */
  public setHebrewOmerPrefix(hebrewOmerPrefix: string): void {
    this.hebrewOmerPrefix = hebrewOmerPrefix;
  }

  /**
   * Returns the Hebrew array of months in the order of<br><code>&rlm;["ניסן", "אייר", "סיון", "תמוז", "אב", "אלול", "תשרי", "חשון", "כסלו", "טבת", "שבט", "אדר",
   * "אדר ב", "אדר א"]</code>. This list has a length of 14 starting with "ניסן" and ending with 3 variations of Adar -
   * "אדר", "אדר ב", "אדר א".
   * @return the array of Hebrew months.
   * @see #hebrewMonths
   * @see #setHebrewMonthList(String[])
   */
  public getHebrewMonthList(): string[] {
    return this.hebrewMonths;
  }

  /**
   * Setter method to allow overriding of the default list of Hebrew month names. This allows changing things such as the default
   * month name of חשון to מרחשון, etc. This list expects a length of 14 starting with "ניסן" and ending with 3 variations of Adar -
   * "אדר", "אדר ב", "אדר".
   *
   * @param hebrewMonths the array of Hebrew months beginning in "ניסן" and ending in "אדר", "אדר ב", "אדר א"
   * @see #getHebrewMonthList()
   */
  public setHebrewMonthList(hebrewMonths: string[]): void {
    if (hebrewMonths.length !== 14) {
      throw new IllegalArgumentException('The Hebrew month array must have a length of 14.');
    }
    this.hebrewMonths = hebrewMonths;
  }

  /**
   * Returns the array of months transliterated into Latin chars. The default list of months uses Ashkenazi pronunciation in
   * typical American English spelling. This list has a length of 14 with 3 variations for Adar - "Adar", "Adar II", "Adar I".
   * The array of months beginn in Nissan and end in "Adar", "Adar II", "Adar I". The default list is
   * <code>["Nissan", "Iyar", "Sivan", "Tammuz", "Av", "Elul", "Tishrei", "Cheshvan", "Kislev", "Teves", "Shevat", "Adar",
   * "Adar II", "Adar I"]</code>.
   *
   * @return the array of 14 month names beginning in Nissan and ending in "Adar", "Adar II", "Adar I".
   * @see #setTransliteratedMonthList(String[])
   */
  public getTransliteratedMonthList(): string[] {
    return this.transliteratedMonths;
  }

  /**
   * Setter method to allow overriding of the default list of months transliterated into Latin chars. The default list uses
   * Ashkenazi American English transliteration. The array of 14 transliterated month names begin in "Nissan" and end in the
   * 3 Adar variations - "Adar", "Adar II", "Adar I". The default list is
   * <code>["Nissan", "Iyar", "Sivan", "Tammuz", "Av", "Elul", "Tishrei", "Cheshvan", "Kislev", "Teves", "Shevat", "Adar",
   * "Adar II", "Adar I"]</code>.
   *
   * @param transliteratedMonths the array of 14 month names beginning in Nissan and ending in "Adar", "Adar II", "Adar I".
   * @see #getTransliteratedMonthList()
   */
  public setTransliteratedMonthList(transliteratedMonths: string[]): void {
    if (transliteratedMonths.length !== 14) {
      throw new IllegalArgumentException('The transliterated month array must have a length of 14.');
    }
    this.transliteratedMonths = transliteratedMonths;
  }

  /**
   * List of Hebrew months. The list has* a length of 14 starting with "ניסן" and ending with the 3 variations of Adar -
   * "אדר", "אדר ב", "אדר א".
   *
   * @see #getHebrewMonthList()
   * @see #setHebrewMonthList(String[])
   * @see #formatMonth(JewishDate)
   */
  private hebrewMonths: string[] = ['ניסן', 'אייר',
    'סיון', 'תמוז', 'אב', 'אלול',
    'תשרי', 'חשון', 'כסלו',
    'טבת', 'שבט', 'אדר', 'אדר ב',
    'אדר א'];

  /**
   * Unicode list of Hebrew days of week in the format of <code>&rlm;["ראשון", "שני", "שלישי", "רביעי", "חמישי", "ששי", "שבת"]</code>
   */
  private static readonly hebrewDaysOfWeek: string[] = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'ששי', 'שבת'];

  /**
   * Formats the day of week. If {@link #isHebrewFormat() Hebrew formatting} is set, it will display in the format ראשון etc. If
   * Hebrew formatting is not in use it will return it in the format of Sunday etc. There are various formatting options that will
   * affect the output.
   *
   * @param jewishDate the JewishDate Object
   * @return the formatted day of week
   * @see #isHebrewFormat()
   * @see #isLongWeekFormat()
   */
  public formatDayOfWeek(jewishDate: JewishDate): string {
    if (this.hebrewFormat) {
      if (this.isLongWeekFormat()) {
        return HebrewDateFormatter.hebrewDaysOfWeek[jewishDate.getDayOfWeek() - 1];
      }

      if (jewishDate.getDayOfWeek() === 7) {
        return this.formatHebrewNumber(300);
      }

      return this.formatHebrewNumber(jewishDate.getDayOfWeek());
    }

    if (jewishDate.getDayOfWeek() === 7) {
      if (this.isLongWeekFormat()) {
        return this.getTransliteratedShabbosDayOfWeek();
      }

      return this.getTransliteratedShabbosDayOfWeek().substring(0, 3);
    }

    const dateTime = jewishDate.getLocalDate();
    return this.weekFormat
        ? dateTime.toLocaleString(this.weekFormat)
        : dateTime.toISO();
  }

  /**
   * Returns whether the class is set to use the Geresh ׳ and Gershayim ״ in formatting Hebrew dates and numbers. When true and
   * output would look like כ״א שבט תש״כ (or כ״א שבט תש״ך). When set to false, this output would display as כא שבט תשכ.
   *
   * @return true if set to use the Geresh ׳ and Gershayim ״ in formatting Hebrew dates and numbers.
   */
  public isUseGershGershayim(): boolean {
    return this.useGershGershayim;
  }

  /**
   * Sets whether to use the Geresh ׳ and Gershayim ״ in formatting Hebrew dates and numbers. The default value is true and output
   * would look like כ״א שבט תש״כ (or כ״א שבט תש״ך). When set to false, this output would display as כא שבט תשכ (or כא שבט תשך).
   * Single digit days or month or years such as כ׳ שבט ו׳ אלפים show the use of the Geresh.
   *
   * @param useGershGershayim set this to false to omit the Geresh ׳ and Gershayim ״ in formatting
   */
  public setUseGershGershayim(useGershGershayim: boolean): void {
    this.useGershGershayim = useGershGershayim;
  }

  /**
   * Returns whether the class is set to use the מנצפ״ך letters when formatting years ending in 20, 40, 50, 80 and 90 to produce
   * תש״פ if false or תש״ף if true. Traditionally non-final form letters are used, so the year 5780 would be formatted as תש״פ if
   * the default false is used here. If this returns true, the format תש״ף would be used.
   *
   * @return true if set to use final form letters when formatting Hebrew years. The default value is false.
   */
  public isUseFinalFormLetters(): boolean {
    return this.useFinalFormLetters;
  }

  /**
   * When formatting a Hebrew Year, traditionally years ending in 20, 40, 50, 80 and 90 are formatted using non-final form letters
   * for example תש״פ for the year 5780. Setting this to true (the default is false) will use the final form letters for מנצפ״ך and
   * will format the year 5780 as תש״ף.
   *
   * @param useFinalFormLetters Set this to true to use final form letters when formatting Hebrew years.
   */
  public setUseFinalFormLetters(useFinalFormLetters: boolean): void {
    this.useFinalFormLetters = useFinalFormLetters;
  }

  /**
   * Returns whether the class is set to use the thousands digit when formatting a Hebrew Year. Traditionally the thousands digit
   * is omitted and output for a year such as 5729 (1969 Gregorian) would be calculated as 729 and formatted as תשכ״ט. When set to
   * true the long format year such,  as ה׳ תשכ״ט for 5729/1969 is returned.
   *
   * @return true if set to use the thousands digit when formatting Hebrew dates and numbers.
   */
  public isUseLongHebrewYears(): boolean {
    return this.useLonghebrewYears;
  }

  /**
   * When formatting a Hebrew Year, traditionally the thousands digit is omitted and output for a year such as 5729 (1969
   * Gregorian) would be calculated for 729 and format as תשכ״ט. This method allows setting this to true to return the long format
   * year such as ה׳ תשכ״ט for 5729/1969.
   *
   * @param useLongHebrewYears Set this to true to use the long formatting
   */
  public setUseLongHebrewYears(useLongHebrewYears: boolean): void {
    this.useLonghebrewYears = useLongHebrewYears;
  }

  /**
   * Formats the Jewish date. If the formatter is set to Hebrew, it will format in the form, "day Month year" for example
   * כ״א שבט תשכ״ט, and the format "21 Shevat, 5729" if not.
   *
   * @param jewishDate the JewishDate to be formatted
   * @return the formatted date. If the formatter is set to Hebrew, it will format in the form, "day Month year" as כ״א שבט תשכ״ט,
   *         and "21 Shevat, 5729" if not.
   */
  public format(jewishDate: JewishDate): string {
    if (this.isHebrewFormat()) {
      return `${this.formatHebrewNumber(jewishDate.getJewishDayOfMonth())} ${this.formatMonth(jewishDate)} ${this.formatHebrewNumber(jewishDate.getJewishYear())}`;
    }
    return `${jewishDate.getJewishDayOfMonth()} ${this.formatMonth(jewishDate)}, ${jewishDate.getJewishYear()}`;
  }

  /**
   * Returns a string of the current Hebrew month formatted as "אדר ב׳" or "Adar II" depending on how {@link #isHebrewFormat()}
   * is set.
   *
   * @param jewishDate the JewishDate to format
   * @return the formatted month name formatted as "אדר ב׳" or "Adar II" depending on how {@link #isHebrewFormat()} is set.
   * @see #isHebrewFormat()
   * @see #setHebrewFormat(boolean)
   * @see #getTransliteratedMonthList()
   * @see #setTransliteratedMonthList(String[])
   */
  public formatMonth(jewishDate: JewishDate): string {
    const month: number = jewishDate.getJewishMonth();
    if (this.isHebrewFormat()) {
      if (jewishDate.isJewishLeapYear() && month === JewishDate.ADAR) {
        return this.hebrewMonths[JewishDate.ADAR_II] + (this.useGershGershayim ? HebrewDateFormatter.GERESH : ''); // return Adar I, not Adar in a leap year
      } else if (jewishDate.isJewishLeapYear() && month === JewishDate.ADAR_II) {
        return this.hebrewMonths[JewishDate.ADAR] + (this.useGershGershayim ? HebrewDateFormatter.GERESH : '');
      }
      return this.hebrewMonths[month - 1];
    }

    if (jewishDate.isJewishLeapYear() && month === JewishDate.ADAR) {
      return this.transliteratedMonths[JewishDate.ADAR_II]; // return Adar I, not Adar in a leap year
    }

    return this.transliteratedMonths[month - 1];
  }

  /**
   * Returns a String of the Omer day in the form ל״ג בעומר if Hebrew Format is set, or "Omer X" or "Lag B'Omer" if not. An empty
   * string if there is no Omer this day.
   *
   * @param jewishCalendar the JewishCalendar to be formatted
   * @return a String of the Omer day in the form or an empty string if there is no Omer this day. The default formatting has a
   * ב prefix that would output בעומר, but this can be set via the {@link #setHebrewOmerPrefix(String)} method to use a ל and
   *         output ל״ג לעומר.
   * @see #isHebrewFormat()
   * @see #getHebrewOmerPrefix()
   * @see #setHebrewOmerPrefix(String)
   */
  public formatOmer(jewishCalendar: JewishCalendar): string {
    const omer: number = jewishCalendar.getDayOfOmer();
    if (omer === -1) {
      return '';
    }

    if (this.hebrewFormat) {
      return `${this.formatHebrewNumber(omer)} ${this.hebrewOmerPrefix}עומר`;
    }

    if (omer === 33) { // if Lag B'Omer
      return this.transliteratedHolidays[33];
    }

    return `Omer ${omer}`;
  }

  /**
   * Returns the kviah in the traditional 3 letter Hebrew format where the first letter represents the day of week of Rosh Hashana,
   * the second letter represents the lengths of Cheshvan and Kislev ({@link JewishDate#SHELAIMIM Shelaimim} , {@link
   * JewishDate#KESIDRAN Kesidran} or {@link JewishDate#CHASERIM Chaserim}) and the 3rd letter represents the day of week of Pesach.
   * For example 5729 (1969) would return בשה (Rosh Hashana on Monday, Shelaimim, and Pesach on Thursday), while 5771 (2011) would
   * return השג (Rosh Hashana on Thursday, Shelaimim, and Pesach on Tuesday).
   *
   * @param jewishYear the Jewish year
   * @return the Hebrew String such as בשה for 5729 (1969) and השג for 5771 (2011).
   */
  public getFormattedKviah(jewishYear: number): string {
    const jewishDate: JewishDate = new JewishDate(jewishYear, JewishDate.TISHREI, 1); // set date to Rosh Hashana
    const kviah: number = jewishDate.getCheshvanKislevKviah();
    const roshHashanaDayOfweek: number = jewishDate.getDayOfWeek();
    let returnValue: string = this.formatHebrewNumber(roshHashanaDayOfweek);
    // eslint-disable-next-line no-nested-ternary -- mirrors the nested ternary in KosherJava's getFormattedKviah()
    returnValue += (kviah === JewishDate.CHASERIM ? 'ח' : kviah === JewishDate.SHELAIMIM ? 'ש' : 'כ');
    jewishDate.setJewishDate(jewishYear, JewishDate.NISSAN, 15); // set to Pesach of the given year
    const pesachDayOfweek: number = jewishDate.getDayOfWeek();
    returnValue += this.formatHebrewNumber(pesachDayOfweek);
    returnValue = returnValue.replace(new RegExp(HebrewDateFormatter.GERESH, 'g'), ''); // geresh is never used in the kviah format
    // boolean isLeapYear = JewishDate.isJewishLeapYear(jewishYear);
    // for efficiency we can avoid the expensive recalculation of the pesach day of week by adding 1 day to Rosh
    // Hashana for a 353-day year, 2 for a 354-day year, 3 for a 355 or 383-day year, 4 for a 384-day year and 5 for
    // a 385-day year
    return returnValue;
  }

  /**
   * Formats the <a href="https://en.wikipedia.org/wiki/Daf_Yomi">Daf Yomi</a> Bavli in the format of "עירובין נ״ב" if {@link
   * #isHebrewFormat()} is set to <code>true</code>, or the transliterated format of "Eruvin 52" if set to <code>false</code>.
   * @param daf the Daf to be formatted.
   * @return the formatted daf.
   */
  public formatDafYomiBavli(daf: Daf): string {
    if (this.hebrewFormat) {
      return `${daf.getMasechta()} ${this.formatHebrewNumber(daf.getDaf())}`;
    }
    return `${daf.getMasechtaTransliterated()} ${daf.getDaf()}`;
  }

  /**
   * Formats the <a href="https://en.wikipedia.org/wiki/Jerusalem_Talmud#Daf_Yomi_Yerushalmi">Daf Yomi Yerushalmi</a> in the format
   * of "עירובין נ״ב" in {@link #isHebrewFormat()} is set to <code>true</code>, or the transliterated format of "Eruvin 52" if set to
   * <code>false</code>.
   *
   * @param daf the Daf to be formatted.
   * @return the formatted daf.
   */
  public formatDafYomiYerushalmi(daf: Daf | null): string {
    if (daf === null) {
      return this.hebrewFormat ? Daf.getYerushalmiMasechtos()[39] : Daf.getYerushalmiMasechtosTransliterated()[39];
    }

    return this.hebrewFormat
        ? `${daf.getYerushalmiMasechta()} ${this.formatHebrewNumber(daf.getDaf())}`
        : `${daf.getYerushalmiMasechtaTransliterated()} ${daf.getDaf()}`;
  }

  /**
   * Returns a Hebrew formatted string of a number. The method can calculate from 0 to 9999.
   * <ul>
   * <li>Single digit numbers such as 3, 30 and 100 will be returned with a ׳ (<a
   * href="https://en.wikipedia.org/wiki/Geresh">Geresh</a>) appended as at the end. For example ג׳, ל׳ and ק׳</li>
   * <li>multi digit numbers such as 21 and 769 will be returned with a ״ (<a
   * href="https://en.wikipedia.org/wiki/Gershayim">Gershayim</a>) between the second to last and last letters. For
   * example כ״א, תשכ״ט</li>
   * <li>15 and 16 will be returned as ט״ו and ט״ז</li>
   * <li>Single digit numbers (years assumed) such as 6000 (%1000=0) will be returned as ו׳אלפים</li>
   * <li>0 will return אפס</li>
   * </ul>
   *
   * @param number the number to be formatted. It will throw an IllegalArgumentException if the number is &lt; 0 or &gt; 9999.
   * @return the Hebrew formatted number such as תשכ״ט
   * @see #isUseFinalFormLetters()
   * @see #isUseGershGershayim()
   * @see #isHebrewFormat()
   *
   */
  public formatHebrewNumber(num: number): string {
    // Java's parameter is an int; a JS number can have a fraction, which this method can't format.
    if (num !== Math.trunc(num)) throw new IllegalArgumentException('number must be an integer.');

    if (num < 0) {
      throw new IllegalArgumentException('negative numbers can\'t be formatted');
    } else if (num > 9999) {
      throw new IllegalArgumentException('numbers > 9999 can\'t be formatted');
    }

    const ALAFIM: string = 'אלפים';
    const EFES: string = 'אפס';

    const jHundreds: string[] = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש', 'תת', 'תתק'];
    const jTens: string[] = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
    const jTenEnds: string[] = ['', 'י', 'ך', 'ל', 'ם', 'ן', 'ס', 'ע', 'ף', 'ץ'];
    const tavTaz: string[] = ['טו', 'טז'];
    const jOnes: string[] = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];

    if (num === 0) { // do we really need this? Should it be applicable to a date?
      return EFES;
    }
    const shortNumber: number = num % 1000; // discard thousands
    // next check for all possible single Hebrew digit years
    const singleDigitNumber: boolean = (shortNumber < 11 || (shortNumber < 100 && shortNumber % 10 === 0)
        || (shortNumber <= 400 && shortNumber % 100 === 0));
    const thousands: number = Math.trunc(num / 1000); // get # thousands
    let sb: string = '';
    // append thousands to String
    if (num % 1000 === 0) { // in year is 5000, 4000 etc
      sb = sb.concat(jOnes[thousands]);
      if (this.isUseGershGershayim()) {
        sb = sb.concat(HebrewDateFormatter.GERESH);
      }
      sb = sb.concat(' ');
      sb = sb.concat(ALAFIM); // add # of thousands plus the word "thousand" (override alafim boolean)
      return sb;
    } else if (this.useLonghebrewYears && num >= 1000) { // if alafim boolean display thousands
      sb = sb.concat(jOnes[thousands]);
      if (this.isUseGershGershayim()) {
        sb = sb.concat(HebrewDateFormatter.GERESH); // append thousands quote
      }
      sb = sb.concat(' ');
    }
    num = num % 1000; // remove 1000s
    const hundreds: number = Math.trunc(num / 100); // # of hundreds
    sb = sb.concat(jHundreds[hundreds]); // add hundreds to String
    num = num % 100; // remove 100s
    if (num === 15) { // special case 15
      sb = sb.concat(tavTaz[0]);
    } else if (num === 16) { // special case 16
      sb = sb.concat(tavTaz[1]);
    } else {
      const tens: number = Math.trunc(num / 10);
      if (num % 10 === 0) { // if evenly divisible by 10
        if (!singleDigitNumber) {
          if (this.isUseFinalFormLetters()) {
            sb = sb.concat(jTenEnds[tens]); // years like 5780 will end with a final form ף
          } else {
            sb = sb.concat(jTens[tens]); // years like 5780 will end with a regular פ
          }
        } else {
          sb = sb.concat(jTens[tens]); // standard letters so years like 5050 will end with a regular nun
        }
      } else {
        sb = sb.concat(jTens[tens]);
        num = num % 10;
        sb = sb.concat(jOnes[num]);
      }
    }
    if (this.isUseGershGershayim()) {
      if (singleDigitNumber) {
        sb = sb.concat(HebrewDateFormatter.GERESH); // append single quote
      } else { // append double quote before last digit
        sb = sb.substr(0, sb.length - 1)
            .concat(HebrewDateFormatter.GERSHAYIM)
            .concat(sb.substr(sb.length - 1, 1));
      }
    }
    return sb;
  }

  /**
   * Returns the map of transliterated parshiyos used by this formatter. This list using the default <em>Ashkenazi</em>
   * pronunciation. This list can be overridden (for <em>Sephardi</em> English transliteration for example) by setting the
   * {@link #setTransliteratedParshiyosList(EnumMap)}. The list includes double and special <em>parshiyos</em> in the following
   * order and spelling "<em>Bereshis, Noach, Lech Lecha, Vayera, Chayei Sara, Toldos, Vayetzei, Vayishlach, Vayeshev, Miketz,
   * Vayigash, Vayechi, Shemos, Vaera, Bo, Beshalach, Yisro, Mishpatim, Terumah, Tetzaveh, Ki Sisa, Vayakhel, Pekudei, Vayikra,
   * Tzav, Shmini, Tazria, Metzora, Achrei Mos, Kedoshim, Emor, Behar, Bechukosai, Bamidbar, Nasso, Beha'aloscha, Sh'lach,
   * Korach, Chukas, Balak, Pinchas, Matos, Masei, Devarim, Vaeschanan, Eikev, Re'eh, Shoftim, Ki Seitzei, Ki Savo, Nitzavim,
   * Vayeilech, Ha'Azinu, Vezos Habracha, Vayakhel Pekudei, Tazria Metzora, Achrei Mos Kedoshim, Behar Bechukosai, Chukas Balak,
   * Matos Masei, Nitzavim Vayeilech, Shekalim, Zachor, Parah, Hachodesh,Shuva, Shira, Hagadol, Chazon, Nachamu</em>".
   *
   * @return the map of transliterated Parshiyos
   * @see #setTransliteratedParshiyosList(EnumMap)
   * @see #formatParshah(JewishCalendar)
   * @see #formatParshah(JewishCalendar.Parshah)
   */
  public getTransliteratedParshiyosList(): Record<Parshah, string> {
    return this.transliteratedParshahMap;
  }

  /**
   * Setter method to allow overriding of the default list of parshiyos transliterated into Latin chars. The
   * default uses Ashkenazi American English transliteration.
   *
   * @param transliteratedParshahMap the transliterated Parshiyos as an EnumMap to set
   * @see #getTransliteratedParshiyosList() for information on the format.
   */
  public setTransliteratedParshiyosList(transliteratedParshahMap: Record<Parshah, string>): void {
    this.transliteratedParshahMap = transliteratedParshahMap;
  }

  /**
   * Returns a String with the name of the current parshah(iyos). This method gets the current <em>parshah</em> by calling {@link
   * JewishCalendar#getParshah()} that does not return a <em>parshah</em> for any non-<em>Shabbos</em> or a <em>Shabbos</em> that
   * occurs on a <em>Yom Tov</em>, and will return an empty <code>String</code> in those cases. If the class {@link
   * #isHebrewFormat() is set to format in Hebrew} it will return a <code>String</code> of the current parshah(iyos) in Hebrew for
   * example בראשית or נצבים וילך for a double parshah, or an empty string will be returned if there is not parshah that week. If not set
   * to Hebrew, it returns a string of the parshah(iyos) transliterated into Latin chars. The default uses Ashkenazi pronunciation
   * in typical American English spelling, for example Bereshis, Nitzavim Vayeilech for a double parshah, An empty string if there
   * are none.
   *
   * @param jewishCalendar the JewishCalendar Object
   * @return today's parshah(iyos) in Hebrew for example, if the formatter is set to format in Hebrew, returns a string of the current
   *         parshah(iyos) in Hebrew for example בראשית or נצבים וילך, for a double parshah or an empty <code>String</code> if there is
   *         no parshah that week. If not set to Hebrew, it returns a string of the parshah(iyos) transliterated into Latin chars. The
   *         default uses Ashkenazi pronunciation in typical American English spelling, for example Bereshis, Nitzavim Vayeilech for
   *         a double parshah, or an empty <code>String</code> if there are none. <code>null</code> if the parshah has no entry in
   *         the list (possible with a custom list set by {@link #setTransliteratedParshiyosList(Record)}).
   * @see #formatParshah(JewishCalendar)
   * @see #isHebrewFormat()
   * @see JewishCalendar#getParshah()
   */
  public formatParshah(jewishCalendar: JewishCalendar): string | null;
  /**
   * Returns a <code>String</code> with the name of the current parshah(iyos). This method overloads {@link
   * #formatParshah(JewishCalendar)} and unlike that method, it will format the <em>parshah</em> passed to this method regardless of
   * the day of week. This is the way to format a <em>parshah</em> retrieved from calling
   * {@link JewishCalendar#getUpcomingParshah()}.
   *
   * @param parshah a JewishCalendar.Parshah object
   * @return today's parshah(iyos) in Hebrew for example, if the formatter is set to format in Hebrew, returns a <code>String</code>
   *         of the current parshah(iyos) in Hebrew for example בראשית or נצבים וילך for a double parshah, or an empty <code>String</code>
   *         if there is no parshah that week. If not set to Hebrew, it returns a string of the parshah(iyos) transliterated into
   *         Latin chars. The default uses Ashkenazi pronunciation in typical American English spelling, for example Bereshis,  or
   *         Nitzavim Vayeilech for a double parshah, or an empty string if there are none. <code>null</code> if the parshah has no
   *         entry in the list (possible with a custom list set by {@link #setTransliteratedParshiyosList(Record)}).
   * @see #formatParshah(JewishCalendar)
   * @see JewishCalendar#getUpcomingParshah()
   */
  public formatParshah(parshah: Parshah): string | null;
  public formatParshah(jewishCalendarOrParshah: JewishCalendar | Parshah): string | null {
    if (jewishCalendarOrParshah instanceof JewishCalendar) {
      const parshah: Parshah = jewishCalendarOrParshah.getParshah();
      return this.formatParshah(parshah);
    }

    return this.hebrewFormat
        ? this.hebrewParshahMap[jewishCalendarOrParshah] ?? null
        : this.transliteratedParshahMap[jewishCalendarOrParshah] ?? null;
  }

  /**
   * Returns a String with the name of the current special parshah of Shekalim, Zachor, Parah or Hachodesh or an empty String for a
   * non-special parshah. If the formatter is set to format in Hebrew, it returns a string of the current special parshah in Hebrew,
   * for example שקלים, זכור, פרה or החדש, or an empty <code>string</code> if the date is not a special parshah. If not set to Hebrew,
   * it returns a string of the special parshah transliterated into Latin chars. The default uses Ashkenazi pronunciation in typical
   * American English spelling Shekalim, Zachor, Parah or Hachodesh.
   *
   * @param jewishCalendar the JewishCalendar Object
   * @return today's special parshah. If the formatter is set to format in Hebrew, returns a string of the current special parshah in
   *         Hebrew for in the format of שקלים, זכור, פרה or החדש or an empty string if there are none. If not set to Hebrew, it
   *         returns a string of the special parshah transliterated into Latin chars. The default uses Ashkenazi pronunciation in
   *         typical American English spelling of Shekalim, Zachor, Parah or Hachodesh. An empty string if there are none.
   *         <code>null</code> if the special parshah has no entry in the list (possible with a custom list set by
   *         {@link #setTransliteratedParshiyosList(Record)}).
   */
  public formatSpecialParshah(jewishCalendar: JewishCalendar): string | null {
    const specialParshah: Parshah = jewishCalendar.getSpecialShabbos();
    return this.hebrewFormat
        ? this.hebrewParshahMap[specialParshah] ?? null
        : this.transliteratedParshahMap[specialParshah] ?? null;
  }

  /**
   * Returns a the formatted <em>tekufa</em> name if it is the day of the <em>tekufa</em> event, or an empty {@code String} if it
   * is not.
   * @param jewishCalendar the {@code JewishCalendar} to format the <em>tekufa</em> name for.
   * @return a {@code String} with the name of the upcoming tekufa/season, in the format of "תקופת תשרי" if {@link #isHebrewFormat()}
   *         is set to {@code true}, or "Tekufas Tishrei" if set to {@code false} or an empty string on a day without a
   *         <em>tekufa</em> event.
   */
  public formatTekufaName(jewishCalendar: JewishCalendar): string {
    const INITIAL_TEKUFA_OFFSET: number = 12.625; // the number of days Tekufas Tishrei occurs before JEWISH_EPOCH
    const days: number = JewishDate.getJewishCalendarElapsedDays(jewishCalendar.getJewishYear()) + jewishCalendar.getDaysSinceStartOfJewishYear() + INITIAL_TEKUFA_OFFSET - 1; // total days since first Tekufas Tishrei event

    const solarDaysElapsed: number = days % 365.25; // total days elapsed since start of solar year
    const currentTekufaNumber: number = Math.trunc(solarDaysElapsed / 91.3125); // the current quarter of the solar year
    const tekufaDaysElapsed: number = solarDaysElapsed % 91.3125; // the number of days that have passed since a tekufa event
    if (tekufaDaysElapsed > 0 && tekufaDaysElapsed <= 1) { // if the tekufa happens in the upcoming 24 hours
      return this.isHebrewFormat() ? `תקופת ${(this.tekufaNames)[currentTekufaNumber]}` : `Tekufas ${(this.transliteratedTekufaNames)[currentTekufaNumber]}`; // 0 for Tishrei, 1 for Tevet, 2, for Nissan, 3 for Tammuz
    }
    return '';
  }
}
