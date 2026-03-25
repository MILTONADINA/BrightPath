#!/usr/bin/env node
/**
 * Comprehensive System Audit Script
 * Performs deep analysis of the entire system to ensure production readiness
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { join, extname } from 'path';

interface AuditResult {
  category: string;
  severity: 'error' | 'warning' | 'info';
  file?: string;
  line?: number;
  issue: string;
  fix?: string;
}

const results: AuditResult[] = [];

// 1. CHECK FOR MOCK IMPLEMENTATIONS
function checkForMocks(dir: string = 'src') {
  const files = getAllFiles(dir, ['.ts', '.tsx', '.js', '.jsx']);
  
  for (const file of files) {
    if (file.includes('test') || file.includes('spec')) continue;
    
    const content = readFileSync(file, 'utf-8');
    const lines = content.split('\n');
    
    lines.forEach((line, index) => {
      // Check for mock/stub patterns
      if (line.match(/\bmock\b|Mock|MOCK|stub|Stub|fake|Fake/i) && 
          !line.includes('//') && 
          !line.includes('import')) {
        results.push({
          category: 'Mock Implementation',
          severity: 'warning',
          file,
          line: index + 1,
          issue: `Possible mock implementation: ${line.trim().substring(0, 50)}...`,
          fix: 'Replace with real implementation'
        });
      }
      
      // Check for TODO/FIXME
      if (line.match(/TODO|FIXME|HACK|XXX/)) {
        results.push({
          category: 'Incomplete Implementation',
          severity: 'warning',
          file,
          line: index + 1,
          issue: `Unfinished code: ${line.trim().substring(0, 50)}...`,
          fix: 'Complete the implementation'
        });
      }
      
      // Check for console.log (except console.error/warn)
      if (line.match(/console\.(log|debug)/)) {
        results.push({
          category: 'Debug Code',
          severity: 'warning',
          file,
          line: index + 1,
          issue: `Console log found: ${line.trim().substring(0, 50)}...`,
          fix: 'Remove debug console statements'
        });
      }
      
      // Check for 'any' type
      if (line.match(/:\s*any\b/) && !line.includes('//')) {
        results.push({
          category: 'Type Safety',
          severity: 'warning',
          file,
          line: index + 1,
          issue: `TypeScript 'any' type used`,
          fix: 'Use proper types instead of any'
        });
      }
    });
  }
}

// 2. CHECK DATABASE SCHEMA ALIGNMENT
function checkDatabaseSchema() {
  const migrationDir = join(process.cwd(), 'supabase', 'migrations');
  const requiredTables = [
    'profiles', 'tenants', 'schools', 'organizations',
    'students', 'staff', 'guardians', 'student_guardians',
    'academic_years', 'terms', 'classes', 'subjects',
    'enrollments', 'grades', 'assessments', 'attendance',
    'invoices', 'payments', 'fee_structures',
    'messages', 'notifications', 'calendar_events',
    'user_roles', 'role_permissions', 'onboarding_state',
    'broadcast_logs', 'sms_logs', 'email_logs',
    'medical_records', 'clinic_visits',
    'transport_routes', 'transport_stops',
    'activities', 'activity_participants',
    'dormitories', 'dormitory_assignments',
    'assets', 'asset_assignments',
    'disciplinary_records', 'disciplinary_actions'
  ];
  
  if (!existsSync(migrationDir)) {
    results.push({
      category: 'Database',
      severity: 'error',
      issue: 'Migrations directory not found',
      fix: 'Ensure supabase/migrations exists'
    });
    return;
  }
  
  const migrations = readdirSync(migrationDir).filter(f => f.endsWith('.sql'));
  const allMigrationContent = migrations.map(f => 
    readFileSync(join(migrationDir, f), 'utf-8')
  ).join('\n');
  
  for (const table of requiredTables) {
    const tablePattern = new RegExp(`CREATE TABLE.*${table}`, 'i');
    if (!allMigrationContent.match(tablePattern)) {
      results.push({
        category: 'Database Schema',
        severity: 'error',
        issue: `Missing table: ${table}`,
        fix: `Create migration for ${table} table`
      });
    }
  }
}

// 3. CHECK API ENDPOINTS
function checkAPIEndpoints() {
  const backendControllers = [
    'backend/src/students/students.controller.ts',
    'backend/src/staff/staff.controller.ts',
    'backend/src/classes/classes.controller.ts',
    'backend/src/attendance/attendance.controller.ts',
    'backend/src/grades/grades.controller.ts',
    'backend/src/finance/finance.controller.ts',
    'backend/src/communication/communication.controller.ts'
  ];
  
  for (const controller of backendControllers) {
    const fullPath = join(process.cwd(), controller);
    if (!existsSync(fullPath)) {
      results.push({
        category: 'Backend API',
        severity: 'error',
        file: controller,
        issue: 'Controller file not found',
        fix: 'Create missing controller'
      });
      continue;
    }
    
    const content = readFileSync(fullPath, 'utf-8');
    
    // Check for proper CRUD operations
    const requiredMethods = ['Get', 'Post', 'Patch', 'Delete'];
    for (const method of requiredMethods) {
      if (!content.includes(`@${method}(`)) {
        results.push({
          category: 'Backend API',
          severity: 'warning',
          file: controller,
          issue: `Missing ${method} endpoint`,
          fix: `Add @${method} endpoint implementation`
        });
      }
    }
  }
}

// 4. CHECK FRONTEND-BACKEND INTEGRATION
function checkIntegration() {
  const hookFiles = getAllFiles('src/hooks', ['.ts', '.tsx']);
  
  for (const file of hookFiles) {
    const content = readFileSync(file, 'utf-8');
    
    // Check for proper error handling
    if (content.includes('backendApi') || content.includes('supabase')) {
      if (!content.includes('.catch') && !content.includes('try')) {
        results.push({
          category: 'Error Handling',
          severity: 'warning',
          file,
          issue: 'Missing error handling for API calls',
          fix: 'Add try-catch or .catch() for API calls'
        });
      }
    }
    
    // Check for loading states
    if (content.includes('useQuery') || content.includes('useMutation')) {
      if (!content.includes('isLoading') && !content.includes('isPending')) {
        results.push({
          category: 'UX',
          severity: 'info',
          file,
          issue: 'Missing loading state handling',
          fix: 'Handle isLoading/isPending states'
        });
      }
    }
  }
}

// 5. CHECK ROLE-BASED ACCESS
function checkRBAC() {
  const routeFile = join(process.cwd(), 'src/routes/index.tsx');
  if (existsSync(routeFile)) {
    const content = readFileSync(routeFile, 'utf-8');
    
    const protectedRoutes = [
      '/admin', '/teacher', '/student', '/parent',
      '/principal', '/finance', '/nurse', '/counselor'
    ];
    
    for (const route of protectedRoutes) {
      if (!content.includes(`path: "${route}`)) {
        results.push({
          category: 'Routing',
          severity: 'error',
          file: routeFile,
          issue: `Missing route definition for ${route}`,
          fix: `Add route configuration for ${route}`
        });
      }
    }
  }
}

// 6. CHECK E2E TEST COVERAGE
function checkE2ECoverage() {
  const e2eDir = join(process.cwd(), 'e2e');
  if (!existsSync(e2eDir)) {
    results.push({
      category: 'E2E Tests',
      severity: 'error',
      issue: 'E2E test directory not found',
      fix: 'Create e2e directory with test files'
    });
    return;
  }
  
  const testFiles = readdirSync(e2eDir).filter(f => f.endsWith('.spec.ts'));
  const expectedTests = 95; // Based on your system
  
  if (testFiles.length < expectedTests) {
    results.push({
      category: 'E2E Tests',
      severity: 'warning',
      issue: `Only ${testFiles.length}/${expectedTests} e2e test files found`,
      fix: 'Ensure all e2e tests are present'
    });
  }
  
  // Check for common test patterns
  const criticalTests = [
    'auth.spec.ts', 'dashboard.spec.ts', 'navigation.spec.ts',
    'student-management.spec.ts', 'grades.spec.ts', 'attendance.spec.ts',
    'finance-full.spec.ts', 'critical-paths.spec.ts'
  ];
  
  for (const test of criticalTests) {
    if (!testFiles.includes(test)) {
      results.push({
        category: 'E2E Tests',
        severity: 'error',
        issue: `Missing critical test: ${test}`,
        fix: `Create ${test} with comprehensive test coverage`
      });
    }
  }
}

// Helper function to get all files recursively
function getAllFiles(dir: string, extensions: string[]): string[] {
  const files: string[] = [];
  
  function traverse(currentDir: string) {
    try {
      const items = readdirSync(currentDir);
      for (const item of items) {
        const fullPath = join(currentDir, item);
        const stat = statSync(fullPath);
        
        if (stat.isDirectory() && !item.includes('node_modules') && !item.includes('.git')) {
          traverse(fullPath);
        } else if (stat.isFile() && extensions.includes(extname(item))) {
          files.push(fullPath);
        }
      }
    } catch (_error) {
      // Skip directories we can't read
    }
  }
  
  traverse(dir);
  return files;
}

// Main audit function
function runAudit() {
  console.log('🔍 Starting Comprehensive System Audit...\n');
  
  console.log('1️⃣  Checking for mock implementations...');
  checkForMocks();
  
  console.log('2️⃣  Checking database schema...');
  checkDatabaseSchema();
  
  console.log('3️⃣  Checking API endpoints...');
  checkAPIEndpoints();
  
  console.log('4️⃣  Checking frontend-backend integration...');
  checkIntegration();
  
  console.log('5️⃣  Checking role-based access...');
  checkRBAC();
  
  console.log('6️⃣  Checking e2e test coverage...');
  checkE2ECoverage();
  
  // Generate report
  console.log('\n📊 Audit Results:\n');
  console.log('=' .repeat(80));
  
  const errors = results.filter(r => r.severity === 'error');
  const warnings = results.filter(r => r.severity === 'warning');
  const info = results.filter(r => r.severity === 'info');
  
  if (errors.length > 0) {
    console.log('\n❌ ERRORS (' + errors.length + '):\n');
    errors.forEach((r, i) => {
      console.log(`${i + 1}. [${r.category}] ${r.file || ''}`);
      console.log(`   Issue: ${r.issue}`);
      if (r.fix) console.log(`   Fix: ${r.fix}`);
      console.log();
    });
  }
  
  if (warnings.length > 0) {
    console.log('\n⚠️  WARNINGS (' + warnings.length + '):\n');
    warnings.slice(0, 10).forEach((r, i) => {
      console.log(`${i + 1}. [${r.category}] ${r.file || ''}`);
      console.log(`   Issue: ${r.issue}`);
      if (r.fix) console.log(`   Fix: ${r.fix}`);
      console.log();
    });
    if (warnings.length > 10) {
      console.log(`... and ${warnings.length - 10} more warnings`);
    }
  }
  
  console.log('\n' + '=' .repeat(80));
  console.log('\n📈 Summary:');
  console.log(`   ❌ Errors: ${errors.length}`);
  console.log(`   ⚠️  Warnings: ${warnings.length}`);
  console.log(`   ℹ️  Info: ${info.length}`);
  
  const score = Math.max(0, 100 - (errors.length * 10) - (warnings.length * 2));
  console.log(`\n🎯 System Health Score: ${score}%`);
  
  if (errors.length === 0) {
    console.log('\n✅ System is ready for production!');
    process.exit(0);
  } else {
    console.log('\n❌ System has critical issues that must be fixed.');
    process.exit(1);
  }
}

runAudit();
