import { DateTime, Duration } from 'luxon';

import { DurationUtils, IntegerUtils, StringUtils } from '../polyfills/Utils.ts';
import { UnsupportedError } from '../polyfills/errors.ts';
import { GeoLocation } from './GeoLocation.ts';

/**
 * A wrapper class for astronomical times / <em>zmanim</em> that is mostly intended to allow sorting collections of astronomical times.
 * It has fields for both date/time and duration based <em>zmanim</em>, name / labels as well as a longer description or explanation
 * of a <em>zman</em>.
 * <p>
 * Here is an example of various ways of sorting <em>zmanim</em>.
 * <p>First create the Calendar for the location you would like to calculate:
 *
 * <pre style="background: #FEF0C9; display: inline-block;">
 * String locationName = &quot;Lakewood, NJ&quot;;
 * double latitude = 40.0828; // Lakewood, NJ
 * double longitude = -74.2094; // Lakewood, NJ
 * double elevation = 20; // optional elevation correction in Meters
 * // the String parameter in getTimeZone() has to be a valid timezone listed in {@link java.util.TimeZone#getAvailableIDs()}
 * TimeZone timeZone = TimeZone.getTimeZone(&quot;America/New_York&quot;);
 * GeoLocation location = new GeoLocation(locationName, latitude, longitude, elevation, timeZone);
 * ComprehensiveZmanimCalendar czc = new ComprehensiveZmanimCalendar(location);
 * Zman sunset = new Zman(czc.getSunset(), "Sunset");
 * Zman shaah16 = new Zman(czc.getShaahZmanis16Point1Degrees(), "Shaah zmanis 16.1");
 * Zman sunrise = new Zman(czc.getSunrise(), "Sunrise");
 * Zman shaah = new Zman(czc.getShaahZmanisGra(), "Shaah zmanis GRA");
 * ArrayList&lt;Zman&gt; zl = new ArrayList&lt;Zman&gt;();
 * zl.add(sunset);
 * zl.add(shaah16);
 * zl.add(sunrise);
 * zl.add(shaah);
 * //will sort sunset, shaah 1.6, sunrise, shaah GRA
 * System.out.println(zl);
 * Collections.sort(zl, Zman.DATE_ORDER);
 * // will sort sunrise, sunset, shaah, shaah 1.6 (the last 2 are not in any specific order)
 * Collections.sort(zl, Zman.DURATION_ORDER);
 * // will sort sunrise, sunset (the first 2 are not in any specific order), shaah GRA, shaah 1.6
 * Collections.sort(zl, Zman.NAME_ORDER);
 * // will sort shaah 1.6, shaah GRA, sunrise, sunset
 * </pre>
 *
 * @author © Eliyahu Hershfeld 2007-2026
 * @todo Add secondary sorting. As of now the {@code Comparator}s in this class do not sort by secondary order. This means that when sorting a
 * {@link java.util.Collection} of <em>zmanim</em> and using the {@link #DATE_ORDER} {@code Comparator} will have the duration based <em>zmanim</em>
 * at the end, but they will not be sorted by duration. This should be N/A for label based sorting.
 */
export class Zman {
  /**
   * The name / label of the <em>zman</em>.
   */
  private label?: string;

  /**
   * The {@link Instant} of the <em>zman</em>
   */
  private zman?: DateTime;

  /**
   * The duration if the <em>zman</em> is  a {@link com.kosherjava.zmanim.AstronomicalCalendar#getTemporalHour() temporal hour} (or the various
   * <em>shaah zmanis</em> base times such as {@link com.kosherjava.zmanim.ZmanimCalendar#getShaahZmanisGRA()  <em>shaah Zmanis GRA</em>} or
   * {@link com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getShaahZmanis16Point1Degrees() <em>shaah Zmanis 16.1&deg;</em>}).
   */
  private duration?: Duration;

  /**
   * A longer description or explanation of a <em>zman</em>.
   */
  private description?: string;

  /**
   * The location information of the <em>zman</em>.
   */
  private geoLocation?: GeoLocation;

