import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules/', 'dist/', 'coverage/', 'public/'] },
  ...tseslint.configs.strict,
  {
    files: ['src/engine/**/*.ts'],
    rules: {
      // The engine is pure: it may import only its own files and the position library.
      'no-restricted-imports': ['error', { patterns: [{ regex: '^(?!\\./|astronomy-engine$)', message: 'src/engine may import only its own files and astronomy-engine.' }] }],
    },
  },
);
