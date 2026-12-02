# BDD coverage index

Generated from the feature files by `bdd-index-generate.mjs` - do not edit by hand.

| Feature | Scenario | Domain | Audience | Use case | Category | Quality | Severity | Status |
|---|---|---|---|---|---|---|---|---|
| security/input-validation.feature | The bill validator enforces a recurrence allow-list and an amount cap | security | authenticated-user | bill-input-validation | boundary | security | medium | covered |
| security/plaid-secrets.feature | The plaid_items table is accessed only through the server-only admin client | security | authenticated-user | plaid-items-admin-only | permission | security | critical | covered |
| security/plaid-secrets.feature | The service-role key never appears in client-reachable code | security | authenticated-user | service-role-key-not-in-client | permission | security | critical | covered |
| security/response-headers.feature | The app configures the five core security headers | security | guest | security-headers-present | boundary | security | high | covered |
| security/server-action-auth.feature | Every exported Plaid server action checks the logged-in user | security | guest | plaid-actions-require-auth | permission | security | high | covered |
