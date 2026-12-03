const { mkdtempSync, writeFileSync, symlinkSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { resolve, join } = require('node:path');
const { spawnSync } = require('node:child_process');

const root = resolve(__dirname, '../..');
const frontend = join(root, 'frontend');
const out = mkdtempSync(join(tmpdir(), 'pms307-'));
const config = join(out, 'tsconfig.json');
const shared = join(frontend, 'src/app/shared/filtro-periodo');

function ejecutar(args, env = process.env) {
  const result = spawnSync(process.execPath, args, { cwd: frontend, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`La comprobación terminó con código ${result.status}.`);
}

try {
  symlinkSync(join(frontend, 'node_modules'), join(out, 'node_modules'), 'dir');
  writeFileSync(config, JSON.stringify({
    extends: join(frontend, 'tsconfig.json'),
    compilerOptions: { rootDir: shared, outDir: join(out, 'compiled'), module: 'CommonJS',
      moduleResolution: 'node', importHelpers: false, declaration: false },
    angularCompilerOptions: { strictTemplates: true },
    files: ['periodo-consulta.ts', 'consulta-periodo.ts', 'filtro-periodo.component.ts']
      .map((file) => join(shared, file)),
    include: [], exclude: [],
  }, null, 2));
  // Compila TypeScript y la plantilla real con el compilador Angular del proyecto.
  ejecutar([join(frontend, 'node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js'), '-p', config]);
  ejecutar(['--test', '--test-isolation=none', '--test-reporter=tap', join(__dirname, 'periodo.test.cjs')], {
    ...process.env, PMS307_QA_OUTDIR: out,
  });
} finally {
  rmSync(out, { recursive: true, force: true });
}
