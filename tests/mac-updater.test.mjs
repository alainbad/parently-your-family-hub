import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const updater = readFileSync(new URL("../scripts/update-on-mac.command", import.meta.url), "utf8");
const origin = "https://github.com/alainbad/parently-your-family-hub.git";

function fixture(t) {
  const root = mkdtempSync(join(process.cwd(), ".updater-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git");
  const writer = join(root, "writer");
  const checkout = join(root, "Mac checkout with spaces");
  const realGit = spawnSync("which", ["git"], { encoding: "utf8" }).stdout.trim();
  const bin = join(root, "bin");
  mkdirSync(bin);
  // Only redirect fetch transport; all safety checks use actual Git behavior.
  writeFileSync(
    join(bin, "git"),
    `#!/bin/bash\nif [ "$1" = "fetch" ]; then\n  exec "${realGit}" -c "url.${remote}.insteadOf=${origin}" "$@"\nfi\nexec "${realGit}" "$@"\n`,
    { mode: 0o755 },
  );
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    GIT_CONFIG_GLOBAL: join(root, "gitconfig"),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_ALLOW_PROTOCOL: "file",
    GIT_AUTHOR_NAME: "Updater Test",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Updater Test",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
  };
  const git = (cwd, ...args) => {
    const result = spawnSync("git", args, { cwd, env, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git(root, "init", "--bare", "--initial-branch=main", remote);
  git(root, "init", "--initial-branch=main", writer);
  mkdirSync(join(writer, "scripts"));
  writeFileSync(join(writer, "scripts/update-on-mac.command"), updater, { mode: 0o755 });
  writeFileSync(join(writer, "source.txt"), "initial\n");
  writeFileSync(join(writer, ".gitignore"), "*.local\n");
  git(writer, "add", ".");
  git(writer, "commit", "-m", "initial");
  git(writer, "push", remote, "main");
  git(root, "clone", remote, checkout);
  git(checkout, "remote", "set-url", "origin", origin);
  // Exercise real fetch/merge against a disposable file remote, never GitHub.
  const advance = (ignoredCollision = false) => {
    writeFileSync(join(writer, "source.txt"), "remote update\n");
    if (ignoredCollision) {
      writeFileSync(join(writer, "settings.local"), "remote settings\n");
      git(writer, "add", "--force", "settings.local");
    }
    git(writer, "commit", "-am", "remote update");
    git(writer, "push", remote, "main");
    return git(writer, "rev-parse", "HEAD");
  };
  const run = () =>
    spawnSync("bash", [join(checkout, "scripts/update-on-mac.command")], {
      cwd: root,
      env,
      encoding: "utf8",
    });
  return { git, checkout, advance, run };
}

test("updater fast-forwards a clean checkout and can be run again", (t) => {
  const f = fixture(t);
  const target = f.advance();
  const result = f.run();
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(f.git(f.checkout, "rev-parse", "HEAD"), target);
  assert.equal(f.run().status, 0);
});

for (const scenario of [
  "modified",
  "staged",
  "untracked",
  "hidden untracked",
  "ignored collision",
  "other branch",
  "detached",
  "ahead",
  "diverged",
  "wrong origin",
]) {
  test(`updater preserves work and refuses ${scenario}`, (t) => {
    const f = fixture(t);
    const file = join(f.checkout, "source.txt");
    if (["modified", "staged", "ahead", "diverged"].includes(scenario)) {
      writeFileSync(file, "local work\n");
      if (scenario !== "modified") f.git(f.checkout, "add", "source.txt");
      if (["ahead", "diverged"].includes(scenario)) f.git(f.checkout, "commit", "-m", "local work");
    }
    if (["untracked", "hidden untracked"].includes(scenario))
      writeFileSync(join(f.checkout, "notes.txt"), "unsaved work\n");
    if (scenario === "hidden untracked")
      f.git(f.checkout, "config", "status.showUntrackedFiles", "no");
    if (scenario === "ignored collision")
      writeFileSync(join(f.checkout, "settings.local"), "local settings\n");
    if (scenario === "other branch") f.git(f.checkout, "switch", "-c", "work");
    if (scenario === "detached") f.git(f.checkout, "checkout", "--detach");
    if (scenario === "wrong origin")
      f.git(f.checkout, "remote", "set-url", "origin", "https://example.invalid/other.git");
    if (scenario !== "ahead") f.advance(scenario === "ignored collision");
    const head = f.git(f.checkout, "rev-parse", "HEAD");
    const status = f.git(f.checkout, "status", "--porcelain");
    const content = readFileSync(file, "utf8");
    const result = f.run();
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /Stopped:/);
    assert.equal(f.git(f.checkout, "rev-parse", "HEAD"), head);
    assert.equal(f.git(f.checkout, "status", "--porcelain"), status);
    assert.equal(readFileSync(file, "utf8"), content);
    if (scenario === "ignored collision")
      assert.equal(readFileSync(join(f.checkout, "settings.local"), "utf8"), "local settings\n");
  });
}
