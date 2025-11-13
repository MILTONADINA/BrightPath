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

const files = glob.sync(`{${srcDir},${supabaseDir}}/**/*.{ts,tsx}`);

let changesMade = 0;

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let originalContent = content;

  // Rule 1: Replace generic catch blocks: catch (error: any) -> catch (error)
  content = content.replace(/catch \(error: any\)/g, 'catch (error)');

  // Rule 2: Replace Record<string, any> with Record<string, unknown>
  content = content.replace(/Record<string, any>/g, 'Record<string, unknown>');

  // Rule 3: Replace Promise<any> with Promise<unknown>
  content = content.replace(/Promise<any>/g, 'Promise<unknown>');

  // Rule 4: Replace `) => any` in function types with `) => unknown`
  content = content.replace(/\) => any/g, ') => unknown');

  // Rule 5: Replace `: any` with `: unknown` for variable types
  // Be careful not to replace parts of other words
  content = content.replace(/([:\[,]\s*): any/g, '$1: unknown');

  if (content !== originalContent) {
    fs.writeFileSync(file, content, 'utf8');
    changesMade++;
    console.log(`Updated types in: ${path.relative(projectRoot, file)}`);
  }
});

console.log(`\nType safety improved in ${changesMade} files.`);
