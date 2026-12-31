/**
 * The grade level of a cohort, chosen from the levels in force today at the
 * session school (FR-005.c). The code is sent; nothing is typed. The list needs
 * the class levels capability.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import { academicFailure } from '@/lib/api/academic-versions';
import { fetchLevelStructureInForce } from '@/lib/api/locale-policy';
import { LOCALE_POLICY_PATHS } from '@/routes/locale-policy.routes';
import { AcademicFailureNotice } from './AcademicVersionStates';
import { SignedInOnly } from './SignedInOnly';

interface Props {
  value: string;
  onChange: (levelCode: string) => void;
  online: boolean;
  disabled?: boolean;
  label?: string;
}

export function GradeLevelChoice(props: Props) {
  return (
    <SignedInOnly>
      <AdmittedLevelChoice {...props} />
    </SignedInOnly>
  );
}

function AdmittedLevelChoice({ value, onChange, online, disabled, label = 'Grade level' }: Props) {
  const admitted = useIsOperationAdmitted('BP-ACADEMIC-LEVEL-001');
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const inForce = useQuery({
    queryKey: ['locale-level-in-force', organizationId],
    enabled: admitted && online && Boolean(organizationId),
    queryFn: () => fetchLevelStructureInForce(organizationId as string),
    retry: false,
  });
  if (!admitted) return <Alert severity="info" role="note">Choosing a grade level needs the class levels permission.</Alert>;
  if (inForce.isSuccess && !inForce.data.version)
    return (
      <Alert severity="info" role="note">
        This school has no class levels in force. Publish them first under{' '}
        <Link component={RouterLink} to={LOCALE_POLICY_PATHS.levels}>
          Class levels
        </Link>
        .
      </Alert>
    );
  const levels = inForce.data?.version?.levels ?? [];
  return (
    <Box>
      {inForce.isError && <AcademicFailureNotice failure={academicFailure(inForce.error)} />}
      <TextField
        select
        fullWidth
        label={label}
        value={levels.some((level) => level.code === value) ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        {levels.map((level) => (
          <MenuItem key={level.code} value={level.code}>
            {level.name} ({level.code})
          </MenuItem>
        ))}
      </TextField>
    </Box>
  );
}
