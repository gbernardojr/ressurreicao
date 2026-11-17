# Instruções para Migração de Usuários sem Email

## Introdução

Este documento fornece instruções passo a passo para migrar usuários existentes que não possuem email cadastrado para o novo sistema de login que permite acesso usando apenas CPF.

## Pré-requisitos

1. Acesso ao painel administrativo do Supabase
2. Acesso ao banco de dados PostgreSQL (via SQL Editor ou pgAdmin)
3. Lista de usuários que precisam ser migrados

## Passo 1: Identificar Usuários sem Email

Execute a seguinte consulta SQL para identificar quais usuários não têm email:

```sql
SELECT id, nome, cpf_cnpj 
FROM clientes 
WHERE email IS NULL OR email = ''
ORDER BY nome;
```

Esta consulta retornará todos os usuários que precisam ser migrados.

## Passo 2: Escolher um Método de Migração

Você tem duas opções para migrar os usuários:

### Opção A: Migração Manual (Recomendado para poucos usuários)

Para cada usuário sem email, execute o seguinte comando SQL no Supabase:

```sql
INSERT INTO auth.users (id, aud, email, encrypted_password, email_confirmed_at, created_at)
VALUES (
  gen_random_uuid(),
  'authenticated',
  'CPF_DO_USUARIO@sememail.com.br',  -- Substitua pelo CPF real
  crypt('senha_inicial', gen_salt('bf')),  -- Substitua pela senha desejada
  NOW(),
  NOW()
);
```

Exemplo para um usuário com CPF 12345678901:

```sql
INSERT INTO auth.users (id, aud, email, encrypted_password, email_confirmed_at, created_at)
VALUES (
  gen_random_uuid(),
  'authenticated',
  '12345678901@sememail.com.br',
  crypt('mudar123', gen_salt('bf')),
  NOW(),
  NOW()
);
```

### Opção B: Migração em Massa (Recomendado para muitos usuários)

Use o script SQL fornecido em `sql/atualizar_usuarios_sem_email.sql`:

1. Abra o arquivo `sql/atualizar_usuarios_sem_email.sql`
2. Edite a senha padrão na linha: `senha_padrao TEXT := 'senha_padrao';`
3. Copie todo o conteúdo do arquivo
4. Execute no SQL Editor do Supabase

**Importante**: 
- Este script criará contas para todos os usuários sem email
- Cada usuário receberá a mesma senha inicial (que você definiu)
- Os usuários devem ser instruídos a mudar a senha no primeiro login

## Passo 3: Verificar a Migração

Após executar a migração, verifique se os usuários foram criados corretamente:

```sql
SELECT u.id, u.email, u.created_at, c.nome as cliente_nome
FROM auth.users u
LEFT JOIN clientes c ON replace(u.email, '@sememail.com.br', '') = c.cpf_cnpj
WHERE u.email LIKE '%@sememail.com.br'
ORDER BY c.nome;
```

## Passo 4: Testar o Login

Antes de liberar para os usuários finais, teste o login:

1. Acesse a página de login do sistema
2. Digite o CPF de um usuário migrado
3. Digite a senha que você definiu
4. Verifique se o login funciona corretamente
5. Verifique se os dados do usuário são carregados corretamente

## Passo 5: Comunicar aos Usuários

Após a migração, você precisa comunicar aos usuários:

1. **Senha Inicial**: Informe qual é a senha inicial (ou como eles podem obtê-la)
2. **Primeiro Login**: Instrua-os a mudar a senha no primeiro login
3. **Suporte**: Forneça informações de contato para suporte em caso de problemas

Exemplo de mensagem:

```
Prezado(a) [Nome do Usuário],

Seu acesso ao sistema de consulta de mensalidades foi ativado.

Dados de acesso:
- CPF: [CPF do usuário]
- Senha inicial: [senha_inicial]

Por favor, faça login no sistema e altere sua senha no primeiro acesso.

Para acessar o sistema, visite: [URL do sistema]

Em caso de dúvidas, entre em contato com a recepção.

Atenciosamente,
Equipe de Suporte
```

## Passo 6: Monitorar e Dar Suporte

Após a migração:

1. Monitore os logs de autenticação no Supabase
2. Esteja preparado para ajudar usuários com problemas de login
3. Mantenha um registro de quais usuários foram migrados
4. Para novos usuários, o cadastro já suporta o fluxo sem email

## Solução de Problemas

### Problema: Usuário não consegue fazer login

1. Verifique se o usuário existe na tabela `clientes`:
   ```sql
   SELECT * FROM clientes WHERE cpf_cnpj = 'CPF_DO_USUARIO';
   ```

2. Verifique se o usuário existe no `auth.users`:
   ```sql
   SELECT * FROM auth.users WHERE email = 'CPF_DO_USUARIO@sememail.com.br';
   ```

3. Se o usuário não existir no `auth.users`, crie-o manualmente (veja Passo 2)

4. Se o usuário existir mas a senha não funcionar, redefina a senha:
   ```sql
   UPDATE auth.users 
   SET encrypted_password = crypt('nova_senha', gen_salt('bf'))
   WHERE email = 'CPF_DO_USUARIO@sememail.com.br';
   ```

### Problema: Usuário esqueceu a senha

Para usuários sem email, a recuperação de senha deve ser feita manualmente:

1. Redefina a senha no banco de dados:
   ```sql
   UPDATE auth.users 
   SET encrypted_password = crypt('nova_senha', gen_salt('bf'))
   WHERE email = 'CPF_DO_USUARIO@sememail.com.br';
   ```

2. Comunique a nova senha ao usuário

3. Instrua o usuário a mudar a senha no primeiro login

### Problema: Usuário quer cadastrar um email

Se um usuário sem email deseja cadastrar um email para poder recuperar senha:

1. Atualize o email na tabela `clientes`:
   ```sql
   UPDATE clientes 
   SET email = 'usuario@email.com.br'
   WHERE cpf_cnpj = 'CPF_DO_USUARIO';
   ```

2. Atualize o email no `auth.users`:
   ```sql
   UPDATE auth.users 
   SET email = 'usuario@email.com.br'
   WHERE email = 'CPF_DO_USUARIO@sememail.com.br';
   ```

3. O usuário agora poderá usar a função "Esqueci minha senha"

## Dicas e Melhores Práticas

1. **Senhas Iniciais**: Use senhas iniciais simples mas seguras (ex: `mudar123`, `senha123`)
2. **Expiração de Senha**: Instrua os usuários a mudar a senha no primeiro login
3. **Registro**: Mantenha um registro de quais usuários foram migrados e quais senhas foram atribuídas
4. **Backup**: Faça backup do banco de dados antes de executar scripts de migração em massa
5. **Testes**: Teste a migração com alguns usuários antes de aplicar a todos

## Segurança

1. **Acesso ao SQL**: Somente administradores devem ter acesso para executar comandos SQL
2. **Senhas**: Nunca compartilhe senhas por email ou mensagens não seguras
3. **Logs**: Monitore os logs de autenticação para detectar atividades suspeitas
4. **Auditoria**: Mantenha um registro de quem executou as migrações e quando

## Conclusão

A migração de usuários sem email é um processo simples que pode ser feito manualmente ou em massa, dependendo do número de usuários. Após a migração, os usuários poderão acessar o sistema normalmente usando apenas o CPF e uma senha.

Para dúvidas ou problemas durante a migração, consulte a documentação técnica ou entre em contato com o suporte do Supabase.