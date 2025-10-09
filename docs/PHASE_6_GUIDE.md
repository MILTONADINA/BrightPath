# Phase 6: Advanced Integrations & API Management

## Overview
Phase 6 implements enterprise-grade integration capabilities including API management, webhooks, payment gateway integration, automation workflows, and batch operations.

## Features Implemented

### 1. API Key Management
**Route:** `/integrations` → API Keys Tab

**Features:**
- Generate secure API keys
- Set permissions and rate limits
- Key expiration management
- Usage tracking
- Revocation capabilities

**Database Tables:**
- `api_keys` - Stores API key configurations

**Usage:**
```typescript
import { useAPIKeys } from "@/hooks/useAPIKeys";

const { apiKeys, createAPIKey, revokeAPIKey } = useAPIKeys();

// Create a new API key
createAPIKey({
  name: "Production API",
  permissions: ["read", "write"],
  rate_limit: 1000,
  expires_at: "2025-12-31"
});
```

### 2. Webhook System
**Route:** `/integrations` → Webhooks Tab

**Features:**
- Configure webhook endpoints
- Subscribe to specific events
- Automatic retry on failure
- Delivery tracking
- Webhook secrets for security

**Database Tables:**
- `webhook_endpoints` - Webhook configurations
- `webhook_deliveries` - Delivery logs

**Supported Events:**
- `student.created`
- `student.updated`
- `grade.published`
- `invoice.created`
- `payment.completed`

**Usage:**
```typescript
import { useWebhooks } from "@/hooks/useWebhooks";

const { webhooks, createWebhook } = useWebhooks();

// Create a webhook
createWebhook({
  name: "Grade Notifications",
  url: "https://api.example.com/webhooks/grades",
  events: ["grade.published", "grade.updated"],
  secret: "your-webhook-secret"
});
```

### 3. Payment Gateway Integration
**Route:** `/integrations` → Payments Tab

**Supported Providers:**
- M-Pesa (Kenya)
- Stripe (International)
- PayPal
- Flutterwave (Africa)
- Paystack (Africa)

**Features:**
- Multi-provider support
- Test/Production modes
- Transaction tracking
- Automatic reconciliation

**Database Tables:**
- `payment_gateways` - Gateway configurations
- `payment_transactions` - Transaction records

**Usage:**
```typescript
import { usePaymentGateways } from "@/hooks/usePaymentGateways";

const { gateways, configureGateway, toggleGateway } = usePaymentGateways();

// Configure M-Pesa
configureGateway({
  provider: "mpesa",
  config: {
    shortcode: "123456",
    consumer_key: "...",
    consumer_secret: "...",
  },
  is_test_mode: true
});

// Activate gateway
toggleGateway({ id: gatewayId, is_active: true });
```

### 4. Automation Workflows
**Route:** `/integrations` → Workflows Tab

**Trigger Types:**
- Time-based (schedule)
- Event-based (data changes)
- Manual (on-demand)

**Action Types:**
- Send email
- Send SMS
- Create record
- Update record
- Call webhook
- Run custom function

**Database Tables:**
- `automation_workflows` - Workflow definitions
- `workflow_executions` - Execution logs

**Usage:**
```typescript
import { useAutomationWorkflows } from "@/hooks/useAutomationWorkflows";

const { workflows, createWorkflow } = useAutomationWorkflows();

// Create a workflow
createWorkflow({
  name: "Late Fee Reminder",
  description: "Send reminders for overdue invoices",
  trigger_type: "schedule",
  trigger_config: {
    cron: "0 9 * * *" // Daily at 9 AM
  },
  actions: [
    {
      type: "send_email",
      config: {
        template: "late_fee_reminder",
        to: "{{ student.guardian_email }}"
      }
    }
  ],
  conditions: [
    {
      field: "invoice.status",
      operator: "equals",
      value: "pending"
    },
    {
      field: "invoice.due_date",
      operator: "less_than",
      value: "{{ now }}"
    }
  ]
});
```

### 5. Batch Operations
**Route:** `/batch-operations`

**Features:**
- Bulk data imports
- Bulk updates
- Bulk deletions
- Progress tracking
- Error handling and logging
- Cancellation support

**Database Tables:**
- `batch_operations` - Operation queue and status
- `integration_logs` - Detailed operation logs

**Usage:**
```typescript
import { useBatchOperations } from "@/hooks/useBatchOperations";

const { operations, createBatchOperation, cancelBatchOperation } = useBatchOperations();

// Create a batch operation
createBatchOperation({
  operation_type: "import",
  entity_type: "students",
  total_records: 500,
  parameters: {
    file_url: "https://...",
    mapping: { ... }
  }
});
```

### 6. Integration Logs
**Route:** `/integrations` → Logs Tab

**Features:**
- Track all API calls
- Request/response logging
- Performance metrics
- Error tracking

**Database Tables:**
- `integration_logs` - Complete integration audit trail

