function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertStringIncludes(
  actual: string,
  expected: string,
  message: string,
): void {
  assert(actual.includes(expected), `${message}: missing ${expected}`);
}

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("bulk invitation email invocation supplies the service-role bearer", () => {
  const invokeStart = source.indexOf(
    'supabase.functions.invoke(\n              "send-invitation-email"',
  );
  assert(invokeStart >= 0, "send-invitation-email invocation must exist");

  const invokeSource = source.slice(invokeStart, invokeStart + 1_500);
  assertStringIncludes(
    invokeSource,
    "Authorization: `Bearer ${supabaseServiceKey}`",
    "the nested email function must receive service authorization, not the initiating user's JWT",
  );
  assert(
    invokeSource.indexOf("Authorization: `Bearer ${supabaseServiceKey}`") <
      invokeSource.indexOf("body:"),
    "the service bearer must be an invoke-level header alongside the request body",
  );
});
