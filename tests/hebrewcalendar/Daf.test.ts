// KosherZmanim-specific regressions for Daf (KosherJava has no DafTest).
import { describe, it, type TestContext } from 'node:test';

import { Daf } from '../../src/hebrewcalendar/Daf.ts';

describe('Test Daf', () => {
  // As in Java, the setters are instance methods that replace the list shared by every Daf.
  it('setMasechtaTransliteratedIsAnInstanceMethod', (t: TestContext) => {
    t.plan(2);
    const daf = new Daf(0, 2);
    const original = Array.from({ length: 40 }, (_, i) => new Daf(i, 2).getMasechtaTransliterated());
    try {
      daf.setMasechtaTransliterated(['Brachot', ...original.slice(1)]);
      t.assert.strictEqual(new Daf(0, 2).getMasechtaTransliterated(), 'Brachot');
    } finally {
      daf.setMasechtaTransliterated(original);
    }
    t.assert.strictEqual(daf.getMasechtaTransliterated(), 'Berachos');
  });

  it('setYerushalmiMasechtaTransliteratedIsAnInstanceMethod', (t: TestContext) => {
    t.plan(2);
    const daf = new Daf(0, 2);
    const original = [...Daf.getYerushalmiMasechtosTransliterated()];
    try {
      daf.setYerushalmiMasechtaTransliterated(['Brachot', ...original.slice(1)]);
      t.assert.strictEqual(new Daf(0, 2).getYerushalmiMasechtaTransliterated(), 'Brachot');
    } finally {
      daf.setYerushalmiMasechtaTransliterated(original);
    }
    t.assert.strictEqual(daf.getYerushalmiMasechtaTransliterated(), 'Berachos');
  });
});
