
import fs from 'fs';
import path from 'path';

const filesToUpdate = [
  'backend/src/staff/staff.service.ts',
  'backend/src/notifications/notification.service.ts',
  'backend/src/finance/payments.service.ts',
  'backend/src/finance/invoices.service.ts',
  'backend/src/finance/reconciliation.service.ts',
  'backend/src/finance/fee-structures.service.ts',
  'backend/src/communication/announcements.service.ts',
  'backend/src/classes/classes.service.ts',
  'backend/src/communication/messages.service.ts',
  'backend/src/communication/communication.service.ts',
  'backend/src/attendance/attendance.service.ts',
  'backend/src/assets/assets.service.ts',
  'backend/src/analytics/advanced-analytics.service.ts',
  'backend/src/academic/courses.service.ts',
  'backend/src/academic/grade-levels.service.ts',
  'backend/src/academic/programs.service.ts'
];

filesToUpdate.forEach(filePath => {
  const fullPath = path.resolve(filePath);
  if (fs.existsSync(fullPath)) {
    let content = fs.readFileSync(fullPath, 'utf8');
    
    // Replace this.prisma.public_users with this.prisma.profiles
    const newContent = content.replace(/this\.prisma\.public_users/g, 'this.prisma.profiles');
    
    // Also replace potential Prisma.public_users usage
    // const newContent2 = newContent.replace(/Prisma\.public_users/g, 'Prisma.profiles');
    
    if (content !== newContent) {
      fs.writeFileSync(fullPath, newContent);
      console.log(`Updated: ${filePath}`);
    } else {
      console.log(`No changes needed: ${filePath}`);
    }
  } else {
    console.warn(`File not found: ${filePath}`);
  }
});
