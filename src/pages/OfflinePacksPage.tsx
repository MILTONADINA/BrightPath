/**
 * Offline Packs Page
 * Browse and download offline content packs
 */

import { useState } from "react";
import { useOfflinePacks } from "@/hooks/useOfflinePacks";
import { OfflinePackCard } from "@/components/offline/OfflinePackCard";
import { Input } from "@/components/ui/input";
import { Search, Download } from "lucide-react";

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
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Download className="h-8 w-8 text-primary" />
          Offline Content Packs
        </h1>
        <p className="text-muted-foreground mt-2">
          Download course materials for offline access – perfect for low-bandwidth areas
        </p>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search packs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Packs Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading packs...</div>
      ) : filteredPacks.length === 0 ? (
        <div className="text-center py-12">
          <Download className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">
            {searchQuery ? "No packs found" : "No offline packs available"}
          </h3>
          <p className="text-muted-foreground">
            {searchQuery
              ? "Try adjusting your search"
              : "Check back later for new content"}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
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
      <div className="mt-12 p-6 bg-muted rounded-lg">
        <h3 className="font-semibold mb-2">About Offline Packs</h3>
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>• Download once and access content without internet</li>
          <li>• Perfect for areas with limited or expensive data connectivity</li>
          <li>• Packs include PDFs, videos, and reading materials</li>
          <li>• Check for updates regularly to get the latest content</li>
        </ul>
      </div>
    </div>
  );
}
