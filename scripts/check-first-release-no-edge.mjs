// Repository entry point; the build-owned implementation ships in backend/.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runFirstReleaseNoEdge } from '../backend/scripts/check-first-release-no-edge.mjs';
export {
  firstReleaseEdgeFindings,
  checkFirstReleaseNoEdge,
} from '../backend/scripts/check-first-release-no-edge.mjs';

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runFirstReleaseNoEdge();
}
