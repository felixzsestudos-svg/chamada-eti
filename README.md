# Chamada ETI

[Abrir o diário](https://felixzsestudos-svg.github.io/chamada-eti/)

A página funciona localmente até você conectar o Supabase. A sincronização é manual, por turma e ano. Inclui alunos, notas, faltas acumuladas, comentários, habilidades e comportamento. Contas locais, histórico e configurações ficam no navegador.

## Preparar o banco uma vez

1. O responsável pela escola cria um [projeto Supabase](https://supabase.com/dashboard/new) exclusivo para a escola. Verifique o plano e a autorização da escola antes de usar dados pessoais.
2. Abra **SQL Editor → New query**. Copie [banco.sql](https://github.com/felixzsestudos-svg/chamada-eti/blob/main/banco.sql) inteiro e clique em **Run** uma vez no banco novo.
3. Em **Authentication**, desative o cadastro público e crie uma conta individual em **Users → Add user** para cada professor. Use e-mail confirmado e senha individual. Não reutilize a senha local.
4. No diário, confira o ano em Configurações e o nome exato em Turmas. No SQL Editor execute o exemplo abaixo, trocando o e-mail, o ano e a turma. Repita para cada combinação autorizada. Confira se retorna uma linha.

```sql
insert into public.eti_acesso(usuario,turma)
select id, '2026 | Matutino - 7I' from auth.users
where email = 'professor@example.org'
on conflict do nothing returning turma;
```

5. Em **Connect** ou **Settings → API Keys**, obtenha Project URL e Publishable key (sb_publishable_). Distribua esses dois valores aos professores. Nunca insira senha do banco, chave secreta ou service_role na página ou no GitHub.

## Usar em cada dispositivo

- Entre no diário com a conta local. No primeiro acesso em um navegador novo, o administrador local precisa configurar o perfil e suas turmas. O login local não concede permissão no banco.
- Abra **Nuvem → Configurar Supabase** e informe os dois valores públicos. Entre com o e-mail e senha do Supabase. A lista mostra apenas turmas autorizadas no banco e visíveis no perfil local. O ano inicial pode ser 2025. Confira antes de enviar.
- No primeiro dispositivo, revise os dados, especialmente notas fictícias geradas por versões anteriores. Faça um backup privado e use **Enviar** uma vez para iniciar cada turma.
- Nos demais dispositivos, selecione a turma e use **Receber** antes de editar. Isso substitui a cópia local da turma. Use **Enviar** ao terminar e aguarde a confirmação. Se houver conflito, exporte o backup local antes de receber a versão mais recente e reaplique suas alterações manualmente.
- Use **Desconectar** ao terminar. A sessão da nuvem fica em memória e pode exigir nova conexão. A cópia local permanece no navegador mesmo ao sair. Use somente perfis de navegador exclusivos em dispositivos protegidos. Nunca publique backups no GitHub.
- Para revogar acesso, exclua a linha correspondente de eti_acesso no Table Editor. Isso não apaga cópias já recebidas.

O identificador da turma combina ano e nome. Renomear a turma ou mudar o ano requer nova autorização. O histórico de alterações local não é restaurado ao receber uma turma. Teste primeiro com dados fictícios.
