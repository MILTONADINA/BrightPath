export interface AnalyticsEventProperties {
  [key: string]: string | number | boolean | null | undefined;
}

export interface TrackEventOptions {
  correlationId?: string;
  sessionId?: string;
  userId?: string;
  tenantId?: string;
}
