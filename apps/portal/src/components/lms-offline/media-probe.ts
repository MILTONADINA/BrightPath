/**
 * Device decoder probe for media selection (feature 69, FR-004, US-69.4).
 *
 * The portal reports only decoders the browser says it can "probably" play;
 * a "maybe" or an empty answer is treated as unsupported, so HEVC (or any
 * codec) is never assumed. The server chooses the representation from the
 * measured compatibility rows; the probe is a hint, never authority. Names
 * match the backend DTO pattern /^[a-z0-9.]{1,16}$/.
 */
export const PROBED_CODECS: ReadonlyArray<{ name: string; mime: string }> = [
  { name: 'h264', mime: 'video/mp4; codecs="avc1.42E01E"' },
  { name: 'hevc', mime: 'video/mp4; codecs="hvc1.1.6.L93.B0"' },
  { name: 'vp9', mime: 'video/webm; codecs="vp9"' },
  { name: 'av1', mime: 'video/mp4; codecs="av01.0.05M.08"' },
];

export type CanPlay = (mime: string) => string;

function browserCanPlay(): CanPlay | null {
  if (typeof document === 'undefined') return null;
  const video = document.createElement('video');
  if (typeof video.canPlayType !== 'function') return null;
  return (mime) => video.canPlayType(mime);
}

/** Decoders this device reports with confidence; empty when unknown. */
export function probeDecoders(canPlay: CanPlay | null = browserCanPlay()): string[] {
  if (!canPlay) return [];
  return PROBED_CODECS.filter(({ mime }) => {
    try {
      return canPlay(mime) === 'probably';
    } catch {
      return false;
    }
  }).map(({ name }) => name);
}

/** Human size from the actual object byte count (no invented sizes). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
}
