# Securing the Database Layer

*Week 6 Security Research Report — AI Development Residency*
*Focus layer: the Database Layer (Data Source Layer, Database Server tier)*
*Written in plain English, grounded in OWASP and in the ADHD Budgeting App's own
penetration test.*

---

## Introduction

Every app is really just a careful way of moving data in and out of one place:
the database. The database layer is where an application's information actually
lives — the user accounts, the bank balances, the bills, the secret tokens. If
an attacker reaches any other part of an app, they can cause trouble; if they
reach the database, they can read, change, or steal **everything at once**. That
is why security people call the database the "crown jewels."

This report looks at that layer for a real app: an ADHD-native budgeting app that
connects to people's banks through Plaid and stores their financial data in a
Supabase (PostgreSQL) database. Because this app holds money data for many
different people in one shared database, the database layer is both its most
valuable asset and its biggest risk. This report explains what the layer does,
the ways it can be attacked, why it is genuinely hard to protect, and the OWASP
secure-coding principles that keep it safe — using the app's own pentest findings
as concrete examples.

---

## The Layer: What Happens Here

**From a software standpoint,** the database layer is the part of the system that
*stores data and answers questions about it*. In a classic three-tier design, the
client (browser) talks to the server (application code), and the server talks to
the database. The database runs a **Database Management System (DBMS)** — in this
app, PostgreSQL, hosted by Supabase. The DBMS does four core jobs, often called
CRUD: **C**reate, **R**ead, **U**pdate, and **D**elete rows of data. The
application sends it instructions written in **SQL** (Structured Query Language),
and the database returns results or makes the requested changes.

Crucially, the database does not just hold data — it also enforces *rules* about
that data: which columns are required, which values are allowed, which user may
see which rows, and who is permitted to connect at all. In Supabase, these rules
include **Row Level Security (RLS)** policies (which limit each query to the
logged-in person's own rows) and **role grants** (which decide whether the
anonymous public, a logged-in user, or only trusted server code may touch a
table).

**From a network standpoint,** the database usually lives on its own machine (the
"database server") that the application server talks to over a network
connection. In a managed platform like Supabase, that connection happens over the
internet and should always be encrypted with **TLS** (the same lock-icon
technology that protects websites). The database server should **not** be openly
reachable by the whole internet; only the application and trusted services should
be able to connect, and only with valid credentials. So the database layer spans
two concerns at once: the *software* rules inside the DBMS, and the *network* path
and permissions that control who can reach it.

---

## Vulnerabilities

The database layer can be attacked from several directions. Here are the main
families, how an attacker gets in, and what goes wrong.

### 1. Injection (SQL Injection and NoSQL Injection)
SQL injection is the classic database attack. It happens when an app builds a
database command by gluing user input directly into a SQL string. An attacker
types database syntax into an ordinary field — for example `' OR '1'='1` into a
search box — and the database treats it as a *command* instead of *data*.

- **How they get in:** any input that reaches a query without being separated
  from the command — search fields, filters, login forms, URL parameters.
