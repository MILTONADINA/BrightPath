# Plan Feature Matrix

## Overview

This document outlines all features available in BrightPath/SchoolHub Africa, their plan availability, dependencies, and upgrade/downgrade flows.

## Feature Categories

### Core Features (All Plans)
- Student Management
- Staff Management
- Basic Attendance
- Basic Grade Entry
- Fee Management (Basic)
- Parent Portal
- Basic Reports

### Advanced Features (Premium Plans)

#### Analytics & Reporting
- **Advanced Analytics** (`advanced_analytics`)
  - Available: Silver, Gold, Platinum
  - Dependencies: Basic Reports
  - Includes: Custom dashboards, predictive analytics, export to Excel/PDF

- **Custom Reports** (`custom_reports`)
  - Available: Gold, Platinum
  - Dependencies: Advanced Analytics
  - Includes: Report builder, scheduled reports, custom templates

#### Communication
- **SMS Notifications** (`sms_notifications`)
  - Available: Bronze+, Silver, Gold, Platinum
  - Dependencies: None
  - Quota: Based on plan tier

- **WhatsApp Integration** (`whatsapp_integration`)
  - Available: Silver+, Gold, Platinum
  - Dependencies: SMS Notifications
  - Includes: WhatsApp Business API integration

- **Email Notifications** (`email_notifications`)
  - Available: All plans
  - Includes: Automated emails, bulk messaging

#### Payments
- **Mobile Money Integration** (`mobile_money`)
  - Available: Silver+, Gold, Platinum
  - Dependencies: Fee Management
  - Includes: M-Pesa, MTN Mobile Money, Airtel Money

- **Stripe Integration** (`stripe_integration`)
  - Available: Gold, Platinum
  - Dependencies: Mobile Money
  - Includes: Credit/debit card payments

#### Technical
- **API Access** (`api_access`)
  - Available: Gold, Platinum
  - Dependencies: Advanced Analytics
  - Includes: REST API, webhooks, rate limits

- **Custom Integrations** (`custom_integrations`)
  - Available: Platinum only
  - Dependencies: API Access
  - Includes: Custom webhook endpoints, SSO

#### Support
- **Priority Support** (`priority_support`)
  - Available: Silver+, Gold, Platinum
  - Dependencies: None
  - Includes: 24/7 support, priority ticket queue

- **Dedicated Account Manager** (`dedicated_account_manager`)
  - Available: Platinum only
  - Dependencies: Priority Support
  - Includes: Personal account manager, quarterly reviews

## Plan Tiers

### Standalone Plans

| Feature | Free | Bronze | Silver | Gold | Platinum |
|---------|------|--------|--------|------|----------|
| **Price (KES/month)** | 0 | 30,000 | 50,000 | 90,000 | 150,000 |
| **Max Students** | 100 | 500 | 1,000 | 5,000 | Unlimited |
| **Max Staff** | 10 | 50 | 100 | 200 | Unlimited |
| **Storage (GB)** | 10 | 50 | 100 | 500 | 1,000 |
| **Advanced Analytics** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **SMS Notifications** | ❌ | ✅ | ✅ | ✅ | ✅ |
| **WhatsApp Integration** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Mobile Money** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Custom Reports** | ❌ | ❌ | ❌ | ✅ | ✅ |
| **API Access** | ❌ | ❌ | ❌ | ✅ | ✅ |
| **Priority Support** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **Dedicated Account Manager** | ❌ | ❌ | ❌ | ❌ | ✅ |

### Group Plans (3x Standalone Pricing)

| Feature | Bronze | Silver | Gold | Platinum |
|---------|--------|--------|------|----------|
| **Price (KES/month)** | 90,000 | 150,000 | 250,000 | 350,000 |
| **Max Schools** | 5 | 10 | 25 | Unlimited |
| **All Standalone Features** | ✅ | ✅ | ✅ | ✅ |
| **Multi-School Management** | ✅ | ✅ | ✅ | ✅ |
| **Cross-School Analytics** | ❌ | ✅ | ✅ | ✅ |
| **Centralized Billing** | ✅ | ✅ | ✅ | ✅ |

## Feature Dependencies

```
Basic Reports
  └── Advanced Analytics
        └── Custom Reports
              └── API Access

SMS Notifications
  └── WhatsApp Integration

Fee Management
  └── Mobile Money
        └── Stripe Integration

Priority Support
  └── Dedicated Account Manager
```

## Upgrade/Downgrade Flows

### Upgrade Flow

1. **Select New Plan**: User selects upgrade target
2. **Feature Comparison**: Show features gained
3. **Pricing Calculation**: Calculate prorated amount
4. **Payment**: Process payment
5. **Immediate Activation**: Features available immediately
6. **Notification**: Email confirmation

### Downgrade Flow

1. **Select New Plan**: User selects downgrade target
2. **Feature Loss Warning**: Show features that will be lost
3. **Data Impact**: Warn about data loss (e.g., API keys, custom reports)
4. **Grace Period**: 30-day grace period before downgrade takes effect
5. **Confirmation**: Require explicit confirmation
6. **Scheduled Downgrade**: Downgrade at end of billing period
7. **Notification**: Email confirmation

### Grace Period Rules

- **30 days** for downgrades
- Features remain accessible during grace period
- Data export available for premium features
- No refunds for unused time

## Feature Usage Tracking

All features are tracked for analytics:
- Feature access attempts
- Feature usage frequency
- Quota utilization
- Upgrade/downgrade events

## Server-Side Validation

All Edge Functions should validate feature access:

```typescript
// Example Edge Function validation
const { data: subscription } = await supabase
  .from('tenant_subscription')
  .select('plan_code')
  .eq('tenant_id', tenantId)
  .single();

if (!hasFeatureInPlan(subscription.plan_code, 'api_access')) {
  return new Response(
    JSON.stringify({ error: 'Feature not available in your plan' }),
    { status: 403 }
  );
}
```

## Implementation Checklist

- [x] Feature keys defined in `plan_catalog` table
- [x] `FeatureGate` component implemented
- [x] `useFeatureAccess` hook available
- [x] Plan tiers defined
- [ ] Server-side validation in all Edge Functions
- [ ] Feature usage tracking dashboard
- [ ] Upgrade/downgrade UI flows
- [ ] Grace period handling
- [ ] Data export for premium features

## Notes

- All features are gated at both UI and API level
- No "upgrade required" messages shown to users (features simply hidden)
- Custom plans can override feature availability
- Institution level multipliers affect pricing, not feature availability
