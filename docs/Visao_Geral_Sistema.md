# Visão Geral do Sistema

## Objetivo do sistema

Este projeto integra um sistema legado em Firebird com uma aplicação moderna em Flutter/PWA para gerenciar:

- mensalidades e boletos
- clientes/proprietários
- jazigos e dados de sepultamento
- falecidos e locais de sepultamento
- autenticação de usuários
- sincronização de dados para o Supabase
- consulta de informações por cliente e por administração

O sistema foi pensado para permitir que o cliente consulte seus boletos e dados, enquanto a administração consegue localizar cadastros, emitir boletos e criar acessos para os usuários finais.

---

## Arquitetura geral

O sistema utiliza uma combinação de:

- Firebird: banco de dados legado local da instituição
- Supabase: banco PostgreSQL em nuvem para app, web e autenticação
- Flutter: aplicativo mobile
- PWA/HTML/JS: interface web do cliente e administrativo
- Node.js: módulo de sincronização entre Firebird e Supabase
- SQL e scripts: criação de tabelas, migrações e manutenção de banco

Fluxo principal:

1. dados do sistema legado ficam no Firebird
2. um módulo de sincronização extrai e transforma esses dados
3. os dados são gravados no Supabase
4. o app Flutter e a PWA consultam o Supabase
5. o cliente visualiza boletos, pagamentos e falecidos
6. a administração consulta e gerencia clientes, boletos e usuários

---

## Estrutura do projeto

### Aplicativo mobile (Flutter)

Diretório: `app/`

Responsável pelo acesso do cliente e do administrador via app mobile.

Principais partes:

- `app/lib/main.dart`: ponto de entrada do Flutter
- `app/lib/config/app_config.dart`: configuração do Supabase
- `app/lib/screens/`: telas do app, incluindo visualização de boletos e detalhes

Funções principais:

- login por CPF + senha
- autenticação com Supabase Auth
- listagem de mensalidades
- consulta de boletos e PDF
- consulta de falecidos e locais
- alteração de dados pessoais e senha

### Aplicativo web / PWA

Diretório principal: `/`

Aqui estão os arquivos web do sistema, como:

- `index.html`: página principal
- `manifest.json`: manifesto da PWA
- `sw.js`: service worker para operação offline e instalação local
- `css/style.css`: estilos globais
- `js/*.js`: módulos de comportamento da interface

Módulos JavaScript relevantes:

- `js/app.js`: estado global da aplicação, navegação, carregamento de dados
- `js/auth.js`: autenticação e login
- `js/dashboard.js`: painel principal do cliente/admin
- `js/mensalidades.js`: tela de mensalidades e filtros
- `js/boleto.js`: fluxo de geração e detalhes dos boletos
- `js/boleto-utils.js`: utilitários para linha digitável, boletos e formatação
- `js/falecidos.js`: consulta de falecidos e localidades
- `js/dados_pessoais.js`: dados do cliente e alteração de senha
- `js/admin.js`: painel administrativo
- `js/supabase.js`: acesso ao cliente Supabase

Esses arquivos montam a interface web e fazem chamadas ao Supabase para consultar dados dos usuários e boletos.

---

## Módulo de autenticação

### Cliente

A autenticação do cliente acontece por:

- CPF/CNPJ
- email associado ao cliente
- senha cadastrada no Supabase Auth

Na tela de login, o app verifica o CPF no banco `clientes`, identifica o email e então faz login com o Supabase.

### Administrador

A área administrativa usa usuários cadastrados na tabela `admin_usuarios`.

Os administradores podem:

- consultar clientes por CPF/CNPJ ou jazigo
- abrir ficha do cliente
- emitir boletos
- criar contas para usuários
- alterar senha
- gerenciar acessos administrativos

---

## Módulo de clientes

Arquivos e tabelas relacionadas:

- `js/app.js`
- `js/admin.js`
- `sql/` e `scripts/`
- tabela `clientes` no Supabase

Esse módulo é responsável por:

- cadastrar e recuperar clientes
- mapear o código do proprietário
- buscar o CPF/CNPJ
- identificar os jazigos relacionados
- associar boletos e falecidos ao cliente

O cliente pode ter vários jazigos relacionados ao mesmo CPF ou CNPJ, conforme o cadastro do sistema legado.

---

## Módulo de mensalidades e boletos

### Função

Este é um dos módulos centrais do sistema.

Ele cuida de:

- listar mensalidades do cliente
- separar por categoria: em aberto, vencida, paga
- exibir valor, vencimento, status e pagamento
- mostrar dados do boleto
- gerar PDF
- copiar a linha digitável
- permitir visualização por parte do cliente e da administração

### Origem dos dados

Os boletos vêm do Firebird e são sincronizados para a tabela `mensalidades` no Supabase.

### Tabelas

- `mensalidades` no Supabase
- `RECEBER` em Firebird

### Campos importantes

- `cliente_id`
- `reg`
- `num`
- `jazigo`
- `vecto`
- `valor`
- `pago`
- `pagto`
- `nosso_numero`
- `status`
- `desc_status`
- `bol_linha_digitavel`
- `bol_pagador_nome`
- `bol_pagador_cpf_cnpj`
- `bol_arquivo_remessa`

---

## Módulo de falecidos e locais

Arquivos e tabelas relacionadas:

- `check_falecidos_sync.py`
- `check_schema.py`
- `sincronizacao/src/modules/sync.js`
- `sincronizacao/src/modules/queries.js`
- tabelas `falecidos` e `falecido_locais`

