import { useState } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import DownloadIcon from '@mui/icons-material/Download';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/useToast';
import { downloadUserGuidePdf } from '@/lib/user-guide-pdf';
import { Box } from '@mui/material';

export function UserGuideSection() {
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const handleDownloadGuide = async () => {
    setIsGenerating(true);

    try {
      await downloadUserGuidePdf();
      toast({
        title: 'Guide Downloaded',
        description: 'The current BrightPath user guide has been downloaded successfully',
      });
    } catch (error) {
      const { prodConsole } = await import('@/lib/production-logger');
      prodConsole.error('Error downloading guide:', error);
      toast({
        title: 'Download Failed',
        description: error instanceof Error ? error.message : 'Failed to generate user guide',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <MenuBookIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          <CardTitle>User Guide</CardTitle>
        </Box>
        <CardDescription>
          Download the current BrightPath quick-start, offline, privacy, and support guidance
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box
          sx={{
            borderRadius: 2,
            border: 1,
            borderColor: 'divider',
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Box component="h4" sx={{ fontWeight: 500 }}>
            What's Included:
          </Box>
          <Box
            component="ul"
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
              fontSize: '0.875rem',
              color: 'text.secondary',
            }}
          >
            <Box component="li">Choosing the correct web or native surface</Box>
            <Box component="li">Offline acknowledgement and recovery guidance</Box>
            <Box component="li">Privacy, payment, and support essentials</Box>
          </Box>
        </Box>

        <Button
          onClick={() => { void handleDownloadGuide(); }}
          disabled={isGenerating}
          sx={{ width: '100%' }}
          size="lg"
        >
          {isGenerating ? (
            <>
              <CircularProgress size={16} sx={{ mr: 1 }} />
              Generating Guide...
            </>
          ) : (
            <>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Download PDF User Guide
            </>
          )}
        </Button>

        <Box
          component="p"
          sx={{ fontSize: '0.75rem', color: 'text.secondary', textAlign: 'center' }}
        >
          The guide is generated locally from version-controlled BrightPath guidance
        </Box>
      </CardContent>
    </Card>
  );
}
