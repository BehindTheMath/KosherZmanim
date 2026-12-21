/* eslint-disable max-classes-per-file */
import { DateTime, Duration, Info } from 'luxon';

export abstract class Utils {
  /**
   * Narrows a reflected key to a method name of `T`. Inspects the descriptor rather than reading `owner[key]`, so
   * accessors are detected without invoking them (their descriptors carry `get`/`set` rather than a `value`).
   * TypeScript cannot prove a reflected string is `keyof T`, so this runtime-checked predicate is the single
   * (unavoidable) boundary where the key is admitted as a `MethodNames<T>`. `T` can't be inferred from the
   * arguments, so callers pass it explicitly.
   */
  private static isMethod<T extends object>(owner: object, key: string): key is MethodNames<T> {
    return typeof Object.getOwnPropertyDescriptor(owner, key)?.value === 'function';
  }

  /**
   * Walks the prototype chain (stopping before `Object.prototype`) and returns the function-valued keys — i.e. the
   * method names of `obj`. Non-method properties (data props and accessors) are excluded, matching
   * {@link MethodNames} statically.
   */
  static getAllMethodNames<T extends object>(obj: T, excludeContructors: boolean = false): MethodNames<T>[] {
    let _obj: object | null = obj;
    const methods: Set<MethodNames<T>> = new Set();

    // eslint-disable-next-line no-cond-assign
    while ((_obj = Reflect.getPrototypeOf(_obj)) && Reflect.getPrototypeOf(_obj)) {
      for (const key of Reflect.ownKeys(_obj)) {
        if (typeof key === 'symbol') continue;
        if (excludeContructors && key === 'constructor') continue;
        if (Utils.isMethod<T>(_obj, key)) methods.add(key);
      }
    }

    return Array.from(methods).sort();
  }

  /**
   * Java's {@code Object.clone()} equivalent: shallow-copies all own fields (including subclass state) while
   * preserving the runtime prototype, which the various {@code equals()} methods rely on.
   */
  static clonePreservingPrototype<T extends object>(source: T): T {
    return Object.assign(Object.create(Object.getPrototypeOf(source) as object), source) as T;
  }
}

/**
 * Stands in for <code>java.time.ZoneId</code>'s display name.
 */
export abstract class ZoneId {
  /**
   * Mirrors Java's <code>ZoneId.getDisplayName(TextStyle.FULL, Locale.ENGLISH)</code>: the generic English name of the
   * zone (for example "Eastern Time"), which, unlike {@link TimeZone.getDisplayName}, does not depend on the date, on
   * whether daylight saving time is in effect, or on the default locale. A zone that <code>Intl</code> does not
   * recognize, such as one of Luxon's fixed-offset names (<code>UTC+2</code>), falls back to Luxon's name for it.
   * @param {string} zoneId
   */
  static getDisplayName(zoneId: string): string {
    try {
      const part = new Intl.DateTimeFormat('en', { timeZone: zoneId, timeZoneName: 'longGeneric' })
          .formatToParts()
          .find(formatPart => formatPart.type === 'timeZoneName');
      if (part) return part.value;
    } catch {
      // Not an ID that Intl knows; fall through.
    }
    return Info.normalizeZone(zoneId).name;
  }
}

export abstract class TimeZone {
  /**
   * Returns a name in the specified style of this TimeZone suitable for presentation to the user in the default locale.
   * @param {string} timeZoneId
   * @param {DateTime} [date]
   * @param {boolean} [short]
   */
  static getDisplayName(timeZoneId: string, date: DateTime = DateTime.local(), short: boolean = false): string {
    return Info.normalizeZone(timeZoneId).offsetName(date.toMillis(), { format: short ? 'short' : 'long' });
  }
}

/**
 * java.util.Calendar — the day-of-week constants.
 */
export const Calendar = Object.freeze({
  SUNDAY: 1,
  MONDAY: 2,
  TUESDAY: 3,
  WEDNESDAY: 4,
  THURSDAY: 5,
  FRIDAY: 6,
  SATURDAY: 7,
});