  /**
   * The constructor setting a {@link Instant} based <em>zman</em> and a label. In most cases you will likely want to call
   * {@link #Zman(Instant, GeoLocation, String)} that also sets the location.
   * @param instant the <code>Instant</code> of the <em>zman</em>.
   * @param label the label of the <em>zman</em> such as "<em>Sof Zman Krias Shema GRA</em>".
   * @see #Zman(Instant, GeoLocation, String)
   */
  constructor(date: DateTime, label: string);
  /**
   * The constructor setting a {@link Instant} based <em>zman</em> and a label. In most cases you will likely want to call
   * {@link #Zman(Instant, GeoLocation, String)} that also sets the geo location.
   * @param instant the <code>Instant</code> of the <em>zman</em>.
   * @param geoLocation the {@link GeoLocation} of the <em>zman</em>.
   * @param label the label of the  <em>zman</em> such as "<em>Sof Zman Krias Shema GRA</em>".
   */
  constructor(date: DateTime, geoLocation: GeoLocation, label: string);
  /**
   * The constructor setting a duration based <em>zman</em> such as
   * {@link com.kosherjava.zmanim.AstronomicalCalendar#getTemporalHour() temporal hour} (or the various <em>shaah zmanis</em> times such as
   * {@link com.kosherjava.zmanim.ZmanimCalendar#getShaahZmanisGRA() <em>shaah zmanis GRA</em>} or
   * {@link com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getShaahZmanis16Point1Degrees() <em>shaah Zmanis 16.1&deg;</em>}) and label.
   * @param duration a duration based <em>zman</em> such as ({@link com.kosherjava.zmanim.AstronomicalCalendar#getTemporalHour()}
   * @param label the label of the  <em>zman</em> such as "<em>Shaah Zmanis GRA</em>".
   * @see #Zman(Instant, String)
   */
  constructor(duration: Duration, label: string);
  constructor(dateOrDuration: DateTime | Duration, labelOrGeoLocation: string | GeoLocation, label?: string) {
    this.label = label;

    if (labelOrGeoLocation instanceof GeoLocation) {
      this.geoLocation = labelOrGeoLocation;
    } else {
      this.label = labelOrGeoLocation;
    }

    if (DateTime.isDateTime(dateOrDuration)) {
      this.zman = dateOrDuration;
    } else {
      this.duration = dateOrDuration;
    }
  }

  /**
   * The constructor setting a {@link Instant} based <em>zman</em> and a label. In most cases you will likely want to call
   * {@link #Zman(Instant, GeoLocation, String)} that also sets the location.
   * @param instant the <code>Instant</code> of the <em>zman</em>.
   * @param label the label of the <em>zman</em> such as "<em>Sof Zman Krias Shema GRA</em>".
   * @see #Zman(Instant, GeoLocation, String)
   */
  /*
    public Zman(Instant instant, String label) {
      this(instant, null, label);
    }
  */

  /**
   * The constructor setting a {@link Instant} based <em>zman</em> and a label. In most cases you will likely want to call
   * {@link #Zman(Instant, GeoLocation, String)} that also sets the geo location.
   * @param instant the <code>Instant</code> of the <em>zman</em>.
   * @param geoLocation the {@link GeoLocation} of the <em>zman</em>.
   * @param label the label of the  <em>zman</em> such as "<em>Sof Zman Krias Shema GRA</em>".
   */
  /*
    public Zman(Instant instant, GeoLocation geoLocation, String label) {
      this.zman = instant;
      this.geoLocation = geoLocation;
      this.label = label;
    }
  */

  /**
   * The constructor setting a duration based <em>zman</em> such as
   * {@link com.kosherjava.zmanim.AstronomicalCalendar#getTemporalHour() temporal hour} (or the various <em>shaah zmanis</em> times such as
   * {@link com.kosherjava.zmanim.ZmanimCalendar#getShaahZmanisGRA() <em>shaah zmanis GRA</em>} or
   * {@link com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getShaahZmanis16Point1Degrees() <em>shaah Zmanis 16.1&deg;</em>}) and label.
   * @param duration a duration based <em>zman</em> such as ({@link com.kosherjava.zmanim.AstronomicalCalendar#getTemporalHour()}
   * @param label the label of the  <em>zman</em> such as "<em>Shaah Zmanis GRA</em>".
   * @see #Zman(Instant, String)
   */
  /*
    public Zman(Duration duration, String label) {
      this.label = label;
      this.duration = duration;
    }
  */

  /**
   * Returns the {@code Instant} based <em>zman</em>.
   * @return the <code>Instant</code> of the <em>zman</em>.
   * @see #setZman(Instant)
   */
  public getZman(): DateTime | undefined {
    return this.zman;
  }

  /**
   * Sets a {@code Instant} based <em>zman</em>.
   * @param instant an {@code Instant} based <em>zman</em>
   * @see #getZman()
   */
  public setZman(dateTime: DateTime): void {
    this.zman = dateTime;
  }

  /**
   * Returns the {link TimeZone} of the <em>zman</em>.
   * @return the time zone
   */
  public getGeoLocation(): GeoLocation | undefined {
    return this.geoLocation;
  }

  /**
   * Sets the {@code GeoLocation} of the <em>zman</em>.
   * @param geoLocation the {@code GeoLocation}  of the <em>zman</em>.
   */
  public setGeoLocation(geoLocation: GeoLocation): void {
    this.geoLocation = geoLocation;
  }

