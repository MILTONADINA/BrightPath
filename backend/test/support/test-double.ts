/**
 * The one typed boundary where a spec hands a partial object to code that
 * expects a collaborator (PrismaService, an HTTP request, an execution
 * context). Specs state the target type once, here, instead of repeating a
 * double assertion through `unknown` at every call site. A double models only
 * what the subject reads; it is never a substitute for the real type.
 */
export function double<T>(parts: unknown): T {
  return parts as T;
}
