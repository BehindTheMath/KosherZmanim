// Ported from KosherJava TestLocations.java
// Shared test fixture holding the reference locations used across the calculator and calendar suites.
// zoneId is an IANA timezone string in KosherZmanim (not a java.time.ZoneId).
import { GeoLocation } from '../src/util/GeoLocation.ts';

export const NJ_LAT = 41.1181036;
export const NJ_LON = -74.0840691;
export const NJ_ELEV = 167;

export const LA_LAT = 34.0201613;
export const LA_LON = -118.6919095;
export const LA_ELEV = 71;

export const JERUSALEM_LAT = 31.7962994;
export const JERUSALEM_LON = 35.1053185;
export const JERUSALEM_ELEV = 754;

export const NORWAY_LAT = 70.1498248;
export const NORWAY_LON = 9.1456867;
export const NORWAY_ELEV = 0;

export const SYDNEY_LAT = -33.8688;
export const SYDNEY_LON = 151.2093;
export const SYDNEY_ELEV = 58;

export const MACAPA_LAT = 0.0349;
export const MACAPA_LON = -51.0694;
export const MACAPA_ELEV = 15;

export const SUVA_LAT = -18.1416;
export const SUVA_LON = 178.4419;
export const SUVA_ELEV = 6;

export const USHUAIA_LAT = -54.8019;
export const USHUAIA_LON = -68.3030;
export const USHUAIA_ELEV = 23;

export const LAKEWOOD_LAT = 40.0721087;
export const LAKEWOOD_LON = -74.2400243;
export const LAKEWOOD_ELEV = 15;

/** A zone of UTC, used for the low-level calculator tests where the calculation is done entirely in UTC hours. */
export const UTC = 'UTC';

export const nj = (zoneId: string): GeoLocation => new GeoLocation('Woodcliff Lake, NJ', NJ_LAT, NJ_LON, NJ_ELEV, zoneId);
export const la = (zoneId: string): GeoLocation => new GeoLocation('Los Angeles, CA', LA_LAT, LA_LON, LA_ELEV, zoneId);
export const jerusalem = (zoneId: string): GeoLocation => new GeoLocation('Jerusalem, Israel', JERUSALEM_LAT, JERUSALEM_LON, JERUSALEM_ELEV, zoneId);
export const norway = (zoneId: string): GeoLocation => new GeoLocation('Northern Norway', NORWAY_LAT, NORWAY_LON, NORWAY_ELEV, zoneId);
export const sydney = (zoneId: string): GeoLocation => new GeoLocation('Sydney, Australia', SYDNEY_LAT, SYDNEY_LON, SYDNEY_ELEV, zoneId);
export const macapa = (zoneId: string): GeoLocation => new GeoLocation('Macapá, Brazil', MACAPA_LAT, MACAPA_LON, MACAPA_ELEV, zoneId);
export const suva = (zoneId: string): GeoLocation => new GeoLocation('Suva, Fiji', SUVA_LAT, SUVA_LON, SUVA_ELEV, zoneId);
export const ushuaia = (zoneId: string): GeoLocation => new GeoLocation('Ushuaia, Argentina', USHUAIA_LAT, USHUAIA_LON, USHUAIA_ELEV, zoneId);
export const lakewood = (): GeoLocation => new GeoLocation('Lakewood, NJ', LAKEWOOD_LAT, LAKEWOOD_LON, LAKEWOOD_ELEV, 'America/New_York');

const LOCATIONS: Record<string, (zoneId: string) => GeoLocation> = {
  NJ: nj, LA: la, JERUSALEM: jerusalem, NORWAY: norway, SYDNEY: sydney, MACAPA: macapa, SUVA: suva, USHUAIA: ushuaia,
};

/** Resolve a location by the short label used in the calculator test case tables. */
export function geo(location: string, zoneId: string = UTC): GeoLocation {
  const factory = LOCATIONS[location];
  if (!factory) throw new Error(`Unknown location: ${location}`);
  return factory(zoneId);
}
