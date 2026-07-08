import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(js.configs.recommended, ...tseslint.configs.recommended, {
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['firebase*', 'next*', 'react*', '@firebase/*'],
            message: '@sitelog/core must stay pure: no Firebase or framework imports.',
          },
        ],
      },
    ],
  },
});
