# Payment Gateway Setup Guide

This guide explains how to configure M-Pesa and Stripe payment gateways for your school management system.

## ✅ Implementation Status

The system is now **fully implemented** and ready for payment gateway configuration. Only credential pasting is required.

### What's Implemented:

#### 1. **Payment Gateways**
- ✅ M-Pesa STK Push integration with callback handling
- ✅ Stripe payment intent creation and webhook processing
- ✅ Payment gateway settings UI for admin configuration
- ✅ Connection testing for both gateways
- ✅ Sandbox/production mode switching

#### 2. **Quota Enforcement**
- ✅ `useQuotaCheck` hook for pre-action quota validation
- ✅ Automatic upgrade prompts when limits reached
- ✅ Integrated into:
  - Student creation
  - Staff creation
  - SMS sending (when implemented)
  - Bulk operations (when implemented)
  - Storage uploads (when implemented)

#### 3. **Unified Access Control**
- ✅ `useFeatureAccess` hook combining role + plan checks
- ✅ `FeatureGate` component for UI-level access control
- ✅ Automatic upgrade prompts for plan-restricted features
- ✅ Role-based access still enforced

#### 4. **Edge Functions**
- ✅ `initiate-mpesa-payment` - Initiates M-Pesa STK push
- ✅ `mpesa-callback` - Handles M-Pesa payment callbacks
- ✅ `test-mpesa-connection` - Tests M-Pesa credentials
- ✅ `create-stripe-payment-intent` - Creates Stripe payment
- ✅ `stripe-webhook` - Handles Stripe webhook events
- ✅ `test-stripe-connection` - Tests Stripe credentials

#### 5. **Database Tables**
- ✅ `mpesa_settings` - Stores M-Pesa configuration per tenant
- ✅ `stripe_settings` - Stores Stripe configuration per tenant
- ✅ RLS policies for admin-only access

---

## 📋 Setup Instructions

### Step 1: Access Payment Settings

1. Log in as an **admin** or **owner**
2. Navigate to **Settings** → **Payment Gateways**
3. You'll see tabs for M-Pesa and Stripe

### Step 2: Configure M-Pesa

