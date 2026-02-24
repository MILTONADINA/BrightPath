require('dotenv').config();

const url = process.env.VITE_SUPABASE_URL || '';
const isLocal = url.includes('localhost') || url.includes('127.0.0.1') || url.includes('supabase.co') === false; 
// Assumptions: supabase.co usually implies remote managed. Local usually has localhost.

console.log(`URL: ${url}`);
console.log(`Is Local: ${isLocal}`);
