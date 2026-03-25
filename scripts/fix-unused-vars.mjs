import fs from 'fs';

const data = JSON.parse(fs.readFileSync('C:/Users/milto/AppData/Local/Temp/eslint-output2.json', 'utf8'));
let fixCount = 0;
let fileCount = 0;

for (const file of data) {
  if (!file.messages.length) continue;
  const unused = file.messages.filter(m => m.ruleId === '@typescript-eslint/no-unused-vars');
  if (!unused.length) continue;

  let content = fs.readFileSync(file.filePath, 'utf8');
  let modified = false;

  const unusedNames = new Set();
  for (const msg of unused) {
    const nameMatch = msg.message.match(/^'([^']+)'/);
    if (nameMatch) unusedNames.add(nameMatch[1]);
  }

  // Remove unused default imports: import Name from 'path'
  for (const name of unusedNames) {
    const defaultImportRegex = new RegExp(
      `^import\\s+${name}\\s+from\\s+['"][^'"]+['"];?\\s*$`, 'gm'
    );
    const newContent = content.replace(defaultImportRegex, '');
    if (newContent !== content) {
      content = newContent;
      modified = true;
      fixCount++;
    }
  }

  // Prefix catch block vars with underscore
  for (const msg of unused) {
    const nameMatch = msg.message.match(/^'([^']+)'/);
    if (!nameMatch) continue;
    const name = nameMatch[1];

    if (!msg.message.includes('is defined but never used')) continue;

    const line = content.split('\n')[msg.line - 1];
    if (!line) continue;

    // catch (error) → catch (_error)
    if (line.includes('catch')) {
      const catchRegex = new RegExp(`catch\\s*\\(\\s*${name}\\s*\\)`);
      if (catchRegex.test(line)) {
        const lines = content.split('\n');
        lines[msg.line - 1] = line.replace(catchRegex, `catch (_${name})`);
        content = lines.join('\n');
        modified = true;
        fixCount++;
      }
    }
  }

  // Remove unused named imports that weren't caught before (type imports etc)
  for (const name of unusedNames) {
    // import { A, Name, B } → import { A, B }
    const namedRegex = new RegExp(
      `(import\\s*\\{[^}]*?)\\b${name}\\b\\s*,?\\s*([^}]*\\}\\s*from\\s*['"][^'"]+['"])`, 'gm'
    );
    const newContent = content.replace(namedRegex, (match, before, after) => {
      // Clean up double commas
      let result = before + after;
      result = result.replace(/,\s*,/g, ',');
      result = result.replace(/\{\s*,/g, '{');
      result = result.replace(/,\s*\}/g, ' }');
      return result;
    });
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

console.log(`Fixed ${fixCount} unused vars/imports across ${fileCount} files`);
