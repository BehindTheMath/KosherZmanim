import { DateTime, Duration, FixedOffsetZone } from 'luxon';

import { DurationUtils, Utils } from './polyfills/Utils.ts';
import type { ValueOf } from './polyfills/Utils.ts';
import { GeoLocation } from './util/GeoLocation.ts';
import { AstronomicalCalculator } from './util/AstronomicalCalculator.ts';
import { NOAACalculator } from './util/NOAACalculator.ts';
import { IllegalArgumentException, UnsupportedError } from './polyfills/errors.ts';

/**
 * A Java calendar that calculates astronomical times such as {@link #getSunrise() sunrise}, {@link #getSunset() sunset} and twilight
 * times. This class contains a {@link #getLocalDate() LocalDate} and can therefore use the standard calendar functionality to change
 * dates etc. The calculation engine used to calculate the astronomical times can be changed to a different implementation by
 * implementing the abstract {@link AstronomicalCalculator} which is configured via
 * {@link #setAstronomicalCalculator(AstronomicalCalculator)}. A number of different calculation engine implementations are included
 * in the util package.
 * <b>Note:</b> There are times when the algorithms can't calculate proper values for sunrise, sunset and twilight. This is usually
 * caused by trying to calculate times for areas either very far North or South, where sunrise / sunset never happen on that date.
 * This is common when calculating deep twilight angles at high northern latitudes, such as London. The sun never reaches this dip at
 * certain times of the year. When the calculations encounter this condition a {@code null} will be returned when a {@link
 * java.time.Instant} or {@link java.time.Duration} is expected. The reason that {@code Exception}s are not thrown in these cases is
 * because the lack of a rise/set or twilight is not an exception, but an expected condition in many parts of the world.
 * <p>
 * Here is a simple example of how to use the API to calculate sunrise.
 * First create the AstronomicalCalendar for the location you would like to calculate sunrise or sunset times for:
 *
 * {@snippet lang='java' :
 * String locationName = &quot;Lakewood, NJ&quot;;
 * double latitude = 40.0828; // Lakewood, NJ
 * double longitude = -74.2094; // Lakewood, NJ
 * double elevation = 20; // optional elevation correction in Meters
 * // @link region="target_zone_link" substring="getAvailableZoneIds()" target="java.time.ZoneId#getAvailableZoneIds()"
 * ZoneId zoneId = ZoneId.of("America/New_York"); // set the zoneId to a valid ZoneId listed in getAvailableZoneIds()
 * // @end
 * GeoLocation location = new GeoLocation(locationName, latitude, longitude, elevation, zoneId);
 * AstronomicalCalendar ac = new AstronomicalCalendar(location);
 * }
 *
 * To get the time of sunrise, first set the date you want (if not set, the date will default to today):
 *
 * {@snippet lang='java' :
 * LocalDate localDate = LocalDate.of(1969, Month.FEBRUARY, 8);
 * ac.setLocalDate(localDate);
 * Instant sunrise = ac.getSunrise();
 * }
 *
 * @author © Eliyahu Hershfeld 2004 - 2026
 */
export class AstronomicalCalendar {
  /**
   * 90° below the vertical. Used as a basis for most calculations since the location of the sun is 90° below the horizon
   * at sunrise and sunset.
   * <b>Note </b>: it is important to note that for sunrise and sunset the {@link AstronomicalCalculator#adjustZenith(double,
   * double, LocalDate) adjusted zenith} is required to account for the radius of the sun and refraction. The adjusted zenith should
   * not be used for calculations above or below 90° since they are usually calculated as an offset to 90°.
   */
  public static readonly GEOMETRIC_ZENITH: number = 90;

  /** Sun's zenith at civil twilight (96°). */
  public static readonly CIVIL_ZENITH: number = 96;

  /** Sun's zenith at nautical twilight (102°). */
  public static readonly NAUTICAL_ZENITH: number = 102;

  /** Sun's zenith at astronomical twilight (108°). */
  public static readonly ASTRONOMICAL_ZENITH: number = 108;

  /** constant for milliseconds in a minute (60 thousand / 60,000) */
  public static readonly MINUTE_MILLIS: number = 60 * 1000;

  /** constant for milliseconds in an hour (3.6 million / 3,600,000) */
  public static readonly HOUR_MILLIS: number = AstronomicalCalendar.MINUTE_MILLIS * 60;

  /**
   * The {@code LocalDate} encapsulated by this class to track the current date used by the class
   */
  private localDate!: DateTime;

  /**
   * the {@link GeoLocation} used for calculations.
   */
  private geoLocation!: GeoLocation;

  /**
   * the internal {@link AstronomicalCalculator} used for calculating solar based times.
   */
  private astronomicalCalculator!: AstronomicalCalculator;

  /**
   * The getSunrise method returns a {@code Instant} representing the {@link AstronomicalCalculator
   * #getElevationAdjustment(double) elevation adjusted} sunrise time. The zenith used for the calculation uses {@link
   * #GEOMETRIC_ZENITH geometric zenith} of 90° plus {@link AstronomicalCalculator#getElevationAdjustment(double)}. This is
   * adjusted by the {@link AstronomicalCalculator} to add approximately 50/60 of a degree to account for 34 arcminutes of
   * refraction and 16 arcminutes for the sun's radius for a total of {@link AstronomicalCalculator#adjustZenith 90.83333°}.
   * See documentation for the specific implementation of the {@link AstronomicalCalculator} that you are using.
   *
   * @return the {@code Instant} representing the exact sunrise time. If the calculation can't be computed such as in the
   *         Arctic Circle where there is at least one day a year where the sun does not rise, and one where it does not set, a
   *         {@code null} will be returned. See detailed explanation on top of the page.
   * @see AstronomicalCalculator#adjustZenith(double, double, LocalDate)
   * @see #getSeaLevelSunrise()
   * @see #getUTCSunrise(double)
   */
  public getSunrise(): DateTime | null {
    const sunrise: number = this.getUTCSunrise(AstronomicalCalendar.GEOMETRIC_ZENITH);
    if (Number.isNaN(sunrise)) return null;
    return this.getInstantFromTime(sunrise, AstronomicalCalendar.SolarEvent.SUNRISE);
  }

