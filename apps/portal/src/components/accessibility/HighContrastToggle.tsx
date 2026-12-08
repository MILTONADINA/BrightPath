import { useState, useEffect } from 'react';
import { browserStore } from '@/lib/auth/durable-auth-storage';
import ContrastIcon from '@mui/icons-material/Contrast';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/useToast';
import { Box } from '@mui/material';

export function HighContrastToggle() {
  const [highContrast, setHighContrast] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const saved = browserStore.getItem('highContrast');
    if (saved === 'true') {
      setHighContrast(true);
      document.documentElement.classList.add('high-contrast');
    }
  }, []);

  const toggleHighContrast = () => {
    const newValue = !highContrast;
    setHighContrast(newValue);

    if (newValue) {
      document.documentElement.classList.add('high-contrast');
      browserStore.setItem('highContrast', 'true');
      toast({
        title: 'High Contrast Mode Enabled',
        description: 'Colors have been adjusted for better visibility',
      });
    } else {
      document.documentElement.classList.remove('high-contrast');
      browserStore.setItem('highContrast', 'false');
      toast({
        title: 'High Contrast Mode Disabled',
        description: 'Default colors restored',
      });
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggleHighContrast}
      aria-label={highContrast ? 'Disable high contrast mode' : 'Enable high contrast mode'}
      aria-pressed={highContrast}
      sx={{ gap: 1 }}
    >
      <ContrastIcon sx={{ height: 16, width: 16 }} />
      <Box component="span" sx={{ display: { sm: 'inline' } }}>
        {highContrast ? 'High Contrast On' : 'High Contrast'}
      </Box>
    </Button>
  );
}
