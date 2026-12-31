import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { WriteFailure } from '@/components/tertiary/request-feedback';
import {
  createMapping,
  listMappableOfferings,
  listMappableSections,
} from '@/lib/api/tertiary-offering-section-mappings';
import { ChoiceSelect } from './ChoiceSelect';

export function MappingForm({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [offeringId, setOfferingId] = useState('');
  const [sectionId, setSectionId] = useState('');
  // One intent per chosen pair, so a retry after a lost response is the same act.
  const [intentId, setIntentId] = useState(() => crypto.randomUUID());
  const choose = (set: (value: string) => void) => (value: string) => {
    set(value);
    setIntentId(crypto.randomUUID());
  };
  const save = useMutation({
    mutationFn: createMapping,
    onSuccess: async () => {
      setOfferingId('');
      setSectionId('');
      setIntentId(crypto.randomUUID());
      await client.invalidateQueries({ queryKey: ['offering-section-mappings'] });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({
      organization_id: organizationId,
      intent_id: intentId,
      offering_id: offeringId,
      class_section_id: sectionId,
    });
  };

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      <ChoiceSelect
        label="Course offering"
        queryKey={['offering-section-choices', 'offerings', organizationId]}
        load={(cursor) => listMappableOfferings(organizationId, cursor)}
        value={offeringId}
        onChange={choose(setOfferingId)}
      />
      <ChoiceSelect
        label="Class section"
        queryKey={['offering-section-choices', 'sections', organizationId]}
        load={(cursor) => listMappableSections(organizationId, cursor)}
        value={sectionId}
        onChange={choose(setSectionId)}
      />
      <WriteFailure error={save.error} />
      {save.isSuccess && <Typography role="status">Saved.</Typography>}
      <Button
        type="submit"
        variant="contained"
        disabled={save.isPending || !offeringId || !sectionId}
        sx={{ minHeight: 48 }}
      >
        Map offering to section
      </Button>
    </Box>
  );
}