  /**
   * A method that returns the sunrise without {@link AstronomicalCalculator#getElevationAdjustment(double) elevation
   * adjustment}. Non-sunrise and sunset calculations such as dawn and dusk, depend on the amount of visible light,
   * something that is not affected by elevation. This method returns sunrise calculated at sea level. This forms the
   * base for dawn calculations that are calculated as a dip below the horizon before sunrise.
   *
   * @return the {@code Instant} representing the exact sea-level sunrise time. If the calculation can't be computed
   *         such as in the Arctic Circle where there is at least one day a year where the sun does not rise, and one
   *         where it does not set, a {@code null} will be returned. See detailed explanation on top of the page.
   * @see #getSunrise()
   * @see #getUTCSeaLevelSunrise(double)
   * @see #getSeaLevelSunset()
   */
  public getSeaLevelSunrise(): DateTime | null {
    const sunrise: number = this.getUTCSeaLevelSunrise(AstronomicalCalendar.GEOMETRIC_ZENITH);
    if (Number.isNaN(sunrise)) return null;
    return this.getInstantFromTime(sunrise, AstronomicalCalendar.SolarEvent.SUNRISE);
  }

  /**
   * A method that returns the beginning of <a href="https://en.wikipedia.org/wiki/Twilight#Civil_twilight">civil twilight</a>
   * (dawn) using a zenith of {@link #CIVIL_ZENITH 96°}.
   *
   * @return The {@code Instant} of the beginning of civil twilight using a zenith of 96°. If the calculation
   *         can't be computed, {@code null} will be returned. See detailed explanation on top of the page.
   */
  public getBeginCivilTwilight(): DateTime | null {
    return this.getSunriseOffsetByDegrees(AstronomicalCalendar.CIVIL_ZENITH);
  }

  /**
   * A method that returns the beginning of <a href="https://en.wikipedia.org/wiki/Twilight#Nautical_twilight">nautical twilight</a>
   * using a zenith of {@link #NAUTICAL_ZENITH 102°}.
   *
   * @return The {@code Instant} of the beginning of nautical twilight using a zenith of 102°. If the calculation
   *         can't be computed {@code null} will be returned. See detailed explanation on top of the page.
   */
  public getBeginNauticalTwilight(): DateTime | null {
    return this.getSunriseOffsetByDegrees(AstronomicalCalendar.NAUTICAL_ZENITH);
  }

  /**
   * A method that returns the beginning of <a href="https://en.wikipedia.org/wiki/Twilight#Astronomical_twilight">astronomical
   * twilight</a> using a zenith of {@link #ASTRONOMICAL_ZENITH 108°}.
   *
   * @return The {@code Instant} of the beginning of astronomical twilight using a zenith of 108°. If the calculation
   *         can't be computed, {@code null} will be returned. See detailed explanation on top of the page.
   */
  public getBeginAstronomicalTwilight(): DateTime | null {
    return this.getSunriseOffsetByDegrees(AstronomicalCalendar.ASTRONOMICAL_ZENITH);
  }

  /**
   * The getSunset method returns an {@code Instant} representing the
   * {@link AstronomicalCalculator#getElevationAdjustment(double) elevation adjusted} sunset time. The zenith used for the
   * calculation uses {@link #GEOMETRIC_ZENITH geometric zenith} of 90° plus {@link AstronomicalCalculator
   * #getElevationAdjustment(double)}. This is adjusted by the {@link AstronomicalCalculator} to add approximately 50/60 of a
   * degree to account for 34 arcminutes of refraction and 16 arcminutes for the sun's radius for a total of {@link
   * AstronomicalCalculator#adjustZenith(double, double, LocalDate) 90.83333°}. See documentation for the specific implementation of the
   * {@link AstronomicalCalculator} that you are using.
   * Note: In certain cases the calculates sunset will occur before sunrise. This will typically happen when a time zone other than
   * the local timezone is used (calculating Los Angeles sunset using a GMT time zone for example). In this case the sunset date
   * will be incremented to the following date.
   * @todo update documentation for solar radius changes.
   *
   * @return the {@code Instant} representing the exact sunset time. If the calculation can't be computed such as in the Arctic
   *         Circle where there is at least one day a year where the sun does not rise, and one where it does not set, a
   *         {@code null} will be returned. See detailed explanation on top of the page.
   * @see AstronomicalCalculator#adjustZenith(double, double, LocalDate)
   * @see #getSeaLevelSunset()
   * @see #getUTCSunset(double)
   */
  public getSunset(): DateTime | null {
    const sunset: number = this.getUTCSunset(AstronomicalCalendar.GEOMETRIC_ZENITH);
    if (Number.isNaN(sunset)) return null;
    return this.getInstantFromTime(sunset, AstronomicalCalendar.SolarEvent.SUNSET);
  }

  /**
   * A method that returns the sunset without {@link AstronomicalCalculator#getElevationAdjustment(double) elevation adjustment}.
   * Non-sunrise and sunset calculations such as dawn and dusk, depend on the amount of visible light, something that is not
   * affected by elevation. This method returns sunset calculated at sea level. This forms the base for dusk calculations that are
   * calculated as a dip below the horizon after sunset.
   *
   * @return the {@code Instant} representing the exact sea-level sunset time. If the calculation can't be computed
   *         such as in the Arctic Circle where there is at least one day a year where the sun does not rise, and one
   *         where it does not set, a {@code null} will be returned. See detailed explanation on top of the page.
   * @see #getSunset()
   * @see #getUTCSeaLevelSunset(double)
   */
  public getSeaLevelSunset(): DateTime | null {
    const sunset: number = this.getUTCSeaLevelSunset(AstronomicalCalendar.GEOMETRIC_ZENITH);
    if (Number.isNaN(sunset)) return null;
    return this.getInstantFromTime(sunset, AstronomicalCalendar.SolarEvent.SUNSET);
  }

  /**
   * A method that returns the end of <a href="https://en.wikipedia.org/wiki/Twilight#Civil_twilight">civil twilight</a>
   * using a zenith of {@link #CIVIL_ZENITH 96°}.
   *
   * @return The {@code Instant} of the end of civil twilight using a zenith of {@link #CIVIL_ZENITH 96°}. If the
   *         calculation can't be computed, {@code null} will be returned. See detailed explanation on top of the page.
   */
  public getEndCivilTwilight(): DateTime | null {
    return this.getSunsetOffsetByDegrees(AstronomicalCalendar.CIVIL_ZENITH);
  }

