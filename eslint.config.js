const js = require('@eslint/js');
const globals = require('globals');
const react = require('eslint-plugin-react');
const prettier = require('eslint-config-prettier');

module.exports = [
  {
    ignores: ['**/node_modules/**', '**/dist/**', 'api/public/**', 'coverage/**', '**/coverage/**'],
  },
  js.configs.recommended,
  {
    files: ['eslint.config.js', 'api/**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node, ...globals.jest } },
  },
  {
    files: ['web/**/*.{js,jsx}'],
    plugins: { react },
    languageOptions: {
      sourceType: 'module',
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      'react/prop-types': 'off',
    },
  },
  prettier,
];
