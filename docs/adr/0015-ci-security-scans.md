# ADR-0015: Security scans in the CI pipeline

## Date and status
December 1, 2026. Accepted. Extends ADR-0005 (CI/CD) and ADR-0011 (testing and CI pipeline). Source: Week 6 penetration test, finding **F3** (`security/pentest-findings.md`).

## Context
The penetration test found that the CI pipeline ran lint, type-check, tests, and build, but had no security steps. Nothing stopped a known-vulnerable dependency or an accidentally committed secret from merging. The Week 6 security blueprint is explicit that a pipeline must **block**, not just warn: ignored warnings are how holes reach users.

## Decision
Add a dedicated `security` job to `.github/workflows/ci.yml` with the two scanners the blueprint names, both blocking:

- **Dependency vulnerability scan:** two steps. A **blocking** `npm audit --omit=dev --audit-level=high` fails the build on a high/critical advisory in code that **ships to users** (production dependencies are currently clean — 0 vulnerabilities). A second **non-blocking** `npm audit --audit-level=high` reports advisories in dev/test tooling (finding F4 — vitest/vite/esbuild, which do not ship: 4 critical, 1 high, 12 moderate, all dev-only) without failing the build. This blocks on real user risk without being held hostage by dev-tooling noise.
- **Secret scan:** `gitleaks/gitleaks-action@v2`, which scans the whole repo history for committed secrets (API keys, tokens) and fails the build if it finds one. It is free for public repositories, which this one is.

The job needs no repository secrets, so it runs from the first push (like the `quality` job). It checks out full git history (`fetch-depth: 0`) so the secret scan can inspect every commit.

## Consequences
- A pull request that introduces a high/critical dependency vulnerability, or that commits a secret, now turns the pipeline red and should not be merged.
- The existing `quality` job already covers the blueprint's "BDD test gate" (lint, type-check, unit tests, build); this job adds the "vulnerability scanner" and "secret scanner" boxes from the same diagram.
- If the repository is ever made private, `gitleaks-action@v2` would need a free `GITLEAKS_LICENSE` env var, or the scan should switch to the gitleaks binary/Docker image.
- Follow-up: when finding F4 is fixed, the dependency scan can be tightened to `--audit-level=moderate` if desired. Future security fixes (for example a check that `plaid_items` is never granted to `authenticated` again) can be added as BDD scenarios wired into this same job.
