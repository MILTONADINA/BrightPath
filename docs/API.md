# BrightPath API Documentation

> **Version:** 1.0  
> **Last Updated:** 2025-12-09

## Table of Contents

1. [Authentication](#authentication)
2. [RPC Functions](#rpc-functions)
3. [Edge Functions](#edge-functions)
4. [Webhooks](#webhooks)
5. [Integration Examples](#integration-examples)

---

## Authentication

BrightPath uses Supabase Auth with JWT tokens. All API calls require:

```http
Authorization: Bearer <access_token>
```

### Get Access Token

```javascript
const { data, error } = await supabase.auth.signInWithPassword({
  email: "user@school.edu",
  password: "password",
});
const accessToken = data.session.access_token;
```

---

## RPC Functions

### Risk Scoring

#### `calculate_student_risk_score`

Calculate risk score for a student based on attendance, grades, and assignments.

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| p_student_id | uuid | Yes | Student ID |
| p_term_id | uuid | No | Term ID (null for current) |

**Returns:** `uuid` - The risk score record ID

**Example:**

```javascript
const { data, error } = await supabase.rpc("calculate_student_risk_score", {
  p_student_id: "student-uuid",
  p_term_id: null,
});
```

#### `detect_attendance_patterns`

Detect absence patterns for a student.

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| p_student_id | uuid | Yes | Student ID |

**Returns:** `integer` - Number of patterns detected

---

#### `detect_timetable_conflicts`

Find scheduling conflicts in timetable.

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| p_tenant_id | uuid | Yes | Tenant ID |

**Returns:** `integer` - Number of conflicts found

---

### Fee Processing

#### `process_fee_reminders`

Process scheduled fee reminders for all matching invoices.

**Parameters:** None (uses current date)

**Returns:** Number of reminders processed

---

### Communication

#### `update_whatsapp_delivery_status`

Update delivery status from WhatsApp webhook.

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| p_external_message_id | text | Yes | WhatsApp message ID |
| p_status | text | Yes | Status: sent, delivered, read, failed |
| p_error_message | text | No | Error message if failed |

---

## Edge Functions

### `send-whatsapp`

Send WhatsApp message via Business API.

**URL:** `POST /functions/v1/send-whatsapp`

**Headers:**

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request Body:**

```json
{
  "to": "+254712345678",
  "message": "Your payment is due",
  "template_name": "fee_reminder",
  "template_params": ["John", "10,000"]
}
```

**Response:**

```json
{
  "success": true,
  "message_id": "wamid.xxx",
  "status": "sent"
}
```

---

### `whatsapp-webhook`

Receive WhatsApp delivery status updates.

**URL:** `POST /functions/v1/whatsapp-webhook`

**Verification (GET):**
Query params: `hub.mode`, `hub.verify_token`, `hub.challenge`

**Status Update (POST):**

```json
{
  "entry": [
    {
      "changes": [
        {
          "value": {
            "statuses": [
              {
                "id": "wamid.xxx",
                "status": "delivered",
                "timestamp": "1702134567"
              }
            ]
          }
        }
      ]
    }
  ]
}
```

---

### `download-submissions`

Download all submissions for an assignment as ZIP.

**URL:** `GET /functions/v1/download-submissions?assignment_id=xxx`

**Response:** Binary ZIP file

---

### `ai-suggest-message`

Generate AI message suggestions.

**URL:** `POST /functions/v1/ai-suggest-message`

**Request Body:**

```json
{
  "recipient_type": "parent",
  "message_type": "reminder",
  "context": {
    "student_name": "John",
    "topic": "Parent-teacher meeting"
  }
}
```

---

### `ai-generate-homework`

Generate homework assignments using AI.

**URL:** `POST /functions/v1/ai-generate-homework`

**Request Body:**

```json
{
  "subject": "Mathematics",
  "topic": "Quadratic Equations",
  "grade_level": "Grade 10",
  "difficulty": "medium",
  "question_count": 10
}
```

---

### `ai-translate`

Translate text between EN/FR/SW.

**URL:** `POST /functions/v1/ai-translate`

**Request Body:**

```json
{
  "text": "Hello, how are you?",
  "source_language": "en",
  "target_language": "sw"
}
```

---

## Webhooks

### Payment Webhooks

#### M-Pesa Callback

**URL:** `POST /functions/v1/mpesa-callback`

Expected body from Safaricom:

```json
{
  "Body": {
    "stkCallback": {
      "MerchantRequestID": "xxx",
      "CheckoutRequestID": "xxx",
      "ResultCode": 0,
      "ResultDesc": "Success",
      "CallbackMetadata": {
        "Item": [
          { "Name": "Amount", "Value": 10000 },
          { "Name": "MpesaReceiptNumber", "Value": "xxx" },
          { "Name": "PhoneNumber", "Value": "254712345678" }
        ]
      }
    }
  }
}
```

### WhatsApp Webhook

See `whatsapp-webhook` Edge Function above.

---

## Integration Examples

### Complete Fee Payment Flow

```javascript
// 1. Create invoice
const { data: invoice } = await supabase
  .from("invoices")
  .insert({
    student_id: "xxx",
    amount: 50000,
    due_date: "2025-01-15",
    description: "Term 1 Fees",
  })
  .select()
  .single();

// 2. Initiate M-Pesa payment
const { data: payment } = await supabase.functions.invoke("initiate-mpesa", {
  body: {
    invoice_id: invoice.id,
    phone_number: "254712345678",
    amount: 50000,
  },
});

// 3. Payment confirmation received via webhook
// 4. Invoice marked as paid automatically
```

### Student Risk Assessment

```javascript
// Calculate risk for all students in class
const { data: students } = await supabase
  .from("students")
  .select("id")
  .eq("class_id", "class-uuid");

for (const student of students) {
  await supabase.rpc("calculate_student_risk_score", {
    p_student_id: student.id,
  });
}

// Get at-risk students
const { data: atRisk } = await supabase
  .from("student_risk_scores")
  .select("*, student:students(*)")
  .in("risk_level", ["high", "critical"])
  .order("overall_risk_score", { ascending: false });
```

### Parent-Teacher Messaging

```javascript
// Parent starts conversation
const { data: conv } = await supabase
  .from("parent_teacher_conversations")
  .insert({
    parent_id: parentId,
    teacher_id: teacherId,
    student_id: studentId,
    subject_line: "Question about homework",
  })
  .select()
  .single();

// Send message
await supabase.from("conversation_messages").insert({
  conversation_id: conv.id,
  sender_id: parentId,
  message: "Hello, I have a question about...",
});
```
