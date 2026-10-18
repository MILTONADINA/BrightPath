/**
 * Offline Pack Card Component
 * Display and download offline content packs
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import StorageIcon from "@mui/icons-material/Storage";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import { Box } from "@mui/material";

interface OfflinePackCardProps {
  pack: {
    id: string;
    name: string;
    description: string | null;
    file_count: number;
    size_bytes: number | null;
    published_at: string | null;
    download_count: number;
  };
  onDownload?: (packId: string) => void;
  isDownloading?: boolean;
  downloadAvailable?: boolean;
}

export function OfflinePackCard({ pack, onDownload, isDownloading, downloadAvailable = false }: OfflinePackCardProps) {
  const formatBytes = (bytes: number | null) => {
    if (!bytes) return "Unknown size";
    const mb = bytes / (1024 * 1024);
    return mb < 1 ? `${(bytes / 1024).toFixed(1)} KB` : `${mb.toFixed(1)} MB`;
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <Box sx={{ flex: 1 }}>
            <CardTitle sx={{ fontSize: '1.125rem' }}>{pack.name}</CardTitle>
            {pack.description && (
              <CardDescription sx={{ mt: 0.5 }}>{pack.description}</CardDescription>
            )}
          </Box>
          <Badge variant="secondary">
            <DownloadIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
            {pack.download_count}
          </Badge>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, fontSize: '0.875rem' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {pack.file_count} {pack.file_count === 1 ? 'file' : 'files'}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <StorageIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            <Box component="span" sx={{ color: 'text.secondary' }}>{formatBytes(pack.size_bytes)}</Box>
          </Box>
        </Box>

        {pack.published_at && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
            <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
            <span>
              Published {formatDistanceToNow(new Date(pack.published_at), { addSuffix: true })}
            </span>
          </Box>
        )}

        <Button
          onClick={() => onDownload?.(pack.id)}
          disabled={!downloadAvailable || isDownloading}
          sx={{ width: '100%' }}
        >
          {!downloadAvailable ? (
            "Content download unavailable"
          ) : isDownloading ? (
            <>
              <CircularProgress size={16} sx={{ mr: 1 }} />
              Downloading...
            </>
          ) : (
            <>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Download Pack
            </>
          )}
        </Button>

        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', textAlign: 'center' }}>
          {downloadAvailable
            ? "Works offline after a completed content download"
            : "This pack is listed for planning; content files are not yet available."}
        </Box>
      </CardContent>
    </Card>
  );
}