  /**
   * Returns a duration based <em>zman</em> such as {@link com.kosherjava.zmanim.AstronomicalCalendar#getTemporalHour() temporal hour}
   * (or the various <em>shaah zmanis</em> times such as {@link com.kosherjava.zmanim.ZmanimCalendar#getShaahZmanisGRA() <em>shaah zmanis GRA</em>}
   * or {@link com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getShaahZmanis16Point1Degrees() <em>shaah zmanis 16.1&deg;</em>}).
   * @return the duration based <em>zman</em>.
   * @see #setDuration(Duration)
   */
  public getDuration(): Duration | undefined {
    return this.duration;
  }

  /**
   *  Sets a duration based <em>zman</em> such as {@link com.kosherjava.zmanim.AstronomicalCalendar#getTemporalHour() temporal hour}
   * (or the various <em>shaah zmanis</em> times as {@link com.kosherjava.zmanim.ZmanimCalendar#getShaahZmanisGRA() <em>shaah zmanis GRA</em>} or
   * {@link com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getShaahZmanis16Point1Degrees() <em>shaah zmanis 16.1&deg;</em>}).
   * @param duration duration based <em>zman</em> such as {@link com.kosherjava.zmanim.AstronomicalCalendar#getTemporalHour()}.
   * @see #getDuration()
   */
  public setDuration(duration: Duration): void {
    this.duration = duration;
  }

  /**
   * Returns the name / label of the <em>zman</em> such as "<em>Sof Zman Krias Shema GRA</em>". There are no automatically set labels
   * and you must set them using {@link #setLabel(String)}.
   * @return the name/label of the <em>zman</em>.
   * @see #setLabel(String)
   */
  public getLabel(): string | undefined {
    return this.label;
  }

  /**
   * Sets the name / label of the <em>zman</em> such as "<em>Sof Zman Krias Shema GRA</em>".
   * @param label the name / label to set for the <em>zman</em>.
   * @see #getLabel()
   */
  public setLabel(label: string): void {
    this.label = label;
  }

  /**
   * Returns the longer description or explanation of a <em>zman</em>. There is no default value for this and it must be set using
   * {@link #setDescription(String)}
   * @return the description or explanation of a <em>zman</em>.
   * @see #setDescription(String)
   */
  public getDescription(): string | undefined {
    return this.description;
  }

  /**
   * Sets the longer description or explanation of a <em>zman</em>.
   * @param description the <em>zman</em> description to set.
   * @see #getDescription()
   */
  public setDescription(description: string): void {
    this.description = description;
  }

  /**
   * A {@link Comparator} that will compare and sort <em>zmanim</em> by date/time order. Compares its two arguments by the zman's date/time
   * order. Returns a negative integer, zero, or a positive integer as the first argument is less than, equal to, or greater
   * than the second.
   * Please note that this class will handle cases where either the {@code Zman} is a null or {@link #getZman()} returns a null.
   */
  static compareDateOrder(zman1: Zman | null, zman2: Zman | null): 0 | -1 | 1 {
    // Java: Comparator.nullsLast(...)
    if (zman1 === null) return zman2 === null ? 0 : 1;
    if (zman2 === null) return -1;

    const zman1Instant = zman1.getZman();
    const zman2Instant = zman2.getZman();

    if (zman1Instant && zman2Instant) return IntegerUtils.compare(zman1Instant.toMillis(), zman2Instant.toMillis());
    if (zman1Instant) return -1;
    if (zman2Instant) return 1;

    if (zman1.getDuration() && zman2.getDuration()) {
      return DurationUtils.compare(zman1.getDuration()!, zman2.getDuration()!);
    }
    if (zman1.getDuration()) return -1;
    if (zman2.getDuration()) return 1;

    return 0;
  }

  /**
   * A {@link Comparator} that will compare and sort zmanim by zmanim label order. Compares its two arguments by the zmanim label
   * name order. Returns a negative integer, zero, or a positive integer as the first argument is less than, equal to, or greater
   * than the second.
   * Please note that this class will sort cases where either the {@code Zman} is a null or {@link #label} returns a null
   * as empty {@code String}s.
   */
  static compareNameOrder(zman1: Zman | null, zman2: Zman | null): number {
    // Java: Comparator.nullsFirst(...) around the whole comparator.
    if (zman1 === null) return zman2 === null ? 0 : -1;
    if (zman2 === null) return 1;

    // Java: Comparator.comparing(Zman::getLabel, Comparator.nullsFirst(Comparator.naturalOrder())), so a missing
    // label sorts before every label, including the empty string.
    const label1: string | null | undefined = zman1.getLabel();
    const label2: string | null | undefined = zman2.getLabel();
    if (label1 == null) return label2 == null ? 0 : -1;
    if (label2 == null) return 1;
    return StringUtils.compareTo(label1, label2);
  }

