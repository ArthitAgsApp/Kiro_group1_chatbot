// @ts-check
import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // Module boundary: service ห้าม import จาก app/
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/app/*", "../app/*", "../../app/*"],
              message: "Service/lib cannot import from app/ — use dependency injection or shared types instead.",
            },
          ],
        },
      ],
    },
  },
  {
    // Override for app/ — can import from anywhere
    files: ["src/app/**/*"],
    rules: {
      "no-restricted-imports": "off",
    },
  },
];

export default eslintConfig;
