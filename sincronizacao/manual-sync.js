const config = require('./src/config');

if (config.development) {
  console.error('🚫 MODO DE DESENVOLVIMENTO: sincronizacao manual bloqueada. Defina DEVELOPMENT=false no .env para sincronizar.');
  process.exit(1);
}

const { runSync } = require('./src/index');
const fb = require('./src/database/firebird');

runSync()
  .then(() => {
    console.log('\nSincronizacao manual concluida.');
    fb.closePool();
    process.exit(0);
  })
  .catch((error) => {
    console.error('\nErro na sincronizacao manual:', error.message);
    fb.closePool();
    process.exit(1);
  });
