# Sincronização Firebird → Supabase — versão executável

Projeto separado da pasta `sincronizacao/`. O código original **não é alterado** por este projeto.

## Estrutura

```
sincronizacao-desktop/
├── src/                  # cópia do serviço atual
│   └── assets/           # cópia do logotipo do painel para o executável
├── package.json          # dependências + script de build
├── README.md
└── dist/
    ├── Sincronizacao.exe # executável (Node 22 embutido)
    ├── .env              # configuração lida ao lado do executável
    └── LEIA-ME.txt
```

## Requisitos no computador do cliente

- Windows 10/11 x64.
- Driver ODBC do Firebird instalado (o serviço consulta via PowerShell 32-bit em `SysWOW64`).
- Firebird rodando e arquivo `.gdb` acessível.
- Internet para acessar o Supabase.
- Node.js **não é necessário** para executar o `.exe`.

## Gerar o executável

```bash
cd sincronizacao-desktop
npm install
npm run build
```

Saída: `dist/Sincronizacao.exe` (target `node22-win-x64`), com o mesmo logotipo azul do painel aplicado como ícone do Windows.

## Executar

1. Mantenha `Sincronizacao.exe` e `.env` **na mesma pasta**.
2. Execute o `Sincronizacao.exe` (abre uma janela de console com os logs).
3. Ao terminar a sincronização, o programa encerra sozinho.

Ao iniciar, o programa testa as conexões, executa a sincronização completa e finaliza. Não há agendamento nem interface web.

## Atualização automática

Ao iniciar, o executável consulta o último GitHub Release deste repositório. Se houver uma versão mais recente, baixa somente `Sincronizacao.exe`, valida o SHA-256 publicado nas notas do Release, substitui o executável e inicia a nova versão. A sincronização de negócio só começa depois dessa verificação.

O mecanismo exige uma conexão com a internet e permissão de escrita na pasta do executável. Se a consulta, o download ou a validação falhar, a versão instalada continua em execução. A troca é feita por um processo auxiliar do Windows após o encerramento do executável atual; a nova instância ignora a checagem uma única vez para não entrar em loop.

Para publicar uma versão, atualize a versão em `package.json` e `package-lock.json` e envie uma tag correspondente, por exemplo `v1.0.3`. O GitHub Actions compila o executável com o ícone e cria o Release com apenas `Sincronizacao.exe` como asset; o SHA-256 fica no texto do Release.

As versões até `1.0.2` não conseguem ler a versão instalada corretamente e, por isso, não atualizam automaticamente. Instale o `Sincronizacao.exe` da versão `1.0.3` manualmente uma vez; as versões seguintes poderão ser aplicadas pelo atualizador automático.

## Configuração

O `.env` é lido do diretório do executável, com as mesmas variáveis do serviço original:

```env
FIREBIRD_HOST=localhost
FIREBIRD_PORT=3050
FIREBIRD_DATABASE=C:\caminho\para\RESSURREICAO.GDB
FIREBIRD_USER=SYSDBA
FIREBIRD_PASSWORD=...
SUPABASE_URL=...
SUPABASE_KEY=...
SYNC_BATCH_SIZE=100

# Trava de segurança: true bloqueia qualquer sincronização; false libera.
# Sem a variável, assume true.
DEVELOPMENT=true
```

> `API_PORT` e `SYNC_INTERVAL` não são mais usados: a execução é única e o programa encerra ao final.

> **Importante:** com `DEVELOPMENT=true` o executável testa as conexões e encerra
> sem sincronizar. Use `DEVELOPMENT=false` somente na máquina de produção, com o Firebird real.

O `.env` contém credenciais — não compartilhe a pasta `dist/`.

## Agendar execução no Windows

1. Abra `taskschd.msc`.
2. Crie uma tarefa com:
   - **Geral:** "Executar estando o usuário conectado ou não".
   - **Gatilho:** diariamente no horário desejado (ou "Ao iniciar o sistema").
   - **Ação:** iniciar `C:\...\sincronizacao-desktop\dist\Sincronizacao.exe`.
   - **Iniciar em:** `C:\...\sincronizacao-desktop\dist`.
3. Cada execução faz uma sincronização completa e encerra sozinha.

## Atualizar manualmente

Para instalação inicial ou recuperação, aguarde a execução terminar e substitua o `Sincronizacao.exe`. Mantenha o `.env` existente.

## Observações

- O executável não é assinado; o Windows SmartScreen/antivírus pode exibir aviso. Para distribuição, considere assinatura de código.
- O log é exibido no console; para arquivo, redirecione a saída na Ação do Agendador de Tarefas.
- O `.exe` foi validado com: execução única, leitura do `.env` e conexão Firebird via ODBC.
