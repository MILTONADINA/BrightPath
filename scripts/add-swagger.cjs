const fs = require('fs');
const path = require('path');

// Map of file:line → summary text for all 79 missing endpoints
const fixes = [
  ['academic/report-cards/report-cards.controller.ts', 28, 'Get student report card PDF'],
  ['academic/subjects.controller.ts', 40, 'List subjects for this school'],
  ['academic.controller.ts', 57, 'Create academic year'],
  ['activities/activities.controller.ts', 58, 'Create extracurricular activity'],
  ['admin/admin.controller.ts', 24, 'Get import history for this school'],
  ['ai/ai.controller.ts', 36, 'Get AI settings for this school'],
  ['alumni/alumni.controller.ts', 48, 'Create alumni record'],
  ['analytics/advanced-analytics.controller.ts', 21, 'Get academic performance trends'],
  ['analytics/analytics.controller.ts', 34, 'Get dashboard statistics'],
  ['app-version/app-version.controller.ts', 68, 'Check app version for forced update'],
  ['app.controller.ts', 25, 'Root endpoint'],
  ['assessments/assessments.controller.ts', 35, 'Create assessment'],
  ['assets/assets.controller.ts', 43, 'List asset categories'],
  ['assignments/assignments.controller.ts', 35, 'Create assignment'],
  ['attendance/attendance.controller.ts', 46, 'Create attendance record for a class'],
  ['auth/auth.controller.ts', 58, 'Check user permissions'],
  ['auth/roles.controller.ts', 41, 'Get roles for current user'],
  ['auth/roles.controller.ts', 224, 'Look up user identity by username'],
  ['backup/backup.controller.ts', 25, 'Get backup status for this school'],
  ['boarding/boarding.controller.ts', 49, 'Create dormitory'],
  ['calendar/calendar.controller.ts', 62, 'Create calendar event'],
  ['classes/classes.controller.ts', 36, 'Create class'],
  ['common/health.controller.ts', 26, 'Basic health check'],
  ['common/health.controller.ts', 122, 'Check RLS policy status'],
  ['communication/announcements.controller.ts', 27, 'Create announcement'],
  ['communication/communication.controller.ts', 48, 'List messages for this school'],
  ['communication/messages.controller.ts', 32, 'Send message (legacy)'],
  ['communication/sms/sms.controller.ts', 24, 'Send SMS message'],
  ['consents/consents.controller.ts', 36, 'Check consent status for a user'],
  ['departments/departments.controller.ts', 31, 'Create department'],
  ['disciplinary/disciplinary.controller.ts', 51, 'Create disciplinary incident'],
  ['enrollments/enrollments.controller.ts', 44, 'List enrollments for this school'],
  ['entitlements/entitlements.controller.ts', 37, 'Get entitlements for current tenant'],
  ['entitlements/plan-templates.controller.ts', 26, 'List plan templates'],
  ['exams/exams.controller.ts', 47, 'Create exam session'],
  ['export/export.controller.ts', 36, 'Export students as JSON'],
  ['export/export.controller.ts', 92, 'Export staff as JSON'],
  ['export/export.controller.ts', 200, 'Export grades in specified format'],
  ['files/files.controller.ts', 44, 'Get signed upload URL for file'],
  ['finance/billing.controller.ts', 48, 'Get current usage for a feature'],
  ['finance/billing.controller.ts', 215, 'Record usage after operation'],
  ['finance.controller.ts', 56, 'Export financial report'],
  ['finance.controller.ts', 159, 'Create fee structure'],
  ['financial/financial.controller.ts', 89, 'Create fee structure'],
  ['gdpr/gdpr.controller.ts', 37, 'Get consents for a user'],
  ['grades/assessments/assessments.controller.ts', 30, 'Create grade assessment'],
  ['grades/grades.controller.ts', 44, 'Create or update grade'],
  ['guardians/guardians.controller.ts', 36, 'Create guardian record'],
  ['hod/hod.controller.ts', 32, 'Get department details for HOD'],
  ['institution/institution.controller.ts', 71, 'List pre-primary activity assessments'],
  ['integrations/integrations.controller.ts', 19, 'Save integration credentials'],
  ['it-support/it-support.controller.ts', 35, 'Get IT support statistics'],
  ['lab/lab.controller.ts', 44, 'Create lab equipment record'],
  ['library/library.controller.ts', 44, 'Add book to library'],
  ['lms/lms.controller.ts', 45, 'List learning materials with details'],
  ['logs/logs.controller.ts', 37, 'Log client-side error'],
  ['medical-records/medical-records.controller.ts', 35, 'Create medical record for student'],
  ['messages/messages.controller.ts', 47, 'Send message in conversation'],
  ['notifications/notification.controller.ts', 46, 'Get notification preferences'],
  ['onboarding/onboarding.controller.ts', 44, 'Get incomplete onboarding state'],
  ['organization/organization.controller.ts', 42, 'Get organization metrics'],
  ['organization/organization.controller.ts', 191, 'Get supported locales'],
  ['organization/organization.controller.ts', 325, 'Get current organization details'],
  ['owner/owner.controller.ts', 35, 'List organizations for owner'],
  ['parents/parents.controller.ts', 27, 'Get children for a parent'],
  ['platform/platform.controller.ts', 41, 'Get platform-wide statistics'],
  ['search/search.controller.ts', 24, 'Global search across resources'],
  ['security/security.controller.ts', 32, 'Get active sessions for a user'],
  ['settings/settings.controller.ts', 34, 'Get AI settings'],
  ['staff/leave/leave.controller.ts', 28, 'Submit leave request'],
  ['staff/staff.controller.ts', 37, 'Create staff member'],
  ['students/students.controller.ts', 47, 'Create student enrollment'],
  ['sync/sync.controller.ts', 47, 'Push offline sync data for a table'],
  ['teacher/teacher.controller.ts', 31, 'Get teacher profile and schedule'],
  ['timetable/timetable.controller.ts', 48, 'Create timetable'],
  ['transport/transport.controller.ts', 49, 'Create transport vehicle'],
  ['tvet/tvet.controller.ts', 29, 'Create TVET competency unit'],
  ['university/university.controller.ts', 37, 'Get vice-chancellor dashboard stats'],
  ['users/users.controller.ts', 47, 'Get current user profile'],
];

