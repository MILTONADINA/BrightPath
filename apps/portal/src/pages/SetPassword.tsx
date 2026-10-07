import { PasswordLinkPage } from "./PasswordLinkPage";

/**
 * INV-SEC-030: the destination of the account-setup email. An invited or
 * provisioned person chooses the first password through one single-use
 * NestJS transition. It does not depend on how the portal signs people in:
 * the link exists only because the backend issued it.
 */
export default function SetPassword() {
  return <PasswordLinkPage kind="setup" />;
}
