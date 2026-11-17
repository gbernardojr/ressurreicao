# Sincronização de Dados de Falecidos entre Firebird e Supabase

## Problema Identificado

Os dados de localização dos falecidos (quadra, carneira) não estão sendo sincronizados do Firebird para o Supabase. Isso faz com que essas informações não apareçam no aplicativo mobile.

## Estrutura dos Dados

### No Firebird (Banco Original)

As informações dos falecidos e suas localizações estão distribuídas em várias tabelas:

1. **Tabela de Falecidos** (nome desconhecido, precisa ser identificado)
   - Provavelmente contém: ID, Nome, Data de Nascimento, Data de Falecimento, etc.

2. **Tabela de Localização** (nome desconhecido, precisa ser identificado)
   - Provavelmente contém: ID do Falecido, Quadra, Carneira, Jazigo, etc.

3. **Tabela de Proprietários (PROPRI)**
   - Contém o código do proprietário que está vinculado aos falecidos

### No Supabase (Banco Cloud)

As tabelas já existem no Supabase:

1. **Tabela `falecidos`**
   - Contém os dados básicos dos falecidos
   - Campos: id, cliente_id, nome, data_nascimento, data_falecimento, etc.

2. **Tabela `falecido_locais`**
   - Contém as informações de localização
   - Campos: id, falecido_id, jazigo, quadra, carneira, local_tipo, data_inicio, etc.

## Solução Proposta

### 1. Identificar as Tabelas no Firebird

Primeiro, precisamos identificar as tabelas no Firebird que contêm os dados dos falecidos e suas localizações. Podemos usar o script `check_schema.py` como base:

```python
import fdb
conn = fdb.connect(dsn='C:/DadosGilberto/Bancos/FACEDOSOL/RESSURREICAO.GDB', user='SYSDBA', password='masterkey')
cur = conn.cursor()

# Buscar tabelas que possam conter dados de falecidos
print('=== Tabelas que podem conter falecidos ===')
cur.execute("""
  SELECT DISTINCT r.RDB$RELATION_NAME
  FROM RDB$RELATION_FIELDS r
  WHERE r.RDB$FIELD_NAME LIKE '%FALEC%' 
     OR r.RDB$FIELD_NAME LIKE '%SEPULT%' 
     OR r.RDB$FIELD_NAME LIKE '%QUADRA%' 
     OR r.RDB$FIELD_NAME LIKE '%CARNEIRA%'
     OR r.RDB$FIELD_NAME LIKE '%JAZIGO%'
""")
for c in cur.fetchall():
    print(f'Tabela: {c[0].strip()}')

# Verificar estrutura de tabelas específicas
print('\n=== Estrutura da tabela FALECIDOS (ou similar) ===')
cur.execute("""
  SELECT r.RDB$FIELD_NAME, f.RDB$FIELD_TYPE, f.RDB$FIELD_LENGTH
  FROM RDB$RELATION_FIELDS r
  JOIN RDB$FIELDS f ON r.RDB$FIELD_SOURCE = f.RDB$FIELD_NAME
  WHERE r.RDB$RELATION_NAME = 'FALECIDOS'  -- Substitua pelo nome correto
  ORDER BY r.RDB$FIELD_POSITION
""")
for c in cur.fetchall():
    print(f'  {c[0].strip():30} TYPE={c[1]:>2} LEN={c[2]:>4}')

conn.close()
```

### 2. Criar Script de Sincronização

Após identificar as tabelas, criar um script de sincronização semelhante ao `parse_remessa.py`, mas para falecidos:

