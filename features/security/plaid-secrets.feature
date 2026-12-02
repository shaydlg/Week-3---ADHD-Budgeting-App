Feature: The Plaid token and service-role secret stay server-only
  # Security control for PenTest finding F1 (see docs/adr/0013-server-only-plaid-secrets.md).
  # The secret Plaid access token and the Supabase service-role key must never be
  # reachable by the browser. These scenarios prove the structural control holds.

  @security @audience:authenticated-user @usecase:service-role-key-not-in-client @category:permission @quality:security @severity:critical
  Scenario: The service-role key never appears in client-reachable code
    Given the application source files
    When I scan every source file outside the server-only admin module
    Then none of them reference the service-role key

  @security @audience:authenticated-user @usecase:plaid-items-admin-only @category:permission @quality:security @severity:critical
  Scenario: The plaid_items table is accessed only through the server-only admin client
    Given the application source files
    When I find every file that queries the plaid_items table
    Then each of those files uses the server-only admin client
