/**
 * Offline Packs Page
 * Browse and download offline content packs
 */

import { useState } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import SearchIcon from "@mui/icons-material/Search";
import { useOfflinePacks } from "@/hooks/useOfflinePacks";
import { OfflinePackCard } from "@/components/offline/OfflinePackCard";
import { Input } from "@/components/ui/input";

export default function OfflinePacksPage() {
  const { packs, isLoading, downloadPack, isDownloading } = useOfflinePacks();
  const [searchQuery, setSearchQuery] = useState("");
  const [downloadingPackId, setDownloadingPackId] = useState<string | null>(null);

  const filteredPacks = packs.filter((pack) =>
    pack.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    pack.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDownload = (packId: string) => {
    setDownloadingPackId(packId);
    downloadPack(
      {
        packId,
        deviceInfo: {
          userAgent: navigator.userAgent,
          platform: navigator.platform,
        },
      },
      {
        onSettled: () => setDownloadingPackId(null),
      }
    );
  };

  return (
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-7xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold flex items-center gap-4 sm:gap-3">
          <DownloadIcon className="h-12 w-12 sm:h-8 sm:w-8 text-primary" />
          Offline Content Packs
        </h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Download course materials for offline access – perfect for low-bandwidth areas
        </p>
      </div>

      {/* Search */}
      <div className="mb-8 sm:mb-6">
        <div className="relative max-w-2xl sm:max-w-md">
          <SearchIcon className="absolute left-4 sm:left-3 top-5 sm:top-3 h-6 w-6 sm:h-4 sm:w-4 text-muted-foreground" />
          <Input
            placeholder="Search packs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-14 sm:pl-9 min-h-[56px] sm:min-h-[44px] text-lg sm:text-base"
          />
        </div>
      </div>

      {/* Packs Grid */}
      {isLoading ? (
        <div className="text-center py-16 sm:py-12 text-xl sm:text-base text-muted-foreground">Loading packs...</div>
      ) : filteredPacks.length === 0 ? (
        <div className="text-center py-16 sm:py-12">
          <DownloadIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mx-auto mb-6 sm:mb-4" />
          <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">
            {searchQuery ? "No packs found" : "No offline packs available"}
          </h3>
          <p className="text-lg sm:text-base text-muted-foreground">
            {searchQuery
              ? "Try adjusting your search"
              : "Check back later for new content"}
          </p>
        </div>
      ) : (
        <div className="grid gap-8 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredPacks.map((pack) => (
            <OfflinePackCard
              key={pack.id}
              pack={pack}
              onDownload={handleDownload}
              isDownloading={downloadingPackId === pack.id}
            />
          ))}
        </div>
      )}

      {/* Info Footer */}
      <div className="mt-16 sm:mt-12 p-8 sm:p-6 bg-muted rounded-lg">
        <h3 className="text-2xl sm:text-lg font-semibold mb-4 sm:mb-2">About Offline Packs</h3>
        <ul className="space-y-2 sm:space-y-1 text-lg sm:text-sm text-muted-foreground">
          <li>• Download once and access content without internet</li>
          <li>• Perfect for areas with limited or expensive data connectivity</li>
          <li>• Packs include PDFs, videos, and reading materials</li>
          <li>• Check for updates regularly to get the latest content</li>
        </ul>
      </div>
    </div>
  );
}
