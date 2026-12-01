const { createHash } = require('crypto');
const fs = require('fs');
const { createReadStream, createWriteStream } = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { pipeline } = require('stream/promises');
const { Readable } = require('stream');

const APP_VERSION = require('../../package.json').version;
const REPOSITORY = 'gbernardojr/ressurreicao';
const EXECUTABLE_NAME = 'Sincronizacao.exe';
const REQUEST_TIMEOUT_MS = 120000;

const compareVersions = (left, right) => {
  const leftParts = left.split('.').map(Number);
  const rightParts = right.split('.').map(Number);

  for (let i = 0; i < 3; i += 1) {
    if (leftParts[i] !== rightParts[i]) {
      return leftParts[i] > rightParts[i] ? 1 : -1;
    }
  }

  return 0;
};

const escapePowerShellString = (value) => `'${value.replace(/'/g, "''")}'`;

const fetchWithTimeout = async (url, timeoutMs) => {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'ressurreicao-sync-updater'
    },
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (!response.ok) {
    throw new Error(`GitHub respondeu ${response.status} ao consultar ${url}`);
  }

  return response;
};

const getLatestRelease = async () => {
  const response = await fetchWithTimeout(
    `https://api.github.com/repos/${REPOSITORY}/releases/latest`,
    30000
  );
  const release = await response.json();
  const tagVersion = String(release.tag_name || '').replace(/^v/, '');

  if (!/^\d+\.\d+\.\d+$/.test(tagVersion)) {
    throw new Error(`Versão inválida no release: ${release.tag_name || '(sem tag)'}`);
  }

  const asset = (release.assets || []).find(item => item.name === EXECUTABLE_NAME);
  if (!asset || !asset.browser_download_url) {
    throw new Error(`O release ${release.tag_name} não contém ${EXECUTABLE_NAME}`);
  }

  const checksumMatch = String(release.body || '').match(/SHA-256:\s*([a-f0-9]{64})/i);
  if (!checksumMatch) {
    throw new Error(`O release ${release.tag_name} não informa o SHA-256 do executável`);
  }

  return {
    version: tagVersion,
    downloadUrl: asset.browser_download_url,
    sha256: checksumMatch[1].toLowerCase()
  };
};

const downloadRelease = async (release, targetPath) => {
  const response = await fetchWithTimeout(release.downloadUrl, REQUEST_TIMEOUT_MS);
  if (!response.body) {
    throw new Error('O GitHub não retornou o arquivo do executável');
  }

  await pipeline(
    Readable.fromWeb(response.body),
    createWriteStream(targetPath, { flags: 'wx' })
  );

  const hash = createHash('sha256');
  await new Promise((resolve, reject) => {
    const stream = createReadStream(targetPath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', resolve);
  });

  const actualHash = hash.digest('hex');
  if (actualHash !== release.sha256) {
    throw new Error(`SHA-256 inválido para ${EXECUTABLE_NAME}`);
  }
};

const scheduleExecutableSwap = async (executablePath, downloadedPath, logPath) => {
  const installDirectory = path.dirname(executablePath);
  const backupPath = `${executablePath}.previous`;
  const powerShellPath = path.join(
    process.env.SystemRoot || 'C:\\Windows',
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe'
  );
  const script = `
$ErrorActionPreference = 'Stop'
$processId = ${process.pid}
$exePath = ${escapePowerShellString(executablePath)}
$downloadPath = ${escapePowerShellString(downloadedPath)}
$backupPath = ${escapePowerShellString(backupPath)}
$logPath = ${escapePowerShellString(logPath)}
$workingDirectory = ${escapePowerShellString(installDirectory)}
$newExeInstalled = $false
while (Get-Process -Id $processId -ErrorAction SilentlyContinue) { Start-Sleep -Milliseconds 500 }
try {
  if (Test-Path -LiteralPath $backupPath) { Remove-Item -LiteralPath $backupPath -Force }
  Move-Item -LiteralPath $exePath -Destination $backupPath
  Move-Item -LiteralPath $downloadPath -Destination $exePath
  $newExeInstalled = $true
  Set-Content -LiteralPath $logPath -Value 'Atualização automática aplicada.'
  Start-Process -FilePath $exePath -ArgumentList '--skip-update' -WorkingDirectory $workingDirectory
} catch {
  if ($newExeInstalled -and (Test-Path -LiteralPath $exePath)) {
    Remove-Item -LiteralPath $exePath -Force
  }
  if (Test-Path -LiteralPath $backupPath) { Move-Item -LiteralPath $backupPath -Destination $exePath }
  Set-Content -LiteralPath $logPath -Value "Falha ao aplicar atualização automática: $($_.Exception.Message)"
}
`;

  const child = spawn(powerShellPath, [
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-Command',
    script
  ], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true
  });

  await new Promise((resolve, reject) => {
    child.once('spawn', resolve);
    child.once('error', reject);
  });
  child.unref();
};

const reportPreviousUpdate = async () => {
  if (!process.pkg) return;

  const logPath = path.join(path.dirname(process.execPath), '.sincronizacao-update.log');
  try {
    const message = (await fs.promises.readFile(logPath, 'utf8')).trim();
    if (message) console.log(`ℹ️ ${message}`);
    await fs.promises.unlink(logPath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(`⚠️ Não foi possível ler o resultado da atualização anterior: ${error.message}`);
    }
  }
};

const checkForUpdates = async () => {
  if (!process.pkg || process.platform !== 'win32') return false;

  let downloadedPath;
  try {
    const release = await getLatestRelease();
    if (compareVersions(release.version, APP_VERSION) <= 0) {
      console.log(`✅ Sincronizador atualizado (versão ${APP_VERSION}).`);
      return false;
    }

    console.log(`⬇️ Nova versão disponível: ${release.version} (atual: ${APP_VERSION}).`);
    const installDirectory = path.dirname(process.execPath);
    downloadedPath = path.join(installDirectory, `.${EXECUTABLE_NAME}.${process.pid}.download`);
    await downloadRelease(release, downloadedPath);

    const logPath = path.join(installDirectory, '.sincronizacao-update.log');
    await scheduleExecutableSwap(process.execPath, downloadedPath, logPath);
    return true;
  } catch (error) {
    if (downloadedPath) {
      try {
        await fs.promises.unlink(downloadedPath);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') {
          console.warn(`⚠️ Não foi possível remover o download temporário: ${cleanupError.message}`);
        }
      }
    }

    console.warn(`⚠️ Atualização automática indisponível: ${error.message}`);
    console.warn('   O sincronizador continuará com a versão instalada.');
    return false;
  }
};

module.exports = {
  checkForUpdates,
  reportPreviousUpdate,
  compareVersions
};
