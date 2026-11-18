/**
 * Same output as `html.replace(/<[^>]*>/g, replacement)` in linear time
 * (CWE-1333; SEC-F19 siblings). The plain global pattern rescans to the end of
 * the input from every `<` after the last `>`, which is quadratic on a long
 * run of `<`. No match can start or end after the last `>`, so only the text
 * up to it is searched, and there every scan stops at a `>` it consumes.
 */
export function replaceTagsLinear(html: string, replacement: string): string {
  const lastClose = html.lastIndexOf('>');
  return (
    html.slice(0, lastClose + 1).replace(/<[^>]*>/g, replacement) +
    html.slice(lastClose + 1)
  );
}