  /**
   * A method that returns the end of nautical twilight using a zenith of {@link #NAUTICAL_ZENITH 102°}.
   *
   * @return The {@code Instant} of the end of nautical twilight using a zenith of {@link #NAUTICAL_ZENITH 102°}. If the
   *         calculation can't be computed, {@code null} will be returned. See detailed explanation on top of the page.
   */
  public getEndNauticalTwilight(): DateTime | null {
    return this.getSunsetOffsetByDegrees(AstronomicalCalendar.NAUTICAL_ZENITH);
  }

  /**
   * A method that returns the end of astronomical twilight using a zenith of {@link #ASTRONOMICAL_ZENITH 108°}.
   *
   * @return the {@code Instant} of the end of astronomical twilight using a zenith of {@link #ASTRONOMICAL_ZENITH 108°}. If
   *         the calculation can't be computed, {@code null} will be returned. See detailed explanation on top of the page.
   */
  public getEndAstronomicalTwilight(): DateTime | null {
    return this.getSunsetOffsetByDegrees(AstronomicalCalendar.ASTRONOMICAL_ZENITH);
  }

  /**
   * A utility method that returns an {@code Instant} offset by the offset time passed in. Please note that the level of light
   * during twilight is not affected by elevation, so if this is being used to calculate an offset before sunrise or after sunset
   * with the intent of getting a rough "level of light" calculation, the sunrise or sunset time passed to this method should be
   * sea level sunrise and sunset.
   *
   * @param time the start time
   * @param offset the {@code Duration} of the offset to add to the time.
   * @return the {@link java.time.Instant} with the offset of the {@code Duration} added to it
   */
  public static getTimeOffset(time: DateTime, offset: Duration): DateTime;
  public static getTimeOffset(time: DateTime | null, offset: Duration | null): DateTime | null;
  public static getTimeOffset(time: DateTime | null, offset: Duration | null): DateTime | null {
    if (time === null || offset === null) return null;

    return time.plus(offset);
  }

  /**
   * A utility method that returns the time of an offset by degrees below or above the horizon of {@link #getSunrise() sunrise}.
   * Note that the degree offset is from the vertical, so for a calculation of 14° before sunrise, an offset of 14
   * + {@link #GEOMETRIC_ZENITH} = 104 would have to be passed as a parameter.
   *
   * @param offsetZenith the degrees before {@link #getSunrise()} to use in the calculation. For time after sunrise use negative
   *         numbers. Note that the degree offset is from the vertical, so for a calculation of 14° before sunrise, an offset
   *         of 14 + {@link #GEOMETRIC_ZENITH} = 104 would have to be passed as a parameter.
   * @return The {@link java.time.Instant} of the offset after (or before) {@link #getSunrise()}. If the calculation
   *         can't be computed such as in the Arctic Circle where there is at least one day a year where the sun does
   *         not rise, and one where it does not set, a {@code null} will be returned. See detailed explanation
   *         on top of the page.
   */
  public getSunriseOffsetByDegrees(offsetZenith: number): DateTime | null {
    const dawn: number = this.getUTCSunrise(offsetZenith);
    return Number.isNaN(dawn)
        ? null
        : this.getInstantFromTime(dawn, AstronomicalCalendar.SolarEvent.SUNRISE);
  }

  /**
   * A utility method that returns the time of an offset by degrees below or above the horizon of {@link #getSunset()
   * sunset}. Note that the degree offset is from the vertical, so for a calculation of 14° after sunset, an offset of 14 +
   * {@link #GEOMETRIC_ZENITH} = 104 would have to be passed as a parameter.
   *
   * @param offsetZenith the degrees after {@link #getSunset()} to use in the calculation. For time before sunset use negative
   *         numbers. Note that the degree offset is from the vertical, so for a calculation of 14° after sunset, an offset
   *         of 14 + {@link #GEOMETRIC_ZENITH} = 104 would have to be passed as a parameter.
   * @return The {@link java.time.Instant} of the offset after (or before) {@link #getSunset()}. If the calculation
   *         can't be computed such as in the Arctic Circle where there is at least one day a year where the sun does not rise, and
   *         and one where it does not set, a {@code null} will be returned. See detailed explanation on top of the page.
   */
  public getSunsetOffsetByDegrees(offsetZenith: number): DateTime | null {
    const sunset: number = this.getUTCSunset(offsetZenith);
    return Number.isNaN(sunset)
        ? null
        : this.getInstantFromTime(sunset, AstronomicalCalendar.SolarEvent.SUNSET);
  }

  /**
   * Default constructor will set a default {@link GeoLocation#GeoLocation()}, a default {@link AstronomicalCalculator#getDefault()
   * AstronomicalCalculator} and default the {@code LocalDate} to the current date.
   */
  /*
  constructor() {
      this(new GeoLocation());
  }
  */

  /**
   * A constructor that takes in <a href="https://en.wikipedia.org/wiki/Geolocation">geolocation</a> information as a parameter.
   * The default {@link AstronomicalCalculator#getDefault() AstronomicalCalculator} used for solar calculations is the more
   * accurate {@link com.kosherjava.zmanim.util.NOAACalculator}.
   *
   * @param geoLocation The location information used for calculating astronomical solar times.
   * @see setAstronomicalCalculator(AstronomicalCalculator) for changing the calculator class.
   */
  constructor(geoLocation: GeoLocation = new GeoLocation()) {
    this.setLocalDate(DateTime.fromObject({ zone: geoLocation.getZoneId() }));
    this.setGeoLocation(geoLocation); // duplicate call
    this.setAstronomicalCalculator(new NOAACalculator());
  }

