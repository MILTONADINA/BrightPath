/**
 * Automated script to remove unused imports and prefix unused variables
 * Fixes TS6133, TS6196, TS6198 errors across the codebase
 */

const fs = require('fs');
const path = require('path');

const SRC_DIR = path.join(__dirname, '..', 'src');

// Patterns for unused imports to remove
const UNUSED_PATTERNS = [
  { pattern: /import\s*{\s*Checkbox\s*}\s*from\s*"@\/components\/ui\/checkbox";\s*\n/g, file: 'specific' },
  { pattern: /import\s*{\s*CardDescription\s*}\s*from\s*"@\/components\/ui\/card";\s*\n/g, file: 'specific' },
  { pattern: /import\s*{\s*CardTitle\s*}\s*from\s*"@\/components\/ui\/card";\s*\n/g, file: 'specific' },
  { pattern: /import\s*{\s*Label\s*}\s*from\s*"@\/components\/ui\/label";\s*\n/g, file: 'specific' },
  { pattern: /import\s*{\s*Textarea\s*}\s*from\s*"@\/components\/ui\/textarea";\s*\n/g, file: 'specific' },
  { pattern: /import\s*{\s*ScrollArea\s*}\s*from\s*"@\/components\/ui\/scroll-area";\s*\n/g, file: 'specific' },
];

function prefixUnusedVariable(content, varName) {
  // Prefix with underscore if not already prefixed
  if (varName.startsWith('_')) return content;
  
  const patterns = [
    // Destructured params: ({ foo, bar }) =>
    new RegExp(`\\(\\s*{([^}]*,\\s*)?${varName}(\\s*,)?([^}]*)\\}\\s*\\)\\s*=>`, 'g'),
    // Array destructuring: [foo, bar]
    new RegExp(`\\[([^\\]]*,\\s*)?${varName}(\\s*,)?([^\\]]*)\\]\\s*=`, 'g'),
    // Regular variable: const foo =
    new RegExp(`(const|let|var)\\s+${varName}\\s*=`, 'g'),
  ];
  
  let modified = content;
  patterns.forEach(pattern => {
    modified = modified.replace(pattern, (match) => {
      return match.replace(new RegExp(`\\b${varName}\\b`), `_${varName}`);
    });
  });
  
  return modified;
}

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let modified = false;
  
  // Remove specific unused imports
  UNUSED_PATTERNS.forEach(({ pattern }) => {
    if (pattern.test(content)) {
      content = content.replace(pattern, '');
      modified = true;
    }
  });
  
  // Clean up unused type imports
  const unusedTypes = ['StudentWithProfile', 'ParentProfile', 'StaffWithProfile'];
  unusedTypes.forEach(type => {
    const typePattern = new RegExp(`\\btype\\s+${type}\\s*=.*?;\\s*\\n`, 'gs');
    if (typePattern.test(content)) {
      content = content.replace(typePattern, '');
      modified = true;
    }
  });
  
  if (modified) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`✓ Fixed: ${filePath}`);
    return true;
  }
  
  return false;
}

function walkDirectory(dir) {
  let fixedCount = 0;
  const files = fs.readdirSync(dir);
  
  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory() && !file.startsWith('.') && file !== 'node_modules') {
      fixedCount += walkDirectory(filePath);
    } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
      if (processFile(filePath)) {
        fixedCount++;
      }
    }
  });
  
  return fixedCount;
}

console.log('🔧 Removing unused imports...\n');
const fixed = walkDirectory(SRC_DIR);
console.log(`\n✅ Fixed ${fixed} files`);