/**
 * java.lang.Math
 */
export abstract class MathUtils {
  /**
   * java.lang.Math.toRadians
   * @param degrees
   */
  static degreesToRadians(degrees: number): number {
    return degrees * Math.PI / 180;
  }

  /**
   * java.lang.Math.toDegrees
   * @param radians
   */
  static radiansToDegrees(radians: number): number {
    return radians * 180 / Math.PI;
  }

  /**
   * java.lang.Math.copySign: the magnitude of the first argument with the sign of the second, which, unlike a comparison,
   * tells {@code -0.0} from {@code 0.0}.
   * @param magnitude the value providing the magnitude
   * @param sign the value providing the sign
   */
  static copySign(magnitude: number, sign: number): number {
    const negative: boolean = sign < 0 || Object.is(sign, -0);
    return negative ? -Math.abs(magnitude) : Math.abs(magnitude);
  }

  /**
   * java.lang.Math.fma: {@code a * b + c} computed exactly and rounded once to the nearest double (ties to even), as a
   * fused multiply-add does. JavaScript has no fused multiply-add, and {@code a * b + c} rounds twice, so a port of code that
   * relies on {@code Math.fma} would differ from it in the last bit.
   *
   * <p>The product and the sum are first split exactly into double-double pairs (Dekker's product, Knuth's two-sum). When
   * the two low parts add without error, the exact result is the sum of two doubles, which one addition rounds correctly.
   * In the rare case they don't, the result is computed exactly with {@code BigInt}.
   * @param a the first factor
   * @param b the second factor
   * @param c the addend
   */
  static fma(a: number, b: number, c: number): number {
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a === 0 || b === 0) {
      // Infinities and NaN propagate as with a plain multiply-add, and a zero factor makes the product exact.
      return a * b + c;
    }
    const product: number = a * b;
    if (c === 0 && product !== 0) {
      return product; // a single rounding, and the sign of a zero addend can't matter for a non-zero product
    }
    if (!Number.isFinite(product) || product === 0 || Math.abs(product) < MathUtils.FMA_MIN_EXACT
        || Math.abs(a) > MathUtils.FMA_MAX_SPLIT || Math.abs(b) > MathUtils.FMA_MAX_SPLIT) {
      return MathUtils.fmaExact(a, b, c); // outside the range where the exact split below is safe
    }
    const productError: number = MathUtils.twoProductError(a, b, product);
    const sum: number = product + c;
    const sumError: number = MathUtils.twoSumError(product, c, sum);
    const low: number = sumError + productError;
    if (MathUtils.twoSumError(sumError, productError, low) === 0) {
      return sum + low;
    }
    return MathUtils.fmaExact(a, b, c);
  }

  /** 2^27 + 1, Veltkamp's splitting constant for a 53-bit significand. */
  private static readonly SPLITTER: number = 134217729;

  /** Above this the Veltkamp split can overflow. */
  private static readonly FMA_MAX_SPLIT: number = 2 ** 996;

  /** Below this the low part of a product can be subnormal and lose bits. */
  private static readonly FMA_MIN_EXACT: number = 2 ** -969;

  /**
   * The exact rounding error of {@code a * b} (Dekker's product): {@code a * b = product + error} exactly.
   * @param a the first factor
   * @param b the second factor
   * @param product {@code a * b} as rounded
   */
  private static twoProductError(a: number, b: number, product: number): number {
    let t: number = MathUtils.SPLITTER * a;
    const aHigh: number = t - (t - a);
    const aLow: number = a - aHigh;
    t = MathUtils.SPLITTER * b;
    const bHigh: number = t - (t - b);
    const bLow: number = b - bHigh;
    return ((aHigh * bHigh - product) + aHigh * bLow + aLow * bHigh) + aLow * bLow;
  }

  /**
   * The exact rounding error of {@code x + y} (Knuth's two-sum): {@code x + y = sum + error} exactly.
   * @param x the first addend
   * @param y the second addend
   * @param sum {@code x + y} as rounded
   */
  private static twoSumError(x: number, y: number, sum: number): number {
    const yVirtual: number = sum - x;
    const xVirtual: number = sum - yVirtual;
    return (x - xVirtual) + (y - yVirtual);
  }

  /**
   * Splits a finite, non-zero double into an integer significand and a power-of-two exponent: {@code value = m * 2^e}.
   * @param value the double
   */
  /* eslint-disable no-bitwise -- BigInt bit manipulation of IEEE 754 doubles */
  private static decompose(value: number): [bigint, number] {
    const view = new DataView(new ArrayBuffer(8));
    view.setFloat64(0, value);
    const bits: bigint = view.getBigUint64(0);
    const negative: boolean = (bits >> 63n) === 1n;
    const biasedExponent: number = Number((bits >> 52n) & 0x7FFn);
    let significand: bigint = bits & 0xFFFFFFFFFFFFFn;
    let exponent: number;
    if (biasedExponent === 0) {
      exponent = -1074; // subnormal
    } else {
      significand |= 1n << 52n;
      exponent = biasedExponent - 1075;
    }
    return [negative ? -significand : significand, exponent];
  }

  /**
   * {@code a * b + c} computed exactly with {@code BigInt} and rounded once, to the nearest double with ties to even.
   * @param a the first factor
   * @param b the second factor
   * @param c the addend
   */
  private static fmaExact(a: number, b: number, c: number): number {
    const [aSignificand, aExponent] = MathUtils.decompose(a);
    const [bSignificand, bExponent] = MathUtils.decompose(b);
    let productSignificand: bigint = aSignificand * bSignificand;
    const productExponent: number = aExponent + bExponent;
    let cSignificand: bigint = 0n;
    let cExponent: number = productExponent;
    if (c !== 0) {
      [cSignificand, cExponent] = MathUtils.decompose(c);
    }
    // Bring both to the smaller exponent, so the sum is an exact integer times 2^exponent.
    const exponent: number = Math.min(productExponent, cExponent);
    productSignificand <<= BigInt(productExponent - exponent);
    cSignificand <<= BigInt(cExponent - exponent);
    const total: bigint = productSignificand + cSignificand;
    if (total === 0n) {
      return 0; // an exact cancellation is +0 when rounding to nearest
    }
    return MathUtils.roundToDouble(total, exponent);
  }

  /**
   * Rounds {@code significand * 2^exponent} to the nearest double, ties to even.
   * @param significand the exact integer significand
   * @param exponent the power of two
   */
  private static roundToDouble(significand: bigint, exponent: number): number {
    const negative: boolean = significand < 0n;
    let magnitude: bigint = negative ? -significand : significand;
    let shiftedExponent: number = exponent;
    const bitLength: number = magnitude.toString(2).length;
    // Keep 53 significant bits, or fewer where the result is subnormal (its last bit is worth 2^-1074).
    const drop: number = Math.max(bitLength - 53, -1074 - shiftedExponent);
    if (drop > 0) {
      const dropped: bigint = BigInt(drop);
      const remainder: bigint = magnitude & ((1n << dropped) - 1n);
      const half: bigint = 1n << (dropped - 1n);
      magnitude >>= dropped;
      if (remainder > half || (remainder === half && (magnitude & 1n) === 1n)) {
        magnitude += 1n;
      }
      shiftedExponent += drop;
    }
    // magnitude now has at most 54 bits (53, or 54 after rounding up to a power of two), so it converts exactly; the
    // power-of-two scaling is exact unless it overflows, which gives Infinity as Java would.
    let result: number = Number(magnitude);
    if (shiftedExponent > 0) {
      result *= 2 ** Math.min(shiftedExponent, 1023);
      if (shiftedExponent > 1023) result *= 2 ** (shiftedExponent - 1023);
    } else if (shiftedExponent < 0) {
      // Scale in two steps so an intermediate power of two never underflows.
      const firstStep: number = Math.max(shiftedExponent, -1022);
      result *= 2 ** firstStep;
      if (shiftedExponent < firstStep) result *= 2 ** (shiftedExponent - firstStep);
    }
    return negative ? -result : result;
  }
  /* eslint-enable no-bitwise */
}

