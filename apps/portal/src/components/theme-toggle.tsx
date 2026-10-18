import { Button } from '@/components/ui/button';
import Tooltip from '@mui/material/Tooltip';
import LightModeIcon from '@mui/icons-material/LightMode';

export function ThemeToggle() {
  return (
    <Tooltip title="BrightPath currently uses a fixed light theme">
      <span>
        <Button variant="outline" size="icon" disabled aria-label="Theme fixed to light mode">
          <LightModeIcon sx={{ height: '1.2rem', width: '1.2rem' }} aria-hidden="true" />
        </Button>
      </span>
    </Tooltip>
  );
}
