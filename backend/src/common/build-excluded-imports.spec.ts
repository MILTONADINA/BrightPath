import { readFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import ts from 'typescript';

const root = resolve(__dirname, '../..');

/** Excludes select roots, not transitive dependencies: imports can ship them. */
describe('a:48 production import closure', () => {
  it('non-test sources never import a source excluded by tsconfig.build.json', () => {
    const config = ts.readConfigFile(
      resolve(root, 'tsconfig.build.json'),
      ts.sys.readFile,
    );
    expect(config.error).toBeUndefined();
    const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
    expect(parsed.errors).toEqual([]);
    const included = new Set(parsed.fileNames.map((file) => resolve(file)));
    const violations: string[] = [];
    for (const file of included) {
      if (!file.startsWith(`${root}${sep}src${sep}`)) continue;
      const imports = ts.preProcessFile(readFileSync(file, 'utf8'), true, true);
      for (const imported of imports.importedFiles) {
        const target = ts.resolveModuleName(
          imported.fileName,
          file,
          parsed.options,
          ts.sys,
        ).resolvedModule?.resolvedFileName;
        if (
          target?.startsWith(`${root}${sep}src${sep}`) &&
          !included.has(resolve(target))
        ) {
          violations.push(
            `${relative(root, file)} -> ${relative(root, target)}`,
          );
        }
      }
    }
    expect(violations.sort()).toEqual([]);
  });
});
