import { readdirSync, readFileSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url));
const ts = require('typescript');

const REFUSALS = {
  'communication/communications-dispatch.helper.ts': {
    dispatchCommunicationRecipients: [
      0,
      "if(communication.type==='sms'||communication.type==='whatsapp'){refuseFirstReleaseEdgeOperation();}",
    ],
  },
  'finance/finance-reminder-delivery.helper.ts': {
    deliverInvoiceReminder: [
      0,
      "if(payload.channel==='sms'||payload.channel==='whatsapp'){refuseFirstReleaseEdgeOperation();}",
    ],
    sendResolvedInvoiceReminder: [
      1,
      "if(channel==='sms'||channel==='whatsapp'){refuseFirstReleaseEdgeOperation();}",
    ],
  },
  'queues/provisioning-attempt-reconciliation.helper.ts': {
    deliverPendingAccountSetup: [0, 'refuseFirstReleaseEdgeOperation();'],
  },
};
const compact = (s) => s.replace(/\s/g, '').replaceAll('"', "'");

export function firstReleaseEdgeFindings(path, text) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const allowed = REFUSALS[path];
  const findings = [];
  let invokes = 0;
  let functionClients = 0;
  const functions = new Map();
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name)
      functions.set(node.name.text, node);
    if (
      (ts.isPropertyAccessExpression(node) && node.name.text === 'functions') ||
      (ts.isElementAccessExpression(node) &&
        ts.isStringLiteralLike(node.argumentExpression) &&
        node.argumentExpression.text === 'functions')
    ) {
      functionClients++;
      if (!allowed)
        findings.push(
          `${path}: Edge client access outside disabled legacy operation`,
        );
    }
    if (
      (ts.isStringLiteralLike(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)) &&
      node.text.includes('functions/v1')
    ) {
      findings.push(`${path}: raw Edge URL is forbidden`);
    }
    if (
      ts.isCallExpression(node) &&
      /(?:\.invoke|\['invoke'\]|\["invoke"\])$/.test(
        compact(node.expression.getText(source)),
      ) &&
      !ts.isObjectLiteralExpression(node.arguments[0] ?? node)
    ) {
      // SDK invoke takes a function name, unlike AiClient.invoke's object input.
      // All name-taking invokes are covered, including aliases: the three retained
      // call sites are the only exceptions, and only behind the exact refusal.
      invokes++;
      if (!allowed)
        findings.push(
          `${path}: Edge-capable invoke outside disabled legacy operation`,
        );
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  if (allowed) {
    if (functionClients !== 1)
      findings.push(
        `${path}: legacy Edge client access count changed (${functionClients}, expected 1)`,
      );
    if (invokes !== 1)
      findings.push(
        `${path}: legacy invoke count changed (${invokes}, expected 1)`,
      );
    for (const [name, [index, expected]] of Object.entries(allowed)) {
      const statement = functions.get(name)?.body?.statements[index];
      if (
        !statement ||
        compact(statement.getText(source)) !== compact(expected)
      ) {
        findings.push(`${path}: ${name} must refuse before any effect or read`);
      }
    }
  }
  return findings;
}

export function checkFirstReleaseNoEdge(
  root = resolve(fileURLToPath(new URL('../src', import.meta.url))),
) {
  const findings = [];
  let scanned = 0;
  const walk = (dir) => {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, item.name);
      if (item.isDirectory()) {
        if (!['testing', 'fixtures'].includes(item.name)) walk(path);
      } else if (
        item.name.endsWith('.ts') &&
        !/(?:\.spec(?:-helper|-harness)?|\.repo-contract\.test|\.fixtures?|\.fake|\.d)\.ts$/.test(
          item.name,
        )
      ) {
        scanned++;
        findings.push(
          ...firstReleaseEdgeFindings(
            relative(root, path),
            readFileSync(path, 'utf8'),
          ),
        );
      }
    }
  };
  walk(root);
  if (scanned === 0) findings.push('empty backend source walk');
  return { scanned, findings };
}

export function runFirstReleaseNoEdge() {
  const { scanned, findings } = checkFirstReleaseNoEdge();
  for (const finding of findings) console.error(`FAIL: ${finding}`);
  console.log(
    `${findings.length ? 'FAIL' : 'PASS'}: first-release no-Edge guard (${scanned} modules scanned)`,
  );
  process.exitCode = findings.length ? 1 : 0;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  runFirstReleaseNoEdge();
}
