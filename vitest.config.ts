import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/calc.ts', 'src/format.ts', 'src/storage.ts', 'src/marketApi.ts', 'src/finance/**'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.test-utils.ts', 'src/finance/index.ts'],
      thresholds: {
        // Hesaplama çekirdeği: kabul ölçütü ≥ %95
        'src/finance/**': { lines: 95, statements: 95, functions: 95, branches: 90 },
      },
    },
  },
})
