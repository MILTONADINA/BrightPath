import { pathToFileURL } from 'node:url';
import { startSimulator, MARKER, refuse } from './runtime.mjs';
import { stripe } from './stripe.mjs';
import { mpesa } from './mpesa.mjs';
import { email, sms } from './sinks.mjs';

export function startProvider(provider, options = {}) {
  const factories = { stripe, mpesa, email, sms };
  refuse(Object.hasOwn(factories, provider), 'UNKNOWN_PROVIDER');
  return startSimulator({ ...options, provider, factory: factories[provider] });
}
async function main() {
  const [provider, flag, port = '0', callbackUrl] = process.argv.slice(2);
  refuse(flag === '--practice' && process.argv.length <= 7, 'PRACTICE_FLAG_REQUIRED');
  const service = await startProvider(provider, { marker: MARKER, port: Number(port), callbackUrl });
  console.log(`practice-simulator ${provider} ${service.url}`);
  const stop = async () => { await service.close(); };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
