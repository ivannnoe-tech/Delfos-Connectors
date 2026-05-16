import { defineConfig } from 'vitest/config';

// Vitest config for the connectors safe skeleton. Coverage uses the v8
// provider; `coverage/` is git-ignored.
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.ts'],
      reportsDirectory: 'coverage',
      // Progressive coverage floor. Set below the current measured coverage
      // (statements ~97%, branches ~90%, functions 100%, lines ~97%) with
      // margin, guarding against regressions. Tighten in deliberate steps.
      thresholds: {
        statements: 92,
        branches: 82,
        functions: 95,
        lines: 92,
      },
    },
  },
});
