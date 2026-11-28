import { copyFile } from "node:fs/promises";

await copyFile(
  new URL("../server/package.json", import.meta.url),
  new URL("../dist/server/package.json", import.meta.url)
);
