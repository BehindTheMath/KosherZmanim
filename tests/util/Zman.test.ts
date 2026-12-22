// KosherZmanim-specific regressions for Zman (KosherJava has no ZmanTest).
// Expected orders and strings are KosherJava's output for the same inputs.
import { describe, it, type TestContext } from 'node:test';
import { DateTime, Duration } from 'luxon';

import { GeoLocation } from '../../src/util/GeoLocation.ts';
import { Zman } from '../../src/util/Zman.ts';

function zmanim(): Zman[] {
  return [
    new Zman(Duration.fromObject({ minutes: 1 }), 'd'),
    new Zman(DateTime.fromMillis(0, { zone: 'utc' }), 'e'),
    new Zman(DateTime.fromMillis(5, { zone: 'utc' }), 'f'),
  ];
}

function labels(list: Zman[]): string {
  return list.map(zman => zman.getLabel()).join('');
}

describe('Test Zman', () => {
  // A zman at the epoch is still a zman, not a missing one.
  it('compareDateOrderSortsEpochZman', (t: TestContext) => {
    t.plan(1);
    t.assert.strictEqual(labels(zmanim().sort(Zman.compareDateOrder)), 'efd');
  });

  it('compareDurationOrderSortsEpochZman', (t: TestContext) => {
    t.plan(1);
    t.assert.strictEqual(labels(zmanim().sort(Zman.compareDurationOrder)), 'def');
  });

  // Java's NAME_ORDER is nullsFirst on the label, so a missing label sorts before the empty string.
  it('compareNameOrderSortsMissingLabelFirst', (t: TestContext) => {
    t.plan(2);
    const unlabeled = new Zman(DateTime.fromMillis(0, { zone: 'utc' }), 'x');
    unlabeled.setLabel(undefined as unknown as string);
    const list = [new Zman(DateTime.fromMillis(0, { zone: 'utc' }), 'a'), new Zman(DateTime.fromMillis(0, { zone: 'utc' }), ''), unlabeled];
    t.assert.deepStrictEqual(list.sort(Zman.compareNameOrder).map(zman => zman.getLabel()), [undefined, '', 'a']);
    t.assert.strictEqual(Zman.compareNameOrder(unlabeled, unlabeled), 0);
  });

  // Java indents GeoLocation.toString(), which starts with a newline, under the "GeoLocation:" line.
  it('toStringNestsGeoLocation', (t: TestContext) => {
    t.plan(1);
    const zman = new Zman(DateTime.fromMillis(0, { zone: 'utc' }), 'x');
    zman.setGeoLocation(new GeoLocation('Lakewood', 40, -74.5, 0, 'America/New_York'));
    t.assert.ok(zman.toString().includes('\nGeoLocation:\t\n\tLocation Name:\t\t\tLakewood\n\tLatitude:\t\t\t40.0°'));
  });

  // Java's StringBuilder.append() prints a missing value as "null".
  it('toStringPrintsMissingValuesAsNull', (t: TestContext) => {
    t.plan(1);
    const zman = new Zman(Duration.fromObject({ minutes: 1 }), 'x');
    t.assert.strictEqual(zman.toString(),
        '\nLabel:\tx\nZman:\tnull\nGeoLocation:\tnull\nDuration:\tPT1M\nDescription:\tnull');
  });

  // Java's Instant.toString() prints UTC with a "Z" suffix, and leaves out the fraction when it is zero.
  it('toStringPrintsZmanLikeJavaInstant', (t: TestContext) => {
    t.plan(2);
    const zman = (millis: number): string => new Zman(DateTime.fromMillis(millis, { zone: 'America/New_York' }), 'x').toString();
    t.assert.ok(zman(1_766_000_000_000).includes('\nZman:\t2025-12-17T19:33:20Z\n'));
    t.assert.ok(zman(1_766_000_000_820).includes('\nZman:\t2025-12-17T19:33:20.820Z\n'));
  });

  // Java wraps DATE_ORDER and DURATION_ORDER in Comparator.nullsLast() and NAME_ORDER in Comparator.nullsFirst().
  it('comparatorsHandleNullZman', (t: TestContext) => {
    t.plan(4);
    const list = (): (Zman | null)[] => [null, ...zmanim(), null];
    const order = (sorted: (Zman | null)[]): string => sorted.map(zman => zman?.getLabel() ?? '-').join('');
    t.assert.strictEqual(order(list().sort(Zman.compareDateOrder)), 'efd--');
    t.assert.strictEqual(order(list().sort(Zman.compareDurationOrder)), 'def--');
    t.assert.strictEqual(order(list().sort(Zman.compareNameOrder)), '--def');
    t.assert.strictEqual(Zman.compareDateOrder(null, null), 0);
  });

  // Java's Duration.toString() normalizes into hours, minutes and seconds.
  it('toStringPrintsDurationLikeJava', (t: TestContext) => {
    t.plan(2);
    t.assert.ok(new Zman(Duration.fromMillis(3_720_000), 'x').toString().includes('\nDuration:\tPT1H2M\n'));
    t.assert.ok(new Zman(Duration.fromMillis(3_723_531), 'x').toString().includes('\nDuration:\tPT1H2M3.531S\n'));
  });
});
