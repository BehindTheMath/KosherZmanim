import { DateTime } from 'luxon';

import { GeoLocation } from './GeoLocation.ts';
import { AstronomicalCalculator } from './AstronomicalCalculator.ts';
import { MathUtils } from '../polyfills/Utils.ts';
import type { ValueOf } from '../polyfills/Utils.ts';
import { IllegalArgumentException } from '../polyfills/errors.ts';

/**
 * Implementation of sunrise and sunset methods to calculate astronomical times based on the <a
 * href="https://noaa.gov">NOAA</a> algorithm. This calculator uses the Java algorithm based on the implementation by <a
 * href="https://noaa.gov">NOAA - National Oceanic and Atmospheric Administration</a>'s <a href =
 * "https://www.srrb.noaa.gov/highlights/sunrise/sunrise.html">Surface Radiation Research Branch</a>. NOAA's <a
 * href="https://www.srrb.noaa.gov/highlights/sunrise/solareqns.PDF">implementation</a> is based on equations from <a
 * href="https://www.amazon.com/Astronomical-Table-Sun-Moon-Planets/dp/1942675038/">Astronomical Algorithms</a> by <a
 * href="https://en.wikipedia.org/wiki/Jean_Meeus">Jean Meeus</a>. Added to the algorithm is an adjustment of the zenith
 * to account for elevation. The algorithm can be found in the <a
 * href="https://en.wikipedia.org/wiki/Sunrise_equation">Wikipedia Sunrise Equation</a> article.
 *
 * @author © Eliyahu Hershfeld 2011 - 2026
 */
export class NOAACalculator extends AstronomicalCalculator {
  /**
   * {@inheritDoc} This calculator's results depend only on the arguments and on settings whose setters clear the cache.
   */
  // eslint-disable-next-line class-methods-use-this
  protected override isResultCacheable(): boolean {
    return true;
  }

  /**
   * The <a href="https://en.wikipedia.org/wiki/Julian_day">Julian day</a> of January 1, 2000, known as
   * <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   */
  private static readonly JULIAN_DAY_JAN_1_2000: number = 2451545;

  /**
   * Julian days per century.
   */
  private static readonly JULIAN_DAYS_PER_CENTURY: number = 36525;

  /**
   * An {@code enum} to indicate what type of solar event ({@link #SUNRISE SUNRISE}, {@link #SUNSET SUNSET},
   * {@link #NOON NOON} or {@link #MIDNIGHT MIDNIGHT}) is being calculated.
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
   * Default constructor of the NOAACalculator.
   */
  // eslint-disable-next-line @typescript-eslint/no-useless-constructor
  constructor() {
    super();
  }

  // eslint-disable-next-line class-methods-use-this
  public getCalculatorName(): string {
    return 'US National Oceanic and Atmospheric Administration Algorithm'; // Implementation of the Jean Meeus algorithm
  }

  public getUTCSunrise(localDate: DateTime, geoLocation: GeoLocation, zenith: number, adjustForElevation: boolean): number {
    return this.getUTCSunRiseSet(localDate, geoLocation, zenith, adjustForElevation, NOAACalculator.SolarEvent.SUNRISE);
  }

  /**
   * @see AstronomicalCalculator#getUTCSunset(LocalDate, GeoLocation, double, boolean)
   */
  public getUTCSunset(localDate: DateTime, geoLocation: GeoLocation, zenith: number, adjustForElevation: boolean): number {
    return this.getUTCSunRiseSet(localDate, geoLocation, zenith, adjustForElevation, NOAACalculator.SolarEvent.SUNSET);
  }

