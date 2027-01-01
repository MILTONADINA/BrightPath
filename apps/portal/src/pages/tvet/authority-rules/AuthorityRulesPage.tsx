/**
 * Feature 62 US-62.4 (TVET -> Accreditors, Programmes, Rules): accreditor
 * vocabulary version selector, regulator authority selector (nothing
 * pre-selected), certification composition rule display and curriculum rule
 * history. Online-only portal screen (LB-18); every read goes through the
 * NestJS backend. The programme ids come from the linking page as
 * `?programme=<TVET programme id>&universityProgramme=<university programme id>`.
 */
import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import { AccreditorVocabularySelector } from './AccreditorVocabularySelector';
import { AuthorityDraftList } from './AuthorityDraftList';
import { CertificationSection } from './CertificationSection';
import { CurriculumRuleHistory } from './CurriculumRuleHistory';
import { RegulatorAuthoritySelector } from './RegulatorAuthoritySelector';
import { RegulatorDraftForm } from './RegulatorDraftForm';
import { VocabularyDraftForm } from './VocabularyDraftForm';
import type { RegulatorVersion, VocabularyVersion } from './authorityRulesApi';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card variant="outlined">
      <CardContent sx={{ display: 'grid', gap: 2 }}>
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        {children}
      </CardContent>
    </Card>
  );
}

export default function AuthorityRulesPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const projection = useCapabilityProjection();
  const ready = projection.status === 'ready';
  const writesVocabulary = ready && projection.admitted.has('tvet.accreditor_vocabulary.version');
  const writesRegulator = ready && projection.admitted.has('tvet.regulator_authority.version');
  // Once the answer is in, a section the person cannot read sends no request.
  const hidesVocabulary = ready && !projection.admitted.has('tvet.accreditor_vocabulary.read');
  const hidesRegulator = ready && !projection.admitted.has('tvet.regulator_authority.read');
  const readsCertification = ready && projection.admitted.has('tvet.certification_rule.read');
  const writesCertification = ready && projection.admitted.has('tvet.certification_rule.version');
  const hidesCertification = ready && !readsCertification;
  const [searchParams] = useSearchParams();
  const tvetProgramme = searchParams.get('programme');
  const universityProgramme = searchParams.get('universityProgramme');
  const [vocabulary, setVocabulary] = useState<VocabularyVersion | null>(null);
  const [regulator, setRegulator] = useState<RegulatorVersion | null>(null);

  if (!organizationId) {
    return (
      <Alert severity="warning" sx={{ m: 3 }}>
        Choose a school first. Accreditor, regulator and curriculum rules belong to one school.
      </Alert>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 3, maxWidth: 1100 }}>
      <Box>
        <Typography variant="h4" component="h1">
          Accreditor, regulator and programme rules
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Every rule is a version supplied by the selected authority. Nothing here is a default.
        </Typography>
      </Box>

      <Section title="Accreditor vocabulary">
        {hidesVocabulary ? (
          <Alert severity="info">
            Your school has not given you access to accreditor vocabularies.
          </Alert>
        ) : (
          <AccreditorVocabularySelector
            organizationId={organizationId}
            value={vocabulary?.id ?? null}
            onChange={setVocabulary}
          />
        )}
        {writesVocabulary && (
          <>
            <VocabularyDraftForm key={organizationId} organizationId={organizationId} />
            <AuthorityDraftList family="accreditor-vocabulary" organizationId={organizationId} />
          </>
        )}
      </Section>

      <Section title="Regulator authority">
        {hidesRegulator ? (
          <Alert severity="info">
            Your school has not given you access to regulator authorities.
          </Alert>
        ) : (
          <RegulatorAuthoritySelector
            organizationId={organizationId}
            value={regulator?.id ?? null}
            onChange={setRegulator}
          />
        )}
        {writesRegulator && (
          <>
            <RegulatorDraftForm key={organizationId} organizationId={organizationId} />
            <AuthorityDraftList family="regulator-authority" organizationId={organizationId} />
          </>
        )}
      </Section>

      <Section title="Certification rule (theory and practical composition)">
        {hidesCertification ? (
          <Alert severity="info">
            Your school has not given you access to certification rules.
          </Alert>
        ) : (
          <CertificationSection
            key={organizationId}
            organizationId={organizationId}
            linkedProgrammeId={tvetProgramme && UUID.test(tvetProgramme) ? tvetProgramme : null}
            reads={readsCertification}
            writes={writesCertification}
          />
        )}
      </Section>

      <Section title="Curriculum rule history">
        {universityProgramme && UUID.test(universityProgramme) ? (
          <CurriculumRuleHistory
            organizationId={organizationId}
            programmeId={universityProgramme}
          />
        ) : (
          <Alert severity="info">
            Open this page from a programme to see its curriculum rules.
          </Alert>
        )}
      </Section>
    </Box>
  );
}
