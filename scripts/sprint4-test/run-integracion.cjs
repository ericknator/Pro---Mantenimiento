const { mkdtempSync, writeFileSync, symlinkSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { resolve, join } = require('node:path');
const { spawnSync } = require('node:child_process');
const root = resolve(__dirname, '../..');
const frontend = join(root, 'frontend');
const out = mkdtempSync(join(tmpdir(), 'sprint4-integracion-'));
function ejecutar(args, env = process.env) {
  const r = spawnSync(process.execPath, args, { cwd: frontend, env, stdio: 'inherit' });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`La comprobación terminó con código ${r.status}.`);
}
try {
  symlinkSync(join(frontend, 'node_modules'), join(out, 'node_modules'), 'dir');
  const config = join(out, 'tsconfig.json');
  writeFileSync(config, JSON.stringify({
    extends: join(frontend, 'tsconfig.json'),
    compilerOptions: { rootDir: join(frontend, 'src'), outDir: join(out, 'compiled'),
      module: 'CommonJS', moduleResolution: 'node', importHelpers: false, declaration: false },
    angularCompilerOptions: { strictTemplates: true },
    files: [join(frontend, 'src/app/features/administrador/mantenimiento/costos/costos-mantenimiento.component.ts'), join(frontend, 'src/app/features/alertas-internas/bandeja-alertas.component.ts'), join(frontend, 'src/app/features/incidencias/reportar/reportar.component.ts')], include: [], exclude: [],
  }));
  ejecutar([join(frontend, 'node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js'), '-p', config]);
  ejecutar(['--test', '--test-isolation=none', '--test-reporter=tap', join(__dirname, 'integracion.test.cjs')],
    { ...process.env, SPRINT4_INTEGRACION_QA_OUTDIR: out });
} finally { rmSync(out, { recursive: true, force: true }); }