## Security Features

### API Key Security
- Keys are hashed before storage
- Only prefix shown in UI
- Rate limiting per key
- Automatic expiration
- Usage tracking

### Webhook Security
- HMAC signature verification
- Secret key per endpoint
- IP whitelisting (optional)
- Retry with exponential backoff

### Payment Security
- PCI DSS compliance ready
- Encrypted credentials
- Test/production separation
- Transaction audit trail

## API Integration Examples

### External API Call Example
```typescript
// Making an authenticated API call
const headers = {
  'Authorization': `Bearer ${apiKey}`,
  'Content-Type': 'application/json'
};

const response = await fetch('https://api.school.com/v1/students', {
  headers,
  method: 'POST',
  body: JSON.stringify(studentData)
});
```

### Webhook Payload Example
```json
{
  "event": "grade.published",
  "timestamp": "2025-01-09T12:00:00Z",
  "data": {
    "assessment_id": "uuid",
    "class_section_id": "uuid",
    "published_by": "uuid",
    "grade_count": 30
  },
  "signature": "sha256_hash"
}
```

## Workflow Examples

### Example 1: Attendance Reminder
```javascript
{
  "name": "Daily Attendance Reminder",
  "trigger_type": "schedule",
  "trigger_config": {
    "cron": "0 8 * * 1-5" // Weekdays at 8 AM
  },
  "actions": [
    {
      "type": "send_sms",
      "config": {
        "to": "{{ teacher.phone }}",
        "message": "Reminder: Please mark attendance for {{ class.name }}"
      }
    }
  ]
}
```

### Example 2: Fee Payment Confirmation
```javascript
{
  "name": "Payment Confirmation",
  "trigger_type": "event",
  "trigger_config": {
    "event": "payment.completed"
  },
  "actions": [
    {
      "type": "send_email",
      "config": {
        "to": "{{ parent.email }}",
        "subject": "Payment Received",
        "template": "payment_receipt"
      }
    },
    {
      "type": "update_record",
      "config": {
        "table": "invoices",
        "id": "{{ payment.invoice_id }}",
        "fields": {
          "status": "paid"
        }
      }
    }
  ]
}
```

## Performance Considerations

### Rate Limiting
- Default: 1000 requests/hour per API key
- Configurable per key
- HTTP 429 response when exceeded
- Retry-After header included

### Webhook Retry Strategy
- Max retries: 3 (configurable)
- Backoff multiplier: 2x
- Sequence: 1s, 2s, 4s
- Failed deliveries logged

### Batch Operation Optimization
- Chunked processing (100 records/batch)
- Async execution
- Progress updates every 10%
- Automatic error recovery

## Monitoring & Analytics

### Key Metrics
- API request count
- Error rate
- Response time (p50, p95, p99)
- Webhook delivery success rate
- Workflow execution count
- Batch operation throughput

### Alerts
- High error rate (>5%)
- Slow responses (>2s)
- Webhook failures
- Workflow failures
- Rate limit approaching

## Best Practices

### API Keys
1. Generate separate keys for each integration
2. Use descriptive names
3. Set appropriate permissions
4. Rotate keys regularly
5. Monitor usage

### Webhooks
1. Verify signatures
2. Handle retries gracefully
3. Return 2xx status quickly
4. Process async if needed
5. Log all deliveries

### Payment Gateways
1. Always test in sandbox first
2. Handle all payment states
3. Implement idempotency
4. Log transactions comprehensively
5. Reconcile daily

### Automation Workflows
1. Test thoroughly before activating
2. Add conditions to prevent loops
3. Monitor execution logs
4. Set reasonable retry limits
5. Document workflow purpose

## Migration Guide

### From Manual Processes
1. Identify repetitive tasks
2. Create workflows for automation
3. Test with small dataset
4. Monitor for 1 week
5. Scale to full dataset

### Adding Payment Gateway
1. Obtain API credentials
2. Configure in test mode
3. Process test transactions
4. Verify webhooks work
5. Switch to production

## Troubleshooting

### API Key Issues
- **Problem:** Requests failing with 401
- **Solution:** Verify key is active and not expired

### Webhook Not Receiving
- **Problem:** Events not reaching endpoint
- **Solution:** Check endpoint URL, verify it's publicly accessible

### Payment Failing
- **Problem:** Transactions not completing
- **Solution:** Verify gateway credentials, check logs for specific error

### Workflow Not Running
- **Problem:** Scheduled workflow not executing
- **Solution:** Check if workflow is active, verify trigger configuration

## Next Steps

Phase 6 completes the integration layer. Consider:
1. Custom integration development
2. Advanced workflow conditions
3. Multi-gateway payment orchestration
4. Real-time data synchronization
5. External system connectors

## Support Resources

- API Documentation: Internal docs
- Webhook Testing: Use webhook.site for testing
- Payment Gateway Docs: Provider-specific documentation
- Community: Share workflows and integrations
