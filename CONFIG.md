# Configuration Guide

Complete configuration guide for BrightPath / SchoolHub Africa.

## Environment Variables

All configuration is done via environment variables. Create a `.env.local` file in the project root.

### Required Variables

```bash
# Supabase Configuration
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### Optional Variables

#### Application Configuration

```bash
# Application Environment
VITE_APP_ENV=development  # development | production | staging
VITE_APP_NAME=BrightPath
VITE_APP_VERSION=1.0.0

# API Configuration
VITE_API_BASE_URL=http://localhost:8080
VITE_API_TIMEOUT=30000  # milliseconds
```

#### Supabase Configuration

```bash
# Supabase Service Role (server-side only, never expose to client)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Supabase Project ID
VITE_SUPABASE_PROJECT_ID=your-project-id
```

#### Error Tracking

```bash
# Sentry Configuration
VITE_SENTRY_DSN=https://your-sentry-dsn@sentry.io/project-id
VITE_SENTRY_ENVIRONMENT=development
VITE_SENTRY_TRACES_SAMPLE_RATE=0.1
```

#### Storage Encryption

```bash
# Encryption key for IndexedDB (32 bytes base64)
VITE_STORAGE_ENCRYPTION_KEY=your-32-byte-base64-key
```

#### Payment Providers

```bash
# Stripe
VITE_STRIPE_PUBLIC_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...  # Server-side only

# M-Pesa
MPESA_CONSUMER_KEY=your-mpesa-key
MPESA_CONSUMER_SECRET=your-mpesa-secret
MPESA_SHORTCODE=your-shortcode
MPESA_PASSKEY=your-passkey
MPESA_ENVIRONMENT=sandbox  # sandbox | production

# Airtel Money
AIRTEL_CLIENT_ID=your-airtel-id
AIRTEL_CLIENT_SECRET=your-airtel-secret
AIRTEL_ENVIRONMENT=sandbox

# MTN Mobile Money
MTN_CLIENT_ID=your-mtn-id
MTN_CLIENT_SECRET=your-mtn-secret
MTN_ENVIRONMENT=sandbox
```

#### Communication Services

```bash
# SMS Provider (Twilio)
TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890

# Email Provider (SendGrid)
SENDGRID_API_KEY=your-sendgrid-key
SENDGRID_FROM_EMAIL=noreply@brightpath.com

