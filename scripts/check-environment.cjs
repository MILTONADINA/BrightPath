#!/usr/bin/env node

/**
 * Environment Setup Validator
 * Checks if required environment variables are configured
 */

const fs = require('fs');
const path = require('path');

// ANSI colors for terminal output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m',
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function header(message) {
  log(`\n${'='.repeat(60)}`, colors.cyan);
  log(message, colors.bold + colors.cyan);
  log('='.repeat(60), colors.cyan);
}

function checkEnvFile() {
  header('📁 Checking Environment Files');

  const envPath = path.join(process.cwd(), '.env');
  const envExamplePath = path.join(process.cwd(), 'env.example.txt');

  if (fs.existsSync(envPath)) {
    log('✅ .env file found', colors.green);
    return true;
  } else {
    log('❌ .env file NOT found', colors.red);
    log('ℹ️  Copy env.example.txt to .env to get started', colors.yellow);

    if (fs.existsSync(envExamplePath)) {
      log(`   Run: cp env.example.txt .env`, colors.cyan);
    }
    return false;
  }
}

function checkRequiredVars() {
  header('🔍 Checking Required Environment Variables');

  const required = [
    {
      name: 'VITE_SUPABASE_URL',
      placeholder: 'your-project-url.supabase.co',
      description: 'Supabase project URL'
    },
    {
      name: 'VITE_SUPABASE_PUBLISHABLE_KEY',
      placeholder: 'your-supabase-anon-key',
      description: 'Supabase anon/public key'
    },
    {
      name: 'VITE_STORAGE_ENCRYPTION_KEY',
      placeholder: 'default-dev-key-change-in-production',
      description: 'Storage encryption key'
    },
  ];

  let allValid = true;

  required.forEach(({ name, placeholder, description }) => {
    const value = process.env[name];

    if (!value) {
      log(`❌ ${name}`, colors.red);
      log(`   Missing: ${description}`, colors.red);
      allValid = false;
    } else if (value.includes(placeholder)) {
      log(`⚠️  ${name}`, colors.yellow);
      log(`   Still using placeholder value`, colors.yellow);
      log(`   ${description}`, colors.yellow);
      allValid = false;
    } else {
      log(`✅ ${name}`, colors.green);
      log(`   ${description}`, colors.green);
    }
  });

  return allValid;
}

function checkOptionalVars() {
  header('📋 Checking Optional Environment Variables');

  const optional = [
    { name: 'VITE_ENABLE_PWA', description: 'PWA features' },
    { name: 'VITE_ENABLE_WEB_VITALS', description: 'Performance monitoring' },
    { name: 'VITE_SENTRY_DSN', description: 'Error tracking' },
    { name: 'VITE_RECAPTCHA_SITE_PUBLIC_KEY', description: 'Bot protection' },
  ];

  optional.forEach(({ name, description }) => {
    const value = process.env[name];
    if (value) {
      log(`✅ ${name} (${description})`, colors.green);
    } else {
      log(`ℹ️  ${name} (${description}) - Not set (optional)`, colors.blue);
    }
  });
}

function provideSummary(hasEnvFile, varsValid) {
  header('📊 Summary & Next Steps');

  if (!hasEnvFile) {
    log('\n🚨 ACTION REQUIRED:', colors.red + colors.bold);
    log('1. Create .env file: cp env.example.txt .env', colors.yellow);
    log('2. Edit .env with your Supabase credentials', colors.yellow);
    log('3. Run: npm run dev', colors.yellow);
    log('4. App will connect to your backend\n', colors.yellow);
    return;
  }

  if (!varsValid) {
    log('\n⚠️  CONFIGURATION NEEDED:', colors.yellow + colors.bold);
    log('Your .env file exists but has placeholder values.', colors.yellow);
    log('\n👉 Update these in your .env file:', colors.cyan);
    log('   1. VITE_SUPABASE_URL (get from Supabase dashboard)', colors.cyan);
    log('   2. VITE_SUPABASE_PUBLISHABLE_KEY (get from Supabase dashboard)', colors.cyan);
    log('   3. VITE_STORAGE_ENCRYPTION_KEY (generate with: openssl rand -base64 32)', colors.cyan);
    log('\n📚 Guide: https://supabase.com/dashboard → Your Project → Settings → API\n', colors.blue);
    return;
  }

  log('\n🎉 ALL CONFIGURED!', colors.green + colors.bold);
  log('Your environment is properly set up.', colors.green);
  log('\n👉 Run: npm run dev', colors.cyan);
  log('App will connect to your Supabase backend.\n', colors.green);
}

function main() {
  log('\n🏫 BrightPath (SchoolHub) - Environment Setup Checker\n', colors.bold);

  const hasEnvFile = checkEnvFile();

  // Load .env if it exists. dotenv is optional — if the workspace doesn't
  // have it installed (e.g. running from monorepo root), env vars inherited
  // from the shell still work for the existence checks below.
  if (hasEnvFile) {
    try {
      require('dotenv').config();
    } catch (e) {
      if (e.code !== 'MODULE_NOT_FOUND') throw e;
      log('   (dotenv not installed at this level — relying on shell env)', colors.yellow);
    }
  }

  const varsValid = checkRequiredVars();
  checkOptionalVars();
  provideSummary(hasEnvFile, varsValid);
}

main();

