/**
 * US-69.4 / FR-004 / FR-008: media and print for one material id from the route.
 * No id means the page denies and mounts no print or media request.
 */
import Box from '@mui/material/Box';
import { useParams } from 'react-router-dom';
import { MaterialOfflineSection } from '@/components/lms-offline/sections/MaterialOfflineSection';
import { LmsOfflineNeutral } from '@/components/lms-offline/LmsOfflineStates';
import { LMS_OFFLINE_COPY } from '@/components/lms-offline/lms-offline-copy';

export default function TranscriptViewerPage() {
  const { materialId } = useParams();
  const id = materialId?.trim() ?? '';
  if (id.length === 0) {
    return <LmsOfflineNeutral text={LMS_OFFLINE_COPY.notAvailable} />;
  }

  return (
    <Box data-testid="transcript-viewer-page" data-material-id={id} sx={{ p: 2, minWidth: 0 }}>
      <MaterialOfflineSection materialId={id} materialTitle={null} onClose={() => undefined} />
    </Box>
  );
}
