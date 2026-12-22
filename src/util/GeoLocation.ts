import { DateTime, Info } from 'luxon';

import { DoubleUtils, MathUtils, Utils, ZoneId } from '../polyfills/Utils.ts';
import { IllegalArgumentException, UnsupportedError } from '../polyfills/errors.ts';

/**
 * A class that contains location information such as latitude and longitude required for astronomical calculations. The
 * elevation field may not be used by some calculation engines and would be ignored if set. Check the documentation for
 * specific implementations of the {@link AstronomicalCalculator} to see if elevation is calculated as part of the
 * algorithm.
 *
 * @author © Eliyahu Hershfeld 2004 - 2026
 */
export class GeoLocation {
  /**
   * The latitude, for example 40.096 for Lakewood, NJ.
   * @see #getLatitude()
   * @see #setLatitude(double)
   */
  private latitude!: number;

  /**
   * The longitude, for example -74.222 for Lakewood, NJ.
   * @see #getLongitude()
   * @see #setLongitude(double)
   */
  private longitude!: number;

  /**
   * The location name used for display, for example "Lakewood, NJ".
   * @see #getLocationName()
   * @see #setLocationName(String)
   */
  private locationName: string | null = null;

  /**
   * The location's zoneId
   * @see #getZoneId()
   * @see #setZoneId(ZoneId)
   */
  private zoneId!: string;

  /**
   * The elevation in Meters <b>above</b> sea level.
   * @see #getElevation()
   * @see #setElevation(double)
   */
  private elevation!: number;

  /**
   * The elevation in Meters above sea level of the horizon at the point where the sun rises that day.
   * This point is not simply due east and shifts through the year as the sunrise azimuth changes with the season.
   * Defaults to 0.
   * @see #getHorizonElevationAtSunrise()
   * @see #setHorizonElevationAtSunrise(double)
   * @see #getSunriseElevation()
   */
  private horizonElevationAtSunrise: number = 0;

  /**
   * The elevation in Meters above sea level of the horizon at the point where the sun sets that day.
   * This point is not simply due west and shifts through the year as the sunset azimuth changes with the season.
   * Defaults to 0.
   * @see #getHorizonElevationAtSunset()
   * @see #setHorizonElevationAtSunset(double)
   * @see #getSunsetElevation()
   */
  private horizonElevationAtSunset: number = 0;

  /**
   * Constant for a distance type calculation.
   * @see #getGeodesicDistance(GeoLocation)
   */
  private static readonly DISTANCE: number = 0;

  /**
   * Constant for an initial bearing type calculation.
   * @see #getGeodesicInitialBearing(GeoLocation)
   */
  private static readonly INITIAL_BEARING: number = 1;

  /**
   * Constant for a final bearing type calculation.
   * @see #getGeodesicFinalBearing(GeoLocation)
   */
  private static readonly FINAL_BEARING: number = 2;

  /** constant for milliseconds in a minute (60,000) */
  private static readonly MINUTE_MILLIS: number = 60 * 1000;

  /** constant for milliseconds in an hour (3,600,000) */
  private static readonly HOUR_MILLIS: number = GeoLocation.MINUTE_MILLIS * 60;

  /**
   * Method to return the elevation in Meters <b>above</b> sea level.
   *
   * @return Returns the elevation in Meters.
   * @see #setElevation(double)
   */
  public getElevation(): number {
    return this.elevation;
  }

  /**
   * Method to set the elevation in Meters <b>above</b> sea level. Locations with an elevation below sea level should use a sea level
   * value, since the delay in sunrise and sunset is due to obstructions (natural in this case) on the horizon that should be discounted.
   * Natural obstructions such as the walls of the Grand Canyon that block visibility to the sun to a person at the bottom of the canyon
   * (that is actually above sea level) for 3 to 4 hours after sunrise would not mean that <em>halachic</em> sunrise would be 3 hours after
   * sea level sunrise and sunset 3 hours before sea level sunset at that location.
   * @param elevation The elevation to set in Meters. An IllegalArgumentException will be thrown if the value is a negative,
   *         {@link java.lang.Double#isNaN(double)}  or {@link java.lang.Double#isInfinite(double)}.
   */
  public setElevation(elevation: number): void {
    if (elevation < 0) {
      throw new IllegalArgumentException('Elevation cannot be negative');
    }
    if (Number.isNaN(elevation) || !Number.isFinite(elevation)) {
      throw new IllegalArgumentException('Elevation cannot be NaN or infinite');
    }
    this.elevation = elevation;
  }

