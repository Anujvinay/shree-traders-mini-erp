export default {
  displayName: 'server-unit',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/server/tests/**/*.test.js'],
  transform: {},
  collectCoverageFrom: ['<rootDir>/server/dist/domain.js'],
  coverageDirectory: '<rootDir>/coverage/backend',
  coverageReporters: ['text', 'lcov', 'json-summary'],
};