- **Consequences:** reading every row in a table (including other people's data),
  bypassing a login, changing or deleting records, or in the worst case running
  commands on the database server itself. A single injection flaw can expose the
  entire database.

### 2. Broken Access Control (the biggest risk for a shared database)
When many users share one database — a "multi-tenant" app like this budgeting app
— the single most important rule is that **User A can never see User B's rows**.
Access-control bugs break that rule.

- **Insecure Direct Object Reference (IDOR):** the app identifies a record by an
  ID (like a bill's UUID). If the app does not check ownership, an attacker simply
  changes the ID in a request to read or edit someone else's record.
- **Missing or weak Row Level Security:** if RLS is off, or a policy is written
  loosely, a logged-in attacker can query rows that are not theirs.
- **Over-broad grants:** if a table is granted to the wrong database role (for
  example, exposing a secret-bearing table to the public "anonymous" role), the
  data is reachable by people who should never see it.
- **Consequences:** one user reading or changing another user's financial data —
  a total failure of confidentiality and a privacy/legal disaster for an app that
  holds bank information.

### 3. Exposure of Secrets and Sensitive Data at Rest
Databases often store secrets: password hashes, API keys, and — in this app — the
**Plaid access token**, a long-lived key that keeps reading a person's bank data.

- **How they get in:** if a secret is stored as plain text *and* the table is
  reachable by the browser role, any logged-in user (or any attacker who runs a
  script in the page via XSS) can read it. This app's pentest found exactly this:
  the `plaid_items` table holding the access token was granted to the browser
  role, so the secret was reachable client-side (**finding F1**).
- **Consequences:** a stolen access token means ongoing, silent access to a
  victim's bank data, even after the original bug is fixed.

### 4. Weak Database Authentication and Authorization
The database itself is guarded by credentials and roles.

- **How they get in:** default or weak database passwords, credentials committed
  to source code, a powerful "service role" key leaking to the browser, or roles
  that grant far more than a feature needs.
- **Consequences:** an attacker who obtains a privileged key can bypass all the
  row-level rules and read or destroy everything.

### 5. Data Breach, Exfiltration, and Unsecured Backups
Even without injection, data can leak through other doors: an endpoint that
returns more columns than it should, logs that record sensitive values, or
**backups** that are stored unencrypted or left publicly accessible. Attackers
often target the easy copy — an old backup file — rather than the live database.

### 6. Network-Level Attacks on the Database Server
Finally, the database is also a networked machine.

- **Publicly exposed database:** if the DB accepts connections from the whole
  internet, attackers can brute-force credentials or exploit the DBMS directly.
- **Unencrypted transit:** without TLS, data traveling between the app and the
  database can be read or tampered with (a man-in-the-middle attack).
- **Denial of Service:** flooding the database with expensive queries can take
  the whole app down (an availability failure).

---

## Challenges of Securing This Layer

If the fixes are known, why is the database layer still so hard to fully protect?
Several reasons make it a genuine challenge for architects and developers.

- **It is the highest-value target, so the smallest gap is catastrophic.** Most
  layers fail "locally" — a broken button, one bad page. A database gap tends to
  expose *everyone's* data at once. The blast radius is the whole app.
- **"Correct" access control is subtle and easy to get wrong quietly.** Row Level
  Security is powerful, but a policy that is missing a `WITH CHECK` clause, or
  applies to reads but not writes, *looks* fine and passes everyday testing — it
  only fails when a real attacker probes it. Insecure code often runs perfectly
  for normal users.
- **Managed platforms hide some controls but not the important ones.** Supabase
  handles the operating system, patching, and network edge — which is a real
  benefit — but the app team still fully owns RLS policies, role grants, and what
  gets stored. It is easy to assume "the platform handles security" and leave the
  most important rules unwritten.
- **Secrets have to live somewhere.** The app genuinely needs the Plaid token to
  call the bank, so it cannot simply delete it. Keeping a required secret usable
  by the server while unreachable by the browser is a design problem, not a
  one-line fix (this is exactly what finding F1 required).
- **Defense in depth is non-negotiable but easy to shortcut.** The safe design
  validates input in the app *and* enforces constraints in the database *and*
  relies on RLS as a backstop. Under deadline pressure, teams implement one layer
  and assume it is enough.
- **Security can fight performance and convenience.** Encryption, strict
  validation, and least-privilege roles add friction. The tempting shortcut —
  a broad "service" key used everywhere, or turning off a constraint to make a
  feature work — is the exact move that opens the hole.
- **Schemas drift over time.** Every new migration can silently re-open a table to
  the wrong role or add a column with no protection. Without an automated check,
  yesterday's secure database slowly becomes insecure.

---

## How to Fix the Vulnerabilities (OWASP Secure-Coding Principles)

Protecting the database layer is a set of well-understood habits. Each maps to an
OWASP Cheat Sheet, and each is illustrated by how this app was hardened.

**1. Separate commands from data — always parameterize queries.**
Never build a SQL string by concatenating user input. Use parameterized queries
(also called prepared statements), where the database is told the command shape
first and the user's values are passed separately, so input can never become a
command. In this app, all database access goes through the Supabase client, which
parameterizes automatically.
*OWASP: SQL Injection Prevention, Query Parameterization, Injection Prevention.*

**2. Enforce least privilege and ownership at the database — deny by default.**
Assume every request is hostile until proven otherwise. Turn on Row Level Security
for every table, write policies that limit each row to its owner
(`auth.uid() = user_id`) for both reads **and** writes, and grant each table only
to the narrowest role that needs it. This app enables RLS on all tables and checks
ownership in server code as a second lock (defense in depth), which closes IDOR
and multi-tenant leaks.
*OWASP: Access Control, Authorization, Insecure Direct Object Reference
Prevention, Multi-Tenant Security, Database Security.*

**3. Keep secrets server-only and encrypt sensitive data at rest.**
Secrets that unlock money or identity must never be reachable by the browser.
Read and write them only with trusted server credentials (a service role), revoke
the browser role's access to secret-bearing tables, and encrypt sensitive values
at rest. This app's finding F1 was fixed exactly this way: `plaid_items` is now
accessed only through a server-only admin client, and the browser role's access
to that table was revoked by migration.
*OWASP: Secrets Management, Cryptographic Storage, Key Management.*

**4. Strong database authentication, least-privilege keys, rotation.**
Use strong, unique database credentials; never commit them to source control
(keep them in environment variables); never expose a powerful service-role key to
the client; and have a plan to rotate keys. Keep the public "anonymous" role out
of any table it does not strictly need.
*OWASP: Secrets Management, Database Security.*

**5. Defense in depth — validate in the app *and* constrain in the database.**
Validate input in the application (reject bad types, out-of-range amounts, and
values outside an allow-list) and *also* add database constraints (CHECK
constraints, foreign keys, NOT NULL) so a bad value is rejected even if the app
check is bypassed. The app's finding F7 added server-side validation of bill
amounts and recurrence values on top of the existing checks.
*OWASP: Input Validation, Database Security.*

**6. Protect the network path and the backups.**
Never expose the database directly to the internet; require TLS for every
connection so data is encrypted in transit; restrict which hosts may connect;
and make sure backups are encrypted and access-controlled, because an unguarded
backup is a full copy of the crown jewels.
*OWASP: Transport Layer Security, Database Security, Secure Cloud Architecture.*

**7. Log, monitor, and test the controls so they cannot drift.**
Record security-relevant database events (without logging the secrets
themselves), watch for unusual access, and — most importantly — turn each control
into an automated test that runs in the CI/CD pipeline. This app added executable
`@security` tests (for example, proving the service-role key never appears in
client code) that **block the build** if a control regresses, so the database
cannot quietly become insecure over time.
*OWASP: Logging, Database Security, Authorization Regression Testing.*

---

## Conclusion

The database layer is where an application's value and its risk are concentrated.
The attacks against it — injection, broken access control, exposed secrets, weak
authentication, and network exposure — are well documented, and so are the
defenses: parameterized queries, least-privilege row-level access, server-only
secrets, encryption, defense in depth, a protected network path, and automated
tests that keep every control honest. The hard part is not knowing the fixes; it
is applying *all* of them consistently, because the database is the one place
where a single missed rule exposes everyone. The ADHD Budgeting App's pentest
showed this in miniature: its most serious finding (a bank token reachable by the
browser) lived at this layer, and fixing it meant tightening exactly the controls
OWASP recommends — then writing a test so it can never come back.

---

### Sources (OWASP Cheat Sheet Series)
SQL Injection Prevention · Query Parameterization · Injection Prevention · Access
Control · Authorization · Insecure Direct Object Reference Prevention · Multi-Tenant
Security · Database Security · Secrets Management · Cryptographic Storage · Key
Management · Input Validation · Transport Layer Security · Secure Cloud Architecture
· Logging · Authorization Regression Testing.
Reference: OWASP Cheat Sheet Series — https://cheatsheetseries.owasp.org/
