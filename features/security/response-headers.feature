Feature: Security response headers are configured
  # Security control for PenTest finding F2 (see docs/adr/0014-security-response-headers.md).
  # Every page must carry the browser-side protection headers.

  @security @audience:guest @usecase:security-headers-present @category:boundary @quality:security @severity:high
  Scenario: The app configures the five core security headers
    Given the Next.js configuration file
    When I read its response-header policy
    Then it sets Content-Security-Policy, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and Permissions-Policy
