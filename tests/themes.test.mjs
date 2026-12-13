import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { beforeEach, describe } from "node:test";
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

describe("isolated theme builds", () => {
  let cwd;
  beforeEach((t) => {
    cwd = mkdtempSync(join(tmpdir(), "graphite-"));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    mkdirSync(join(cwd, "themes"));
    for (const path of ["src", "fonts", "scripts"]) {
      cpSync(join(root, path), join(cwd, path), { recursive: true });
    }
  });

  test("check reports all missing targets without writing them", () => {
    const run = spawnSync(process.execPath, [builder, "--check"], { cwd, encoding: "utf8" });
    assert.equal(run.status, 1);
    assert.equal(run.stderr, "stale: themes/graphite-mono.css\nstale: themes/graphite-mono-matrix.css\n");
    assert.equal(run.stdout, "");
    assert.deepEqual(readdirSync(join(cwd, "themes")), []);
  });

  test("generated file paths in the build log agree with the plugin manifest", () => {
    const run = spawnSync(process.execPath, [builder], { cwd, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const paths = run.stdout.trim().split("\n").map(line => line.split(" ")[1]);
    assert.deepEqual(paths, themes.map(({ css }) => css.slice(2)));
  });

  test("a leading import precedes both generated headers", () => {
    const first = '@import "test.css";\n';
    writeFileSync(join(cwd, "src/common.css"), first + "body {}\n");
    const run = spawnSync(process.execPath, [builder], { cwd, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    for (const { css } of themes) {
      const text = readFileSync(join(cwd, css), "utf8");
      assert.ok(text.startsWith(first + "/* Generated"));
      assert.equal(text.split(first).length, 2);
    }
  });
});

test("each public theme retains its own palette after the shared rules", () => {
  const common = readFileSync(join(root, "src/common.css"), "utf8").trimEnd();
  for (const [id, palette] of [["graphite-mono", "graphite"], ["matrix", "matrix"]]) {
    const { css } = themes.find(theme => theme.id === id);
    const colors = readFileSync(join(root, "src", "palette-" + palette + ".css"), "utf8").trimEnd();
    assert.ok(readFileSync(join(root, css), "utf8").endsWith(common + "\n\n" + colors + "\n"));
  }
});
