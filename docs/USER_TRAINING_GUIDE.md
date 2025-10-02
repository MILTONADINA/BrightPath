# SchoolHub User Training Guide

## Table of Contents
1. [Getting Started](#getting-started)
2. [Admin Users](#admin-users)
3. [Teachers](#teachers)
4. [Finance Officers](#finance-officers)
5. [Parents](#parents)
6. [Best Practices](#best-practices)

---

## Getting Started

### First Login
1. Navigate to your school's SchoolHub URL
2. Click "Sign Up" and enter your email
3. Check your email for verification link
4. Set your password (minimum 8 characters)
5. Complete your profile information

### Dashboard Overview
- **Quick Stats**: View key metrics at a glance
- **Quick Actions**: Access frequently used features
- **Recent Activity**: See what's happening in your school
- **Alerts**: Important notifications and reminders

---

## Admin Users

### Initial Setup

#### 1. School Configuration
**Path**: Settings → School Settings

- Enter school name, logo, and contact information
- Set academic calendar (terms, holidays)
- Configure school types and levels
- Set up country-specific settings

#### 2. Academic Structure Setup
**Path**: Academic Setup

**Academic Years**
1. Click "Create Academic Year"
2. Set start and end dates
3. Mark as current year
4. Save

**Terms**
1. Select academic year
2. Click "Add Term"
3. Enter term name, dates
4. Set as current term if applicable

**Programs & Classes**
1. Create programs (e.g., Primary, Secondary)
2. Add class sections under each program
3. Set capacity for each class

**Courses**
1. Navigate to Courses tab
2. Add course name, code, credits
3. Assign to program
4. Link to department (optional)

#### 3. User Management

**Adding Staff**
1. Go to Staff → Add Staff
2. Enter staff details
3. Assign role (Teacher, Finance, etc.)
4. Assign department (if applicable)
5. Set employment details

**Adding Students**
1. Go to Students → Add Student
2. Fill in student information
3. Add guardian details
4. Assign admission number
5. Upload student photo (optional)

**Bulk Import**
- Download CSV template
- Fill in student/staff data
- Upload CSV file
- Review and confirm import

#### 4. Fee Structure Setup
**Path**: Fees → Fee Profiles

1. Create fee profile (e.g., "Form 1 Term 1 Fees")
2. Set amount and description
3. Assign to class/term
4. Mark as mandatory or optional
5. Save fee profile

#### 5. Integration Setup

**M-Pesa Configuration**
1. Go to Settings → Integrations
2. Enable M-Pesa
3. Enter Shortcode, Consumer Key, Consumer Secret, Passkey
4. Test with sandbox first
5. Switch to production when ready

**SMS Configuration**
1. Enable SMS integration
2. Enter Africa's Talking credentials
3. Configure sender ID
4. Test message sending

**WhatsApp Configuration**
1. Enable WhatsApp Business API
2. Enter phone number ID and access token
3. Configure webhook
4. Test message delivery

### Daily Operations

#### Student Enrollment
1. Review new admissions
2. Assign to appropriate class
3. Generate invoice for fees
4. Send welcome message to guardians

#### Staff Management
1. Review staff assignments
2. Monitor attendance
3. Update staff records as needed
4. Generate staff reports

---

## Teachers

### Getting Started

#### Dashboard Overview
- View your assigned classes
- See upcoming classes and assessments
- Check recent student submissions
- Review grade pending tasks

### Class Management

#### Taking Attendance
**Path**: Attendance → Mark Attendance

1. Select class and date
2. Mark students as Present/Absent/Late/Excused
3. Add notes if needed
4. Submit attendance

**Bulk Attendance**
- Use "Mark All Present" for efficiency
- Adjust individual students as needed

#### Creating Assessments
**Path**: Grades → Assessments → Create Assessment

1. Select class and course
2. Choose assessment type (Test/Exam/Assignment)
3. Set total marks and passing marks
4. Set assessment date
5. Save as draft or publish

#### Grade Entry
**Path**: Grades → Grade Entry

1. Select assessment
2. Enter scores for each student
3. Add remarks if needed
4. Submit for verification

**Bulk Grade Entry**
- Use spreadsheet view for efficiency
- Copy/paste grades from Excel
- Auto-calculate grade letters

### Communication

#### Sending Messages
**Path**: Communication → Compose

1. Select recipients (Class/Students/Parents)
2. Choose channel (SMS/Email/WhatsApp)
3. Write message or use template
4. Preview and send

**Message Templates**
- Use saved templates for common messages
- Create custom templates for your needs
- Include student-specific variables

### Reports

#### Student Progress Reports
1. Navigate to Reports
2. Select term and class
3. Choose report type
4. Generate PDF
5. Download or email to parents

---

## Finance Officers

### Fee Management

#### Creating Invoices
**Path**: Fees → Invoices → Create Invoice

**Single Invoice**
1. Select student and term
2. Add fee items from profiles
3. Set due date
4. Review total amount
5. Generate invoice

**Bulk Invoicing**
1. Select class or multiple students
2. Choose fee profile
3. Set due date
4. Generate all invoices at once

#### Recording Payments
**Path**: Fees → Payments → Record Payment

1. Search for student/invoice
2. Enter payment amount
3. Select payment method
4. Enter payment reference
5. Save payment
6. Generate receipt

#### M-Pesa Payments
**Path**: Fees → M-Pesa Payments

1. Student initiates payment via phone
2. System automatically matches payment to invoice
3. Receipt generated and sent via SMS
4. Invoice updated automatically

### Reports

#### Financial Reports
**Path**: Reports → Financial

- **Collection Summary**: Total fees collected by period
- **Outstanding Fees**: Unpaid invoices by class/student
- **Payment Methods**: Breakdown by payment type
- **Fee Defaulters**: Students with overdue payments

#### Sending Reminders
**Path**: Fees → Reminders

1. Set criteria (days overdue)
2. Select students
3. Choose notification channel
4. Send reminders

---

## Parents

### Getting Started

#### First Time Access
1. Receive invitation email/SMS from school
2. Verify your identity (OTP verification)
3. Set up your account
4. Link to your child's profile

### Viewing Student Information

#### Dashboard
- View all your children
- See recent grades and attendance
- Check fee balances
- Read school announcements

#### Academic Progress
**Path**: Student → Grades

- View term grades by subject
- See assessment scores
- Download report cards
- Track progress over time

#### Attendance History
**Path**: Student → Attendance

- View attendance calendar
- See attendance statistics
- Check absence reasons
- View late arrivals

### Fee Payments

#### Viewing Fees
**Path**: Student → Fees

- See all invoices (paid/unpaid)
- View payment history
- Check outstanding balance
- Download receipts

#### Making Payments

**M-Pesa Payment**
1. Select invoice to pay
2. Enter amount (full or partial)
3. Enter M-Pesa phone number
4. Confirm payment
5. Enter M-Pesa PIN on your phone
6. Receive confirmation SMS

**Manual Payment**
1. Pay via bank/cash at school
2. Keep receipt
3. School updates system
4. Receive confirmation

### Communication

#### Receiving Messages
- Get notifications via SMS/Email/WhatsApp
- View message history in portal
- Respond to school messages

#### Contacting School
**Path**: Communication → Contact School

1. Select teacher/admin
2. Write message
3. Send inquiry
4. Receive response notification

---

## Best Practices

### For Admins

#### Data Management
- Regular backups (automated)
- Review data quality monthly
- Archive old academic years
- Maintain accurate student records

#### Security
- Use strong passwords
- Don't share admin credentials
- Review user access regularly
- Enable 2FA for admin accounts

#### Performance
- Archive old data periodically
- Monitor system usage
- Optimize large reports
- Schedule bulk operations during off-peak hours

### For Teachers

#### Grade Entry
- Enter grades promptly after assessments
- Double-check scores before submission
- Add meaningful comments
- Submit for verification on time

#### Attendance
- Take attendance at start of each session
- Mark attendance daily
- Add notes for absences
- Review attendance trends

#### Communication
- Use templates for efficiency
- Send timely updates to parents
- Keep messages professional
- Respond to parent inquiries promptly

### For Finance Officers

#### Fee Management
- Generate invoices at term start
- Send reminders for overdue payments
- Reconcile payments daily
- Generate financial reports weekly

#### Payment Processing
- Verify payment details before recording
- Generate receipts immediately
- Track M-Pesa reconciliation
- Handle payment disputes promptly

### For Parents

#### Staying Informed
- Check portal regularly
- Enable push notifications
- Read school announcements
- Attend parent meetings

#### Fee Payments
- Pay fees on time
- Keep payment receipts
- Report payment issues immediately
- Use M-Pesa for convenience

---

## Common Issues & Solutions

### Login Problems
**Issue**: Forgot password
**Solution**: Click "Forgot Password" → Enter email → Check email → Set new password

**Issue**: Account locked
**Solution**: Contact school admin to unlock account

### Grade Entry Issues
**Issue**: Can't find student in assessment
**Solution**: Verify student is enrolled in the class for current term

**Issue**: Grades not saving
**Solution**: Check internet connection, refresh page, try again

### Payment Issues
**Issue**: M-Pesa payment not reflecting
**Solution**: Wait 5 minutes for callback → Check payment status → Contact finance if still pending

**Issue**: Paid but invoice still showing
**Solution**: Contact finance office with payment reference

### Technical Support

#### Getting Help
1. Check this training guide
2. Review FAQ section
3. Contact school admin
4. Email: support@yourschool.com
5. Phone: [School Contact]

#### Reporting Bugs
- Describe the issue clearly
- Include screenshots if possible
- Note any error messages
- Mention steps to reproduce

---

## Quick Reference

### Common Shortcuts
- `Alt + D` → Dashboard
- `Alt + S` → Students
- `Alt + G` → Grades
- `Alt + F` → Fees
- `Alt + A` → Attendance

### Mobile Access
- Download SchoolHub mobile app (if available)
- Access via mobile browser
- All features responsive
- Optimized for touch

### Support Resources
- **User Guide**: [Link to detailed documentation]
- **Video Tutorials**: [Link to video library]
- **FAQ**: [Link to frequently asked questions]
- **Support Email**: support@schoolhub.com

---

## Appendix

### Glossary of Terms

- **Academic Year**: Full school year (e.g., 2024/2025)
- **Term**: Division of academic year (typically 3 terms)
- **Assessment**: Test, exam, or assignment
- **RLS**: Row Level Security (data protection)
- **M-Pesa**: Mobile payment system
- **Bulk Operation**: Action on multiple records at once
- **Invoice**: Bill for school fees
- **Receipt**: Proof of payment
- **Guardian**: Parent or legal guardian
- **Admission Number**: Unique student identifier

### Keyboard Shortcuts
- `Ctrl/Cmd + S` → Save
- `Esc` → Close dialog
- `Tab` → Next field
- `Shift + Tab` → Previous field

---

**Need More Help?**
Contact your school administrator or refer to the detailed documentation at [docs link].