  /**
   * A method that returns the sunrise in UTC time without correction for time zone offset from GMT and without using daylight
   * savings time.
   *
   * @param zenith the degrees below the horizon. For time after sunrise use negative numbers.
   * @return The time in the format: 18.75 for 18:45:00 UTC/GMT. If the calculation can't be computed such as in the
   *         Arctic Circle where there is at least one day a year where the sun does not rise, and one where it does
   *         not set, {@link Double#NaN} will be returned. See detailed explanation on top of the page.
   */
  public getUTCSunrise(zenith: number): number {
    return this.getAstronomicalCalculator()
        .getCachedUTCSunrise(this.getAdjustedLocalDate(), this.getGeoLocation(), zenith, true);
  }

  /**
   * A method that returns the sunrise in UTC time without correction for time zone offset from GMT and without using
   * daylight savings time. Non-sunrise and sunset calculations such as dawn and dusk, depend on the amount of visible
   * light, something that is not affected by elevation. This method returns UTC sunrise calculated at sea level. This
   * forms the base for dawn calculations that are calculated as a dip below the horizon before sunrise.
   *
   * @param zenith the degrees below the horizon. For time after sunrise use negative numbers.
   * @return The time in the format: 18.75 for 18:45:00 UTC/GMT. If the calculation can't be computed such as in the
   *         Arctic Circle where there is at least one day a year where the sun does not rise, and one where it does
   *         not set, {@link Double#NaN} will be returned. See detailed explanation on top of the page.
   * @see #getUTCSunrise(double)
   * @see #getUTCSeaLevelSunset(double)
   */
  public getUTCSeaLevelSunrise(zenith: number): number {
    return this.getAstronomicalCalculator()
        .getCachedUTCSunrise(this.getAdjustedLocalDate(), this.getGeoLocation(), zenith, false);
  }

  /**
   * A method that returns the sunset in UTC time without correction for time zone offset from GMT and without using
   * daylight savings time.
   *
   * @param zenith the degrees below the horizon. For time after sunset use negative numbers.
   * @return The time in the format: 18.75 for 18:45:00 UTC/GMT. If the calculation can't be computed such as in the
   *         Arctic Circle where there is at least one day a year where the sun does not rise, and one where it does
   *         not set, {@link Double#NaN} will be returned. See detailed explanation on top of the page.
   * @see #getUTCSeaLevelSunset(double)
   */
  public getUTCSunset(zenith: number): number {
    return this.getAstronomicalCalculator()
        .getCachedUTCSunset(this.getAdjustedLocalDate(), this.getGeoLocation(), zenith, true);
  }

  /**
   * A method that returns the sunset in UTC time without correction for elevation, time zone offset from GMT and without using
   * daylight savings time. Non-sunrise and sunset calculations such as dawn and dusk, depend on the amount of visible light,
   * something that is not affected by elevation. This method returns UTC sunset calculated at sea level. This forms the base for
   * dusk calculations that are calculated as a dip below the horizon after sunset.
   *
   * @param zenith the degrees below the horizon. For time before sunset use negative numbers.
   * @return The time in the format: 18.75 for 18:45:00 UTC/GMT. If the calculation can't be computed such as in the
   *         Arctic Circle where there is at least one day a year where the sun does not rise, and one where it does
   *         not set, {@link Double#NaN} will be returned. See detailed explanation on top of the page.
   * @see #getUTCSunset(double)
   * @see #getUTCSeaLevelSunrise(double)
   */
  public getUTCSeaLevelSunset(zenith: number): number {
    return this.getAstronomicalCalculator()
        .getCachedUTCSunset(this.getAdjustedLocalDate(), this.getGeoLocation(), zenith, false);
  }

  /**
   * A method that returns a sea-level based temporal (solar) hour. The day from {@link #getSeaLevelSunrise() sea-level sunrise} to
   * {@link #getSeaLevelSunset() sea-level sunset} is split into 12 equal parts with each one being a temporal hour.
   *
   * @see #getSeaLevelSunrise()
   * @see #getSeaLevelSunset()
   * @see #getTemporalHour(Instant, Instant)
   * @return the {@code Duration} of the temporal hour. If the calculation can't be computed a {@code null} will be
   *         returned. See detailed explanation on top of the page.
   */
  /*
      public getTemporalHour(): Duration | null {
          return this.getTemporalHour(this.getSeaLevelSunrise(), this.getSeaLevelSunset());
      }
  */

  /**
   * A utility method that will allow the calculation of a temporal (solar) hour based on the sunrise and sunset passed as
   * parameters to this method. An example of the use of this method would be the calculation of a elevation adjusted temporal
   * hour by passing in {@link #getSunrise() sunrise} and {@link #getSunset() sunset} as parameters.
   *
   * @param startOfDay The start of the day.
   * @param endOfDay The end of the day.
   * @return the {@code Duration} of the temporal hour. If the calculation can't be computed a {@code null} will be
   *         returned. See detailed explanation on top of the page.
   * @see #getTemporalHour()
   */
  public getTemporalHour(startOfDay: DateTime | null = this.getSeaLevelSunrise(),
                         endOfDay: DateTime | null = this.getSeaLevelSunset()): Duration | null {
    if (startOfDay === null || endOfDay === null) {
      return null;
    }
    return DurationUtils.divide(endOfDay.diff(startOfDay), 12);
  }

  /**
   * A method that returns sundial or solar noon. It occurs when the Sun is <a href=
   * "https://en.wikipedia.org/wiki/Transit_%28astronomy%29">transiting</a> the <a
   * href="https://en.wikipedia.org/wiki/Meridian_%28astronomy%29">celestial meridian</a>. The calculations used by this class
   * depend on the {@link AstronomicalCalculator} used. If this calendar instance is {@link #setAstronomicalCalculator(
   * AstronomicalCalculator)} is set to use the {@link com.kosherjava.zmanim.util.NOAACalculator} (the default) it will calculate
   * astronomical noon. If the calendar instance is  to use the {@link com.kosherjava.zmanim.util.SunTimesCalculator}, that does
   * not have code to calculate astronomical noon, the sun transit is calculated as halfway between sea level sunrise and sea level
   * sunset, which can be slightly off the real transit time due to changes in declination (the lengthening or shortening day). See
   * <a href="https://kosherjava.com/2020/07/02/definition-of-chatzos/">The Definition of Chatzos</a> for details on the proper
   * definition of solar noon / midday.
   *
   * @return the {@code Instant} representing Sun's transit. If the calculation can't be computed such as when using the {@link
   *         com.kosherjava.zmanim.util.SunTimesCalculator USNO calculator} that does not support getting solar noon for the Arctic
   *         Circle (where there is at least one day a year where the sun does not rise, and one where it does not set), a
   *         {@code null} will be returned. See detailed explanation on top of the page.
   * @see #getSunTransit(Instant, Instant)
   * @see #getTemporalHour()
   * @see com.kosherjava.zmanim.util.NOAACalculator#getUTCNoon(LocalDate, GeoLocation)
   * @see com.kosherjava.zmanim.util.SunTimesCalculator#getUTCNoon(LocalDate, GeoLocation)
   */
  /*
      public getSunTransit(): DateTime | null {
          const noon = this.getAstronomicalCalculator().getCachedUTCNoon(this.getAdjustedLocalDate(), this.getGeoLocation());
          return this.getInstantFromTime(noon, AstronomicalCalendar.SolarEvent.NOON);
      }
  */