  /**
   * Method to return the elevation in Meters above sea level of the horizon at the point where the sun rises that day.
   *
   * @return the horizon elevation at sunrise in Meters.
   * @see #setHorizonElevationAtSunrise(double)
   */
  public getHorizonElevationAtSunrise(): number {
    return this.horizonElevationAtSunrise;
  }

  /**
   * Method to set the elevation in Meters above sea level of the horizon at the point where the sun rises that day.
   * This point is not simply due east and shifts through the year as the sunrise azimuth changes with the season.
   * Sunrise is calculated with the observer's height above this horizon instead of above sea level.
   * @param horizonElevationAtSunrise the horizon elevation at sunrise in Meters. An IllegalArgumentException will be thrown
   *         if the value is a negative, {@link java.lang.Double#isNaN(double)} or {@link java.lang.Double#isInfinite(double)}.
   * @see #getSunriseElevation()
   */
  public setHorizonElevationAtSunrise(horizonElevationAtSunrise: number): void {
    GeoLocation.validateHorizonElevation(horizonElevationAtSunrise);
    this.horizonElevationAtSunrise = horizonElevationAtSunrise;
  }

  /**
   * Method to return the elevation in Meters above sea level of the horizon at the point where the sun sets that day.
   *
   * @return the horizon elevation at sunset in Meters.
   * @see #setHorizonElevationAtSunset(double)
   */
  public getHorizonElevationAtSunset(): number {
    return this.horizonElevationAtSunset;
  }

  /**
   * Method to set the elevation in Meters above sea level of the horizon at the point where the sun sets that day.
   * This point is not simply due west and shifts through the year as the sunset azimuth changes with the season.
   * Sunset is calculated with the observer's height above this horizon instead of above sea level.
   * @param horizonElevationAtSunset the horizon elevation at sunset in Meters. An IllegalArgumentException will be thrown
   *         if the value is a negative, {@link java.lang.Double#isNaN(double)} or {@link java.lang.Double#isInfinite(double)}.
   * @see #getSunsetElevation()
   */
  public setHorizonElevationAtSunset(horizonElevationAtSunset: number): void {
    GeoLocation.validateHorizonElevation(horizonElevationAtSunset);
    this.horizonElevationAtSunset = horizonElevationAtSunset;
  }

  /**
   * Throws if a horizon elevation is not a usable height in Meters above sea level.
   * @param horizonElevation the value to check.
   */
  private static validateHorizonElevation(horizonElevation: number): void {
    if (horizonElevation < 0) {
      throw new IllegalArgumentException('Horizon elevation cannot be negative');
    }
    if (Number.isNaN(horizonElevation) || !Number.isFinite(horizonElevation)) {
      throw new IllegalArgumentException('Horizon elevation cannot be NaN or infinite');
    }
  }

  /**
   * The height in Meters of the observer above the {@link #getHorizonElevationAtSunrise() sunrise horizon}.
   * A higher horizon returns 0, since <em>halachically</em> land blocking the sun does not delay sunrise.
   *
   * @return the observer's height above the sunrise horizon in Meters, never negative. With the default sea-level horizon
   *         this is the same as {@link #getElevation()}.
   */
  public getSunriseElevation(): number {
    return Math.max(this.elevation - this.horizonElevationAtSunrise, 0);
  }

  /**
   * The height in Meters of the observer above the {@link #getHorizonElevationAtSunset() sunset horizon}.
   * A higher horizon returns 0, since <em>halachically</em> land blocking the sun does not make sunset earlier.
   *
   * @return the observer's height above the sunset horizon in Meters, never negative. With the default sea-level horizon
   *         this is the same as {@link #getElevation()}.
   */
  public getSunsetElevation(): number {
    return Math.max(this.elevation - this.horizonElevationAtSunset, 0);
  }

