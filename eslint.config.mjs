import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "node_modules/**",
      "**/.netlify/**",
      ".netlify/**",
      "netlify/functions/.netlify/**",
      "netlify/.netlify/**",
      // HintWise light and dark mode switch: the platform files, byte for byte.
      "public/static/hw-theme.js",
      "public/static/hw-theme-init.js",
    ],
  },
  js.configs.recommended,
  {
    files: ["**/*.mjs"],
    languageOptions: {
      sourceType: "module",
      globals: {
        ...globals.node,
        Netlify: "readonly",
      },
    },
    rules: {
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["**/*.js"],
    languageOptions: {
      globals: {
        ...globals.browser,
        apiFetch: "readonly",
        checkAuth: "readonly",
        requireAuth: "readonly",
        showFlash: "readonly",
        escapeHtml: "readonly",
        MeetingForm: "readonly",
        bindDragSelect: "readonly",
        fmtDate: "readonly",
        applyTimezoneToSelect: "readonly",
        sanitizeNextPath: "readonly",
      },
    },
    rules: {
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "no-undef": "warn",
    },
  },
];
