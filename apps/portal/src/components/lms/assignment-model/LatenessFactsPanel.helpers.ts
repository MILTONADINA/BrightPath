export function formatLateBy(seconds: number): string {
  const total = Math.max(0, Math.trunc(seconds));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  const parts = [days ? `${days} d` : "", hours ? `${hours} h` : "", `${minutes} min`].filter(Boolean);
  return parts.join(" ");
}
