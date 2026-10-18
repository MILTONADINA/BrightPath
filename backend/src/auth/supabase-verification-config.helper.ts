import Joi from 'joi';

/** JWKS verification is available only with a valid, fixed project origin. */
export const supabaseVerificationConfig = {
  SUPABASE_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .required(),
  // Absence disables HS256 user tokens; asymmetric verification uses JWKS.
  SUPABASE_JWT_SECRET: Joi.string(),
  // Preserve cursor encryption without treating its key as a JWT signing key.
  EVENT_FEED_CURSOR_SECRET: Joi.string().when('SUPABASE_JWT_SECRET', {
    is: Joi.exist(),
    then: Joi.optional(),
    otherwise: Joi.required(),
  }),
};
