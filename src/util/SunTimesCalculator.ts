import { DateTime } from 'luxon';

import { GeoLocation } from './GeoLocation.ts';
import { AstronomicalCalculator } from './AstronomicalCalculator.ts';
import { UnsupportedError } from '../polyfills/errors.ts';

/**
 * Implementation of sunrise and sunset methods to calculate astronomical times. This calculator uses the Java algorithm
 * written by <a href="https://web.archive.org/web/20090531215353/http://www.kevinboone.com/suntimes.html">Kevin
 * Boone</a> that is based on the <a href = "https://aa.usno.navy.mil/">US Naval Observatory's</a><a
 * href="https://aa.usno.navy.mil/publications/asa">Astronomical Almanac</a> and used with his permission. Added to Kevin's
 * code is adjustment of the zenith to account for elevation. This algorithm returns the same time every year and does not
 * account for leap years. It is not as accurate as the Jean Meeus based {@link NOAACalculator} that is the default calculator
 * use by the KosherJava <em>zmanim</em> library, and is certainly not as accurate as some newer calculators such as the {@link
 * MeeusCalculator} ot the {@link SPACalculator}. It also does not have an implementation of some solar calculation methods as
 * detailed in the deprecation notes.
 *
 * @deprecated This calculator implements the legacy <em><a href=
 *         "https://www.google.com/books/edition/Almanac_for_Computers/4f8TAQAAIAAJ">Almanac for Computers</a></em> procedure of the
 *         US Naval Observatory, a deliberately simplified solar model (a single-term equation of center, fixed mean obliquity, and
 *         no nutation or aberration) that was designed for roughly one-minute accuracy on early calculators and personal computers.
 *         It is the least accurate of the calculators in this library by about an order of magnitude: in a grid study over latitudes
 *         60°S to 60°N for all of 2024, its sunrise and sunset differed from an exact ephemeris by a median of approximately 8
 *         seconds, compared with roughly 1 second for {@link NOAACalculator} and under 1 second for {@link MeeusCalculator} and
 *         {@link SPACalculator}, with worst cases of tens of seconds and far larger errors at high latitudes and for deep (18°)
 *         twilight. In addition, this calculator does not compute a true solar transit: {@link #getUTCNoon(LocalDate, GeoLocation)}
 *         returns the midpoint of its own sunrise and sunset, {@link #getUTCMidnight(LocalDate, GeoLocation)} returns that value
 *         plus twelve hours, and {@link #getSolarElevation(Instant, GeoLocation)} is not implemented. It is retained only for
 *         backward compatibility and for cases where its simplicity is preferred over accuracy. For new code use
 *         {@link SPACalculator} (the NREL Solar Position Algorithm, the most accurate option) or {@link MeeusCalculator} (the
 *         high-accuracy method of Jean Meeus); where a lighter NOAA-family calculator is sufficient, {@link NOAACalculator} is the
 *         library default and is already substantially more accurate than this class. There are no current plans on removing this
 *         calculator. There is value on using it as a reference for various reasons, key among them is to compare and validate
 *         historically calculates astronomical times.
 *
 * @author © Eliyahu Hershfeld 2004 - 2026
 * @author © Kevin Boone 2000
 */
export class SunTimesCalculator extends AstronomicalCalculator {
  /**
   * {@inheritDoc} This calculator's results depend only on the arguments and on settings whose setters clear the cache.
   */
  // eslint-disable-next-line class-methods-use-this
  protected override isResultCacheable(): boolean {
    return true;
  }

  /**
   * Default constructor of the SunTimesCalculator.
   */
  // eslint-disable-next-line @typescript-eslint/no-useless-constructor
  constructor() {
    super();
  }

  /**
   * @see AstronomicalCalculator#getCalculatorName()
   */
  // eslint-disable-next-line class-methods-use-this
  public getCalculatorName(): string {
    return 'US Naval Almanac Algorithm';
  }

  /**
   * @see AstronomicalCalculator#getUTCSunrise(LocalDate, GeoLocation, double, boolean)
   */
  public getUTCSunrise(localDate: DateTime, geoLocation: GeoLocation, zenith: number, adjustForElevation: boolean): number {
    const elevation: number = adjustForElevation ? geoLocation.getSunriseElevation() : 0;
    const adjustedZenith: number = this.adjustZenith(zenith, elevation, localDate);

    return SunTimesCalculator.getTimeUTC(localDate, geoLocation, adjustedZenith, true);
  }

  /**
   * @see AstronomicalCalculator#getUTCSunset(LocalDate, GeoLocation, double, boolean)
   */
  public getUTCSunset(localDate: DateTime, geoLocation: GeoLocation, zenith: number, adjustForElevation: boolean): number {
    const elevation: number = adjustForElevation ? geoLocation.getSunsetElevation() : 0;
    const adjustedZenith: number = this.adjustZenith(zenith, elevation, localDate);

    return SunTimesCalculator.getTimeUTC(localDate, geoLocation, adjustedZenith, false);
  }

