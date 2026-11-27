import { IsEmpty } from 'class-validator';

/**
 * Body for POST /integrations/google-classroom/sync (feature 73 US-73.2).
 *
 * Accepts no input: the portal no longer forwards courses it fetched from
 * the provider, and the backend never trusts a browser-supplied provider
 * payload. A server-side sync reads the provider with the stored credential.
 *
 * The two formerly forwarded fields are declared only to be refused
 * (@IsEmpty). This also gives the class validation metadata: a class with
 * none fails class-validator 0.15's forbidUnknownValues check for EVERY body,
 * including `{}`, so the route could never be reached. Any other key is
 * rejected by the global pipe's whitelist + forbidNonWhitelisted.
 */
export class SyncClassroomDto {
  /** Never accepted: a browser-forwarded course list. */
  @IsEmpty()
  courses?: never;

  /** Never accepted: a browser-held provider token. */
  @IsEmpty()
  access_token?: never;
}
