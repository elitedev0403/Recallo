import { defineConfig } from 'vitest/config'

// A fixed zone away from UTC, so local-date mistakes fail on every machine.
process.env.TZ = 'Asia/Seoul'

export default defineConfig({
  test: { include: ['src/**/*.test.ts'] }
})
