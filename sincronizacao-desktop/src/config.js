const path = require('path');
const dotenv = require('dotenv');

// Em binário empacotado, __dirname aponta para o snapshot interno; o .env
// precisa ser lido do diretório onde o executável está.
const appDir = process.pkg ? path.dirname(process.execPath) : path.join(__dirname, '..');
const envPath = path.join(appDir, '.env');

const result = dotenv.config({ path: envPath });

if (result.error) {
  console.warn(`⚠️ Arquivo .env não encontrado em: ${envPath}`);
}

// Sem valor definido, opera em desenvolvimento: a sincronização fica bloqueada.
const isDevelopment = (value) => {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (normalized === '') return true;
  return !['false', '0', 'nao', 'não', 'production', 'prod'].includes(normalized);
};

module.exports = {
  firebird: {
    host: process.env.FIREBIRD_HOST || 'localhost',
    port: parseInt(process.env.FIREBIRD_PORT || '3050'),
    database: process.env.FIREBIRD_DATABASE || 'C:\\DadosGilberto\\Bancos\\FACEDOSOL\\RESSURREICAO.GDB',
    user: process.env.FIREBIRD_USER || 'SYSDBA',
    password: process.env.FIREBIRD_PASSWORD || 'masterkey',
    charset: 'UTF8'
  },
  supabase: {
    url: process.env.SUPABASE_URL || 'https://pfzulktbhivfkfzuvztd.supabase.co',
    key: process.env.SUPABASE_KEY || ''
  },
  api: {
    port: parseInt(process.env.API_PORT || '3000')
  },
  sync: {
    intervalMinutes: parseInt(process.env.SYNC_INTERVAL || '30'),
    batchSize: parseInt(process.env.SYNC_BATCH_SIZE || '100')
  },
  development: isDevelopment(process.env.DEVELOPMENT)
};
