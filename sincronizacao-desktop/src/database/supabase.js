const { createClient } = require('@supabase/supabase-js');
const config = require('../config');

const supabase = createClient(
  config.supabase.url,
  config.supabase.key
);

const testConnection = async () => {
  try {
    const { data, error } = await supabase
      .from('clientes')
      .select('count')
      .limit(1);

    if (error) {
      console.error('❌ Erro ao conectar no Supabase:', error.message);
      return false;
    }

    console.log('✅ Supabase conectado com sucesso');
    return true;
  } catch (error) {
    console.error('❌ Erro ao conectar no Supabase:', error.message);
    return false;
  }
};

const getLastSync = async () => {
  const { data, error } = await supabase
    .from('sincronizacao_log')
    .select('data_fim')
    .order('data_fim', { ascending: false })
    .limit(1)
    .single();

  if (error || !data) {
    return null;
  }

  return data.data_fim;
};

const logSync = async (tipo, registrosIncluidos, registrosAtualizados, erros, dataInicio, dataFim) => {
  return await supabase
    .from('sincronizacao_log')
    .insert([{
      tipo,
      registros_incluidos: registrosIncluidos,
      registros_atualizados: registrosAtualizados,
      erros,
      data_inicio: dataInicio,
      data_fim: dataFim
    }]);
};

const upsertClientes = async (clientes) => {
  const uniqueClientes = [];
  const seen = new Set();

  for (const cliente of clientes) {
    const key = cliente.codigo_propri;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueClientes.push({
        ...cliente,
        data_ultima_sincronizacao: new Date().toISOString()
      });
    }
  }

  return await supabase
    .from('clientes')
    .upsert(uniqueClientes, {
      onConflict: 'codigo_propri',
      ignoreDuplicates: false
    })
    .select();
};

const upsertMensalidades = async (mensalidades) => {
  const dataSync = new Date().toISOString();

  const formatted = mensalidades.map(m => ({
    ...m,
    data_ultima_sincronizacao: dataSync
  }));

  return await supabase
    .from('mensalidades')
    .upsert(formatted, {
      onConflict: 'cliente_id,reg',
      ignoreDuplicates: false
    })
    .select();
};

const reconcileMensalidades = async (mensalidades, dataCorte) => {
  const clienteIds = [...new Set(mensalidades.map(m => m.cliente_id).filter(Boolean))];
  if (clienteIds.length === 0) return 0;

  const sourceKeys = new Set(mensalidades.map(m => `${m.cliente_id}:${m.reg}`));
  const obsoleteIds = [];
  const clientBatchSize = 100;
  const pageSize = 1000;

  for (let i = 0; i < clienteIds.length; i += clientBatchSize) {
    const clienteBatch = clienteIds.slice(i, i + clientBatchSize);
    let from = 0;
    let page;

    do {
      const { data, error } = await supabase
        .from('mensalidades')
        .select('id, cliente_id, reg')
        .in('cliente_id', clienteBatch)
        .or(`pago.eq.false,pago.is.null,vecto.gte.${dataCorte}`)
        .range(from, from + pageSize - 1);

      if (error) throw error;

      page = data || [];
      page.forEach(m => {
        if (!sourceKeys.has(`${m.cliente_id}:${m.reg}`)) {
          obsoleteIds.push(m.id);
        }
      });
      from += pageSize;
    } while (page.length === pageSize);
  }

  let deletedCount = 0;
  const deleteBatchSize = 100;
  for (let i = 0; i < obsoleteIds.length; i += deleteBatchSize) {
    const { data, error } = await supabase
      .from('mensalidades')
      .delete()
      .in('id', obsoleteIds.slice(i, i + deleteBatchSize))
      .select('id');

    if (error) throw error;
    deletedCount += data?.length || 0;
  }

  return deletedCount;
};

const upsertConfigBanco = async (config) => {
  return await supabase
    .from('config_banco')
    .insert([config])
    .select();
};

const getClientesCount = async () => {
  const { count } = await supabase
    .from('clientes')
    .select('*', { count: 'exact', head: true });
  return count || 0;
};

const getMensalidadesCount = async () => {
  const { count } = await supabase
    .from('mensalidades')
    .select('*', { count: 'exact', head: true });
  return count || 0;
};

const getClientesByCodigo = async (codigos) => {
  const { data, error } = await supabase
    .from('clientes')
    .select('id, codigo_propri')
    .in('codigo_propri', codigos);

  if (error) {
    throw error;
  }

  return data;
};

const upsertFalecidos = async (falecidos) => {
  const dataSync = new Date().toISOString();

  const formatted = falecidos.map(f => {
    const { id_firebird, ...rest } = f;
    return {
      ...rest,
      data_ultima_sincronizacao: dataSync
    };
  });

  return await supabase
    .from('falecidos')
    .upsert(formatted, { ignoreDuplicates: false })
    .select();
};

const upsertFalecidoLocais = async (locais) => {
  const dataSync = new Date().toISOString();

  const formatted = locais.map(l => ({
    ...l,
    data_ultima_sincronizacao: dataSync
  }));

  return await supabase
    .from('falecido_locais')
    .insert(formatted)
    .select();
};

const getFalecidosCount = async () => {
  const { count } = await supabase
    .from('falecidos')
    .select('*', { count: 'exact', head: true });
  return count || 0;
};

module.exports = {
  supabase,
  testConnection,
  getLastSync,
  logSync,
  upsertClientes,
  upsertMensalidades,
  reconcileMensalidades,
  upsertConfigBanco,
  upsertFalecidos,
  upsertFalecidoLocais,
  getClientesCount,
  getMensalidadesCount,
  getFalecidosCount,
  getClientesByCodigo
};