  /**
   * A {@link Comparator} that will compare and sort duration based <em>zmanim</em>  such as
   * {@link com.kosherjava.zmanim.AstronomicalCalendar#getTemporalHour() temporal hour} (or the various <em>shaah zmanis</em> times
   * such as <em>{@link com.kosherjava.zmanim.ZmanimCalendar#getShaahZmanisGRA() shaah zmanis GRA}</em> or
   * {@link com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getShaahZmanis16Point1Degrees() <em>shaah zmanis 16.1&deg;</em>}).
   * Returns a negative integer, zero, or a positive integer as the first argument is less than, equal to, or greater than the second.
   * Please note that this class will sort cases where {@code Zman} is a null.
   */
  static compareDurationOrder(zman1: Zman | null, zman2: Zman | null): 0 | -1 | 1 {
    // Java: Comparator.nullsLast(...)
    if (zman1 === null) return zman2 === null ? 0 : 1;
    if (zman2 === null) return -1;

    if (zman1.getDuration() && zman2.getDuration()) {
      return DurationUtils.compare(zman1.getDuration()!, zman2.getDuration()!);
    }
    if (zman1.getDuration()) return -1;
    if (zman2.getDuration()) return 1;

    const zman1Instant = zman1.getZman();
    const zman2Instant = zman2.getZman();

    if (zman1Instant && zman2Instant) return IntegerUtils.compare(zman1Instant.toMillis(), zman2Instant.toMillis());
    if (zman1Instant) return -1;
    if (zman2Instant) return 1;

    return 0;
  }

  /**
   * A method that returns an XML formatted <code>String</code> representing the serialized <code>Object</code>. Very
   * similar to the toString method but the return value is in an xml format. The format currently used (subject to
   * change) is:
   *
   * <pre>
   * &lt;Zman&gt;
   *  &lt;Label&gt;Sof Zman Krias Shema GRA&lt;/Label&gt;
   *  &lt;Zman&gt;1969-02-08T09:37:56.820&lt;/Zman&gt;
   *  &lt;TimeZone&gt;
   *    &lt;TimezoneName&gt;America/Montreal&lt;/TimezoneName&gt;
   *    &lt;TimeZoneDisplayName&gt;Eastern Standard Time&lt;/TimeZoneDisplayName&gt;
   *    &lt;TimezoneGMTOffset&gt;-5&lt;/TimezoneGMTOffset&gt;
   *    &lt;TimezoneDSTOffset&gt;1&lt;/TimezoneDSTOffset&gt;
   *  &lt;/TimeZone&gt;
   *  &lt;Duration&gt;0&lt;/Duration&gt;
   *  &lt;Description&gt;Sof Zman Krias Shema GRA is 3 sha'os zmaniyos calculated from sunrise to sunset.&lt;/Description&gt;
   * &lt;/Zman&gt;
   * </pre>
   * @return The XML formatted <code>String</code>.
   * @deprecated
   */
  // eslint-disable-next-line class-methods-use-this
  public toXML(): void {
    throw new UnsupportedError('This method is not supported.');
  }

  toString(): string {
    // Java's StringBuilder.append() prints a missing value as "null". Java's Instant.toString() is ISO-8601 in UTC
    // with a "Z" suffix, and leaves out the fraction when it is zero.
    return (`\nLabel:\t${this.label ?? 'null'}`)
        .concat(`\nZman:\t${this.zman?.toUTC().toISO({ suppressMilliseconds: true }) ?? 'null'}`)
        .concat(`\nGeoLocation:\t${this.getGeoLocation()?.toString().replace(/\n/g, '\n\t') ?? 'null'}`)
        .concat(`\nDuration:\t${this.duration ? DurationUtils.toString(this.duration) : 'null'}`)
        .concat(`\nDescription:\t${this.description ?? 'null'}`);
  }
}

/*
 * These narrow a `Zman` to one whose optional member is known to be set, so callers don't have to assert on
 * every read. Two details of the intersection matter, and both are easy to undo by accident:
 *
 * 1. They intersect on the *accessor*, not the backing field. `zman` and `duration` are private, and
 *    TypeScript collapses an intersection to `never` when a private property appears in more than one
 *    constituent — `Zman & { zman: DateTime }` is `never`.
 * 2. The narrowing constituent comes *first*. Intersecting two methods of the same name produces an overload
 *    set rather than an intersected return type, and a call resolves against the first matching signature.
 *    With `Zman` first, `getZman()` resolves to Zman's own `DateTime | undefined` and the narrowing is inert.
 */
export type ZmanWithZmanDate = { getZman(): DateTime } & Zman;
export type ZmanWithDuration = { getDuration(): Duration } & Zman;