  /**
   * A method that returns sundial or solar noon (or midnight) calculated as halfway between the times passed in. It is close to,
   * but not exactly  occurs when the Sun is <a href="https://en.wikipedia.org/wiki/Transit_%28astronomy%29">transiting</a> the
   * <a href="https://en.wikipedia.org/wiki/Meridian_%28astronomy%29">celestial meridian</a>. It will not exactly match the
   * astronomical transit, due to changes in declination (the lengthening or shortening day).
   *
   * @param startOfDay the start of day for calculating the sun's transit. This can be sea level sunrise, visual sunrise (or any
   *         arbitrary start of day) passed to this method.
   * @param endOfDay the end of day for calculating the sun's transit. This can be sea level sunset, visual sunset (or any arbitrary
   *         end of day) passed to this method.
   * @return the {@code Instant} representing Sun's transit. If the calculation can't be computed such as in the
   *         Arctic Circle where there is at least one day a year where the sun does not rise, and one where it does
   *         not set, {@code null} will be returned. See detailed explanation on top of the page.
   */
  public getSunTransit(): DateTime | null;
  public getSunTransit(startOfDay: DateTime | null, endOfDay: DateTime | null): DateTime | null;
  public getSunTransit(startOfDay?: DateTime | null, endOfDay?: DateTime | null): DateTime | null {
    if (startOfDay === undefined && endOfDay === undefined) {
      const noon = this.getAstronomicalCalculator().getCachedUTCNoon(this.getAdjustedLocalDate(), this.getGeoLocation());
      return this.getInstantFromTime(noon, AstronomicalCalendar.SolarEvent.NOON);
    }

    const temporalHour: Duration | null = this.getTemporalHour(startOfDay, endOfDay);
    if (temporalHour === null) return null;

    return AstronomicalCalendar.getTimeOffset(startOfDay as DateTime | null, DurationUtils.multiply(temporalHour, 6));
  }

  /**
   * A method that returns solar midnight as the <b>end of the day</b> (that may actually be after midnight of the  day it is
   * being calculated for). For example calculating solar midnight for February 8, will calculate it for midnight between February
   * 8 and February 9. It occurs when the Sun is <a href="https://en.wikipedia.org/wiki/Transit_%28astronomy%29">transiting</a> the
   * lower <a href="https://en.wikipedia.org/wiki/Meridian_%28astronomy%29">celestial meridian</a>, or when the sun is at it's
   * <a href="https://en.wikipedia.org/wiki/Nadir">nadir</a>. The calculations used by this class depend on the {@link
   * AstronomicalCalculator} used. If this calendar instance is {@link #setAstronomicalCalculator(AstronomicalCalculator) set} to
   * use the {@link com.kosherjava.zmanim.util.NOAACalculator} (the default) it will calculate astronomical midnight. If the
   * calendar instance is to use the {@link com.kosherjava.zmanim.util.SunTimesCalculator USNO Calculator}, that does not have code
   * to calculate astronomical noon, midnight is calculated as 12 hours after halfway between sea level sunrise and sea level sunset
   * of that day. This can be slightly off the real transit time due to changes in declination (the lengthening or shortening day).
   * See <a href="https://kosherjava.com/2020/07/02/definition-of-chatzos/">The Definition of Chatzos</a> for details on the proper
   * definition of solar noon / midday.
   *
   * @return the {@code Instant} representing Sun's lower transit at the <b>end of the current day</b>. If the calculation
   *         can't be computed such as when using the {@link com.kosherjava.zmanim.util.SunTimesCalculator USNO calculator} that does
   *         not support getting solar noon or midnight for the Arctic Circle (where there is at least one day a year where the sun
   *         does not rise, and one where it does not set), a {@code null} will be returned. This is not relevant when using the
   *         {@link com.kosherjava.zmanim.util.NOAACalculator NOAA Calculator} that is never expected to return {@code null}.
   *         See the detailed explanation on top of the page.
   * @see #getSunTransit()
   * @see com.kosherjava.zmanim.util.NOAACalculator#getUTCNoon(LocalDate, GeoLocation)
   * @see com.kosherjava.zmanim.util.SunTimesCalculator#getUTCNoon(LocalDate, GeoLocation)
   */
  public getSolarMidnight(): DateTime | null {
    const noon: number = this.getAstronomicalCalculator().getCachedUTCMidnight(this.getAdjustedLocalDate(), this.getGeoLocation());
    return this.getInstantFromTime(noon, AstronomicalCalendar.SolarEvent.MIDNIGHT);
  }

  /**
   * An {@code enum} to indicate what type of solar event is being calculated.
   */
  protected static readonly SolarEvent = {
    /** SUNRISE A solar event related to sunrise */
    SUNRISE: 0,
    /** SUNSET A solar event related to sunset */
    SUNSET: 1,
    /** NOON A solar event related to noon */
    NOON: 2,
    /** MIDNIGHT A solar event related to midnight */
    MIDNIGHT: 3,
  } as const;

