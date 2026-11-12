/**
 * Offline Packs Page
 * Browse and download offline content packs
 */

import { useState } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import SearchIcon from "@mui/icons-material/Search";
import { useOfflinePacks } from "@/hooks/useOfflinePacks";
import { OfflinePackCard } from "@/components/offline/OfflinePackCard";
import { PwaOfflineStoragePanel } from "@/components/offline/PwaOfflineStoragePanel";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";

export default function OfflinePacksPage() {
  const { packs, isLoading, error, refetch, canDownload } = useOfflinePacks();
  const [searchQuery, setSearchQuery] = useState("");

  const filteredPacks = packs.filter((pack) =>
    pack.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    pack.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // INV-TRUTH-001: a rejected catalog read is not "No offline packs available".
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load offline packs"
        message="Offline packs are unavailable. Please try again."
        retry={() => void refetch()}
      />
    );
  }

  return (
    <Box sx={{ maxWidth: '80rem', mx: 'auto', px: { xs: 3, sm: 2 }, py: { xs: 5, sm: 4 } }}>
      <Box sx={{ mb: { xs: 4, sm: 3 } }}>
        <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, display: 'flex', alignItems: 'center', gap: { sm: 1.5 } }}>
          <DownloadIcon sx={{ height: { sm: 32 }, width: { sm: 32 }, color: 'primary.main' }} />
          Offline Content Packs
        </Box>
        <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
          Browse planned offline content packs for low-bandwidth areas
        </Box>
      </Box>

      {/* Feature 27 US-27.3: renders nothing while PWA mode is off. */}
      <PwaOfflineStoragePanel />

      {/* Search */}
      <Box sx={{ mb: { xs: 4, sm: 3 } }}>
        <Box sx={{ position: 'relative', maxWidth: { xs: '42rem', sm: 'md' } }}>
          <SearchIcon sx={{ position: 'absolute', left: { sm: 12 }, top: { sm: 12 }, height: { sm: 16 }, width: { sm: 16 }, color: 'text.secondary' }} />
          <Input
            placeholder="Search packs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: { sm: 4.5 }, minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}
          />
        </Box>
      </Box>

      {/* Packs Grid */}
      {isLoading ? (
        <Box sx={{ textAlign: 'center', py: 8, fontSize: '1.25rem', color: 'text.secondary' }}>Loading packs...</Box>
      ) : filteredPacks.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <DownloadIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mx: 'auto', mb: { sm: 2 } }} />
          <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>
            {searchQuery ? "No packs found" : "No offline packs available"}
          </Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
            {searchQuery
              ? "Try adjusting your search"
              : "Check back later for new content"}
          </Box>
        </Box>
      ) : (
        <Box sx={{ display: 'grid', gap: { xs: 4, sm: 3 }, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
          {filteredPacks.map((pack) => (
            <OfflinePackCard
              key={pack.id}
              pack={pack}
              downloadAvailable={canDownload}
            />
          ))}
        </Box>
      )}

      {/* Info Footer */}
      <Box sx={{ mt: 8, p: 4, bgcolor: 'action.hover', borderRadius: '8px' }}>
        <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>About Offline Packs</Box>
        <Box component="ul" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.5 }, fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
          <li>• Pack records describe content planned for offline access</li>
          <li>• Content download will appear only after files can be served and cached</li>
        </Box>
      </Box>
    </Box>
  );
}
