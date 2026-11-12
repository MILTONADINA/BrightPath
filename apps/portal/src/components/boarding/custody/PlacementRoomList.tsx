/**
 * Room choice for a placement, with capacity shown per room (FR-002). A
 * free-bed count is a guide only: the server decides under its policy.
 */
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Chip from '@mui/material/Chip';
import Box from '@mui/material/Box';
import BlockIcon from '@mui/icons-material/Block';
import { roomHasFreeBed, type PlacementRoom } from '@/lib/api/boarding/placements';
import { msg } from './custody-messages';

export function PlacementRoomList({
  rooms,
  value,
  onChange,
}: {
  rooms: PlacementRoom[];
  value: string;
  onChange: (roomId: string) => void;
}) {
  return (
    <FormControl component="fieldset">
      <FormLabel component="legend">{msg('placement.room')}</FormLabel>
      <RadioGroup value={value} onChange={(event) => onChange(event.target.value)}>
        {rooms.map((room) => {
          const free = roomHasFreeBed(room);
          const capacity =
            room.capacity === null || room.occupied === null
              ? msg('physical.NOT_RECORDED')
              : msg('placement.roomCapacity', { occupied: room.occupied, capacity: room.capacity });
          return (
            <FormControlLabel
              key={room.id}
              value={room.id}
              disabled={!free}
              control={<Radio sx={{ minWidth: 48, minHeight: 48 }} />}
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <span>{room.room_number}</span>
                  <span>· {capacity}</span>
                  {!free ? (
                    <Chip size="small" variant="outlined" icon={<BlockIcon aria-hidden="true" />} label={msg('placement.roomFull')} />
                  ) : null}
                </Box>
              }
            />
          );
        })}
      </RadioGroup>
    </FormControl>
  );
}
