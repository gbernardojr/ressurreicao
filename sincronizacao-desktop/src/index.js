const fb = require('./database/firebird');
const supabase = require('./database/supabase');
const sync = require('./modules/sync');
const config = require('./config');
const { checkForUpdates, reportPreviousUpdate } = require('./updater');

let isRunning = false;

const runSync = async () => {
  if (sync.isSyncBlocked()) return;
  if (isRunning) {
    console.log('⏳ Sincronização já em andamento, aguardando...');
    return;
  }

  isRunning = true;

  try {
    await sync.runFullSync();
  } finally {
    isRunning = false;
  }
};

const start = async () => {
  console.log('========================================');
  console.log('🔄 SINCRONIZAÇÃO');
  console.log('   Firebird → Supabase');
  console.log('========================================\n');

  await reportPreviousUpdate();

  if (!process.argv.includes('--skip-update')) {
    const updateScheduled = await checkForUpdates();
    if (updateScheduled) {
      console.log('🔄 Atualização baixada e validada. O programa será reiniciado com a nova versão.');
      process.exit(0);
    }
  }

  if (config.development) {
    console.log('🚫 MODO DE DESENVOLVIMENTO (DEVELOPMENT=true)');
    console.log('   Sincronização desativada: nenhum dado será enviado ao Supabase.');
    console.log('   Para ativar, defina DEVELOPMENT=false no .env.\n');
  }

  console.log('🔌 Testando conexões...\n');

  const fbConnected = await fb.testConnection();
  const sbConnected = await supabase.testConnection();

  if (!fbConnected || !sbConnected) {
    console.error('\n❌ Conexões falharam. Verifique as configurações.');
    process.exit(1);
  }

  if (config.development) {
    console.log('\n⏸️  Sincronização ignorada no modo de desenvolvimento.\n');
  } else {
    console.log('\n🚀 Executando sincronização...\n');
    await runSync();
  }

  fb.closePool();

  console.log('\n✅ Programa finalizado.\n');
  process.exit(0);
};

// Tratamento de encerramento
process.on('SIGINT', () => {
  console.log('\n\n⏹️ Encerrando serviço...');
  fb.closePool();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n\n⏹️ Encerrando serviço...');
  fb.closePool();
  process.exit(0);
});

// Exportar para testes
module.exports = { runSync, start };

// Iniciar se executado diretamente
if (require.main === module) {
  start();
}