# Chamada ETI

[Abrir o diário](https://felixzsestudos-svg.github.io/chamada-eti/)

## Acesso

- Em qualquer dispositivo, use **Entrar** com o e-mail e a senha da nuvem. O diário conecta as turmas autorizadas automaticamente. Ao recarregar a página, entre novamente.
- Em **Criar conta**, informe seu nome, e-mail, senha e o perfil solicitado. Professores aguardam a aprovação da escola sem receber e-mail. Para o perfil de administrador, confirme também o e-mail. A solicitação não dá acesso aos dados.
- Em **Usuários**, o administrador verifica a identidade do solicitante por um canal conhecido da escola. Para professores pendentes, marque as turmas e clique em **Aprovar cadastro**. Para contas existentes, escolha Professor e marque as turmas ou selecione Administrador para compartilhar a gestão e o acesso às turmas. Clique em **Salvar acesso**. A pessoa precisa entrar novamente. Para revogar a autorização, escolha **Sem acesso**.
- O botão **Acessar cadastro antigo deste dispositivo** só aparece quando há dados locais anteriores. Para transferi-los, entre pelo cadastro antigo, faça um backup privado, confira o ano, as turmas e eventuais notas fictícias. Use **Nuvem** com a conta autorizada e aguarde a sincronização antes de sair.

## Sincronização

Alunos, notas, faltas, comentários, habilidades e comportamento são compartilhados por turma. Histórico e configurações ficam no navegador. Termine a edição saindo do campo e aguarde **Sincronizado** antes de sair. A página verifica novas versões a cada cinco segundos e adia a atualização enquanto você preenche campos.

Se aparecer **Verificar**, abra o botão da nuvem. Em caso de conflito, exporte um backup privado, escolha a turma e substitua pela versão da nuvem. A substituição descarta as alterações locais daquela turma. Reaplique as edições necessárias.

Use perfis de navegador individuais em dispositivos protegidos. As cópias locais permanecem após sair ou revogar acesso. Nunca publique backups no GitHub.

## Administração técnica

O projeto atual já tem as tabelas e funções. Para uma instalação independente, execute banco.sql e depois perfis.sql e aprovacoes.sql uma única vez em um projeto novo. Configure a URL e a chave publicável em nuvem.js. Use apenas a chave publicável no cliente. Para o administrador inicial, crie o usuário confirmado no painel Authentication, insira seu UUID em eti_privado.administradores e cadastre suas permissões em public.eti_acesso com nomes no formato `2026 | Matutino - 7I`.

Publique a função cadastro-professor em supabase/functions com verificação interna de autorização. Ela aceita pedidos públicos, usa o serviço Auth no servidor e valida o perfil administrativo e as turmas antes de confirmar um pedido.

Para solicitações de administrador, habilite cadastro por e-mail com confirmação e configure a URL do site em Authentication → URL Configuration. Configure [SMTP próprio](https://supabase.com/docs/guides/auth/auth-smtp) para enviar confirmações a pessoas de fora da equipe do projeto. O serviço padrão do Supabase restringe os destinatários. Quando necessário, o responsável pelo projeto pode criar contas pelo painel Authentication → Users, verificar a identidade e liberar as turmas em Usuários.

## Tabelas para impressão

Em **Tabelas**, escolha o ano escolar, a turma, o grupo e o modelo. As listas usam os estudantes do cadastro atual em ordem alfabética. Os nomes e registros da planilha original não fazem parte do site. Os 16 modelos ficam divididos entre Diário, Assinaturas, Avaliações, 9º ano e Interclasse. O grupo do 9º ano aparece apenas nas turmas desse ano.

Os campos de frequência e notas servem para anotações independentes. Clique nos cabeçalhos numerados para escrever datas ou títulos. Os valores das fichas não mudam as notas nem o total de faltas em Lançamentos. A ficha da malharia registra remessas por turma. Em turmas vazias, a impressão oferece linhas em branco.

Use **Imprimir / PDF** para gerar uma ficha A4. Aguarde a indicação de sincronização antes de sair. As fichas ficam disponíveis a quem tem acesso à turma. Use dados financeiros e pessoais somente quando autorizados pela escola.

Em uma nova instalação, após perfis.sql, execute novas_turmas.sql para permitir que administradores registrem novas turmas na nuvem. O professor recebe acesso quando o administrador libera a turma em Usuários.
