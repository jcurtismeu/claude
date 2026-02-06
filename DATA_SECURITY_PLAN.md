# Data Security Plan

> Status: **Draft — Planning Phase**
>
> This document captures foundational data security decisions for the project.
> It should be reviewed and updated as the architecture solidifies.

---

## 1. Data Classification

Before writing application code, all data the system handles must be classified:

| Classification | Description | Examples | Handling Requirements |
|---|---|---|---|
| **Public** | Non-sensitive, safe to expose | Marketing copy, public docs | No special controls |
| **Internal** | Not secret, not for public use | Internal IDs, feature flags | Access control, no public APIs |
| **Confidential** | PII, financial, health data | Email, name, payment info | Encryption at rest, audit logging, access control |
| **Restricted** | Cryptographic keys, auth secrets | API keys, signing keys, passwords | Secrets manager, rotation policy, no logging |

**Action items:**
- [ ] Define the data model and classify every field
- [ ] Document data flows showing where each classification level is stored and transmitted

---

## 2. Secrets Management

- Store secrets in environment variables or a dedicated secrets manager (e.g., HashiCorp Vault, AWS Secrets Manager, GCP Secret Manager).
- Never commit secrets to version control.
- Enforce with tooling:
  - `.gitignore` must exclude `.env`, `*.pem`, `*.key`, credential files.
  - Pre-commit hooks: integrate `gitleaks` or `detect-secrets` to block accidental commits.
- Define a rotation schedule for all long-lived secrets.

**Action items:**
- [ ] Set up `.gitignore` with security exclusions
- [ ] Choose and configure a secrets manager
- [ ] Add pre-commit secret scanning

---

## 3. Authentication & Authorization

- Use established protocols: **OAuth 2.0 / OpenID Connect** for user authentication.
- Do not implement custom authentication schemes.
- Plan access control model:
  - **RBAC** (Role-Based Access Control) for most use cases.
  - **ABAC** (Attribute-Based Access Control) if fine-grained policies are needed.
- Session management:
  - Define token type (JWT vs. opaque server-side sessions) and justify the choice.
  - Set appropriate token lifetimes and refresh policies.
  - Implement token revocation.

**Action items:**
- [ ] Choose authentication provider / library
- [ ] Design role and permission model
- [ ] Document session management strategy

---

## 4. Data at Rest

- Encrypt Confidential and Restricted data at rest.
  - Use database-level encryption (e.g., TDE) as a baseline.
  - Use field-level encryption for highly sensitive fields (e.g., SSNs, payment data).
- Hash passwords with **argon2id** or **bcrypt** — never store plaintext or reversible ciphers.
- Database access:
  - Least-privilege service accounts per application component.
  - No shared database credentials across services.
  - Network-level isolation (VPC, security groups).

**Action items:**
- [ ] Choose database and configure encryption at rest
- [ ] Select password hashing algorithm and parameters
- [ ] Define database access control policy

---

## 5. Data in Transit

- **TLS 1.2+** for all communication — external and internal.
- Configure HSTS headers with a long max-age from initial deployment.
- For service-to-service communication:
  - Use mutual TLS (mTLS) where feasible.
  - Alternatively, use signed tokens for internal API authentication.
- Disable insecure cipher suites and protocols.

**Action items:**
- [ ] Configure TLS for all endpoints
- [ ] Set up HSTS headers
- [ ] Plan internal service authentication

---

## 6. Input Validation & Output Encoding

- Validate all input at system boundaries:
  - Type checking, length limits, format validation, allowlists over denylists.
- Use **parameterized queries** exclusively — never concatenate user input into SQL or shell commands.
- Encode output contextually:
  - HTML encoding for web output.
  - URL encoding for URL parameters.
  - JS encoding for inline scripts (prefer avoiding inline scripts entirely via CSP).
- Set Content Security Policy (CSP) headers to mitigate XSS.

**Action items:**
- [ ] Choose input validation library / framework support
- [ ] Define CSP policy
- [ ] Add OWASP ZAP or similar DAST scanning to CI

---

## 7. Logging & Audit Trail

- Log security-relevant events:
  - Authentication success / failure
  - Authorization failures
  - Permission and role changes
  - Access to Confidential / Restricted data
  - Configuration changes
- **Never log**: passwords, tokens, API keys, raw PII, or request bodies containing sensitive data.
- Use structured logging (JSON) to support automated analysis and alerting.
- Define log retention period aligned with compliance requirements.

**Action items:**
- [ ] Choose logging framework and configure structured output
- [ ] Define security event catalog
- [ ] Set up log aggregation and alerting

---

## 8. Dependency Security

- Use a lockfile (`package-lock.json`, `poetry.lock`, `go.sum`, etc.) from the first commit.
- Enable automated dependency scanning:
  - GitHub Dependabot or Renovate for automated updates.
  - `npm audit` / `pip audit` / Snyk in CI pipeline.
- Pin major versions; review breaking changes before merging updates.
- Audit transitive dependencies for known vulnerabilities before adding new packages.

**Action items:**
- [ ] Enable Dependabot or equivalent
- [ ] Add dependency audit step to CI
- [ ] Establish policy for reviewing and merging dependency updates

---

## 9. Secure Development Lifecycle (SDLC)

- **Branch protection**: require pull request reviews before merging to main.
- **Static analysis**: add SAST scanning to CI (e.g., Semgrep, CodeQL, SonarQube).
- **Code review**: security-focused review checklist for PRs touching auth, data access, or input handling.
- **Testing**: include security-focused test cases (injection attempts, auth bypass, privilege escalation).
- **Incident response**: define a lightweight process for handling security incidents and vulnerability reports.

**Action items:**
- [ ] Configure branch protection rules
- [ ] Add SAST to CI pipeline
- [ ] Create security review checklist
- [ ] Draft incident response runbook

---

## 10. Regulatory & Compliance Considerations

Determine applicability early — these drive hard requirements:

| Regulation | Trigger | Key Requirements |
|---|---|---|
| **GDPR** | EU user data | Consent, right to deletion/portability, DPA, breach notification (72h) |
| **CCPA/CPRA** | California residents | Opt-out of sale, right to know/delete, privacy notice |
| **HIPAA** | Health data (US) | BAA, encryption, access controls, audit trails |
| **PCI-DSS** | Payment card data | Network segmentation, encryption, quarterly scans |
| **SOC 2** | Enterprise customers | Controls for security, availability, processing integrity |

**Action items:**
- [ ] Identify which regulations apply based on the data model and user base
- [ ] Engage legal/compliance review if Confidential or Restricted data is in scope
- [ ] Define data retention and deletion policies

---

## Next Steps

1. Finalize the data model and classify all fields.
2. Choose the tech stack and map these requirements to specific tools and libraries.
3. Set up the repository with security tooling (`.gitignore`, pre-commit hooks, CI scanning).
4. Review this document with the team and convert action items to tracked issues.
