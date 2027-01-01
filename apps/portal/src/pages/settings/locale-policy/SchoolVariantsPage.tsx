import { Alert, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { NOT_CLASSIFIED_COPY, schoolVariants } from './schemaVariantsApi';
import VariantList from './VariantList';

export default function SchoolVariantsPage() {
  const { user, getCurrentOrganizationId } = useAuth();
  const school = getCurrentOrganizationId();
  return (
    <Stack component="main" aria-label="School schema variants" spacing={3} sx={{ p: 3 }}>
      <Typography variant="h4" component="h1">School schema variants</Typography>
      {!school ? <Alert severity="info">Choose a school to see its published versions.</Alert> :
        <VariantList key={`${user?.id}:${school}`} title="Versions in force"
          empty={page => page.institution_type === null ? NOT_CLASSIFIED_COPY
            : 'No published versions are in force for this type of school.'}
          load={(after?: string) => schoolVariants(school, after)}>
          {row => <>
            <Typography component="h3" variant="h6">{row.name} · {row.version}</Typography>
            <Typography>{row.kind} · {row.code}</Typography>
            <Typography>In force since {new Date(row.effective_from).toLocaleString()}</Typography>
          </>}
        </VariantList>}
    </Stack>
  );
}