  /**
   * GeoLocation constructor with parameters for all required fields.
   *
   * @param name The location name for display, for example "Lakewood, NJ".
   * @param latitude the latitude as a {@code double}, for example 40.096 for Lakewood, NJ. <b>Note:</b> For latitudes south of
   *         the equator, a negative value should be used.
   * @param longitude the longitude as a {@code double}, for example -74.222 for Lakewood, NJ. <b>Note:</b> For longitudes west
   *         of the <a href="https://en.wikipedia.org/wiki/Prime_Meridian">Prime Meridian</a> (Greenwich), a negative value should
   *         be used.
   * @param zoneId the {@code ZoneId} for the location.
   */
  /*
      public GeoLocation(String name, double latitude, double longitude, ZoneId zoneId) {
          this(name, latitude, longitude, 0, zoneId);
      }
  */

  /**
   * GeoLocation constructor with parameters for all required fields.
   *
   * @param name The location name for display, for example "Lakewood, NJ".
   * @param latitude the latitude as a {@code double}, for example 40.096 for Lakewood, NJ. <b>Note:</b> For latitudes south of
   *         the equator, a negative value should be used.
   * @param longitude the longitude as a {@code double}, for example -74.222 for Lakewood, NJ. <b>Note:</b> For longitudes west
   *         of the <a href="https://en.wikipedia.org/wiki/Prime_Meridian">Prime Meridian</a> (Greenwich), a negative value should
   *         be used.
   * @param elevation the elevation above sea level in Meters.
   * @param zoneId the {@code ZoneId} for the location.
   */
  /**
   * GeoLocation constructor for a location whose horizon at sunrise or sunset is not at sea level.
   *
   * @param name The location name for display, for example "Lakewood, NJ".
   * @param latitude the latitude as a {@code double}, for example 40.096 for Lakewood, NJ. <b>Note:</b> For latitudes south of
   *         the equator, a negative value should be used.
   * @param longitude the longitude as a {@code double}, for example -74.222 for Lakewood, NJ. <b>Note:</b> For longitudes west
   *         of the <a href="https://en.wikipedia.org/wiki/Prime_Meridian">Prime Meridian</a> (Greenwich), a negative value should
   *         be used.
   * @param elevation the elevation above sea level in Meters.
   * @param horizonElevationAtSunrise the elevation above sea level in Meters of the horizon at the point where the sun rises
   *         that day.
   * @param horizonElevationAtSunset the elevation above sea level in Meters of the horizon at the point where the sun sets
   *         that day.
   * @param zoneId the {@code ZoneId} for the location.
   * @see #setHorizonElevationAtSunrise(double)
   */
  constructor(name: string | null, latitude: number, longitude: number, elevation: number, horizonElevationAtSunrise: number,
    horizonElevationAtSunset: number, zoneId: string);
  constructor(name: string | null, latitude: number, longitude: number, elevation: number, zoneId: string);
  constructor(name: string | null, latitude: number, longitude: number, zoneId: string);
  constructor();
  constructor(name: string | null = 'Greenwich, England', latitude: number = 51.4772,
              longitude: number = 0, elevationOrZoneId?: number | string, zoneIdOrHorizonElevationAtSunrise?: string | number,
              horizonElevationAtSunset?: number, zoneId?: string) {
    let elevation: number = 0;
    let _zoneId: string = 'GMT';
    let horizonElevations: [number, number] | null = null;
    if (typeof elevationOrZoneId === 'number') {
      if (typeof zoneIdOrHorizonElevationAtSunrise === 'number') {
        // (name, latitude, longitude, elevation, horizonElevationAtSunrise, horizonElevationAtSunset, zoneId)
        if (horizonElevationAtSunset === undefined || zoneId === undefined) {
          throw new IllegalArgumentException('A horizon elevation at sunset and a zoneId are required when a horizon elevation at sunrise is passed');
        }
        horizonElevations = [zoneIdOrHorizonElevationAtSunrise, horizonElevationAtSunset];
        _zoneId = zoneId;
      } else {
        // (name, latitude, longitude, elevation, zoneId).
        // KosherJava has no overload that takes an elevation without a zone, so don't silently treat the elevation as a zone ID.
        if (zoneIdOrHorizonElevationAtSunrise === undefined) {
          throw new IllegalArgumentException('A zoneId is required when an elevation is passed');
        }
        _zoneId = zoneIdOrHorizonElevationAtSunrise;
      }
      elevation = elevationOrZoneId;
    } else if (elevationOrZoneId !== undefined) {
      // (name, latitude, longitude, zoneId)
      _zoneId = elevationOrZoneId;
    } // else: no zone supplied (default constructor) — keep the GMT default

    this.setLocationName(name);
    this.setLatitude(latitude);
    this.setLongitude(longitude);
    this.setElevation(elevation);
    this.setZoneId(_zoneId);
    if (horizonElevations) {
      this.setHorizonElevationAtSunrise(horizonElevations[0]);
      this.setHorizonElevationAtSunset(horizonElevations[1]);
    }
  }

