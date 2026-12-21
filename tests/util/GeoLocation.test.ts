// Ported from KosherJava util/GeoLocationTest.java
// Adaptations for KosherZmanim: getZoneId() returns an IANA timezone string (not a java.time.ZoneId);
// getLocalMeanTimeOffset/getAntimeridianAdjustment take a Luxon DateTime (not a java.time.Instant);
// GeoLocation.toXML() is unsupported and throws (see CLAUDE.md); there is no hashCode().
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { GeoLocation } from '../../src/util/GeoLocation.ts';
import { IllegalArgumentException, UnsupportedError } from '../../src/polyfills/errors.ts';
import { closeTo } from '../helpers.ts';

const NY = 'America/New_York';
const JAN_1_2017 = DateTime.fromISO('2017-01-01T00:00:00.000Z', { zone: 'utc' });

describe('Test GeoLocation', () => {
  it('constructWithDefaults', (t: TestContext) => {
    t.plan(5);
    const geoLocation = new GeoLocation();
    closeTo(t, geoLocation.getLatitude(), 51.4772, 0);
    closeTo(t, geoLocation.getLongitude(), 0.0, 0);
    t.assert.strictEqual(geoLocation.getZoneId(), 'GMT');
    closeTo(t, geoLocation.getElevation(), 0.0, 0);
    t.assert.strictEqual(geoLocation.getLocationName(), 'Greenwich, England');
  });

  it('constructWithData', (t: TestContext) => {
    t.plan(5);
    const geoLocation = new GeoLocation('Lakewood, NJ', 40.0828, -74.2094, 20, NY);
    closeTo(t, geoLocation.getLatitude(), 40.0828, 0);
    closeTo(t, geoLocation.getLongitude(), -74.2094, 0);
    t.assert.strictEqual(geoLocation.getZoneId(), NY);
    closeTo(t, geoLocation.getElevation(), 20.0, 0);
    t.assert.strictEqual(geoLocation.getLocationName(), 'Lakewood, NJ');
  });

  it('settersUpdateValues', (t: TestContext) => {
    t.plan(5);
    const geoLocation = new GeoLocation();
    geoLocation.setLatitude(41.1181036);
    geoLocation.setLongitude(-74.2094);
    geoLocation.setZoneId(NY);
    geoLocation.setElevation(20);
    geoLocation.setLocationName('Lakewood, NJ');

    closeTo(t, geoLocation.getLatitude(), 41.1181036, 0);
    closeTo(t, geoLocation.getLongitude(), -74.2094, 0);
    t.assert.strictEqual(geoLocation.getZoneId(), NY);
    closeTo(t, geoLocation.getElevation(), 20.0, 0);
    t.assert.strictEqual(geoLocation.getLocationName(), 'Lakewood, NJ');
  });

  it('setLatitudeRejectsOutOfRange', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => new GeoLocation().setLatitude(90.1), IllegalArgumentException);
  });

  it('setLatitudeRejectsNaN', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => new GeoLocation().setLatitude(Number.NaN), IllegalArgumentException);
  });

  it('setLongitudeRejectsOutOfRange', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => new GeoLocation().setLongitude(-180.1), IllegalArgumentException);
  });

  it('setLongitudeRejectsNaN', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => new GeoLocation().setLongitude(Number.NaN), IllegalArgumentException);
  });

  it('setElevationRejectsNegative', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => new GeoLocation().setElevation(-1), IllegalArgumentException);
  });

  it('setElevationRejectsInfinite', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => new GeoLocation().setElevation(Number.POSITIVE_INFINITY), IllegalArgumentException);
  });

  it('constructorValidatesLatitude', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => new GeoLocation('bad', 100, 0, 'GMT'), IllegalArgumentException);
  });

  it('getLocalMeanTimeOffset', (t: TestContext) => {
    t.plan(2);
    t.assert.strictEqual(new GeoLocation().getLocalMeanTimeOffset(JAN_1_2017), 0);

    const lakewood = new GeoLocation('Lakewood, NJ', 40.0828, -74.2094, 20, NY);
    t.assert.strictEqual(lakewood.getLocalMeanTimeOffset(JAN_1_2017), 189744);
  });

  it('antimeridianAdjustment', (t: TestContext) => {
    t.plan(4);
    t.assert.strictEqual(new GeoLocation().getAntimeridianAdjustment(JAN_1_2017), 0);

    const ny = new GeoLocation('Lakewood, NJ', 40.0828, -74.2094, 20, NY);
    t.assert.strictEqual(ny.getAntimeridianAdjustment(JAN_1_2017), 0);

    // Apia, Samoa (UTC+14 in January) is well east of its longitude-implied zone: roll the date back a day.
    const apia = new GeoLocation('Apia, Samoa', -13.8599098, -171.8031745, 1858, 'Pacific/Apia');
    t.assert.strictEqual(apia.getAntimeridianAdjustment(JAN_1_2017), -1);

    // A location east of the dateline forced onto a UTC-12 zone: roll the date forward a day.
    const westOfLine = new GeoLocation('GMT +12', -13.8599098, 179, 0, 'Etc/GMT+12');
    t.assert.strictEqual(westOfLine.getAntimeridianAdjustment(JAN_1_2017), 1);
  });

  // Tier-A: Vincenty and rhumb-line results against the classic Ordnance Survey reference points.
  it('vincentyFormulae', (t: TestContext) => {
    t.plan(3);
    const pointA = new GeoLocation('A', 50.06632222222222, -5.71475, 'Etc/GMT+12');
    const pointB = new GeoLocation('B', 58.64402222222222, -3.0700944444444445, 'Etc/GMT+12');

    closeTo(t, pointA.getGeodesicInitialBearing(pointB), 9.14186191, 1e-8);
    closeTo(t, pointA.getGeodesicFinalBearing(pointB), 11.29720127, 1e-8);
    closeTo(t, pointA.getGeodesicDistance(pointB), 969954.11445043, 1e-5);
  });

  it('geodesicDistanceForCoincidentPointsIsZero', (t: TestContext) => {
    t.plan(1);
    const point = new GeoLocation('Lakewood, NJ', 40.0828, -74.2094, NY);
    closeTo(t, point.getGeodesicDistance(point), 0.0, 0);
  });

  it('rhumbLine', (t: TestContext) => {
    t.plan(2);
    const pointA = new GeoLocation('A', 50.06638888888889, -5.714722222222222, 'Etc/GMT+12');
    const pointB = new GeoLocation('B', 58.64388888888889, -3.07, 'Etc/GMT+12');

    closeTo(t, pointA.getRhumbLineBearing(pointB), 10.14069288, 1e-8);
    closeTo(t, pointA.getRhumbLineDistance(pointB), 969995.8368008, 1e-5);
  });

  it('equals', (t: TestContext) => {
    t.plan(2);
    const a = new GeoLocation('Lakewood, NJ', 40.0828, -74.2094, 20, NY);
    const b = new GeoLocation('Lakewood, NJ', 40.0828, -74.2094, 20, NY);
    t.assert.ok(a.equals(b));

    const c = new GeoLocation('Lakewood, NJ', 41.0, -74.2094, 20, NY);
    t.assert.ok(!a.equals(c));
  });

  // Java compares coordinates with Double.compare(), so 0.0 and -0.0 differ.
  it('equalsDistinguishesNegativeZero', (t: TestContext) => {
    t.plan(1);
    t.assert.ok(!new GeoLocation('a', 0, 0, 'UTC').equals(new GeoLocation('a', 0, -0, 'UTC')));
  });

  it('cloneProducesIndependentCopy', (t: TestContext) => {
    t.plan(4);
    const geoLocation = new GeoLocation('Lakewood, NJ', 40.0828, -74.2094, 20, NY);
    const copy = geoLocation.clone();

    t.assert.notStrictEqual(geoLocation, copy);
    t.assert.ok(geoLocation.equals(copy));

    copy.setLatitude(10);
    closeTo(t, geoLocation.getLatitude(), 40.0828, 0);
    closeTo(t, copy.getLatitude(), 10.0, 0);
  });

  it('toXmlIsUnsupported', (t: TestContext) => {
    t.plan(1);
    const geoLocation = new GeoLocation('Lakewood, NJ', 40.0828, -74.2094, 20, NY);
    t.assert.throws(() => geoLocation.toXML(), UnsupportedError);
  });

  // KosherZmanim-specific: the expected string is KosherJava's output. Java starts with a newline, prints doubles
  // with a trailing ".0", and prints the zone's generic English name.
  it('toStringMatchesJava', (t: TestContext) => {
    t.plan(1);
    const geoLocation = new GeoLocation('Lakewood', 40, -74.5, 0, NY);
    t.assert.strictEqual(geoLocation.toString(), '\nLocation Name:\t\t\tLakewood\nLatitude:\t\t\t40.0\u00B0'
        + '\nLongitude:\t\t\t-74.5\u00B0\nElevation:\t\t\t0.0 Meters\nHorizon Elevation At Sunrise:\t0.0 Meters'
        + '\nHorizon Elevation At Sunset:\t0.0 Meters\nTimezone ID:\t\t\tAmerica/New_York'
        + '\nTimezone Display Name:\t\tEastern Time');
  });

  // KosherZmanim-specific: Java's ZoneId.of() throws on an unknown ID, so an invalid zone never reaches GeoLocation.
  it('rejectsUnknownZoneId', (t: TestContext) => {
    t.plan(3);
    t.assert.throws(() => new GeoLocation('Lakewood', 40, -74.5, 'America/New_Yrok'), IllegalArgumentException);
    const geoLocation = new GeoLocation('Lakewood', 40, -74.5, NY);
    t.assert.throws(() => geoLocation.setZoneId('Not/AZone'), IllegalArgumentException);
    t.assert.strictEqual(geoLocation.getZoneId(), NY);
  });

  // Java's equals() requires getClass() to match, so a subclass instance never equals a GeoLocation.
  it('equalsRejectsSubclass', (t: TestContext) => {
    t.plan(2);
    class SubGeoLocation extends GeoLocation {}
    const a = new GeoLocation('Lakewood, NJ', 40.0828, -74.2094, 20, NY);
    const b = new SubGeoLocation('Lakewood, NJ', 40.0828, -74.2094, 20, NY);
    t.assert.ok(!a.equals(b));
    t.assert.ok(!b.equals(a));
  });
});
