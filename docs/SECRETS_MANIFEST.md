# Secrets & Configuration Manifest

**Purpose:** This document lists all secrets and configuration values required for production deployment. Values should NEVER be committed to the repository.

## Critical Security Notice

⚠️ **NEVER commit secret values to Git**  
⚠️ **Rotate ALL secrets if accidentally exposed**  
⚠️ **Use different secrets for staging vs. production**

---

## 1. Core Infrastructure

### ALLOWED_ORIGINS
- **Where to set:** Supabase Edge Functions Secrets / Environment Variables
- **Used by:** All edge functions (CORS validation)
- **Required:** ✅ YES (Production)
- **Format:** Comma-separated list of allowed domains
- **Example:** `https://schoolhub.app,https://www.schoolhub.app,https://staging.schoolhub.app`
- **Notes:**
  - Include ALL legitimate domains (www and non-www variants)
  - Do NOT include `http://` domains in production
  - Keep `http://localhost:*` only in development
- **Value:** `[PASTE HERE]`

### VITE_STORAGE_ENCRYPTION_KEY
- **Where to set:** Environment Variables (Client)
- **Used by:** Secure local storage encryption (AES-GCM)
- **Required:** ✅ YES (Production)
- **Format:** 32+ character random string (base64 recommended)
- **Generation:** `openssl rand -base64 32`
- **Notes:** 
  - CRITICAL for encrypting sensitive data in browser storage
  - Rotating this key requires user re-authentication
  - Store securely; loss = data inaccessible
- **Value:** `[PASTE HERE]`

---

## 2. Supabase Configuration

### SUPABASE_URL
- **Where to set:** Environment Variables (Client + Server)
- **Used by:** All Supabase API calls
- **Required:** ✅ YES
- **Format:** `https://[project-ref].supabase.co`
- **Notes:** Not secret but required
- **Value:** `https://ffvsnhehnjdgowbubxub.supabase.co` (already configured)

### SUPABASE_ANON_KEY
- **Where to set:** Environment Variables (Client)
- **Used by:** Public API access with RLS
- **Required:** ✅ YES
- **Notes:** 
  - Treat as public but rotate periodically
  - Protected by Row Level Security
- **Value:** `[Already configured via Lovable Cloud]`

### SUPABASE_SERVICE_ROLE_KEY
- **Where to set:** Server/Edge Functions Secrets ONLY
- **Used by:** Admin operations, scheduled jobs, edge functions
- **Required:** ✅ YES
- **Notes:**
  - ⚠️ NEVER expose to client code
  - Bypasses RLS - use with extreme caution
  - Keep separate from client env
- **Value:** `[Already configured via Vault]`

### EDGE_ANON_KEY (Vault Secret)
- **Where to set:** Supabase Vault
- **Used by:** Scheduled pg_net jobs calling edge functions
- **Required:** ✅ YES
- **SQL to store:**
```sql
SELECT vault.create_secret(
  'EDGE_ANON_KEY',
  'your-rotated-anon-key-here',
  'Anon key for scheduled job edge function calls'
);
```
- **Notes:** Rotate after any exposure
- **Value:** `[PASTE HERE]`

---

## 3. Payment Providers

### M-Pesa (Kenya)

#### MPESA_CONSUMER_KEY
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** M-Pesa STK Push initiation
- **Required:** ⚠️ If using M-Pesa payments
- **Obtain from:** Safaricom Daraja Portal
- **Environment:** Sandbox vs. Production keys
- **Value:** `[PASTE HERE]`

#### MPESA_CONSUMER_SECRET
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** M-Pesa OAuth token generation
- **Required:** ⚠️ If using M-Pesa payments
- **Value:** `[PASTE HERE]`

#### MPESA_PASSKEY
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** M-Pesa STK Push password generation
- **Required:** ⚠️ If using M-Pesa payments
- **Value:** `[PASTE HERE]`

#### MPESA_SHORTCODE
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** M-Pesa Business number
- **Required:** ⚠️ If using M-Pesa payments
- **Value:** `[PASTE HERE]`

#### MPESA_WEBHOOK_SECRET
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** Webhook signature verification
- **Required:** ⚠️ If using M-Pesa payments
- **Generation:** `openssl rand -hex 32`
- **Notes:** Used to verify callback authenticity
- **Value:** `[PASTE HERE]`

### Stripe (International)

#### STRIPE_SECRET_KEY
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** Stripe payment processing
- **Required:** ⚠️ If using Stripe payments
- **Obtain from:** Stripe Dashboard
- **Format:** `sk_live_...` (production) or `sk_test_...` (sandbox)
- **Value:** `[PASTE HERE]`

#### STRIPE_WEBHOOK_SECRET
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** Stripe webhook signature verification
- **Required:** ⚠️ If using Stripe webhooks
- **Obtain from:** Stripe Dashboard → Webhooks
- **Format:** `whsec_...`
- **Value:** `[PASTE HERE]`

#### STRIPE_PUBLISHABLE_KEY
- **Where to set:** Environment Variables (Client)
- **Used by:** Client-side Stripe.js
- **Required:** ⚠️ If using Stripe payments
- **Format:** `pk_live_...` or `pk_test_...`
- **Notes:** Safe to expose publicly
- **Value:** `[PASTE HERE]`

---

## 4. Messaging Providers

### Twilio (SMS)

#### TWILIO_ACCOUNT_SID
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** SMS sending
- **Required:** ⚠️ If using SMS features
- **Value:** `[PASTE HERE]`

#### TWILIO_AUTH_TOKEN
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** Twilio API authentication
- **Required:** ⚠️ If using SMS features
- **Value:** `[PASTE HERE]`

