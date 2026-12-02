// Step definitions for the @security scenarios.
//
// These run with the skill's dependency-free runner (bdd-run.mjs): this file
// DEFAULT-exports a function that receives the step registry, and each step
// matches on the scenario's step TEXT. The steps here are fast, infra-free
// static checks over the repo's own source — they prove the structural control
// (where secrets live, which client touches the table, which headers are set)
// without needing a live server or database.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { strict as assert } from "node:assert";

const SRC = "src";
const ADMIN_MODULE = join("src", "lib", "supabase", "admin.ts");
const SECRET_RE = /SUPABASE_SERVICE_ROLE_KEY|service_role/;

function walk(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry)) acc.push(p);
  }
  return acc;
}

export default function ({ Given, When, Then }) {
  // ---- F1: secrets stay server-only --------------------------------------
  Given(/^the application source files$/, (world) => {
    world.files = walk(SRC);
    assert.ok(world.files.length > 0, "no source files found under src/");
  });

  When(/^I scan every source file outside the server-only admin module$/, (world) => {
    world.offenders = world.files
      .filter((f) => f !== ADMIN_MODULE)
      .filter((f) => SECRET_RE.test(readFileSync(f, "utf8")));
  });

  Then(/^none of them reference the service-role key$/, (world) => {
    assert.deepEqual(
      world.offenders,
      [],
      `the service-role key must live only in ${ADMIN_MODULE}, but it is referenced in: ${world.offenders.join(", ")}`
    );
  });

  When(/^I find every file that queries the plaid_items table$/, (world) => {
    world.plaidFiles = world.files.filter((f) =>
      /\bplaid_items\b/.test(readFileSync(f, "utf8"))
    );
  });

  Then(/^each of those files uses the server-only admin client$/, (world) => {
    assert.ok(
      world.plaidFiles.length > 0,
      "expected at least one source file to reference the plaid_items table"
    );
    const offenders = world.plaidFiles.filter(
      (f) => !/createAdminClient/.test(readFileSync(f, "utf8"))
    );
    assert.deepEqual(
      offenders,
      [],
      `these files touch plaid_items without the server-only admin client: ${offenders.join(", ")}`
    );
  });

  // ---- F2: security headers ----------------------------------------------
  Given(/^the Next\.js configuration file$/, (world) => {
    world.nextConfig = readFileSync("next.config.ts", "utf8");
  });

  When(/^I read its response-header policy$/, (world) => {
    world.headerText = world.nextConfig;
  });

  Then(
    /^it sets Content-Security-Policy, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and Permissions-Policy$/,
    (world) => {
      const required = [
        "Content-Security-Policy",
        "X-Frame-Options",
        "X-Content-Type-Options",
        "Referrer-Policy",
        "Permissions-Policy",
      ];
      const missing = required.filter((h) => !world.headerText.includes(h));
      assert.deepEqual(missing, [], `next.config.ts is missing header(s): ${missing.join(", ")}`);
    }
  );

  // ---- F5: every Plaid server action requires a logged-in user --------------
  Given(/^the Plaid server actions module$/, (world) => {
    world.plaidActions = readFileSync(
      join("src", "app", "dashboard", "plaid-actions.ts"),
      "utf8"
    );
  });

  When(/^I inspect every exported action$/, (world) => {
    const text = world.plaidActions;
    const starts = [...text.matchAll(/export async function (\w+)\s*\(/g)]
      .map((m) => ({ name: m[1], i: m.index }))
      .sort((a, b) => a.i - b.i);
    world.actionBodies = starts.map((s, idx) => ({
      name: s.name,
      body: text.slice(s.i, idx + 1 < starts.length ? starts[idx + 1].i : text.length),
    }));
  });

  Then(/^each one verifies the logged-in user$/, (world) => {
    assert.ok(world.actionBodies.length > 0, "no exported Plaid server actions found");
    const offenders = world.actionBodies
      .filter((a) => !/getUser/.test(a.body))
      .map((a) => a.name);
    assert.deepEqual(
      offenders,
      [],
      `these exported Plaid actions do not check the logged-in user: ${offenders.join(", ")}`
    );
  });

  // ---- F7: bill input is validated on the server ----------------------------
  Given(/^the bill validation module$/, (world) => {
    world.billRules = readFileSync(join("src", "lib", "bill-validation.ts"), "utf8");
  });

  When(/^I inspect its rules$/, (world) => {
    // nothing to compute; the Then asserts over the module text
  });

  Then(/^it enforces an allowed-recurrence list and a maximum bill amount$/, (world) => {
    for (const token of [
      "ALLOWED_RECURRENCE",
      "MAX_BILL_AMOUNT",
      "isValidRecurrence",
      "isAmountWithinCap",
    ]) {
      assert.ok(world.billRules.includes(token), `bill-validation.ts is missing: ${token}`);
    }
  });
}
