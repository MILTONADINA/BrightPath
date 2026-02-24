
import fs from 'fs';

const schema = fs.readFileSync('backend/prisma/schema.prisma', 'utf8');
const lines = schema.split('\n');

lines.forEach((line, index) => {
  const match = line.match(/^model\s+(\w+)/);
  if (match) {
    console.log(`${index + 1}: ${match[1]}`);
  }
});