Esse módulo gerencia:

- dados pessoais dos falecidos
- data de nascimento, falecimento e sepultamento
- jazigo, quadra e carneira
- local histórico de sepultamento
- associação com o cliente/titular

Ele é usado tanto no painel do cliente quanto no administrativo.

---

## Módulo de sincronização

Diretório: `sincronizacao/`

Esse é o núcleo da integração entre o banco legado e o Supabase.

### Objetivo

Sincronizar automaticamente os dados do Firebird para o Supabase, mantendo o app e a web atualizados.

### Estrutura principal

- `sincronizacao/package.json`: configura dependências e scripts
- `sincronizacao/src/config.js`: configurações do ambiente
- `sincronizacao/src/index.js`: ponto de entrada do serviço
- `sincronizacao/src/server.js`: interface web de agendamento
- `sincronizacao/src/modules/queries.js`: consultas ao Firebird
- `sincronizacao/src/modules/sync.js`: lógica de sincronização
- `sincronizacao/src/database/supabase.js`: conexão e upsert no Supabase
- `sincronizacao/scripts/`: scripts SQL e migrações

### O que o módulo sincroniza

- clientes
- mensalidades
- configuração do banco para emissão de boleto
- falecidos
- locais dos falecidos
- logs de sincronização

### Agendamento

Há suporte para agendar execuções por:

- `node-cron`
- tabela `CONFIG_SINCRONIZACAO` do Firebird
- fallback por intervalo em minutos via `SYNC_INTERVAL`

Também existe interface web em `http://localhost:3000` para configurar horários.

---

## Banco de dados

### Firebird

O sistema legado usa Firebird com dados de:

- clientes/proprietários
- mensalidades/receitas
- dados bancários
- falecidos
- locais

A sincronização acessa as tabelas principais do sistema legado, como:

- `PROPRI`
- `RECEBER`
- `CONTASBANCARIAS`
- `FALECIDO`
- `FALECIDO_LOCAL`

### Supabase

O Supabase atua como camada moderna e acessível para app e web.

Tabelas centrais:

- `clientes`
- `mensalidades`
- `config_banco`
- `falecidos`
- `falecido_locais`
- `sincronizacao_log`
- `admin_usuarios`

Também há políticas RLS (Row Level Security) e autenticação.

---

## Módulo administrativo

O módulo administrativo reúne as operações do suporte interno do sistema.

### Funcionalidades

- buscar clientes por CPF, CNPJ ou código do jazigo
- visualizar dados cadastrais
- consultar mensalidades do cliente
- consultar entes queridos falecidos
- gerar boletos em PDF
- criar contas para o cliente
- gerenciar administradores
- alterar senha de acesso

### Arquivos principais

- `js/admin.js`
- `admin-criar-contas.html`
- `admin-executar-sql.html`
- `docs/MANUAL_DO_USUARIO.md`

---

## Módulo de relatórios e manutenção

### Scripts e utilitários

Diretório principal: `/`

Muitos arquivos funcionam como ferramentas de manutenção e diagnóstico:

- `check_schema.py`: valida estrutura do banco
- `check_falecidos_sync.py`: verifica sincronização de falecidos
- `parse_remessa.py`: interpreta remessa de boletos
- `script.sql`: script SQL genérico de operação
- `add_bol_fields.sql`: inclui campos relacionados a boletos
- `sql/`: scripts de setup, migração e manutenção
- `Estrutura Banco de Dados/`: documentação estrutural do banco legacy

Esses scripts ajudam na validação, correção e manutenção do sistema quando há divergências entre Firebird e Supabase.

---

## Módulo de documentação

Diretório: `docs/`

Contém guias e materiais de operação:

- `MANUAL_DO_USUARIO.md`
- `LOGIN_SEM_EMAIL.md`
- `MIGRACAO_USUARIOS_SEM_EMAIL.md`
- `SINCRONIZACAO_FALECIDOS.md`
- `PROBLEMA_FALECIDOS.md`
- `Planejamento_App_Mensalidades.md`
- `ALTERACOES_LOGIN_SEM_EMAIL.md`
- `ATUALIZACAO_CLIENTE.md`
- `GUIA_INSTALACAO.md`

Eles descrevem a operação real do sistema, estratégias de migração, problemas conhecidos e procedimentos de atualização.

---

## Módulo de publicação e deploy

Há também recursos voltados à disponibilização do sistema:

- `vercel.json`: configuração de deploy
- `manifest.json`: instalação da PWA
- `sw.js`: cache/offline
- `download_flutter.ps1`: script para baixar ou preparar Flutter
- `pwa/`: diretório relacionado à web app instalável

---

## Fluxo real de uso

### Para o cliente

1. faz login com CPF e senha
2. acessa dashboard
3. vê resumão de mensalidades
4. entra na tela de mensalidades
5. consulta boletos e PDF
6. vê dados dos falecidos
7. gerencia dados pessoais e senha

### Para a administração

1. acessa painel administrativo
2. pesquisa cliente por CPF/CNPJ ou jazigo
3. vê status financeiro e boletos
4. consulta falecidos e locais
5. emite ou reenvia boleto
6. cria conta para cliente
7. gerencia usuários administrativos

---

## Resumo em uma frase

O sistema é uma solução de gestão cemiterial que combina banco legado, sincronização automática, autenticação, web app e app mobile para permitir que clientes consultem suas mensalidades e falecidos, enquanto a administração gerencia todo o processo financeiro e cadastral.
