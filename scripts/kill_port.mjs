
import { execSync } from 'child_process';

(async () => {
try {
  const port = process.argv[2] || 3000;
  console.log(`Finding process on port ${port}...`);
  // ...
  // Re-implement correctly
  const output = execSync(`netstat -ano | findstr :${port}`).toString();
  const lines = output.trim().split('\n');
  if (lines.length === 0) {
      console.log('No process found.');
      return;
  }
  
  const line = lines[0].trim();
  const parts = line.split(/\s+/);
  const pid = parts[parts.length - 1]; 
  
  if (pid && /^\d+$/.test(pid)) {
      console.log(`Killing PID: ${pid}`);
      // Check if it's not me (unlikely as I am separate process, but good practice)
      execSync(`taskkill /F /PID ${pid}`);
      console.log('Killed.');
  } else {
      console.log('Could not parse PID.');
  }
} catch (e) {
  console.log('Port likely free or error checking: ' + e.message);
}
})();
