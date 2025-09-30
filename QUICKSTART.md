# 🚀 SchoolHub Quick Start Guide

## Prerequisites
- Node.js 18+ installed
- Supabase account and project
- Git

## Setup Instructions (5 minutes)

### 1. Install Dependencies
```bash
cd africa-hub
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the `africa-hub` directory:

```env
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-anon-key
```

Get these values from your Supabase project dashboard:
- Go to Settings → API
- Copy the "Project URL" and "anon/public" key

### 3. Run Database Migrations
```bash
# Option A: Using Supabase CLI (recommended)
supabase link --project-ref your-project-ref
supabase db push

# Option B: Via Supabase Dashboard SQL Editor
# Copy the contents of:
# - supabase/migrations/20250930093624_*.sql
# - supabase/migrations/20250930093706_*.sql
# Paste and run in SQL Editor
```

### 4. Load Seed Data
```bash
# Option A: Using Supabase CLI
supabase db reset  # This runs migrations + seed

# Option B: Via Supabase Dashboard SQL Editor
# Copy contents of supabase/seed.sql
# Paste and run in SQL Editor
```

### 5. Start Development Server
```bash
npm run dev
```

Your app should now be running at `http://localhost:5173`

## First Login

### Create Your Admin Account
1. Go to `http://localhost:5173/auth`
2. Click "Sign Up"
3. Fill in:
   - **Email**: admin@yourschool.com
   - **Password**: (your choice)
   - **Full Name**: Your Name
   - **School Name**: Green Valley Academy (or use the demo)
   - **Country**: Kenya
   - **School Type**: Secondary

4. Click "Sign Up"
5. You'll be redirected to the dashboard

## What You Should See

### Dashboard (`/dashboard`)
- Welcome message with your name
- Statistics showing:
  - Total Students: 10 (from seed data)
  - Active Courses: 15+
  - Pending Fees: Real amounts
  - Attendance: 94%

### Students Page (`/students`)
- 10 demo students loaded from seed data
- Search functionality
- "Add Student" button works
- Student status management

### Academic Setup (`/academic-setup`)
- Academic Years tab (fully functional)
- Terms, Programs, Classes, Courses tabs (structure ready)
- Add/Edit/Delete academic years

## Test Features

### 1. Add a New Student
1. Go to `/students`
2. Click "Add Student"
3. Fill in the form
4. Submit
5. Student should appear in the list

### 2. Create Academic Year
1. Go to `/academic-setup`
2. Click "Add Academic Year"
3. Enter: "2026 Academic Year", dates, mark as current
4. Save
5. Year appears in the table

### 3. Check Feature Flags
The demo tenant has **Gold** tier access, which includes:
- ✅ Exams & Grades (Free tier)
- ✅ Fee Management (Free tier)
- ✅ Mobile Money Payments (Silver tier)
- ✅ Timetable (Silver tier)
- ✅ Assignments (Gold tier)
- ✅ Library (Gold tier)
- ✅ Offline Mode (Gold tier)

## Troubleshooting

### Seed Data Not Loading
```bash
# Check if tables exist
# In Supabase SQL Editor:
SELECT * FROM tenants;

# If empty, re-run seed script
```

### Students Not Showing
1. Open browser DevTools (F12)
2. Check Console for errors
3. Verify Supabase connection
4. Check Network tab for failed requests

### Cannot Create Students
1. Verify you're logged in as admin
2. Check RLS policies in Supabase
3. Review console errors

## Next Steps

Once everything is working:

1. **Explore the codebase**:
   - `src/hooks/` - Database operations
   - `src/pages/` - Main pages
   - `src/components/` - Reusable components

2. **Review TODO list**:
   - Grades Management (needs implementation)
   - Fee Management (needs implementation)
   - Attendance (needs implementation)
   - Timetable (needs implementation)
   - Staff Management (needs implementation)

3. **Read IMPLEMENTATION_GUIDE.md** for detailed architecture

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **UI**: Tailwind CSS + shadcn/ui
- **Backend**: Supabase (PostgreSQL + Auth + Edge Functions)
- **State Management**: TanStack Query (React Query)
- **Forms**: React Hook Form + Zod
- **Icons**: Lucide React

## Key Features Implemented

✅ Authentication & Authorization
✅ Multi-tenant Architecture
✅ Role-based Access Control
✅ Feature Flags & Subscription Tiers
✅ Students Management (CRUD)
✅ Academic Structure Management
✅ Real-time Dashboard Statistics
✅ Seed Data Script

## Support

Check these files for detailed info:
- `IMPLEMENTATION_GUIDE.md` - Complete implementation details
- `supabase/seed.sql` - Demo data structure
- Browser DevTools Console - Real-time errors and logs

---

**You're ready to start developing! 🎉**
