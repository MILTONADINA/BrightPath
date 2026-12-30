const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isFeeReferenceValid(value: string): boolean {
  return value.trim() === '' || UUID.test(value.trim());
}
