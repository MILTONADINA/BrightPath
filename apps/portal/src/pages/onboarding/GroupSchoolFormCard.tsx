import DeleteIcon from '@mui/icons-material/Delete';
import Box from '@mui/material/Box';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { CountryPreset } from '@/lib/api/settings';
import type {
  GroupSchoolDraft,
  GroupSchoolProvisioningResult,
} from '@/lib/api/group-onboarding';

const INSTITUTION_LEVELS = [
  { value: 'primary', label: 'Primary School' },
  { value: 'secondary', label: 'Secondary School' },
  { value: 'tvet', label: 'TVET/Vocational' },
  { value: 'university', label: 'University/College' },
];

interface Props {
  index: number;
  school: GroupSchoolDraft;
  countries: CountryPreset[];
  result?: GroupSchoolProvisioningResult;
  canRemove: boolean;
  busy: boolean;
  onChange: (field: keyof GroupSchoolDraft, value: string) => void;
  onRemove: () => void;
}

export function GroupSchoolFormCard({
  index,
  school,
  countries,
  result,
  canRemove,
  busy,
  onChange,
  onRemove,
}: Props) {
  const schoolLocked = busy || Boolean(school.school_id);
  const principalLocked = busy || Boolean(result?.complete);
  return (
    <Card sx={{ position: 'relative' }}>
      <CardHeader sx={{ pb: 2 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <CardTitle sx={{ fontSize: '1rem' }}>School {index + 1}</CardTitle>
          {canRemove && (
            <Button
              aria-label={`Delete School ${index + 1}`}
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy || Boolean(school.school_id)}
              onClick={onRemove}
            >
              <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </Button>
          )}
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor={`school-name-${index}`}>School name *</Label>
          <Input
            id={`school-name-${index}`}
            value={school.name}
            onChange={(event) => onChange('name', event.target.value)}
            placeholder="e.g., St. Mary's Secondary School"
            disabled={schoolLocked}
            required
          />
        </Box>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor={`school-country-${index}`}>Country *</Label>
            <Select
              value={school.country_code}
              onValueChange={(value) => onChange('country_code', value)}
              disabled={schoolLocked}
            >
              <SelectTrigger id={`school-country-${index}`}>
                <SelectValue placeholder="Select a country" />
              </SelectTrigger>
              <SelectContent>
                {countries.map((country) => (
                  <SelectItem key={country.id} value={country.id}>
                    {country.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor={`school-region-${index}`}>Region/City *</Label>
            <Input
              id={`school-region-${index}`}
              value={school.region}
              onChange={(event) => onChange('region', event.target.value)}
              placeholder="e.g., Nairobi"
              disabled={schoolLocked}
              required
            />
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor={`school-level-${index}`}>Institution Level *</Label>
          <Select
            value={school.level}
            onValueChange={(value) => onChange('level', value)}
            disabled={schoolLocked}
          >
            <SelectTrigger id={`school-level-${index}`}>
              <SelectValue placeholder="Select an institution level" />
            </SelectTrigger>
            <SelectContent>
              {INSTITUTION_LEVELS.map((level) => (
                <SelectItem key={level.value} value={level.value}>
                  {level.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Box>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor={`principal-name-${index}`}>Principal name *</Label>
            <Input
              id={`principal-name-${index}`}
              value={school.principal_name}
              onChange={(event) =>
                onChange('principal_name', event.target.value)
              }
              disabled={principalLocked}
              required
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor={`principal-email-${index}`}>
              Principal email *
            </Label>
            <Input
              id={`principal-email-${index}`}
              type="email"
              value={school.principal_email}
              onChange={(event) =>
                onChange('principal_email', event.target.value)
              }
              placeholder="principal@school.edu"
              disabled={principalLocked}
              required
            />
          </Box>
        </Box>

        {result && (
          <Box
            role="status"
            sx={{
              color: result.complete
                ? 'success.main'
                : result.invitation_pending
                  ? 'warning.main'
                  : 'error.main',
            }}
          >
            {result.message}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
