# Quick Start: Paste Your Credentials
*Get your School Management System live in under 10 minutes*

---

## 🚀 You're Almost There!

Everything is built and secured. You just need to paste your payment credentials.

---

## 📍 Where to Go

1. **Log in to your system**
2. **Navigate to**: Settings → Integrations
3. **Find the payment settings sections below**

---

## 💳 M-Pesa Configuration

### What You Need
Get these from your Safaricom Developer Portal (daraja.safaricom.co.ke):

| Field | Example | Where to Find |
|-------|---------|---------------|
| **Consumer Key** | `xXxXxXxXxXxXxXxXxXxX` | Daraja Portal → My Apps → Your App → Keys |
| **Consumer Secret** | `yYyYyYyYyYyYyYyYyYyY` | Daraja Portal → My Apps → Your App → Keys |
| **Shortcode** | `174379` or `600XXX` | Your Paybill or Till Number |
| **Passkey** | `bfb279f9aa9bdbcf...` | Daraja Portal → Test Credentials (Sandbox) or Production Credentials |
| **Environment** | `Sandbox` or `Production` | Start with Sandbox for testing |

### Steps
1. Go to **Settings → Integrations**
2. Scroll to **M-Pesa Settings**
3. Paste credentials
4. Click **Test Connection**
5. If ✅ success → Click **Save Settings**
6. If ❌ error → Double-check credentials

---

## 💰 Stripe Configuration

### What You Need
Get these from your Stripe Dashboard (dashboard.stripe.com):

| Field | Example | Where to Find |
|-------|---------|---------------|
| **Secret Key** | `sk_test_...` or `sk_live_...` | Stripe Dashboard → Developers → API Keys |
| **Publishable Key** | `pk_test_...` or `pk_live_...` | Stripe Dashboard → Developers → API Keys |

### Steps
1. Go to **Settings → Integrations**
2. Scroll to **Stripe Settings**
3. Paste credentials
4. Click **Test Connection**
5. If ✅ success → Click **Save Settings**
6. If ❌ error → Check API key validity

### ⚠️ Important: Webhook Setup
After saving Stripe settings, configure webhooks:

1. Go to: Stripe Dashboard → Developers → Webhooks
2. Click **Add Endpoint**
3. Enter URL: `https://[your-project-id].supabase.co/functions/v1/stripe-webhook`
4. Select events:
   - ✅ `payment_intent.succeeded`
   - ✅ `payment_intent.payment_failed`
   - ✅ `charge.succeeded`
   - ✅ `charge.failed`
5. Click **Add Endpoint**
6. Copy the **Signing Secret** (starts with `whsec_`)
7. Go back to your app: Settings → Integrations → Stripe Settings
8. Paste the webhook secret
9. Click **Save Settings**

---

## 🧪 Testing Your Setup

### Test M-Pesa (Sandbox)
1. Create a test invoice in your system
2. Try to pay using M-Pesa
3. Use Safaricom's test phone numbers:
   - Phone: `254708374149`
   - PIN: `1234`
4. Check if payment reflects in the invoice

### Test Stripe (Test Mode)
1. Create a test invoice in your system
2. Try to pay with Stripe
3. Use Stripe's test cards:
   - Success: `4242 4242 4242 4242`
   - Decline: `4000 0000 0000 0002`
   - Any future date, any CVC
4. Check if payment reflects in the invoice

---

## ✅ Verification Checklist

Before going live:

### M-Pesa
- [ ] Consumer Key pasted
- [ ] Consumer Secret pasted
- [ ] Shortcode pasted
- [ ] Passkey pasted
- [ ] Environment selected (Sandbox for testing)
- [ ] Connection test passed ✅
- [ ] Test payment successful
- [ ] Switch to Production when ready

### Stripe
- [ ] Secret Key pasted
- [ ] Publishable Key pasted
- [ ] Connection test passed ✅
- [ ] Webhook configured in Stripe Dashboard
- [ ] Webhook secret pasted
- [ ] Test payment successful
- [ ] Using live keys for production

---

## 🎯 What's Next After Credentials

### 1. Create Academic Structure (15 mins)
- Set up academic year
- Create terms/semesters
- Add programs/classes
- Set up departments

### 2. Configure Fees (10 mins)
- Create fee structures
- Set term fees
- Configure payment schedules

### 3. Import Data (Varies)
- Import student list (CSV or manual)
- Add staff members
- Assign roles

### 4. Test Workflows (20 mins)
- Create a test student
- Generate invoice
- Process payment (M-Pesa or Stripe)
- Verify receipt generation
- Check grade entry workflow

---

## 🆘 Common Issues

### M-Pesa

**Error: "Invalid Consumer Key"**
- Solution: Copy-paste again, check for extra spaces
- Verify from Daraja Portal → My Apps → Your App

**Error: "Invalid Shortcode"**
- Solution: Use exact shortcode from your Safaricom account
- For Paybill: Usually 6 digits
- For Till: Usually 6-7 digits

**Error: "Invalid Passkey"**
- Solution: Get latest passkey from Daraja Portal
- Sandbox passkey ≠ Production passkey

### Stripe

**Error: "Invalid API Key"**
- Solution: Ensure you're using Secret Key (starts with `sk_`)
- Test mode keys start with `sk_test_`
- Live mode keys start with `sk_live_`

**Payments Not Updating**
- Solution: Check webhook configuration
- Verify webhook URL is correct
- Check webhook secret is pasted in settings
- Look at Stripe Dashboard → Webhooks → Your endpoint → Recent deliveries

---

## 📊 Production Switch

### When You're Ready to Go Live

#### M-Pesa
1. Get **Production Passkey** from Safaricom
2. Update credentials in Settings → Integrations
3. Change Environment to **Production**
4. Test with real transaction
5. Monitor for 24 hours

#### Stripe
1. Switch to **Live API Keys** (sk_live_... and pk_live_...)
2. Update in Settings → Integrations
3. Update webhook URL in Stripe Dashboard
4. Get new webhook secret
5. Paste new webhook secret
6. Test with small real transaction
7. Monitor for 24 hours

---

## 🎉 You're Done!

Once credentials are pasted and tested:
- ✅ Payment processing is live
- ✅ Students can pay fees via M-Pesa or Card
- ✅ Invoices auto-update on payment
- ✅ Receipts auto-generate
- ✅ Financial reports are accurate

**Estimated Setup Time**: 10-15 minutes  
**Time to First Live Payment**: 20-30 minutes

---

## 📞 Need Help?

If you encounter issues:
1. Check the `error_logs` table in your database
2. Review Edge Function logs in Supabase Dashboard
3. Verify credentials are exactly as shown in provider dashboards
4. Ensure no extra spaces or line breaks in credentials

---

*Remember: Start with Sandbox/Test mode, verify everything works, then switch to Production.*