# WhatsApp (Twilio)
TWILIO_WHATSAPP_NUMBER=whatsapp:+1234567890
```

#### Feature Flags

```bash
# Enable/disable features
VITE_FEATURE_OFFLINE_MODE=true
VITE_FEATURE_PAYMENTS=true
VITE_FEATURE_COMMUNICATION=true
VITE_FEATURE_ANALYTICS=true
```

## Configuration Files

### Vite Configuration (`vite.config.ts`)

```typescript
export default defineConfig({
  server: {
    port: 8080,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
```

### TypeScript Configuration (`tsconfig.json`)

TypeScript is configured with strict mode. See `tsconfig.json` for details.

### ESLint Configuration (`eslint.config.js`)

ESLint rules are configured for:
- React Hooks
- TypeScript
- Accessibility (JSX A11y)
- Code quality

### Tailwind Configuration (`tailwind.config.ts`)

Tailwind CSS is configured with:
- Custom color palette
- Typography plugin
- Animation utilities

## Supabase Configuration

### Database Configuration

Configure in Supabase Dashboard:

1. **Database Settings:**
   - Connection pooling
   - Query timeout
   - Max connections

2. **RLS Policies:**
   - All tables have RLS enabled
   - Policies defined in migrations

3. **Indexes:**
   - Performance indexes on frequently queried columns
   - Composite indexes for complex queries

### Authentication Configuration

Configure in Supabase Dashboard > Authentication:

1. **Email Auth:**
   - Enable email signup
   - Configure email templates
   - Set password requirements

2. **OAuth Providers:**
   - Google
   - GitHub
   - Microsoft

3. **MFA:**
   - Enable MFA (optional)
   - Configure TOTP settings

### Storage Configuration

Configure in Supabase Dashboard > Storage:

1. **Buckets:**
   - `avatars` - User avatars
   - `documents` - School documents
   - `receipts` - Payment receipts

2. **Policies:**
   - RLS policies for bucket access
   - Public/private access rules

## Feature Configuration

### Multi-Tenancy

Multi-tenancy is enabled by default. Configuration:

- **Tenant Isolation:** Row-Level Security (RLS)
- **Tenant Resolution:** From user profile or JWT claims
- **Tenant Hierarchy:** Organization → Schools

### Offline Mode

Offline mode configuration:

```typescript
// src/lib/offlineMode.ts
export const OFFLINE_CONFIG = {
  enabled: true,
  syncInterval: 5000,  // 5 seconds
  maxQueueSize: 100,
  retryAttempts: 3,
};
```

### Payment Configuration

Payment providers configured in database:

1. **Payment Methods:**
   - Enable/disable payment methods
   - Configure fees
   - Set processing times

2. **Payment Settings:**
   - Currency (KES, UGX, TZS, etc.)
   - Payment terms
   - Late fee policies

### Communication Configuration

Communication services configured in database:

1. **SMS:**
   - Provider settings
   - Rate limits
   - Templates

2. **Email:**
   - SMTP settings
   - Templates
   - Rate limits

3. **WhatsApp:**
   - Provider settings
   - Templates
   - Rate limits

## Runtime Configuration

### Application Settings

Configure in application UI (Settings page):

1. **School Information:**
   - Name, address, contact
   - Logo, branding
   - Timezone

2. **Academic Settings:**
   - Academic year
   - Terms/semesters
   - Grading scales

3. **Financial Settings:**
   - Currency
   - Payment methods
   - Fee structures

## Security Configuration

### CORS Configuration

Configure in Supabase Dashboard:

```typescript
// Allowed origins
allowedOrigins: [
  'http://localhost:8080',
  'https://your-domain.com',
]
```

### Security Headers

Configure in deployment platform:

```nginx
# nginx.conf
add_header X-Frame-Options "SAMEORIGIN";
add_header X-Content-Type-Options "nosniff";
add_header X-XSS-Protection "1; mode=block";
add_header Content-Security-Policy "default-src 'self'";
```

### Rate Limiting

Configure in Supabase Dashboard:

- API rate limits
- Authentication rate limits
- Storage rate limits

## Development Configuration

### Local Development

```bash
# .env.local
VITE_APP_ENV=development
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=local-anon-key
```

### Testing Configuration

```bash
# .env.test
VITE_APP_ENV=test
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=test-anon-key
```

## Production Configuration

### Environment Variables

```bash
# .env.production
VITE_APP_ENV=production
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=production-anon-key
```

### Build Configuration

```bash
# Production build
npm run build

# Build with source maps (for debugging)
npm run build -- --sourcemap
```

## Validation

### Validate Configuration

```bash
# Check environment variables
npm run check:env

# Validate configuration
npm run validate:deployment
```

## Troubleshooting

### Configuration Issues

1. **Environment Variables Not Loading:**
   - Ensure `.env.local` exists
   - Restart dev server
   - Check variable names (must start with `VITE_`)

2. **Supabase Connection Failed:**
   - Verify URL and keys
   - Check network connectivity
   - Review Supabase project status

3. **Feature Not Working:**
   - Check feature flags
   - Verify provider credentials
   - Review configuration in database

## Additional Resources

- [Environment Variables Guide](docs/technical/ENVIRONMENT-VARIABLES.md)
- [Supabase Configuration](https://supabase.com/docs/guides/platform)
- [Vite Configuration](https://vitejs.dev/config/)

---

**Need help?** Check [FAQ.md](FAQ.md) or open an issue on GitHub.

