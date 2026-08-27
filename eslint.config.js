import { configs, plugins } from 'eslint-config-airbnb-extended';
import globals from 'globals';

export default [
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'tests-work/**',
      'docs/**',
      '*.min.js',
      'eslint-calc.json',
    ],
  },

  // airbnb-extended does not self-register its plugins; the consumer must add them before the
  // config blocks that reference their rules.
  plugins.stylistic,
  plugins.importX,
  plugins.node,
  plugins.typescriptEslint,

  // airbnb base (JS) + TypeScript rule sets.
  ...configs.base.recommended,
  ...configs.base.typescript,

  // Project-wide overrides (ported from the former root `.eslintrc.js`).
  {
    files: ['**/*.ts', '**/*.cts', '**/*.mts'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    rules: {
      // Indent config previously on `@typescript-eslint/indent`; that rule was removed in
      // typescript-eslint v8, so it now lives on `@stylistic/indent` (same options).
      '@stylistic/indent': ['error', 2, {
        // Wrapped parameter lists are aligned to the first parameter (under the opening paren).
        FunctionDeclaration: {
          parameters: 'first',
        },
        FunctionExpression: {
          parameters: 'first',
        },
        SwitchCase: 1,
        // The codebase indents wrapped continuations by 4 spaces (2 levels): chained member expressions
        // (.filter/.map/.forEach) and wrapped call arguments both sit 4 spaces in from the statement.
        MemberExpression: 2,
        CallExpression: {
          arguments: 2,
        },
        // The branches of a wrapped ternary (? / :) are also offset by 4 spaces, which this rule cannot express
        // (its ternary handling is fixed at one level), so exclude ternary indentation from enforcement.
        ignoredNodes: ['ConditionalExpression'],
      }],
      // The codebase uses explicit `.ts` extensions on every relative import (Node's ESM resolver
      // requires them when the sources are run directly). airbnb's default forbids extensions, so
      // override to require them; bare package specifiers are left alone via `ignorePackages`.
      'import-x/extensions': ['error', 'ignorePackages', {
        js: 'always',
        mjs: 'always',
        ts: 'always',
        tsx: 'always',
      }],
      'import-x/prefer-default-export': 'off',
      '@stylistic/lines-between-class-members': ['error', 'always', {
        exceptAfterSingleLine: true,
      }],
      '@stylistic/max-len': ['warn', 140],
      'no-plusplus': 'off',
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'variable',
          format: [
            'camelCase',
            'PascalCase',
            'UPPER_CASE',
          ],
          filter: {
            regex: '^(?:Long|Double)_MIN_VALUE$',
            match: false,
          },
          leadingUnderscore: 'allow',
        },
      ],
      '@stylistic/arrow-parens': ['error', 'as-needed'],
      '@stylistic/object-curly-newline': ['error', {
        multiline: true,
        consistent: true,
      }],
      'prefer-destructuring': ['error', {
        AssignmentExpression: {
          array: false,
        },
      }],
      'no-else-return': ['error', {
        allowElseIf: true,
      }],
      'no-underscore-dangle': 'off',
      'operator-assignment': 'off',
      '@typescript-eslint/no-use-before-define': ['error', {
        functions: false,
      }],
      '@typescript-eslint/no-inferrable-types': 'warn',
      'class-methods-use-this': 'warn',
      'no-continue': 'warn',
      '@stylistic/function-paren-newline': ['error', 'consistent'],
      '@stylistic/function-call-argument-newline': ['off'],
      'prefer-exponentiation-operator': ['off'],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ForInStatement',
          message: 'for..in loops iterate over the entire prototype chain, which is virtually never what you want. Use Object.{keys,values,entries}, and iterate over the resulting array.',
        },
        {
          selector: 'LabeledStatement',
          message: 'Labels are a form of GOTO; using them makes code confusing and hard to maintain and understand.',
        },
        {
          selector: 'WithStatement',
          message: '`with` is disallowed in strict mode because it makes code impossible to predict and optimize.',
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'arguments',
          property: 'callee',
          message: 'arguments.callee is deprecated',
        },
        {
          object: 'global',
          property: 'isFinite',
          message: 'Please use Number.isFinite instead',
        },
        {
          object: 'self',
          property: 'isFinite',
          message: 'Please use Number.isFinite instead',
        },
        {
          object: 'window',
          property: 'isFinite',
          message: 'Please use Number.isFinite instead',
        },
        {
          object: 'global',
          property: 'isNaN',
          message: 'Please use Number.isNaN instead',
        },
        {
          object: 'self',
          property: 'isNaN',
          message: 'Please use Number.isNaN instead',
        },
        {
          object: 'window',
          property: 'isNaN',
          message: 'Please use Number.isNaN instead',
        },
        {
          property: '__defineGetter__',
          message: 'Please use Object.defineProperty instead.',
        },
        {
          property: '__defineSetter__',
          message: 'Please use Object.defineProperty instead.',
        },
      ],
      '@stylistic/no-mixed-operators': [
        'warn',
        {
          groups: [
            [
              '%',
              '**',
            ],
            [
              '%',
              '+',
            ],
            [
              '%',
              '-',
            ],
            [
              '%',
              '*',
            ],
            [
              '%',
              '/',
            ],
            [
              '/',
              '*',
            ],
            [
              '&',
              '|',
              '<<',
              '>>',
              '>>>',
            ],
            [
              '==',
              '!=',
              '===',
              '!==',
            ],
            [
              '&&',
              '||',
            ],
          ],
          allowSamePrecedence: true,
        },
      ],
      'no-param-reassign': [
        'warn',
        {
          props: true,
          ignorePropertyModificationsFor: [
            'acc',
            'accumulator',
            'e',
            'ctx',
            'context',
            'req',
            'request',
            'res',
            'response',
            '$scope',
            'staticContext',
          ],
        },
      ],
    },
  },

  // Test-file overrides (ported from the former `tests/.eslintrc.js`).
  {
    files: ['tests/**/*.ts'],
    rules: {
      /*
            'prefer-arrow-callback': 'off',
            'func-names': 'off',
            // Ported tests iterate over case tables with for...of, which is clear and idiomatic in test code.
            'no-restricted-syntax': 'off',
      */
    },
  },
];
