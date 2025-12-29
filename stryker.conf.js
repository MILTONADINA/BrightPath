/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
module.exports = {
  packageManager: 'npm',
  reporters: ['html', 'clear-text', 'progress', 'dashboard'],
  testRunner: 'vitest',
  coverageAnalysis: 'perTest',
  
  // Files to mutate
  mutate: [
    'src/lib/**/*.ts',
    'src/lib/**/*.tsx',
    'src/hooks/**/*.ts',
    'src/hooks/**/*.tsx',
    '!src/**/*.test.ts',
    '!src/**/*.test.tsx',
    '!src/**/*.spec.ts',
    '!src/**/*.spec.tsx',
    '!src/**/types.ts',
    '!src/integrations/supabase/types.ts',
  ],
  
  // Thresholds for mutation score
  thresholds: {
    high: 80,
    low: 60,
    break: 50,
  },
  
  // Timeout settings
  timeoutMS: 60000,
  timeoutFactor: 1.5,
  
  // Mutation types
  mutator: {
    plugins: [
      '@stryker-mutator/typescript-checker',
    ],
    excludedMutations: [
      'StringLiteral', // Skip string mutations (often breaks i18n)
      'ArrayDeclaration', // Skip array mutations
    ],
  },
  
  // Performance
  concurrency: 4,
  maxConcurrentTestRunners: 2,
  
  // Dashboard reporter (optional)
  dashboard: {
    project: 'github.com/yourusername/brightpath',
    version: 'main',
    module: 'brightpath',
  },
  
  // HTML reporter output
  htmlReporter: {
    fileName: 'reports/mutation/index.html',
  },
  
  // Incremental mode (faster after first run)
  incremental: true,
  incrementalFile: '.stryker-tmp/incremental.json',
};
