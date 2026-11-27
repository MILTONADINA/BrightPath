/**
 * BPB-API-REPLAY (feature 56, FR-008 / O-56-1). The shared IdempotencyInterceptor
 * and the declared replay routes fail closed with 503
 * IDEMPOTENCY.WINDOW.NOT_CONFIGURED until a named replay configuration is
 * admitted. Unit specs that drive keyed mutations through the real interceptor
 * need an admitted configuration, so the jest process gets one here.
 *
 * These are TEST-ONLY values. They are not a decided production retention
 * (O-56-1 / R-2 remain OPEN); specs that exercise the unadmitted state set and
 * restore the variables themselves. `??=` keeps any value a run sets explicitly.
 */
process.env.BP_API_REPLAY_WINDOW_MS ??= '86400000';
process.env.BP_API_REPLAY_RETENTION_MS ??= '172800000';