  /**
   * Default GeoLocation constructor will set location to the Prime Meridian at Greenwich, England and a {@code ZoneId}
   * of GMT. The longitude will be set to 0 and the latitude will be 51.4772 to match the location of the <a
   * href="https://www.rmg.co.uk/royal-observatory">Royal Observatory, Greenwich</a>. No daylight savings time will be used.
   */
  /*
      public GeoLocation() {
          setLocationName("Greenwich, England");
          setLongitude(0); // added for clarity
          setLatitude(51.4772);
          setZoneId(ZoneId.of("GMT"));
      }
  */

  /**
   * Method to set the latitude as a {@code double}, for example 40.096 for Lakewood, NJ.
   *
   * @param latitude The degrees of latitude to set. The values should be between -90° and 90°. For example 40.096 would be
   *         used for Lakewood, NJ. <b>Note:</b> For latitudes south of the equator, a negative value should be used. An
   *         IllegalArgumentException will be thrown if the value exceeds the limits.
   * @throws IllegalArgumentException if the latitude is not between -90 and 90.
   */
  public setLatitude(latitude: number): void {
    if (latitude > 90 || latitude < -90 || Number.isNaN(latitude)) {
      throw new IllegalArgumentException('Latitude must be between -90 and  90');
    }

    this.latitude = latitude;
  }

  /**
   * Method to return the latitude as a {@code double}, for example 40.096 for Lakewood, NJ.
   * @return Returns the latitude.
   */
  public getLatitude(): number {
    return this.latitude;
  }

  /**
   * Method to set the longitude as a {@code double}, for example -74.222 for Lakewood, NJ
   *
   * @param longitude The degrees of longitude to set as a {@code double} between -180.0° and 180.0°. For example
   *         -74.222 would be used for Lakewood, NJ. Note: for longitudes west of the <a href=
   *         "https://en.wikipedia.org/wiki/Prime_Meridian">Prime Meridian</a> (Greenwich) a negative value should be used. An
   *         {@code IllegalArgumentException} will be thrown if the value exceeds the limit.
   * @throws IllegalArgumentException if the longitude is not between -180 and 180.
   */
  public setLongitude(longitude: number): void {
    if (longitude > 180 || longitude < -180 || Number.isNaN(longitude)) {
      throw new IllegalArgumentException('Longitude must be between -180 and  180');
    }

    this.longitude = longitude;
  }

  /**
   * Method to return the longitude as a {@code double}, for example -74.222 for Lakewood, NJ.
   * @return Returns the longitude.
   */
  public getLongitude(): number {
    return this.longitude;
  }

  /**
   * Method to return the location name (for display), for example "Lakewood, NJ".
   * @return Returns the location name.
   */
  public getLocationName(): string | null {
    return this.locationName;
  }

  /**
   * Setter for the location name (for display), for example "Lakewood, NJ".
   * @param name the display name to be set.
   */
  public setLocationName(name: string | null): void {
    this.locationName = name;
  }

  /**
   * Method to return the {@code ZoneId}.
   * @return Returns the zoneId.
   */
  public getZoneId(): string {
    return this.zoneId;
  }

  /**
   * Method to set the zoneId. If this is ever set after the GeoLocation is set in the
   * {@link com.kosherjava.zmanim.AstronomicalCalendar}, it is critical that
   * {@link java.time.ZonedDateTime #setZoneId(ZoneId) setZoneId(ZoneId)} be called in order for the
   * AstronomicalCalendar to output times in the expected offset. This situation will arise if the
   * AstronomicalCalendar is ever {@link com.kosherjava.zmanim.AstronomicalCalendar#clone() cloned}.
   *
   * @param zoneId The zoneId to set.
   */
  public setZoneId(timeZoneId: string): void {
    // Java's ZoneId.of() rejects an unknown ID before it can get here. Without this check, a typo would produce an
    // invalid Luxon zone and every zman would silently come out as an invalid DateTime.
    if (typeof timeZoneId !== 'string' || !Info.normalizeZone(timeZoneId).isValid) {
      throw new IllegalArgumentException(`Unknown time-zone ID: ${String(timeZoneId)}`);
    }
    this.zoneId = timeZoneId;
  }

