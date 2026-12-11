import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  // .claude: أشجار عمل الوكلاء (git worktree) ونسخ المستودع داخلها، لا مصدر هذا المستودع: فحصها يكسر typescript-eslint (أكثر من جذر tsconfig).
  globalIgnores(['dist', 'dev-dist', '.claude']),
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat['recommended-latest']],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
  },
  {
    files: ['vite.config.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: globals.node,
    },
  },
  // عامل الخدمة الإضافيّ (0045، push-sw.js بـworkbox importScripts): نصّ كلاسيكيّ في سياق عامل الخدمة، لا وحدة Node.
  {
    files: ['public/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: globals.serviceworker,
    },
  },
  // وظائف الحافّة (0045، supabase/functions): Deno بواجهات الويب، وتُفحص أنواعها بـtsconfig.functions.json.
  {
    files: ['supabase/functions/**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.serviceworker, Deno: 'readonly' },
    },
  },
]);
