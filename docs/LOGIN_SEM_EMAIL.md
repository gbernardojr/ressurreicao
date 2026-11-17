# Sistema de Login sem Email

## Visão Geral

Este documento descreve as alterações feitas no sistema para permitir que usuários sem email cadastrado possam acessar o sistema usando apenas o CPF.

## Problema Original

80% dos usuários comuns não possuem email cadastrado no sistema, o que impedia o login usando o fluxo tradicional que dependia do email para autenticação no Supabase.

## Solução Implementada

### 1. Login com CPF como Email Alternativo

Quando um usuário sem email tenta fazer login:

1. O sistema busca o usuário pelo CPF na tabela `clientes`
2. Se o usuário não tiver email cadastrado, o sistema usa o formato `CPF@sememail.com.br` como email alternativo
3. O Supabase Auth autentica usando este email alternativo
4. Após autenticação bem-sucedida, o sistema carrega os dados do usuário normalmente

### 2. Cadastro sem Email

O campo de email no cadastro foi tornado opcional:

1. Usuários podem se cadastrar informando apenas CPF e senha
2. Se não informar email, o sistema usa `CPF@sememail.com.br` como email alternativo
3. O email informado (se fornecido) é armazenado no banco para uso futuro

### 3. Recuperação de Senha

A recuperação de senha requer email, então:

1. Usuários sem email cadastrado recebem uma mensagem clara informando que não podem recuperar senha
2. A mensagem orienta o usuário a procurar a recepção para cadastrar um email
3. Usuários com email podem recuperar senha normalmente

### 4. Login de Administradores

Administradores também podem fazer login sem email:

1. O sistema verifica se o CPF existe na tabela `admin_usuarios` ou `clientes`
2. Se não houver email, usa `CPF@sememail.com.br` como email alternativo
3. Após autenticação, verifica se o usuário tem privilégios de administrador

## Alterações Técnicas

### Arquivos Modificados

1. **js/auth.js**
   - `handleLogin()`: Modificado para usar email alternativo quando não houver email
   - `handleCadastro()`: Tornou o email opcional e usa email alternativo quando necessário
   - `handleEsqueciSenha()`: Melhorou mensagem para usuários sem email
   - `handleAdminLogin()`: Adicionou suporte para administradores sem email
   - `renderCadastro()`: Atualizou texto para indicar que email é opcional

2. **js/app.js**
   - `carregarDadosCliente()`: Adicionou lógica para buscar clientes por CPF quando o email for alternativo
   - Melhorou a busca de dados de mensalidades para usuários com email alternativo

### Banco de Dados

Um script SQL foi criado para ajudar na migração de usuários existentes:
- **sql/atualizar_usuarios_sem_email.sql**: Script para criar contas no Supabase Auth para usuários sem email

## Como Usar

### Para Usuários Finais

1. **Login**:
   - Digite seu CPF e senha
   - O sistema funcionará normalmente, mesmo sem email cadastrado

2. **Cadastro**:
   - Informe seu CPF
   - O email é opcional (você pode deixar em branco)
   - Crie uma senha
   - Pronto! Você já pode fazer login

3. **Recuperação de Senha**:
   - Se você não tem email cadastrado, não poderá recuperar senha online
   - Procure a recepção para cadastrar um email ou redefinir sua senha

### Para Administradores

1. **Migração de Usuários Existentes**:
   - Execute o script SQL `sql/atualizar_usuarios_sem_email.sql`
   - Este script cria contas no Supabase Auth para todos os usuários sem email
   - Você pode personalizar a senha padrão no script

2. **Cadastro de Novos Usuários**:
   - Ao cadastrar um novo usuário no sistema, o email é opcional
   - Se não informar email, o sistema usará automaticamente o formato `CPF@sememail.com.br`

## Considerações de Segurança

1. **Emails Alternativos**:
   - Os emails no formato `CPF@sememail.com.br` são únicos para cada usuário
   - O domínio `sememail.com.br` não existe, então não há risco de conflitos com emails reais
   - O Supabase trata estes como emails válidos para autenticação

2. **Senhas**:
   - Todas as senhas são armazenadas de forma segura usando hash no Supabase
   - A senha padrão para migração deve ser alterada pelos usuários no primeiro login

3. **Recuperação de Senha**:
   - Usuários sem email não podem recuperar senha online
   - Isto é uma limitação intencional para evitar problemas de segurança
   - A recuperação deve ser feita presencialmente na recepção

## Limitações

1. **Recuperação de Senha**:
   - Usuários sem email não podem usar a função "Esqueci minha senha"
   - Devem procurar a recepção para redefinir a senha

2. **Notificações por Email**:
   - Usuários sem email não receberão notificações por email
   - Todas as comunicações devem ser feitas por outros meios

3. **Confirmação de Email**:
   - Usuários com email alternativo não recebem email de confirmação
   - A conta é ativada automaticamente no cadastro

## Testes Recomendados

1. **Teste de Login**:
   - Teste login com usuário que tem email
   - Teste login com usuário sem email
   - Teste login com senha incorreta

2. **Teste de Cadastro**:
   - Teste cadastro com email
   - Teste cadastro sem email
   - Teste cadastro com CPF não cadastrado

3. **Teste de Recuperação de Senha**:
   - Teste recuperação com usuário que tem email
   - Teste recuperação com usuário sem email (deve mostrar mensagem adequada)

4. **Teste de Login de Administrador**:
   - Teste login de admin com email
   - Teste login de admin sem email

## Suporte

Para problemas ou dúvidas sobre o novo sistema de login:

1. Verifique se o usuário existe na tabela `clientes`
2. Verifique se o CPF está correto
3. Teste com uma senha conhecida
4. Se o problema persistir, verifique os logs do Supabase para erros de autenticação

## Histórico de Alterações

- **v1.0**: Implementação inicial do login sem email
- **v1.1**: Melhorias na mensagem de recuperação de senha
- **v1.2**: Suporte para administradores sem email
- **v1.3**: Melhorias no carregamento de dados para usuários com email alternativo