# E2E Test Plan

## Test Coverage

### Authentication Flows
- User signup (standalone school, group, network)
- User login
- Email verification
- Password reset
- Session management

### Student Management
- Student enrollment
- Student transfer
- Student graduation
- Parent linking

### Staff Management
- Staff creation
- Role assignment
- Department assignment

### Academic Operations
- Grade entry
- Grade approval
- Grade release
- Attendance marking
- Assessment creation

### Financial Operations
- Invoice generation
- Payment processing (M-Pesa, Airtel, Stripe)
- Receipt generation
- Fee profile management

### Communication
- Message sending
- Announcement creation
- Notification delivery

## Test Scenarios

### Critical Paths
1. **New School Onboarding**
   - Signup → Setup → First student → First payment

2. **Daily Operations**
   - Login → Mark attendance → Enter grades → Send message

3. **Payment Flow**
   - Generate invoice → Select payment method → Process payment → Generate receipt

### Edge Cases
- Offline operations
- Network failures
- Concurrent operations
- Large data sets

## Running E2E Tests

```bash
# Run all E2E tests
npm run test:e2e

# Run with UI (interactive)
npm run test:e2e:ui

# Run specific test
npx playwright test e2e/auth.spec.ts

# Run in specific browser
npx playwright test --project=chromium
```

## Test Files

- `e2e/auth.spec.ts` - Authentication flows
- `e2e/dashboard.spec.ts` - Dashboard functionality
- `e2e/payments.spec.ts` - Payment flows
- `e2e/offline.spec.ts` - Offline functionality
- `e2e/mobile.spec.ts` - Mobile-specific tests

For general testing, see [TESTING.md](TESTING.md).

