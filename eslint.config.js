import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["dist", "coverage", "playwright-report", "test-results"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
  },
  // App code outside the data layer may only use its public entry, so every save
  // goes through the data store. Tests may look inside the layer.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/data/**", "src/test/**", "**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [{ name: "dexie", message: "Use the data store from src/data instead." }],
          patterns: [
            {
              group: ["**/data/*", "!**/data/index", "!**/data/index.ts"],
              message: "Import from src/data (its index) only.",
            },
          ],
        },
      ],
    },
  },
  // Must stay last: turns off style rules that would conflict with Prettier.
  prettier,
]);
