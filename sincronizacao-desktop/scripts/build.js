const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { need } = require('@yao-pkg/pkg-fetch');
const { rcedit } = require('rcedit');

const nodeRange = process.argv[2];
if (!['node20', 'node22'].includes(nodeRange)) {
  throw new Error('Use node20 ou node22 como target de build.');
}

const projectDirectory = path.resolve(__dirname, '..');
const iconPath = path.join(projectDirectory, 'src', 'assets', 'sync.ico');
const outputPath = path.join(projectDirectory, 'dist', 'Sincronizacao.exe');

const build = async () => {
  const baseBinaryPath = await need({
    nodeRange,
    platform: 'win',
    arch: 'x64'
  });
  const temporaryDirectory = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), 'sincronizacao-build-')
  );
  const patchedBasePath = path.join(
    temporaryDirectory,
    path.basename(baseBinaryPath)
  );

  try {
    await fs.promises.copyFile(baseBinaryPath, patchedBasePath);
    await rcedit(patchedBasePath, { icon: iconPath });

    await new Promise((resolve, reject) => {
      const pkgPath = path.join(
        path.dirname(require.resolve('@yao-pkg/pkg')),
        'bin.js'
      );
      const child = spawn(process.execPath, [
        pkgPath,
        '.',
        '--targets',
        `${nodeRange}-win-x64`,
        '--output',
        outputPath
      ], {
        cwd: projectDirectory,
        env: { ...process.env, PKG_NODE_PATH: patchedBasePath },
        stdio: 'inherit'
      });

      child.once('error', reject);
      child.once('exit', code => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`pkg encerrou com código ${code}`));
        }
      });
    });
  } finally {
    await fs.promises.rm(temporaryDirectory, { recursive: true, force: true });
  }
};

build().catch(error => {
  console.error(`Falha ao gerar o executável: ${error.message}`);
  process.exitCode = 1;
});
