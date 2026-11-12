import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Card, CardContent, Chip, LinearProgress, Stack, Typography } from "@mui/material";
import OfflinePinIcon from "@mui/icons-material/OfflinePin";
import { pwaModeEnabled, PWA_ADMITTED_JOURNEYS, type PwaJourneyPartition } from "@/lib/offline/portal-offline-custody";
import {
  activeJourneys,
  purgeJourneyStores,
  PWA_JOURNEY_DECLARATIONS,
  type PwaJourneyDeclaration,
} from "@/lib/offline/pwa-journey-partitions";

/**
 * PWA fallback offline panel (feature 27 US-27.3, Screen Requirements): a
 * per-journey "available offline" badge, the storage-used indicator, a
 * clear-data control and the install prompt, shown only when the release
 * profile admits a PWA journey. With PWA mode off (release 1, O-27-2) it
 * renders nothing.
 */

interface StorageUse {
  readonly usage?: number;
  readonly quota?: number;
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export interface PwaOfflineStoragePanelProps {
  readonly declarations?: readonly PwaJourneyDeclaration[];
  readonly admitted?: readonly PwaJourneyPartition[];
  readonly estimate?: () => Promise<StorageUse | undefined>;
  readonly clear?: () => Promise<unknown>;
}

function browserEstimate(): Promise<StorageUse | undefined> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return Promise.resolve(undefined);
  return navigator.storage.estimate().catch(() => undefined);
}

/** Compact byte count for the storage indicator. */
export function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${units[unit]}`;
}

export function PwaOfflineStoragePanel({
  declarations = PWA_JOURNEY_DECLARATIONS,
  admitted = PWA_ADMITTED_JOURNEYS,
  estimate = browserEstimate,
  clear,
}: PwaOfflineStoragePanelProps) {
  const { t } = useTranslation();
  const enabled = pwaModeEnabled(admitted);
  const journeys = enabled ? activeJourneys(declarations, admitted) : [];
  const [storageUse, setStorageUse] = useState<StorageUse | undefined>(undefined);
  const [cleared, setCleared] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const visible = enabled && journeys.length > 0;

  const refresh = useCallback(() => {
    void estimate().then(setStorageUse);
  }, [estimate]);

  useEffect(() => {
    if (visible) refresh();
  }, [visible, refresh]);

  useEffect(() => {
    if (!visible) return undefined;
    const capture = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", capture);
    return () => window.removeEventListener("beforeinstallprompt", capture);
  }, [visible]);

  if (!visible) return null;

  const onClear = async () => {
    await (clear ?? (() => purgeJourneyStores("user_clear", undefined, { declarations, admitted })))();
    setCleared(true);
    refresh();
  };

  const onInstall = async () => {
    await installEvent?.prompt().catch(() => undefined);
    setInstallEvent(null);
  };

  const known = storageUse?.usage !== undefined && storageUse?.quota !== undefined && storageUse.quota > 0;

  return (
    <Card variant="outlined" sx={{ mb: 3 }} aria-labelledby="pwa-offline-panel-title">
      <CardContent>
        <Stack spacing={2}>
          <Typography id="pwa-offline-panel-title" variant="h6" component="h2">
            {t("pwaOffline.title")}
          </Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {journeys.map((journey) => (
              <Chip
                key={journey.journeyId}
                icon={<OfflinePinIcon fontSize="small" />}
                label={`${journey.journeyId}: ${t("pwaOffline.availableOffline")}`}
                data-testid={`pwa-journey-${journey.journeyId}`}
                variant="outlined"
              />
            ))}
          </Stack>
          {known ? (
            <Stack spacing={0.5}>
              <LinearProgress
                variant="determinate"
                value={Math.min(100, ((storageUse.usage ?? 0) / (storageUse.quota ?? 1)) * 100)}
                aria-label={t("pwaOffline.title")}
              />
              <Typography variant="body2" color="text.secondary">
                {t("pwaOffline.storageUsed", {
                  used: formatBytes(storageUse.usage ?? 0),
                  quota: formatBytes(storageUse.quota ?? 0),
                })}
              </Typography>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              {t("pwaOffline.storageUnknown")}
            </Typography>
          )}
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            <Button variant="outlined" color="error" onClick={() => void onClear()} sx={{ minHeight: 44 }}>
              {t("pwaOffline.clearData")}
            </Button>
            {installEvent && (
              <Button variant="contained" onClick={() => void onInstall()} sx={{ minHeight: 44 }}>
                {t("pwaOffline.install")}
              </Button>
            )}
          </Stack>
          {cleared && (
            <Alert severity="success" role="status" aria-live="polite">
              {t("pwaOffline.cleared")}
            </Alert>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
