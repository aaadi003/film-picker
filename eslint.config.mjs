import ts from "typescript-eslint";

export default [
  { ignores: [".next/**", "node_modules/**"] },
  ...ts.configs.recommended,
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-empty-object-type": "off",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "no-debugger": "error",
      "no-duplicate-imports": "error",
      "no-unreachable": "error"
    },
  },
];
