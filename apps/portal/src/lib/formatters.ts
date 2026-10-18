import { format, formatDistanceToNow } from "date-fns";
import { exactMoneyDisplayNumber } from "@/lib/exact-money";

export function formatDate(date: string | Date, formatStr: string = "MMM dd, yyyy"): string {
  return format(new Date(date), formatStr);
}

export function formatDateTime(date: string | Date): string {
  return format(new Date(date), "MMM dd, yyyy HH:mm");
}

export function formatRelativeTime(date: string | Date): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}

export function formatPercentage(value: number, decimals: number = 2, locale?: string): string {
  const effectiveLocale = locale || navigator.language || 'en-KE';
  return new Intl.NumberFormat(effectiveLocale, {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPhoneNumber(phone: string): string {
  // Format Kenyan phone numbers
  if (phone.startsWith("+254")) {
    const cleaned = phone.replace("+254", "0");
    return `${cleaned.slice(0, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`;
  }
  return phone;
}

export function formatCurrency(amount: unknown, currency: string = "KES", locale?: string): string {
  const displayAmount = exactMoneyDisplayNumber(amount);
  if (displayAmount === null) return "Amount unavailable";
  const effectiveLocale = locale || navigator.language || 'en-KE';
  return new Intl.NumberFormat(effectiveLocale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(displayAmount);
}

export function formatName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function truncateText(text: string, maxLength: number = 50): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}
