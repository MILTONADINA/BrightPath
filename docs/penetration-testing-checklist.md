# Penetration Testing Checklist

**Target Application:** BrightPath School Management System  
**Testing Framework:** OWASP Testing Guide v4.2  
**Scheduled:** Q1 2025  
**Frequency:** Annually + after major releases

---

## Pre-Test Preparation

### Scope Definition
- [ ] Define in-scope URLs and endpoints
- [ ] Define out-of-scope assets (production database, third-party APIs)
- [ ] Obtain written authorization
- [ ] Set testing windows (off-peak hours recommended)
- [ ] Establish communication channels
- [ ] Define severity classification

### Test Environment
- [ ] Dedicated staging environment with production-like data (anonymized)
- [ ] Separate database instance
- [ ] Monitoring enabled for attack detection testing
- [ ] Backup created before testing
- [ ] Rollback plan documented

---

## Testing Methodology

### 1. Information Gathering

#### Passive Reconnaissance
- [ ] Review public documentation (README, API docs)
- [ ] Check robots.txt, sitemap.xml
- [ ] Search for leaked credentials (GitHub, Pastebin)
- [ ] Review security.txt
- [ ] Analyze client-side code for comments/secrets
- [ ] Check DNS records
- [ ] Review SSL/TLS certificate details

#### Active Reconnaissance
- [ ] Port scanning (Nmap)
- [ ] Service fingerprinting
- [ ] Technology stack identification (Wappalyzer)
- [ ] Directory/file enumeration (Gobuster, Dirb)
- [ ] Subdomain discovery

---

### 2. Authentication Testing

#### Login Mechanisms
- [ ] Test for username enumeration
- [ ] Brute force protection testing
- [ ] Password strength policy verification
- [ ] Test password reset mechanism
- [ ] Check for default credentials
- [ ] Session token analysis
- [ ] Cookie security flags (HttpOnly, Secure, SameSite)
- [ ] Multi-factor authentication bypass attempts

#### OAuth/SSO (if applicable)
- [ ] Authorization code flow security
- [ ] Redirect URI validation
- [ ] State parameter verification
- [ ] Token expiration testing

---

### 3. Authorization Testing

