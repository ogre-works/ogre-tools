const path = require('path');
const glob = require('glob');
const { coverageConfig } = require('./coverage-config');

const getProjectColor = projectNumber => {
  const colors = [
    'red',
    'green',
    'yellow',
    'magenta',
    'cyan',
    'white',
    'redBright',
    'greenBright',
    'yellowBright',
    'blueBright',
    'magentaBright',
    'cyanBright',
    'whiteBright',
  ];

  return colors[projectNumber % colors.length];
};

const nonMultiProjectConfigs = [
  'coverageDirectory',
  'coverageProvider',
  'coverageReporters',
  'collectCoverage',
  'collectCoverageFrom',
  'coveragePathIgnorePatterns',
  'coverageThreshold',
];

const toJestMultiProjectConfig = (
  { packageJson, jestConfig, packagePath },
  projectNumber,
) => ({
  rootDir: packagePath,

  displayName: {
    name: packageJson.name,
    color: getProjectColor(projectNumber),
  },

  ...Object.fromEntries(
    Object.entries(jestConfig).filter(
      ([key]) => !nonMultiProjectConfigs.includes(key),
    ),
  ),
});

const getJestConfigsAndPackageJsons = rootDir => {
  const packageJsonPaths = glob
    .sync(`${rootDir}/packages/**/jest.config.js`, {
      ignore: './**/node_modules/**/*',
    })
    .map(filePath => path.dirname(filePath));

  return packageJsonPaths.map(packagePath => ({
    packagePath,
    packageJson: require(`${packagePath}/package.json`),
    jestConfig: require(`${packagePath}/jest.config.js`),
  }));
};

module.exports = rootDir => ({
  projects: getJestConfigsAndPackageJsons(rootDir).map(
    toJestMultiProjectConfig,
  ),

  watchPlugins: [
    'jest-watch-typeahead/filename',
    'jest-watch-typeahead/testname',
    'jest-watch-select-projects',
  ],

  ...coverageConfig,
});
