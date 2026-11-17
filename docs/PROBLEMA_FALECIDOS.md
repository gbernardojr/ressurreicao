# Análise do Problema com Falecidos sem Localização

## Descrição do Problema

Alguns falecidos não estão aparecendo com sua localização (quadra, carneira, etc.) na tela de detalhes. Os campos ficam em branco ou com "-".

Exemplo: Cliente com CPF 030.253.548-95 tem dois falecidos cadastrados, mas somente 1 aparece com quadra e carneira preenchidos.

## Análise do Código

### 1. Fluxo de Exibição dos Dados

O fluxo para exibir os dados dos falecidos é:

1. **Carregamento dos falecidos** (`js/app.js` - `carregarFalecidos()`):
   ```javascript
   var falecidos = (await sb.from('falecidos').select().eq('cliente_id', AppState.cliente.id).order('nome', { ascending: true })).data;
   AppState.falecidos = falecidos || [];
   ```
   - Carrega apenas os dados básicos dos falecidos da tabela `falecidos`
   - Não carrega os dados de localização neste momento

2. **Exibição na lista** (`js/falecidos.js` - `renderFalecidosList()`):
   - Mostra apenas o nome e o jazigo (campo `f.jazigo` da tabela `falecidos`)
   - Não mostra quadra e carneira nesta tela

3. **Exibição dos detalhes** (`js/falecidos.js` - `renderFalecidoDetalhe()`):
   - Mostra os dados básicos do falecido
   - Chama `carregarLocaisFalecido(f.id, f.jazigo)` para carregar os locais

4. **Carregamento dos locais** (`js/falecidos.js` - `carregarLocaisFalecido()`):
   ```javascript
   var locais = (await sb.from('falecido_locais').select().eq('falecido_id', falecidoId).order('data_inicio', { ascending: false })).data;
   ```
   - Carrega os dados da tabela `falecido_locais`
   - Exibe quadra e carneira dos registros encontrados

### 2. Possíveis Causas do Problema

#### Causa 1: Dados não cadastrados na tabela `falecido_locais`
- **Provável**: O falecido pode não ter registros na tabela `falecido_locais`
- **Verificação**: Executar a consulta SQL para verificar se existem registros
- **Solução**: Cadastrar os dados de localização na tabela `falecido_locais`

#### Causa 2: Dados cadastrados de forma incompleta
- **Provável**: O registro existe na tabela `falecido_locais`, mas os campos `quadra` e `carneira` estão nulos ou vazios
- **Verificação**: Executar a consulta SQL para verificar os valores dos campos
- **Solução**: Atualizar os registros com os dados corretos

#### Causa 3: Problema na consulta SQL
- **Menos provável**: A consulta pode não estar retornando todos os registros
- **Verificação**: Testar a consulta diretamente no SQL Editor do Supabase
- **Solução**: Corrigir a consulta se necessário

#### Causa 4: Problema de permissão (RLS)
- **Menos provável**: As políticas de RLS podem estar bloqueando o acesso aos dados
- **Verificação**: Verificar as políticas de RLS para a tabela `falecido_locais`
- **Solução**: Ajustar as políticas se necessário

### 3. Como Verificar o Problema

Execute o script SQL em `sql/verificar_falecidos.sql` no SQL Editor do Supabase:

```sql
-- Verificar falecidos e seus locais para o CPF 030.253.548-95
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
```

### 4. Possíveis Soluções

#### Solução 1: Cadastrar dados faltantes

Se os dados não existem na tabela `falecido_locais`, cadastre-os:

```sql
INSERT INTO falecido_locais (falecido_id, jazigo, quadra, carneira, local_tipo, data_inicio)
VALUES (
  'ID_DO_FALECIDO',  -- Substitua pelo ID do falecido
  'Jazigo XYZ',      -- Nome do jazigo
  'Q12',             -- Quadra
  'C05',             -- Carneira
  'Sepultamento',    -- Tipo de local
  NOW()              -- Data de início
);
```

#### Solução 2: Atualizar dados incompletos

Se os dados existem mas estão incompletos, atualize-os:

```sql
UPDATE falecido_locais
SET 
  quadra = 'Q12',
  carneira = 'C05',
  jazigo = 'Jazigo XYZ'
WHERE id = 'ID_DO_REGISTRO';
```

#### Solução 3: Verificar estrutura das tabelas

Verifique se as tabelas têm a estrutura correta:

```sql
-- Estrutura da tabela falecidos
SELECT column_name, data_type, is_nullable, character_maximum_length
FROM information_schema.columns 
WHERE table_name = 'falecidos'
ORDER BY ordinal_position;

-- Estrutura da tabela falecido_locais
SELECT column_name, data_type, is_nullable, character_maximum_length
FROM information_schema.columns 
WHERE table_name = 'falecido_locais'
ORDER BY ordinal_position;
```

### 5. Recomendações

1. **Verifique os dados no banco**: Execute as consultas SQL para confirmar se os dados existem
2. **Teste com diferentes usuários**: Verifique se o problema ocorre com outros falecidos
3. **Verifique as políticas RLS**: Certifique-se de que as políticas permitem o acesso aos dados
4. **Atualize os dados**: Se os dados estiverem incompletos, atualize-os no banco
5. **Teste novamente**: Após as correções, teste o sistema para verificar se o problema foi resolvido

### 6. Exemplo de Correção

Supondo que o problema seja dados não cadastrados, aqui está um exemplo completo de correção:

```sql
-- 1. Verificar o ID do cliente
SELECT id FROM clientes WHERE cpf_cnpj = '03025354895';

-- 2. Verificar os falecidos sem localização
SELECT id, nome FROM falecidos 
WHERE cliente_id = 'ID_DO_CLIENTE' 
AND id NOT IN (SELECT DISTINCT falecido_id FROM falecido_locais);

-- 3. Cadastrar os locais faltantes
INSERT INTO falecido_locais (falecido_id, jazigo, quadra, carneira, local_tipo, data_inicio)
VALUES 
  ('ID_FALECIDO_1', 'Jazigo A', 'Q10', 'C01', 'Sepultamento', NOW()),
  ('ID_FALECIDO_2', 'Jazigo B', 'Q10', 'C02', 'Sepultamento', NOW());
```

### 7. Conclusão

O problema mais provável é que os dados de localização (quadra, carneira) não estão cadastrados na tabela `falecido_locais` para alguns falecidos. A solução é verificar os dados no banco de dados e cadastrar ou atualizar os registros conforme necessário.

Para confirmar, execute o script SQL em `sql/verificar_falecidos.sql` e verifique os resultados. Se os dados não estiverem presentes, cadastre-os usando os exemplos acima.