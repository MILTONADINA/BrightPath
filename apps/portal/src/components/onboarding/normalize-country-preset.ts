import type {
  CountryCurrency,
  CountryPreset as CountryPresetWire,
} from "@/lib/api/settings";
import type { CountryPreset } from "@/types/common";

function isCurrencyObject(value: unknown): value is Partial<CountryCurrency> {
  return typeof value === "object" && value !== null;
}

function normalizeCurrency(value: CountryPresetWire["currency"]): CountryPreset["currency"] {
  let currency: Partial<CountryCurrency> | string = value;

  // Older deployments briefly serialized the former JSON currency object. Keep
  // accepting that shape without treating a normal ISO code such as KES as JSON.
  if (typeof value === "string" && value.trim().startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (isCurrencyObject(parsed)) currency = parsed;
    } catch {
      currency = value;
    }
  }

  if (typeof currency === "string") {
    const code = currency.trim().toUpperCase();
    return { code, symbol: "", name: code };
  }

  const code = String(currency.code ?? "").toUpperCase();
  return {
    code,
    symbol: String(currency.symbol ?? ""),
    name: String(currency.name ?? code),
  };
}

export function normalizeCountryPreset(item: CountryPresetWire): CountryPreset {
  return {
    id: item.id,
    name: item.name || "Unknown Country",
    currency: normalizeCurrency(item.currency),
    education: item.education || {},
    formats: item.formats || {},
    messaging: item.messaging || {},
    created_at: item.created_at || "",
    updated_at: item.updated_at || "",
  };
}
