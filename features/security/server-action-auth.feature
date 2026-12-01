Feature: Plaid server actions require a logged-in user
  # Security control for PenTest finding F5: every exported Plaid server action
  # must verify the logged-in user before doing any work (including the
  # sandbox-only shortcut, which must also be gated to sandbox mode).

  @security @audience:guest @usecase:plaid-actions-require-auth @category:permission @quality:security @severity:high
  Scenario: Every exported Plaid server action checks the logged-in user
    Given the Plaid server actions module
    When I inspect every exported action
    Then each one verifies the logged-in user
