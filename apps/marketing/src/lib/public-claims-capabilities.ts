import type { ClaimClass } from './public-claims';

/**
 * Capability, assurance and adoption claims for INV-TRUTH-028. The draft
 * release profile enables no certification, AI feature, outcome promise,
 * offline mode, multi-country coverage or customer base, so each shape below
 * is an unsupported claim on a public marketing page until a profile enables
 * it. Same closed-vocabulary caveat as public-claims.ts.
 */

const SP = '[^\\S\\r\\n]*';
const COUNT_WORD =
  '\\d[\\d,]*\\+?|a\\s+dozen|dozens|hundreds|thousands|millions|dozens\\s+of|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty[\\s-]?four|fifty';
const PEOPLE =
  '(?:schools?|institutions?|colleges?|universities|learners?|students?|pupils?|teachers?|parents?|users?|families|districts?)';

export const CAPABILITY_RULES: ReadonlyArray<{ claimClass: ClaimClass; pattern: RegExp }> = [
  {
    claimClass: 'coverage-count',
    pattern: new RegExp(
      `\\b(?:${COUNT_WORD})${SP}(?:african${SP})?(?:countries|nations|markets)\\b|\\b(?:pan-?african|continent-?wide)\\b|\\b(?:all|every)${SP}(?:african${SP})?(?:countries|nations)\\b`,
      'giu',
    ),
  },
  {
    claimClass: 'certification-or-compliance',
    pattern: new RegExp(
      `\\bISO${SP}-?${SP}\\d{3,5}\\b|\\bSOC${SP}[123]\\b|\\b(?:GDPR|HIPAA|FERPA|COPPA|POPIA|NDPR|NDPA|PCI${SP}-?${SP}DSS|CCPA)\\b|\\b(?:certified|certification|accredited|compliant|compliance|audited)\\b|\\b(?:independent|third-party|external)${SP}(?:security|audit|assessment|review)|\\b(?:security${SP}(?:assessment|audit)|penetration${SP}test(?:ed|ing)?|pen-?test(?:ed|ing)?)\\b|\\bdata${SP}protection${SP}(?:act|law|regulations?)\\b`,
      'giu',
    ),
  },
  {
    claimClass: 'ai',
    pattern: new RegExp(
      `\\bAI\\b|\\bA\\.I\\.|\\bartificial${SP}intelligence\\b|\\bmachine${SP}learning\\b|\\b(?:LLM|GPT|ChatGPT|OpenAI|Gemini|Claude)\\b|\\bchat-?bots?\\b|\\bpredictive\\b|\\bsmart${SP}(?:insights|analytics|recommendations?)\\b`,
      'giu',
    ),
  },
  {
    claimClass: 'outcome',
    pattern: new RegExp(
      `\\b(?:improves?|improved|improving|boosts?|boosted|increases?|increased|reduces?|reduced|cuts?|saves?|raises?|lifts?|doubles?|triples?)\\b[^.\\n]{0,40}?\\d+(?:\\.\\d+)?${SP}%|\\d+(?:\\.\\d+)?${SP}%${SP}(?:more|less|fewer|faster|higher|lower|better|increase|improvement|reduction|growth)\\b|\\b(?:better|improved|higher|stronger)${SP}(?:results|outcomes|grades|performance|learning)\\b|\\bproven\\b|\\bguarantee[sd]?\\b`,
      'giu',
    ),
  },
  {
    claimClass: 'offline',
    pattern: new RegExp(
      `\\b(?:works?|working|runs?)${SP}(?:fully${SP}|completely${SP}|entirely${SP}|even${SP}|seamlessly${SP})?(?:offline|without${SP}(?:an?${SP}|the${SP})?(?:internet|connection|connectivity|data))|\\boffline-?${SP}first\\b|\\b(?:fully|completely|entirely|100%)${SP}offline\\b|\\bno${SP}internet${SP}(?:needed|required)\\b|\\bwithout${SP}(?:an?${SP}|the${SP})?internet\\b`,
      'giu',
    ),
  },
  {
    claimClass: 'adoption',
    pattern: new RegExp(
      `\\b(?:trusted|used|loved|chosen|adopted|relied${SP}on)${SP}by\\b|\\b(?:${COUNT_WORD})${SP}(?:${PEOPLE})\\b|\\b(?:testimonials?|case${SP}stud(?:y|ies))\\b|\\bleading${SP}(?:provider|platform|solution)\\b`,
      'giu',
    ),
  },
  // FR-026 / BP-OFFLINE-UNSUPPORTED-TRANSPORT-001: peer-to-peer sync, predictive
  // private caching, guaranteed background delivery and lost-device byte recovery
  // are not admitted capabilities, so any such claim in product text is refused.
  {
    claimClass: 'unsupported-transport',
    pattern: new RegExp(
      `\\bpeer[\\s-]+to[\\s-]+peer\\b|\\bP2P\\b|\\bdevice[\\s-]+to[\\s-]+device${SP}sync\\w*` +
        `|\\bcach(?:e|es|ing)${SP}(?:ahead|in${SP}advance)\\b|\\bpredictive(?:ly)?${SP}(?:private${SP})?cach(?:e|es|ing|ed)\\b|\\bcach(?:e|es|ing)${SP}(?:ahead|before)${SP}(?:you|users?|people)${SP}(?:need|ask|request)\\b` +
        `|\\b(?:guaranteed|guarantee[sd]?|ensures?|always)${SP}(?:background${SP}(?:delivery|sync\\w*|upload\\w*|updates?)|delivery${SP}(?:in|while)${SP}(?:the${SP})?background)\\b` +
        `|\\bbackground${SP}(?:sync\\w*|delivery|upload\\w*)${SP}(?:guarantees?|ensures?)\\b` +
        `|\\b(?:syncs?|sends?|uploads?|delivers?)${SP}(?:[\\p{L}]+${SP}){0,2}?in${SP}the${SP}background${SP}(?:even|even${SP}when|even${SP}if|no${SP}matter)\\b` +
        `|\\b(?:recover|recovers|recovery|restore|restores|retrieve|retrieves|get${SP}back)${SP}(?:[\\p{L}]+${SP}){0,4}?(?:lost|stolen|damaged)${SP}(?:device|phone|tablet|laptop|bytes?|data|files?)s?\\b` +
        `|\\b(?:lost|stolen|damaged)${SP}(?:device|phone|tablet|laptop|bytes?|data|files?)s?${SP}(?:[\\p{L}]+${SP}){0,3}?(?:can|will|could)${SP}be${SP}(?:recovered|restored|retrieved)\\b`,
      'giu',
    ),
  },
];
