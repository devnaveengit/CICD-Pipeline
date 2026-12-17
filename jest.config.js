const { jestConfig } = require("@salesforce/sfdx-lwc-jest/config");

module.exports = {
  ...jestConfig,
  modulePathIgnorePatterns: ["<rootDir>/.localdevserver"],
  // The default collectCoverageFrom uses absolute paths, which fail to match on
  // Windows (and paths with spaces), producing 0% coverage. Use relative globs.
  collectCoverageFrom: [
    "force-app/**/lwc/**/*.js",
    "!force-app/**/lwc/**/__tests__/**"
  ],
  // Fail the test run if line coverage is below 75%.
  coverageThreshold: {
    global: {
      lines: 75
    }
  }
};
