import * as _Luxon from 'luxon';

import { GeoLocation } from './util/GeoLocation';
import { ZmanimCalendar } from './ZmanimCalendar';
import { ComprehensiveZmanimCalendar } from './ComprehensiveZmanimCalendar';
import { JsonOutput, ZmanimFormatter } from './util/ZmanimFormatter';

export function getZmanimJson(options: Options): JsonOutput {
  const geoLocation: GeoLocation = new GeoLocation(options.locationName || null, options.latitude, options.longitude,
      options.elevation || 0, options.timeZoneId);

  const zmanimCalendar: ZmanimCalendar = options.comprehensiveZmanim || options.complexZmanim
      ? new ComprehensiveZmanimCalendar(geoLocation)
      : new ZmanimCalendar(geoLocation);
  zmanimCalendar.setLocalDate(_toDateTime(options.date));
  return ZmanimFormatter.toJSON(zmanimCalendar);
}

/**
 * Normalizes the polymorphic {@link Options.date} into a Luxon {@link _Luxon.DateTime DateTime},
 * which is what {@link AstronomicalCalendar#setLocalDate} expects. Defaults to the current local date.
 */
function _toDateTime(date?: Date | string | number | _Luxon.DateTime): _Luxon.DateTime {
  if (typeof date === 'string') return _Luxon.DateTime.fromISO(date);
  if (typeof date === 'number') return _Luxon.DateTime.fromMillis(date);
  if (date instanceof Date) return _Luxon.DateTime.fromJSDate(date);
  if (_Luxon.DateTime.isDateTime(date)) return date;
  return _Luxon.DateTime.local();
}

export interface Options {
  /**
   * @default The current local date. The time is ignored.
   */
  date?: Date | string | number | _Luxon.DateTime;
  /**
   * IANA timezone ID
   */
  timeZoneId: string;
  locationName?: string;
  latitude: number;
  longitude: number;
  /**
   * @default 0
   */
  elevation?: number;
  /**
   * Whether to use `ComprehensiveZmanimCalendar` instead of `ZmanimCalendar`
   * @default false
   */
  comprehensiveZmanim?: boolean;
  /**
   * Whether to use `ComprehensiveZmanimCalendar` instead of `ZmanimCalendar`
   * @deprecated Renamed to `comprehensiveZmanim` to match the renamed `ComprehensiveZmanimCalendar` class.
   *   This alias is kept for backwards compatibility and behaves identically to `comprehensiveZmanim`.
   * @default false
   */
  complexZmanim?: boolean;
}

export * from './util/GeoLocation';
export * from './util/Zman';
export * from './polyfills/Utils';

export * from './util/NOAACalculator';
export * from './util/SunTimesCalculator';
export * from './util/MeeusCalculator';
export * from './util/SPACalculator';

export * from './AstronomicalCalendar';
export * from './ZmanimCalendar';
export * from './ComprehensiveZmanimCalendar';

export * from './hebrewcalendar/JewishDate';
export * from './hebrewcalendar/JewishCalendar';
export * from './hebrewcalendar/Daf';
export * from './hebrewcalendar/YomiCalculator';
export * from './hebrewcalendar/YerushalmiYomiCalculator';

export * from './hebrewcalendar/HebrewDateFormatter';
export * from './util/ZmanimFormatter';

export const Luxon = _Luxon;

// Exported explicitly as a convenience.
export const DateTime = _Luxon.DateTime;