/**
 * java.lang.String
 */
export abstract class StringUtils {
  /**
   * Compares two strings lexicographically.
   * The comparison is based on the Unicode value of each character in
   * the strings. The character sequence represented by this
   * {@code String} object is compared lexicographically to the
   * character sequence represented by the argument string. The result is
   * a negative integer if this {@code String} object
   * lexicographically precedes the argument string. The result is a
   * positive integer if this {@code String} object lexicographically
   * follows the argument string. The result is zero if the strings
   * are equal; {@code compareTo} returns {@code 0} exactly when
   * the {@link #equals(Object)} method would return {@code true}.
   * <p>
   * This is the definition of lexicographic ordering. If two strings are
   * different, then either they have different characters at some index
   * that is a valid index for both strings, or their lengths are different,
   * or both. If they have different characters at one or more index
   * positions, let <i>k</i> be the smallest such index; then the string
   * whose character at position <i>k</i> has the smaller value, as
   * determined by using the &lt; operator, lexicographically precedes the
   * other string. In this case, {@code compareTo} returns the
   * difference of the two character values at position {@code k} in
   * the two string -- that is, the value:
   * <blockquote><pre>
   * this.charAt(k)-anotherString.charAt(k)
   * </pre></blockquote>
   * If there is no index position at which they differ, then the shorter
   * string lexicographically precedes the longer string. In this case,
   * {@code compareTo} returns the difference of the lengths of the
   * strings -- that is, the value:
   * <blockquote><pre>
   * this.length()-anotherString.length()
   * </pre></blockquote>
   *
   * @param string1
   * @param   string2   the {@code String} to be compared.
   * @return  the value {@code 0} if the argument string is equal to
   *          this string; a value less than {@code 0} if this string
   *          is lexicographically less than the string argument; and a
   *          value greater than {@code 0} if this string is
   *          lexicographically greater than the string argument.
   */
  static compareTo(string1: string, string2: string): number {
    let k: number = 0;
    while (k < Math.min(string1.length, string2.length)) {
      if (string1.substr(k, 1) !== string2.substr(k, 1)) {
        return string1.charCodeAt(k) - string2.charCodeAt(k);
      }
      k++;
    }
    return string1.length - string2.length;
  }
}

