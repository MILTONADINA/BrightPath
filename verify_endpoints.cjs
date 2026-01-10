const fs = require('fs');
const path = require('path');
const glob = require('glob'); // Assume we can't easily npm install, so we'll use recursive read dir manually since glob might not be available in environment.

// Helper to recursively find files
function findFiles(dir, extension) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = path.resolve(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(findFiles(file, extension));
    } else {
      if (file.endsWith(extension)) {
        results.push(file);
      }
    }
  });
  return results;
}

// 1. EXTRACT EXPECTED ENDPOINTS FROM FRONTEND
const apiDir = path.resolve('d:\\BrightPath\\src\\lib\\api');
const apiFiles = findFiles(apiDir, '.ts');
const expectedEndpoints = new Set();
const fileToEndpointMap = {};

apiFiles.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  // Regex to capture simple strings in get/post calls.
  // Matches: .get<T>('/url'), .post('/url'), .patch('/url'), etc.
  // Also matches: url: '/url'
  // Simplified regex: /'(\/[^']*)'/g and /"(\/[^"]*)"/g
  
  // We need to be careful not to capture import paths like from '@/...'
  // A heuristic: API paths usually start with / and have some segments.
  const regex = /['"`](\/[a-zA-Z0-9\-\_\{\}\/:]+)['"`]/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    let url = match[1];
    // Remove query params if matched by accident (though regex excludes ?)
    // Normalize: Remove dynamic segments for broader matching or keep them?
    // Let's normalize /:id to /{param} for comparison if needed, but easiest is to see what backend uses.
    // Backend uses @Get(':id'), Frontend uses `/.../${id}` or `/.../${id}/...`
    // Actually frontend stubs usually look like: `/platform/tenants/${id}`. 
    // The regex above will match `/platform/tenants/` if the string ends there, or might fail on template literals.
    
    // Better Regex for Template Literals in TS:
    // `some/path/${var}` -> we want to capture the structure.
    // But simplest for now involves finding static strings first.
    // Many stubs use strict strings like '/institution/pre-primary/assessments'.
    
    if (url.includes('node_modules')) continue;
    if (!url.startsWith('/')) continue;
    if (url.startsWith('/@')) continue; // Vite aliases

    expectedEndpoints.add(url);
    if (!fileToEndpointMap[path.basename(file)]) fileToEndpointMap[path.basename(file)] = [];
    fileToEndpointMap[path.basename(file)].push(url);
  }

  // Also check for template literals with variables
  const templateRegex = /`(\/[^`]+)`/g;
  while ((match = templateRegex.exec(content)) !== null) {
      // Replace ${...} with :param for normalization approximation
      let url = match[1].replace(/\$\{[^}]+\}/g, ':param');
      expectedEndpoints.add(url);
      if (!fileToEndpointMap[path.basename(file)]) fileToEndpointMap[path.basename(file)] = [];
      fileToEndpointMap[path.basename(file)].push(url);
  }
});

// 2. EXTRACT IMPLEMENTED ENDPOINTS FROM BACKEND
const backendDir = path.resolve('d:\\BrightPath\\backend\\src');
const controllerFiles = findFiles(backendDir, '.controller.ts');
const implementedEndpoints = new Set();

controllerFiles.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  
  // 1. Find Controller Prefix
  const controllerMatch = /@Controller\(['"]([^'"]*)['"]\)/.exec(content);
  const prefix = controllerMatch ? controllerMatch[1] : '';
  
  // 2. Find Methods
  // Matches @Get('path'), @Post('path'), etc.
  // Also @Get() (empty path)
  const methodRegex = /@(Get|Post|Put|Patch|Delete|Options|Head|All)\(\s*(['"`]([^'"`]*)['"`])?\s*\)/g;
  let match;
  
  while ((match = methodRegex.exec(content)) !== null) {
    let methodPath = match[3] || '';
    // Combine prefix and method path
    let fullPath = `/${prefix}${methodPath ? '/' + methodPath : ''}`;
    // Normalize double slashes
    fullPath = fullPath.replace(/\/\//g, '/');
    // Remove trailing slash if valid path length > 1
    if (fullPath.length > 1 && fullPath.endsWith('/')) fullPath = fullPath.slice(0, -1);
    
    // Normalize params: :id -> :param
    // Frontend logic above mapped ${...} to :param. 
    // Backend @Param('id') uses :id in route.
    // We need to normalize both to :param to match.
    const normalized = fullPath.replace(/:[a-zA-Z0-9_]+/g, ':param');
    
    implementedEndpoints.add(normalized);
  }
});

// 3. COMPARE
const missing = [];
const implemented = [];

expectedEndpoints.forEach(ep => {
    // Normalize expected endpoint for comparison
    // Frontend often uses specific paths like `/grades/assessments`
    // Backend might have `@Controller('grades')` and `@Get('assessments')` -> `/grades/assessments`.
    
    let normalized = ep.replace(/:[a-zA-Z0-9_]+/g, ':param'); // normalize if frontend used :id style (rare in client, usually template literal)
    // The previous template literal regex already replaced ${} with :param.
    
    if (implementedEndpoints.has(normalized)) {
        implemented.push(ep);
    } else {
        // Try fuzzy matching? 
        // Example: Frontend `/users/${id}/profile` -> `/users/:param/profile`
        // Backend: `/users/:userId/profile` -> `/users/:param/profile`
        // Should match.
        
        missing.push(ep);
    }
});

console.log('--- STATS ---');
console.log(`Frontend API Files Scanned: ${apiFiles.length}`);
console.log(`Unique Endpoints Expected: ${expectedEndpoints.size}`);
console.log(`Backend Controllers Scanned: ${controllerFiles.length}`);
console.log(`Unique Endpoints Implemented: ${implementedEndpoints.size}`);
console.log(`Matched Endpoints: ${implemented.length}`);
console.log(`Missing Endpoints: ${missing.length}`);

console.log('\n--- MISSING ENDPOINTS (Sample) ---');
missing.slice(0, 50).forEach(m => console.log(m));

if (missing.length > 0) {
    console.log('\n--- MODULE BREAKDOWN OF MISSING ---');
    // Group by file
    for (const [file, eps] of Object.entries(fileToEndpointMap)) {
        const missingInFile = eps.filter(e => {
            let n = e.replace(/\$\{[^}]+\}/g, ':param').replace(/:[a-zA-Z0-9_]+/g, ':param');
            // Re-check against implemented normalized set
            // The implemented set is fully normalized to :param
            return !implementedEndpoints.has(n);
        });
        
        if (missingInFile.length > 0) {
            console.log(`\n${file}: ${missingInFile.length} missing`);
            missingInFile.slice(0, 5).forEach(e => console.log(`  - ${e}`));
        }
    }
}
