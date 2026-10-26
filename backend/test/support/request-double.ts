/**
 * A controller-spec request carrying only the identity fields the handler
 * reads. It is a test double: it does not model the rest of the request.
 */
export function requestDouble<R extends object>(parts: object): R {
  return Object.assign({}, parts) as R;
}