  /**
   * A method that will return the location's local mean time offset in milliseconds from the local clock time defined by the time
   * zone offset in effect for the supplied {@code Instant}. The globe is split into 360°, with 15° per hour of the day. For
   * a local that is at a longitude that is evenly divisible by 15 (longitude % 15 == 0), at solar {@link
   * com.kosherjava.zmanim.AstronomicalCalendar#getSunTransit() noon} (with adjustment for the <a
   * href="https://en.wikipedia.org/wiki/Equation_of_time">equation of time</a>) the sun should be directly overhead, so a user who
   * is 1° west of this will have noon at 4 minutes after local clock noon, and conversely, a user who is 1° east of the 15°
   * longitude will have noon at 11:56 AM local clock time. Lakewood, N.J., whose longitude is -74.222, is 0.778 away from the
   * closest multiple of 15 at -75°. This is multiplied by 4 to yield 3 minutes and 10 seconds earlier than the local clock tim
   *  derived from the zone offset in effect for the supplied instant, including any applicable <a href=
   *  "https://en.wikipedia.org/wiki/Daylight_saving_time">Daylight saving time</a> adjustment.
   *
   * @param instant the {@code Instant} used to calculate the local mean offset for the date in question.
   * @return the offset in milliseconds relative to the time zone offset in effect at the supplied instant. A positive value will
   *         be returned East of the 15° timezone line, and a negative value West of it.
   */
  public getLocalMeanTimeOffset(dateTime: DateTime): number {
    const zonedDateTime: DateTime = dateTime.setZone(this.zoneId);
    const timezoneOffsetMillis = zonedDateTime.offset * 60 * 1000;
    return Math.trunc(this.getLongitude() * 4 * GeoLocation.MINUTE_MILLIS - timezoneOffsetMillis);
  }

  /**
   * Adjust the date for <a href="https://en.wikipedia.org/wiki/180th_meridian">antimeridian</a> crossover. This is
   * needed to deal with edge cases such as Samoa that use a different calendar date than expected based on their
   * geographic location. The actual Time Zone offset may deviate from the expected offset based on the longitude. Since the
   * "absolute time" calculations are always based on longitudinal offset from UTC for a given date, the date is presumed to only
   * increase East of the Prime Meridian, and to only decrease West of it. For Time Zones that cross the antimeridian, the date
   * will be artificially adjusted before calculation to conform with this presumption. For example, Apia, Samoa with a longitude
   * of -171.75 uses a local offset of +14:00.  When calculating sunrise for 2018-02-03, the calculator should operate using
   * 2018-02-02 since the expected zone is -11.  After determining the UTC time, the local DST offset of <a href=
   * "https://en.wikipedia.org/wiki/UTC%2B14:00">UTC+14:00</a> should be applied to bring the date back to 2018-02-03.
   *
   * @param instant the {@code Instant} required for the local mean time offset calculation
   * @return the number of days to adjust the date This will typically be 0 unless the date crosses the antimeridian
   */
  public getAntimeridianAdjustment(dateTime: DateTime): -1 | 1 | 0 {
    const localHoursOffset: number = this.getLocalMeanTimeOffset(dateTime) / GeoLocation.HOUR_MILLIS;

    // if the offset is 20 hours or more in the future (never expected anywhere other
    // than a location using a timezone across the antimeridian to the east such as Samoa)
    if (localHoursOffset >= 20) {
      // roll the date forward a day
      return 1;
    } else if (localHoursOffset <= -20) {
      // if the offset is 20 hours or more in the past (no current location is known
      // that crosses the antimeridian to the west, but better safe than sorry)
      // roll the date back a day
      return -1;
    }
    // 99.999% of the world will have no adjustment
    return 0;
  }