  /**
   * Return the time at either an azimuth 90° (directly east) or 270° (directly west).
   *
   * @param azimuth the azimuth that you want to get the time of day for.
   * @return the time that the azimuth will be reached. There are cases where this azimuth will never be reached for the date and
   *         location, and a null will be returned in that case.
   * @see com.kosherjava.zmanim.util.AstronomicalCalculator#getTimeAtAzimuth(LocalDate, GeoLocation, double)
   * @see com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getPolarSunriseBenIshChai()
   * @see com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getPolarSunsetBenIshChai()
   * @throws IllegalArgumentException if the azimuth is not 90° or 270°.
   * @todo Once a reliable implementation to get any azimuth at any date for any latitude is implemented, make this method more
   *         generic.
   */
  public getTimeAtAzimuth90Or270(azimuth: number): DateTime | null {
    const rawAzimuth: number = this.getAstronomicalCalculator()
        .getTimeAtAzimuth(this.getAdjustedLocalDate(), this.getGeoLocation(), azimuth);
    return this.getInstantFromTime(rawAzimuth, (azimuth === 90) ? AstronomicalCalendar.SolarEvent.SUNRISE : AstronomicalCalendar.SolarEvent.SUNSET);
  }

  /**
   * A method that returns an {@code Instant} from the {@code double} passed in as a parameter.
   *
   * @param time The time to be set as the time for the {@code Instant}. The time expected is in the format: 18.75 for 6:45:00 PM.
   * @param solarEvent the type of {@link SolarEvent}
   * @return The Instant object representation of the time double
   */
  protected getInstantFromTime(time: number, solarEvent: ValueOf<typeof AstronomicalCalendar.SolarEvent>): DateTime | null {
    if (Number.isNaN(time)) {
      return null;
    }

    let date: DateTime = this.getAdjustedLocalDate();
    const localTimeHours: number = (this.getGeoLocation().getLongitude() / 15) + time;

    // The calculator gives only the UTC time of day, a number from 0 to 24. It doesn't say which UTC day the event
    // is on, so start from the calculation date and correct it.
    //
    // localTimeHours is that time in local mean time, which is UTC plus the longitude's hours. It can come out below 0 or
    // above 24, which means the event is really on the day before or the day after the date. Each event has a
    // window of local mean time that belongs to the date, and these checks move the date by a day when the event
    // falls outside it.
    //
    // - Sunrise belongs to the date from 18:00 the evening before through 18:00 of the date. After 18:00 it is
    //   really the evening before (an Arctic sunrise just after midnight, say), so go back a day. At -6:00 or
    //   earlier the UTC time wrapped around midnight, so go forward a day. For example, just west of the date line
    //   local mean time is about 12 hours behind UTC. A sunrise at noon local mean time is then 24:00 UTC, which
    //   arrives as 0:00 and reads as -12:00 local mean time.
    // - Sunset belongs from 06:00 of the date through 06:00 the next morning. Before 06:00 go forward a day. At
    //   30:00, which is 06:00 the next morning, or later the UTC time wrapped the other way, so go back a day.
    // - Solar midnight is the one after the date's noon, so one before 12:00 moves forward a day.
    // - Solar noon belongs between 0:00 and 24:00. Before 0:00 go forward a day, and after 24:00 go back a day.
    if (solarEvent === AstronomicalCalendar.SolarEvent.SUNRISE && localTimeHours > 18) {
      date = date.minus({ days: 1 });
    } else if (solarEvent === AstronomicalCalendar.SolarEvent.SUNRISE && localTimeHours <= -6) {
      date = date.plus({ days: 1 });
    } else if (solarEvent === AstronomicalCalendar.SolarEvent.SUNSET && localTimeHours < 6) {
      date = date.plus({ days: 1 });
    } else if (solarEvent === AstronomicalCalendar.SolarEvent.SUNSET && localTimeHours >= 30) {
      date = date.minus({ days: 1 });
    } else if (solarEvent === AstronomicalCalendar.SolarEvent.MIDNIGHT && localTimeHours < 12) {
      date = date.plus({ days: 1 });
    } else if (solarEvent === AstronomicalCalendar.SolarEvent.NOON) {
      if (localTimeHours < 0) {
        date = date.plus({ days: 1 });
      } else if (localTimeHours > 24) {
        date = date.minus({ days: 1 });
      }
    }

    const dateTime: DateTime = date.startOf('day').plus({ milliseconds: Math.round(time * AstronomicalCalendar.HOUR_MILLIS) });
    // The computed time is in UTC fractional hours; anchor in UTC before converting.
    return dateTime.setZone(FixedOffsetZone.utcInstance, { keepLocalTime: true });
  }

  /**
   * Returns the sun's elevation (number of degrees) below the horizon before sunrise that matches the offset minutes
   * on passed in as a parameter. For example passing in 72 minutes for a calendar set to the equinox in Jerusalem
   * returns a value close to 16.1°.
   *
   * @param minutes minutes before sunrise
   * @return the degrees below the horizon before {@link #getSeaLevelSunrise()} that match the offset in minutes passed in as a
   *         parameter. If the calculation can't be computed (no sunrise occurs on this day) a {@link Double#NaN} will be returned.
   * @deprecated This method is slow and inefficient and should NEVER be used in a loop. This method should be replaced by calls to
   *         {@link AstronomicalCalculator#getSolarElevation(Instant, GeoLocation)}. That method will efficiently return the solar
   *         elevation (the sun's position in degrees below (or above) the horizon) at the given time even in the arctic when there
   *         is no sunrise.
   * @see AstronomicalCalculator#getSolarElevation(Instant, GeoLocation)
   * @see #getSunsetSolarDipFromOffset(double)
   */
  public getSunriseSolarDipFromOffset(minutes: number): number {
    if (minutes === 0) return 0;
    if (Number.isNaN(minutes)) return NaN;

    const seaLevelSunrise: DateTime | null = this.getSeaLevelSunrise();
    if (seaLevelSunrise === null) return NaN;

    const offsetDuration: Duration = Duration.fromMillis(Math.trunc(-minutes * AstronomicalCalendar.MINUTE_MILLIS));
    const offsetByTime: DateTime = AstronomicalCalendar.getTimeOffset(seaLevelSunrise, offsetDuration);
    const offsetByTimeMilli: number = offsetByTime.toMillis();
    let degrees: number = 0.0;
    const incrementor: number = 0.0001;
    let offsetByDegrees: DateTime | null;

    do {
      if (minutes > 0) {
        degrees += incrementor;
      } else {
        degrees -= incrementor;
      }

      offsetByDegrees = this.getSunriseOffsetByDegrees(AstronomicalCalendar.GEOMETRIC_ZENITH + degrees);

      if (offsetByDegrees == null || Math.abs(degrees) > 30) return NaN;
    } while ((minutes > 0 && offsetByDegrees.toMillis() > offsetByTimeMilli)
    || (minutes < 0 && offsetByDegrees.toMillis() < offsetByTimeMilli));

    return degrees;
  }

