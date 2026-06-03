# Error Contract

> Standardized error responses for BrightPath backend API

---

## Standard Error Shape

All API errors follow this structure:

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "details": [
    { "field": "email", "message": "must be a valid email" }
  ],
  "timestamp": "2026-01-08T21:00:00.000Z",
  "path": "/api/students"
}
```

---

## HTTP Status Codes

| Code | Usage |
|------|-------|
| 200 | Success (GET, PUT, PATCH) |
| 201 | Created (POST) |
| 204 | No Content (DELETE) |
| 400 | Bad Request - validation errors |
| 401 | Unauthorized - missing/invalid token |
| 403 | Forbidden - insufficient permissions |
| 404 | Not Found - resource doesn't exist |
| 409 | Conflict - duplicate resource |
| 422 | Unprocessable Entity - business rule violation |
| 500 | Internal Server Error |

---

## Error Codes

| Code | Message | When |
|------|---------|------|
| `AUTH_REQUIRED` | Authentication required | No token provided |
| `AUTH_INVALID` | Invalid authentication token | Token expired/malformed |
| `FORBIDDEN` | Insufficient permissions | Role not allowed |
| `TENANT_MISMATCH` | Access denied for this tenant | Cross-tenant access attempt |
| `NOT_FOUND` | Resource not found | Entity doesn't exist |
| `VALIDATION_ERROR` | Validation failed | DTO validation failure |
| `DUPLICATE` | Resource already exists | Unique constraint violation |
| `BUSINESS_RULE` | Business rule violation | Domain logic rejection |

---

## NestJS Exception Filters

Backend uses NestJS built-in exceptions:
- `BadRequestException` → 400
- `UnauthorizedException` → 401
- `ForbiddenException` → 403
- `NotFoundException` → 404
- `ConflictException` → 409
- `InternalServerErrorException` → 500

---

## Frontend Error Handling

Frontend expects errors in this shape and handles via React Query's `onError` callbacks.
