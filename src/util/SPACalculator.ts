/* eslint-disable max-classes-per-file */
import { DateTime } from 'luxon';

import { GeoLocation } from './GeoLocation.ts';
import { AstronomicalCalculator } from './AstronomicalCalculator.ts';
import { MathUtils } from '../polyfills/Utils.ts';
import type { ValueOf } from '../polyfills/Utils.ts';
import { IllegalArgumentException } from '../polyfills/errors.ts';

/**
 * Implementation of solar times using the <a href="https://midcdmz.nrel.gov/spa/">Solar Position Algorithm (SPA)</a>. This was the
 * work of Ibrahim Reda and Afshin Andreas (NREL/TP-560-34302, <a href="https://doi.org/10.1016/j.solener.2003.12.003">Solar Energy
 * 76 (2004) 577-589</a>). SPA computes the Earth's heliocentric position from the <a href=
 * "https://en.wikipedia.org/wiki/VSOP_(planets)">VSOP87</a> series, applies nutation, aberration and the obliquity of the ecliptic
 * to obtain the Sun's apparent geocentric right ascension and declination, then performs the full <b>topocentric</b> reduction -
 * observer parallax (using latitude, longitude and elevation) and atmospheric refraction - to yield the observed topocentric zenith
 * and azimuth. Its stated uncertainty is ±0.0003° (about one arc-second) for the years −2000 to +6000.
 *
 * <p><b>Refraction is fully configurable through the parent {@link AstronomicalCalculator}.</b> Many SPA ports hardcode their
 * refraction model (and even their solar radius); this one does not:
 * <ul>
 * <li><b>Sunrise / sunset (the geometric 90° zenith only).</b> The horizon geometry is taken entirely from the parent's {@link
 *     #adjustZenith(double, double, LocalDate)}: {@link #getRefraction()} / {@link #setRefraction(double)} (default 0.5667° / 34′);
 *     the solar radius - the date-based {@link #getApparentSolarRadius(LocalDate)} by default (it varies slightly day to day), or the
 *     fixed {@link #getSolarRadius()} (default 0.26667° / 16′) when {@link #isUseApparentSolarRadius()} is {@code false};
 *     and the {@link #getElevationAdjustment(double) elevation dip}. SPA's own atmospheric refraction is <em>not</em> applied on this
 *     path - the calculator solves for the geometric (parallax-included, un-refracted) center of the Sun reaching the parent-supplied
 *     zenith, exactly as {@link NOAACalculator} and {@link MeeusCalculator} do. The parent only adds these corrections when the
 *     zenith is exactly 90°, so {@link #setRefraction(double)} and {@link #setSolarRadius(double)} change sunrise / sunset (and any
 *     90°-based time) and nothing else.</li>
 * <li><b>Twilight and depression-angle <em>zmanim</em> (e.g. <em>alos</em> / <em>tzais</em> at 16.1°, 19.8°).</b> These pass a zenith
 *     other than 90°, so {@link #adjustZenith(double, double, LocalDate)} adds nothing: no refraction, no solar radius. The time is
 *     solved for the Sun's <em>true geometric</em> depression, as such <em>zmanim</em> are defined. None of {@link
 *     #setRefraction(double)}, {@link #setSolarRadius(double)}, {@link #setPressure(double)} or {@link #setTemperature(double)}
 *     affect them.</li>
 * <li><b>Instantaneous {@link #getSolarElevation(Instant, GeoLocation) elevation} / {@link #getSolarAzimuth(Instant, GeoLocation)
 *     azimuth} only.</b> Here the full SPA (Reda-Andreas / Sæmundsson) atmospheric-refraction model is used, with its horizon
 *     parameter taken from the parent's {@link #getRefraction()} and the {@link #setPressure(double) pressure} and {@link
 *     #setTemperature(double) temperature} settable. <b>These two settings affect this path and only this path</b> - they have no
 *     effect on sunrise, sunset, twilight or any depression-angle <em>zman</em>. (Note that within the KosherJava calendar nothing
 *     calls  {@link #getSolarElevation(Instant, GeoLocation)} / {@code #getSolarAzimuth(Instant, GeoLocation)}; they are direct-query
 *     methods, so in normal calendar use the pressure and temperature settings are inert.)</li>
 * </ul>
 *
 * <p><b>ΔT</b> (TT − UT) is integral to SPA and is applied here. It defaults to an Espenak-Meeus estimate but can be overridden
 * exactly via {@link #setDeltaTOverride(Double)} (the published SPA test case fixes ΔT = 67 seconds), or disabled via {@link
 * #setApplyDeltaT(boolean)}.
 *
 * <p><b>Topocentric note.</b> Unlike {@link NOAACalculator#getSolarElevation(Instant, GeoLocation)} (sea-level, altitude-independent),
 * this calculator's elevation / azimuth are genuinely topocentric: the observer's {@link GeoLocation#getElevation() elevation} feeds
 * the parallax term. The {@code adjustForElevation} flag on sunrise / sunset continues to control only the geometric horizon
 * <em>dip</em> via the parent.
 *
 * <p><b>Coefficient coverage.</b> The VSOP87 Earth tables are the abridged Appendix III set (validated to about 0.1′ against Meeus's
 * worked example), and the nutation uses the principal terms. These give a few arc-seconds of accuracy - vastly beyond any
 * <em>zmanim</em> requirements. For the full published SPA ±0.0003° envelope, the VSOP87 tables and the IAU 1980 nutation series can
 * be extended without changing the algorithm.
 *
 * @author © Eliyahu Hershfeld 2026; NREL SPA (Reda and Andreas) port
 */
export class SPACalculator extends AstronomicalCalculator {
  /**
   * {@inheritDoc} This calculator's results depend only on the arguments and on settings whose setters clear the cache.
   */
  // eslint-disable-next-line class-methods-use-this
  protected override isResultCacheable(): boolean {
    return true;
  }

  /** The <a href="https://en.wikipedia.org/wiki/Julian_day">Julian day</a> of J2000.0. */
  private static readonly JULIAN_DAY_JAN_1_2000: number = 2451545;

  /** Julian days per century. */
  private static readonly JULIAN_DAYS_PER_CENTURY: number = 36525;

  /** Whether to apply the ΔT (TT−UT) correction. Defaults to {@code true}. */
  private applyDeltaT: boolean = true;

  /** An explicit ΔT (seconds) override; {@code null} means estimate it from the date. */
  private deltaTOverride: number | null = null;

  /** Annual average local pressure in millibars, used by the SPA refraction model. Default 1013.25. */
  private pressure: number = 1013.25;

