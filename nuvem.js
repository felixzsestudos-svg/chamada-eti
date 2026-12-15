'use strict';
const ui = id => document.getElementById(id);
let contaDb;
const turmaChave = t => state.config.ano + ' | ' + t.nome;
function abrirNuvem(){
  if(!sessao) return;
  ui('urlDb').value=localStorage.etiUrl||'https://ijctspglatrqgzuodcfz.supabase.co';
  ui('chaveDb').value=localStorage.etiChave||'sb_publishable_rPG1rGl0DdDLV21Yri9Lww_pWzZDOdt';
  ui('projeto').open=false;
  if(contaDb) listarTurmasDb();
  ui('nuvem').showModal();
}
function sairNuvem(){
  contaDb=null;
  ui('senhaDb').value=ui('emailDb').value=ui('resultadoDb').textContent='';
  ui('turmaDb').replaceChildren();
  ui('conexao').hidden=false;
  ui('acoesDb').hidden=true;
  setSyncBadge('local','☁ Nuvem');
}
function listarTurmasDb(){
  const select=ui('turmaDb');
  select.replaceChildren();
  for(const t of turmasVisiveis()){
    const nome=turmaChave(t);
    if(contaDb.turmas.includes(nome)) select.add(new Option(nome,t.id));
  }
  ui('resultadoDb').textContent=select.length?'Conectado. As alterações ficam locais até você enviar.':'Nenhuma turma liberada para este ano e usuário.';
}
async function requisicao(c,rota,body){
  const headers={apikey:c.key,'Content-Type':'application/json'};
  if(c.token) headers.Authorization='Bearer '+c.token;
  const r=await fetch(c.url+rota,{headers,method:body?'POST':'GET',body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!r.ok){
    if(r.status===401) sairNuvem();
    throw Error('Acesso recusado ou configuração incompleta. Confira a conta, as permissões e o banco.');
  }
  return r.json();
}
async function conectarDb(){
  const url=ui('urlDb').value.trim().replace(/\/$/,'');
  const key=ui('chaveDb').value.trim();
  if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key))
    throw Error('Informe a URL do Supabase e a chave sb_publishable_ do projeto.');
  const c={url,key};
  const password=ui('senhaDb').value;
  ui('senhaDb').value='';
  const auth=await requisicao(c,'/auth/v1/token?grant_type=password',{email:ui('emailDb').value.trim(),password});
  c.token=auth.access_token;
  c.turmas=(await requisicao(c,'/rest/v1/eti_acesso?select=turma')).map(a=>a.turma);
  localStorage.etiUrl=url;
  localStorage.etiChave=key;
  contaDb=c;
  ui('conexao').hidden=true;
  ui('acoesDb').hidden=false;
  setSyncBadge('online','☁ Manual');
  listarTurmasDb();
}
// Reconstruir somente campos escolares, inclusive ao ler dados de outro dispositivo.
function diario(linhas){
  function texto(x){
    if(typeof x!=='string'||/[<>"`\\]/.test(x)) throw Error('Revise os campos de texto. Há caracteres incompatíveis com a exibição.');
    return x;
  }
  function numero(x,max=10){
    if(x==null||x==='') return null;
    if(!Number.isFinite(x)||x<0||x>max) throw Error('Nota ou falta inválida.');
    return x;
  }
  const bimestres=(obj,fn)=>Object.fromEntries(BIMESTRES.map(b=>[b,fn(obj[b])]));
  return linhas.map(a=>({
    nome:texto(a.nome),
    comentarios:bimestres(a.comentarios,x=>texto(x??'')),
    notas:a.notas.map(n=>({
      disciplina:texto(n.disciplina),...bimestres(n,numero),faltas:numero(n.faltas,200)??0,
      comportamento:numero(n.comportamento),habilidade:texto(n.habilidade??'')
    }))
  }));
}
function pacote(t){
  return diario(state.alunos.filter(a=>a.turmaId===t.id).map(a=>({
    ...a,notas:state.notas.filter(n=>n.alunoId===a.id)
  })));
}
function substituir(t,linhas,origem,versao){
  const antigos=new Set(state.alunos.filter(a=>a.turmaId===t.id).map(a=>a.id));
  const alunos=state.alunos.filter(a=>!antigos.has(a.id));
  const notas=state.notas.filter(n=>!antigos.has(n.alunoId));
  let id=Math.max(0,...state.alunos.map(a=>a.id));
  for(const a of linhas){
    alunos.push({id:++id,turmaId:t.id,nome:a.nome,comentarios:a.comentarios});
    for(const n of a.notas) notas.push({...n,alunoId:id});
  }
  const turmas=state.turmas.map(x=>x===t?{...t,origem,versao}:x);
  localStorage.setItem(STORAGE_KEY,JSON.stringify({...state,alunos,notas,turmas}));
  alunosSelecionados.clear();
  aplicarEstadoRemoto({alunos,notas,turmas});
}
async function sincronizar(enviar){
  const c=contaDb;
  const t=turmasVisiveis().find(x=>x.id===Number(ui('turmaDb').value));
  if(!t||!c) throw Error('Selecione uma turma autorizada.');
  const nome=turmaChave(t), origem=c.url+'#'+nome;
  const inicial=localStorage.getItem(STORAGE_KEY);
  if(enviar){
    const dados=pacote(t);
    if(!confirm('Enviar '+dados.length+' alunos de '+nome+'? Confira as notas e remova dados fictícios antes de enviar.')) return;
    const v=await requisicao(c,'/rest/v1/rpc/eti_salvar',{
      p_turma:nome,p_versao:t.origem===origem?t.versao:0,p_dados:dados
    });
    if(!v) throw Error('Já existe outra versão. Nada foi enviado. Exporte um backup local antes de receber e conciliar as alterações.');
    t.origem=origem;
    t.versao=v;
    if(localStorage.getItem(STORAGE_KEY)===inicial) localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
    ui('resultadoDb').textContent='Envio concluído. Versão '+v+'.';
  }else{
    const [r]=await requisicao(c,'/rest/v1/eti_diario?select=versao,dados&turma=eq.'+encodeURIComponent(nome));
    if(!r) throw Error('Sem dados disponíveis. Confira a permissão ou faça o primeiro envio.');
    const dados=diario(r.dados);
    if(inicial!==localStorage.getItem(STORAGE_KEY)) throw Error('Os dados locais mudaram. Reabra a página.');
    if(!confirm('Substituir a lista, notas e faltas locais de '+nome+' por '+dados.length+' alunos da versão '+r.versao+'? Alterações não enviadas serão perdidas. Cancele para exportar um backup.')) return;
    substituir(t,dados,origem,r.versao);
    ui('resultadoDb').textContent='Turma recebida. Versão '+r.versao+'.';
  }
}
for(const [id,fn] of Object.entries({entrarDb:conectarDb,receberDb:()=>sincronizar(false),enviarDb:()=>sincronizar(true),sairDb:sairNuvem})){
  ui(id).onclick=async()=>{
    const d=ui('nuvem');
    d.inert=true;
    d.oncancel=e=>e.preventDefault();
    ui('resultadoDb').textContent='';
    try{await fn();}
    catch(e){ui('resultadoDb').textContent=e instanceof TypeError?'Verifique a conexão e o formato dos dados.':e.message;}
    finally{d.inert=false;d.oncancel=null;}
  };
}
