/** One paged list of records to pick from; nothing is typed or pasted. */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Checkbox,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Radio,
  Stack,
  Typography,
} from '@mui/material';
import { explain } from './explain';
import { fetchChoices, type Choice, type ChoiceKind } from './registrationDeskApi';

interface Props {
  title: string;
  principal: string;
  schoolId: string;
  kind: ChoiceKind;
  academicYearId?: string;
  multiple?: boolean;
  selected: readonly string[];
  disabledChoice?: (choice: Choice) => boolean;
  onPick: (choice: Choice) => void;
}

export function ChoiceList({ title, principal, multiple, selected, ...props }: Props) {
  const { schoolId, kind, academicYearId } = props;
  const [page, setPage] = useState(1);
  const read = useQuery({
    queryKey: ['registration-choices', principal, schoolId, kind, academicYearId, page],
    queryFn: () => fetchChoices({ schoolId, kind, academicYearId, page }),
    retry: false,
  });
  const Mark = multiple ? Checkbox : Radio;
  return (
    <Stack component="section" aria-label={title} spacing={1}>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      {read.isLoading && <Typography role="status">Loading…</Typography>}
      {read.isError && <Alert severity="error">{explain(read.error)}</Alert>}
      {read.data && read.data.items.length === 0 && (
        <Typography>Nothing to choose from yet.</Typography>
      )}
      <List dense>
        {read.data?.items.map((choice) => (
          <ListItemButton
            key={choice.id}
            role={multiple ? 'checkbox' : 'radio'}
            aria-checked={selected.includes(choice.id)}
            disabled={props.disabledChoice?.(choice)}
            onClick={() => props.onPick(choice)}
          >
            <ListItemIcon>
              <Mark checked={selected.includes(choice.id)} tabIndex={-1} disableRipple />
            </ListItemIcon>
            <ListItemText primary={choice.label} />
          </ListItemButton>
        ))}
      </List>
      {(page > 1 || read.data?.hasMore) && (
        <Stack direction="row" spacing={1}>
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous {title.toLowerCase()}
          </Button>
          <Button disabled={!read.data?.hasMore} onClick={() => setPage(page + 1)}>
            More {title.toLowerCase()}
          </Button>
        </Stack>
      )}
    </Stack>
  );
}