  /** Annual average local temperature in °C, used by the SPA refraction model. Default 10. */
  private temperature: number = 10;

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
   * The part of a rise / set solution that does not depend on the zenith: the declination and the equation of time at solar
   * noon. Every zman of a day needs the same values, so the last one calculated is kept in {@link #lastNoonSolution} and reused.
   * The key is every input the values depend on (the Julian day, the longitude and the two &Delta;T settings), so a cached value is
   * only ever returned for identical inputs, and the results are bit-for-bit identical to calculating them each time. Immutable, so
   * it can be shared between threads and clones.
   */
  private static readonly NoonSolution = class NoonSolution {
    /** The Julian day (0h UT) of the date. */
    public readonly jdDay: number;
    /** The longitude in degrees, positive west. */
    public readonly lonWest: number;
    /** The {@link SPACalculator#isApplyDeltaT()} setting the values were calculated with. */
    public readonly applyDeltaT: boolean;
    /** The &Delta;T override the values were calculated with, or {@code null} for the estimate. */
    public readonly deltaTOverride: number | null;
    /** The solar declination at noon, in degrees. */
    public readonly declNoon: number;
    /** The equation of time at noon, in minutes. */
    public readonly eot: number;

    /**
     * Creates a noon solution.
     * @param jdDay the Julian day (0h UT) of the date
     * @param lonWest the longitude in degrees, positive west
     * @param applyDeltaT whether &Delta;T was applied
     * @param deltaTOverride the &Delta;T override, or {@code null}
     * @param declNoon the solar declination at noon, in degrees
     * @param eot the equation of time at noon, in minutes
     */
    constructor(jdDay: number, lonWest: number, applyDeltaT: boolean, deltaTOverride: number | null, declNoon: number, eot: number) {
      this.jdDay = jdDay;
      this.lonWest = lonWest;
      this.applyDeltaT = applyDeltaT;
      this.deltaTOverride = deltaTOverride;
      this.declNoon = declNoon;
      this.eot = eot;
    }

    /**
     * Whether this solution was calculated for exactly these inputs.
     * @param jdDay the Julian day (0h UT) of the date
     * @param lonWest the longitude in degrees, positive west
     * @param applyDeltaT whether &Delta;T is applied
     * @param deltaTOverride the &Delta;T override, or {@code null}
     * @return true if every input matches
     */
    public matches(jdDay: number, lonWest: number, applyDeltaT: boolean, deltaTOverride: number | null): boolean {
      // Java's Objects.equals() on a Double: NaN equals NaN, and 0.0 differs from -0.0, as with Object.is().
      return this.jdDay === jdDay && this.lonWest === lonWest && this.applyDeltaT === applyDeltaT
          && Object.is(this.deltaTOverride, deltaTOverride);
    }
  };

  /**
   * The last {@link NoonSolution} calculated. A single entry (callers almost always move one day at a time), so memory use is fixed
   * and nothing accumulates. Swapped atomically as one immutable object, so concurrent callers at most recalculate, and can never see a
   * partial or mismatched entry. Not part of {@link #equals(Object)} or {@link #hashCode()}.
   */
  private lastNoonSolution: InstanceType<typeof SPACalculator.NoonSolution> | null = null;

  /**
   * Returns the noon solution for the day and longitude, reusing the last one when every input matches.
   * @param jdDay the Julian day
   * @param lonWest the longitude, positive west
   * @return the noon solution
   */
  private getNoonSolution(jdDay: number, lonWest: number): InstanceType<typeof SPACalculator.NoonSolution> {
    const applyDeltaTNow: boolean = this.applyDeltaT; // read the settings once, so the key and the calculation use the same values
    const deltaTOverrideNow: number | null = this.deltaTOverride;
    const cached: InstanceType<typeof SPACalculator.NoonSolution> | null = this.lastNoonSolution;
    if (cached !== null && cached.matches(jdDay, lonWest, applyDeltaTNow, deltaTOverrideNow)) {
      return cached;
    }
    const noonMin: number = this.solveNoonMidnight(jdDay, lonWest, SPACalculator.SolarEvent.NOON);
    const declNoon: number = this.solarCoords(jdDay + noonMin / 1440)[1];
    const eot: number = this.equationOfTime(jdDay + noonMin / 1440);
    const solution: InstanceType<typeof SPACalculator.NoonSolution> = new SPACalculator.NoonSolution(jdDay, lonWest, applyDeltaTNow, deltaTOverrideNow, declNoon, eot);
    // only cache if the settings did not change mid calculation
    if (this.applyDeltaT === applyDeltaTNow && Object.is(this.deltaTOverride, deltaTOverrideNow)) {
      this.lastNoonSolution = solution;
    }
    return solution;
  }

  /** Default constructor of the SPACalculator. */
  // eslint-disable-next-line @typescript-eslint/no-useless-constructor
  constructor() {
    super();
  }

  /**
   * @see AstronomicalCalculator#getCalculatorName()
   */
  // eslint-disable-next-line class-methods-use-this
  public getCalculatorName(): string {
    return 'NREL Solar Position Algorithm';
  }

  /**
   * Sets to apply ΔT {@code true} (default), or {@code false} to omit it (UT = TT).
   * @param applyDeltaT {@code true} (default) to apply ΔT, {@code false} to omit it (UT = TT).
   * @see #isApplyDeltaT()
   */
  public setApplyDeltaT(applyDeltaT: boolean): void {
    this.applyDeltaT = applyDeltaT;
    this.clearResultCache();
  }

  /**
   * Returns whether the ΔT correction is being applied. @see #setApplyDeltaT(boolean).
   * @return whether the ΔT correction is being applied. @see #setApplyDeltaT(boolean)
   * */
  public isApplyDeltaT(): boolean {
    return this.applyDeltaT;
  }

  /**
   * Override the estimated ΔT with an explicit value in seconds (for example 67 seconds for the published SPA test
   * case), or {@code null} to revert to the date-based estimate.
   * @param deltaTSeconds ΔT in seconds, or {@code null} to estimate.
   */
  public setDeltaTOverride(deltaTSeconds: number | null): void {
    this.deltaTOverride = deltaTSeconds;
    this.clearResultCache();
  }

  /**
   * Return the explicit ΔT (TT - UT) override in seconds, or {@code null} if ΔT is being estimated from the
   * date (the default). Note that this returns the override setting, not the estimated value in use.
   * @return the explicit ΔT override in seconds, or {@code null} if it is being estimated from the date.
   * @see #setDeltaTOverride(Double)
   */
  public getDeltaTOverride(): number | null {
    return this.deltaTOverride;
  }

  /**
   * Set the annual average local pressure used by the SPA atmospheric-refraction model. <b>This affects only
   * {@link #getSolarElevation(Instant, GeoLocation)} and {@link #getSolarAzimuth(Instant, GeoLocation)}</b>; it has no
   * effect on sunrise, sunset, twilight or any depression-angle <em>zman</em>, whose refraction (if any) comes from the
   * parent's fixed {@link #getRefraction()}. See the class documentation.
   * @param pressureMillibars the pressure in millibars (hPa).
   */
  public setPressure(pressureMillibars: number): void {
    this.pressure = pressureMillibars;
    this.clearResultCache();
  }

  /**
   * Return the pressure in millibars used by the refraction model.
   * @return the pressure in millibars used by the refraction model.
   */
  public getPressure(): number {
    return this.pressure;
  }

  /**
   * Set the annual average local temperature used by the SPA atmospheric-refraction model. <b>This affects only
   * {@link #getSolarElevation(Instant, GeoLocation)} and {@link #getSolarAzimuth(Instant, GeoLocation)}</b>; it has no
   * effect on sunrise, sunset, twilight or any depression-angle <em>zman</em>, whose refraction (if any) comes from the
   * parent's fixed {@link #getRefraction()}. See the class documentation.
   * @param temperatureCelsius the temperature in degrees Celsius.
   */
  public setTemperature(temperatureCelsius: number): void {
    this.temperature = temperatureCelsius;
    this.clearResultCache();
  }

  /**
   * Returns the temperature in °C used by the refraction model.
   * @return the temperature in °C used by the refraction model.
   */
  public getTemperature(): number {
    return this.temperature;
  }

  /**
   * @see AstronomicalCalculator#getUTCSunrise(LocalDate, GeoLocation, double, boolean)
   */
  public getUTCSunrise(date: DateTime, geoLocation: GeoLocation, zenith: number, adjustForElevation: boolean): number {
    return this.getUTCSunRiseSet(date, geoLocation, zenith, adjustForElevation, SPACalculator.SolarEvent.SUNRISE);
  }

  /**
   * @see AstronomicalCalculator#getUTCSunset(LocalDate, GeoLocation, double, boolean)
   */
  public getUTCSunset(date: DateTime, geoLocation: GeoLocation, zenith: number, adjustForElevation: boolean): number {
    return this.getUTCSunRiseSet(date, geoLocation, zenith, adjustForElevation, SPACalculator.SolarEvent.SUNSET);
  }

  /**
   * Calculate UTC sunrise or sunset (or any twilight angle) in 24-hour format. The horizon geometry (refraction, the sun's radius
   * and the elevation dip) is supplied entirely by the parent {@link #adjustZenith(double, double, LocalDate)}, so the SPA
   * topocentric solution is solved for the un-refracted, parallax-corrected center of the Sun reaching that zenith.
   * @param localDate the date.
   * @param geoLocation the observer location.
   * @param zenith the (un-adjusted) zenith; {@link #adjustZenith adjusted} by the parent before use.
   * @param adjustForElevation whether to include the geometric elevation dip.
   * @param solarEvent {@link SolarEvent#SUNRISE} or {@link SolarEvent#SUNSET}.
   * @return the UTC time in hours, or {@link Double#NaN} if the event does not occur (polar day / night).
   */
  private getUTCSunRiseSet(localDate: DateTime, geoLocation: GeoLocation, zenith: number,
                           adjustForElevation: boolean, solarEvent: ValueOf<typeof SPACalculator.SolarEvent>): number {
    let elevation: number = 0;
    if (adjustForElevation) {
      if (solarEvent === SPACalculator.SolarEvent.SUNRISE) {
        elevation = geoLocation.getSunriseElevation();
      } else {
        elevation = geoLocation.getSunsetElevation();
      }
    }
    const adjustedZenith: number = this.adjustZenith(zenith, elevation, localDate);
    let riseSet: number = this.solveRiseSet(localDate, geoLocation, adjustedZenith, solarEvent);
    if (Number.isNaN(riseSet)) {
      return NaN;
    }
    riseSet = riseSet / 60;
    return (riseSet % 24 + 24) % 24;
  }

  /**
   * Solve for the UTC time, in minutes after 0:00, at which the topocentric (parallax-corrected, un-refracted) center of
   * the Sun reaches {@code adjustedZenith}. A first guess is taken from the closed-form hour-angle equation (geocentric
   * declination at local noon), then refined by a secant iteration on the full SPA topocentric zenith.
   * @param localDate the date.
   * @param geoLocation the observer location.
   * @param adjustedZenith the target zenith (already including refraction / radius / dip from the parent).
   * @param solarEvent {@link SolarEvent#SUNRISE} or {@link SolarEvent#SUNSET}.
   * @return UTC minutes after 0:00, or {@link Double#NaN} if the event does not occur.
   */
  private solveRiseSet(localDate: DateTime, geoLocation: GeoLocation, adjustedZenith: number,
                       solarEvent: ValueOf<typeof SPACalculator.SolarEvent>): number {
    const jdDay: number = SPACalculator.getJulianDay(localDate);
    const lonWest: number = -geoLocation.getLongitude();
    const lat: number = geoLocation.getLatitude();
    const elevation: number = geoLocation.getElevation();

    // Closed-form first guess using the geocentric declination at local apparent noon.
    const noon: InstanceType<typeof SPACalculator.NoonSolution> = this.getNoonSolution(jdDay, lonWest); // independent of the zenith, so shared by every zman of the day
    const { declNoon } = noon;
    const { eot } = noon;
    const cosH0: number = (SPACalculator.cosDegrees(adjustedZenith) - SPACalculator.sinDegrees(lat) * SPACalculator.sinDegrees(declNoon))
        / (SPACalculator.cosDegrees(lat) * SPACalculator.cosDegrees(declNoon));
    if (cosH0 < -1 || cosH0 > 1) {
      // the estimate says no event: let the exact search decide
      return this.bracketRiseSet(jdDay, lat, geoLocation.getLongitude(), elevation, adjustedZenith, solarEvent);
    }
    const h0: number = SPACalculator.acosDegrees(cosH0); // degrees, positive
    const signed: number = (solarEvent === SPACalculator.SolarEvent.SUNRISE) ? h0 : -h0;
    const guess: number = 720 + 4 * (lonWest - signed) - eot; // minutes

    // Fast path: the secant on interpolated solar coordinates, accepted only after it is verified exactly and lies in the window.
    const stats: number[] = [0, 0];
    const ti: number = this.secant(jdDay, lat, geoLocation.getLongitude(), elevation, adjustedZenith, guess, true, stats);
    const fastWindow: number[] = SPACalculator.getRiseSetWindowMinutes(geoLocation.getLongitude(), solarEvent);
    const fastInWindow: boolean = solarEvent === SPACalculator.SolarEvent.SUNRISE
      ? ti > fastWindow[0] && ti <= fastWindow[1]
      : ti >= fastWindow[0] && ti < fastWindow[1];
    if (fastInWindow && this.isInterpolatedSolutionAcceptable(ti, stats, jdDay, lat, geoLocation.getLongitude(), elevation, adjustedZenith)) {
      return ti;
    }

    // Exact path: secant refinement on f(t) = topocentricTrueZenith(t) - adjustedZenith.
    let t0: number = guess;
    let t1: number = guess + 0.5;
    let f0: number = this.topocentricTrueZenith(jdDay + t0 / 1440, lat, geoLocation.getLongitude(), elevation) - adjustedZenith;
    let f1: number = this.topocentricTrueZenith(jdDay + t1 / 1440, lat, geoLocation.getLongitude(), elevation) - adjustedZenith;
    let minSlope: number = Math.abs((f1 - f0) / (t1 - t0)); // degrees per minute
    for (let i = 0; i < 12 && Math.abs(f1) > 1e-9; i++) {
      const denom: number = (f1 - f0);
      if (denom === 0) {
        break;
      }
      minSlope = Math.min(minSlope, Math.abs(denom / (t1 - t0)));
      const t2: number = t1 - f1 * (t1 - t0) / denom;
      t0 = t1;
      f0 = f1;
      t1 = t2;
      f1 = this.topocentricTrueZenith(jdDay + t1 / 1440, lat, geoLocation.getLongitude(), elevation) - adjustedZenith;
    }
    // Accept the secant result only if it converged onto the requested zenith inside this date's window. Otherwise (no
    // convergence near the poles or on a grazing day, or a crossing belonging to a neighbouring date) use the bracketing search.
    const window: number[] = SPACalculator.getRiseSetWindowMinutes(geoLocation.getLongitude(), solarEvent);
    const inWindow: boolean = solarEvent === SPACalculator.SolarEvent.SUNRISE
      ? t1 > window[0] && t1 <= window[1]
      : t1 >= window[0] && t1 < window[1];
    // A slow crossing anywhere along the path means a near-grazing day, where the secant can settle on a near miss (the closest
    // approach to the zenith) or on another crossing; the bracketing search decides those days.
    if (inWindow && Math.abs(f1) <= SPACalculator.MAX_ZENITH_RESIDUAL && minSlope >= SPACalculator.GRAZING_MIN_SLOPE) {
      return t1;
    }
    return this.bracketRiseSet(jdDay, lat, geoLocation.getLongitude(), elevation, adjustedZenith, solarEvent);
  }

  /**
   * Verifies a rise / set time found with the interpolated solar coordinates. It is accepted only if the search was well conditioned
   * all along its path (the sun crossed the zenith at no less than {@link #GUARD_MIN_SLOPE}), so it converged to the same crossing the
   * exact solve would, and if the exact zenith at that time is within {@link #GUARD_TOLERANCE_MINUTES} of the target. Otherwise the
   * caller repeats the solve exactly.
   * @param t the time found, in minutes from 0h UT of the date
   * @param stats the path statistics from {@link #secant}: {minimum |slope|, last slope}, in degrees per minute
   * @param jdDay the Julian day (0h UT) of the date
   * @param lat the latitude in degrees
   * @param longitude the longitude in degrees
   * @param elevation the elevation in meters
   * @param adjustedZenith the target zenith in degrees
   * @return true if the interpolated solution can be used, false if the solve must be repeated exactly
   */
  private isInterpolatedSolutionAcceptable(t: number, stats: number[], jdDay: number, lat: number, longitude: number, elevation: number,
                                           adjustedZenith: number): boolean {
    if (!Number.isFinite(t) || !(stats[0] >= SPACalculator.GUARD_MIN_SLOPE)) {
      return false;
    }
    const exactResidual: number = this.topocentricTrueZenith(jdDay + t / 1440, lat, longitude, elevation, false) - adjustedZenith;
    return Math.abs(exactResidual / stats[1]) <= SPACalculator.GUARD_TOLERANCE_MINUTES;
  }

  /**
   * The secant search for the time (minutes from 0h UT) at which the topocentric true zenith equals the adjusted zenith. With
   * interpolate false this is exactly the original algorithm.
   * @param jdDay the Julian day (0h UT) of the date
   * @param lat the latitude in degrees
   * @param longitude the longitude in degrees
   * @param elevation the elevation in meters
   * @param adjustedZenith the target zenith in degrees
   * @param guess the starting guess, in minutes from 0h UT
   * @param interpolate whether to use the interpolated series values
   * @param stats if not null, receives {minimum |slope| along the path (0 if not converged), last slope}, slopes in degrees per minute
   * @return the time in minutes from 0h UT of the date (not checked for convergence; see the callers)
   */
  private secant(jdDay: number, lat: number, longitude: number, elevation: number, adjustedZenith: number, guess: number,
                 interpolate: boolean, stats: number[] | null): number {
    let t0: number = guess;
    let t1: number = guess + 0.5;
    let f0: number = this.topocentricTrueZenith(jdDay + t0 / 1440, lat, longitude, elevation, interpolate) - adjustedZenith;
    let f1: number = this.topocentricTrueZenith(jdDay + t1 / 1440, lat, longitude, elevation, interpolate) - adjustedZenith;
    let minSlope: number = Number.MAX_VALUE;
    let lastSlope: number = (f1 - f0) / (t1 - t0);
    for (let i = 0; i < 12 && Math.abs(f1) > 1e-9; i++) {
      const denom: number = (f1 - f0);
      if (denom === 0) {
        break;
      }
      lastSlope = denom / (t1 - t0);
      minSlope = Math.min(minSlope, Math.abs(lastSlope));
      const t2: number = t1 - f1 * (t1 - t0) / denom;
      t0 = t1;
      f0 = f1;
      t1 = t2;
      f1 = this.topocentricTrueZenith(jdDay + t1 / 1440, lat, longitude, elevation, interpolate) - adjustedZenith;
    }
    if (stats !== null) {
      stats[0] = Math.abs(f1) > 1e-6 ? 0 : Math.min(minSlope, Math.abs(lastSlope)); // not converged: use the exact path
      stats[1] = lastSlope;
    }
    return t1;
  }

  /** Interpolation nodes per one day (TT) window: 5 nodes, so quartic interpolation. */
  private static readonly INTERPOLATION_NODES: number = 5;
  /** Number of day windows kept. A day's zmanim span at most two or three UT/TT days, so 4 avoids thrashing. */
  private static readonly INTERPOLATION_WINDOWS: number = 4;
  /** Minimum rate (degrees per minute) at which the sun must cross the zenith along the whole search for an interpolated result to be used. */
  private static readonly GUARD_MIN_SLOPE: number = 0.02;
  /** Maximum time error (minutes) of an interpolated result, checked with one exact evaluation: 0.5 ms. */
  private static readonly GUARD_TOLERANCE_MINUTES: number = 0.5 / 60000;

  /**
   * The exact VSOP87 Earth series (heliocentric longitude and latitude in degrees, radius vector in AU) and nutation
   * (&Delta;&psi;, &Delta;&epsilon; in degrees).
   * @param jme the Julian ephemeris millennium
   * @param jce the Julian ephemeris century
   * @return {L, B, R, &Delta;&psi;, &Delta;&epsilon;}
   */
  private static exactSeries(jme: number, jce: number): number[] {
    const nut: number[] = SPACalculator.nutation(jce);
    return [MathUtils.radiansToDegrees(SPACalculator.sumSeries(SPACalculator.EARTH_L, jme)),
      MathUtils.radiansToDegrees(SPACalculator.sumSeries(SPACalculator.EARTH_B, jme)), SPACalculator.sumSeries(SPACalculator.EARTH_R, jme),
      nut[0], nut[1]];
  }

  /**
   * The exact series values at {@link #INTERPOLATION_NODES} evenly spaced times across one day (TT), used to interpolate the series
   * within that day. The series depend only on the time (TT), not on the location or any setting. Immutable.
   */
  private static readonly SeriesWindow = class SeriesWindow {
    /** The Julian ephemeris day (TT) at the start of the window. */
    public readonly start: number;
    /** The exact series values at each node, as {@link #exactSeries(double, double)}. */
    public readonly nodes: number[][];

    /**
     * Calculates the exact series values at the window's nodes.
     * @param start the Julian ephemeris day (TT) at the start of the window
     */
    constructor(start: number) {
      this.start = start;
      this.nodes = [];
      for (let k = 0; k < SPACalculator.INTERPOLATION_NODES; k++) {
        const jce: number = (start + k / (SPACalculator.INTERPOLATION_NODES - 1) - SPACalculator.JULIAN_DAY_JAN_1_2000)
          / SPACalculator.JULIAN_DAYS_PER_CENTURY;
        this.nodes[k] = SPACalculator.exactSeries(jce / 10, jce);
      }
    }
  };

  /**
   * The most recently used day windows, newest first, at most {@link #INTERPOLATION_WINDOWS}. The array is never modified after it
   * is published: a new window is added by publishing a new array, so concurrent callers can not see a partial state (at most one
   * window is computed twice). Fixed memory. Not part of {@link #equals(Object)} or {@link #hashCode()}.
   */
  private seriesWindows: InstanceType<typeof SPACalculator.SeriesWindow>[] | null = null;

  /**
   * Returns the series values at a time, interpolated (Lagrange, through all nodes) within its one day window.
   * @param jde the Julian ephemeris day (TT)
   * @return {L, B, R, &Delta;&psi;, &Delta;&epsilon;} as {@link #exactSeries(double, double)}
   */
  private getInterpolatedSeries(jde: number): number[] {
    const start: number = Math.floor(jde - 0.5) + 0.5;
    let window: InstanceType<typeof SPACalculator.SeriesWindow> | null = null;
    const windows: InstanceType<typeof SPACalculator.SeriesWindow>[] | null = this.seriesWindows;
    if (windows !== null) {
      for (const w of windows) {
        if (w.start === start) {
          window = w;
          break;
        }
      }
    }
    if (window === null) {
      window = new SPACalculator.SeriesWindow(start);
      const keep: number = windows === null ? 0 : Math.min(windows.length, SPACalculator.INTERPOLATION_WINDOWS - 1);
      const updated: InstanceType<typeof SPACalculator.SeriesWindow>[] = [window];
      if (keep > 0) {
        updated.push(...windows!.slice(0, keep));
      }
      this.seriesWindows = updated;
    }
    const x: number = (jde - start) * (SPACalculator.INTERPOLATION_NODES - 1);
    const weights: number[] = [];
    for (let i = 0; i < SPACalculator.INTERPOLATION_NODES; i++) {
      let w: number = 1;
      for (let j = 0; j < SPACalculator.INTERPOLATION_NODES; j++) {
        if (j !== i) {
          w *= (x - j) / (i - j);
        }
      }
      weights[i] = w;
    }
    const result: number[] = [];
    for (let c = 0; c < 5; c++) {
      let sum: number = 0;
      for (let i = 0; i < SPACalculator.INTERPOLATION_NODES; i++) {
        sum += weights[i] * window.nodes[i][c];
      }
      result[c] = sum;
    }
    return result;
  }

  /**
   * Largest distance in degrees between the requested zenith and the Sun's zenith at an accepted secant result. Converged results end
   * within about 1e-7&deg; to 8e-7&deg; (the time resolution of a Julian date held in a double), failed ones far away; 1e-4&deg; is well
   * above the first and below SPA's stated &plusmn;0.0003&deg; accuracy.
   */
  private static readonly MAX_ZENITH_RESIDUAL: number = 1e-4;

  /**
   * Minimum rate, in degrees per minute, at which the Sun must cross the zenith along the whole secant search for its result to be
   * used. Ordinary crossings are about 0.1 - 0.25&deg;/min; below this the day is near grazing and the bracketing search is used.
   */
  private static readonly GRAZING_MIN_SLOPE: number = 0.02;

  /**
   * The window, in minutes from 0h UT of the date, in which a rise or set belongs to the date. These are exactly the windows
   * {@link com.kosherjava.zmanim.AstronomicalCalendar} uses when it converts the 0 - 24 hour result back to an instant (by local mean
   * time: a rise after 18:00 belongs to the previous date, a set before 06:00 to the next), so a result found here always maps back
   * to the right instant. Rises: (18:00 local mean time the evening before, 18:00]; sets: [06:00, 06:00 the next morning).
   * @param longitude the longitude in degrees, positive east
   * @param solarEvent {@link SolarEvent#SUNRISE} or {@link SolarEvent#SUNSET}
   * @return {start, end} in minutes from 0h UT of the date
   */
  private static getRiseSetWindowMinutes(longitude: number, solarEvent: ValueOf<typeof SPACalculator.SolarEvent>): number[] {
    const startHours: number = (solarEvent === SPACalculator.SolarEvent.SUNRISE ? -6 : 6) - longitude / 15;
    return [startHours * 60, (startHours + 24) * 60];
  }

  /** Bracket resolution of the search: one millisecond, in hours (as solarpositioning). */
  private static readonly TIME_TOLERANCE: number = 1 / 3600 / 1000;
  /** Allowance for Julian date quantisation and floating point evaluation (as solarpositioning). */
  private static readonly ROUNDING_ERROR: number = 1e-8;

  /**
   * Finds the first rise (or set) crossing of the adjusted zenith inside this date's window (see {@link
   * #getRiseSetWindowMinutes(double, SolarEvent)}) with the bracketing search of Klaus Brunner's solarpositioning library 3.0
   * ({@code SolarEvents}): the interval is split until a bracket with a guaranteed sign change is found, then refined with ITP to one
   * millisecond, keeping the later endpoint. A tangency is not a crossing. Returns NaN when no crossing exists in the window.
   * @param jdDay the Julian day (0h UT) of the date
   * @param latitude the latitude in degrees
   * @param longitude the longitude in degrees
   * @param elevation the elevation in meters
   * @param adjustedZenith the target zenith in degrees
   * @param solarEvent sunrise or sunset
   * @return minutes from 0h UT of the date, or NaN
   */
  private bracketRiseSet(jdDay: number, latitude: number, longitude: number, elevation: number, adjustedZenith: number,
                         solarEvent: ValueOf<typeof SPACalculator.SolarEvent>): number {
    const window: number[] = SPACalculator.getRiseSetWindowMinutes(longitude, solarEvent);
    const startHours: number = window[0] / 60;
    const hours: number = (window[1] - window[0]) / 60;
    const direction: number = solarEvent === SPACalculator.SolarEvent.SUNRISE ? 1 : -1;
    const horizon: number = Math.sin(MathUtils.degreesToRadians(90 - adjustedZenith));
    // Engineering estimate for |f''| in hours, as solarpositioning: daily rotation contributes about (2*pi/24)^2 * cos(latitude).
    const curvature: number = 0.1 * Math.abs(Math.cos(MathUtils.degreesToRadians(latitude))) + 0.0001;
    const f = (t: number): number => direction
        * (Math.sin(MathUtils.degreesToRadians(this.topocentric(jdDay + (startHours + t) / 24, latitude, longitude, elevation)[0])) - horizon);
    const search = new SPACalculator.CrossingSearch(f, curvature);
    const b: number = search.value(hours);
    let crossing: number = search.find(0, hours, search.value(0), b);
    if (Number.isNaN(crossing) && b === 0) {
      // Include a zero endpoint only when it crosses, rather than touches, the horizon.
      if (search.value(Math.max(0, hours - SPACalculator.TIME_TOLERANCE)) < 0 && search.value(hours + SPACalculator.TIME_TOLERANCE) > 0) {
        crossing = hours;
      }
    }
    return Number.isNaN(crossing) ? NaN : (startHours + crossing) * 60;
  }

  /** The bracketing crossing search of solarpositioning 3.0 ({@code SolarEvents.CrossingSearch}), unchanged. */
  private static readonly CrossingSearch = class CrossingSearch {
    /** The function whose sign change is searched for, of time in hours from the window start. */
    private readonly function: (time: number) => number;
    /** An upper bound estimate of |f''|, used to decide when an interval can't hide a crossing. */
    private readonly curvature: number;

    /**
     * Creates a search.
     * @param function the function whose sign change is searched for
     * @param curvature an upper bound estimate of |f''|
     */
    constructor(func: (time: number) => number, curvature: number) {
      this.function = func;
      this.curvature = curvature;
    }

    /**
     * Evaluates the function.
     * @param time hours from the window start
     * @return the function value
     */
    public value(time: number): number {
      return this.function(time);
    }

    /**
     * Recursively splits the interval until a bracket with a sign change is found, then refines it.
     * @param start the interval start
     * @param end the interval end
     * @param a the function value at start
     * @param b the function value at end
     * @return the crossing time, or NaN if the interval holds none
     */
    public find(start: number, end: number, a: number, b: number): number {
      const width: number = end - start;
      const slope: number = (b - a) / width;
      const slopeError: number = this.curvature * width / 2 + 2 * SPACalculator.ROUNDING_ERROR / width;
      // Standard interpolation bounds, using the conservative curvature estimate above:
      // slope error M*w/2, chord error M*w*w/8 (https://dlmf.nist.gov/3.3.E5).
      // Discard only intervals that cannot rise through zero; otherwise search left first.
      if (slope + slopeError <= 0
          || ((a > 0) === (b > 0) && Math.min(Math.abs(a), Math.abs(b)) > this.curvature * width * width / 8 + SPACalculator.ROUNDING_ERROR)) {
        return NaN;
      }
      if (a < 0 && b >= 0 && slope > slopeError) {
        return this.refine(start, end, a, b);
      }
      if (width <= SPACalculator.TIME_TOLERANCE) {
        return a < 0 && b > 0 ? end : NaN;
      }
      let middle: number = start + width / 2;
      let m: number = this.value(middle);
      // Keep a shallow crossing inside a bracket instead of splitting at zero.
      // Stay strictly inside the interval so both recursive searches progress.
      if (m === 0 && (a !== 0 || b !== 0)) {
        middle += Math.min(SPACalculator.TIME_TOLERANCE, width / 4);
        m = this.value(middle);
      }
      const left: number = this.find(start, middle, a, m);
      return Number.isNaN(left) ? this.find(middle, end, m, b) : left;
    }

    /**
     * Refines a bracket with a sign change to the crossing using ITP.
     * @param start the bracket start
     * @param end the bracket end
     * @param a the function value at start
     * @param b the function value at end
     * @return the crossing time (the later endpoint of the final bracket)
     */
    public refine(start: number, end: number, a: number, b: number): number {
      // ITP (Oliveira & Takahashi): https://doi.org/10.1145/3423597.
      // Use k1 = 0.2 / initial width, k2 = 2, n0 = 1. The projection allows
      // at most one extra iteration over bisection while favouring interpolation.
      const scale: number = 0.2 / (end - start);
      // Maximum remaining width after a step; halve the allowance each time.
      let maxWidth: number = SPACalculator.TIME_TOLERANCE;
      while (maxWidth < end - start) {
        maxWidth *= 2;
      }
      /* eslint-disable no-param-reassign */
      while (end - start > SPACalculator.TIME_TOLERANCE) {
        const width: number = end - start;
        const middle: number = start + width / 2;
        // Equal values can occur on a rounded zero; use the midpoint then.
        const interpolated: number = a === b ? middle : start - a * width / (b - a);
        const towardsMiddle: number = middle - interpolated;
        const truncated: number = interpolated + MathUtils.copySign(Math.min(scale * width * width, Math.abs(towardsMiddle)), towardsMiddle);
        const radius: number = Math.max(0, maxWidth - width / 2);
        const trial: number = middle + Math.max(-radius, Math.min(radius, truncated - middle));
        const value: number = this.value(trial);
        if (value > 0) {
          end = trial;
          b = value;
        } else {
          start = trial;
          a = value;
        }
        maxWidth /= 2;
      }
      /* eslint-enable no-param-reassign */
      // Keep the later endpoint, so the next search cannot rediscover this crossing.
      return end;
    }
  };

  /**
   * {@inheritDoc}
   */
  public getUTCNoon(localDate: DateTime, geoLocation: GeoLocation): number {
    const noon: number = this.solveNoonMidnight(SPACalculator.getJulianDay(localDate), -geoLocation.getLongitude(), SPACalculator.SolarEvent.NOON) / 60;
    return (noon % 24 + 24) % 24;
  }

  /**
   * {@inheritDoc}
   */
  public getUTCMidnight(localDate: DateTime, geoLocation: GeoLocation): number {
    const midnight: number = this.solveNoonMidnight(SPACalculator.getJulianDay(localDate), -geoLocation.getLongitude(), SPACalculator.SolarEvent.MIDNIGHT) / 60;
    return (midnight % 24 + 24) % 24;
  }

  /**
   * Solar transit (noon) or anti-transit (midnight) in UTC minutes after 0:00, using the high-accuracy SPA equation of
   * time. Parallax has a negligible (sub-second) effect on transit time, so the geocentric equation of time is used.
   * @param julianDay the (UT) Julian day for 0:00.
   * @param lonWest the observer longitude in degrees, positive west.
   * @param solarEvent {@link SolarEvent#NOON} or {@link SolarEvent#MIDNIGHT}.
   * @return UTC minutes after 0:00.
   */
  private solveNoonMidnight(julianDay: number, lonWest: number, solarEvent: ValueOf<typeof SPACalculator.SolarEvent>): number {
    // Rigorous meridian solve: find the UT at which the Sun's apparent hour angle equals 0 (transit / noon)
    // or 180 (anti-transit / midnight). This matches the definition used by reference ephemerides (and the
    // NREL SPA Appendix A.2 transit procedure); the previous equation-of-time formulation differed from the
    // true meridian crossing by a near-constant ~0.2 s.
    const lonEast: number = -lonWest;
    const targetHourAngle: number = (solarEvent === SPACalculator.SolarEvent.NOON) ? 0 : 180;
    let dayFraction: number = ((solarEvent === SPACalculator.SolarEvent.NOON) ? 0.5 : 1) - lonEast / 360;
    for (let i = 0; i < 3; i++) {
      const sc: number[] = this.solarCoords(julianDay + dayFraction);
      const alpha: number = sc[0]; // apparent right ascension (degrees)
      const nu: number = sc[3]; // apparent sidereal time at Greenwich (degrees)
      const hourAngle: number = ((nu + lonEast - alpha - targetHourAngle) % 360 + 540) % 360 - 180; // [-180, 180)
      dayFraction -= hourAngle / 360; // the Sun's hour angle advances 360 deg per solar day
    }
    return dayFraction * 1440; // UTC minutes after 0:00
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
    const julianDay: number = SPACalculator.getJulianDay(localDate);
    const solarNoonBase: number = 0.5 - (geoLocation.getLongitude() / 360);
    let dateTime: number = solarNoonBase + ((targetAzimuth === 90) ? 0.25 : 0.75);
    for (let i = 0; i < 4; i++) {
      const jd: number = julianDay + dateTime;
      const decl: number = this.solarCoords(jd)[1];
      const ratio: number = SPACalculator.tanDegrees(decl) / SPACalculator.tanDegrees(geoLocation.getLatitude());
      if (Number.isNaN(ratio) || ratio > 1 || ratio < -1) {
        return NaN;
      }
      const offset: number = ((targetAzimuth === 90) ? -1 : 1) * (SPACalculator.acosDegrees(ratio) / 360);
      dateTime = solarNoonBase + offset - (this.equationOfTime(jd) / 1440);
    }
    const timeUTC: number = dateTime * 24;
    return (timeUTC % 24 + 24) % 24;
  }

  /**
   * @see AstronomicalCalculator#getSolarElevation(ZonedDateTime, GeoLocation)
   */
  public getSolarElevation(date: DateTime, geoLocation: GeoLocation): number {
    const jd: number = SPACalculator.julianDayFromInstant(date);
    const topo: number[] = this.topocentric(jd, geoLocation.getLatitude(), geoLocation.getLongitude(), geoLocation.getElevation());
    return topo[1]; // observed (refraction-corrected) topocentric elevation
  }

  /**
   * @see AstronomicalCalculator#getSolarAzimuth(ZonedDateTime, GeoLocation)
   */
  public getSolarAzimuth(date: DateTime, geoLocation: GeoLocation): number {
    const jd: number = SPACalculator.julianDayFromInstant(date);
    const topo: number[] = this.topocentric(jd, geoLocation.getLatitude(), geoLocation.getLongitude(), geoLocation.getElevation());
    return topo[2]; // topocentric azimuth, eastward from north
  }

  /**
   * Compute the Sun's <b>geocentric</b> apparent coordinates and the apparent sidereal time for the given UT Julian day.
   * @param julianDayUT the UT Julian day (including fractional day).
   * @return {alpha (geocentric apparent RA, deg 0-360), delta (geocentric apparent declination, deg), epsilon (true
   *         obliquity, deg), nu (apparent Greenwich sidereal time, deg 0-360), radius (AU), lambda (apparent longitude, deg)}.
   */
  private solarCoords(julianDayUT: number): number[];
  /**
   * Solar coordinates, optionally with the VSOP87 series and nutation taken from the per-day interpolation (see
   * {@link #getInterpolatedSeries(double)}). Only the first rise / set search uses interpolated values, and its result is always
   * verified exactly (see {@link #isInterpolatedSolutionAcceptable}); everything else is exact.
   * @param julianDayUT the Julian day (UT)
   * @param interpolate whether to use the interpolated series values
   * @return the same values as {@link #solarCoords(double)}
   */
  private solarCoords(julianDayUT: number, interpolate: boolean): number[];
  private solarCoords(julianDayUT: number, interpolate: boolean = false): number[] {
    const deltaTSeconds: number = this.applyDeltaT ? (this.deltaTOverride ?? SPACalculator.estimateDeltaT(julianDayUT)) : 0;
    const jde: number = julianDayUT + deltaTSeconds / 86400;
    const jce: number = (jde - SPACalculator.JULIAN_DAY_JAN_1_2000) / SPACalculator.JULIAN_DAYS_PER_CENTURY;
    const jc: number = (julianDayUT - SPACalculator.JULIAN_DAY_JAN_1_2000) / SPACalculator.JULIAN_DAYS_PER_CENTURY;
    const jme: number = jce / 10;

    const series: number[] = interpolate ? this.getInterpolatedSeries(jde) : SPACalculator.exactSeries(jme, jce);
    const earthL: number = series[0];
    const earthB: number = series[1];
    const radius: number = series[2]; // AU

    const theta: number = (earthL + 180) % 360; // geocentric longitude
    const beta: number = -earthB; // geocentric latitude

    const nut: number[] = [series[3], series[4]]; // {Δψ, Δε} in degrees
    const epsilon: number = SPACalculator.meanObliquity(jme) + nut[1];
    const aberration: number = -20.4898 / (3600 * radius); // degrees
    const lambda: number = theta + nut[0] + aberration; // apparent longitude

    // apparent sidereal time at Greenwich
    let nu0: number = 280.46061837 + 360.98564736629 * (julianDayUT - SPACalculator.JULIAN_DAY_JAN_1_2000)
        + 0.000387933 * jc * jc - jc * jc * jc / 38710000;
    nu0 = (nu0 % 360 + 360) % 360;
    const nu: number = nu0 + nut[0] * SPACalculator.cosDegrees(epsilon);

    let alpha: number = MathUtils.radiansToDegrees(Math.atan2(
        SPACalculator.sinDegrees(lambda) * SPACalculator.cosDegrees(epsilon) - SPACalculator.tanDegrees(beta) * SPACalculator.sinDegrees(epsilon),
        SPACalculator.cosDegrees(lambda),
    ));
    alpha = (alpha % 360 + 360) % 360;
    const delta: number = SPACalculator.asinDegrees(SPACalculator.sinDegrees(beta) * SPACalculator.cosDegrees(epsilon)
        + SPACalculator.cosDegrees(beta) * SPACalculator.sinDegrees(epsilon) * SPACalculator.sinDegrees(lambda));

    return [alpha, delta, epsilon, nu, radius, lambda];
  }

  /**
   * Full SPA topocentric reduction (observer parallax + atmospheric refraction).
   * @param julianDayUT the UT Julian day.
   * @param latitude observer latitude in degrees.
   * @param longitude observer longitude in degrees, positive east.
   * @param elevationMeters observer elevation in meters.
   * @return {trueElevation (topocentric, no refraction, deg), observedElevation (refraction-corrected, deg),
   *         azimuth (eastward from north, deg 0-360)}.
   */
  private topocentric(julianDayUT: number, latitude: number, longitude: number, elevationMeters: number): number[];
  /**
   * As {@link #topocentric(double, double, double, double)}, optionally using the interpolated series values.
   * @param julianDayUT the Julian day (UT)
   * @param latitude the latitude in degrees
   * @param longitude the longitude in degrees
   * @param elevationMeters the elevation in meters
   * @param interpolate whether to use the interpolated series values
   * @return as {@link #topocentric(double, double, double, double)}
   */
  private topocentric(julianDayUT: number, latitude: number, longitude: number, elevationMeters: number, interpolate: boolean): number[];
  private topocentric(julianDayUT: number, latitude: number, longitude: number, elevationMeters: number,
                      interpolate: boolean = false): number[] {
    const sc: number[] = this.solarCoords(julianDayUT, interpolate);
    const alpha: number = sc[0];
    const delta: number = sc[1];
    const nu: number = sc[3];
    const radius: number = sc[4];

    let h: number = (nu + longitude - alpha) % 360; // observer local hour angle (deg), positive west
    h = (h + 360) % 360;

    // equatorial horizontal parallax of the sun
    const xi: number = 8.794 / (3600 * radius); // degrees
    const u: number = Math.atan(0.99664719 * SPACalculator.tanDegrees(latitude));
    const x: number = Math.cos(u) + (elevationMeters / 6378140) * SPACalculator.cosDegrees(latitude);
    const y: number = 0.99664719 * Math.sin(u) + (elevationMeters / 6378140) * SPACalculator.sinDegrees(latitude);

    const deltaAlpha: number = MathUtils.radiansToDegrees(Math.atan2(-x * SPACalculator.sinDegrees(xi) * SPACalculator.sinDegrees(h),
        SPACalculator.cosDegrees(delta) - x * SPACalculator.sinDegrees(xi) * SPACalculator.cosDegrees(h)));
    const deltaPrime: number = MathUtils.radiansToDegrees(Math.atan2(
        (SPACalculator.sinDegrees(delta) - y * SPACalculator.sinDegrees(xi)) * SPACalculator.cosDegrees(deltaAlpha),
        SPACalculator.cosDegrees(delta) - x * SPACalculator.sinDegrees(xi) * SPACalculator.cosDegrees(h),
    )); // topocentric declination
    const hPrime: number = h - deltaAlpha; // topocentric local hour angle

    const e0: number = SPACalculator.asinDegrees(SPACalculator.sinDegrees(latitude) * SPACalculator.sinDegrees(deltaPrime)
        + SPACalculator.cosDegrees(latitude) * SPACalculator.cosDegrees(deltaPrime) * SPACalculator.cosDegrees(hPrime)); // true (no refraction)

    const deltaE: number = this.refractionCorrection(e0); // degrees
    const e: number = e0 + deltaE; // observed elevation

    const gamma: number = MathUtils.radiansToDegrees(Math.atan2(SPACalculator.sinDegrees(hPrime),
        SPACalculator.cosDegrees(hPrime) * SPACalculator.sinDegrees(latitude) - SPACalculator.tanDegrees(deltaPrime) * SPACalculator.cosDegrees(latitude)));
    let azimuth: number = (gamma + 180) % 360; // eastward from north
    azimuth = (azimuth + 360) % 360;

    return [e0, e, azimuth];
  }

  /**
   * Topocentric <em>true</em> (un-refracted) zenith of the Sun's center, used by the rise/set solver so that refraction
   * is supplied solely by the parent {@link #adjustZenith adjustZenith}.
   * @param julianDayUT the UT Julian day.
   * @param latitude observer latitude in degrees.
   * @param longitude observer longitude in degrees, positive east.
   * @param elevationMeters observer elevation in meters.
   * @return the topocentric true zenith in degrees.
   */
  private topocentricTrueZenith(julianDayUT: number, latitude: number, longitude: number, elevationMeters: number): number;
  /**
   * As {@link #topocentricTrueZenith(double, double, double, double)}, optionally using the interpolated series values.
   * @param julianDayUT the Julian day (UT)
   * @param latitude the latitude in degrees
   * @param longitude the longitude in degrees
   * @param elevationMeters the elevation in meters
   * @param interpolate whether to use the interpolated series values
   * @return the topocentric zenith angle in degrees, without refraction
   */
  private topocentricTrueZenith(julianDayUT: number, latitude: number, longitude: number, elevationMeters: number,
    interpolate: boolean): number;
  private topocentricTrueZenith(julianDayUT: number, latitude: number, longitude: number, elevationMeters: number,
                                interpolate: boolean = false): number {
    return 90 - this.topocentric(julianDayUT, latitude, longitude, elevationMeters, interpolate)[0];
  }

  /**
   * The SPA atmospheric-refraction correction (Reda and Andreas) in degrees. The horizon refraction parameter is the parent's
   * {@link #getRefraction()}, and the {@link #pressure} / {@link #temperature} are settable, so the model is fully configurable
   * rather than hardcoded.
   * @param trueElevation the true (un-refracted) topocentric elevation in degrees.
   * @return the refraction correction in degrees to add to the true elevation.
   */
  private refractionCorrection(trueElevation: number): number {
    const atmosRefract: number = this.getRefraction(); // parent's configurable horizon refraction (degrees), default 34'
    // Fixed solar-radius constant (~16'), used only as a coarse below-horizon cutoff for refraction —
    // deliberately NOT the date-based apparent radius, since the seasonal ~16" variation is irrelevant to this gate.
    const sunRadius: number = this.getSolarRadius();
    if (trueElevation < -1 * (sunRadius + atmosRefract)) {
      return 0; // sun fully below the refracted horizon
    }
    return (this.pressure / 1010) * (283 / (273 + this.temperature))
        * 1.02 / (60 * SPACalculator.tanDegrees(trueElevation + 10.3 / (trueElevation + 5.11)));
  }

  /**
   * The <a href="https://en.wikipedia.org/wiki/Equation_of_time">equation of time</a> (apparent minus mean solar time)
   * in minutes of time (Meeus chapter 28), built from the SPA geocentric apparent right ascension. The sign matches
   * {@link NOAACalculator}.
   * @param julianDayUT the UT Julian day.
   * @return the equation of time in minutes.
   */
  private equationOfTime(julianDayUT: number): number {
    const sc: number[] = this.solarCoords(julianDayUT);
    const alpha: number = sc[0];
    const epsilon: number = sc[2];
    const deltaTSeconds: number = this.applyDeltaT ? (this.deltaTOverride ?? SPACalculator.estimateDeltaT(julianDayUT)) : 0;
    const jme: number = ((julianDayUT + deltaTSeconds / 86400) - SPACalculator.JULIAN_DAY_JAN_1_2000) / SPACalculator.JULIAN_DAYS_PER_CENTURY / 10;
    let l0: number = 280.4664567 + jme * (360007.6982779 + jme * (0.03032028
        + jme * (1 / 49931 - jme * (1 / 15300 + jme / 2000000))));
    l0 = (l0 % 360 + 360) % 360;
    const deltaPsi: number = SPACalculator.nutation(((julianDayUT + deltaTSeconds / 86400) - SPACalculator.JULIAN_DAY_JAN_1_2000) / SPACalculator.JULIAN_DAYS_PER_CENTURY)[0];
    let e: number = l0 - 0.0057183 - alpha + deltaPsi * SPACalculator.cosDegrees(epsilon); // degrees
    e = ((e + 180) % 360 + 360) % 360 - 180;
    return e * 4;
  }

  /**
   * Return the <a href="https://en.wikipedia.org/wiki/Julian_day">Julian day</a> from a Java {@code LocalDate}.
   * Julian day for 0h UT of the date (Meeus chapter 7).
   *
   * @param localDate the {@code LocalDate} to get the Julian date for.
   * @return the Julian day corresponding to the date Note: Number is returned for the start of the Julian day. Fractional days
   *         / time should be added later.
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
   * Julian day (including fractional day) for an {@code Instant} in UTC.
   * @param instant the day to calculate the Julian day for.
   * @return the Julian day as a {@code double}
   */
  private static julianDayFromInstant(instant: DateTime): number {
    const utc = instant.setZone('UTC');
    const fractionalDay: number = (utc.hour + (utc.minute
        + (utc.second + utc.millisecond / 1_000) / 60) / 60) / 24;
    return SPACalculator.getJulianDay(utc) + fractionalDay;
  }

  /**
   * The mean obliquity of the ecliptic in degrees (SPA / Meeus 22.2 polynomial in U = JME/10).
   * @param jme Julian millennia of ephemeris time since J2000.0.
   * @return mean obliquity in degrees.
   */
  private static meanObliquity(jme: number): number {
    const u: number = jme / 10;
    const seconds: number = 84381.448 - 4680.93 * u - 1.55 * u * u + 1999.25 * Math.pow(u, 3) - 51.38 * Math.pow(u, 4)
        - 249.67 * Math.pow(u, 5) - 39.05 * Math.pow(u, 6) + 7.12 * Math.pow(u, 7) + 27.87 * Math.pow(u, 8)
        + 5.79 * Math.pow(u, 9) + 2.45 * Math.pow(u, 10);
    return seconds / 3600;
  }

  /**
   * Principal nutation terms in longitude (Δψ) and obliquity (Δε), returned in <b>degrees</b>
   * (Meeus chapter 22, abridged). These dominant terms give sub-arc-second nutation; the full IAU 1980 series can be
   * substituted for the complete SPA precision.
   * @param jce Julian centuries of ephemeris time since J2000.0.
   * @return {Δψ, Δε} in degrees.
   */
  /**
   * Nutation in longitude and obliquity, using the full 63-term SPA series (Reda &amp; Andreas, Table A4.3) as implemented in
   * Klaus Brunner's solarpositioning library (same operations, including fused multiply-add).
   * @param jce Julian ephemeris century
   * @return {&Delta;&psi;, &Delta;&epsilon;} in degrees
   */
  private static nutation(jce: number): number[] {
    const x: number[] = [];
    for (let i = 0; i < SPACalculator.NUTATION_COEFFS.length; i++) {
      x[i] = SPACalculator.polynomial(jce, ...SPACalculator.NUTATION_COEFFS[i]);
    }
    let deltaPsi: number = 0;
    let deltaEpsilon: number = 0;
    for (let i = 0; i < SPACalculator.TERMS_PE.length; i++) {
      let sum: number = 0;
      for (let j = 0; j < x.length; j++) {
        sum = MathUtils.fma(x[j], SPACalculator.TERMS_Y[i][j], sum);
      }
      const xjYtermSum: number = MathUtils.degreesToRadians(sum);
      const termsPeI: number[] = SPACalculator.TERMS_PE[i];
      deltaPsi = MathUtils.fma(MathUtils.fma(termsPeI[1], jce, termsPeI[0]), Math.sin(xjYtermSum), deltaPsi);
      deltaEpsilon = MathUtils.fma(MathUtils.fma(termsPeI[3], jce, termsPeI[2]), Math.cos(xjYtermSum), deltaEpsilon);
    }
    return [deltaPsi / 36_000_000, deltaEpsilon / 36_000_000];
  }

  /**
   * Polynomial with coefficients in ascending order, evaluated with fused multiply-add (as solarpositioning's MathUtil).
   * @param x the variable
   * @param coeffs the coefficients, constant term first
   * @return the polynomial's value at x
   */
  private static polynomial(x: number, ...coeffs: number[]): number {
    const n: number = coeffs.length - 1;
    let sum: number = coeffs[n];
    for (let i = n - 1; i >= 0; i--) {
      sum = MathUtils.fma(x, sum, coeffs[i]);
    }
    return sum;
  }

  /** Polynomial coefficients of the nutation arguments X0 - X4 (Reda &amp; Andreas, equations 15 - 19). */
  private static readonly NUTATION_COEFFS: number[][] = [
    [297.85036, 445267.111480, -0.0019142, 1 / 189474],
    [357.52772, 35999.050340, -0.0001603, -1 / 300000],
    [134.96298, 477198.867398, 0.0086972, 1 / 56250],
    [93.27191, 483202.017538, -0.0036825, 1 / 327270],
    [125.04452, -1934.136261, 0.0020708, 1 / 450000],
  ];

  /** Multipliers of X0 - X4 for each of the 63 nutation terms (Reda &amp; Andreas, Table A4.3). */
  private static readonly TERMS_Y: number[][] = [
    [0, 0, 0, 0, 1],
    [-2, 0, 0, 2, 2],
    [0, 0, 0, 2, 2],
    [0, 0, 0, 0, 2],
    [0, 1, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [-2, 1, 0, 2, 2],
    [0, 0, 0, 2, 1],
    [0, 0, 1, 2, 2],
    [-2, -1, 0, 2, 2],
    [-2, 0, 1, 0, 0],
    [-2, 0, 0, 2, 1],
    [0, 0, -1, 2, 2],
    [2, 0, 0, 0, 0],
    [0, 0, 1, 0, 1],
    [2, 0, -1, 2, 2],
    [0, 0, -1, 0, 1],
    [0, 0, 1, 2, 1],
    [-2, 0, 2, 0, 0],
    [0, 0, -2, 2, 1],
    [2, 0, 0, 2, 2],
    [0, 0, 2, 2, 2],
    [0, 0, 2, 0, 0],
    [-2, 0, 1, 2, 2],
    [0, 0, 0, 2, 0],
    [-2, 0, 0, 2, 0],
    [0, 0, -1, 2, 1],
    [0, 2, 0, 0, 0],
    [2, 0, -1, 0, 1],
    [-2, 2, 0, 2, 2],
    [0, 1, 0, 0, 1],
    [-2, 0, 1, 0, 1],
    [0, -1, 0, 0, 1],
    [0, 0, 2, -2, 0],
    [2, 0, -1, 2, 1],
    [2, 0, 1, 2, 2],
    [0, 1, 0, 2, 2],
    [-2, 1, 1, 0, 0],
    [0, -1, 0, 2, 2],
    [2, 0, 0, 2, 1],
    [2, 0, 1, 0, 0],
    [-2, 0, 2, 2, 2],
    [-2, 0, 1, 2, 1],
    [2, 0, -2, 0, 1],
    [2, 0, 0, 0, 1],
    [0, -1, 1, 0, 0],
    [-2, -1, 0, 2, 1],
    [-2, 0, 0, 0, 1],
    [0, 0, 2, 2, 1],
    [-2, 0, 2, 0, 1],
    [-2, 1, 0, 2, 1],
    [0, 0, 1, -2, 0],
    [-1, 0, 1, 0, 0],
    [-2, 1, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [0, 0, 1, 2, 0],
    [0, 0, -2, 2, 2],
    [-1, -1, 1, 0, 0],
    [0, 1, 1, 0, 0],
    [0, -1, 1, 2, 2],
    [2, -1, -1, 2, 2],
    [0, 0, 3, 2, 2],
    [2, -1, 0, 2, 2],
  ];

  /** The a, b, c, d coefficients of &Delta;&psi; and &Delta;&epsilon; for each of the 63 nutation terms (Reda &amp; Andreas, Table A4.3). */
  private static readonly TERMS_PE: number[][] = [
    [-171996, -174.2, 92025, 8.9],
    [-13187, -1.6, 5736, -3.1],
    [-2274, -0.2, 977, -0.5],
    [2062, 0.2, -895, 0.5],
    [1426, -3.4, 54, -0.1],
    [712, 0.1, -7, 0],
    [-517, 1.2, 224, -0.6],
    [-386, -0.4, 200, 0],
    [-301, 0, 129, -0.1],
    [217, -0.5, -95, 0.3],
    [-158, 0, 0, 0],
    [129, 0.1, -70, 0],
    [123, 0, -53, 0],
    [63, 0, 0, 0],
    [63, 0.1, -33, 0],
    [-59, 0, 26, 0],
    [-58, -0.1, 32, 0],
    [-51, 0, 27, 0],
    [48, 0, 0, 0],
    [46, 0, -24, 0],
    [-38, 0, 16, 0],
    [-31, 0, 13, 0],
    [29, 0, 0, 0],
    [29, 0, -12, 0],
    [26, 0, 0, 0],
    [-22, 0, 0, 0],
    [21, 0, -10, 0],
    [17, -0.1, 0, 0],
    [16, 0, -8, 0],
    [-16, 0.1, 7, 0],
    [-15, 0, 9, 0],
    [-13, 0, 7, 0],
    [-12, 0, 6, 0],
    [11, 0, 0, 0],
    [-10, 0, 5, 0],
    [-8, 0, 3, 0],
    [7, 0, -3, 0],
    [-7, 0, 0, 0],
    [-7, 0, 3, 0],
    [-7, 0, 3, 0],
    [6, 0, 0, 0],
    [6, 0, -3, 0],
    [6, 0, -3, 0],
    [-6, 0, 3, 0],
    [-6, 0, 3, 0],
    [5, 0, 0, 0],
    [-5, 0, 3, 0],
    [-5, 0, 3, 0],
    [-5, 0, 3, 0],
    [4, 0, 0, 0],
    [4, 0, 0, 0],
    [4, 0, 0, 0],
    [-4, 0, 0, 0],
    [-4, 0, 0, 0],
    [-4, 0, 0, 0],
    [3, 0, 0, 0],
    [-3, 0, 0, 0],
    [-3, 0, 0, 0],
    [-3, 0, 0, 0],
    [-3, 0, 0, 0],
    [-3, 0, 0, 0],
    [-3, 0, 0, 0],
    [-3, 0, 0, 0],
  ];

  /**
   * Estimate ΔT = TT−UT in seconds (Espenak and Meeus polynomials). Approximate but good to a few seconds for
   * the modern era.
   * @param julianDay the (UT) Julian day.
   * @return ΔT in seconds.
   */
  /**
   * &Delta;T (TT - UT) estimate in seconds for a Julian day, as solarpositioning's {@code DeltaT.estimate(LocalDate)}: the
   * Espenak &amp; Meeus polynomials with its post-2005 extrapolation, evaluated at the decimal year of the date's month. Beyond
   * the year 3000, where that library declines to estimate, its last branch is extrapolated.
   * @param julianDay the Julian day (UT)
   * @return &Delta;T in seconds
   */
  private static estimateDeltaT(julianDay: number): number {
    const date: DateTime = DateTime.fromMillis(Math.floor(julianDay - 2440587.5) * 86_400_000, { zone: 'UTC' });
    return SPACalculator.estimateDeltaTForYear(date.year + (date.month - 0.5) / 12);
  }

  /**
   * Estimates &Delta;T for a decimal year, using the same branches and coefficients as solarpositioning 3.0.
   * @param year the decimal year
   * @return &Delta;T in seconds
   */
  private static estimateDeltaTForYear(year: number): number {
    let deltaT: number;

    if (year < -500) {
      const u: number = (year - 1820) / 100;
      deltaT = SPACalculator.polynomial(u, -20, 0, 32);
    } else if (year < 500) {
      const u: number = year / 100;
      deltaT = SPACalculator.polynomial(u, 10583.6, -1014.41, 33.78311, -5.952053, -0.1798452, 0.022174192, 0.0090316521);
    } else if (year < 1600) {
      const u: number = (year - 1000) / 100;
      deltaT = SPACalculator.polynomial(u, 1574.2, -556.01, 71.23472, 0.319781, -0.8503463, -0.005050998, 0.0083572073);
    } else if (year < 1700) {
      const t: number = year - 1600;
      deltaT = SPACalculator.polynomial(t, 120, -0.9808, -0.01532, 1 / 7129);
    } else if (year < 1800) {
      const t: number = year - 1700;
      deltaT = SPACalculator.polynomial(t, 8.83, 0.1603, -0.0059285, 0.00013336, -1 / 1174000);
    } else if (year < 1860) {
      const t: number = year - 1800;
      deltaT = SPACalculator.polynomial(t, 13.72, -0.332447, 0.0068612, 0.0041116, -0.00037436, 0.0000121272, -0.0000001699, 0.000000000875);
    } else if (year < 1900) {
      const t: number = year - 1860;
      deltaT = SPACalculator.polynomial(t, 7.62, 0.5737, -0.251754, 0.01680668, -0.0004473624, 1 / 233174);
    } else if (year < 1920) {
      const t: number = year - 1900;
      deltaT = SPACalculator.polynomial(t, -2.79, 1.494119, -0.0598939, 0.0061966, -0.000197);
    } else if (year < 1941) {
      const t: number = year - 1920;
      deltaT = SPACalculator.polynomial(t, 21.20, 0.84493, -0.076100, 0.0020936);
    } else if (year < 1961) {
      const t: number = year - 1950;
      deltaT = SPACalculator.polynomial(t, 29.07, 0.407, -1 / 233, 1 / 2547);
    } else if (year < 1986) {
      const t: number = year - 1975;
      deltaT = SPACalculator.polynomial(t, 45.45, 1.067, -1 / 260, -1 / 718);
    } else if (year < 2005) {
      const t: number = year - 2000;
      deltaT = SPACalculator.polynomial(t, 63.86, 0.3345, -0.060374, 0.0017275, 0.000651814, 0.00002373599);
    } else if (year < 2015) {
      const t: number = year - 2005;
      deltaT = SPACalculator.polynomial(t, 64.69, 0.2930);
    } else if (year < 2026.5) {
      const t: number = year - 2015;
      // Retain full precision; the branches join in value and slope at 2015 and 2026.5.
      deltaT = SPACalculator.polynomial(t, 67.62, 0.2930, 0.08753166427153103, -0.020049795884351372, 0.0009758496126416308);
    } else {
      const t: number = year - 2026.5;
      deltaT = SPACalculator.polynomial(t, 69.14, 0.28805287963416737, 0.0057380400318460655); // beyond 3000 this branch is extrapolated
    }

    return deltaT;
  }

  /**
   * Evaluate a VSOP87 series Σ<sub>n</sub> (Σ<sub>i</sub> A<sub>i</sub>·cos(B<sub>i</sub> +
   * C<sub>i</sub>·τ)) · τ<sup>n</sup> with coefficients in 1e-8 of the native unit (radians or AU).
   * @param series indexed {@code [n][term][{A,B,C}]}.
   * @param tau time in Julian millennia from J2000.0 (JME).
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

  // ---------------------------------------------------------------------------------------------------------------
  // Abridged VSOP87 Earth series (Meeus Appendix III). {A, B, C}; value Σ A·cos(B + C·τ), τ in Julian millennia,
  // result in 1e-8 rad (L, B) or 1e-8 AU (R). Validated to ~0.1" against Meeus's worked example.
  // ---------------------------------------------------------------------------------------------------------------

  /** Earth heliocentric longitude series L0..L5. */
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
   * Two {@code SPACalculator} instances are considered equal if their {@link #isApplyDeltaT()}, {@link #getDeltaTOverride()},
   * {@link #getPressure()} and {@link #getTemperature()} values are identical.
   *
   * @param object the reference object with which to compare
   * @return {@inheritDoc}
   */
  public override equals(object: unknown): boolean {
    if (!super.equals(object)) {
      return false;
    }
    const other = object as SPACalculator; // safe: super.equals() verifies the prototype
    return this.applyDeltaT === other.applyDeltaT
        // Java's Objects.equals() on a Double: NaN equals NaN, and 0.0 differs from -0.0, as with Object.is().
        && Object.is(this.deltaTOverride, other.deltaTOverride)
        && Object.is(this.pressure, other.pressure)
        && Object.is(this.temperature, other.temperature);
  }
}