  /**
   * Calculate the initial <a href="https://en.wikipedia.org/wiki/Great_circle">geodesic</a> bearing between this and another
   * {@code GeoLocation} passed to this method using <a href="https://en.wikipedia.org/wiki/Thaddeus_Vincenty">Thaddeus
   * Vincenty's</a> inverse formula See T Vincenty, <a href="https://www.ngs.noaa.gov/PUBS_LIB/inverse.pdf">"Direct and Inverse
   * Solutions of Geodesics on the Ellipsoid with application of nested equations"</a>, Survey Review, vol. XXII no 176, 1975
   *
   * @param location the destination location
   * @return the initial bearing
   */
  public getGeodesicInitialBearing(location: GeoLocation): number {
    return this.vincentyInverseFormula(location, GeoLocation.INITIAL_BEARING);
  }

  /**
   * Calculate the final <a href="https://en.wikipedia.org/wiki/Great_circle">geodesic</a> bearing between this and another
   * {@code GeoLocation} passed to this method using <a href="https://en.wikipedia.org/wiki/Thaddeus_Vincenty">Thaddeus
   * Vincenty's</a> inverse formula See T Vincenty, <a href="https://www.ngs.noaa.gov/PUBS_LIB/inverse.pdf">"Direct and Inverse
   * Solutions of Geodesics on the Ellipsoid with application of nested equations"</a>, Survey Review, vol. XXII no 176, 1975
   *
   * @param location the destination location
   * @return the final bearing
   */
  public getGeodesicFinalBearing(location: GeoLocation): number {
    return this.vincentyInverseFormula(location, GeoLocation.FINAL_BEARING);
  }

  /**
   * Calculate <a href="https://en.wikipedia.org/wiki/Great-circle_distance">geodesic distance</a> in Meters between
   * this Object and a second Object passed to this method using <a
   * href="https://en.wikipedia.org/wiki/Thaddeus_Vincenty">Thaddeus Vincenty's</a> inverse formula See T Vincenty, "<a
   * href="https://www.ngs.noaa.gov/PUBS_LIB/inverse.pdf">Direct and Inverse Solutions of Geodesics on the Ellipsoid
   * with application of nested equations</a>", Survey Review, vol XXII no 176, 1975
   *
   * @see #vincentyInverseFormula(GeoLocation, int)
   * @param location the destination location
   * @return the geodesic distance in Meters
   */
  public getGeodesicDistance(location: GeoLocation): number {
    return this.vincentyInverseFormula(location, GeoLocation.DISTANCE);
  }

  /**
   * Calculate <a href="https://en.wikipedia.org/wiki/Great-circle_distance">geodesic distance</a> in Meters between
   * this Object and a second Object passed to this method using <a
   * href="https://en.wikipedia.org/wiki/Thaddeus_Vincenty">Thaddeus Vincenty's</a> inverse formula See T Vincenty, "<a
   * href="https://www.ngs.noaa.gov/PUBS_LIB/inverse.pdf">Direct and Inverse Solutions of Geodesics on the Ellipsoid
   * with application of nested equations</a>", Survey Review, vol XXII no 176, 1975
   *
   * @param location the destination location
   * @param formula This formula calculates initial bearing ({@link #INITIAL_BEARING}), final bearing ({@link #FINAL_BEARING}) and
   *         distance ({@link #DISTANCE}).
   * @return geodesic distance in Meters
   */
  private vincentyInverseFormula(location: GeoLocation, formula: number): number {
    const majorSemiAxis: number = 6378137;
    const minorSemiAxis: number = 6356752.3142;
    const f: number = 1 / 298.257223563; // WGS-84 ellipsoid
    const L: number = MathUtils.degreesToRadians(location.getLongitude() - this.getLongitude());
    const U1: number = Math.atan((1 - f) * Math.tan(MathUtils.degreesToRadians(this.getLatitude())));
    const U2: number = Math.atan((1 - f) * Math.tan(MathUtils.degreesToRadians(location.getLatitude())));
    const sinU1: number = Math.sin(U1);
    const cosU1: number = Math.cos(U1);
    const sinU2: number = Math.sin(U2);
    const cosU2: number = Math.cos(U2);

    let lambda: number = L;
    let lambdaP: number = 2 * Math.PI;
    let iterLimit: number = 20;
    let sinLambda: number = 0;
    let cosLambda: number = 0;
    let sinSigma: number = 0;
    let cosSigma: number = 0;
    let sigma: number = 0;
    let sinAlpha: number;
    let cosSqAlpha: number = 0;
    let cos2SigmaM: number = 0;
    let C: number;

    while (Math.abs(lambda - lambdaP) > 1e-12 && --iterLimit > 0) {
      sinLambda = Math.sin(lambda);
      cosLambda = Math.cos(lambda);
      sinSigma = Math.sqrt((cosU2 * sinLambda) * (cosU2 * sinLambda)
          + (cosU1 * sinU2 - sinU1 * cosU2 * cosLambda) * (cosU1 * sinU2 - sinU1 * cosU2 * cosLambda));
      if (sinSigma === 0) return 0; // co-incident points
      cosSigma = sinU1 * sinU2 + cosU1 * cosU2 * cosLambda;
      sigma = Math.atan2(sinSigma, cosSigma);
      sinAlpha = (cosU1 * cosU2 * sinLambda) / sinSigma;
      cosSqAlpha = 1 - sinAlpha * sinAlpha;
      cos2SigmaM = cosSigma - 2 * sinU1 * sinU2 / cosSqAlpha;
      if (Number.isNaN(cos2SigmaM)) cos2SigmaM = 0; // equatorial line: cosSqAlpha=0 (§6)
      C = f / 16 * cosSqAlpha * (4 + f * (4 - 3 * cosSqAlpha));
      lambdaP = lambda;
      lambda = L + (1 - C) * f * sinAlpha
          * (sigma + C * sinSigma * (cos2SigmaM + C * cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM)));
    }
    if (iterLimit === 0) return Number.NaN; // formula failed to converge

