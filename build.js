// Compiler-backed bundler: compiles src/**/*.ts directly into standalone worker.js.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Topological module order matching internal dependencies across src/
const MODULE_ORDER = [
  'src/config.ts',
  'src/utils/errors.ts',
  'src/utils/dates.ts',
  'src/utils/response.ts',
  'src/utils/validation.ts',
  'src/utils/rate-limiter.ts',
  'src/firebase/oauth.ts',
  'src/firebase/fcm.ts',
  'src/firebase/firestore.ts',
  'src/auth/firebase-token.ts',
  'src/auth/admin-auth.ts',
  'src/services/email-service.ts',
  'src/auth/otp-service.ts',
  'src/subscription/plans.ts',
  'src/subscription/feature-registry.ts',
  'src/subscription/app-config.ts',
  'src/subscription/announcements.ts',
  'src/subscription/license-signer.ts',
  'src/subscription/subscription-service.ts',
  'src/subscription/trial-service.ts',
  'src/subscription/backup-quota-service.ts',
  'src/subscription/payment-service.ts',
  'src/subscription/expiry-service.ts',
  'src/admin/admin-service.ts',
  'src/admin/analytics-service.ts',
  'src/routes/public-routes.ts',
  'src/routes/auth-routes.ts',
  'src/routes/subscription-routes.ts',
  'src/routes/admin-routes.ts',
  'src/index.ts',
];

function collectAllTsFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectAllTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(path.relative(__dirname, full).replace(/\\/g, '/'));
    }
  }
  return results;
}

const discovered = collectAllTsFiles(path.join(__dirname, 'src'));
const missing = discovered.filter((f) => !MODULE_ORDER.includes(f));
if (missing.length > 0) {
  throw new Error(`Unlisted source files in build.js MODULE_ORDER: ${missing.join(', ')}`);
}

// Type-check project with tsc compiler before emitting bundle
const configPath = path.join(__dirname, 'tsconfig.json');
const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, __dirname);
const program = ts.createProgram(parsed.fileNames, { ...parsed.options, noEmit: true });
const diagnostics = ts.getPreEmitDiagnostics(program);
if (diagnostics.length > 0) {
  const formatted = ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCurrentDirectory: () => __dirname,
    getCanonicalFileName: (f) => f,
    getNewLine: () => '\n',
  });
  throw new Error(`TypeScript compilation failed:\n${formatted}`);
}

function transpileAndStripModuleSyntax(relPath, keepEntryExports) {
  const absPath = path.join(__dirname, relPath);
  const rawTs = fs.readFileSync(absPath, 'utf8');
  const transpiled = ts.transpileModule(rawTs, {
    fileName: relPath,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      removeComments: false,
    },
  }).outputText;

  const sf = ts.createSourceFile(relPath, transpiled, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS);
  const removals = [];

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt)) {
      removals.push({ start: stmt.getFullStart(), end: stmt.getEnd() });
      continue;
    }

    if (!keepEntryExports) {
      if (ts.isExportDeclaration(stmt) || ts.isExportAssignment(stmt)) {
        removals.push({ start: stmt.getFullStart(), end: stmt.getEnd() });
        continue;
      }
      const modifiers = ts.canHaveModifiers(stmt) ? ts.getModifiers(stmt) : undefined;
      if (modifiers) {
        for (const mod of modifiers) {
          if (mod.kind === ts.SyntaxKind.ExportKeyword || mod.kind === ts.SyntaxKind.DefaultKeyword) {
            // Leave trailing whitespace neat by stripping up to token end + trailing spaces
            let end = mod.getEnd();
            while (transpiled[end] === ' ') end++;
            removals.push({ start: mod.getStart(sf), end });
          }
        }
      }
    }
  }

  removals.sort((a, b) => b.start - a.start);
  let output = transpiled;
  for (const r of removals) {
    output = output.slice(0, r.start) + output.slice(r.end);
  }
  return output.trim();
}

const sections = [
  '// AUTO-GENERATED FROM src/**/*.ts via `npm run build` — DO NOT EDIT DIRECTLY',
];

for (const relPath of MODULE_ORDER) {
  const isEntry = relPath === 'src/index.ts';
  const body = transpileAndStripModuleSyntax(relPath, isEntry);
  if (body) {
    sections.push(`// === ${relPath} ===\n${body}`);
  }
}

const outPath = path.join(__dirname, 'worker.js');
fs.writeFileSync(outPath, sections.join('\n\n') + '\n', 'utf8');
console.log(`Built ${path.basename(outPath)} from ${MODULE_ORDER.length} TypeScript modules cleanly.`);
