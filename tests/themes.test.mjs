import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const themes = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).bb.themes;
const builder = "scripts/build-themes.mjs";

test("both themes embed each font subset in manifest order", () => {
  const fonts = JSON.parse(readFileSync(join(root, "fonts/manifest.json"), "utf8"));
  for (const { css } of themes) {
    const bytes = readFileSync(join(root, css));
    assert.ok(bytes.length < 256 * 1024);
    const faces = [...bytes.toString().matchAll(/data:font\/woff2;base64,([^)]+)/g)];
    assert.equal(faces.length, fonts.length);
    faces.forEach(([, data], i) => {
      assert.deepEqual(Buffer.from(data, "base64"), readFileSync(join(root, "fonts", fonts[i].file)));
    });
  }
});
