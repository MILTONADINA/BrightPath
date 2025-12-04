#!/usr/bin/env node
/**
 * Performance Baseline Script
 * Measures and reports key performance metrics
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const METRICS_FILE = path.join(__dirname, '..', 'docs/performance-baseline.json');

console.log('🚀 Running Performance Baseline...\n');

// 1. Build the application
console.log('📦 Building application...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('✅ Build successful\n');
} catch (error) {
  console.error('❌ Build failed');
  process.exit(1);
}

// 2. Analyze bundle size
console.log('📊 Analyzing bundle size...');
const distDir = path.join(__dirname, '..', 'dist');
const assetsDir = path.join(distDir, 'assets');

let totalSize = 0;
let jsSize = 0;
let cssSize = 0;
let imageSize = 0;
let mapSize = 0;
let initialJSSize = 0;
const jsFiles = [];

if (fs.existsSync(assetsDir)) {
  const files = fs.readdirSync(assetsDir, { recursive: true });

  files.forEach(file => {
    const filePath = path.join(assetsDir, file);
    if (fs.statSync(filePath).isFile()) {
      const size = fs.statSync(filePath).size;
      totalSize += size;

      if (file.endsWith('.js') && !file.endsWith('.map')) {
        jsSize += size;
        jsFiles.push({ file, size });
        // Find initial JS chunk (usually index-*.js or main entry)
        if (file.includes('index-') || file.includes('main-') || (file.includes('js/') && !file.includes('vendor'))) {
          if (initialJSSize === 0 || file.includes('index-')) {
            initialJSSize = size;
          }
        }
      } else if (file.endsWith('.css')) {
        cssSize += size;
      } else if (file.endsWith('.map')) {
        mapSize += size;
      } else if (file.match(/\.(png|jpg|jpeg|gif|webp|svg)$/i)) {
        imageSize += size;
      }
    }
  });

  // If no index-*.js found, use the first non-vendor JS file
  if (initialJSSize === 0 && jsFiles.length > 0) {
    const nonVendor = jsFiles.find(f => !f.file.includes('vendor'));
    if (nonVendor) {
      initialJSSize = nonVendor.size;
    } else {
      initialJSSize = jsFiles[0].size;
    }
  }
}

const formatSize = (bytes) => {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
};

console.log(`Total bundle size: ${formatSize(totalSize)}`);
console.log(`  JS: ${formatSize(jsSize)} (${jsFiles.length} files)`);
console.log(`  CSS: ${formatSize(cssSize)}`);
console.log(`  Images: ${formatSize(imageSize)}`);
console.log(`  Source Maps: ${formatSize(mapSize)}`);
console.log(`  Initial JS chunk: ${formatSize(initialJSSize)}\n`);

// 3. Check for large dependencies
console.log('🔍 Checking for large dependencies...');
try {
  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };

  console.log(`Total dependencies: ${Object.keys(dependencies).length}`);
} catch (error) {
  console.error('Could not analyze dependencies');
}

// 4. Performance targets
const targets = {
  totalSize: 18 * 1024 * 1024, // 18MB
  jsSize: 5 * 1024 * 1024, // 5MB
  cssSize: 500 * 1024, // 500KB
  initialJS: 500 * 1024, // 500KB initial load
};

// 5. Generate report
const report = {
  timestamp: new Date().toISOString(),
  metrics: {
    totalSize,
    jsSize,
    cssSize,
    imageSize,
    mapSize,
    initialJSSize,
    jsFileCount: jsFiles.length,
    formatted: {
      totalSize: formatSize(totalSize),
      jsSize: formatSize(jsSize),
      cssSize: formatSize(cssSize),
      imageSize: formatSize(imageSize),
      mapSize: formatSize(mapSize),
      initialJSSize: formatSize(initialJSSize),
    },
  },
  targets,
  status: {
    totalSize: totalSize <= targets.totalSize ? 'pass' : 'fail',
    jsSize: jsSize <= targets.jsSize ? 'pass' : 'fail',
    cssSize: cssSize <= targets.cssSize ? 'pass' : 'fail',
    initialJS: initialJSSize <= targets.initialJS ? 'pass' : 'fail',
  },
};

// Save report
const reportDir = path.dirname(METRICS_FILE);
if (!fs.existsSync(reportDir)) {
  fs.mkdirSync(reportDir, { recursive: true });
}
fs.writeFileSync(METRICS_FILE, JSON.stringify(report, null, 2));

console.log('📝 Performance Report:');
console.log(JSON.stringify(report, null, 2));
console.log('\n✅ Performance baseline complete!');
console.log(`Report saved to: ${METRICS_FILE}`);

// Check if critical targets met (ignore totalSize which includes source maps)
const criticalPassed = report.status.jsSize === 'pass' &&
                       report.status.cssSize === 'pass' &&
                       report.status.initialJS === 'pass';

if (!criticalPassed) {
  console.log('\n⚠️  Some critical performance targets not met. Review the report above.');
  const failed = Object.entries(report.status)
    .filter(([key, status]) => status === 'fail' && key !== 'totalSize')
    .map(([key]) => key);
  if (failed.length > 0) {
    console.log(`Failed targets: ${failed.join(', ')}`);
  }
  process.exit(1);
} else {
  console.log('\n✅ All critical performance targets met!');
  if (report.status.totalSize === 'fail') {
    console.log('   Note: Total size includes source maps (not served in production)');
  }
}
