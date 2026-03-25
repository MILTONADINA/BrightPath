import fs from 'fs';

const data = JSON.parse(fs.readFileSync('C:/Users/milto/AppData/Local/Temp/eslint-output3.json', 'utf8'));
let fixCount = 0;
let fileCount = 0;

for (const file of data) {
  if (!file.messages.length) continue;
  const tUnused = file.messages.filter(m =>
    m.ruleId === '@typescript-eslint/no-unused-vars' &&
    m.message.startsWith("'t'")
  );
  if (!tUnused.length) continue;

  let content = fs.readFileSync(file.filePath, 'utf8');
  let modified = false;

  // Remove: const { t } = useTranslation();  or  const { t } = useTranslation('ns');
  const tDestructure = /^\s*const\s*\{\s*t\s*\}\s*=\s*useTranslation\([^)]*\);?\s*$/gm;
  let newContent = content.replace(tDestructure, '');
  if (newContent !== content) {
    content = newContent;
    modified = true;
    fixCount++;
  }

  // Remove: const [t] = useTranslation(); pattern
  const tArray = /^\s*const\s*\[\s*t\s*\]\s*=\s*useTranslation\([^)]*\);?\s*$/gm;
  newContent = content.replace(tArray, '');
  if (newContent !== content) {
    content = newContent;
    modified = true;
    fixCount++;
  }

  // Remove: import { useTranslation } from 'react-i18next' if no other useTranslation calls remain
  if (!content.includes('useTranslation(')) {
    const importRegex = /^import\s*\{\s*useTranslation\s*\}\s*from\s*['"]react-i18next['"];?\s*$/gm;
    newContent = content.replace(importRegex, '');
    if (newContent !== content) {
      content = newContent;
      modified = true;
      fixCount++;
    }
  }

  // Also handle: const { t, i18n } → const { i18n } (keep other destructured values)
  const tInDestructure = /const\s*\{\s*t\s*,\s*/g;
  newContent = content.replace(tInDestructure, 'const { ');
  if (newContent !== content) {
    content = newContent;
    modified = true;
    fixCount++;
  }

  // Remove unused error vars from useQuery: { data, error: statsError } → { data }
  for (const msg of file.messages) {
    const nameMatch = msg.message.match(/^'([^']+)'/);
    if (!nameMatch) continue;
    const name = nameMatch[1];
    if (!name.endsWith('Error') && name !== '_error' && name !== '_e') continue;
    if (!msg.message.includes('is assigned a value but never used')) continue;

    // Pattern: error: statsError or just statsError in destructuring
    const aliasRegex = new RegExp(`error\\s*:\\s*${name}\\s*,?\\s*`, 'g');
    newContent = content.replace(aliasRegex, '');
    if (newContent !== content) {
      content = newContent;
      modified = true;
      fixCount++;
    }

    // Pattern: , statsError or statsError, in destructuring
    const directRegex = new RegExp(`,\\s*${name}\\s*(?=[,}])`, 'g');
    newContent = content.replace(directRegex, '');
    if (newContent !== content) {
      content = newContent;
      modified = true;
      fixCount++;
    }
  }

  if (modified) {
    content = content.replace(/\n\n\n+/g, '\n\n');
    fs.writeFileSync(file.filePath, content, 'utf8');
    fileCount++;
  }
}

console.log(`Fixed ${fixCount} unused t/error vars across ${fileCount} files`);
