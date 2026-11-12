import Joi from 'joi';

/** JWKS verification is available only with a valid, fixed project origin. */
export const supabaseVerificationConfig = {
  SUPABASE_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .required(),
  // Absence disables HS256 user tokens; asymmetric verification uses JWKS.
  SUPABASE_JWT_SECRET: Joi.string(),
  // FR-005 / O-26-1: the cursor key is a dedicated secret, always required;
  // the provider JWT secret is never a cursor-key fallback.
  EVENT_FEED_CURSOR_SECRET: Joi.string().required(),
};
