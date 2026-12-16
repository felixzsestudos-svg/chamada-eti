'use strict';
function modoConta(modo){
  const criar=modo==='criar';
  ui('contaForm').hidden=modo==='local';
  ui('loginForm').hidden=modo!=='local';
  ui('abaEntrar').setAttribute('aria-pressed',modo==='entrar');
  ui('abaCriar').setAttribute('aria-pressed',criar);
  ui('cadastroCampos').hidden=ui('confirmarCampo').hidden=!criar;
  ui('nomeConta').required=ui('confirmarConta').required=criar;
  ui('senhaConta').autocomplete=criar?'new-password':'current-password';
  ui('senhaConta').minLength=criar?8:1;
  ui('senhaConta').placeholder=criar?'Mínimo de 8 caracteres':'Sua senha';
  ui('senhaConta').value=ui('confirmarConta').value=ui('loginPass').value='';
  ui('acaoConta').textContent=criar?'Criar conta':'Entrar';
  ui('avisoConta').textContent='';
}
async function iniciarOnline(c,auth){
  credenciais(c,auth);
  const [admin,permissoes]=await Promise.all([
    requisicao(c,'/rest/v1/rpc/eti_admin',{}),
    requisicao(c,'/rest/v1/eti_acesso?select=turma')
  ]);
  c.turmas=permissoes.map(p=>p.turma).sort();
  if(!c.turmas.length) throw Error('Cadastro recebido. Aguarde a liberação das turmas pela administração da escola.');
  const ano=c.turmas[0].split(' | ')[0];
  const nomes=c.turmas.filter(t=>t.startsWith(ano+' | ')).map(t=>t.slice(ano.length+3));
  const nome=String(auth.user.user_metadata?.nome||auth.user.email.split('@')[0]).replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,80)||'Usuário';
  STORAGE_KEY='eti_conta_'+auth.user.id+'_'+ano;
  const cache=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
  state=cache||structuredClone(estadoInicial);
  state.config.ano=ano;
  state.usuarios=[{id:1,login:auth.user.email,nome,role:admin?'admin':'professor'}];
  let max=Math.max(0,...state.turmas.map(t=>t.id));
  state.turmas=nomes.map(nome=>({...state.turmas.find(t=>t.nome===nome),nome,professorId:1}))
    .map(t=>({...t,id:t.id||++max}));
  const ids=new Set(state.turmas.map(t=>t.id));
  state.alunos=state.alunos.filter(a=>ids.has(a.turmaId));
  const alunos=new Set(state.alunos.map(a=>a.id));
  state.notas=state.notas.filter(n=>alunos.has(n.alunoId));
  state.historico=state.historico.filter(h=>alunos.has(h.alunoId));
  garantir();
  sessao={userId:1,online:true};
  contaDb=c;
  ui('conexao').hidden=true;
  ui('acoesDb').hidden=false;
  ui('sairDb').textContent='Sair da conta';
  ui('config').querySelector('#cfgAno').disabled=true;
  ui('contaForm').reset();
  await entrarNoApp();
  listarTurmasDb();
  agendar(0);
}
ui('contaForm').onsubmit=async e=>{
  e.preventDefault();
  const criar=!ui('cadastroCampos').hidden;
  const email=ui('emailConta').value.trim();
  const password=ui('senhaConta').value;
  const aviso=ui('avisoConta');
  const c={url:PROJETO_URL,key:PROJETO_CHAVE};
  aviso.style.color='#a32e32';
  aviso.textContent='';
  if(criar && (!ui('nomeConta').value.trim()||password!==ui('confirmarConta').value)){
    aviso.textContent='Informe seu nome e confira se as senhas são iguais.';return;
  }
  const box=ui('contaForm').parentElement;
  box.inert=true;
  ui('acaoConta').textContent='Aguarde…';
  try{
    const body={email,password};
    if(criar) body.data={nome:ui('nomeConta').value.trim(),pedido:ui('perfilConta').value};
    const rota=criar?'/signup':'/token?grant_type=password';
    const resposta=await fetch(c.url+'/auth/v1'+rota,{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
    const auth=await resposta.json();
    if(!resposta.ok){
      if(auth.error_code==='email_not_confirmed') throw Error('Confirme o e-mail antes de entrar.');
      if(resposta.status===429) throw Error('Muitas tentativas. Aguarde alguns minutos.');
      throw Error(criar?'Cadastro indisponível. Confira o e-mail e a senha ou peça ao administrador que confira o envio de e-mails no Supabase.':'Confira o e-mail e a senha da nuvem.');
    }
    if(criar){
      modoConta('entrar');
      aviso.style.color='#14644b';
      aviso.textContent='Confira seu e-mail e confirme o cadastro. Depois, aguarde a aprovação da escola e entre nesta página.';
    }else await iniciarOnline(c,auth);
  }catch(err){
    aviso.textContent=err instanceof TypeError?'Falha na conexão. Tente novamente.':err.message;
  }finally{
    box.inert=false;
    ui('acaoConta').textContent=ui('cadastroCampos').hidden?'Entrar':'Criar conta';
  }
};
async function painelContas(){
  const area=ui('usuariosArea');
  area.textContent='Consultando contas…';
  try{
    const lista=await requisicao(contaDb,'/rest/v1/rpc/eti_usuarios',{});
    area.innerHTML='<div class="card"><h2>Contas da escola</h2><p>Confira a identidade antes de liberar o acesso. Administradores podem gerenciar contas e todas as suas turmas.</p><button class="btn" onclick="painelContas()">Atualizar</button></div>';
    if(!lista.length) area.append('Nenhuma outra conta com e-mail confirmado.');
    for(const u of lista){
      const card=document.createElement('div');
      card.className='card';
      card.innerHTML='<h2></h2><p></p><label>Perfil <select><option value="bloqueado">Sem acesso</option><option value="professor">Professor</option><option value="admin">Administrador</option></select></label><fieldset style="margin:12px 0;padding:12px;max-height:240px;overflow:auto"><legend>Turmas autorizadas</legend></fieldset><button class="btn">Salvar acesso</button><span role="status"></span>';
      card.querySelector('h2').textContent=[u.nome,u.email].filter(Boolean).join(' · ');
      card.querySelector('p').textContent='Perfil solicitado — '+(u.pedido==='admin'?'Administrador':'Professor');
      const select=card.querySelector('select'), grupo=card.querySelector('fieldset');
      select.value=u.adm?'admin':u.turmas.length?'professor':'bloqueado';
      select.onchange=()=>grupo.hidden=select.value!=='professor';
      select.onchange();
      for(const turma of contaDb.turmas){
        const label=document.createElement('label'), campo=document.createElement('input');
        label.style.display='block';
        campo.type='checkbox';campo.value=turma;campo.checked=u.turmas.includes(turma);
        label.append(campo,' '+turma);grupo.append(label);
      }
      const btn=card.querySelector('button'), msg=card.querySelector('span');
      btn.onclick=async()=>{
        const selecionadas=[...grupo.querySelectorAll(':checked')].map(x=>x.value);
        if(select.value==='professor'&&!selecionadas.length){msg.textContent=' Selecione as turmas.';return;}
        if(!confirm('Salvar '+select.selectedOptions[0].text+' para '+u.email+'?')) return;
        btn.disabled=true;
        try{
          await requisicao(contaDb,'/rest/v1/rpc/eti_autorizar',{alvo:u.uid,perfil:select.value,selecionadas});
          msg.textContent=' Salvo. Peça que a pessoa entre novamente.';
        }catch(e){msg.textContent=e.message;}
        finally{btn.disabled=false;}
      };
      area.append(card);
    }
  }catch(e){area.textContent=e.message;}
}