  /**
   * The number of degrees of longitude that corresponds to one hour of time difference.
   */
  private static readonly DEG_PER_HOUR: number = 360 / 24;

  /**
   * Get time difference between location's longitude and the Meridian, in hours.
   *
   * @param longitude the longitude
   * @return time difference between the location's longitude and the Meridian, in hours. West of Meridian has a negative
   *         time difference
   */
  private static getHoursFromMeridian(longitude: number): number {
    return longitude / SunTimesCalculator.DEG_PER_HOUR;
  }

  /**
   * Calculate the approximate time of sunset or sunrise in days since midnight Jan 1st, assuming 6am and 6pm events. We
   * need this figure to derive the Sun's mean anomaly.
   *
   * @param dayOfYear the day of year
   * @param hoursFromMeridian hours from the meridian
   * @param isSunrise true for sunrise and false for sunset
   * @return the approximate time of sunset or sunrise in days since midnight Jan 1st, assuming 6am and 6pm events. We
   * need this figure to derive the Sun's mean anomaly.
   */
  private static getApproxTimeDays(dayOfYear: number, hoursFromMeridian: number, isSunrise: boolean): number {
    if (isSunrise) {
      return dayOfYear + ((6 - hoursFromMeridian) / 24);
    }
    // sunset
    return dayOfYear + ((18 - hoursFromMeridian) / 24);
  }

  /**
   * Calculate the Sun's mean anomaly in degrees, at sunrise or sunset, given the longitude in degrees
   *
   * @param dayOfYear the day of the year
   * @param longitude longitude
   * @param isSunrise true for sunrise and false for sunset
   * @return the Sun's mean anomaly in degrees
   */
  private static getMeanAnomaly(dayOfYear: number, longitude: number, isSunrise: boolean): number {
    return (0.9856 * SunTimesCalculator.getApproxTimeDays(dayOfYear, SunTimesCalculator.getHoursFromMeridian(longitude), isSunrise)) - 3.289;
  }

  /**
   * Returns the Sun's true longitude in degrees.
   * @param sunMeanAnomaly the Sun's mean anomaly in degrees
   * @return the Sun's true longitude in degrees. The result is an angle &gt;= 0 and &lt;= 360.
   */
  private static getSunTrueLongitude(sunMeanAnomaly: number): number {
    const l: number = sunMeanAnomaly + (1.916 * AstronomicalCalculator.sinDegrees(sunMeanAnomaly)) + (0.02 * AstronomicalCalculator.sinDegrees(2 * sunMeanAnomaly)) + 282.634;
    return (l % 360 + 360) % 360; // return longitude as a 0-360 degree range
  }

  /**
   * Calculates the Sun's right ascension in hours.
   * @param sunTrueLongitude the Sun's true longitude in degrees &gt; 0 and &lt; 360.
   * @return the Sun's right ascension in hours in angles &gt; 0 and &lt; 360.
   */
  private static getSunRightAscensionHours(sunTrueLongitude: number): number {
    const a: number = 0.91764 * AstronomicalCalculator.tanDegrees(sunTrueLongitude);
    let ra: number = 360 / (2 * Math.PI) * Math.atan(a);

    const lQuadrant: number = Math.floor(sunTrueLongitude / 90) * 90;
    const raQuadrant: number = Math.floor(ra / 90) * 90;
    ra += (lQuadrant - raQuadrant);

    return ra / SunTimesCalculator.DEG_PER_HOUR; // convert to hours
  }

  /**
   * Calculate the cosine of the Sun's local hour angle
   *
   * @param sunTrueLongitude the sun's true longitude
   * @param latitude the latitude
   * @param zenith the zenith
   * @return the cosine of the Sun's local hour angle
   */
  private static getCosLocalHourAngle(sunTrueLongitude: number, latitude: number, zenith: number): number {
    const sinDec: number = 0.39782 * AstronomicalCalculator.sinDegrees(sunTrueLongitude);
    const cosDec: number = AstronomicalCalculator.cosDegrees(AstronomicalCalculator.asinDegrees(sinDec));
    return (AstronomicalCalculator.cosDegrees(zenith) - (sinDec * AstronomicalCalculator.sinDegrees(latitude))) / (cosDec * AstronomicalCalculator.cosDegrees(latitude));
  }

  /**
   * Calculate local mean time of rising or setting. By 'local' is meant the exact time at the location, assuming that
   * there were no time zone. That is, the time difference between the location and the Meridian depended entirely on
   * the longitude. We can't do anything with this time directly; we must convert it to UTC and then to a local time.
   *
   * @param localHour the local hour
   * @param sunRightAscensionHours the sun's right ascension in hours
   * @param approxTimeDays approximate time days
   *
   * @return the fractional number of hours since midnight as a double
   */
  private static getLocalMeanTime(localHour: number, sunRightAscensionHours: number, approxTimeDays: number): number {
    return localHour + sunRightAscensionHours - (0.06571 * approxTimeDays) - 6.622;
  }

