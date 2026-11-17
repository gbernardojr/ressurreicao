-- Script para verificar dados de falecidos e seus locais
-- Execute no SQL Editor do Supabase

-- 1. Verificar dados do cliente com CPF 030.253.548-95
SELECT id, nome, cpf_cnpj, email 
FROM clientes 
WHERE cpf_cnpj = '03025354895';

-- 2. Verificar falecidos deste cliente
SELECT id, nome, jazigo, data_nascimento, data_falecimento, data_sepultamento, data_exumacao
FROM falecidos 
WHERE cliente_id IN (
  SELECT id FROM clientes WHERE cpf_cnpj = '03025354895'
)
ORDER BY nome;

-- 3. Verificar locais de sepultamento para cada falecido
SELECT 
  fl.id as falecido_id,
  fl.nome as falecido_nome,
  fl.jazigo as falecido_jazigo,
  flc.id as local_id,
  flc.jazigo as local_jazigo,
  flc.quadra,
  flc.carneira,
  flc.local_tipo,
  flc.data_inicio,
  flc.data_fim
FROM falecidos fl
LEFT JOIN falecido_locais flc ON flc.falecido_id = fl.id
WHERE fl.cliente_id IN (
  SELECT id FROM clientes WHERE cpf_cnpj = '03025354895'
)
ORDER BY fl.nome, flc.data_inicio DESC;

-- 4. Verificar estrutura da tabela falecido_locais
SELECT column_name, data_type, is_nullable, character_maximum_length
FROM information_schema.columns 
WHERE table_name = 'falecido_locais'
ORDER BY ordinal_position;

-- 5. Verificar estrutura da tabela falecidos
SELECT column_name, data_type, is_nullable, character_maximum_length
FROM information_schema.columns 
WHERE table_name = 'falecidos'
ORDER BY ordinal_position;