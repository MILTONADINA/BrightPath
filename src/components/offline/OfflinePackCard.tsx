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
  onDownload: (packId: string) => void;
  isDownloading?: boolean;
}

export function OfflinePackCard({ pack, onDownload, isDownloading }: OfflinePackCardProps) {
  const formatBytes = (bytes: number | null) => {
    if (!bytes) return "Unknown size";
    const mb = bytes / (1024 * 1024);
    return mb < 1 ? `${(bytes / 1024).toFixed(1)} KB` : `${mb.toFixed(1)} MB`;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-lg">{pack.name}</CardTitle>
            {pack.description && (
              <CardDescription className="mt-1">{pack.description}</CardDescription>
            )}
          </div>
          <Badge variant="secondary">
            <DownloadIcon className="mr-1 h-3 w-3" />
            {pack.download_count}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">
              {pack.file_count} {pack.file_count === 1 ? 'file' : 'files'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <StorageIcon className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">{formatBytes(pack.size_bytes)}</span>
          </div>
        </div>

        {pack.published_at && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarTodayIcon className="h-3 w-3" />
            <span>
              Published {formatDistanceToNow(new Date(pack.published_at), { addSuffix: true })}
            </span>
          </div>
        )}

        <Button
          onClick={() => onDownload(pack.id)}
          disabled={isDownloading}
          className="w-full"
        >
          {isDownloading ? (
            <>
              <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
              Downloading...
            </>
          ) : (
            <>
              <DownloadIcon className="mr-2 h-4 w-4" />
              Download Pack
            </>
          )}
        </Button>

        <p className="text-xs text-muted-foreground text-center">
          Works offline • No internet required after download
        </p>
      </CardContent>
    </Card>
  );
}
