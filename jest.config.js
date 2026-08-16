module.exports = {
  testEnvironment: 'node',
  setupFiles: ['./tests/env.js'],
  testTimeout: 30000,
  testPathIgnorePatterns: ['/node_modules/', '/tests/setup.js', '/tests/env.js']
};
