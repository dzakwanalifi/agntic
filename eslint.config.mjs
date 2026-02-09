import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "fix-routes.js",
    "inspect_mobilenet.js",
    "test-*.ts",
    "test-*.js",
    "test-pipeline.ts",
    "test-predict-image.js",
    "test-inference.js",
    "test-local-training.js",
    "test-grounding.ts",
    "test-sota-extraction.ts",
    "test-extract-to-folder.ts",
  ]),
]);

export default eslintConfig;
