module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '^@job-matcher/config$': '<rootDir>/../../packages/config/src/index.ts',
    '^@job-matcher/database$': '<rootDir>/../../packages/database/src/index.ts',
    '^@job-matcher/shared$': '<rootDir>/../../packages/shared/src/index.ts',
  },
};
