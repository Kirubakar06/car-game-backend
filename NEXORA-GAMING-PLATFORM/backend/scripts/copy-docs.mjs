import { cpSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const source = resolve("src/documentation");
const destination = resolve("dist/documentation");

if (!existsSync(source)) {
  throw new Error(`OpenAPI documentation source was not found: ${source}`);
}

mkdirSync(destination, { recursive: true });
cpSync(source, destination, { recursive: true });
