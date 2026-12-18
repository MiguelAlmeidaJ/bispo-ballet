# Bispo Ballet

Site da escola, área do aluno e gestão. A aplicação usa Next.js App Router, TypeScript, Sass e Lucide no frontend, NestJS e Prisma na API e MySQL ou MariaDB no banco. O `index.html` original continua disponível como referência de conteúdo e layout.

## Executar localmente

Use Node.js 22.12+ ou 24 LTS e npm. No PowerShell, use `npm.cmd` se a política de execução de scripts bloquear `npm`.

```powershell
npm.cmd ci
Copy-Item apps/api/.env.example apps/api/.env
npm.cmd run db:up
npm.cmd run db:migrate
```

Em `apps/api/.env`, preencha `ADMIN_EMAIL` e `ADMIN_PASSWORD` com o e-mail e uma senha própria de 12 a 128 caracteres. Em seguida, execute:

```powershell
npm.cmd run db:seed
npm.cmd run dev
```

- Site em [localhost:3000](http://localhost:3000).
- Gestão em [localhost:3000/entrar/gestao](http://localhost:3000/entrar/gestao).
- Portal em [localhost:3000/entrar](http://localhost:3000/entrar).
- Saúde da API em [localhost:3001/api/health](http://localhost:3001/api/health).

O Compose inicia MariaDB 10.11 na porta local `3307` para conviver com uma eventual instalação do XAMPP na porta `3306`. O volume `mysql_data` mantém os registros após reiniciar o contêiner. O seed inicial carrega as turmas, os horários, os valores do esboço e as contas financeiras e preserva cadastros que já existem.

## Conectar ao servidor XAMPP

O módulo rotulado **MySQL** no painel do XAMPP pode executar MariaDB. A API usa a mesma configuração Prisma nos dois motores. [Documentação do XAMPP](https://www.apachefriends.org/faq_windows.html) · [Conector MySQL do Prisma](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/mysql)

1. Inicie o serviço **MySQL** no XAMPP. Crie um banco dedicado chamado `bispo_ballet` com codificação `utf8mb4` e collation `utf8mb4_unicode_ci`. Crie um usuário dedicado com permissões nesse banco para as migrações e para a API.
2. Em `apps/api/.env`, configure `DATABASE_URL`. Quando a API estiver na mesma máquina do XAMPP, o formato é `mysql://bispo:SENHA@127.0.0.1:3306/bispo_ballet`. Codifique caracteres especiais da senha para URL. Se o servidor for outro, use o endereço interno acessível à API e a porta configurada nele.
3. Execute `npm.cmd run db:migrate`. Em banco novo, execute `npm.cmd run db:seed` para criar o catálogo e a gestão. Para trazer dados do PostgreSQL, faça a transferência abaixo antes do seed.

Com o XAMPP, pule `db:up`. O Next e o Nest continuam rodando em Node.js. Para fotos de até 5 MB, mantenha `max_allowed_packet` do banco em pelo menos 16 MB.

## Transferir dados do PostgreSQL

1. Faça backup da origem e pause as gravações para manter os dados do momento da troca. A origem precisa estar com as migrações PostgreSQL aplicadas. O Compose preserva o serviço antigo no perfil `legacy-postgres`.
2. Aplique as migrações MySQL num banco vazio, sem rodar o seed.
3. Defina `POSTGRES_SOURCE_URL` com a conexão antiga e deixe `DATABASE_URL` apontando para o destino MySQL. Execute `npm.cmd run db:import-postgres`.
4. Confira as contagens exibidas, reinicie a API com a URL nova e teste o login e os dados. As sessões e links de recuperação antigos expiram na troca.

O importador preserva os cadastros, senhas com hash, contratos, fotos e históricos. Ele lê a origem em modo somente leitura e reverte a gravação no destino em caso de falha. As migrações SQL antigas ficam arquivadas em `apps/api/prisma/postgresql-migrations`.

## Fluxo de matrícula

1. Na gestão, abra **Configurações**, confira o ano letivo e as tarifas, informe as cláusulas e as instruções de pagamento e abra as matrículas.
2. No site, preencha a pré-matrícula, selecione a turma e confira o contrato. O responsável escolhe a senha e assina com o nome completo. A API grava o texto assinado e seu SHA-256.
3. Na gestão, abra **Matrículas do site**, registre o pagamento recebido e confirme a matrícula. A reserva sem pagamento dura três dias. As mensalidades aparecem no portal após a confirmação.
4. A família entra com CPF ou e-mail para consultar aulas, frequência, avaliações, recordações, cobranças, contratos e avisos.

A baixa financeira é manual. As instruções de pagamento são configuradas pela escola. Fotos JPEG, PNG e WebP de até 5 MB são armazenadas no banco e servidas somente à gestão e às famílias selecionadas.

### Operação da secretaria

- Em **Área do aluno → Matrículas**, a família pode cadastrar outro aluno no mesmo CPF ou fazer a rematrícula de um aluno existente. Os contratos ficam disponíveis por ano em **Contrato**.
- Em **Gestão → Matrículas**, cancelar uma matrícula confirmada desativa sua participação e cancela mensalidades em aberto com vencimento a partir da data efetiva. Pagamentos registrados e parcelas anteriores são preservados. A data efetiva pode ser hoje ou uma data anterior.
- Em **Financeiro**, a gestão pode corrigir lançamentos em aberto, cancelar mensalidades em aberto e estornar baixas informando o motivo. O estorno corrige o registro e o saldo interno. Reembolsos bancários são tratados com o provedor de pagamento. As correções aparecem em **Histórico**.
- Em **Gestão → Alunos**, a secretaria pode gerar um link de recuperação depois de verificar a identidade do responsável. O link vale por 30 minutos, funciona uma vez e a troca de senha encerra as sessões anteriores. A família pode atualizar WhatsApp e endereço em **Minha conta**.

## Estrutura

| Caminho                   | Responsabilidade                                          |
| ------------------------- | --------------------------------------------------------- |
| `apps/web/src/app`        | Rotas, layouts e renderização no servidor                 |
| `apps/web/src/features`   | Formulários, portal e páginas da gestão                   |
| `apps/web/src/styles`     | Estilos Sass e identidade visual                          |
| `apps/api/src/auth`       | Identidade, papéis e sessões por cookie                   |
| `apps/api/src/enrollment` | Catálogo, reserva de vagas e contratos                    |
| `apps/api/src/school`     | Alunos, turmas, chamada, avaliações, recordações e avisos |
| `apps/api/src/finance`    | Cobranças, contas, baixas e lançamentos                   |
| `apps/api/prisma`         | Schema, migrações e seed                                  |

O frontend encaminha `/api` para o Nest. Para mudar o endereço interno do Nest, defina `API_ORIGIN` em `apps/web/.env.local` antes de executar o frontend. Configure `WEB_ORIGIN` na API com a origem pública exata do frontend e use `COOKIE_SECURE=true` quando servir por HTTPS.

## Verificações

```powershell
npm.cmd run lint
npm.cmd run format:check
npm.cmd run build
npm.cmd run test:operations
```

O teste de operações cria e remove um banco isolado no MySQL ou MariaDB local. Rode `npm.cmd run db:up` antes de testar com o Compose. Para usar o XAMPP ou outra instalação local, configure `BISPO_TEST_DATABASE_URL` com um usuário de teste que possa criar e remover bancos. O teste executa o Nest em outra porta.

## Publicação e restauração

1. Configure os segredos e a URL do MySQL no ambiente de produção. Defina `WEB_ORIGIN` como o endereço HTTPS público exato e `COOKIE_SECURE=true`. Defina `API_ORIGIN` com a URL interna do Nest antes de compilar o Next.
2. Em uma instalação existente, faça um backup antes de aplicar migrações. Execute `npm ci`, `npm run db:migrate` e `npm run build`. Faça o seed com o primeiro administrador em uma instalação nova.
3. Execute `npm run start -w @bispo/api` e `npm run start -w @bispo/web -- --hostname 127.0.0.1` sob um gerenciador de processos. Publique o Next por um proxy reverso com HTTPS. Mantenha as portas do Nest e do MySQL no acesso interno. [Guia de hospedagem do Next.js](https://nextjs.org/docs/app/guides/self-hosting)
4. Monitore `/api/health`, confira os logs do Next e do Nest e teste o login, o envio de matrícula, a baixa e os downloads privados no domínio escolhido. Conclua o piloto antes de abrir matrículas para todas as famílias.

Com o MariaDB do Compose, crie um backup e valide a restauração em uma base descartável.

```powershell
npm.cmd run db:backup -- --output C:\Backups\BispoBallet --verify
```

No XAMPP, use a exportação SQL do phpMyAdmin ou o `mysqldump.exe` da instalação com `--single-transaction --hex-blob`. Importe o arquivo em um banco vazio e valide a aplicação antes de trocar a conexão. Guarde o backup em local de acesso restrito, fora do servidor do banco.
