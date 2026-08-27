import type { TestContext } from 'node:test';
import type { DateTime } from 'luxon';

/**
 * Convert a nanosecond-precision ISO instant (as produced by Java's {@code Instant}) to epoch milliseconds,
 * rounding the sub-millisecond part. KosherZmanim's Luxon times are millisecond-precision and built with
 * {@code Math.round(time * HOUR_MILLIS)}, so the faithful comparison is against the rounded expected value.
 */
export function isoToMillis(iso: string): number {
  const m = iso.match(/^(.*T\d{2}:\d{2}:\d{2})(?:\.(\d+))?Z$/);
  if (!m) throw new Error(`Unparseable ISO instant: ${iso}`);
  const base = Date.parse(`${m[1]}Z`);
  const frac = m[2] ? Number(`0.${m[2]}`) : 0;
  return base + Math.round(frac * 1000);
}

/**
 * Assert that a KosherZmanim time matches the given nanosecond-precision ISO instant. KosherZmanim times are
 * millisecond-precision and derived zmanim round at each intermediate step (sunrise + n × shaah zmanis),
 * whereas Java keeps full nanosecond precision until the end, so a ±1 ms tolerance is allowed. Counts as one
 * assertion toward {@code t.plan(...)}.
 */
export function assertInstant(t: TestContext, label: string, expectedIso: string, actual: DateTime | null): void {
  const expected = isoToMillis(expectedIso);
  const actualMs = actual == null ? null : actual.toMillis();
  t.assert.ok(
      actualMs !== null && Math.abs(actualMs - expected) <= 1,
      `${label}: expected ${expected} ms (±1), got ${actualMs}`,
  );
}

/**
 * JUnit-style `assertEquals(expected, actual, delta)`: asserts that two numbers are within `delta` of
 * each other. Counts as a single assertion toward the test's `t.plan(...)`.
 */
export function closeTo(t: TestContext, actual: number, expected: number, delta: number, message?: string): void {
  t.assert.ok(
      Math.abs(actual - expected) <= delta,
      message ?? `expected ${actual} to be within ${delta} of ${expected}`,
  );
}

/**
 * Return a shallow copy of `obj` with the given `props` removed. Used to drop non-deterministic metadata
 * fields (e.g. timezone name/offset) before a deep-equality assertion.
 */
export function omit(obj: Record<string, any>, props: string[]): object {
  const obj2: Record<string, any> = {};
  // eslint-disable-next-line no-return-assign
  Object.keys(obj).forEach(key => !props.includes(key) && (obj2[key] = obj[key]));
  return obj2;
}
