# Administrator Guide

## Table of Contents

1. [Getting Started](#getting-started)
2. [User Management](#user-management)
3. [System Configuration](#system-configuration)
4. [Security & Compliance](#security-compliance)
5. [Monitoring & Maintenance](#monitoring-maintenance)
6. [Troubleshooting](#troubleshooting)

## Getting Started

### Initial Setup

1. **Complete Onboarding**
   - Navigate to `/onboarding`
   - Enter school information
   - Configure academic calendar
   - Set up initial users

2. **Configure System Settings**
   - Go to Settings > System
   - Set timezone and locale
   - Configure email settings
   - Set up payment gateways

3. **Set Up Academic Structure**
   - Create academic years
   - Add programs and classes
   - Set up departments
   - Configure grading scales

### Dashboard Overview

The admin dashboard (`/`) provides:
- Student enrollment statistics
- Recent activities
- Fee collection overview
- System health status
- Quick actions

## User Management

### Adding Users

#### Staff Members
1. Go to `/staff`
2. Click "Add Staff Member"
3. Fill in required information:
   - Full name
   - Email (must be whitelisted)
   - Phone number
   - Role (Teacher, HOD, Principal, etc.)
   - Department
4. User receives email invitation

#### Students
1. Go to `/students`
2. Click "Add Student"
3. Enter student details:
   - Personal information
   - Guardian information
   - Admission details
   - Medical information
4. Assign to class section
5. Generate admission number

#### Parents
Parents are automatically linked when:
- Student is added with guardian email
- Parent creates account using invitation

### Email Whitelisting

For security, staff emails must be pre-approved:

1. Go to `/settings/email-whitelist`
2. Click "Add Email"
3. Enter:
   - Email address
   - First and last name
   - User type (teacher, admin, etc.)
   - School assignment
   - Expiry date (optional)
4. User can now sign up with that email

#### Bulk Import
Upload CSV with columns:
```csv
email,first_name,last_name,user_type,expires_at
teacher@school.edu,John,Doe,teacher,2025-12-31
```

### Role Management

#### Available Roles
- **Owner**: Full system access, billing management
- **Admin**: User management, system configuration
- **Principal**: Academic oversight, reporting
- **HOD**: Department management, teacher oversight
- **Teacher**: Grade management, attendance
- **Finance**: Fee management, payments
- **Parent**: View child's information
- **Student**: View own information, grades

#### Assigning Roles
1. Go to user profile
2. Click "Manage Roles"
3. Select appropriate roles
4. Save changes

## System Configuration

### Academic Calendar

#### Academic Years
1. Navigate to `/settings/academic-years`
2. Create new academic year:
   - Name (e.g., "2024-2025")
   - Start and end dates
   - Mark as current year
3. Create terms within academic year:
   - Term 1, 2, 3
   - Dates for each term

#### Public Holidays
1. Go to `/calendar`
2. Click "Add Event"
3. Select "Public Holiday"
4. Choose country preset or add manually
5. Holidays sync automatically for selected country

### Grading System

1. Navigate to `/settings/grading`
2. Configure grade scale:
   - Grade letters (A, B, C, etc.)
   - Score ranges
   - Grade points
   - Descriptions
3. Set passing grade
4. Configure assessment types:
   - Exams (40%)
   - Quizzes (20%)
   - Assignments (40%)

### Fee Structure

1. Go to `/settings/fees`
2. Create fee profiles:
   - Name (e.g., "Grade 10 Term 1 Fees")
   - Amount
   - Class section
   - Term
   - Mandatory/Optional
3. Fees apply automatically to enrolled students

### Communication Settings

1. Navigate to `/settings/communication`
2. Configure:
   - Who can message whom
   - Bulk message permissions
   - Approval requirements
   - Parent access settings

### Payment Gateways

#### M-Pesa Setup
1. Go to `/integrations`
2. Click "Configure M-Pesa"
3. Enter:
   - Consumer Key
   - Consumer Secret
   - Shortcode
   - Passkey
4. Test connection
5. Enable gateway

#### Bank Integration
1. Select "Bank Transfer"
2. Enter bank details
3. Configure auto-reconciliation
4. Set notification preferences

## Security & Compliance

### Multi-Factor Authentication

#### Enforcing MFA
1. Go to `/security`
2. Enable MFA requirement
3. Set grace period for setup
4. Users must configure MFA on next login

#### MFA Methods
- TOTP (Google Authenticator, Authy)
- SMS (if enabled)
- Email codes

### Audit Logs

View all system activities:
1. Navigate to `/security/audit-logs`
2. Filter by:
   - User
   - Action type
   - Date range
   - Resource type
3. Export logs for compliance

### Session Management

1. Go to `/security/sessions`
2. View active sessions
3. Force logout suspicious sessions
4. Configure session timeout

### Data Privacy

#### GDPR Compliance
1. Enable data consent tracking
2. Users can:
   - Request data export
   - Request data deletion
   - Revoke consent
3. Maintain consent records

#### Data Retention
Configure in `/settings/privacy`:
- Log retention period
- Backup retention
- Inactive account handling

## Monitoring & Maintenance

### System Health

Dashboard at `/monitoring` shows:
- Database performance
- API response times
- Error rates
- Storage usage
- Active users

### Performance Metrics

Monitor key metrics:
- Average page load time
- Database query performance
- Failed requests
- Webhook delivery rates

### Error Tracking

1. Go to `/monitoring/errors`
2. View error logs:
   - Error type and severity
   - Affected users
   - Stack traces
   - Frequency
3. Mark errors as resolved

### Backups

#### Automated Backups
- Daily database backups (retained 30 days)
- Weekly full backups (retained 90 days)
- Monthly archives (retained 1 year)

#### Manual Backup
1. Go to `/settings/backups`
2. Click "Create Backup"
3. Wait for completion
4. Download backup file

#### Restore
1. Go to `/settings/backups`
2. Select backup to restore
3. Confirm restoration
4. System restarts automatically

### Feature Flags

Control feature availability:
1. Navigate to `/monitoring/feature-flags`
2. Toggle features:
   - Enable/disable for all users
   - Enable for specific roles
   - Gradual rollout percentages

## Troubleshooting

### Common Issues

#### Users Can't Login
- Check if email is whitelisted
- Verify MFA is configured (if required)
- Check account status (active/suspended)
- Review session limits

#### Grades Not Showing
- Verify assessment is released
- Check RLS policies
- Confirm student enrollment
- Review workflow status

#### Payment Failures
- Test payment gateway connection
- Check API credentials
- Review transaction logs
- Verify bank account details

#### Slow Performance
- Check system health dashboard
- Review database query logs
- Clear browser cache
- Check network connectivity

### Getting Help

1. **Documentation**: Check `/docs`
2. **Error Logs**: Review `/monitoring/errors`
3. **Audit Trail**: Check `/security/audit-logs`
4. **Support**: Contact technical support

### Best Practices

1. **Regular Backups**: Schedule and verify
2. **Monitor Health**: Check dashboard daily
3. **Review Logs**: Weekly security review
4. **Update Documentation**: Keep guides current
5. **Train Users**: Regular training sessions
6. **Test Changes**: Use test environment first
7. **Security Audits**: Monthly reviews

## Advanced Features

### API Access

1. Go to `/integrations/api-keys`
2. Create API key
3. Set permissions
4. Configure rate limits
5. Use in external systems

### Webhooks

Configure webhooks for events:
1. Navigate to `/integrations/webhooks`
2. Add webhook endpoint
3. Select events to monitor
4. Configure retry logic
5. Test webhook delivery

### Automation Workflows

Create automated workflows:
1. Go to `/integrations/automation`
2. Click "New Workflow"
3. Choose trigger (e.g., "New student enrolled")
4. Add conditions
5. Define actions (e.g., "Send welcome email")
6. Test and activate

### Batch Operations

For bulk updates:
1. Navigate to `/batch-operations`
2. Select operation type
3. Upload CSV or select records
4. Review changes
5. Execute batch operation
6. Monitor progress

## Compliance & Reporting

### Generate Reports
1. Academic performance reports
2. Financial reports
3. Attendance summaries
4. Audit reports

### Export Data
- Students: CSV, Excel
- Grades: PDF, Excel
- Finance: CSV, PDF
- Attendance: Excel

### Scheduled Reports
Configure automatic report generation and delivery.

## Security Checklist

- [ ] MFA enabled for all admins
- [ ] Regular backup verification
- [ ] Security audit logs reviewed
- [ ] Access permissions reviewed
- [ ] API keys rotated regularly
- [ ] Inactive accounts disabled
- [ ] Password policy enforced
- [ ] Session timeouts configured
- [ ] Data encryption enabled
- [ ] Compliance requirements met
