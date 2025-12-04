#!/usr/bin/env node
/**
 * Analyze Bundle Size Script
 * Analyzes existing build without rebuilding
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const METRICS_FILE = path.join(__dirname, '..', 'docs/performance-baseline.json');

console.log('📊 Analyzing Bundle Size...\n');

const distDir = path.join(__dirname, '..', 'dist');
const assetsDir = path.join(distDir, 'assets');

if (!fs.existsSync(assetsDir)) {
  console.error('❌ Build not found. Please run "npm run build" first.');
  process.exit(1);
}

// Analyze bundle size
console.log('📊 Analyzing bundle size...');

const formatSize = (bytes) => {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
};

let totalSize = 0;
let jsSize = 0;
let cssSize = 0;
let imageSize = 0;
let mapSize = 0;
const jsFiles = [];
const cssFiles = [];

function analyzeDirectory(dir, relativePath = '') {
  const files = fs.readdirSync(dir);

  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      analyzeDirectory(filePath, path.join(relativePath, file));
    } else {
      const size = stat.size;
      totalSize += size;

      if (file.endsWith('.js') && !file.endsWith('.map')) {
        jsSize += size;
        jsFiles.push({
          file: path.join(relativePath, file),
          size: size,
          formatted: formatSize(size)
        });
      } else if (file.endsWith('.css')) {
        cssSize += size;
        cssFiles.push({
          file: path.join(relativePath, file),
          size: size,
          formatted: formatSize(size)
        });
      } else if (file.endsWith('.map')) {
        mapSize += size;
      } else if (file.match(/\.(png|jpg|jpeg|gif|webp|svg|ico)$/i)) {
        imageSize += size;
      }
    }
  });
}

analyzeDirectory(assetsDir);

// Find initial JS chunk (usually index-*.js)
const initialJS = jsFiles.find(f => f.file.includes('index-') || f.file.includes('main-')) || jsFiles[0];
const initialJSSize = initialJS ? initialJS.size : 0;

// Sort files by size
jsFiles.sort((a, b) => b.size - a.size);
cssFiles.sort((a, b) => b.size - a.size);

console.log(`\n📦 Bundle Size Analysis:\n`);
console.log(`Total bundle size: ${formatSize(totalSize)}`);
console.log(`  JS: ${formatSize(jsSize)} (${jsFiles.length} files)`);
console.log(`  CSS: ${formatSize(cssSize)} (${cssFiles.length} files)`);
console.log(`  Images: ${formatSize(imageSize)}`);
console.log(`  Source Maps: ${formatSize(mapSize)}`);
console.log(`\nInitial JS chunk: ${formatSize(initialJSSize)}`);

// Show top 5 largest JS files
console.log(`\n🔝 Top 5 Largest JS Files:`);
jsFiles.slice(0, 5).forEach((file, index) => {
  console.log(`  ${index + 1}. ${file.file}: ${file.formatted}`);
});

// Calculate production size (excluding source maps - not served in production)
const productionSize = totalSize - mapSize;

// Performance targets
const targets = {
  totalSize: 18 * 1024 * 1024, // 18MB (including source maps for reference)
  productionSize: 5 * 1024 * 1024, // 5MB (actual production bundle, excluding source maps)
  jsSize: 5 * 1024 * 1024, // 5MB
  cssSize: 500 * 1024, // 500KB
  initialJS: 500 * 1024, // 500KB initial load
};

// Generate report
const report = {
  timestamp: new Date().toISOString(),
  metrics: {
    totalSize, // Total including source maps
    productionSize, // Production bundle (excluding source maps)
    jsSize,
    cssSize,
    imageSize,
    mapSize,
    initialJSSize,
    jsFileCount: jsFiles.length,
    cssFileCount: cssFiles.length,
    formatted: {
      totalSize: formatSize(totalSize),
      productionSize: formatSize(productionSize),
      jsSize: formatSize(jsSize),
      cssSize: formatSize(cssSize),
      imageSize: formatSize(imageSize),
      mapSize: formatSize(mapSize),
      initialJSSize: formatSize(initialJSSize),
    },
  },
  targets,
  status: {
    productionSize: productionSize <= targets.productionSize ? 'pass' : 'fail', // Check production size, not total
    jsSize: jsSize <= targets.jsSize ? 'pass' : 'fail',
    cssSize: cssSize <= targets.cssSize ? 'pass' : 'fail',
    initialJS: initialJSSize <= targets.initialJS ? 'pass' : 'fail',
  },
  topFiles: {
    js: jsFiles.slice(0, 10),
    css: cssFiles.slice(0, 5),
  },
};

// Save report
const reportDir = path.dirname(METRICS_FILE);
if (!fs.existsSync(reportDir)) {
  fs.mkdirSync(reportDir, { recursive: true });
}
fs.writeFileSync(METRICS_FILE, JSON.stringify(report, null, 2));

console.log(`\n📝 Performance Report:`);
console.log(`  Production Size: ${report.metrics.formatted.productionSize} (Target: ${formatSize(targets.productionSize)}) - ${report.status.productionSize === 'pass' ? '✅' : '❌'}`);
console.log(`    (Total: ${report.metrics.formatted.totalSize}, Source Maps: ${report.metrics.formatted.mapSize} - not served in production)`);
console.log(`  JS Size: ${report.metrics.formatted.jsSize} (Target: ${formatSize(targets.jsSize)}) - ${report.status.jsSize === 'pass' ? '✅' : '❌'}`);
console.log(`  CSS Size: ${report.metrics.formatted.cssSize} (Target: ${formatSize(targets.cssSize)}) - ${report.status.cssSize === 'pass' ? '✅' : '❌'}`);
console.log(`  Initial JS: ${report.metrics.formatted.initialJSSize} (Target: ${formatSize(targets.initialJS)}) - ${report.status.initialJS === 'pass' ? '✅' : '❌'}`);

console.log(`\n✅ Performance analysis complete!`);
console.log(`Report saved to: ${METRICS_FILE}`);

// Check if all targets met (excluding totalSize which includes source maps)
const criticalStatuses = {
  productionSize: report.status.productionSize,
  jsSize: report.status.jsSize,
  cssSize: report.status.cssSize,
  initialJS: report.status.initialJS,
};
const allPassed = Object.values(criticalStatuses).every(s => s === 'pass');
if (!allPassed) {
  console.log(`\n⚠️  Some performance targets not met. Review the report above.`);
  const failed = Object.entries(criticalStatuses).filter(([_, status]) => status === 'fail');
  console.log(`Failed targets: ${failed.map(([key]) => key).join(', ')}`);
  process.exit(1);
} else {
  console.log(`\n✅ All performance targets met!`);
  console.log(`   Note: Total size includes source maps (${report.metrics.formatted.mapSize}) which are not served in production.`);
}

