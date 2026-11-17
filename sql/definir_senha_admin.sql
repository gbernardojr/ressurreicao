-- ============================================================
-- Cria ou redefine a credencial de login de um administrador
-- Execute no SQL Editor do Supabase (role postgres):
-- https://supabase.com/dashboard/project/pfzulktbhivfkfzuvztd/sql/new
--
-- Necessário porque signUp() do Supabase não altera a senha de
-- um usuário que já existe no Auth. Sem isso, um administrador
-- excluído e recadastrado ficava com a senha antiga e o login
-- respondia "senha incorreta".
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_definir_credencial(p_email text, p_senha text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_email text := lower(trim(coalesce(p_email, '')));
  v_user_id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_usuarios
    WHERE lower(email) = lower(auth.email()) AND ativo = true
  ) THEN
    RAISE EXCEPTION 'Apenas administradores ativos podem cadastrar ou redefinir senhas.'
      USING ERRCODE = '42501';
  END IF;

  IF v_email = '' OR v_email NOT LIKE '%@%' THEN
    RAISE EXCEPTION 'E-mail inválido.' USING ERRCODE = '22023';
  END IF;

  IF p_senha IS NULL OR length(p_senha) < 6 THEN
    RAISE EXCEPTION 'A senha deve ter pelo menos 6 caracteres.' USING ERRCODE = '22023';
  END IF;

  SELECT id INTO v_user_id FROM auth.users WHERE lower(email) = v_email LIMIT 1;

  IF v_user_id IS NULL THEN
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      gen_random_uuid(), 'authenticated', 'authenticated',
      v_email, crypt(p_senha, gen_salt('bf')),
      now(), now(), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb, false, false
    )
    RETURNING id INTO v_user_id;

    INSERT INTO auth.identities (
      id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at, provider_id
    ) VALUES (
      gen_random_uuid(), v_user_id,
      jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true),
      'email', now(), now(), now(), v_user_id::text
    );
  ELSE
    UPDATE auth.users
    SET encrypted_password = crypt(p_senha, gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    WHERE id = v_user_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_definir_credencial(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_definir_credencial(text, text) TO authenticated;

-- Verificação: deve retornar admin_definir_credencial
SELECT proname FROM pg_proc
WHERE proname = 'admin_definir_credencial';
