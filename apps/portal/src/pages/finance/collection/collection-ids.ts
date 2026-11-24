/**
 * Identifier check shared by the feature-19 collection forms. The server
 * declares these fields as UUIDs (ParseUUIDPipe / @IsUUID), so the portal
 * checks the same shape before sending and never invents an id.
 */
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: string): boolean => UUID.test(value.trim());