export abstract class IntegerUtils {
  /**
   * Compares 2 numbers
   * @param x
   * @param y
   */
  static compare(x: number, y: number): 0 | -1 | 1 {
    if (x === y) return 0;
    return x > y ? 1 : -1;
  }
}

export abstract class DoubleUtils {
  /**
   * Formats a number the way Java's {@code Double.toString()} does (JDK 19 and later), so serialized metadata matches
   * KosherJava. A magnitude from 10<sup>-3</sup> up to but not including 10<sup>7</sup> is written as a plain decimal with
   * at least one digit after the point ({@code 10} becomes {@code "10.0"}, {@code 0.002} stays {@code "0.002"}); any other
   * is written in Java's scientific notation ({@code 1e7} becomes {@code "1.0E7"}, {@code 0.0005} becomes
   * {@code "5.0E-4"}). Zero keeps its sign ({@code "-0.0"}), and {@code NaN} and the infinities are written as Java
   * writes them.
   *
   * <p>The digits are the shortest that convert back to the same double, which is what both Java and
   * {@code Number.prototype.toExponential()} produce. The one difference is that when a single digit is enough, Java
   * still uses a second digit if that is closer to the exact value, so {@code Double.MIN_VALUE} is {@code "4.9E-324"},
   * not {@code "5.0E-324"}.
   *
   * @param value the number to format.
   * @return the number formatted to match Java's {@code Double.toString()}.
   */
  static toString(value: number): string {
    if (!Number.isFinite(value)) return `${value}`; // "NaN", "Infinity" and "-Infinity", as in Java
    if (value === 0) return Object.is(value, -0) ? '-0.0' : '0.0';

    const sign: string = value < 0 ? '-' : '';
    const magnitude: number = Math.abs(value);
    let [digits, exponent] = DoubleUtils.toDigits(magnitude.toExponential());
    if (digits.length === 1) {
      // Java picks the closest decimal of one or two digits. toExponential(1) is the closest of two digits; it is a
      // better choice only if its second digit is not 0 and it still converts back to the same double.
      const twoDigits: string = magnitude.toExponential(1);
      const [closer, closerExponent] = DoubleUtils.toDigits(twoDigits);
      if (closer[1] !== '0' && Number(twoDigits) === magnitude) {
        [digits, exponent] = [closer, closerExponent];
      }
    }

    if (magnitude >= 1e-3 && magnitude < 1e7) {
      if (exponent < 0) return `${sign}0.${'0'.repeat(-exponent - 1)}${digits}`;
      const integerPart: string = digits.slice(0, exponent + 1).padEnd(exponent + 1, '0');
      return `${sign}${integerPart}.${digits.slice(exponent + 1) || '0'}`;
    }
    return `${sign}${digits[0]}.${digits.slice(1) || '0'}E${exponent}`;
  }

