// eslint-disable-next-line max-classes-per-file
import { describe, it, type TestContext } from 'node:test';
import { Settings } from 'luxon';

import { DoubleUtils, MathUtils, StringUtils, Utils, ZoneId, padZeros } from '../src/polyfills/Utils.ts';

describe('Test Utils', () => {
  it('Tests Utils.getAllMethodNames()', (t: TestContext) => {
    t.plan(2);

    class BaseClass {
      // A data property assigned in the constructor lives on the instance, not the prototype, but is also not a
      // method — it must never be returned.
      public baseDataProperty: number = 1;

      // eslint-disable-next-line @typescript-eslint/no-useless-constructor,@typescript-eslint/no-empty-function
      constructor() {
      }

      // An accessor's descriptor carries `get`/`set` rather than `value`, so it must be excluded (and must not be
      // invoked during reflection).
      // eslint-disable-next-line class-methods-use-this
      public get baseAccessor(): number {
        throw new Error('getAllMethodNames must not invoke accessors');
      }

      // eslint-disable-next-line class-methods-use-this
      private privateMethod() {
      }

      // eslint-disable-next-line class-methods-use-this
      protected protectedMethod() {
      }

      // eslint-disable-next-line class-methods-use-this
      public publicMethod() {
      }
    }

    class SubClass extends BaseClass {
      // eslint-disable-next-line @typescript-eslint/no-useless-constructor
      constructor() {
        super();
      }

      // eslint-disable-next-line class-methods-use-this
      public get subClassAccessor(): number {
        throw new Error('getAllMethodNames must not invoke accessors');
      }

      // eslint-disable-next-line class-methods-use-this
      private subClassPrivateMethod() {
      }

      // eslint-disable-next-line class-methods-use-this
      protected subClassProtectedMethod() {
      }

      // eslint-disable-next-line class-methods-use-this
      public subClassPublicMethod() {
      }
    }

    const expectedMethods: string[] = [
      'constructor',
      'privateMethod',
      'protectedMethod',
      'publicMethod',
      'subClassPrivateMethod',
      'subClassProtectedMethod',
      'subClassPublicMethod',
    ];
    t.assert.deepStrictEqual(Utils.getAllMethodNames(new SubClass()), expectedMethods);

    const expectedMethodsWithoutConstructor: string[] = [
      'privateMethod',
      'protectedMethod',
      'publicMethod',
      'subClassPrivateMethod',
      'subClassProtectedMethod',
      'subClassPublicMethod',
    ];
    t.assert.deepStrictEqual(Utils.getAllMethodNames(new SubClass(), true), expectedMethodsWithoutConstructor);
  });
});

// TODO: TimeZone.getDisplayName()
// TODO: Zman

describe('Test ZoneId', () => {
  it('ZoneId.getDisplayName() returns the generic English name', (t: TestContext) => {
    t.plan(4);
    // Java's ZoneId.getDisplayName(TextStyle.FULL, Locale.ENGLISH) gives the same names for these zones.
    t.assert.strictEqual(ZoneId.getDisplayName('America/New_York'), 'Eastern Time');
    t.assert.strictEqual(ZoneId.getDisplayName('America/Los_Angeles'), 'Pacific Time');
    t.assert.strictEqual(ZoneId.getDisplayName('Asia/Jerusalem'), 'Israel Time');
    t.assert.strictEqual(ZoneId.getDisplayName('Europe/Paris'), 'Central European Time');
  });

  it('ZoneId.getDisplayName() ignores Luxon\'s default locale', (t: TestContext) => {
    t.plan(1);
    const { defaultLocale } = Settings;
    Settings.defaultLocale = 'fr';
    try {
      t.assert.strictEqual(ZoneId.getDisplayName('America/New_York'), 'Eastern Time');
    } finally {
      Settings.defaultLocale = defaultLocale;
    }
  });

  // Documented in the README as a difference from Java ("Coordinated Universal Time" / "Greenwich Mean Time").
  it('ZoneId.getDisplayName() names UTC and GMT by their offset', (t: TestContext) => {
    t.plan(2);
    t.assert.strictEqual(ZoneId.getDisplayName('UTC'), 'GMT+00:00');
    t.assert.strictEqual(ZoneId.getDisplayName('GMT'), 'GMT+00:00');
  });

  it('ZoneId.getDisplayName() falls back to Luxon\'s name for a zone Intl does not know', (t: TestContext) => {
    t.plan(2);
    // A Luxon fixed-offset zone name, which Intl rejects.
    t.assert.strictEqual(ZoneId.getDisplayName('UTC+2'), 'UTC+2');
    t.assert.strictEqual(ZoneId.getDisplayName('Not/AZone'), 'Not/AZone');
  });
});

describe('Test MathUtils', () => {
  it('MathUtils.degreesToRadians()', (t: TestContext) => {
    t.plan(1);
    const result = MathUtils.degreesToRadians(90);
    t.assert.strictEqual(result, Math.PI / 2);
  });

  it('MathUtils.radiansToDegrees()', (t: TestContext) => {
    t.plan(1);
    const result = MathUtils.radiansToDegrees(Math.PI / 2);
    t.assert.strictEqual(result, 90);
  });
});

describe('Test StringUtils', () => {
  it('test StringUtils.compareTo()', (t: TestContext) => {
    t.plan(4);
    t.assert.strictEqual(StringUtils.compareTo('test3.ts', 'test3.ts'), 0);

    t.assert.strictEqual(StringUtils.compareTo('test1234', 'test1.ts'), 4);

    t.assert.strictEqual(StringUtils.compareTo('test1.ts', 'test1234'), -4);

    t.assert.strictEqual(StringUtils.compareTo('test12', 'test234'), -1);
  });
});

describe('Test DoubleUtils', () => {
  // Expected values are Java's Double.toString() output (JDK 21) for the same doubles.
  it('DoubleUtils.toString() matches Java\'s Double.toString()', (t: TestContext) => {
    const cases: [number, string][] = [
      [0, '0.0'],
      [-0, '-0.0'],
      [NaN, 'NaN'],
      [Infinity, 'Infinity'],
      [-Infinity, '-Infinity'],
      [10, '10.0'],
      [-5, '-5.0'],
      [40.0821, '40.0821'],
      [-74.2097, '-74.2097'],
      // Plain decimal notation runs from 10^-3 up to, but not including, 10^7.
      [0.001, '0.001'],
      [9.99e-4, '9.99E-4'],
      [0.0005, '5.0E-4'],
      [-0.0005, '-5.0E-4'],
      [1e-4, '1.0E-4'],
      [9999999, '9999999.0'],
      [1e7, '1.0E7'],
      [12345678, '1.2345678E7'],
      [1e21, '1.0E21'],
      [1e23, '1.0E23'],
      [0.1, '0.1'],
      [100.5, '100.5'],
      // One digit would be enough, but Java uses a second digit when that is closer to the exact value.
      [Number.MIN_VALUE, '4.9E-324'],
      [Number.MAX_VALUE, '1.7976931348623157E308'],
      [-1.5e-300, '-1.5E-300'],
    ];
    t.plan(cases.length);
    for (const [value, expected] of cases) {
      t.assert.strictEqual(DoubleUtils.toString(value), expected, `${value}`);
    }
  });
});

describe('Test `padZeros()`', () => {
  it('test padding `1.234` to 3 places', (t: TestContext) => {
    t.plan(1);
    t.assert.strictEqual(padZeros(1.234, 3), '001');
  });

  it('test padding `1234.56` to 3 places', (t: TestContext) => {
    t.plan(1);
    t.assert.strictEqual(padZeros(1234.56, 3), '1234');
  });
});
