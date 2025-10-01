# Data Setup Guide

## Quick Setup: Load Demo Data

Your system includes a comprehensive seed data file at `supabase/seed.sql` with:
- ✅ Demo tenant (Green Valley Academy - Kenya)
- ✅ 1 School with complete profile
- ✅ 1 Academic Year (2025) with 3 Terms
- ✅ 4 Programs (Form 1-4)
- ✅ 15 Courses (Mathematics, English, Kiswahili, Sciences, etc.)
- ✅ 4 Class Sections
- ✅ 10 Demo Students with realistic profiles
- ✅ Enrollments linking students to classes
- ✅ 4 Fee Profiles with sample invoices
- ✅ Sample assessment with grades
- ✅ Notification templates

## How to Load Seed Data

### Step 1: Access Your Backend
Click the button below to open your backend:

<lov-actions>
<lov-open-backend>Open Backend</lov-open-backend>
</lov-actions>

### Step 2: Run the Seed Script
1. In the backend interface, navigate to the **SQL Editor**
2. Copy the entire contents of `supabase/seed.sql`
3. Paste it into the SQL Editor
4. Click **Run** to execute

### Step 3: Verify Data Loaded
After running the seed script, you can verify by checking:
- **Tables** → `tenants` should have "Green Valley Academy"
- **Tables** → `students` should have 10 demo students
- **Tables** → `academic_years` should have "2025 Academic Year"

## What Gets Created

### 🏫 School Setup
- **Tenant**: Green Valley Academy (Kenya)
- **Currency**: KES (Kenyan Shilling)
- **Country**: Kenya
- **Type**: Secondary School

### 📚 Academic Structure
- **Academic Year**: 2025 (Jan 6 - Nov 30)
- **Terms**: Term 1 (current), Term 2, Term 3
- **Programs**: Form 1, Form 2, Form 3, Form 4
- **Courses**: 15+ subjects across different forms

### 👨‍🎓 Students
- 10 demo students with:
  - Full profiles (names, emails, phones)
  - Guardian information
  - Admission numbers (STU0001-STU0010)
  - Active enrollments in Form 1 classes

### 💰 Fees & Finance
- Tuition Fee: KES 15,000
- Activity Fee: KES 2,000
- Exam Fee: KES 1,500
- Transport Fee: KES 5,000 (optional)
- 5 Sample invoices (some paid, some pending)

### 📊 Grades
- Mathematics CAT 1 assessment
- Sample grades for Form 1 East students
- Verified grades with score distribution

## Creating Your Own Data

After loading seed data (or instead of it), you can create your own:

### 1. Academic Setup
Navigate to **Academic Setup** and create:
- Academic Year
- Terms within the year
- Programs (e.g., Grade 9, Grade 10)
- Courses for each program
- Class sections

### 2. Staff Management
Go to **Staff** → **Staff Directory**:
- Add teachers with employee numbers
- Assign departments and qualifications
- Set hire dates

### 3. Student Enrollment
Go to **Students**:
- Add individual students with admission numbers
- Fill in guardian information
- Enroll students in class sections

### 4. Fee Structures
Go to **Fees** → **Fee Profiles**:
- Create fee profiles for different terms/classes
- Set mandatory and optional fees
- Generate invoices for students

### 5. Timetable
Go to **Timetable**:
- Create time slots for each class
- Assign teachers to courses
- Set room numbers

## Demo Credentials

The seed data creates profile records but **NOT auth.users** entries. You'll need to:

1. **Sign up** through the UI with any email
2. Complete the **Setup Wizard** to create your own school
3. OR manually link a profile to the demo tenant by updating the `profiles` table

## Troubleshooting

### "Duplicate key value violates unique constraint"
- The seed data was already loaded
- You can safely ignore this error
- Check if data exists in the tables

### "Foreign key violation"
- Some referenced data doesn't exist
- Run the entire seed.sql file, not just portions

### "No rows returned"
- Data loaded successfully but you need to authenticate
- Sign up through the UI to create a user account
- The system will link you to the demo tenant

## Next Steps

After loading data:
1. ✅ **Test Authentication**: Sign up with a new account
2. ✅ **Verify Setup Wizard**: Complete school setup
3. ✅ **Test RBAC**: Ensure proper permissions
4. ✅ **Navigate Modules**: Check all features work
5. ✅ **Generate Reports**: Test analytics and reports
6. ✅ **Create Invoices**: Test fee management
7. ✅ **Mark Attendance**: Test attendance tracking
8. ✅ **Enter Grades**: Test grade entry and verification

## Production Deployment

For production:
- **DO NOT** use seed data
- Create your own school data through the UI
- Set up proper email verification
- Configure external services (M-Pesa, SMS, WhatsApp)
- Review all validation rules
- Test all user roles and permissions
