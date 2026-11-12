/**
 * Dormitory selector shared by the placement, occupancy and roll-call screens.
 * Lists only what the backend scopes to the caller (id and name).
 */
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import { useCustodyDormitories } from '@/hooks/useBoarding/use-custody-dashboard';
import { msg } from './custody-messages';
import { CustodyEmpty, CustodyLoading, CustodyReadFailure } from './CustodyStates';

export function DormitoryPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (dormitoryId: string) => void;
}) {
  const dormitories = useCustodyDormitories();
  if (dormitories.isLoading) return <CustodyLoading />;
  if (dormitories.error) {
    return (
      <CustodyReadFailure error={dormitories.error} onRetry={() => void dormitories.refetch()} />
    );
  }
  const options = dormitories.data ?? [];
  if (options.length === 0) return <CustodyEmpty text={msg('picker.empty')} />;
  return (
    <FormControl sx={{ minWidth: 240, mb: 2 }}>
      <InputLabel id="custody-dormitory-label">{msg('picker.dormitory')}</InputLabel>
      <Select
        labelId="custody-dormitory-label"
        label={msg('picker.dormitory')}
        value={options.some((option) => option.id === value) ? value : ''}
        onChange={(event) => onChange(String(event.target.value))}
        sx={{ minHeight: 48 }}
      >
        {options.map((option) => (
          <MenuItem key={option.id} value={option.id} sx={{ minHeight: 48 }}>
            {option.name}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