  /**
   * Splits the output of {@code toExponential()} (e.g. {@code "1.25e-7"}) into its significant digits ({@code "125"}) and
   * its decimal exponent ({@code -7}).
   */
  private static toDigits(exponential: string): [string, number] {
    const [mantissa, exponent] = exponential.split('e');
    return [mantissa.replace('.', ''), Number(exponent)];
  }
}

export abstract class DurationUtils {
  /**
   * Compares 2 Durations
   * @param duration1
   * @param duration2
   */
  static compare(duration1: Duration, duration2: Duration): 0 | -1 | 1 {
    if (duration1.valueOf() === duration2.valueOf()) return 0;
    return duration1 > duration2 ? 1 : -1;
  }

  static multiply(duration: Duration, multiplier: number): Duration {
    return Duration.fromMillis(duration.toMillis() * multiplier);
  }

  static divide(duration: Duration, divisor: number): Duration {
    return Duration.fromMillis(duration.toMillis() / divisor);
  }

  /**
   * Java's {@code Duration.toString()}, e.g. "PT1H2M" or "PT50M23.259S". Luxon's own {@code toISO()} keeps whatever
   * units the {@code Duration} was built from, so a {@code Duration} made from milliseconds would print entirely in
   * seconds ("PT3720S"); normalizing into hours, minutes and seconds first gives Java's form. Luxon is
   * millisecond-precision, so the fractional seconds can be shorter than Java's nanoseconds.
   */
  static toString(duration: Duration): string {
    return duration.shiftTo('hours', 'minutes', 'seconds').toISO();
  }
}

export const Double_MIN_VALUE = NaN;

/**
 * @param {number} num
 * @param {number} places - The number of places to pad with zeros
 * @returns {string} - The formatted integer
 */
export function padZeros(num: number, places: number): string {
  const int = Math.trunc(num);
  if (int >= Math.pow(10, places)) return int.toString();
  return '0'.repeat(places).concat(int.toString()).slice(-places);
}

export type ValueOf<T> = T[keyof T];

/**
 * The names of the zero-or-more-argument methods of {@code T} (the function-valued property keys). Used to type
 * the reflection-driven serialization in {@link ZmanimFormatter.toJSON}.
 * Note that this only captures the statically-visible methods of the type parameter.
 * This is because {@link Utils.getAllMethodNames} reflects over the runtime instance's prototype chain, and the
 * reflected keys — plain strings TypeScript cannot prove are {@code keyof T} — are asserted to this type inside
 * {@code getAllMethodNames} rather than proven to be members of it.
 */
export type MethodNames<T> = {
  [K in keyof T]-?: T[K] extends (...args: any[]) => any ? K : never;
}[keyof T] & string;
