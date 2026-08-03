// Ported from KosherJava util/AstronomicalCalculatorTest.java
// Adaptations for KosherZmanim: AstronomicalCalculator.getDefault() is unsupported and throws
// (use `new NOAACalculator()`, see CLAUDE.md); getApparentSolarRadius takes a Luxon DateTime; there is
// no hashCode(); the degree-based trig helpers are protected static (TS-only visibility), reached here
// through a typed cast since they exist on the class at runtime.
import { describe, it, type TestContext } from 'node:test';
import { DateTime } from 'luxon';

import { AstronomicalCalculator } from '../../src/util/AstronomicalCalculator.ts';
import { NOAACalculator } from '../../src/util/NOAACalculator.ts';
import { SunTimesCalculator } from '../../src/util/SunTimesCalculator.ts';
import { MeeusCalculator } from '../../src/util/MeeusCalculator.ts';
import { SPACalculator } from '../../src/util/SPACalculator.ts';
import { IllegalArgumentException, UnsupportedError } from '../../src/polyfills/errors.ts';
import { closeTo } from '../helpers.ts';

const Trig = AstronomicalCalculator as unknown as {
  sinDegrees(angle: number): number;
  cosDegrees(angle: number): number;
  tanDegrees(angle: number): number;
  asinDegrees(angle: number): number;
  acosDegrees(angle: number): number;
};

const localDate = (year: number, month: number, day: number): DateTime => DateTime.utc(year, month, day);

describe('Test AstronomicalCalculator', () => {
  it('getDefaultIsUnsupported', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => AstronomicalCalculator.getDefault(), UnsupportedError);
  });

  it('calculatorNames', (t: TestContext) => {
    t.plan(4);
    t.assert.strictEqual(new NOAACalculator().getCalculatorName(),
        'US National Oceanic and Atmospheric Administration Algorithm');
    t.assert.strictEqual(new SunTimesCalculator().getCalculatorName(), 'US Naval Almanac Algorithm');
    t.assert.strictEqual(new MeeusCalculator().getCalculatorName(), 'Jean Meeus Higher-Accuracy (VSOP87) Algorithm');
    t.assert.strictEqual(new SPACalculator().getCalculatorName(), 'NREL Solar Position Algorithm');
  });

  it('defaultConfiguration', (t: TestContext) => {
    t.plan(4);
    const calculator = new NOAACalculator();
    closeTo(t, calculator.getRefraction(), 34 / 60, 0);
    closeTo(t, calculator.getSolarRadius(), 16 / 60, 0);
    closeTo(t, calculator.getEarthRadius(), 6371.0088, 0);
    t.assert.ok(calculator.isUseApparentSolarRadius());
  });

  it('refractionAndEarthRadiusSetters', (t: TestContext) => {
    t.plan(2);
    const calculator = new NOAACalculator();
    calculator.setRefraction(0.5);
    calculator.setEarthRadius(6371.0);
    closeTo(t, calculator.getRefraction(), 0.5, 0);
    closeTo(t, calculator.getEarthRadius(), 6371.0, 0);
  });

  it('setSolarRadiusDisablesApparentRadius', (t: TestContext) => {
    t.plan(2);
    const calculator = new NOAACalculator();
    calculator.setSolarRadius(16 / 60);
    closeTo(t, calculator.getSolarRadius(), 16 / 60, 0);
    t.assert.ok(!calculator.isUseApparentSolarRadius());
  });

  it('setSolarRadiusRejectsNegative', (t: TestContext) => {
    t.plan(1);
    t.assert.throws(() => new NOAACalculator().setSolarRadius(-1), IllegalArgumentException);
  });

  it('apparentSolarRadius', (t: TestContext) => {
    t.plan(4);
    const calculator = new NOAACalculator();
    // null date falls back to the fixed 16' radius
    closeTo(t, calculator.getApparentSolarRadius(null as unknown as DateTime), 16 / 60, 0);
    // table is keyed by day-of-year against the (common-year) reference year 2050
    closeTo(t, calculator.getApparentSolarRadius(localDate(2050, 1, 1)), 0.27108024, 1e-8);
    // the perihelion (~Jan 3) is near the annual maximum, the aphelion (~Jul 5) near the minimum
    t.assert.ok(calculator.getApparentSolarRadius(localDate(2020, 1, 3))
        > calculator.getApparentSolarRadius(localDate(2020, 7, 5)));
    // Feb 29 resolves to Feb 28's value via withYear(2050)
    closeTo(t, calculator.getApparentSolarRadius(localDate(2020, 2, 29)),
        calculator.getApparentSolarRadius(localDate(2020, 2, 28)), 0);
  });

  it('equals', (t: TestContext) => {
    t.plan(3);
    const a = new NOAACalculator();
    const b = new NOAACalculator();
    t.assert.ok(a.equals(b));

    b.setRefraction(0.5);
    t.assert.ok(!a.equals(b));

    // different concrete classes with identical settings are not equal
    t.assert.ok(!new NOAACalculator().equals(new SunTimesCalculator()));
  });

  it('cloneProducesEqualIndependentCopy', (t: TestContext) => {
    t.plan(3);
    const original = new NOAACalculator();
    const clone = original.clone();
    t.assert.notStrictEqual(original, clone);
    t.assert.ok(original.equals(clone));

    clone.setRefraction(0.1);
    t.assert.ok(!original.equals(clone));
  });

  // Tier-A: the degree-based trig helpers must agree with Math.
  it('degreeTrigHelpersMatchMath', (t: TestContext) => {
    const angles = [0, 30, 45, 60, 90, 123.456, -17.5, 200];
    const ratios = [-1, -0.5, 0, 0.25, 0.5, 1];
    t.plan(angles.length * 3 + ratios.length * 2);
    for (const angle of angles) {
      closeTo(t, Trig.sinDegrees(angle), Math.sin((angle * Math.PI) / 180), 1e-12, `sin ${angle}`);
      closeTo(t, Trig.cosDegrees(angle), Math.cos((angle * Math.PI) / 180), 1e-12, `cos ${angle}`);
      closeTo(t, Trig.tanDegrees(angle), Math.tan((angle * Math.PI) / 180), 1e-9, `tan ${angle}`);
    }
    for (const ratio of ratios) {
      closeTo(t, Trig.asinDegrees(ratio), (Math.asin(ratio) * 180) / Math.PI, 1e-12, `asin ${ratio}`);
      closeTo(t, Trig.acosDegrees(ratio), (Math.acos(ratio) * 180) / Math.PI, 1e-12, `acos ${ratio}`);
    }
  });
});
