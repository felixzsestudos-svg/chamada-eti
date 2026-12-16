'use strict';
const ui = id => document.getElementById(id);
const PROJETO_URL='https://ijctspglatrqgzuodcfz.supabase.co';
const PROJETO_CHAVE='sb_publishable_rPG1rGl0DdDLV21Yri9Lww_pWzZDOdt';
let contaDb;
const turmaChave = t => state.config.ano + ' | ' + t.nome;
function abrirNuvem(){
  if(!sessao) return;
  ui('urlDb').value=localStorage.etiUrl||PROJETO_URL;
  ui('chaveDb').value=localStorage.etiChave||PROJETO_CHAVE;
  ui('projeto').open=false;
  if(contaDb) listarTurmasDb();
  ui('nuvem').showModal();
}
function sairNuvem(){
  if(sessao?.online){location.reload();return;}
  clearTimeout(timerDb);
  contaDb=null;
  ui('autoDb').textContent='';
  ui('senhaDb').value=ui('emailDb').value=ui('resultadoDb').textContent='';
  ui('turmaDb').replaceChildren();
  ui('conexao').hidden=false;
  ui('acoesDb').hidden=true;
  setSyncBadge('local','☁ Nuvem');
}
function listarTurmasDb(){
  const select=ui('turmaDb');
  const anterior=select.value;
  select.replaceChildren();
  for(const t of turmasVisiveis()){
    const nome=turmaChave(t);
    if(contaDb.turmas.includes(nome)) select.add(new Option(nome,t.id));
  }
  if([...select.options].some(o=>o.value===anterior)) select.value=anterior;
  ui('resultadoDb').textContent=select.length?'':'Nenhuma turma liberada para este ano e usuário.';
}
async function requisicao(c,rota,body){
  const headers={apikey:c.key,'Content-Type':'application/json'};
  if(c.token) headers.Authorization='Bearer '+c.token;
  const r=await fetch(c.url+rota,{headers,method:body?'POST':'GET',body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!r.ok){
    if(r.status===401 && contaDb===c) sairNuvem();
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
  credenciais(c,auth);
  c.turmas=(await requisicao(c,'/rest/v1/eti_acesso?select=turma')).map(a=>a.turma);
  localStorage.etiUrl=url;
  localStorage.etiChave=key;
  contaDb=c;
  ui('receberDb').disabled=false;
  ui('conexao').hidden=true;
  ui('acoesDb').hidden=false;
  agendar(0);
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
  // As fichas de turma ficam separadas dos registros individuais.
  function fichas(obj){
    const itens=Object.entries(obj||{}).filter(([k,v])=>
      /^[a-z]+_[0-9]+_[0-9]+$/.test(k)&&typeof v==='string'&&v.length<=500&&v);
    return itens.length?{fichas:Object.fromEntries(itens.sort(([a],[b])=>a.localeCompare(b,'en')))}:{};
  }
  return linhas.map(a=>a.tipo==='turma'?{tipo:'turma',...fichas(a.fichas)}:({
    ...fichas(a.fichas),
    nome:texto(a.nome),
    comentarios:bimestres(a.comentarios,x=>texto(x??'')),
    notas:a.notas.map(n=>({
      disciplina:texto(n.disciplina),...bimestres(n,numero),faltas:numero(n.faltas,200)??0,
      comportamento:numero(n.comportamento),habilidade:texto(n.habilidade??'')
    }))
  }));
}
function pacote(t){
  const linhas=state.alunos.filter(a=>a.turmaId===t.id).map(a=>({
    ...a,notas:state.notas.filter(n=>n.alunoId===a.id)
  }));
  if(Object.values(t.fichas||{}).some(Boolean)) linhas.push({tipo:'turma',fichas:t.fichas});
  return diario(linhas);
}
function substituir(t,linhas,origem,versao,resumo){
  const antigos=new Set(state.alunos.filter(a=>a.turmaId===t.id).map(a=>a.id));
  const alunos=state.alunos.filter(a=>!antigos.has(a.id));
  const notas=state.notas.filter(n=>!antigos.has(n.alunoId));
  let id=Math.max(0,...state.alunos.map(a=>a.id));
  const originais=state.alunos.filter(a=>antigos.has(a.id));
  const usados=new Set();
  for(const a of linhas){
    if(a.tipo==="turma") continue;
    const anterior=originais.find(x=>x.nome===a.nome&&!usados.has(x.id));
    const novo=anterior?.id??++id;
    usados.add(novo);
    alunos.push({id:novo,turmaId:t.id,nome:a.nome,comentarios:a.comentarios,fichas:a.fichas});
    for(const n of a.notas) notas.push({...n,alunoId:novo});
  }
  const turmas=state.turmas.map(x=>x===t?{...t,origem,versao,resumo,fichas:linhas.find(a=>a.tipo==='turma')?.fichas}:x);
  localStorage.setItem(STORAGE_KEY,JSON.stringify({...state,alunos,notas,turmas}));
  alunosSelecionados.clear();
  aplicarEstadoRemoto({alunos,notas,turmas});
}
let timerDb;
function credenciais(c,auth){
  c.token=auth.access_token;
  c.refresh=auth.refresh_token;
  c.renovar=Date.now()+((auth.expires_in||3600)-90)*1000;
}
async function resumoDb(dados){
  const bytes=new TextEncoder().encode(JSON.stringify(dados));
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))));
}
function agendar(ms=900){
  const c=contaDb;
  if(!c) return;
  clearTimeout(timerDb);
  if(ms<5000) setSyncBadge('syncing','☁ Sincronizando');
  timerDb=setTimeout(()=>ciclo(c),ms);
}
window.__salvarHook=()=>{
  if(!contaDb) return;
  contaDb.alterado=true;
  agendar();
};
function emEdicao(){
  return document.activeElement?.matches('input,textarea,[contenteditable=true]') &&
    !ui('nuvem').contains(document.activeElement);
}
async function ciclo(c,forcarId=null){
  if(!c||c!==contaDb||c.ocupado) return;
  c.ocupado=true;
  c.alterado=false;
  ui('receberDb').disabled=true;
  const avisos=[];
  let adiado=false;
  try{
    if(c.refresh && Date.now()>=c.renovar){
      try{
        const auth=await requisicao({url:c.url,key:c.key},'/auth/v1/token?grant_type=refresh_token',{refresh_token:c.refresh});
        credenciais(c,auth);
      }catch(e){
        if(c===contaDb && !(e instanceof TypeError) && e.name!=='TimeoutError') sairNuvem();
        throw e;
      }
    }
    const lista=await requisicao(c,'/rest/v1/eti_diario?select=turma,versao');
    if(c!==contaDb) return;
    const versoes=new Map(lista.map(r=>[r.turma,r.versao]));
    const turmas=turmasVisiveis().filter(t=>c.turmas.includes(turmaChave(t)));
    if(!turmas.length) avisos.push('Nenhuma turma autorizada neste ano.');
    for(const t of turmas){
      if(c!==contaDb||c.alterado) break;
      const nome=turmaChave(t), origem=c.url+'#'+nome;
      const versao=versoes.get(nome)||0;
      const local=t.origem===origem?t.versao:0;
      const forcar=forcarId===t.id;
      if(turmas.filter(x=>turmaChave(x)===nome).length>1){
        avisos.push(nome+' duplicada. Confira o cadastro.');continue;
      }
      let dados;
      try{dados=pacote(t);}catch(e){avisos.push(nome+' — '+e.message);continue;}
      const hash=await resumoDb(dados);
      if(c!==contaDb||c.alterado) break;
      const mudou=local ? hash!==t.resumo : dados.length>0;
      if(!forcar && local===versao && !mudou && (!t.origem || t.origem===origem)) continue;
      if(!forcar && t.origem && t.origem!==origem){
        avisos.push(nome+' vinculada a outro ano, nome ou projeto. Confira a turma.');continue;
      }
      if(forcar || versao!==local || (local && !t.resumo && versao===local && !dados.length)){
        if(!versao){avisos.push(nome+' sem cópia na nuvem.');continue;}
        if(!forcar && emEdicao()){adiado=true;continue;}
        const [r]=await requisicao(c,'/rest/v1/eti_diario?select=versao,dados&turma=eq.'+encodeURIComponent(nome));
        if(!r){avisos.push(nome+' indisponível.');continue;}
        const linhas=diario(r.dados);
        const remoto=await resumoDb(linhas);
        if(c!==contaDb||c.alterado) break;
        if(!forcar && emEdicao()){adiado=true;continue;}
        if(remoto!==hash){
          if(mudou&&!forcar){
            avisos.push('Conflito em '+nome+'. Exporte um backup, selecione essa turma e substitua pela versão da nuvem. Reaplique as alterações locais.');continue;
          }
          if(forcar&&!confirm('Substituir os dados locais de '+nome+'? Alterações não enviadas serão perdidas.')){adiado=true;continue;}
          substituir(t,linhas,origem,r.versao,remoto);
          continue;
        }
        Object.assign(t,{origem,versao:r.versao,resumo:hash});
      }else{
        const v=await requisicao(c,'/rest/v1/rpc/eti_salvar',{p_turma:nome,p_versao:local,p_dados:dados});
        if(c!==contaDb) return;
        if(!v){avisos.push('Outra edição em '+nome+'. Conferindo versões.');continue;}
        Object.assign(t,{origem,versao:v,resumo:hash});
      }
      localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
    }
    if(c!==contaDb) return;
    if(avisos.length){
      setSyncBadge('offline','☁ Verificar');
      ui('autoDb').textContent=avisos.join(' ');
    }else if(adiado||c.alterado){
      setSyncBadge('syncing','☁ Pendente');
      ui('autoDb').textContent='Finalize a edição para receber atualizações.';
    }else{
      setSyncBadge('online','☁ Sincronizado');
      ui('autoDb').textContent='Sincronização automática ativa. Última verificação às '+new Date().toLocaleTimeString('pt-BR');
    }
  }catch(e){
    if(c===contaDb){
      setSyncBadge('offline','☁ Pendente');
      ui('autoDb').textContent='Falha na sincronização. Tentaremos novamente. '+e.message;
    }else if(!contaDb){
      setSyncBadge('offline','☁ Reconectar');
      ui('resultadoDb').textContent='Sessão encerrada. Conecte novamente.';
    }
  }finally{
    c.ocupado=false;
    if(c===contaDb){
      ui('receberDb').disabled=false;
      agendar(c.alterado?900:5000);
    }
  }
}
ui('entrarDb').onclick=async()=>{
  const d=ui('nuvem');
  d.inert=true;
  d.oncancel=e=>e.preventDefault();
  ui('resultadoDb').textContent='';
  try{await conectarDb();}
  catch(e){ui('resultadoDb').textContent=e.message;}
  finally{d.inert=false;d.oncancel=null;}
};
ui('receberDb').onclick=()=>ciclo(contaDb,Number(ui('turmaDb').value));
ui('sairDb').onclick=sairNuvem;
window.addEventListener('online',()=>agendar(0));
window.addEventListener('focus',()=>agendar(200));
