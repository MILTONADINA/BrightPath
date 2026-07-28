export const SMS_BROADCAST_INTENTS = ['routine', 'emergency'] as const;

export type SmsBroadcastIntent = (typeof SMS_BROADCAST_INTENTS)[number];