```python
import fdb
import psycopg2
from datetime import datetime

# Conexão com Firebird
fb_conn = fdb.connect(dsn='C:/DadosGilberto/Bancos/FACEDOSOL/RESSURREICAO.GDB', user='SYSDBA', password='masterkey')
fb_cur = fb_conn.cursor()

# Conexão com Supabase (PostgreSQL)
pg_conn = psycopg2.connect(
    dbname='postgres',
    user='postgres',
    password='SUA_SENHA',
    host='pfzulktbhivfkfzuvztd.supabase.co',
    port=5432
)
pg_cur = pg_conn.cursor()

# 1. Sincronizar falecidos
print('Sincronizando falecidos...')
fb_cur.execute("""
  SELECT 
    f.ID, 
    f.NOME, 
    f.DATA_NASCIMENTO, 
    f.DATA_FALECIMENTO, 
    f.DATA_SEPULTAMENTO, 
    f.DATA_EXUMACAO,
    f.FK_PROPRI  -- Chave para proprietário
  FROM FALECIDOS f
""")

for falecido in fb_cur.fetchall():
    # Buscar o cliente_id no Supabase pelo código do proprietário
    fb_cur.execute('SELECT CODIGO FROM PROPRI WHERE CODIGO = ?', (falecido[6],))
    propri = fb_cur.fetchone()
    
    if not propri:
        continue
    
    # Buscar cliente_id no Supabase
    pg_cur.execute('SELECT id FROM clientes WHERE codigo_propri = %s', (propri[0],))
    cliente = pg_cur.fetchone()
    
    if not cliente:
        continue
    
    # Inserir ou atualizar falecido no Supabase
    pg_cur.execute("""
        INSERT INTO falecidos 
        (id, cliente_id, nome, data_nascimento, data_falecimento, data_sepultamento, data_exumacao)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (id) DO UPDATE SET
          cliente_id = EXCLUDED.cliente_id,
          nome = EXCLUDED.nome,
          data_nascimento = EXCLUDED.data_nascimento,
          data_falecimento = EXCLUDED.data_falecimento,
          data_sepultamento = EXCLUDED.data_sepultamento,
          data_exumacao = EXCLUDED.data_exumacao
    """, (
        str(falecido[0]),  # id
        str(cliente[0]),   # cliente_id
        falecido[1],       # nome
        falecido[2],       # data_nascimento
        falecido[3],       # data_falecimento
        falecido[4],       # data_sepultamento
        falecido[5]        # data_exumacao
    ))

# 2. Sincronizar locais dos falecidos
print('Sincronizando locais dos falecidos...')
fb_cur.execute("""
  SELECT 
    fl.ID, 
    fl.FK_FALECIDO,  -- Chave para falecido
    fl.JAZIGO,
    fl.QUADRA,
    fl.CARNEIRA,
    fl.TIPO_LOCAL,
    fl.DATA_INICIO,
    fl.DATA_FIM
  FROM FALECIDO_LOCAIS fl  -- Substitua pelo nome correto da tabela
""")

for local in fb_cur.fetchall():
    # Buscar falecido_id no Supabase
    pg_cur.execute('SELECT id FROM falecidos WHERE id = %s', (str(local[1]),))
    falecido = pg_cur.fetchone()
    
    if not falecido:
        continue
    
    # Inserir ou atualizar local no Supabase
    pg_cur.execute("""
        INSERT INTO falecido_locais 
        (id, falecido_id, jazigo, quadra, carneira, local_tipo, data_inicio, data_fim)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (id) DO UPDATE SET
          falecido_id = EXCLUDED.falecido_id,
          jazigo = EXCLUDED.jazigo,
          quadra = EXCLUDED.quadra,
          carneira = EXCLUDED.carneira,
          local_tipo = EXCLUDED.local_tipo,
          data_inicio = EXCLUDED.data_inicio,
          data_fim = EXCLUDED.data_fim
    """, (
        str(local[0]),    # id
        str(falecido[0]), # falecido_id
        local[2],         # jazigo
        local[3],         # quadra
        local[4],         # carneira
        local[5],         # local_tipo
        local[6],         # data_inicio
        local[7]          # data_fim
    ))

pg_conn.commit()
fb_conn.close()
pg_conn.close()

print('Sincronização concluída!')
```

### 3. Agendar Execução Periódica

O script de sincronização deve ser executado periodicamente para manter os dados atualizados. Pode ser agendado como uma tarefa no Windows:

```batch
@echo off
python C:\caminho\para\sincronizar_falecidos.py
```

Agendar no Agendador de Tarefas do Windows para executar diariamente.

### 4. Verificar Dados Sincronizados

Após a sincronização, verifique se os dados foram corretamente sincronizados:

```sql
-- Verificar falecidos sincronizados
SELECT f.id, f.nome, f.jazigo, c.nome as cliente
FROM falecidos f
JOIN clientes c ON c.id = f.cliente_id
WHERE c.cpf_cnpj = '03025354895'
ORDER BY f.nome;

-- Verificar locais sincronizados
SELECT 
  fl.id as falecido_id,
  fl.nome as falecido_nome,
  flc.id as local_id,
  flc.jazigo,
  flc.quadra,
  flc.carneira,
  flc.local_tipo
FROM falecidos fl
LEFT JOIN falecido_locais flc ON flc.falecido_id = fl.id
WHERE fl.cliente_id IN (
  SELECT id FROM clientes WHERE cpf_cnpj = '03025354895'
)
ORDER BY fl.nome, flc.data_inicio DESC;
```

## Passos para Implementação

### Passo 1: Identificar as Tabelas no Firebird

Execute o script de verificação para identificar as tabelas que contêm os dados dos falecidos e suas localizações.

### Passo 2: Ajustar o Script de Sincronização

Ajuste o script de sincronização com os nomes corretos das tabelas e campos identificados no Passo 1.

### Passo 3: Testar a Sincronização

Execute o script de sincronização em um ambiente de teste para verificar se os dados são corretamente transferidos.

### Passo 4: Verificar os Dados no Supabase

Execute as consultas SQL para verificar se os dados foram corretamente sincronizados.

### Passo 5: Agendar Execução Periódica

Agende o script para executar periodicamente (diariamente ou semanalmente).

### Passo 6: Monitorar e Ajustar

Monitore a sincronização e ajuste o script conforme necessário.

## Considerações

1. **Desempenho**: A sincronização pode demorar dependendo do volume de dados. Considere executar em horários de baixo uso.

2. **Segurança**: Certifique-se de que as credenciais de acesso ao banco de dados estão seguras.

3. **Logs**: Adicione logs ao script para registrar erros e sucesso da sincronização.

4. **Backup**: Faça backup dos dados antes de executar a sincronização pela primeira vez.

5. **Testes**: Teste a sincronização com um subconjunto de dados antes de sincronizar todos os registros.

## Conclusão

A sincronização das informações de quadra e carneira dos falecidos pode ser implementada criando um script que leia os dados do Firebird e os insira no Supabase. O script deve ser executado periodicamente para manter os dados atualizados.

Após a implementação, os dados de localização dos falecidos serão exibidos corretamente no aplicativo mobile.