// Custom ESM hook for running the TypeScript test suite directly with Node's
// native test runner (`node --experimental-transform-types --test`).
//
// It does two things:
//
//   1. Resolves the codebase's extensionless (bundler-style) relative imports
//      (e.g. `../src/polyfills/Utils`) by appending `.ts`, which the native
//      ESM resolver requires. Node still does the actual type stripping and
//      execution; this hook only rewrites the specifier.
//
//   2. Provides virtual shim modules for the test-only `mocha` and `chai`
//      packages, which are not installed. `mocha`'s `describe`/`it` are backed
//      by `node:test`, and `chai`'s `assert` is backed by `node:assert`, so
//      the ported tests run unmodified with no extra dependencies.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Source for the virtual modules, keyed by the bare specifier they replace.
const SHIMS = {
  mocha: "export { describe, it, before, after, beforeEach, afterEach } from 'node:test';\n",
  chai: `
import assert from 'node:assert';

const chaiAssert = {
  strictEqual: (actual, expected, message) => assert.strictEqual(actual, expected, message),
  deepStrictEqual: (actual, expected, message) => assert.deepStrictEqual(actual, expected, message),
  throws: (fn, error, message) => assert.throws(fn, error, message),
  oneOf: (value, list, message) => {
    assert.ok(Array.isArray(list), message ?? 'expected the second argument to be an array');
    assert.ok(
      list.includes(value),
      message ?? \`expected \${JSON.stringify(value)} to be one of \${JSON.stringify(list)}\`,
    );
  },
};

export { chaiAssert as assert };
export default { assert: chaiAssert };
`,
};

const SHIM_SCHEME = 'shim:';

export async function resolve(specifier, context, nextResolve) {
  if (Object.hasOwn(SHIMS, specifier)) {
    return { url: `${SHIM_SCHEME}${specifier}`, shortCircuit: true };
  }

  const isRelative = specifier.startsWith('./') || specifier.startsWith('../');
  const hasExtension = /\.[cm]?[jt]sx?$/i.test(specifier);
  if (isRelative && !hasExtension && context.parentURL) {
    const candidate = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(fileURLToPath(candidate))) {
      return nextResolve(`${specifier}.ts`, context);
    }
  }

  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith(SHIM_SCHEME)) {
    const name = url.slice(SHIM_SCHEME.length);
    return { format: 'module', source: SHIMS[name], shortCircuit: true };
  }

  return nextLoad(url, context);
}
