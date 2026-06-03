# Route & Button Wiring Checklist

## Legend
- ✅ Working
- ⚠️ Partial issues
- ❌ Broken
- ⏳ Not tested

---

## Public Routes (No Auth Required)

| Route | Page Loads | Buttons Work | API Calls | Status |
|-------|------------|--------------|-----------|--------|
| `/` | ⏳ | ⏳ | ⏳ | ⏳ |
| `/login` | ⏳ | ⏳ | ⏳ | ⏳ |
| `/register` | ⏳ | ⏳ | ⏳ | ⏳ |
| `/forgot-password` | ⏳ | ⏳ | ⏳ | ⏳ |

---

## Authenticated Routes

### Dashboard (All Roles)

| Route | Page Loads | Buttons Work | API Calls | Status |
|-------|------------|--------------|-----------|--------|
| `/dashboard` | ⏳ | ⏳ | ⏳ | ⏳ |

### School Admin Routes

| Route | Page Loads | Buttons Work | API Calls | Status | Notes |
|-------|------------|--------------|-----------|--------|-------|
| `/students` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/staff` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/classes` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/academics` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/finance` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/communication` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/reports` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/settings` | ⏳ | ⏳ | ⏳ | ⏳ | |

### Teacher Routes

| Route | Page Loads | Buttons Work | API Calls | Status | Notes |
|-------|------------|--------------|-----------|--------|-------|
| `/teacher/dashboard` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/teacher/classes` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/teacher/grades` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/teacher/assignments` | ⏳ | ⏳ | ⏳ | ⏳ | |

### Parent Routes

| Route | Page Loads | Buttons Work | API Calls | Status | Notes |
|-------|------------|--------------|-----------|--------|-------|
| `/parent/dashboard` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/parent/children` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/parent/fees` | ⏳ | ⏳ | ⏳ | ⏳ | |

### Platform Admin Routes

| Route | Page Loads | Buttons Work | API Calls | Status | Notes |
|-------|------------|--------------|-----------|--------|-------|
| `/platform` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/platform/tenants` | ⏳ | ⏳ | ⏳ | ⏳ | |
| `/platform/subscriptions` | ⏳ | ⏳ | ⏳ | ⏳ | |

---

## Button/Action Inventory

### Global Actions

| Location | Button/Action | Expected Behavior | Status | Notes |
|----------|---------------|-------------------|--------|-------|
| Header | User menu | Opens dropdown | ⏳ | |
| Header | Logout | Clears session, redirects | ⏳ | |
| Sidebar | Menu items | Navigate to route | ⏳ | |

### CRUD Actions (Per Module)

| Module | Create | Read | Update | Delete | Status |
|--------|--------|------|--------|--------|--------|
| Students | ⏳ | ⏳ | ⏳ | ⏳ | ⏳ |
| Staff | ⏳ | ⏳ | ⏳ | ⏳ | ⏳ |
| Classes | ⏳ | ⏳ | ⏳ | ⏳ | ⏳ |

---

## Testing Progress

| Phase | Routes Tested | Issues Found |
|-------|---------------|--------------|
| Public routes | 0/4 | 0 |
| Auth flows | 0/3 | 0 |
| Dashboard | 0/1 | 0 |
| Student management | 0/X | 0 |
| Staff management | 0/X | 0 |
| Academics | 0/X | 0 |
| Finance | 0/X | 0 |