  /**
   * A method that calculates UTC sunrise or sunset as well as any time based on an angle above or below sunset and
   * returns it as a {@code double} in 24-hour format. 5:45:00 AM will return 5.75.
   *
   * @param localDate Used to calculate day of year.
   * @param geoLocation The location information used for astronomical calculation of solar times.
   * @param zenith the azimuth below the vertical zenith of 90&deg;. For sunset typically the {@link #adjustZenith zenith} used for
   *         the calculation uses geometric zenith of 90&deg; and {@link #adjustZenith adjusts} this slightly to account for solar
   *         refraction and the sun's radius. Another example would be
   *         {@link com.kosherjava.zmanim.AstronomicalCalendar#getEndNauticalTwilight()} that passes
   *         {@link com.kosherjava.zmanim.AstronomicalCalendar#NAUTICAL_ZENITH} to this method.
   * @param adjustForElevation Should the time be adjusted for elevation
   * @param solarEvent if the calculation is for {@link SolarEvent#SUNRISE} or {@link SolarEvent#SUNSET}
   * @return The UTC time of sunrise or sunset in 24-hour format. 5:45:00 AM will return 5.75, while 5:45 PM will return 17.75. If
   *         an error was encountered in the calculation (expected behavior for some locations such as near the poles,
   *         {@link Double#NaN} will be returned.
   * @see #getElevationAdjustment(double)
   */
  private getUTCSunRiseSet(localDate: DateTime, geoLocation: GeoLocation, zenith: number, adjustForElevation: boolean,
                           solarEvent: ValueOf<typeof NOAACalculator.SolarEvent>): number {
    let elevation: number = 0;
    if (adjustForElevation) {
      if (solarEvent === NOAACalculator.SolarEvent.SUNRISE) {
        elevation = geoLocation.getSunriseElevation();
      } else {
        elevation = geoLocation.getSunsetElevation();
      }
    }
    const adjustedZenith: number = this.adjustZenith(zenith, elevation, localDate);
    let riseSet: number = NOAACalculator.getSunRiseSetUTC(localDate, geoLocation.getLatitude(), -geoLocation.getLongitude(),
        adjustedZenith, solarEvent);
    riseSet = riseSet / 60;
    return (riseSet % 24 + 24) % 24; // ensure that the time is >= 0 and < 24
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Julian_day">Julian day</a> from a Java {@code LocalDate}.
   *
   * @param localDate The LocalDate
   * @return the Julian day corresponding to the date Note: Number is returned for the start of the Julian day. Fractional days
   *         / time should be added later.
   */
  private static getJulianDay(date: DateTime): number {
    let { year, month } = date;
    const { day } = date;

    if (month <= 2) {
      year -= 1;
      month += 12;
    }

    const a: number = Math.trunc(year / 100);
    const b: number = 2 - a + Math.trunc(a / 4); // Java integer division: a/4 truncates before the sum

    return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + b - 1524.5;
  }

  /**
   * Convert <a href="https://en.wikipedia.org/wiki/Julian_day">Julian day</a> to centuries since
   * <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   *
   * @param julianDay the Julian Day to convert
   * @return the centuries since 2000 Julian corresponding to the Julian Day
   */
  private static getJulianCenturiesFromJulianDay(julianDay: number): number {
    return (julianDay - NOAACalculator.JULIAN_DAY_JAN_1_2000) / NOAACalculator.JULIAN_DAYS_PER_CENTURY;
  }

  /**
   * Returns the Geometric <a href="https://en.wikipedia.org/wiki/Mean_longitude">Mean Longitude</a> of the Sun.
   *
   * @param julianCenturies the number of Julian centuries since
   *         <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @return the Geometric Mean Longitude of the Sun in degrees
   */
  private static getSunGeometricMeanLongitude(julianCenturies: number): number {
    const longitude: number = 280.46646 + julianCenturies * (36000.76983 + 0.0003032 * julianCenturies);
    return (longitude % 360 + 360) % 360; // return a longitude is in the range of 0 - 360
  }

  /**
   * Returns the Geometric <a href="https://en.wikipedia.org/wiki/Mean_anomaly">Mean Anomaly</a> of the Sun in degrees.
   *
   * @param julianCenturies the number of Julian centuries since
   *         <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @return the Geometric Mean Anomaly of the Sun in degrees
   */
  private static getSunGeometricMeanAnomaly(julianCenturies: number): number {
    return 357.52911 + julianCenturies * (35999.05029 - 0.0001537 * julianCenturies);
  }

  /**
   * Return the unitless <a href="https://en.wikipedia.org/wiki/Eccentricity_%28orbit%29">eccentricity of earth's orbit</a>.
   *
   * @param julianCenturies the number of Julian centuries since
   *         <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @return the unitless eccentricity
   */
  private static getEarthOrbitEccentricity(julianCenturies: number): number {
    return 0.016708634 - julianCenturies * (0.000042037 + 0.0000001267 * julianCenturies);
  }

  /**
   * Returns the <a href="https://en.wikipedia.org/wiki/Equation_of_the_center">equation of center</a> for the sun in degrees.
   *
   * @param julianCenturies the number of Julian centuries since
   *         <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @return the equation of center for the sun in degrees
   */
  private static getSunEquationOfCenter(julianCenturies: number): number {
    const m: number = NOAACalculator.getSunGeometricMeanAnomaly(julianCenturies);

    const sinm: number = AstronomicalCalculator.sinDegrees(m);
    const sin2m: number = AstronomicalCalculator.sinDegrees(m + m);
    const sin3m: number = AstronomicalCalculator.sinDegrees(m + m + m);

    return sinm * (1.914602 - julianCenturies * (0.004817 + 0.000014 * julianCenturies)) + sin2m
        * (0.019993 - 0.000101 * julianCenturies) + sin3m * 0.000289;
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/True_longitude">true longitude</a> of the sun.
   *
   * @param julianCenturies the number of Julian centuries since
   *         <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @return the sun's true longitude in degrees
   */
  private static getSunTrueLongitude(julianCenturies: number): number {
    const sunLongitude: number = NOAACalculator.getSunGeometricMeanLongitude(julianCenturies);
    const center: number = NOAACalculator.getSunEquationOfCenter(julianCenturies);

    return sunLongitude + center;
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Apparent_longitude">apparent longitude</a> of the sun.
   *
   * @param julianCenturies the number of Julian centuries since
   *         <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @return sun's apparent longitude in degrees
   */
  private static getSunApparentLongitude(julianCenturies: number): number {
    const sunTrueLongitude: number = NOAACalculator.getSunTrueLongitude(julianCenturies);

    const omega: number = 125.04 - 1934.136 * julianCenturies;
    return sunTrueLongitude - 0.00569 - 0.00478 * AstronomicalCalculator.sinDegrees(omega);
  }

  /**
   * Returns the mean <a href="https://en.wikipedia.org/wiki/Axial_tilt">obliquity of the ecliptic</a> (Axial tilt).
   *
   * @param julianCenturies the number of Julian centuries since
   *         <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @return the mean obliquity in degrees
   */
  private static getMeanObliquityOfEcliptic(julianCenturies: number): number {
    const seconds: number = 21.448 - julianCenturies
        * (46.8150 + julianCenturies * (0.00059 - julianCenturies * (0.001813)));
    return 23 + (26 + (seconds / 60)) / 60;
  }

  /**
   * Returns the corrected <a href="https://en.wikipedia.org/wiki/Axial_tilt">obliquity of the ecliptic</a> (Axial tilt).
   *
   * @param julianCenturies the number of Julian centuries since
   *         <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @return the corrected obliquity in degrees
   */
  private static getObliquityCorrection(julianCenturies: number): number {
    const obliquityOfEcliptic: number = NOAACalculator.getMeanObliquityOfEcliptic(julianCenturies);

    const omega: number = 125.04 - 1934.136 * julianCenturies;
    return obliquityOfEcliptic + 0.00256 * AstronomicalCalculator.cosDegrees(omega);
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Declination">declination</a> of the sun.
   *
   * @param julianCenturies the number of Julian centuries since
   *         <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @return the sun's declination in degrees
   */
  private static getSunDeclination(julianCenturies: number): number {
    const obliquityCorrection: number = NOAACalculator.getObliquityCorrection(julianCenturies);
    const lambda: number = NOAACalculator.getSunApparentLongitude(julianCenturies);

    const sint: number = AstronomicalCalculator.sinDegrees(obliquityCorrection) * AstronomicalCalculator.sinDegrees(lambda);
    return AstronomicalCalculator.asinDegrees(sint);
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Equation_of_time">Equation of Time</a> - the difference between
   * true solar time and mean solar time
   *
   * @param julianCenturies the number of Julian centuries since
   *         <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @return equation of time in minutes of time
   */
  private static getEquationOfTime(julianCenturies: number): number {
    const epsilon: number = NOAACalculator.getObliquityCorrection(julianCenturies);
    const geomMeanLongSun: number = NOAACalculator.getSunGeometricMeanLongitude(julianCenturies);
    const eccentricityEarthOrbit: number = NOAACalculator.getEarthOrbitEccentricity(julianCenturies);
    const geomMeanAnomalySun: number = NOAACalculator.getSunGeometricMeanAnomaly(julianCenturies);

    let y: number = AstronomicalCalculator.tanDegrees(epsilon / 2);
    y *= y;

    const sin2l0: number = AstronomicalCalculator.sinDegrees(2 * geomMeanLongSun);
    const sinm: number = AstronomicalCalculator.sinDegrees(geomMeanAnomalySun);
    const cos2l0: number = AstronomicalCalculator.cosDegrees(2 * geomMeanLongSun);
    const sin4l0: number = AstronomicalCalculator.sinDegrees(4 * geomMeanLongSun);
    const sin2m: number = AstronomicalCalculator.sinDegrees(2 * geomMeanAnomalySun);

    const equationOfTime: number = y * sin2l0 - 2 * eccentricityEarthOrbit * sinm + 4 * eccentricityEarthOrbit * y
        * sinm * cos2l0 - 0.5 * y * y * sin4l0 - 1.25 * eccentricityEarthOrbit * eccentricityEarthOrbit * sin2m;
    return MathUtils.radiansToDegrees(equationOfTime) * 4;
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Hour_angle">hour angle</a> of the sun in
   * <a href="https://en.wikipedia.org/wiki/Radian">radians</a> at for the latitude.
   *
   * @param latitude the latitude of observer in degrees
   * @param solarDeclination the declination angle of sun in degrees
   * @param zenith the zenith
   * @param solarEvent If the hour angle is for {@link SolarEvent#SUNRISE SUNRISE} or {@link SolarEvent#SUNSET SUNSET}
   * @return hour angle of sunrise in <a href="https://en.wikipedia.org/wiki/Radian">radians</a>
   */
  private static getSunHourAngle(latitude: number, solarDeclination: number, zenith: number, solarEvent: ValueOf<typeof NOAACalculator.SolarEvent>): number {
    const ratio: number = AstronomicalCalculator.cosDegrees(zenith)
        / (AstronomicalCalculator.cosDegrees(latitude) * AstronomicalCalculator.cosDegrees(solarDeclination))
        - AstronomicalCalculator.tanDegrees(latitude)
        * AstronomicalCalculator.tanDegrees(solarDeclination);
    let hourAngle: number = Math.acos(ratio);

    if (solarEvent === NOAACalculator.SolarEvent.SUNSET) {
      hourAngle = -hourAngle;
    }
    return hourAngle;
  }

  public getSolarElevation(date: DateTime, geoLocation: GeoLocation): number {
    return this.getSolarElevationAzimuth(date, geoLocation, false);
  }

  public getSolarAzimuth(date: DateTime, geoLocation: GeoLocation): number {
    return this.getSolarElevationAzimuth(date, geoLocation, true);
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Celestial_coordinate_system">Solar Elevation</a> or
   * <a href="https://en.wikipedia.org/wiki/Celestial_coordinate_system">Solar Azimuth</a> at the given location
   * and time. Can be negative if the sun is below the horizon. Elevation is based on sea-level and is not
   * adjusted for altitude.
   *
   * @param instant date-time of calculation
   * @param geoLocation The location for calculating the elevation or azimuth.
   * @param isAzimuth true for azimuth, false for elevation
   * @return solar elevation or azimuth in degrees.
   * @see #getSolarElevation(Instant, GeoLocation)
   * @see #getSolarAzimuth(Instant, GeoLocation)
   */
  private getSolarElevationAzimuth(date: DateTime, geoLocation: GeoLocation, isAzimuth: boolean): number {
    const latitude: number = geoLocation.getLatitude();
    const longitude = geoLocation.getLongitude();

    const utc = date.setZone('UTC');

    const fractionalDay: number = (utc.hour
        + (utc.minute
            + (utc.second + utc.millisecond / 1_000) / 60) / 60) / 24;

    const julianDay: number = NOAACalculator.getJulianDay(utc) + fractionalDay;
    const julianCenturies: number = NOAACalculator.getJulianCenturiesFromJulianDay(julianDay);

    const declination: number = NOAACalculator.getSunDeclination(julianCenturies);
    const eot: number = NOAACalculator.getEquationOfTime(julianCenturies);

    const trueSolarTime: number = ((fractionalDay + eot / 1440 + longitude / 360) + 2) % 1; // adding 2 to ensure that it never ends up negative
    const hourAngleRad: number = trueSolarTime * 2 * Math.PI - Math.PI;

    const cosZenith: number = AstronomicalCalculator.sinDegrees(latitude) * AstronomicalCalculator.sinDegrees(declination)
        + AstronomicalCalculator.cosDegrees(latitude) * AstronomicalCalculator.cosDegrees(declination) * Math.cos(hourAngleRad);

    const zenithDegrees: number = AstronomicalCalculator.acosDegrees(Math.max(-1, Math.min(1, cosZenith)));
    const elevation: number = (90 - zenithDegrees) + this.adjustElevationForRefraction(90 - zenithDegrees);

    let azimuth: number = 0;
    const azDenom: number = AstronomicalCalculator.cosDegrees(latitude) * AstronomicalCalculator.sinDegrees(zenithDegrees);

    if (Math.abs(azDenom) > 0.001) {
      const az: number = (AstronomicalCalculator.sinDegrees(latitude) * AstronomicalCalculator.cosDegrees(zenithDegrees) - AstronomicalCalculator.sinDegrees(declination)) / azDenom;

      azimuth = 180 - AstronomicalCalculator.acosDegrees(Math.max(-1, Math.min(1, az))) * (hourAngleRad > 0 ? -1 : 1);
    } else {
      azimuth = latitude > 0 ? 180 : 0;
    }

    return isAzimuth ? (azimuth + 360) % 360 : elevation;
  }

  /**
   * Apply refraction adjustment to solar elevation.
   * @param elevation the elevation to adjust.
   * @return the adjusted elevation.
   */
  private adjustElevationForRefraction(elevation: number): number {
    if (elevation > 85) return 0;

    const te: number = AstronomicalCalculator.tanDegrees(elevation);
    let correction: number;

    if (elevation > 5) {
      correction = 58.1 / te - 0.07 / Math.pow(te, 3) + 0.000086 / Math.pow(te, 5);
    } else if (elevation > -0.575) {
      correction = 1735 + elevation * (-518.2 + elevation * (103.4 + elevation * (-12.79 + 0.711 * elevation)));
    } else {
      correction = -20.774 / te;
    }
    return correction / 3600;
  }

  /**
   * {@inheritDoc}
   * @see #getSolarNoonMidnightUTC(double, double, SolarEvent)
   */
  public getUTCNoon(localDate: DateTime, geoLocation: GeoLocation): number {
    let noon = NOAACalculator.getSolarNoonMidnightUTC(NOAACalculator.getJulianDay(localDate), -geoLocation.getLongitude(), NOAACalculator.SolarEvent.NOON);
    noon = noon / 60;

    return (noon % 24 + 24) % 24; // ensure that the time is >= 0 and < 24
  }

  /**
   * {@inheritDoc}
   * @see #getSolarNoonMidnightUTC(double, double, SolarEvent)
   */
  public getUTCMidnight(localDate: DateTime, geoLocation: GeoLocation): number {
    let midnight: number = NOAACalculator.getSolarNoonMidnightUTC(NOAACalculator.getJulianDay(localDate), -geoLocation.getLongitude(), NOAACalculator.SolarEvent.MIDNIGHT);
    midnight = midnight / 60;
    return (midnight % 24 + 24) % 24; // ensure that the time is >= 0 and < 24
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Universal_Coordinated_Time">Universal Coordinated Time</a> (UTC) of the
   * current day <a href="https://en.wikipedia.org/wiki/Noon#Solar_noon">solar noon</a> or the upcoming midnight (about 12 hours
   * after solar noon) of the given day at the given location on earth.
   *
   * @param julianDay The Julian day since <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a>.
   * @param longitude The longitude of observer in degrees
   * @param solarEvent If the calculation is for {@link SolarEvent#NOON NOON} or {@link SolarEvent#MIDNIGHT MIDNIGHT}
   * @return The UTC time of sunset in 24-hour format. 12:45:00 AM will return 0.75 while 1:45:00 PM will return 13.75. If an error
   *         was encountered in the calculation (expected behavior for some locations such as near the poles, {@link Double#NaN}
   *         will be returned.
   * @see #getUTCNoon(LocalDate, GeoLocation)
   * @see #getUTCMidnight(LocalDate, GeoLocation)
   */
  private static getSolarNoonMidnightUTC(julianDay: number, longitude: number, solarEvent: ValueOf<typeof NOAACalculator.SolarEvent>): number {
    // no day-half shift: the loop epoch julianDay + solNoonUTC/1440 already lands on the event
    // First pass for approximate solar noon to calculate equation of time
    const tnoon: number = NOAACalculator.getJulianCenturiesFromJulianDay(julianDay + longitude / 360);
    let equationOfTime: number = NOAACalculator.getEquationOfTime(tnoon);
    let solNoonUTC: number = (longitude * 4) - equationOfTime; // minutes

    // Refine the equation of time at the calculated transit time.
    let newt: number;
    for (let i: number = 0; i < 2; i++) {
      newt = NOAACalculator.getJulianCenturiesFromJulianDay(julianDay + solNoonUTC / 1440);
      equationOfTime = NOAACalculator.getEquationOfTime(newt);
      solNoonUTC = (solarEvent === NOAACalculator.SolarEvent.NOON ? 720 : 1440) + (longitude * 4) - equationOfTime;
    }
    return solNoonUTC;
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Universal_Coordinated_Time">Universal Coordinated Time</a> (UTC)
   * of sunrise or sunset in minutes for the given day at the given location on earth.
   * @todo Possibly increase the number of passes for improved accuracy, especially in the Arctic areas.
   *
   * @param localDate The {@code LocalDate}.
   * @param latitude The latitude of observer in degrees
   * @param longitude Longitude of observer in degrees
   * @param zenith Zenith
   * @param solarEvent If the calculation is for {@link SolarEvent#SUNRISE SUNRISE} or {@link SolarEvent#SUNSET SUNSET}
   * @return The UTC time of sunrise or sunset in 24-hour format. 5:45:00 AM will return 5.75, while 5:45 PM will return 17.75. If
   *         an error was encountered in the calculation (expected behavior for some locations such as near the poles,
   *         {@link Double#NaN} will be returned.
   */
  private static getSunRiseSetUTC(date: DateTime, latitude: number, longitude: number, zenith: number, solarEvent: ValueOf<typeof NOAACalculator.SolarEvent>): number {
    const julianDay: number = this.getJulianDay(date);

    // Find the time of solar noon at the location, and use that declination.
    // This is better than start of the Julian day
    // TODO really not needed since the Julian day starts from local fixed noon. Changing this would be more
    // efficient but would likely cause a very minor discrepancy in the calculated times (likely not reducing
    // accuracy, just slightly different, thus potentially breaking test cases). Regardless, it would be within
    // milliseconds.
    const noonmin: number = NOAACalculator.getSolarNoonMidnightUTC(julianDay, longitude, NOAACalculator.SolarEvent.NOON);
    const tnoon: number = NOAACalculator.getJulianCenturiesFromJulianDay(julianDay + noonmin / 1440);

    // First calculates sunrise and approximate length of day
    let equationOfTime: number = NOAACalculator.getEquationOfTime(tnoon);
    let solarDeclination: number = NOAACalculator.getSunDeclination(tnoon);
    let hourAngle: number = NOAACalculator.getSunHourAngle(latitude, solarDeclination, zenith, solarEvent);
    if (Number.isNaN(hourAngle)) {
      // Using the Sun's declination at noon, the Sun never reaches this zenith today. But the declination changes
      // during the day (by up to about 0.2° in 12 hours), so the Sun may still just reach it around midnight, when it
      // is at its lowest. Before reporting that there is no event, try again with the declination and equation of time
      // at that solar midnight: the one before sunrise, or the one after sunset.
      const midnight: number = noonmin + (solarEvent === NOAACalculator.SolarEvent.SUNRISE ? -720 : 720);
      const tmidnight: number = NOAACalculator.getJulianCenturiesFromJulianDay(julianDay + midnight / 1440.0);
      equationOfTime = NOAACalculator.getEquationOfTime(tmidnight);
      solarDeclination = NOAACalculator.getSunDeclination(tmidnight);
      hourAngle = NOAACalculator.getSunHourAngle(latitude, solarDeclination, zenith, solarEvent);
    }

    let delta: number = longitude - MathUtils.radiansToDegrees(hourAngle);
    let timeDiff: number = 4 * delta;
    let timeUTC: number = 720 + timeDiff - equationOfTime;

    // Second pass includes fractional Julian Day in gamma calc
    const newt: number = NOAACalculator.getJulianCenturiesFromJulianDay(julianDay + timeUTC / 1440);

    equationOfTime = NOAACalculator.getEquationOfTime(newt);

    solarDeclination = NOAACalculator.getSunDeclination(newt);
    hourAngle = NOAACalculator.getSunHourAngle(latitude, solarDeclination, zenith, solarEvent);

    delta = longitude - MathUtils.radiansToDegrees(hourAngle);
    timeDiff = 4 * delta;
    timeUTC = 720 + timeDiff - equationOfTime;
    return timeUTC;
  }

  /**
   * {@inheritDoc}
   * The current implementation in this class only supports azimuth values of 90° (directly east) or 270° (directly west) that are
   * directly needed in this library for the {@link com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getPolarSunsetBenIshChai()}
   * and {@link com.kosherjava.zmanim.ComprehensiveZmanimCalendar#getPolarSunriseBenIshChai()}.
   * @throws IllegalArgumentException if the azimuth is not 90° or 270°.
   * @todo complete the implementation for other azimuths. While not needed by this library, they may be of value to some projects.
   *         There will be edge cases where the azimuth will occur more than once a day when based on the equation of time, the day
   *         is shorter than 24 hours. In that case, the time for the first one will be returned.
   */
  public getTimeAtAzimuth(localDate: DateTime, geoLocation: GeoLocation, targetAzimuth: number): number {
    if (targetAzimuth !== 90 && targetAzimuth !== 270) {
      throw new IllegalArgumentException('The targetAzimuth must be 90 or 270. Other azimuth values are not supported');
    }

    const julianDay: number = NOAACalculator.getJulianDay(localDate);
    const solarNoonBase: number = 0.5 - (geoLocation.getLongitude() / 360);
    let dateTime: number = solarNoonBase + ((targetAzimuth === 90) ? 0.25 : 0.75);

    for (let i: number = 0; i < 3; i++) {
      const julianCenturies: number = NOAACalculator.getJulianCenturiesFromJulianDay(julianDay + dateTime);
      const ratio: number = AstronomicalCalculator.tanDegrees(NOAACalculator.getSunDeclination(julianCenturies)) / AstronomicalCalculator.tanDegrees(geoLocation.getLatitude());

      if (Number.isNaN(ratio) || ratio > 1 || ratio < -1) { // Handle Tropics, the Poles, and Equator line divisions
        return NaN;
      }

      const offset: number = ((targetAzimuth === 90) ? -1 : 1) * (AstronomicalCalculator.acosDegrees(ratio) / 360);
      dateTime = solarNoonBase + offset - (NOAACalculator.getEquationOfTime(julianCenturies) / 1440);
    }

    return (dateTime * 24 % 24 + 24) % 24;
  }
}