  /**
   * Returns the sun's elevation (number of degrees) below the horizon after sunset that matches the offset minutes
   * passed in as a parameter. For example passing in 72 minutes for a date set to the equinox in Jerusalem
   * returns a value close to 16.1°.
   *
   * @param minutes minutes after sunset
   * @return the degrees below the horizon after sunset that match the offset in minutes passed it as a parameter. If the
   *         calculation can't be computed (no sunset occurs on this day) a {@link Double#NaN} will be returned.
   * @deprecated This method is slow and inefficient and should NEVER be used in a loop. This method should be replaced by calls to
   *         {@link AstronomicalCalculator#getSolarElevation(Instant, GeoLocation)}. That method will efficiently return the solar
   *         elevation (the sun's position in degrees below (or above) the horizon) at the given time even in the arctic when there
   *         is no sunrise.
   * @see AstronomicalCalculator#getSolarElevation(Instant, GeoLocation)
   * @see #getSunriseSolarDipFromOffset(double)
   */
  public getSunsetSolarDipFromOffset(minutes: number): number {
    if (minutes === 0) return 0;
    if (Number.isNaN(minutes)) return NaN;

    const seaLevelSunset: DateTime | null = this.getSeaLevelSunset();
    if (seaLevelSunset === null) return NaN;

    const offsetDuration: Duration = Duration.fromMillis(Math.trunc(minutes * AstronomicalCalendar.MINUTE_MILLIS));
    const offsetByTime: DateTime = AstronomicalCalendar.getTimeOffset(seaLevelSunset, offsetDuration);
    const offsetByTimeMilli: number = offsetByTime.toMillis();
    let degrees: number = 0.0;
    const incrementor: number = 0.0001;
    let offsetByDegrees: DateTime | null;

    do {
      if (minutes > 0) {
        degrees += incrementor;
      } else {
        degrees -= incrementor;
      }

      offsetByDegrees = this.getSunsetOffsetByDegrees(AstronomicalCalendar.GEOMETRIC_ZENITH + degrees);

      if (offsetByDegrees == null || Math.abs(degrees) > 30) return NaN;
    } while ((minutes > 0 && offsetByDegrees.toMillis() < offsetByTimeMilli)
    || (minutes < 0 && offsetByDegrees.toMillis() > offsetByTimeMilli));

    return degrees;
  }

  /**
   * A method that returns <a href="https://en.wikipedia.org/wiki/Local_mean_time">local mean time (LMT)</a> for a {@code LocalTime}
   * passed to this method. This time is adjusted from standard time to account for the local latitude. The 360° of the globe
   * divided by 24 calculates to 15° per hour with 4 minutes per degree, so at a longitude of 0 , 15, 30 etc... noon is at exactly
   * 12:00 PM. Lakewood, NJ, with a longitude of -74.222, is 0.7906 away from the closest multiple of 15 at -75°. This is
   * multiplied by 4 clock minutes (per degree) to yield 3 minutes and 7 seconds for a noon time of 11:56:53 AM. This method is not
   * tied to the theoretical 15° time zones, but will adjust to the actual time zone and <a href=
   * "https://en.wikipedia.org/wiki/Daylight_saving_time">Daylight saving time</a> to return LMT.
   *
   * @param localTime the local wall-clock time (such as 12:00 for noon and 00:00 for midnight) to calculate as LMT.
   * @return the {@code Instant} representing the local mean time (LMT) for the time passed in. In Lakewood, NJ, passing noon
   *         will return 11:56:50 AM.
   * @see GeoLocation#getLocalMeanTimeOffset(Instant)
   */
  public getLocalMeanTime(localTime: DateTime): DateTime {
    const localMeanTime: DateTime = DateTime.fromObject({
      year: this.getAdjustedLocalDate().year,
      month: this.getAdjustedLocalDate().month,
      day: this.getAdjustedLocalDate().day,
      hour: localTime.hour,
      minute: localTime.minute,
      second: localTime.second,
      millisecond: localTime.millisecond,
      zone: 'UTC',
    });
    const totalMillis: number = Math.trunc(this.getGeoLocation().getLongitude() * 4 * AstronomicalCalendar.MINUTE_MILLIS);
    return AstronomicalCalendar.getTimeOffset(localMeanTime, Duration.fromMillis(-totalMillis));
  }

  /**
   * Adjusts the {@code LocalDate} to deal with edge cases where the location crosses the antimeridian.
   *
   * @see GeoLocation#getAntimeridianAdjustment(Instant)
   * @return the adjusted {@code LocalDate}
   */
  protected getAdjustedLocalDate(): DateTime {
    const offset: -1 | 0 | 1 = this.getGeoLocation().getAntimeridianAdjustment(this.getMidnightLastNight());
    return offset === 0 ? this.getLocalDate() : this.getLocalDate().plus({ days: offset });
  }

  /**
   * Used by Molad based <em>zmanim</em> to determine if <em>zmanim</em> occur during the current day. This is also used as the
   * anchor for current timezone-offset calculations.
   * @return midnight at the start of the current local date in the configured {@link GeoLocation#getZoneId()}.
   */
  protected getMidnightLastNight(): DateTime {
    return this.getLocalDate().startOf('day').setZone(this.getGeoLocation().getZoneId(), { keepLocalTime: true });
  }

  /**
   * Used by Molad based <em>zmanim</em> to determine if <em>zmanim</em> occur during the current day.
   * @return following midnight
   */
  protected getMidnightTonight(): DateTime {
    return this.getLocalDate().plus({ days: 1 }).startOf('day').setZone(this.getGeoLocation().getZoneId(), { keepLocalTime: true });
  }

