import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(js.configs.recommended, ...tseslint.configs.recommended, {
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['next*', 'react*'],
            message:
              '@sitelog/firebase-adapter must stay framework-free: no Next.js or React imports.',
          },
        ],
      },
    ],
  },
});