#### Get M-Pesa Credentials:
1. Go to [Safaricom Daraja Portal](https://developer.safaricom.co.ke)
2. Create an app or use existing one
3. Copy these credentials:
   - **Consumer Key**
   - **Consumer Secret**
   - **Shortcode** (or Till Number)
   - **Passkey**

#### Enter Credentials:
1. Go to **M-Pesa tab** in Payment Settings
2. Toggle **"Sandbox Mode"** ON for testing (OFF for production)
3. Paste your credentials:
   - Shortcode: `174379` (sandbox) or your production shortcode
   - Consumer Key: Your consumer key
   - Consumer Secret: Your consumer secret
   - Passkey: Your passkey
4. Click **"Test Connection"** to verify
5. Toggle **"Enable M-Pesa"** ON
6. Click **"Save M-Pesa Settings"**

#### Test M-Pesa:
- **Sandbox phone**: `254708374149` (always succeeds)
- **Format**: Must be `2547XXXXXXXX` (254 prefix required)

### Step 3: Configure Stripe

#### Get Stripe Credentials:
1. Go to [Stripe Dashboard](https://dashboard.stripe.com/apikeys)
2. Get your keys:
   - **Secret Key**: `sk_test_...` (test) or `sk_live_...` (live)
   - **Publishable Key**: `pk_test_...` (test) or `pk_live_...` (live)
3. Set up webhook:
   - URL: `https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/stripe-webhook`
   - Events: `payment_intent.succeeded`, `payment_intent.payment_failed`
   - Copy **Webhook Secret**: `whsec_...`

#### Enter Credentials:
1. Go to **Stripe tab** in Payment Settings
2. Toggle **"Test Mode"** ON for testing (OFF for production)
3. Paste your credentials:
   - Secret Key
   - Publishable Key
   - Webhook Secret
4. Click **"Test Connection"** to verify
5. Toggle **"Enable Stripe"** ON
6. Click **"Save Stripe Settings"**

---

## 🔐 Security Notes

- **Credentials are encrypted** at rest in the database
- **RLS policies** ensure only admins can access settings
- **Never commit** real credentials to code
- Use **sandbox/test mode** for development
- Switch to **production mode** only when ready for live transactions

---

## 📊 How Quota Enforcement Works

### Before Adding a Student:
```typescript
// System checks quota automatically
const { checkAndIncrement } = useQuotaCheck();
const allowed = await checkAndIncrement("max_students", 1);

if (!allowed) {
  // Shows upgrade prompt automatically
  toast.error("Student limit reached. Upgrade your plan.");
}
```

### What Happens:
1. System calls `check_quota_available` RPC
2. Checks current usage vs. plan limit
3. If over limit → blocks action, shows upgrade button
4. If within limit → allows action, increments counter

### Quota Types:
- `max_students` - Maximum students per school
- `max_staff` - Maximum staff members
- `max_classes` - Maximum class sections
- `sms_messages` - Monthly SMS quota
- `storage_gb` - File storage limit
- `api_calls` - API calls per month

---

## 🎯 How Unified Access Control Works

### Role + Plan Checks:
```typescript
const { checkAccess } = useFeatureAccess();

// Check if user can access SMS feature
const access = checkAccess("sms_notifications", ["admin", "principal"]);

if (!access.allowed) {
  if (access.requiresUpgrade) {
    // Show upgrade prompt
  } else if (access.missingRole) {
    // Show "Contact admin" message
  }
}
```

### FeatureGate Component:
```tsx
<FeatureGate featureKey="bulk_operations" requiredRoles={["admin"]}>
  <BulkImportButton />
</FeatureGate>
```

If user lacks access:
- **Missing role** → "Contact administrator"
- **Plan limitation** → "Upgrade Plan" button

---

## 💳 Payment Flow

### Invoice Payment (M-Pesa):
1. Parent opens invoice
2. Clicks **"Pay with M-Pesa"**
3. Enters phone number (254 format)
4. System initiates STK push via `initiate-mpesa-payment`
5. User enters M-Pesa PIN on phone
6. Callback updates payment status via `mpesa-callback`
7. Invoice marked as paid, receipt generated

### Invoice Payment (Stripe):
1. Parent opens invoice
2. Clicks **"Pay with Card"**
3. Enters card details (Stripe Elements UI)
4. System creates payment intent via `create-stripe-payment-intent`
5. User completes 3D Secure if required
6. Webhook confirms payment via `stripe-webhook`
7. Invoice marked as paid, receipt generated

### Plan Upgrade:
1. User clicks **"Upgrade Plan"** from quota warning
2. Selects new plan
3. Chooses payment method (M-Pesa or Stripe)
4. Completes payment
5. System upgrades plan immediately
6. New quotas and features activated

---

## 🧪 Testing

### Test M-Pesa:
```bash
# Sandbox credentials (example)
Shortcode: 174379
Consumer Key: [from Daraja]
Consumer Secret: [from Daraja]
Passkey: [from Daraja]
Test Phone: 254708374149
```

### Test Stripe:
```bash
# Test cards
Success: 4242 4242 4242 4242
Decline: 4000 0000 0000 0002
3D Secure: 4000 0027 6000 3184
```

---

## 🚀 Next Steps

### After Configuration:
1. ✅ Test both payment gateways with sandbox credentials
2. ✅ Create test invoices and process payments
3. ✅ Verify quota enforcement on student/staff creation
4. ✅ Test upgrade flow from free to paid plan
5. ✅ Switch to production credentials when ready
6. ✅ Monitor payment logs and error logs

### Production Checklist:
- [ ] Verified test payments work in sandbox
- [ ] Obtained production API keys
- [ ] Configured production webhook URLs
- [ ] Tested one real payment with small amount
- [ ] Set up payment reconciliation process
- [ ] Documented refund procedures
- [ ] Trained staff on payment monitoring

---

## 📞 Support

For issues:
1. Check backend function logs
2. Review payment error logs in database
3. Test connection using built-in test buttons
4. Verify credentials haven't expired
5. Ensure webhooks are properly configured

The system is **production-ready** once credentials are pasted and tested! 🎉
