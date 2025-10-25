#!/usr/bin/env node

/**
 * Check CSS @import paths for case-sensitivity issues
 * Vercel's build environment is case-sensitive, so we need to catch these early
 */

const fs = require('fs');
const path = require('path');

function checkCSSImports(dir) {
  let hasErrors = false;
  
  function walk(directory) {
    const files = fs.readdirSync(directory);
    
    files.forEach(file => {
      const filePath = path.join(directory, file);
      const stat = fs.statSync(filePath);
      
      if (stat.isDirectory()) {
        if (file !== 'node_modules' && file !== 'dist' && file !== '.git') {
          walk(filePath);
        }
      } else if (file.endsWith('.css')) {
        const content = fs.readFileSync(filePath, 'utf-8');
        const importRegex = /@import\s+['"]([^'"]+)['"]/g;
        let match;
        
        while ((match = importRegex.exec(content)) !== null) {
          const importPath = match[1];
          const resolvedPath = path.resolve(path.dirname(filePath), importPath);
          
          // Check if file exists (case-sensitive check)
          if (!fs.existsSync(resolvedPath)) {
            console.error(`❌ Case-sensitive import error in ${filePath}:`);
            console.error(`   Import: ${importPath}`);
            console.error(`   Resolved: ${resolvedPath}`);
            console.error(`   File not found (case-sensitive)`);
            hasErrors = true;
          }
        }
      }
    });
  }
  
  walk(dir);
  return hasErrors;
}

const projectRoot = path.resolve(__dirname, '..');
const hasErrors = checkCSSImports(projectRoot);

if (hasErrors) {
  console.error('\n❌ CSS import validation failed');
  process.exit(1);
} else {
  console.log('✅ All CSS imports are case-sensitive correct');
  process.exit(0);
}
