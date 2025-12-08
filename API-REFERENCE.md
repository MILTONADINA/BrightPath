# API Reference

## Authentication

All API requests require a JWT token:

```
Authorization: Bearer <jwt_token>
```

## Base URL

```
Production: https://api.schoolhub.africa
Local:      http://localhost:54321
```

## REST Endpoints

### Students

```
GET    /rest/v1/students              # List students
POST   /rest/v1/students              # Create student
GET    /rest/v1/students?id=eq.{id}   # Get student
PATCH  /rest/v1/students?id=eq.{id}   # Update student
DELETE /rest/v1/students?id=eq.{id}   # Delete student
```

### Classes

```
GET    /rest/v1/classes               # List classes
POST   /rest/v1/classes               # Create class
```

### Assessments

```
GET    /rest/v1/assessments           # List assessments
POST   /rest/v1/assessments           # Create assessment
GET    /rest/v1/grades?student_id=eq.{id}  # Get grades
```

### Invoices & Payments

```
GET    /rest/v1/invoices              # List invoices
POST   /rest/v1/invoices              # Create invoice
POST   /rest/v1/rpc/record_payment_atomic  # Record payment
```

## RPC Functions

### Dashboard Stats

```typescript
POST /rest/v1/rpc/get_dashboard_stats
Response: { students: 150, attendance: 95.2, ... }
```

### Fee Summary

```typescript
POST /rest/v1/rpc/get_fee_summary
Body: { student_id: "uuid" }
Response: { total: 50000, paid: 30000, balance: 20000 }
```

## Filtering

Use PostgREST operators:

```
?status=eq.active           # Equals
?name=ilike.*john*          # Case-insensitive like
?created_at=gte.2024-01-01  # Greater than or equal
?select=id,name,email       # Select fields
?order=created_at.desc      # Order by
?limit=10&offset=0          # Pagination
```

## Error Responses

```json
{
  "code": "PGRST116",
  "message": "The result contains 0 rows",
  "details": null
}
```

## Rate Limits

- 100 requests/minute per user
- 1000 requests/minute per tenant
