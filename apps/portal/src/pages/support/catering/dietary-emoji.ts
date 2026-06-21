/**
 * Maps a free-text dietary requirement label (from
 * medical_records.special_dietary_requirements) to a representative emoji for
 * the catering dashboard's Dietary tab. Falls back to a neutral icon for
 * unrecognised labels. No data is fabricated here — only presentation.
 */
export function getDietaryEmoji(type: string): string {
  const key = type.toLowerCase();
  if (key.includes("vegan")) return "🌱";
  if (key.includes("vegetarian")) return "🥗";
  if (key.includes("halal")) return "🍖";
  if (key.includes("gluten")) return "🌾";
  if (key.includes("nut")) return "🥜";
  if (key.includes("lactose") || key.includes("dairy")) return "🥛";
  if (key.includes("kosher")) return "✡️";
  return "📋";
}
