/**
 * INV-CONTRACT-011 / INV-CONTRACT-009 / INV-SEC-008: the one definition of a
 * declared "accepts no keys" DTO, shared by every detector that asks whether a
 * whole-object binding is runtime validated.
 *
 * Under the global ValidationPipe (whitelist + forbidNonWhitelisted) a concrete
 * class with no properties rejects every supplied key with 400 and accepts an
 * empty object. That is a real contract, but an *accidentally* empty DTO looks
 * identical, so it is admitted only when declared: no members, no base class,
 * and a JSDoc block containing EMPTY_DTO_DECLARATION.
 */
import ts from 'typescript';

export const EMPTY_DTO_DECLARATION = 'INV-CONTRACT-011: accepts no keys';

export function isDeclaredEmptyDto(declaration) {
  if (!declaration || !ts.isClassDeclaration(declaration)) return false;
  if (declaration.members.length !== 0 || (declaration.heritageClauses ?? []).length !== 0) {
    return false;
  }
  const sourceText = declaration.getSourceFile().getFullText();
  return (ts.getLeadingCommentRanges(sourceText, declaration.getFullStart()) ?? []).some(
    (range) =>
      range.kind === ts.SyntaxKind.MultiLineCommentTrivia &&
      sourceText.slice(range.pos, range.end).includes(EMPTY_DTO_DECLARATION),
  );
}

/** The declared-empty class behind a checker type, if that is what it is. */
export function typeIsDeclaredEmptyDto(type) {
  const declarations = type?.getSymbol?.()?.declarations ?? [];
  return declarations.some((declaration) => isDeclaredEmptyDto(declaration));
}