    const uSq: number = cosSqAlpha * (majorSemiAxis * majorSemiAxis - minorSemiAxis * minorSemiAxis) / (minorSemiAxis * minorSemiAxis);
    const A: number = 1 + uSq / 16384 * (4096 + uSq * (-768 + uSq * (320 - 175 * uSq)));
    const B: number = uSq / 1024 * (256 + uSq * (-128 + uSq * (74 - 47 * uSq)));
    const deltaSigma: number = B * sinSigma
        * (cos2SigmaM + B / 4
            * (cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM) - B / 6 * cos2SigmaM
                * (-3 + 4 * sinSigma * sinSigma) * (-3 + 4 * cos2SigmaM * cos2SigmaM)));
    const distance: number = minorSemiAxis * A * (sigma - deltaSigma);

    // initial bearing
    const fwdAz: number = MathUtils.radiansToDegrees(Math.atan2(cosU2 * sinLambda, cosU1 * sinU2 - sinU1 * cosU2 * cosLambda));
    // final bearing
    const revAz: number = MathUtils.radiansToDegrees(Math.atan2(cosU1 * sinLambda, -sinU1 * cosU2 + cosU1 * sinU2 * cosLambda));
    if (formula === GeoLocation.DISTANCE) {
      return distance;
    } else if (formula === GeoLocation.INITIAL_BEARING) {
      return fwdAz;
    } else if (formula === GeoLocation.FINAL_BEARING) {
      return revAz;
    }
    // should never happen
    return Number.NaN;
  }

  /**
   * Returns the <a href="https://en.wikipedia.org/wiki/Rhumb_line">rhumb line</a> bearing from the current location to
   * the GeoLocation passed in.
   *
   * @param location destination location
   * @return the bearing in degrees
   */
  public getRhumbLineBearing(location: GeoLocation): number {
    let dLon: number = MathUtils.degreesToRadians(location.getLongitude() - this.getLongitude());
    const dPhi: number = Math.log(Math.tan(MathUtils.degreesToRadians(location.getLatitude()) / 2 + Math.PI / 4)
        / Math.tan(MathUtils.degreesToRadians(this.getLatitude()) / 2 + Math.PI / 4));
    if (Math.abs(dLon) > Math.PI) dLon = dLon > 0 ? -(2 * Math.PI - dLon) : (2 * Math.PI + dLon);
    return MathUtils.radiansToDegrees(Math.atan2(dLon, dPhi));
  }

  /**
   * Returns the <a href="https://en.wikipedia.org/wiki/Rhumb_line">rhumb line</a> distance from the current location
   * to the GeoLocation passed in.
   *
   * @param location the destination location
   * @return the distance in Meters
   */
  public getRhumbLineDistance(location: GeoLocation): number {
    const earthRadius: number = 6378137; // Earth's radius in meters (WGS-84)
    const dLat: number = MathUtils.degreesToRadians(location.getLatitude()) - MathUtils.degreesToRadians(this.getLatitude());
    let dLon: number = Math.abs(MathUtils.degreesToRadians(location.getLongitude()) - MathUtils.degreesToRadians(this.getLongitude()));
    const dPhi: number = Math.log(Math.tan(MathUtils.degreesToRadians(location.getLatitude()) / 2 + Math.PI / 4)
        / Math.tan(MathUtils.degreesToRadians(this.getLatitude()) / 2 + Math.PI / 4));

    let q: number = dLat / dPhi;
    if (!Number.isFinite(q)) {
      q = Math.cos(MathUtils.degreesToRadians(this.getLatitude()));
    }

    // if dLon over 180° take shorter rhumb across 180° meridian:
    if (dLon > Math.PI) {
      dLon = 2 * Math.PI - dLon;
    }
    const d: number = Math.sqrt(dLat * dLat + q * q * dLon * dLon);
    return d * earthRadius;
  }

  /**
   * A method that returns an XML formatted {@code String} representing the serialized {@code Object}. Very
   * similar to the toString method but the return value is in an xml format. The format currently used (subject to
   * change) is:
   *
   * {@snippet lang="xml" :
   * <GeoLocation>
   *     <LocationName>Lakewood, NJ</LocationName>
   *     <Latitude>40.096°</Latitude>
   *     <Longitude>-74.222°</Longitude>
   *     <Elevation>0 Meters</Elevation>
   *     <TimeZoneName>America/New_York</TimeZoneName>
   *     <TimeZoneDisplayName>Eastern Standard Time</TimeZoneDisplayName>
   * </GeoLocation>
   * }
   *
   * @return The XML formatted {@code String}.
   */
  // eslint-disable-next-line class-methods-use-this
  public toXML(): void {
    throw new UnsupportedError('This method is not supported.');
  }

  /**
   * @see java.lang.Object#equals(Object)
   */
  public equals(object: object): boolean {
    if (this === object) return true;
    // Java: getClass() != object.getClass(), so a subclass instance is never equal to a GeoLocation.
    if (!object || this.constructor !== object.constructor) return false;

    const geo = object as GeoLocation;
    // Object.is() matches Java's Double.compare() == 0: NaN equals NaN, and 0.0 differs from -0.0.
    return Object.is(this.latitude, geo.latitude)
        && Object.is(this.longitude, geo.longitude)
        && Object.is(this.elevation, geo.elevation)
        && Object.is(this.horizonElevationAtSunrise, geo.horizonElevationAtSunrise)
        && Object.is(this.horizonElevationAtSunset, geo.horizonElevationAtSunset)
        && this.locationName === geo.locationName
        && this.zoneId === geo.getZoneId();
  }

  /**
   * @see java.lang.Object#toString()
   */
  public toString(): string {
    return (`\nLocation Name:\t\t\t${this.getLocationName()}`)
        .concat(`\nLatitude:\t\t\t${DoubleUtils.toString(this.getLatitude())}\u00B0`)
        .concat(`\nLongitude:\t\t\t${DoubleUtils.toString(this.getLongitude())}\u00B0`)
        .concat(`\nElevation:\t\t\t${DoubleUtils.toString(this.getElevation())} Meters`)
        .concat(`\nHorizon Elevation At Sunrise:\t${DoubleUtils.toString(this.getHorizonElevationAtSunrise())} Meters`)
        .concat(`\nHorizon Elevation At Sunset:\t${DoubleUtils.toString(this.getHorizonElevationAtSunset())} Meters`)
        .concat(`\nTimezone ID:\t\t\t${this.getZoneId()}`)
        .concat(`\nTimezone Display Name:\t\t${ZoneId.getDisplayName(this.getZoneId())}`);
  }

  /**
   * An implementation of the {@link java.lang.Object#clone()} method that creates a <a
   * href="https://en.wikipedia.org/wiki/Object_copy#Deep_copy">deep copy</a> of the object.
   *
   * @see java.lang.Object#clone()
   */
  public clone(): GeoLocation {
    return Utils.clonePreservingPrototype(this);
  }
}
