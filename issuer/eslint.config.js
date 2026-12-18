import { config } from "@theahaco/ts-config/eslint"
import { globalIgnores } from "eslint/config"
import globals from "globals"

/** @type {import("eslint").Linter.Config[]} */
export default [
	globalIgnores(["data"]),
	...config,
	{
		files: ["**/*.ts"],
		languageOptions: {
			ecmaVersion: 2022,
			globals: globals.node,
			parserOptions: { tsconfigRoot: import.meta.dirname },
		},
	},
]
