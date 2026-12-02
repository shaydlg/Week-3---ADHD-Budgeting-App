Feature: Bill input is hardened on the server
  # Security control for PenTest finding F7: bill input is validated server-side
  # with an allow-list for recurrence and a cap on the amount.

  @security @audience:authenticated-user @usecase:bill-input-validation @category:boundary @quality:security @severity:medium
  Scenario: The bill validator enforces a recurrence allow-list and an amount cap
    Given the bill validation module
    When I inspect its rules
    Then it enforces an allowed-recurrence list and a maximum bill amount
