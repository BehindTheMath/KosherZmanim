/* eslint-disable max-classes-per-file */
import { DateTime } from 'luxon';

import { GeoLocation } from './GeoLocation.ts';
import { AstronomicalCalculator } from './AstronomicalCalculator.ts';
import { MathUtils } from '../polyfills/Utils.ts';
import type { ValueOf } from '../polyfills/Utils.ts';
import { IllegalArgumentException } from '../polyfills/errors.ts';

/**
 * Implementation of sunrise and sunset methods using the <b>higher-accuracy</b> solar position algorithm of
 * <a href="https://en.wikipedia.org/wiki/Jean_Meeus">Jean Meeus</a> from
 * <a href="https://www.willbell.com/math/mc1.htm">Astronomical Algorithms</a> (2nd ed.). Unlike the {@link NOAACalculator} (which
 * uses the low-accuracy method from the same work, with a three-term equation of center and W. M. Smart's truncated equation of time,
 * good to roughly 0.01° / about 1 minute of time), this calculator computes the Earth's heliocentric position from the abridged <a
 * href="https://en.wikipedia.org/wiki/VSOP_(planets)">VSOP87</a> series printed in Meeus's Appendix III, then derives the Sun's
 * apparent geocentric longitude (applying the FK5 frame correction, nutation in longitude and the aberration of light), apparent
 * right ascension and declination, and the equation of time per Meeus chapter 28. The resulting solar position is good to roughly an
 * arc-second, an order of magnitude better than the low-accuracy method.
 *
 * <p><b>Practical note on accuracy.</b> For horizon events (sunrise / sunset) the extra precision is largely masked by atmospheric
 * refraction (uncertain by arc-minutes with temperature and pressure) and is therefore typically worth only a few seconds over
 * {@link NOAACalculator}. The improvement is most visible for solar noon, the equation of time, and the Sun's elevation / azimuth
 * when it is well above the horizon.
 *
 * <p><b>Refraction and the Sun's radius are applied at sunrise and sunset only.</b> Like {@link NOAACalculator}, this class does not
 * model atmospheric refraction itself; the horizon corrections come entirely from the parent {@link #adjustZenith(double, double,
 * LocalDate)}, which adds {@link #getRefraction()} (default 0.5667° / 34′), the solar radius - the date-based {@link
 * #getApparentSolarRadius(LocalDate)} by default (it varies slightly day to day), or the fixed {@link #getSolarRadius()} (default
 * 0.26667° / 16′) when {@link #isUseApparentSolarRadius()} is {@code false} - and the {@link
 * #getElevationAdjustment(double) elevation dip}, but <em>only</em> when the requested zenith is exactly the geometric 90°, that is,
 * only for true sunrise and sunset. For every other zenith - twilight angles and depression-angle <em>zmanim</em> such as
 * <em>alos</em> and <em>tzais</em> (e.g. 16.1°, 19.8°) - no refraction or solar-radius term is added and the time is solved for the
 * Sun's true geometric depression, as those <em>zmanim</em> are defined geometrically. Consequently {@link #setRefraction(double)}
 * and {@link #setSolarRadius(double)} affect sunrise / sunset (and any 90°-based time) but have no effect on depression-angle
 * <em>zmanim</em>. This calculator has no temperature or pressure inputs of any kind, since the only place they would matter is a
 * refraction model it does not use.
 *
 * <p><b>ΔT (terrestrial vs. universal time).</b> Meeus computes positions in Terrestrial Time (TT), whereas the civil times returned
 * here are Universal Time (UT ≈ UTC). This calculator therefore applies an estimate of <a href=
 * "https://en.wikipedia.org/wiki/%CE%94T_(timekeeping)">ΔT</a> (currently about a minute) when evaluating the Sun's position. This is
 * more correct than {@link NOAACalculator}, which omits ΔT. The correction can be disabled via {@link #setApplyDeltaT(boolean)} to
 * reproduce NOAA-style UT = TT behavior, which is useful for direct comparison.
 *
 * <p><b>Coefficient coverage.</b> The VSOP87 tables below are the abridged Earth series from Meeus Appendix III and the principal
 * (Meeus chapter 22 abridged) nutation terms. They yield sub-arc-second to a few arc-seconds of accuracy - far beyond what any
 * <em>zman</em> requires. For full textbook precision the term tables can simply be extended with the remaining Appendix III /
 * IAU 1980 entries; the algorithm itself does not change.
 *
 * @author © Eliyahu Hershfeld 2026
 */
