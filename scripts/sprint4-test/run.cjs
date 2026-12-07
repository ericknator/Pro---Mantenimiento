const { mkdtempSync, writeFileSync, symlinkSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { resolve, join } = require('node:path');
const { spawnSync } = require('node:child_process');
const root = resolve(__dirname, '../..');
const frontend = join(root, 'frontend');
const out = mkdtempSync(join(tmpdir(), 'sprint4-front-'));
function ejecutar(args, env = process.env) {
  const r = spawnSync(process.execPath, args, { cwd: frontend, env, stdio: 'inherit' });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`La comprobación terminó con código ${r.status}.`);
}
try {
  symlinkSync(join(frontend, 'node_modules'), join(out, 'node_modules'), 'dir');
  const files = [
    'app/features/visitas/autorizar/autorizar-visita.component.ts',
    'app/features/administrador/mantenimiento/indicadores/indicadores-mantenimiento.component.ts',
    'app/shared/filtro-periodo/filtro-periodo.component.ts',
    'app/shared/costos/consulta-costos-periodo.component.ts',
    'app/shared/visitas/errores-autorizacion.component.ts',
    'app/shared/visitas/estado-qr.component.ts',
    'app/shared/visitas/resultado-acceso.component.ts',
    'app/shared/visitas/estado-evento-visita.component.ts',
  ];
  const config = join(out, 'tsconfig.json');
  writeFileSync(config, JSON.stringify({
    extends: join(frontend, 'tsconfig.json'),
    compilerOptions: { rootDir: join(frontend, 'src'), outDir: join(out, 'compiled'),
      module: 'CommonJS', moduleResolution: 'node', importHelpers: false, declaration: false },
    angularCompilerOptions: { strictTemplates: true },
    files: files.map((path) => join(frontend, 'src', path)), include: [], exclude: [],
  }));
  ejecutar([join(frontend, 'node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js'), '-p', config]);
  ejecutar(['--test', '--test-isolation=none', '--test-reporter=tap', join(__dirname, 'sprint4.test.cjs')],
    { ...process.env, SPRINT4_QA_OUTDIR: out });
} finally { rmSync(out, { recursive: true, force: true }); }