let fixed = 0, skipped = 0, errors = 0;

for (const [relPath, targetLine, summary] of fixes) {
  const filePath = path.join('backend', 'src', relPath);

  if (!fs.existsSync(filePath)) {
    console.log('MISSING FILE:', filePath);
    errors++;
    continue;
  }

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const idx = targetLine - 1; // 0-based

  if (idx >= lines.length) {
    console.log('LINE OUT OF RANGE:', filePath, targetLine);
    errors++;
    continue;
  }

  // Check if @ApiOperation already exists within 5 lines above
  let alreadyHas = false;
  for (let j = Math.max(0, idx - 5); j < idx; j++) {
    if (lines[j].includes('@ApiOperation')) { alreadyHas = true; break; }
  }

  if (alreadyHas) {
    skipped++;
    continue;
  }

  // Determine status code based on HTTP method
  const methodLine = lines[idx].trim();
  let statusCode = '200';
  if (methodLine.startsWith('@Post')) statusCode = '201';
  if (methodLine.startsWith('@Delete')) statusCode = '204';

  // Build the decorator block
  const indent = lines[idx].match(/^(\s*)/)[1];
  const decorators = [
    `${indent}@ApiOperation({ summary: '${summary}' })`,
    `${indent}@ApiResponse({ status: ${statusCode}, description: '${summary}' })`,
    `${indent}@ApiResponse({ status: 401, description: 'Unauthorized' })`,
  ];

  // Add 404 for GET single / PATCH / DELETE
  if (methodLine.includes(':id') || methodLine.includes(':userId') || methodLine.includes(':studentId')) {
    decorators.push(`${indent}@ApiResponse({ status: 404, description: 'Not found' })`);
  }

  // Add 400 for POST/PATCH
  if (methodLine.startsWith('@Post') || methodLine.startsWith('@Patch') || methodLine.startsWith('@Put')) {
    decorators.push(`${indent}@ApiResponse({ status: 400, description: 'Validation failed' })`);
  }

  // Insert decorators above the target line
  lines.splice(idx, 0, ...decorators);

  // Ensure ApiOperation and ApiResponse are imported
  let newContent = lines.join('\n');
  if (!newContent.includes('ApiOperation')) {
    newContent = newContent.replace(
      /from '@nestjs\/swagger';/,
      "from '@nestjs/swagger'; // ApiOperation added"
    );
    // If swagger import exists but missing ApiOperation
    if (newContent.includes("@nestjs/swagger'")) {
      if (!newContent.match(/import\s*\{[^}]*ApiOperation[^}]*\}\s*from\s*'@nestjs\/swagger'/)) {
        newContent = newContent.replace(
          /import\s*\{([^}]*)\}\s*from\s*'@nestjs\/swagger'/,
          (match, imports) => {
            if (!imports.includes('ApiOperation')) {
              return match.replace(imports, imports + ', ApiOperation, ApiResponse');
            }
            return match;
          }
        );
      }
    }
  }

  fs.writeFileSync(filePath, newContent, 'utf8');
  fixed++;
}

console.log(`Fixed: ${fixed}, Skipped (already had): ${skipped}, Errors: ${errors}`);
console.log(`Total processed: ${fixes.length}`);
