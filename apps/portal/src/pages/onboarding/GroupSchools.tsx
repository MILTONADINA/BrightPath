import { useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import BusinessIcon from '@mui/icons-material/Business';
import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/useToast';
import { fetchCountries } from '@/lib/api/settings';
import {
  provisionGroupSchool,
  GroupSchoolProvisioningError,
  type GroupSchoolDraft,
  type GroupSchoolProvisioningResult,
} from '@/lib/api/group-onboarding';
import { GroupSchoolFormCard } from './GroupSchoolFormCard';

interface SchoolRow extends GroupSchoolDraft {
  row_id: string;
  result?: GroupSchoolProvisioningResult;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function blankSchool(): SchoolRow {
  return {
    row_id: crypto.randomUUID(),
    name: '',
    country_code: '',
    region: '',
    level: '',
    principal_name: '',
    principal_email: '',
  };
}

function rowIsComplete(row: SchoolRow): boolean {
  return [
    row.name,
    row.country_code,
    row.region,
    row.level,
    row.principal_name,
    row.principal_email,
  ].every((value) => value.trim().length > 0);
}

export default function GroupSchools() {
  const [searchParams] = useSearchParams();
  const organizationId = searchParams.get('org_id');
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [schools, setSchools] = useState<SchoolRow[]>([blankSchool()]);
  const {
    data: countries = [],
    isLoading: countriesLoading,
    error: countriesError,
  } = useQuery({
    queryKey: ['country-presets', 'group-school-onboarding'],
    queryFn: fetchCountries,
  });

  const updateSchool = (
    index: number,
    field: keyof GroupSchoolDraft,
    value: string,
  ) => {
    setSchools((current) =>
      current.map((school, candidate) =>
        candidate === index
          ? { ...school, [field]: value, result: undefined }
          : school,
      ),
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!organizationId || !UUID_RE.test(organizationId)) return;
    if (countriesError || countriesLoading || countries.length === 0) {
      toast({
        title: 'Country catalog unavailable',
        description: 'Retry after the supported-country catalog has loaded.',
        variant: 'destructive',
      });
      return;
    }
    if (!schools.every(rowIsComplete)) {
      toast({
        title: 'Missing Information',
        description: 'Complete every required school and principal field.',
        variant: 'destructive',
      });
      return;
    }
    const supportedCountries = new Set(countries.map((country) => country.id));
    if (
      schools.some((school) => !supportedCountries.has(school.country_code))
    ) {
      toast({
        title: 'Unsupported country',
        description:
          'Choose each school country from the current supported catalog.',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    const next = schools.map((school) => ({ ...school }));
    for (let index = 0; index < next.length; index += 1) {
      if (next[index].result?.complete) continue;
      try {
        const result = await provisionGroupSchool(organizationId, next[index]);
        next[index] = {
          ...next[index],
          school_id: result.school_id ?? next[index].school_id,
          result,
        };
      } catch (error: unknown) {
        const schoolId =
          error instanceof GroupSchoolProvisioningError
            ? error.schoolId
            : next[index].school_id;
        next[index] = {
          ...next[index],
          school_id: schoolId,
          result: {
            school_id: schoolId,
            complete: false,
            invitation_pending: false,
            message:
              error instanceof Error
                ? error.message
                : 'This school was not completed. Retry or review the Schools Directory.',
          },
        };
      }
      setSchools([...next]);
    }
    setIsLoading(false);

    const completed = next.filter((school) => school.result?.complete).length;
    if (completed === next.length) {
      toast({
        title: 'Group Setup Complete',
        description: `${completed} school${completed === 1 ? '' : 's'} created with confirmed principal invitations.`,
      });
      void navigate('/dashboard'); // void: navigate does not reject
      return;
    }
    toast({
      title: 'Group Setup Partially Complete',
      description:
        `${completed} of ${next.length} schools completed. Persisted schools were not rolled back; ` +
        'review each row and retry only the unfinished work.',
      variant: 'destructive',
    });
  };

  if (!organizationId || !UUID_RE.test(organizationId)) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 2,
        }}
      >
        <Card sx={{ width: '100%', maxWidth: '32rem' }}>
          <CardHeader>
            <CardTitle>Invalid Link</CardTitle>
            <CardDescription>
              The root organization identifier is missing or invalid. Please
              start over.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => { void navigate('/onboarding/group/organization'); }}>
              Restart group setup
            </Button>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        p: { xs: 2, md: 4 },
        bgcolor: 'background.default',
      }}
    >
      <Card sx={{ width: '100%', maxWidth: '64rem', mx: 'auto' }}>
        <CardHeader>
          <BusinessIcon
            sx={{ mx: 'auto', height: 40, width: 40, color: 'primary.main' }}
          />
          <CardTitle sx={{ textAlign: 'center', fontSize: '1.5rem' }}>
            Add Schools to Your Organization
          </CardTitle>
          <CardDescription sx={{ textAlign: 'center' }}>
            Create each school and send its principal a backend-issued
            invitation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box
            component="form"
            onSubmit={(e) => { void handleSubmit(e); }}
            sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}
          >
            {countriesLoading && (
              <Box role="status">Loading supported countries…</Box>
            )}
            {countriesError && (
              <Box role="alert" sx={{ color: 'error.main' }}>
                Supported countries could not be loaded. Retry before
                continuing.
              </Box>
            )}
            {schools.map((school, index) => (
              <GroupSchoolFormCard
                key={school.row_id}
                index={index}
                school={school}
                countries={countries}
                result={school.result}
                canRemove={schools.length > 1}
                busy={isLoading}
                onChange={(field, value) => updateSchool(index, field, value)}
                onRemove={() =>
                  setSchools((current) =>
                    current.filter((_, candidate) => candidate !== index),
                  )
                }
              />
            ))}

            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setSchools((current) => [...current, blankSchool()])
              }
              disabled={isLoading}
            >
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Add Another School
            </Button>
            <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
              <Button
                type="button"
                variant="outline"
                sx={{ flex: 1 }}
                onClick={() => { void navigate('/dashboard'); }}
              >
                Finish Later
              </Button>
              <Button
                type="submit"
                sx={{ flex: 1 }}
                disabled={
                  isLoading || countriesLoading || Boolean(countriesError)
                }
              >
                {isLoading && <CircularProgress size={16} sx={{ mr: 1 }} />}
                Create Schools &amp; Send Invitations
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