  /**
   * Get sunrise or sunset time in UTC, according to flag. This time is returned as a double and is not adjusted for time-zone.
   *
   * @param localDate the {@code LocalDate} object to extract the day of year for calculation
   * @param geoLocation The location information used for astronomical calculation of solar times.
   * @param zenith Sun's zenith in degrees
   * @param isSunrise {@code true} for sunrise and false for sunset.
   * @return the time as a double. If an error was encountered in the calculation (expected behavior for some locations such as
   *         near the poles, {@link Double#NaN} will be returned.
   */
  private static getTimeUTC(localDate: DateTime, geoLocation: GeoLocation, zenith: number, isSunrise: boolean): number {
    const dayOfYear: number = localDate.ordinal;
    const sunMeanAnomaly: number = SunTimesCalculator.getMeanAnomaly(dayOfYear, geoLocation.getLongitude(), isSunrise);
    const sunTrueLong: number = SunTimesCalculator.getSunTrueLongitude(sunMeanAnomaly);
    const sunRightAscensionHours: number = SunTimesCalculator.getSunRightAscensionHours(sunTrueLong);
    const cosLocalHourAngle: number = SunTimesCalculator.getCosLocalHourAngle(sunTrueLong, geoLocation.getLatitude(), zenith);

    let localHourAngle: number;
    if (isSunrise) {
      localHourAngle = 360 - AstronomicalCalculator.acosDegrees(cosLocalHourAngle);
    } else { // sunset
      localHourAngle = AstronomicalCalculator.acosDegrees(cosLocalHourAngle);
    }
    const localHour: number = localHourAngle / SunTimesCalculator.DEG_PER_HOUR;

    const localMeanTime: number = SunTimesCalculator.getLocalMeanTime(localHour, sunRightAscensionHours,
        SunTimesCalculator.getApproxTimeDays(dayOfYear, SunTimesCalculator.getHoursFromMeridian(geoLocation.getLongitude()), isSunrise));
    const processedTime = localMeanTime - SunTimesCalculator.getHoursFromMeridian(geoLocation.getLongitude());

    return (processedTime % 24 + 24) % 24; // ensure that the time is >= 0 and < 24
  }

  public getUTCNoon(localDate: DateTime, geoLocation: GeoLocation): number {
    const sunrise: number = this.getUTCSunrise(localDate, geoLocation, 90, false);
    const sunset: number = this.getUTCSunset(localDate, geoLocation, 90, false);

    let noon: number = (sunrise + ((sunset - sunrise) / 2));
    if (noon < sunrise) noon -= 12;

    return (noon % 24 + 24) % 24; // ensure that the time is >= 0 and < 24
  }

  public getUTCMidnight(date: DateTime, geoLocation: GeoLocation): number {
    return (this.getUTCNoon(date, geoLocation) + 12) % 24;
  }

  /**
   * <b>This calculator class does not implement the getSolarAzimuth method, and throws a {@link UnsupportedOperationException}.
   * Use the {@link NOAACalculator}if this method is required</b>.
   * <br>{@inheritDoc}
   * @throws UnsupportedOperationException This calculator class does not implement the getSolarAzimuth method. Use the
   *         {@link NOAACalculator} instead.
   */
  public getSolarAzimuth(localDate: DateTime, geoLocation: GeoLocation): number {
    throw new UnsupportedError('The SunTimesCalculator class does not implement the getSolarAzimuth method. Use the {@link NOAACalculator} instead.');
  }

  /**
   * <b>This calculator class does not implement the getSolarElevation method, and throws a {@link UnsupportedOperationException}.
   * Use the {@link NOAACalculator}if this method is required</b>.
   * <br>{@inheritDoc}
   * @throws UnsupportedOperationException This calculator class does not implement the getSolarElevation method. Use the
   *         {@link NOAACalculator} instead.
   */
  public getSolarElevation(localDate: DateTime, geoLocation: GeoLocation): number {
    throw new UnsupportedError('The SunTimesCalculator class does not implement the getSolarElevation method. Use the NOAACalculator instead.');
  }

  /**
   * <b>This calculator class does not implement the getTimeAtAzimuth method, and throws a {@link UnsupportedOperationException}.
   * Use the {@link NOAACalculator}if this method is required</b>.
   * <br>{@inheritDoc}
   * @throws UnsupportedOperationException This calculator class does not implement the getTimeAtAzimuth method. Use the
   *         {@link NOAACalculator} instead.
   */
  public getTimeAtAzimuth(localDate: DateTime, geoLocation: GeoLocation, azimuth: number): number {
    throw new UnsupportedError('The SunTimesCalculator class does not implement the getTimeAtAzimuth method. Use the {@link NOAACalculator} instead.');
  }
}
