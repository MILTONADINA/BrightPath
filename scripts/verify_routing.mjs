
import http from 'http';

const URL = 'http://localhost:8080/students';

console.log(`Checking ${URL}...`);

const req = http.get(URL, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    console.log(`Status Code: ${res.statusCode}`);
    console.log(`Content-Type: ${res.headers['content-type']}`);
    
    const isHtml = data.toLowerCase().includes('<!doctype html>');
    const isOfflineError = data.includes('"error":"offline"');

    if (isHtml) {
      console.log('SUCCESS: Received HTML response (SPA Fallback working).');
      process.exit(0);
    } else if (isOfflineError) {
      console.log('FAILURE: Received Offline JSON error.');
      console.log('Response preview:', data.substring(0, 200));
      process.exit(1);
    } else {
      console.log('FAILURE: Received unexpected response.');
      console.log('Response preview:', data.substring(0, 200));
      process.exit(1);
    }
  });
});

req.on('error', (e) => {
  console.error(`ERROR: ${e.message}`);
  process.exit(1);
});
