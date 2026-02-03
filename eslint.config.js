const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
  js.configs.recommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser,
        ...globals.jest,
        process: "readonly",
        __dirname: "readonly",
        module: "readonly",
        require: "readonly"
      },
      ecmaVersion: 2022,
      sourceType: "commonjs"
    },
    rules: {
      "no-unused-vars": ["warn", { 
        "argsIgnorePattern": "^_",
        "varsIgnorePattern": "^_",
        "caughtErrors": "none"
      }],
      "no-undef": "error",
      "no-empty": ["error", { "allowEmptyCatch": true }],
      "no-useless-escape": "off"
    }
  }
];
