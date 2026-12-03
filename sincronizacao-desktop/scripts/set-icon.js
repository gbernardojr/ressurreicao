const path = require('path');
const { rcedit } = require('rcedit');

const executablePath = path.resolve(__dirname, '..', 'dist', 'Sincronizacao.exe');
const iconPath = path.resolve(__dirname, '..', 'src', 'assets', 'sync.ico');

rcedit(executablePath, { icon: iconPath })
  .then(() => console.log('Ícone do executável atualizado.'))
  .catch(error => {
    console.error(`Não foi possível definir o ícone do executável: ${error.message}`);
    process.exitCode = 1;
  });
