/** How a link was shown and where it stands, as sentences. */
import type { HrLinkProposal, LinkProofClass } from '@/lib/api/hr-employment-acts';

const PROOF: Record<LinkProofClass, string> = {
  identity_document_seen: 'An identity document was seen.',
  school_records_compared: 'The school’s records were compared.',
  person_confirmed: 'The person confirmed it.',
};

const STATE: Record<HrLinkProposal['state'], string> = {
  proposed: 'Waiting for a second person to confirm it.',
  confirmed: 'A second person confirmed it.',
};

export const proofSentence = (proof: LinkProofClass): string =>
  PROOF[proof] ?? 'Shown in another way.';

export const stateSentence = (state: HrLinkProposal['state']): string =>
  STATE[state] ?? 'Its state is not known.';
