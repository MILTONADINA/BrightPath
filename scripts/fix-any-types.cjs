#!/usr/bin/env node

/**
 * Batch fix script for @typescript-eslint/no-explicit-any errors
 * Replaces common `any` patterns with proper types
 */

const fs = require('fs');
const path = require('path');
const glob = require('glob');

const projectRoot = path.resolve(__dirname, '..');
const srcDir = path.resolve(projectRoot, 'src');
const supabaseDir = path.resolve(projectRoot, 'supabase');

const searchPattern = `{${srcDir},${supabaseDir}}/**/*.{ts,tsx}`.replace(/\\/g, '/');
const files = glob.sync(searchPattern);

let changesMade = 0;

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let originalContent = content;

  // Rule 1: Replace generic catch blocks: catch (error: any) -> catch (error: unknown)
  content = content.replace(/catch \(error: any\)/g, 'catch (error: unknown)');
  content = content.replace(/catch \(err: any\)/g, 'catch (err: unknown)');

  // Rule 2: Replace Record<string, any> with Record<string, unknown> for better type safety
  content = content.replace(/Record<string, any>/g, 'Record<string, unknown>');

  // Rule 3: Replace Promise<any> with Promise<unknown>
  content = content.replace(/Promise<any>/g, 'Promise<unknown>');

  // Rule 4: Replace `) => any` in function types with `) => unknown`
  content = content.replace(/\)\s*=>\s*any/g, ') => unknown');
  
  // Rule 5: Replace `: any` with `: unknown` for variable/parameter types.
  // This is a more aggressive regex.
  content = content.replace(/:\s*any/g, ': unknown');
  
  // Rule 6: Replace `as any` with `as unknown`
  content = content.replace(/\s+as\s+any/g, ' as unknown');

  if (content !== originalContent) {
    fs.writeFileSync(file, content, 'utf8');
    changesMade++;
    console.log(`Updated types in: ${path.relative(projectRoot, file)}`);
  }
});

console.log(`\nType safety improved in ${changesMade} files.`);
