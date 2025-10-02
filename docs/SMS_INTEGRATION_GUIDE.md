# SMS Integration Guide

## Overview
The SMS integration enables schools to send automated SMS notifications to parents and staff using Africa's Talking API. This is a tenant-level integration where each school configures their own SMS credentials.

## Architecture

### Integration Ownership
- **Tenant Admins** configure SMS settings for their school
- Each tenant maintains separate API credentials
- SMS sending is isolated per tenant

### Components
1. **Database**: `sms_settings` table stores tenant SMS configuration
2. **UI**: `SMSIntegrationCard` component for configuration
3. **Edge Function**: `send-sms` handles SMS dispatch via Africa's Talking
4. **Hook**: `useSMS` provides React interface for SMS operations

## Setup Instructions

### 1. Get Africa's Talking Credentials

1. Visit [Africa's Talking](https://account.africastalking.com/)
2. Create an account or sign in
3. Navigate to Settings → API Keys
4. Copy your **Username** and **API Key**
5. Set up a **Sender ID** (approved by Africa's Talking)

### 2. Configure in Application

1. Navigate to **Integrations** page
2. Find the **SMS Integration** card
3. Enter credentials:
   - **Username**: Your Africa's Talking username
   - **API Key**: Your API key
   - **Sender ID**: Your approved sender ID (e.g., "MYSCHOOL")
4. Toggle **Use Sandbox** for testing
5. Click **Save Configuration**
6. Enable the integration using the toggle switch

### 3. Test the Integration

**Sandbox Mode** (for testing):
```typescript
// Test numbers provided by Africa's Talking
const testNumbers = [
  '+254711082306', // Test number 1
  '+254711082307', // Test number 2
];
```

**Production Mode**:
- Disable sandbox mode
- Use real phone numbers
- Monitor costs via Africa's Talking dashboard

## Database Schema

### sms_settings Table
```sql
CREATE TABLE sms_settings (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  provider TEXT NOT NULL DEFAULT 'africas_talking',
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  is_sandbox BOOLEAN NOT NULL DEFAULT true,
  api_key TEXT,
  username TEXT,
  sender_id TEXT,
  callback_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id)
);
```

### RLS Policies
- Tenant admins can manage their SMS settings
- Tenant staff can view SMS settings (read-only)
- Settings are isolated per tenant

## Usage Examples

### Send Single SMS
```typescript
import { useSMS } from '@/hooks/useSMS';
import { useAuth } from '@/contexts/AuthContext';

function MyComponent() {
  const { sendSMS } = useSMS();
  const { profile } = useAuth();

  const handleSendSMS = () => {
    sendSMS({
      tenant_id: profile.tenant_id,
      to: '+254712345678',
      message: 'Your payment has been received. Thank you!'
    });
  };

  return <button onClick={handleSendSMS}>Send SMS</button>;
}
```

### Send Bulk SMS
```typescript
const handleBulkSMS = () => {
  sendSMS({
    tenant_id: profile.tenant_id,
    to: ['+254712345678', '+254723456789', '+254734567890'],
    message: 'School closes early today at 2 PM.'
  });
};
```

### With Notification Tracking
```typescript
// Create notification record first
const { data: notification } = await supabase
  .from('notifications')
  .insert({
    tenant_id: profile.tenant_id,
    recipient_id: studentId,
    channel: 'sms',
    body: message,
    status: 'pending'
  })
  .select()
  .single();

// Send SMS and link to notification
sendSMS({
  tenant_id: profile.tenant_id,
  to: phoneNumber,
  message: message,
  notification_id: notification.id
});
```

## Edge Function API

### Endpoint
```
POST /functions/v1/send-sms
```

### Request Body
```typescript
{
  tenant_id: string;      // Required: Tenant UUID
  to: string | string[];  // Required: Phone number(s)
  message: string;        // Required: SMS content
  notification_id?: string; // Optional: Link to notification record
}
```

### Response
```typescript
{
  success: boolean;
  result: {
    SMSMessageData: {
      Message: string;
      Recipients: Array<{
        statusCode: number;
        number: string;
        status: string;
        cost: string;
        messageId: string;
      }>;
    };
  };
  recipients: string; // Formatted phone numbers
}
```

### Error Response
```typescript
{
  success: false;
  error: string;
}
```

## Phone Number Formatting

The system automatically formats phone numbers:
- Removes non-digit characters
- Adds Kenya country code (+254) if missing
- Supports both single and multiple recipients

**Input formats accepted:**
- `0712345678` → `+254712345678`
- `712345678` → `+254712345678`
- `254712345678` → `+254712345678`
- `+254712345678` → `+254712345678`

## Integration with Notifications System

SMS integrates with the notifications table:

```typescript
// Notification record is auto-updated when SMS is sent
{
  status: 'sent',           // Updated from 'pending'
  sent_at: timestamp,       // Timestamp of successful send
  metadata: {               // Africa's Talking response
    messageId: '...',
    cost: '...',
    status: '...'
  }
}
```

## Cost Management

### Pricing
- Check [Africa's Talking pricing](https://africastalking.com/pricing)
- Costs vary by country and message length
- Sandbox mode is free but limited

### Monitoring
1. View costs in Africa's Talking dashboard
2. Set up billing alerts
3. Monitor usage via dashboard analytics
4. Track costs per message in API responses

## Security

### Credentials Storage
- API keys stored encrypted in database
- Only accessible to tenant admins
- Protected by Row-Level Security (RLS)
- Never exposed in client-side code

### RLS Policies
```sql
-- Admins manage settings
CREATE POLICY "Tenant admins manage SMS settings"
ON sms_settings FOR ALL
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'))
);

-- Staff view settings
CREATE POLICY "Tenant staff view SMS settings"
ON sms_settings FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()));
```

### Best Practices
1. Use sandbox mode for testing
2. Never hardcode API keys
3. Validate phone numbers before sending
4. Implement rate limiting for bulk SMS
5. Monitor for suspicious activity

## Troubleshooting

### Common Issues

**1. SMS not sending**
- Verify credentials are correct
- Check if integration is enabled
- Ensure tenant has SMS settings configured
- Verify phone number format

**2. "SMS integration not configured" error**
- Check if `sms_settings` record exists for tenant
- Verify `is_enabled = true`
- Ensure API key and username are set

**3. Invalid phone number**
- Use E.164 format: +[country code][number]
- Remove spaces and special characters
- Verify country code is correct

**4. Sandbox limitations**
- Sandbox only sends to test numbers
- Switch to production for real numbers
- Check Africa's Talking sandbox documentation

**5. High costs**
- Review message length (SMS charged per 160 chars)
- Consider message batching
- Use templates to reduce length
- Monitor via Africa's Talking dashboard

### Debugging

**Enable detailed logging**:
```typescript
// The edge function logs all requests
// Check edge function logs in Supabase dashboard
console.log('SMS request:', { tenant_id, to, message });
```

**Check Africa's Talking status**:
- Visit [Africa's Talking Status Page](https://status.africastalking.com/)
- Check for API outages
- Review rate limits

## Feature Flags

SMS integration respects tenant plan limits:
- Check `feature_catalog` for SMS capabilities
- Verify tenant's plan includes SMS
- Implement usage limits per plan tier

## Future Enhancements

1. **Delivery Reports**: Track SMS delivery status
2. **Message Templates**: Pre-defined SMS templates
3. **Scheduling**: Schedule SMS for later delivery
4. **Analytics**: SMS delivery metrics dashboard
5. **Multi-Provider**: Support for additional SMS providers
6. **Cost Tracking**: Built-in cost monitoring
7. **Opt-out Management**: Handle SMS unsubscribes

## Support

**Africa's Talking Support**:
- Email: support@africastalking.com
- Docs: https://developers.africastalking.com/docs
- Slack: https://slackin-africastalking.herokuapp.com/

**Application Support**:
- Check edge function logs in Supabase dashboard
- Review notification records for status
- Test in sandbox mode first
