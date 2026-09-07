import * as _Luxon from 'luxon';

import { GeoLocation } from './util/GeoLocation.ts';
import { ZmanimCalendar } from './ZmanimCalendar.ts';
import { ComprehensiveZmanimCalendar } from './ComprehensiveZmanimCalendar.ts';
import { ZmanimFormatter } from './util/ZmanimFormatter.ts';
import type { JsonOutput } from './util/ZmanimFormatter.ts';

export function getZmanimJson(options: Options): JsonOutput {
  const geoLocation: GeoLocation = new GeoLocation(options.locationName || null, options.latitude, options.longitude,
      options.elevation || 0, options.timeZoneId);

  const zmanimCalendar: ZmanimCalendar = options.comprehensiveZmanim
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
}

export * from './util/GeoLocation.ts';
export * from './util/Zman.ts';
export * from './polyfills/Utils.ts';
export * from './polyfills/errors.ts';

export * from './util/AstronomicalCalculator.ts';
export * from './util/NOAACalculator.ts';
export * from './util/SunTimesCalculator.ts';
export * from './util/MeeusCalculator.ts';
export * from './util/SPACalculator.ts';

export * from './AstronomicalCalendar.ts';
export * from './ZmanimCalendar.ts';
export * from './ComprehensiveZmanimCalendar.ts';

export * from './hebrewcalendar/JewishDate.ts';
export * from './hebrewcalendar/JewishCalendar.ts';
export * from './hebrewcalendar/Daf.ts';
export * from './hebrewcalendar/YomiCalculator.ts';
export * from './hebrewcalendar/YerushalmiYomiCalculator.ts';

export * from './hebrewcalendar/HebrewDateFormatter.ts';
export * from './util/ZmanimFormatter.ts';

export const Luxon = _Luxon;

// Exported explicitly as a convenience.
// eslint-disable-next-line @typescript-eslint/prefer-destructuring
export const DateTime = _Luxon.DateTime;