#### RBAC Validation
- [ ] Horizontal privilege escalation (access other users' data)
- [ ] Vertical privilege escalation (student → teacher → admin)
- [ ] Test teacher accessing student grades
- [ ] Test parent accessing other students' records
- [ ] Test organization isolation (tenant A → tenant B)
- [ ] API endpoint authorization checks
- [ ] GraphQL authorization per field

#### Row-Level Security
- [ ] Test RLS policy bypass attempts
- [ ] SQL injection to bypass RLS
- [ ] Test with multiple user roles
- [ ] Verify soft-deleted records not accessible

---

### 4. Input Validation Testing

#### SQL Injection
- [ ] Test all input fields (login, search, filters)
- [ ] Test GET/POST/PUT/DELETE parameters
- [ ] GraphQL injection attempts
- [ ] Blind SQL injection
- [ ] Time-based SQL injection
- [ ] Union-based SQL injection

#### Cross-Site Scripting (XSS)
- [ ] Reflected XSS in search/error messages
- [ ] Stored XSS in student names, comments, messages
- [ ] DOM-based XSS
- [ ] Test with various payloads (`<script>`, `onerror=`, etc.)
- [ ] CSP bypass attempts

#### Command Injection
- [ ] File upload command injection
- [ ] PDF generation command injection
- [ ] ImageMagick exploits (if used)

#### XML/JSON Injection
- [ ] JSON injection in API requests
- [ ] XML External Entity (XXE) attacks
- [ ] JSON Web Token (JWT) manipulation

---

### 5. Session Management

- [ ] Session fixation attacks
- [ ] Session timeout verification
- [ ] Concurrent session handling
- [ ] Session invalidation on logout
- [ ] Token entropy analysis
- [ ] Cross-Site Request Forgery (CSRF) testing

---

### 6. Business Logic Testing

#### Application-Specific Scenarios
- [ ] Fee manipulation (change invoice amounts)
- [ ] Grade tampering
- [ ] Attendance record falsification
- [ ] Enrollment date manipulation
- [ ] Payment bypass (mark as paid without payment)
- [ ] M-Pesa callback forgery
- [ ] SMS quota exhaustion
- [ ] Background job queue poisoning

#### Race Conditions
- [ ] Concurrent payment processing
- [ ] Double spending
- [ ] Concurrent enrollment
- [ ] Parallel grade submissions

---

### 7. File Upload Testing

- [ ] File type validation bypass
- [ ] Path traversal via filename
- [ ] Execute uploaded files
- [ ] PDF/Image malware embedding
- [ ] File size limit bypass
- [ ] ZIP bomb attacks

---

### 8. API Security Testing

#### REST API
- [ ] Mass assignment vulnerabilities
- [ ] Excessive data exposure
- [ ] Rate limiting bypass
- [ ] API versioning security
- [ ] HTTP method tampering

#### GraphQL API
- [ ] Introspection enabled in production?
- [ ] Query depth limiting
- [ ] Query complexity analysis
- [ ] Batch query attacks
- [ ] Field-level authorization

---

### 9. Infrastructure Testing

#### Server Configuration
- [ ] Default pages accessible?
- [ ] Directory listing enabled?
- [ ] HTTP security headers (CSP, HSTS, etc.)
- [ ] CORS misconfiguration
- [ ] Server information disclosure

#### SSL/TLS
- [ ] Weak cipher suites
- [ ] SSL/TLS version support (TLS 1.2+ only)
- [ ] Certificate validity
- [ ] HSTS enforcement

#### Database
- [ ] Direct database exposure
- [ ] Backup files accessible
- [ ] Connection string disclosure

---

### 10. Mobile App Testing (Future)

- [ ] Insecure data storage
- [ ] Certificate pinning bypass
- [ ] Decompilation and code review
- [ ] API communication interception

---

### 11. Third-Party Integrations

#### Payment Gateways
- [ ] M-Pesa webhook validation
- [ ] Payment callback forgery
- [ ] Amount manipulation
- [ ] Currency manipulation

#### SMS Provider
- [ ] SMS injection
- [ ] Quota exhaustion
- [ ] Rate limiting bypass

---

### 12. Compliance Testing

#### GDPR/Kenya DPA
- [ ] Data export functionality
- [ ] Right to erasure implementation
- [ ] Consent management bypass
- [ ] PII exposure in logs
- [ ] PII exposure in error messages

---

## Post-Test Activities

### Reporting
- [ ] Executive summary
- [ ] Detailed findings with POCs
- [ ] Risk ratings (Critical/High/Medium/Low)
- [ ] Remediation recommendations
- [ ] Retest schedule for critical findings

### Remediation
- [ ] Prioritize critical/high findings
- [ ] Assign remediation owners
- [ ] Set remediation deadlines
- [ ] Track progress

### Verification
- [ ] Retest critical findings after fixes
- [ ] Verify no regressions introduced
- [ ] Update security documentation

---

## Tools Checklist

### Essential Tools
- [ ] Burp Suite Professional
- [ ] OWASP ZAP
- [ ] Nmap
- [ ] SQLMap
- [ ] Nikto
- [ ] Gobuster/Dirb
- [ ] Postman/Insomnia (API testing)
- [ ] JWT.io (JWT analysis)

### Nice-to-Have
- [ ] Nuclei (vulnerability scanner)
- [ ] Metasploit
- [ ] Wireshark
- [ ] Nessus/OpenVAS

---

## Severity Classification

| Severity | Criteria | Example |
|----------|----------|---------|
| **Critical** | Direct data breach, RCE, complete auth bypass | SQL injection in login, RLS bypass allowing cross-tenant access |
| **High** | Privilege escalation, sensitive data exposure | Student can view all grades, parent can access other students |
| **Medium** | CSRF, stored XSS, information disclosure | XSS in student name field, stack traces exposed |
| **Low** | Minor info leak, weak security headers | Version disclosure, missing CSP |

---

## Success Criteria

- ✅ 0 Critical vulnerabilities
- ✅ 0 High vulnerabilities
- ✅ <5 Medium vulnerabilities (with remediation plan)
- ✅ Penetration test report completed
- ✅ Remediation plan approved
- ✅ Certificate of completion

---

**Penetration Tester:** [To be assigned]  
**Projected Date:** March 2025  
**Budget:** $10,000 - $15,000  
**Duration:** 2 weeks testing + 1 week reporting

---

**Note:** This checklist should be updated after each test based on new findings and evolving threat landscape.
