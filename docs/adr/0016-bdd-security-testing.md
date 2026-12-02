# ADR-0016: Executable @security BDD scenarios wired into CI

## Date and status
December 1, 2026. Accepted. Source: Week 6 security skills (`owasp-secure-coding-bdd` + `bdd-comprehensive-testing`), building on PenTest findings F1 (ADR-0013), F2 (ADR-0014), and the CI gates in F3 (ADR-0015).

## Context
The Week 6 blueprint and the OWASP secure-coding skill require that each security control ship as an **executable `@security` BDD scenario** wired into CI — "a security control with no executable scenario is not done." The project had unit tests (vitest) and a browser smoke test (Playwright), but no Gherkin/BDD layer, so fixes shipped as code + prose, not as behavioral tests.

## Decision
Adopt the `bdd-comprehensive-testing` skill's **dependency-free runner** rather than the full Cucumber toolchain.

- **Parser only:** add `@cucumber/gherkin` + `@cucumber/messages` as **devDependencies** (the official parser the skill's gates use as their oracle). No runtime dependency; the production audit stays clean.
- **`features/` layout:** `.feature` files under `features/security/`, step definitions in `features/steps/*.mjs` (each default-exports step registrations), a generated datastore (`features/bdd-index.json` + human-readable `features/INDEX.md`), and an append-only `features/bdd-coverage-log/`.
- **First scenarios** (3) cover the controls shipped this week: F1 — the service-role key never appears in client-reachable code, and `plaid_items` is accessed only through the server-only admin client; F2 — `next.config.ts` configures the five security headers. They are fast, infra-free static checks over the repo's own source.
- **npm scripts:** `check:gherkin` (parse), `bdd:index` / `bdd:index:check` (datastore), `test:bdd` (execute).
- **CI:** the `security` job runs parse → datastore-sync → execute as **blocking** steps.

## Consequences
- Security controls now have **executable proof in CI**, not just prose. The suite is discriminating — planting a file that leaks the service-role key fails the build (verified); removing it returns to green.
- The framework scales: each future control adds its `@security` scenario and a coverage-log entry. The `.claude/settings.json` hooks remind us to do so on security-relevant edits.
- **Honest scope:** the gate currently runs the authored `@security` scenarios (parse + sync + execute). The skill's fuller `check-bdd-coverage` gate — which demands the complete use-case × audience matrix for the whole app — is **not** yet enabled; growing toward it is future work.
- The parser packages are dev-only; they do not ship to users and do not affect the production dependency audit.
