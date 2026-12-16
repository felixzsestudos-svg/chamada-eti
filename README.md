# Chamada ETI

[Abrir o diário](https://felixzsestudos-svg.github.io/chamada-eti/)

A página funciona localmente até você conectar o Supabase. A sincronização é automática para todas as turmas autorizadas e visíveis no ano selecionado. Inclui alunos, notas, faltas acumuladas, comentários, habilidades e comportamento. Contas locais, histórico e configurações ficam no navegador.

## Preparar um novo banco (somente para outra instalação)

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
- Antes da primeira conexão, confira o ano nas Configurações, faça um backup privado e revise os registros locais. Versões antigas podiam gerar notas fictícias.
- Em cada navegador, abra **Nuvem** e entre com sua conta do Supabase. O projeto já está configurado no site. Reconecte após recarregar a página. Em uma turma sem cópia na nuvem, os dados locais são enviados automaticamente. Uma turma local vazia recebe os registros disponíveis.
- Ao editar um campo, saia dele para concluir. O envio começa após uma breve pausa. A página consulta versões a cada cinco segundos enquanto conectada e adia a atualização da tela se estiver preenchendo um campo. Aguarde **Sincronizado** antes de fechar. A conexão é retomada após falhas temporárias.
- Se aparecer **Verificar**, abra o botão da nuvem. Se houver conflito, guarde o backup local, selecione a turma indicada, escolha **Substituir pela versão da nuvem** e reaplique suas alterações. A substituição descarta as edições locais dessa turma.
- Use **Desconectar** ao terminar. A sessão da nuvem fica em memória e pode exigir nova conexão. A cópia local permanece no navegador mesmo ao sair. Use somente perfis de navegador exclusivos em dispositivos protegidos. Nunca publique backups no GitHub.
- Para revogar acesso, exclua a linha correspondente de eti_acesso no Table Editor. Isso não apaga cópias já recebidas.

O identificador da turma combina ano e nome. Renomear a turma ou mudar o ano requer nova autorização. O histórico de alterações local não é restaurado ao receber uma turma. Teste primeiro com dados fictícios.
