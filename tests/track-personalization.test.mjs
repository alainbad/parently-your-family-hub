import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
class FixedDate extends Date {
  constructor(...args) {
    super(...(args.length ? args : [2026, 11, 30, 12]));
  }
}
function compile(path, dependencies = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    {
      exports,
      Date: FixedDate,
      require: (id) => {
        if (id in dependencies) return dependencies[id];
        if (id.startsWith("@/assets/")) return { default: "test-image.jpg" };
        return require(id);
      },
    },
  );
  return exports;
}
const stage = compile("../src/lib/baby-stage.ts");
const { ScreenHeader } = compile("../src/components/AppShell.tsx", {
  "./BottomNav": { BottomNav: () => null },
});
const state = { user: null, local: null, profiles: {} };
const queries = {
  queryOptions: (options) => options,
  useQuery: (options) => ({
    data: options.queryKey[0] === "profile" ? state.profiles[options.queryKey[1]] : [],
  }),
};
const profile = compile("../src/lib/profile.ts", {
  "@tanstack/react-query": queries,
  "@/integrations/supabase/client": { supabase: {} },
});
const noop = () => {};
const { Route } = compile("../src/routes/track.tsx", {
  "@tanstack/react-router": { createFileRoute: () => (route) => route, Link: "a" },
  "@tanstack/react-query": queries,
  // Render the real header; unrelated sections have their own data dependencies.
  "@/components/AppShell": { AppShell: ({ children }) => children[0], ScreenHeader },
  "@/components/AffiliateCard": { AffiliateSection: noop },
  "@/lib/affiliate-picks": { TRACK_PICKS: [] },
  "@/lib/auth": { useAuth: () => ({ user: state.user }) },
  "@/lib/profile": profile,
  "@/lib/baby-stage": { ...stage, useLocalStageAnswers: () => state.local },
  "@/lib/baby-logs": {
    todaysBabyLogsQuery: () => ({ queryKey: ["baby_logs"] }),
    useAddBabyLog: () => ({ isPending: false }),
  },
  "@/lib/errors": {},
  "@/lib/growth": {},
  "@/lib/quick-logs": {},
  "@/lib/reminders": {},
  "@/lib/vaccinations": {},
});
function render({ user = null, local = null, profiles = {} } = {}) {
  Object.assign(state, { user, local, profiles });
  return renderToStaticMarkup(React.createElement(Route.component));
}

test("Track renders a neutral header for guests and a loading/missing profile", () => {
  assert.match(render(), /Your family’s daily routines/);
  assert.match(render({ user: { id: "new-user" } }), /Your family’s daily routines/);
  assert.doesNotMatch(render(), /Baby Noor|4 months/);
});

test("Track renders the trimmed baby name and calendar age", () => {
  assert.match(
    render({
      user: { id: "a" },
      profiles: { a: { baby_name: "  Maya  ", stage: "baby", birth_date: "2026-09-30" } },
    }),
    /Maya · 3 months old/,
  );
});

test("Track renders pregnancy week and signed-out onboarding age", () => {
  assert.match(
    render({
      user: { id: "a" },
      profiles: { a: { baby_name: "Baby", stage: "pregnancy", due_date: "2027-05-19" } },
    }),
    /Baby · Week 20/,
  );
  assert.match(render({ local: { stage: "baby", birthDate: "2026-09-30" } }), /3 months old/);
});

test("switching users or signing out does not reuse the previous profile header", () => {
  const profiles = {
    a: { baby_name: "Maya", stage: "baby", birth_date: "2026-09-30" },
    b: { baby_name: "Leo", stage: "toddler", birth_date: "2024-12-30" },
  };
  assert.match(render({ user: { id: "a" }, profiles }), /Maya/);
  const switched = render({ user: { id: "b" }, profiles });
  assert.match(switched, /Leo · 2 years old/);
  assert.doesNotMatch(switched, /Maya/);
  assert.doesNotMatch(render({ profiles }), /Maya|Leo/);
});

test("invalid dates retain the name and HTML-like names are escaped", () => {
  const html = render({
    user: { id: "a" },
    profiles: { a: { baby_name: "<script>Test</script>", stage: "baby", birth_date: "invalid" } },
  });
  assert.match(html, /&lt;script&gt;Test&lt;\/script&gt;/);
  assert.doesNotMatch(html, /NaN|Born this week|<script>/);
});
