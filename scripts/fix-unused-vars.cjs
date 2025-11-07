/**
 * Comprehensive unused variable/import fixer
 * Fixes all TS6133, TS6196, TS6198 errors automatically
 */

const fs = require('fs');
const path = require('path');

const fixes = {
  // Complete list of unused imports from error log
  'src/components/calendar/CalendarEventDialog.tsx': [
    { line: 11, remove: "Checkbox" }
  ],
  'src/components/communication/CommunicationDialog.tsx': [
    { line: 32, type: 'type', remove: 'StudentWithProfile' },
    { line: 36, type: 'type', remove: 'ParentProfile' },
    { line: 42, type: 'type', remove: 'StaffWithProfile' },
    { line: 90, prefix: true, var: 'props' }
  ],
  'src/components/communication/CommunicationSettingsDialog.tsx': [
    { line: 36, prefix: true, var: 'isLoading' }
  ],
  'src/components/communication/CommunicationsTab.tsx': [
    { line: 14, prefix: true, var: 'getStatusColor' }
  ],
  'src/components/communication/ComposeMessageDialog.tsx': [
    { line: 74, prefix: true, var: 'tenant' }
  ],
  'src/components/communication/MessageComposer.tsx': [
    { line: 135, prefix: true, var: 'id' }
  ],
  'src/components/communication/MessageScheduler.tsx': [
    { line: 16, remove: 'CalendarIcon' }
  ],
  'src/components/communication/RoleBasedAudienceSelector.tsx': [
    { line: 10, remove: 'Checkbox' },
    { line: 35, prefix: true, var: 'setScopeType' }
  ],
  'src/components/csv/CSVImportWizard.tsx': [
    { line: 7, remove: 'FileText' },
    { line: 7, remove: 'AlertCircle' },
    { line: 14, remove: 'supabase' },
  ],
  // Add pattern for unused parameters in callback functions
};

function prefixUnused(content, varName) {
  if (varName.startsWith('_')) return content;
  
  const patterns = [
    new RegExp(`(const|let)\\s+${varName}\\s*=`, 'g'),
    new RegExp(`{([^}]*,\\s*)?${varName}(\\s*[,}])`, 'g'),
    new RegExp(`\\[([^\\]]*,\\s*)?${varName}(\\s*[,\\]])`, 'g'),
  ];
  
  let result = content;
  patterns.forEach(p => {
    result = result.replace(p, (match) => {
      return match.replace(new RegExp(`\\b${varName}\\b`), `_${varName}`);
    });
  });
  
  return result;
}

function removeFromImport(content, importName) {
  // Remove from import { X, Y, Z }
  const importRegex = new RegExp(
    `import\\s*{([^}]*)}\\s*from\\s*["'][^"']+["'];?`,
    'gm'
  );
  
  return content.replace(importRegex, (match, imports) => {
    const importList = imports.split(',').map(i => i.trim()).filter(i => i);
    const filtered = importList.filter(i => !i.includes(importName));
    
    if (filtered.length === 0) {
      return ''; // Remove entire import line
    }
    if (filtered.length === importList.length) {
      return match; // Nothing changed
    }
    
    return match.replace(imports, ' ' + filtered.join(', ') + ' ');
  });
}

function fixFile(filePath, fixList) {
  if (!fs.existsSync(filePath)) {
    console.log(`⚠️  File not found: ${filePath}`);
    return false;
  }
  
  let content = fs.readFileSync(filePath, 'utf8');
  let modified = false;
  
  fixList.forEach(fix => {
    if (fix.remove) {
      const newContent = removeFromImport(content, fix.remove);
      if (newContent !== content) {
        content = newContent;
        modified = true;
      }
    }
    
    if (fix.prefix && fix.var) {
      const newContent = prefixUnused(content, fix.var);
      if (newContent !== content) {
        content = newContent;
        modified = true;
      }
    }
    
    if (fix.type === 'type') {
      // Remove type declarations
      const typeRegex = new RegExp(
        `^\\s*type\\s+${fix.remove}\\s*=.*?;\\s*$`,
        'gm'
      );
      const newContent = content.replace(typeRegex, '');
      if (newContent !== content) {
        content = newContent;
        modified = true;
      }
    }
  });
  
  if (modified) {
    fs.writeFileSync(filePath, content, 'utf8');
    return true;
  }
  
  return false;
}

console.log('🔧 Fixing unused variables and imports...\n');

let fixedCount = 0;
for (const [file, fixList] of Object.entries(fixes)) {
  const filePath = path.join(__dirname, '..', file);
  if (fixFile(filePath, fixList)) {
    console.log(`✓ Fixed: ${file}`);
    fixedCount++;
  }
}

// Also remove type declarations from files
const typeFiles = [
  'src/components/communication/CommunicationDialog.tsx',
];

typeFiles.forEach(file => {
  const filePath = path.join(__dirname, '..', file);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');
    const before = content;
    
    // Remove unused type aliases
    content = content.replace(/^type\s+StudentWithProfile\s*=.*?;[\r\n]*/gm, '');
    content = content.replace(/^type\s+ParentProfile\s*=.*?;[\r\n]*/gm, '');
    content = content.replace(/^type\s+StaffWithProfile\s*=.*?;[\r\n]*/gm, '');
    
    if (content !== before) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`✓ Removed unused types from: ${file}`);
      fixedCount++;
    }
  }
});

console.log(`\n✅ Fixed ${fixedCount} files`);
console.log('\nRemaining issues can be fixed by running:');
console.log('  npx eslint src --fix --ext .ts,.tsx');
