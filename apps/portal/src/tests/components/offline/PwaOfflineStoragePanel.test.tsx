import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import en from "@/i18n/languages/en/common.json";
import type { PwaJourneyPartition } from "@/lib/offline/portal-offline-custody";
import type { PwaJourneyDeclaration } from "@/lib/offline/pwa-journey-partitions";
import { PwaOfflineStoragePanel } from "@/components/offline/PwaOfflineStoragePanel";
import { formatBytes } from "@/components/offline/PwaOfflineStoragePanel.helpers";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) => {
      const strings = en.pwaOffline as Record<string, string>;
      const text = strings[key.replace("pwaOffline.", "")] ?? key;
      return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => values?.[name] ?? "");
    },
  }),
}));

const notes: PwaJourneyDeclaration = {
  journeyId: "staff-note",
  stores: ["note-intents"],
  intentTypes: ["staff_note.create"],
  projectionTypes: [],
  cacheResources: [],
  retention: { kind: "session" },
  purgeOn: ["sign_out", "revocation", "profile_withdrawal"],
};

const admitted: PwaJourneyPartition[] = [
  { journeyId: "staff-note", stores: ["note-intents"], intentTypes: ["staff_note.create"], cacheResources: [] },
];

const estimate = () => Promise.resolve({ usage: 2 * 1024 * 1024, quota: 100 * 1024 * 1024 });

describe("US-27.3 PWA offline storage panel", () => {
  it("US-27.3 renders nothing when PWA mode is off (release 1)", () => {
    const { container } = render(<PwaOfflineStoragePanel />);
    expect(container).toBeEmptyDOMElement();
  });

  it("US-27.3 renders nothing when the admitted journey has no valid declaration", () => {
    const { container } = render(<PwaOfflineStoragePanel declarations={[]} admitted={admitted} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("US-27.3 shows an available-offline badge per admitted journey and storage used", async () => {
    render(<PwaOfflineStoragePanel declarations={[notes]} admitted={admitted} estimate={estimate} />);
    expect(screen.getByTestId("pwa-journey-staff-note")).toHaveTextContent("Available offline");
    expect(await screen.findByText("Using 2.0 MB of 100.0 MB on this device")).toBeInTheDocument();
  });

  it("US-27.3 says when storage use is unknown", async () => {
    render(
      <PwaOfflineStoragePanel declarations={[notes]} admitted={admitted} estimate={() => Promise.resolve(undefined)} />,
    );
    expect(await screen.findByText(en.pwaOffline.storageUnknown)).toBeInTheDocument();
  });

  it("US-27.3 clear-data removes the journey stores and announces it", async () => {
    const clear = vi.fn(async () => undefined);
    render(<PwaOfflineStoragePanel declarations={[notes]} admitted={admitted} estimate={estimate} clear={clear} />);
    fireEvent.click(screen.getByRole("button", { name: en.pwaOffline.clearData }));
    await waitFor(() => expect(clear).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("status")).toHaveTextContent(en.pwaOffline.cleared);
  });

  it("US-27.3 the install prompt appears only after the browser offers it, in PWA mode", async () => {
    render(<PwaOfflineStoragePanel declarations={[notes]} admitted={admitted} estimate={estimate} />);
    expect(screen.queryByRole("button", { name: en.pwaOffline.install })).toBeNull();
    const prompt = vi.fn(async () => undefined);
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt });
    act(() => {
      window.dispatchEvent(event);
    });
    fireEvent.click(await screen.findByRole("button", { name: en.pwaOffline.install }));
    await waitFor(() => expect(prompt).toHaveBeenCalledTimes(1));
    expect(event.defaultPrevented).toBe(true);
  });

  it("US-27.3 formats byte counts compactly", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
  });
});