#### TWILIO_PHONE_NUMBER
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** SMS sender number
- **Required:** ⚠️ If using SMS features
- **Format:** E.164 format (e.g., +254700000000)
- **Value:** `[PASTE HERE]`

### Resend (Email)

#### RESEND_API_KEY
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** Transactional emails
- **Required:** ✅ YES (for invites, password resets)
- **Obtain from:** Resend Dashboard
- **Value:** `[Already configured]`

#### RESEND_FROM_EMAIL
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** Email "From" address
- **Required:** ✅ YES
- **Format:** `noreply@yourdomain.com`
- **Notes:** Must be verified domain in Resend
- **Value:** `[PASTE HERE]`

### WhatsApp Business

#### WHATSAPP_ACCESS_TOKEN
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** WhatsApp message sending
- **Required:** ⚠️ If using WhatsApp features
- **Value:** `[PASTE HERE]`

#### WHATSAPP_PHONE_NUMBER_ID
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** WhatsApp sender ID
- **Required:** ⚠️ If using WhatsApp features
- **Value:** `[PASTE HERE]`

---

## 5. Monitoring & Observability

### SENTRY_DSN
- **Where to set:** Environment Variables (Client + Server)
- **Used by:** Error tracking and monitoring
- **Required:** ⚠️ Recommended for production
- **Obtain from:** Sentry Dashboard
- **Notes:** Separate projects for client vs server recommended
- **Value (Client):** `[PASTE HERE]`
- **Value (Server):** `[PASTE HERE]`

### SENTRY_AUTH_TOKEN
- **Where to set:** Build/CI environment
- **Used by:** Source map uploads
- **Required:** ⚠️ If using Sentry
- **Value:** `[PASTE HERE]`

---

## 6. Optional Integrations

### CAPTCHA_SITE_KEY (hCaptcha/reCAPTCHA)
- **Where to set:** Environment Variables (Client)
- **Used by:** Bot protection on signup/login
- **Required:** ⚠️ Optional (recommended for public sites)
- **Value:** `[PASTE HERE]`

### CAPTCHA_SECRET_KEY
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** CAPTCHA verification
- **Required:** ⚠️ If using CAPTCHA
- **Value:** `[PASTE HERE]`

### VAPID_PUBLIC_KEY (Push Notifications)
- **Where to set:** Environment Variables (Client)
- **Used by:** Web Push Notifications (PWA)
- **Required:** ⚠️ If using push notifications
- **Generation:** `npx web-push generate-vapid-keys`
- **Value:** `[PASTE HERE]`

### VAPID_PRIVATE_KEY
- **Where to set:** Supabase Edge Functions Secrets
- **Used by:** Push notification signing
- **Required:** ⚠️ If using push notifications
- **Value:** `[PASTE HERE]`

---

## 7. Third-Party OAuth (if applicable)

### GOOGLE_CLIENT_ID
- **Where to set:** Environment Variables (Client)
- **Used by:** Google OAuth sign-in
- **Required:** ⚠️ If using Google SSO
- **Value:** `[PASTE HERE]`

### GOOGLE_CLIENT_SECRET
- **Where to set:** Server/Edge Functions Secrets
- **Used by:** Google OAuth token exchange
- **Required:** ⚠️ If using Google SSO
- **Value:** `[PASTE HERE]`

---

## Deployment Checklist

### Staging Environment
- [ ] Set `ALLOWED_ORIGINS` with staging domains
- [ ] Set `VITE_STORAGE_ENCRYPTION_KEY` (unique for staging)
- [ ] Configure payment providers in **sandbox/test mode**
- [ ] Set email provider with test domain
- [ ] Optional: Set Sentry DSN for staging project

### Production Environment
- [ ] Set `ALLOWED_ORIGINS` with ONLY production domains
- [ ] Set `VITE_STORAGE_ENCRYPTION_KEY` (unique for production, store backup)
- [ ] Configure payment providers in **live/production mode**
- [ ] Set email provider with verified production domain
- [ ] Set Sentry DSN for production project
- [ ] Enable monitoring/alerting
- [ ] Test all integrations end-to-end
- [ ] Document key rotation schedule

---

## Key Rotation Schedule

| Secret Type | Rotation Frequency | Trigger for Immediate Rotation |
|-------------|-------------------|-------------------------------|
| ALLOWED_ORIGINS | On domain changes | Suspected CORS bypass |
| STORAGE_ENCRYPTION_KEY | Annually | Suspected compromise |
| SUPABASE_ANON_KEY | Quarterly | Git commit exposure |
| SUPABASE_SERVICE_ROLE_KEY | Annually | Suspected compromise |
| Payment Provider Keys | Annually | Provider notification |
| Messaging Provider Keys | Annually | Suspected abuse |
| CAPTCHA Keys | Annually | Suspected bot bypass |
| OAuth Secrets | Annually | Provider notification |

---

## Emergency Key Rotation Procedure

If a secret is compromised:

1. **Immediately** generate new secret value
2. **Update** in deployment platform/Vault
3. **Deploy** to affected environments
4. **Revoke** old secret at provider (if applicable)
5. **Document** incident in security log
6. **Review** access logs for abuse
7. **Notify** security team/stakeholders

---

## Support & Contact

For questions about secret configuration:
- **Security Team:** security@yourschool.com
- **DevOps Team:** devops@yourschool.com
- **Emergency:** [On-call rotation contact]

---

**Document Version:** 1.0  
**Last Updated:** 2025-10-23  
**Next Review:** Before each production deployment