export class MeeusCalculator extends AstronomicalCalculator {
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
   * Whether to apply the ΔT (TT - UT) correction when evaluating the Sun's position. Defaults to
   * {@code true} (the astronomically correct behavior). Set to {@code false} to reproduce NOAA-style UT = TT
   * results for direct comparison with {@link NOAACalculator}.
   * @see #setApplyDeltaT(boolean)
   */
  private applyDeltaT: boolean = true;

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
   * Default constructor of the MeeusCalculator.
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
    return 'Jean Meeus Higher-Accuracy (VSOP87) Algorithm';
  }

  /**
   * A method to enable or disable the {@link #applyDeltaT ΔT} (TT - UT) correction.
   * @param applyDeltaT {@code true} to apply ΔT (default, astronomically correct), {@code false} to omit it and
   *         reproduce NOAA-style UT = TT behavior.
   * @see #isApplyDeltaT()
   */
  public setApplyDeltaT(applyDeltaT: boolean): void {
    this.applyDeltaT = applyDeltaT;
    this.clearResultCache();
  }

  /**
   * is the {@link #applyDeltaT ΔT} correction being applied.
   * @return whether the {@link #applyDeltaT ΔT} correction is being applied.
   * @see #setApplyDeltaT(boolean)
   */
  public isApplyDeltaT(): boolean {
    return this.applyDeltaT;
  }

  /**
   * @see AstronomicalCalculator#getUTCSunrise(LocalDate, GeoLocation, double, boolean)
   */
  public getUTCSunrise(date: DateTime, geoLocation: GeoLocation, zenith: number, adjustForElevation: boolean): number {
    return this.getUTCSunRiseSet(date, geoLocation, zenith, adjustForElevation, MeeusCalculator.SolarEvent.SUNRISE);
  }

  /**
   * @see AstronomicalCalculator#getUTCSunset(LocalDate, GeoLocation, double, boolean)
   */
  public getUTCSunset(date: DateTime, geoLocation: GeoLocation, zenith: number, adjustForElevation: boolean): number {
    return this.getUTCSunRiseSet(date, geoLocation, zenith, adjustForElevation, MeeusCalculator.SolarEvent.SUNSET);
  }

  /**
   * A method that calculates UTC sunrise or sunset as well as any time based on an angle above or below sunset and
   * returns it as a {@code double} in 24-hour format. 5:45:00 AM will return 5.75.
   *
   * @param localDate Used to calculate day of year.
   * @param geoLocation The location information used for astronomical calculation of solar times.
   * @param zenith the azimuth below the vertical zenith of 90°, {@link #adjustZenith adjusted} for refraction, the
   *         sun's radius and (optionally) elevation.
   * @param adjustForElevation Should the time be adjusted for elevation.
   * @param solarEvent if the calculation is for {@link SolarEvent#SUNRISE} or {@link SolarEvent#SUNSET}.
   * @return The UTC time of sunrise or sunset in 24-hour format. 5:45:00 AM will return 5.75, while 5:45 PM will return
   *         17.75. If an error was encountered in the calculation (expected behavior for some locations such as near the
   *         poles, {@link Double#NaN} will be returned.
   * @see #getElevationAdjustment(double)
   */
  private getUTCSunRiseSet(localDate: DateTime, geoLocation: GeoLocation, zenith: number,
                           adjustForElevation: boolean, solarEvent: ValueOf<typeof MeeusCalculator.SolarEvent>): number {
    let elevation: number = 0;
    if (adjustForElevation) {
      if (solarEvent === MeeusCalculator.SolarEvent.SUNRISE) {
        elevation = geoLocation.getSunriseElevation();
      } else {
        elevation = geoLocation.getSunsetElevation();
      }
    }
    const adjustedZenith: number = this.adjustZenith(zenith, elevation, localDate);
    let riseSet: number = this.getSunRiseSetUTC(localDate, geoLocation.getLatitude(), -geoLocation.getLongitude(),
        adjustedZenith, solarEvent);
    riseSet = riseSet / 60;
    return (riseSet % 24 + 24) % 24; // ensure that the time is >= 0 and < 24
  }

  /**
   * {@inheritDoc}
   * @see #getSolarNoonMidnightUTC(double, double, SolarEvent)
   */
  public getUTCNoon(localDate: DateTime, geoLocation: GeoLocation): number {
    let noon: number = this.getSolarNoonMidnightUTC(MeeusCalculator.getJulianDay(localDate),
        -geoLocation.getLongitude(), MeeusCalculator.SolarEvent.NOON);
    noon = noon / 60;
    return (noon % 24 + 24) % 24; // ensure that the time is >= 0 and < 24
  }

  /**
   * {@inheritDoc}
   * @see #getSolarNoonMidnightUTC(double, double, SolarEvent)
   */
  public getUTCMidnight(localDate: DateTime, geoLocation: GeoLocation): number {
    let midnight: number = this.getSolarNoonMidnightUTC(MeeusCalculator.getJulianDay(localDate),
        -geoLocation.getLongitude(), MeeusCalculator.SolarEvent.MIDNIGHT);
    midnight = midnight / 60;
    return (midnight % 24 + 24) % 24; // ensure that the time is >= 0 and < 24
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Universal_Coordinated_Time">Universal Coordinated Time</a> (UTC)
   * of solar noon, or the upcoming midnight (about 12 hours after solar noon) of the given day at the given location, in
   * minutes after 0:00 UTC. Uses the high-accuracy equation of time.
   *
   * @param julianDay The Julian day (UT, for the start of the day).
   * @param longitude The longitude of the observer in degrees (positive west, matching the value passed by the callers).
   * @param solarEvent If the calculation is for {@link SolarEvent#NOON NOON} or {@link SolarEvent#MIDNIGHT MIDNIGHT}.
   * @return the time in minutes after 0:00 UTC.
   */
  private getSolarNoonMidnightUTC(julianDay: number, longitude: number,
                                  solarEvent: ValueOf<typeof MeeusCalculator.SolarEvent>): number {
    // no day-half shift: the loop epoch julianDay + solNoonUTC/1440 already lands on the event
    // First pass: seed includes the 720/1440-minute transit base so the equation of time is sampled near the true
    // transit (the NOAACalculator omits this base in its seed; here it is included for consistency with the loop).
    const base: number = (solarEvent === MeeusCalculator.SolarEvent.NOON) ? 720 : 1440;
    const tnoon: number = this.getJulianCenturiesFromJulianDay(julianDay + longitude / 360);
    let equationOfTime: number = MeeusCalculator.getEquationOfTime(tnoon);
    let solNoonUTC: number = base + (longitude * 4) - equationOfTime; // minutes

    // Refine the equation of time at the calculated transit time.
    for (let i = 0; i < 3; i++) {
      const newt: number = this.getJulianCenturiesFromJulianDay(julianDay + solNoonUTC / 1440);
      equationOfTime = MeeusCalculator.getEquationOfTime(newt);
      solNoonUTC = base + (longitude * 4) - equationOfTime;
    }
    return solNoonUTC;
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Universal_Coordinated_Time">Universal Coordinated Time</a> (UTC)
   * of sunrise or sunset in minutes for the given day at the given location on earth, using the high-accuracy solar
   * declination and equation of time.
   *
   * @param localDate The {@code LocalDate}.
   * @param latitude The latitude of observer in degrees.
   * @param longitude Longitude of observer in degrees (positive west).
   * @param zenith Zenith (already adjusted for refraction / radius / elevation by the caller).
   * @param solarEvent If the calculation is for {@link SolarEvent#SUNRISE SUNRISE} or {@link SolarEvent#SUNSET SUNSET}.
   * @return The UTC time of sunrise or sunset in minutes. {@link Double#NaN} if the event does not occur (e.g. polar day
   *         / night).
   */

  /**
   * The part of a rise / set solution that does not depend on the zenith: the equation of time and the declination at solar noon.
   * Every zman of a day needs the same values, so the last ones calculated are kept in {@link #lastNoonSolution} and reused. The
   * key is every input they depend on (the Julian day, the longitude and {@link #isApplyDeltaT()}), so a cached value is only ever
   * returned for identical inputs, and the results are bit-for-bit identical to calculating them each time. Immutable, so it can be
   * shared between threads and clones.
   */
  private static readonly NoonSolution = class NoonSolution {
    /** The Julian day (0h UT) of the date. */
    public readonly julianDay: number;
    /** The longitude in degrees, positive west. */
    public readonly longitude: number;
    /** The {@link MeeusCalculator#isApplyDeltaT()} setting the values were calculated with. */
    public readonly applyDeltaT: boolean;
    /** The equation of time at noon, in minutes. */
    public readonly equationOfTime: number;
    /** The solar declination at noon, in degrees. */
    public readonly solarDeclination: number;

    /**
     * Creates a noon solution.
     * @param julianDay the Julian day (0h UT) of the date
     * @param longitude the longitude in degrees, positive west
     * @param applyDeltaT whether &Delta;T was applied
     * @param equationOfTime the equation of time at noon, in minutes
     * @param solarDeclination the solar declination at noon, in degrees
     */
    constructor(julianDay: number, longitude: number, applyDeltaT: boolean, equationOfTime: number, solarDeclination: number) {
      this.julianDay = julianDay;
      this.longitude = longitude;
      this.applyDeltaT = applyDeltaT;
      this.equationOfTime = equationOfTime;
      this.solarDeclination = solarDeclination;
    }
  };

  /**
   * The last {@link NoonSolution} calculated. A single entry (callers almost always move one day at a time), so memory use is fixed
   * and nothing accumulates. Swapped atomically as one immutable object, so concurrent callers at most recalculate, and can never see a
   * partial or mismatched entry. Not part of {@link #equals(Object)} or {@link #hashCode()}.
   */
  private lastNoonSolution: InstanceType<typeof MeeusCalculator.NoonSolution> | null = null;

  /**
   * Returns the noon solution for the day and longitude, reusing the last one when every input matches.
   * @param julianDay the Julian day
   * @param longitude the longitude
   * @return the noon solution
   */
  private getNoonSolution(julianDay: number, longitude: number): InstanceType<typeof MeeusCalculator.NoonSolution> {
    const applyDeltaTNow: boolean = this.applyDeltaT; // read the setting once, so the key and the calculation use the same value
    const cached: InstanceType<typeof MeeusCalculator.NoonSolution> | null = this.lastNoonSolution;
    if (cached !== null && cached.julianDay === julianDay && cached.longitude === longitude && cached.applyDeltaT === applyDeltaTNow) {
      return cached;
    }
    const noonmin: number = this.getSolarNoonMidnightUTC(julianDay, longitude, MeeusCalculator.SolarEvent.NOON);
    const tnoon: number = this.getJulianCenturiesFromJulianDay(julianDay + noonmin / 1440);
    const sun: number[] = MeeusCalculator.getSunApparentEclipticCoordinates(tnoon); // shared by the equation of time and the declination
    const solution: InstanceType<typeof MeeusCalculator.NoonSolution> = new MeeusCalculator.NoonSolution(julianDay, longitude, applyDeltaTNow, MeeusCalculator.getEquationOfTime(tnoon, sun),
        MeeusCalculator.getSunDeclination(tnoon, sun));
    if (this.applyDeltaT === applyDeltaTNow) { // only cache if the setting did not change mid calculation
      this.lastNoonSolution = solution;
    }
    return solution;
  }

  /**
   * Calculates sunrise or sunset in minutes after 0h UTC, starting from the cached noon solution and refining it with two
   * further passes at the event time.
   * @param localDate the date
   * @param latitude the latitude in degrees
   * @param longitude the longitude in degrees, positive west
   * @param zenith the zenith in degrees
   * @param solarEvent sunrise or sunset
   * @return minutes after 0h UTC, or {@link Double#NaN} if the sun does not reach the zenith that day
   */
  private getSunRiseSetUTC(localDate: DateTime, latitude: number, longitude: number, zenith: number,
                           solarEvent: ValueOf<typeof MeeusCalculator.SolarEvent>): number {
    const julianDay: number = MeeusCalculator.getJulianDay(localDate);

    // Use the declination at local solar noon as the starting point, then iterate.
    const noon: InstanceType<typeof MeeusCalculator.NoonSolution> = this.getNoonSolution(julianDay, longitude); // independent of the zenith, so shared by every zman of the day
    let equationOfTime: number = noon.equationOfTime;
    let solarDeclination: number = noon.solarDeclination;
    let hourAngle: number = MeeusCalculator.getSunHourAngle(latitude, solarDeclination, zenith, solarEvent);
    if (Number.isNaN(hourAngle)) {
      // Using the Sun's declination at noon, the Sun never reaches this zenith today. But the declination changes
      // during the day (by up to about 0.2° in 12 hours), so the Sun may still just reach it around midnight, when it
      // is at its lowest. Before reporting that there is no event, try again with the declination and equation of time
      // at that solar midnight: the one before sunrise, or the one after sunset.
      const noonmin: number = this.getSolarNoonMidnightUTC(julianDay, longitude, MeeusCalculator.SolarEvent.NOON);
      const midnight: number = noonmin + (solarEvent === MeeusCalculator.SolarEvent.SUNRISE ? -720 : 720);
      const tmidnight: number = this.getJulianCenturiesFromJulianDay(julianDay + midnight / 1440);
      equationOfTime = MeeusCalculator.getEquationOfTime(tmidnight);
      solarDeclination = MeeusCalculator.getSunDeclination(tmidnight);
      hourAngle = MeeusCalculator.getSunHourAngle(latitude, solarDeclination, zenith, solarEvent);
    }
    let delta: number = longitude - MathUtils.radiansToDegrees(hourAngle);
    let timeUTC: number = 720 + (4 * delta) - equationOfTime;

    // Additional passes including the fractional Julian Day for improved accuracy (a third pass over the NOAA
    // implementation's two helps convergence at high latitudes).
    for (let i = 0; i < 2; i++) {
      const newt: number = this.getJulianCenturiesFromJulianDay(julianDay + timeUTC / 1440);
      const sun: number[] = MeeusCalculator.getSunApparentEclipticCoordinates(newt); // shared by the equation of time and the declination
      equationOfTime = MeeusCalculator.getEquationOfTime(newt, sun);
      solarDeclination = MeeusCalculator.getSunDeclination(newt, sun);
      hourAngle = MeeusCalculator.getSunHourAngle(latitude, solarDeclination, zenith, solarEvent);
      if (Number.isNaN(hourAngle)) {
        return NaN;
      }
      delta = longitude - MathUtils.radiansToDegrees(hourAngle);
      timeUTC = 720 + (4 * delta) - equationOfTime;
    }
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

    const julianDay: number = MeeusCalculator.getJulianDay(localDate);
    const solarNoonBase: number = 0.5 - (geoLocation.getLongitude() / 360);
    let dateTime: number = solarNoonBase + ((targetAzimuth === 90) ? 0.25 : 0.75);

    for (let i = 0; i < 3; i++) {
      const julianCenturies: number = this.getJulianCenturiesFromJulianDay(julianDay + dateTime);
      const ratio: number = MeeusCalculator.tanDegrees(MeeusCalculator.getSunDeclination(julianCenturies))
          / MeeusCalculator.tanDegrees(geoLocation.getLatitude());

      if (Number.isNaN(ratio) || ratio > 1 || ratio < -1) { // Handle Tropics, Polar Regions, and Equator line divisions
        return NaN;
      }

      const offset: number = ((targetAzimuth === 90) ? -1 : 1) * (MeeusCalculator.acosDegrees(ratio) / 360);
      dateTime = solarNoonBase + offset - (MeeusCalculator.getEquationOfTime(julianCenturies) / 1440);
    }

    const timeUTC: number = dateTime * 24;
    return (timeUTC % 24 + 24) % 24; // normalize to [0,24) like the sibling UTC methods
  }

  /**
   * @see AstronomicalCalculator#getSolarElevation(ZonedDateTime, GeoLocation)
   */
  public getSolarElevation(date: DateTime, geoLocation: GeoLocation): number {
    return this.getSolarElevationAzimuth(date, geoLocation, false);
  }

  /**
   * @see AstronomicalCalculator#getSolarAzimuth(ZonedDateTime, GeoLocation)
   */
  public getSolarAzimuth(date: DateTime, geoLocation: GeoLocation): number {
    return this.getSolarElevationAzimuth(date, geoLocation, true);
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Celestial_coordinate_system">solar elevation</a> or
   * <a href="https://en.wikipedia.org/wiki/Celestial_coordinate_system">solar azimuth</a> at the given location and
   * time, using the high-accuracy solar declination and equation of time. Elevation is sea-level based and corrected for
   * atmospheric refraction; it is not adjusted for the observer's altitude.
   *
   * @param instant date-time of calculation.
   * @param geoLocation the location for calculating the elevation or azimuth.
   * @param isAzimuth {@code true} for azimuth, {@code false} for elevation.
   * @return solar elevation or azimuth in degrees.
   */
  private getSolarElevationAzimuth(date: DateTime, geoLocation: GeoLocation, isAzimuth: boolean): number {
    const lat: number = geoLocation.getLatitude();
    const lon: number = geoLocation.getLongitude();
    const utc = date.setZone('UTC');
    const fractionalDay: number = (utc.hour + (utc.minute
        + (utc.second + utc.millisecond / 1_000) / 60) / 60) / 24;
    const jc: number = this.getJulianCenturiesFromJulianDay(MeeusCalculator.getJulianDay(utc) + fractionalDay);
    const decl: number = MeeusCalculator.getSunDeclination(jc);
    const eot: number = MeeusCalculator.getEquationOfTime(jc);
    const trueSolarTime: number = ((fractionalDay + eot / 1440 + lon / 360) + 2) % 1;
    const hourAngle: number = trueSolarTime * 2 * Math.PI - Math.PI;
    const cosZenith: number = MeeusCalculator.sinDegrees(lat) * MeeusCalculator.sinDegrees(decl)
        + MeeusCalculator.cosDegrees(lat) * MeeusCalculator.cosDegrees(decl) * Math.cos(hourAngle);
    const zenithDeg: number = MeeusCalculator.acosDegrees(Math.max(-1, Math.min(1, cosZenith)));
    const elevation: number = (90 - zenithDeg) + MeeusCalculator.adjustElevationForRefraction(90 - zenithDeg);
    let azimuth: number;
    const azDenom: number = MeeusCalculator.cosDegrees(lat) * MeeusCalculator.sinDegrees(zenithDeg);

    if (Math.abs(azDenom) > 0.001) {
      const az: number = (MeeusCalculator.sinDegrees(lat) * MeeusCalculator.cosDegrees(zenithDeg) - MeeusCalculator.sinDegrees(decl)) / azDenom;
      azimuth = 180 - MeeusCalculator.acosDegrees(Math.max(-1, Math.min(1, az))) * (hourAngle > 0 ? -1 : 1);
    } else {
      azimuth = lat > 0 ? 180 : 0;
    }
    return isAzimuth ? (azimuth + 360) % 360 : elevation;
  }

  /**
   * Apply an atmospheric refraction adjustment to the solar elevation (same model used by {@link NOAACalculator}).
   * @param elevation the elevation to adjust.
   * @return the refraction adjustment in degrees.
   */
  private static adjustElevationForRefraction(elevation: number): number {
    if (elevation > 85) {
      return 0;
    }
    const te: number = MeeusCalculator.tanDegrees(elevation);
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
   * Return the <a href="https://en.wikipedia.org/wiki/Hour_angle">hour angle</a> of the sun in radians for the given
   * latitude, declination and zenith.
   * @param latitude the latitude of observer in degrees.
   * @param solarDeclination the declination of the sun in degrees.
   * @param zenith the (adjusted) zenith in degrees.
   * @param solarEvent {@link SolarEvent#SUNRISE} or {@link SolarEvent#SUNSET}.
   * @return the hour angle in radians, or {@link Double#NaN} if the sun does not reach the zenith on that day.
   */
  private static getSunHourAngle(latitude: number, solarDeclination: number, zenith: number,
                                 solarEvent: ValueOf<typeof MeeusCalculator.SolarEvent>): number {
    const ratio: number = MeeusCalculator.cosDegrees(zenith) / (MeeusCalculator.cosDegrees(latitude) * MeeusCalculator.cosDegrees(solarDeclination))
        - MeeusCalculator.tanDegrees(latitude) * MeeusCalculator.tanDegrees(solarDeclination);
    if (ratio < -1 || ratio > 1) {
      return NaN; // the sun never reaches this zenith (polar day / night)
    }
    let hourAngle: number = Math.acos(ratio);
    if (solarEvent === MeeusCalculator.SolarEvent.SUNSET) {
      hourAngle = -hourAngle;
    }
    return hourAngle;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Time scales
  // ---------------------------------------------------------------------------------------------------------------

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Julian_day">Julian day</a> for the start (0h UT) of the given
   * date. Fractional days / time of day should be added later. (Meeus, chapter 7.)
   * @param localDate the {@code LocalDate}.
   * @return the Julian day for 0h UT of the date.
   */
  private static getJulianDay(localDate: DateTime): number {
    let { year, month } = localDate;
    const { day } = localDate;
    if (month <= 2) {
      year -= 1;
      month += 12;
    }
    const a: number = Math.trunc(year / 100);
    const b: number = 2 - a + Math.trunc(a / 4);
    return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + b - 1524.5;
  }

  /**
   * Convert a Universal-Time <a href="https://en.wikipedia.org/wiki/Julian_day">Julian day</a> to Julian centuries
   * since <a href="https://en.wikipedia.org/wiki/Epoch_(astronomy)#J2000">J2000.0</a> in <b>Terrestrial Time</b>. When
   * {@link #applyDeltaT} is {@code true} the {@link #getDeltaT(double) ΔT} (TT - UT) offset is
   * added so that the solar-position series, which are defined in TT, are evaluated correctly.
   * @param julianDayUT the UT Julian day to convert.
   * @return the Terrestrial-Time centuries since J2000.0.
   */
  private getJulianCenturiesFromJulianDay(julianDayUT: number): number {
    let jde: number = julianDayUT;
    if (this.applyDeltaT) {
      jde += MeeusCalculator.getDeltaT(julianDayUT) / 86400; // ΔT is in seconds; convert to days
    }
    return (jde - MeeusCalculator.JULIAN_DAY_JAN_1_2000) / MeeusCalculator.JULIAN_DAYS_PER_CENTURY;
  }

  /**
   * Estimate <a href="https://en.wikipedia.org/wiki/%CE%94T_(timekeeping)">ΔT</a> = TT - UT in
   * seconds for the given Julian day, using the polynomial expressions of Espenak and Meeus. The value is
   * approximate (especially in the far past / future) but accurate to a few seconds for the modern era, which is well
   * within the precision relevant here.
   * @param julianDay the (UT) Julian day.
   * @return ΔT in seconds.
   */
  private static getDeltaT(julianDay: number): number {
    const year: number = 2000 + (julianDay - MeeusCalculator.JULIAN_DAY_JAN_1_2000) / 365.25;
    let t: number;
    if (year >= 2005 && year < 2050) {
      t = year - 2000;
      return 62.92 + 0.32217 * t + 0.005589 * t * t;
    } else if (year >= 1986 && year < 2005) {
      t = year - 2000;
      return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t
          + 0.000651814 * Math.pow(t, 4) + 0.00002373599 * Math.pow(t, 5);
    } else if (year >= 1961 && year < 1986) {
      t = year - 1975;
      return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718;
    } else if (year >= 2050 && year < 2150) {
      return -20 + 32 * Math.pow((year - 1820) / 100, 2) - 0.5628 * (2150 - year);
    } // generic parabola of Espenak and Meeus for dates well outside the calibrated range
    const u: number = (year - 1820) / 100;
    return -20 + 32 * u * u;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // High-accuracy solar position (Meeus chapters 22, 25, 28 with abridged VSOP87, Appendix III)
  // ---------------------------------------------------------------------------------------------------------------

  /**
   * Return the apparent <a href="https://en.wikipedia.org/wiki/Declination">declination</a> of the sun in degrees,
   * computed from the apparent geocentric ecliptic coordinates derived from the VSOP87 series.
   * @param julianCenturies Terrestrial-Time centuries since J2000.0.
   * @return the sun's apparent declination in degrees.
   */
  private static getSunDeclination(julianCenturies: number): number;
  /**
   * {@link #getSunDeclination(double)} from already calculated apparent ecliptic coordinates.
   * @param julianCenturies the Julian centuries (TT)
   * @param sun {@link #getSunApparentEclipticCoordinates(double)} for the same time
   * @return the declination in degrees
   */
  private static getSunDeclination(julianCenturies: number, sun: number[]): number; // {lambda, beta} in degrees
  private static getSunDeclination(julianCenturies: number,
                                   sun: number[] = MeeusCalculator.getSunApparentEclipticCoordinates(julianCenturies)): number {
    const lambda: number = sun[0];
    const beta: number = sun[1];
    const epsilon: number = MeeusCalculator.getTrueObliquity(julianCenturies);
    const sinDec: number = MeeusCalculator.sinDegrees(beta) * MeeusCalculator.cosDegrees(epsilon)
        + MeeusCalculator.cosDegrees(beta) * MeeusCalculator.sinDegrees(epsilon) * MeeusCalculator.sinDegrees(lambda);
    return MeeusCalculator.asinDegrees(sinDec);
  }

  /**
   * Calculates the sun's right ascension from already calculated apparent ecliptic coordinates.
   * @param julianCenturies the Julian centuries (TT)
   * @param sun {@link #getSunApparentEclipticCoordinates(double)} for the same time
   * @return the right ascension in degrees
   */
  private static getSunRightAscension(julianCenturies: number, sun: number[]): number {
    const lambda: number = sun[0];
    const beta: number = sun[1];
    const epsilon: number = MeeusCalculator.getTrueObliquity(julianCenturies);
    const y: number = MeeusCalculator.sinDegrees(lambda) * MeeusCalculator.cosDegrees(epsilon)
        - MeeusCalculator.tanDegrees(beta) * MeeusCalculator.sinDegrees(epsilon);
    const x: number = MeeusCalculator.cosDegrees(lambda);
    const ra: number = MathUtils.radiansToDegrees(Math.atan2(y, x));
    return (ra % 360 + 360) % 360;
  }

  /**
   * Return the sun's <b>apparent</b> geocentric ecliptic longitude and latitude in degrees, built from the Earth's
   * heliocentric VSOP87 position with the FK5 frame correction, nutation in longitude and the aberration of light
   * applied (Meeus chapter 25).
   * @param julianCenturies Terrestrial-Time centuries since J2000.0.
   * @return a two-element array {apparent longitude λ, apparent latitude β} in degrees.
   */
  private static getSunApparentEclipticCoordinates(julianCenturies: number): number[] {
    const tau: number = julianCenturies / 10; // Julian millennia
    const earthL: number = MathUtils.radiansToDegrees(MeeusCalculator.sumSeries(MeeusCalculator.EARTH_L, tau)); // Earth heliocentric longitude (deg)
    const earthB: number = MathUtils.radiansToDegrees(MeeusCalculator.sumSeries(MeeusCalculator.EARTH_B, tau)); // Earth heliocentric latitude (deg)
    const earthR: number = MeeusCalculator.sumSeries(MeeusCalculator.EARTH_R, tau); // Earth radius vector (AU)

    // Geocentric position of the Sun is diametrically opposite the heliocentric Earth.
    let theta: number = earthL + 180; // geocentric longitude (deg), dynamical (VSOP87) frame
    let beta: number = -earthB; // geocentric latitude (deg)

    // FK5 frame correction (Meeus 25.9): convert from the VSOP87 dynamical frame to FK5.
    const lambdaPrime: number = theta - 1.397 * julianCenturies - 0.00031 * julianCenturies * julianCenturies;
    const deltaLongFK5: number = -0.09033 + 0.03916 * (MeeusCalculator.cosDegrees(lambdaPrime) + MeeusCalculator.sinDegrees(lambdaPrime)) * MeeusCalculator.tanDegrees(beta);
    const deltaLatFK5: number = 0.03916 * (MeeusCalculator.cosDegrees(lambdaPrime) - MeeusCalculator.sinDegrees(lambdaPrime));
    theta += deltaLongFK5 / 3600;
    beta += deltaLatFK5 / 3600;

    // Nutation in longitude (apparent place) and aberration of light.
    const nut: number[] = MeeusCalculator.getNutation(julianCenturies); // {Δψ, Δε} in arc-seconds
    const aberration: number = -20.4898 / earthR; // arc-seconds (Meeus 25, abridged)
    const lambda: number = theta + nut[0] / 3600 + aberration / 3600;

    return [(lambda % 360 + 360) % 360, beta];
  }

  /**
   * Return the true <a href="https://en.wikipedia.org/wiki/Axial_tilt">obliquity of the ecliptic</a> ε =
   * ε<sub>0</sub> + Δε in degrees (mean obliquity, Meeus 22.2, plus nutation in
   * obliquity).
   * @param julianCenturies Terrestrial-Time centuries since J2000.0.
   * @return the true obliquity in degrees.
   */
  private static getTrueObliquity(julianCenturies: number): number {
    const seconds: number = 21.448 - julianCenturies
        * (46.8150 + julianCenturies * (0.00059 - julianCenturies * 0.001813));
    const epsilon0: number = 23 + (26 + (seconds / 60)) / 60;
    const deltaEpsilon: number = MeeusCalculator.getNutation(julianCenturies)[1] / 3600;
    return epsilon0 + deltaEpsilon;
  }

  /**
   * Return the principal terms of the nutation in longitude (Δψ) and obliquity (Δε) in
   * arc-seconds (Meeus chapter 22, abridged). These dominant terms give sub-arc-second accuracy in the nutation, which
   * is far beyond what is required here; the full IAU 1980 series can be substituted for textbook precision.
   * @param julianCenturies Terrestrial-Time centuries since J2000.0.
   * @return a two-element array {Δψ, Δε} in arc-seconds.
   */
  private static getNutation(julianCenturies: number): number[] {
    const t: number = julianCenturies;
    const omega: number = 125.04452 - 1934.136261 * t + 0.0020708 * t * t + t * t * t / 450000; // moon's ascending node
    const lSun: number = 280.4665 + 36000.7698 * t; // mean longitude of the sun
    const lMoon: number = 218.3165 + 481267.8813 * t; // mean longitude of the moon
    const deltaPsi: number = -17.20 * MeeusCalculator.sinDegrees(omega) - 1.32 * MeeusCalculator.sinDegrees(2 * lSun)
        - 0.23 * MeeusCalculator.sinDegrees(2 * lMoon) + 0.21 * MeeusCalculator.sinDegrees(2 * omega);
    const deltaEpsilon: number = 9.20 * MeeusCalculator.cosDegrees(omega) + 0.57 * MeeusCalculator.cosDegrees(2 * lSun)
        + 0.10 * MeeusCalculator.cosDegrees(2 * lMoon) - 0.09 * MeeusCalculator.cosDegrees(2 * omega);
    return [deltaPsi, deltaEpsilon];
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Equation_of_time">equation of time</a> - apparent minus
   * mean solar time - in minutes of time, following Meeus chapter 28 (E = L<sub>0</sub> - 0.0057183°
   * - α + Δψ·cos ε). The sign convention matches {@link NOAACalculator} so the
   * rise/set formulas are interchangeable.
   * @param julianCenturies Terrestrial-Time centuries since J2000.0.
   * @return the equation of time in minutes of time.
   */
  private static getEquationOfTime(julianCenturies: number): number;
  /**
   * {@link #getEquationOfTime(double)} from already calculated apparent ecliptic coordinates.
   * @param julianCenturies the Julian centuries (TT)
   * @param sun {@link #getSunApparentEclipticCoordinates(double)} for the same time
   * @return the equation of time in minutes
   */
  private static getEquationOfTime(julianCenturies: number, sun: number[]): number;
  private static getEquationOfTime(julianCenturies: number,
                                   sun: number[] = MeeusCalculator.getSunApparentEclipticCoordinates(julianCenturies)): number {
    const tau: number = julianCenturies / 10;
    // Mean longitude of the sun (Meeus 28.1), in degrees.
    let l0: number = 280.4664567 + tau * (360007.6982779 + tau * (0.03032028
        + tau * (1 / 49931 - tau * (1 / 15300 + tau / 2000000))));
    l0 = (l0 % 360 + 360) % 360;
    const alpha: number = MeeusCalculator.getSunRightAscension(julianCenturies, sun);
    const nut: number[] = MeeusCalculator.getNutation(julianCenturies);
    const epsilon: number = MeeusCalculator.getTrueObliquity(julianCenturies);
    let e: number = l0 - 0.0057183 - alpha + (nut[0] / 3600) * MeeusCalculator.cosDegrees(epsilon); // degrees
    // Reduce to (-180, 180] so the *4 conversion gives the customary +/- ~16 minute range.
    e = ((e + 180) % 360 + 360) % 360 - 180;
    return e * 4; // 1 degree = 4 minutes of time
  }

  /**
   * Evaluate a VSOP87 series of the form Σ<sub>n</sub> (Σ<sub>i</sub> A<sub>i</sub>·cos(B<sub>i</sub>
   * + C<sub>i</sub>·τ)) · τ<sup>n</sup>, where the coefficients are stored in 1e-8 of the series'
   * native unit (radians for longitude/latitude, AU for the radius vector).
   * @param series the series, indexed as {@code series[n][term][{A, B, C}]}.
   * @param tau the time in Julian millennia from J2000.0.
   * @return the evaluated quantity (radians or AU).
   */
  private static sumSeries(series: number[][][], tau: number): number {
    let total: number = 0;
    let tauPow: number = 1;
    for (const terms of series) {
      let sum: number = 0;
      for (const term of terms) {
        sum += term[0] * Math.cos(term[1] + term[2] * tau);
      }
      total += sum * tauPow;
      tauPow *= tau;
    }
    return total / 1.0e8;
  }

  /**
   * Earth heliocentric longitude series L0..L5. Abridged VSOP87 Earth series (Meeus, Astronomical Algorithms 2nd ed., Appendix
   * III). Each term is {A, B, C}; the series value is Σ A·cos(B + C·τ), τ in Julian millennia, result in 1e-8 rad (L, B) or
   * 1e-8 AU (R).
   */
  private static readonly EARTH_L: number[][][] = [
    [ // L0
      [175347046, 0, 0], [3341656, 4.6692568, 6283.07585], [34894, 4.6261, 12566.1517],
      [3497, 2.7441, 5753.3849], [3418, 2.8289, 3.5231], [3136, 3.6277, 77713.7715],
      [2676, 4.4181, 7860.4194], [2343, 6.1352, 3930.2097], [1324, 0.7425, 11506.7698],
      [1273, 2.0371, 529.6910], [1199, 1.1096, 1577.3435], [990, 5.233, 5884.927],
      [902, 2.045, 26.298], [857, 3.508, 398.149], [780, 1.179, 5223.694],
      [753, 2.533, 5507.553], [505, 4.583, 18849.228], [492, 4.205, 775.523],
      [357, 2.920, 0.067], [317, 5.849, 11790.629], [284, 1.899, 796.298],
      [271, 0.315, 10977.079], [243, 0.345, 5486.778], [206, 4.806, 2544.314],
      [205, 1.869, 5573.143], [202, 2.458, 6069.777], [156, 0.833, 213.299],
      [132, 3.411, 2942.463], [126, 1.083, 20.775], [115, 0.645, 0.980],
      [103, 0.636, 4694.003], [102, 0.976, 15720.839], [102, 4.267, 7.114],
      [99, 6.21, 2146.17], [98, 0.68, 155.42], [86, 5.98, 161000.69],
      [85, 1.30, 6275.96], [85, 3.67, 71430.70], [80, 1.81, 17260.15],
      [79, 3.04, 12036.46], [75, 1.76, 5088.63], [74, 3.50, 3154.69],
      [74, 4.68, 801.82], [70, 0.83, 9437.76], [62, 3.98, 8827.39],
      [61, 1.82, 7084.90], [57, 2.78, 6286.60], [56, 4.39, 14143.50],
      [56, 3.47, 6279.55], [52, 0.19, 12139.55], [52, 1.33, 1748.02],
      [51, 0.28, 5856.48], [49, 0.49, 1194.45], [41, 5.37, 8429.24],
      [41, 2.40, 19651.05], [39, 6.17, 10447.39], [37, 6.04, 10213.29],
      [37, 2.57, 1059.38], [36, 1.71, 2352.87], [36, 1.78, 6812.77],
      [33, 0.59, 17789.85], [30, 0.44, 83996.85], [30, 2.74, 1349.87],
      [25, 3.16, 4690.48],
    ],
    [ // L1
      [628331966747, 0, 0], [206059, 2.678235, 6283.07585], [4303, 2.6351, 12566.1517],
      [425, 1.590, 3.523], [119, 5.796, 26.298], [109, 2.966, 1577.344],
      [93, 2.59, 18849.23], [72, 1.14, 529.69], [68, 1.87, 398.15],
      [67, 4.41, 5507.55], [59, 2.89, 5223.69], [56, 2.17, 155.42],
      [45, 0.40, 796.30], [36, 0.47, 775.52], [29, 2.65, 7.11],
      [21, 5.34, 0.98], [19, 1.85, 5486.78], [19, 4.97, 213.30],
      [17, 2.99, 6275.96], [16, 0.03, 2544.31], [16, 1.43, 2146.17],
      [15, 1.21, 10977.08], [12, 2.83, 1748.02], [12, 3.26, 5088.63],
      [12, 5.27, 1194.45], [12, 2.08, 4694.00], [11, 0.77, 553.57],
      [10, 1.30, 6286.60], [10, 4.24, 1349.87], [9, 2.70, 242.73],
      [9, 5.64, 951.72], [8, 5.30, 2352.87], [6, 2.65, 9437.76],
      [6, 4.67, 4690.48],
    ],
    [ // L2
      [52919, 0, 0], [8720, 1.0721, 6283.0758], [309, 0.867, 12566.152],
      [27, 0.05, 3.52], [16, 5.19, 26.30], [16, 3.68, 155.42],
      [10, 0.76, 18849.23], [9, 2.06, 77713.77], [7, 0.83, 775.52],
      [5, 4.66, 1577.34], [4, 1.03, 7.11], [4, 3.44, 5573.14],
      [3, 5.14, 796.30], [3, 6.05, 5507.55], [3, 1.19, 242.73],
      [3, 6.12, 529.69], [3, 0.31, 398.15], [3, 2.28, 553.57],
      [2, 4.38, 5223.69], [2, 3.75, 0.98],
    ],
    [ // L3
      [289, 5.844, 6283.076], [35, 0, 0], [17, 5.49, 12566.15],
      [3, 5.20, 155.42], [1, 4.72, 3.52], [1, 5.30, 18849.23], [1, 5.97, 242.73],
    ],
    [ // L4
      [114, 3.142, 0], [8, 4.13, 6283.08], [1, 3.84, 12566.15],
    ],
    [ // L5
      [1, 3.14, 0],
    ],
  ];

  /** Earth heliocentric latitude series B0..B1. */
  private static readonly EARTH_B: number[][][] = [
    [ // B0
      [280, 3.199, 84334.662], [102, 5.422, 5507.553], [80, 3.88, 5223.69],
      [44, 3.70, 2352.87], [32, 4.00, 1577.34],
    ],
    [ // B1
      [9, 3.90, 5507.55], [6, 1.73, 5223.69],
    ],
  ];

  /** Earth radius-vector series R0..R4 (AU). */
  private static readonly EARTH_R: number[][][] = [
    [ // R0
      [100013989, 0, 0], [1670700, 3.0984635, 6283.07585], [13956, 3.05525, 12566.1517],
      [3084, 5.1985, 77713.7715], [1628, 1.1739, 5753.3849], [1576, 2.8469, 7860.4194],
      [925, 5.453, 11506.770], [542, 4.564, 3930.210], [472, 3.661, 5884.927],
      [346, 0.964, 5507.553], [329, 5.900, 5223.694], [307, 0.299, 5573.143],
      [243, 4.273, 11790.629], [212, 5.847, 1577.344], [186, 5.022, 10977.079],
      [175, 3.012, 18849.228], [110, 5.055, 5486.778], [98, 0.89, 6069.78],
      [86, 5.69, 15720.84], [86, 1.27, 161000.69], [65, 0.27, 17260.15],
      [63, 0.92, 529.69], [57, 2.01, 83996.85], [56, 5.24, 71430.70],
      [49, 3.25, 2544.31], [47, 2.58, 775.52], [45, 5.54, 9437.76],
      [43, 6.01, 6275.96], [39, 5.36, 4694.00], [38, 2.39, 8827.39],
      [37, 0.83, 19651.05], [37, 4.90, 12139.55], [36, 1.67, 12036.46],
      [35, 1.84, 2942.46], [33, 0.24, 7084.90], [32, 0.18, 5088.63],
      [32, 1.78, 398.15], [28, 1.21, 6286.60], [28, 1.90, 6279.55],
      [26, 4.59, 10447.39],
    ],
    [ // R1
      [103019, 1.10749, 6283.07585], [1721, 1.0644, 12566.1517], [702, 3.142, 0],
      [32, 1.02, 18849.23], [31, 2.84, 5507.55], [25, 1.32, 5223.69],
      [18, 1.42, 1577.34], [10, 5.91, 10977.08], [9, 1.42, 6275.96], [9, 0.27, 5486.78],
    ],
    [ // R2
      [4359, 5.7846, 6283.0758], [124, 5.579, 12566.152], [12, 3.14, 0],
      [9, 3.63, 77713.77], [6, 1.87, 5573.14], [3, 5.47, 18849.23],
    ],
    [ // R3
      [145, 4.273, 6283.076], [7, 3.92, 12566.15],
    ],
    [ // R4
      [4, 2.56, 6283.08],
    ],
  ];

  /**
   * {@inheritDoc}
   * <p>
   * Two {@code MeeusCalculator} instances are considered equal if their {@link #isApplyDeltaT()} value is identical.
   *
   * @param object the reference object with which to compare
   * @return {@inheritDoc}
   */
  public override equals(object: unknown): boolean {
    if (!super.equals(object)) {
      return false;
    }
    return this.applyDeltaT === (object as MeeusCalculator).applyDeltaT;
  }
}