  /**
   * Returns an XML formatted representation of the class using the default output of the
   *         {@link com.kosherjava.zmanim.util.ZmanimFormatter#toXML(AstronomicalCalendar) toXML} method.
   * @see ZmanimFormatter#toXML(AstronomicalCalendar)
   * @see java.lang.Object#toString()
   * @deprecated (This depends on a circular dependency).
   */
  // eslint-disable-next-line class-methods-use-this
  public toString(): void {
    throw new UnsupportedError('This method is unsupported, due to the fact that it depends on a circular dependency.');
  }

  /**
   * Returns a JSON formatted representation of the class using the default output of the
   *         {@link com.kosherjava.zmanim.util.ZmanimFormatter#toJSON(AstronomicalCalendar) toJSON} method.
   * @see ZmanimFormatter#toJSON(AstronomicalCalendar)
   * @see java.lang.Object#toString()
   * @deprecated  This depends on a circular dependency. Use <pre>ZmanimFormatter.toJSON(astronomicalCalendar)</pre> instead.
   */
  // eslint-disable-next-line class-methods-use-this
  public toJSON(): void {
    throw new UnsupportedError('This method is unsupported, due to the fact that it depends on a circular dependency. Use `ZmanimFormatter.toJSON(astronomicalCalendar)` instead.');
  }

  /**
   * {@inheritDoc}
   * <p>
   * Two {@code AstronomicalCalendar} instances are considered equal if their {@link #getLocalDate()}, {@link #getGeoLocation()}
   * and {@link #getAstronomicalCalculator()} values are identical.
   *
   * @param object the reference object with which to compare
   * @return {@inheritDoc}
   */
  public equals(object: object): boolean {
    if (this === object) {
      return true;
    }
    if (object === null || object === undefined || Object.getPrototypeOf(this) !== Object.getPrototypeOf(object)) {
      return false;
    }
    const aCal: AstronomicalCalendar = object as AstronomicalCalendar;
    return this.getLocalDate().valueOf() === aCal.getLocalDate().valueOf()
        && this.getGeoLocation().equals(aCal.getGeoLocation())
        && this.getAstronomicalCalculator().equals(aCal.getAstronomicalCalculator());
  }

  /**
   * A method that returns the currently set {@link GeoLocation} which contains location information used for the
   * astronomical calculations.
   *
   * @return Returns the geoLocation.
   */
  public getGeoLocation(): GeoLocation {
    return this.geoLocation;
  }

  /**
   * Sets the {@link GeoLocation} {@code Object} to be used for astronomical calculations.
   *
   * @param geoLocation The geoLocation to set.
   * @todo Possibly adjust for horizon elevation. It may be smart to just have the calculator check the GeoLocation
   *       though it doesn't really belong there.
   */
  public setGeoLocation(geoLocation: GeoLocation): void {
    this.geoLocation = geoLocation;
  }

  /**
   * A method that returns the currently set AstronomicalCalculator.
   *
   * @return Returns the astronomicalCalculator.
   * @see #setAstronomicalCalculator(AstronomicalCalculator)
   */
  public getAstronomicalCalculator(): AstronomicalCalculator {
    return this.astronomicalCalculator;
  }

  /**
   * A method to set the {@link AstronomicalCalculator} used for astronomical calculations. The Zmanim package ships
   * with a number of different implementations of the {@code abstract} {@link AstronomicalCalculator} based on
   * different algorithms, including the default {@link com.kosherjava.zmanim.util.NOAACalculator} based on <a href=
   * "https://noaa.gov">NOAA's</a> implementation of Jean Meeus's algorithms as well as {@link
   * com.kosherjava.zmanim.util.SunTimesCalculator} based on the <a href = "https://www.cnmoc.usff.navy.mil/usno/">US
   * Naval Observatory's</a> algorithm. This allows easy runtime switching and comparison of different algorithms.
   *
   * @param astronomicalCalculator The {@code AstronomicalCalculator} to set.
   */
  public setAstronomicalCalculator(astronomicalCalculator: AstronomicalCalculator): void {
    this.astronomicalCalculator = astronomicalCalculator;
  }

  /**
   * returns the {@code LocalDate} object encapsulated in this class.
   *
   * <em>Note:</em> the date is normalized by {@link #setLocalDate(DateTime)} to UTC midnight, so only the year,
   * month and day are meaningful; the zone and time-of-day of the {@code DateTime} that was set are not retained.
   *
   * @return Returns the {@code LocalDate}.
   */
  public getLocalDate(): DateTime {
    return this.localDate;
  }

  /**
   * Sets the {@code LocalDate}  object for use in this class.
   *
   * <em>Note:</em> Luxon has no zoneless <code>LocalDate</code> equivalent, so only the year, month and day of the
   * {@link DateTime} passed in are kept; they are stored as UTC midnight, the same convention {@link
   * JewishDate#getLocalDate()} uses. The date is read as it reads in its own zone, so a {@code DateTime} in the
   * location's zone and one in UTC both keep the calendar day they display.
   *
   * @param localDate The {@code LocalDate} to set.
   * @throws IllegalArgumentException if the {@code DateTime} is invalid (e.g. parsed from an unparseable string).
   */
  public setLocalDate(date: DateTime): void {
    // Java's LocalDate cannot be invalid. Without this check, an unparseable date would make every zman silently
    // come out as an invalid DateTime.
    if (!DateTime.isDateTime(date) || !date.isValid) {
      const reason: string | null = DateTime.isDateTime(date) ? date.invalidExplanation ?? date.invalidReason : String(date);
      throw new IllegalArgumentException(`Invalid date: ${reason}`);
    }
    this.localDate = DateTime.utc(date.year, date.month, date.day);
  }

  /**
   * {@inheritDoc}
   *
   * @return {@inheritDoc}
   */
  public clone(): AstronomicalCalendar {
    const clone = Utils.clonePreservingPrototype(this);
    clone.setGeoLocation(this.getGeoLocation().clone()); // consider converting the GeoLocation class to be immutable to avoid the deep copy
    clone.setAstronomicalCalculator(this.getAstronomicalCalculator().clone()); // likely not needed

    return clone;
  }

  // eslint-disable-next-line class-methods-use-this
  public getClassName() {
    return 'com.kosherjava.zmanim.AstronomicalCalendar';
  }
}
