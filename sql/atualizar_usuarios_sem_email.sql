-- Script para permitir login de usuários sem email
-- Este script cria contas no Supabase Auth para usuários que não têm email cadastrado
-- Usando o CPF como identificador único

-- 1. Primeiro, verifique quais usuários não têm email
SELECT id, nome, cpf_cnpj 
FROM clientes 
WHERE email IS NULL OR email = ''
ORDER BY nome;

-- 2. Para cada usuário sem email, você pode criar manualmente uma conta no Supabase Auth
-- usando o formato: cpf@sememail.com.br como email
-- Exemplo para um usuário com CPF 12345678901:
-- 
-- INSERT INTO auth.users (id, aud, email, encrypted_password, email_confirmed_at, created_at)
-- VALUES (
--   gen_random_uuid(),
--   'authenticated',
--   '12345678901@sememail.com.br',
--   crypt('senha_padrao', gen_salt('bf')),
--   NOW(),
--   NOW()
-- );

-- 3. Para atualizar vários usuários de uma vez, você pode usar um script como este:
-- (Substitua 'senha_padrao' pela senha inicial que deseja definir para todos)

DO $$
DECLARE
  cliente_record RECORD;
  senha_padrao TEXT := 'senha_padrao'; -- Altere para a senha desejada
BEGIN
  FOR cliente_record IN 
    SELECT cpf_cnpj 
    FROM clientes 
    WHERE email IS NULL OR email = ''
    AND cpf_cnpj IS NOT NULL
  LOOP
    -- Verificar se o usuário já existe no auth.users
    PERFORM 1 FROM auth.users WHERE email = cliente_record.cpf_cnpj || '@sememail.com.br';
    
    IF NOT FOUND THEN
      -- Criar usuário no auth.users
      INSERT INTO auth.users (id, aud, email, encrypted_password, email_confirmed_at, created_at)
      VALUES (
        gen_random_uuid(),
        'authenticated',
        cliente_record.cpf_cnpj || '@sememail.com.br',
        crypt(senha_padrao, gen_salt('bf')),
        NOW(),
        NOW()
      );
      
      RAISE NOTICE 'Usuário criado para CPF: %', cliente_record.cpf_cnpj;
    ELSE
      RAISE NOTICE 'Usuário já existe para CPF: %', cliente_record.cpf_cnpj;
    END IF;
  END LOOP;
END $$;