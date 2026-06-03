
import { exec } from 'child_process';
import fs from 'fs';
import path from 'path';

console.log("Running eslint to find 'any' usage...");

// Increase max buffer to handle large output
exec('npm run lint -- --format compact', { maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
  if (error && !stdout) {
    console.error("Error executing eslint:", error);
    if (stderr) console.error(stderr);
    return;
  }

  const output = stdout || "";
  const lines = output.split('\n');
  const anyErrors = lines.filter(line => line.includes('Unexpected any'));
  
  console.log(`Found ${anyErrors.length} 'no-explicit-any' errors.`);

  const outFile = path.resolve('lint-errors.txt');
  fs.writeFileSync(outFile, anyErrors.join('\n'));
  console.log(`Wrote errors to ${outFile}`);
});
