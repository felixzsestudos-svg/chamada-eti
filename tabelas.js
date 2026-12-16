'use strict';
const atualizarTabelas=(()=>{
  const assinatura='Assinatura do estudante', resp='Assinatura do responsável';
  const conselho=[resp,assinatura,'Data'];
  const pagamento=['Dinheiro','Pix','Titular da conta'];
  const acordo='Concordo em participar do grupo de WhatsApp da escola e estou ciente da Lei 13.709 (LGPD).';
  const grade=n=>Array.from({length:n},(_,i)=>String(i+1));
  const modelos={
    frequencia:['Diário','Frequência',grade(30)],
    notas:['Diário','Notas',grade(10)],
    uniforme:['Diário','Uniformes',[['Estudantes sem uniforme completo',grade(10)]]],
    observacao:['Diário','Professor conselheiro',['Observação do professor conselheiro']],
    assinatura:['Assinaturas','Responsáveis',[resp]],
    matricula:['Assinaturas','Renovação de matrícula',[[resp,['1','2','3']]]],
    conselho:['Assinaturas','Conselho',conselho,acordo],
    integral:['Assinaturas','Inscrições no integral',conselho,acordo],
    caed:['Avaliações','CAEd',[assinatura,'Terminou no tempo','Precisou de ajuda']],
    amaeb:['Avaliações','AMAEB',[assinatura]],
    reuniao:['9º ano','Reunião',['Observação',...conselho]],
    formatura:['9º ano','Formatura • assinaturas',[assinatura]],
    parcelas:['9º ano','Formatura • parcelas',[1,2,3].map(i=>['Parcela '+i,pagamento])],
    camiseta:['Interclasse','Camisetas',['Número','Nome na camiseta','Tamanho','Data',['Forma de pagamento',pagamento]]],
    outros:['Interclasse','Outras camisetas',['Assinatura','Tamanho','Nome na camiseta','Número','Data',['Forma de pagamento',pagamento]]],
    malharia:['Interclasse','Malharia',[
      ['Remessa à malharia',['Quantidade','Data de envio','Data de pagamento','Pagamento 40%','Dinheiro','Pix','Assinatura da escola','Assinatura da malharia']],
      ['Recebimento das camisetas',['Data','Quantidade pronta','Valor pago','Dinheiro','Pix','Assinatura da escola','Assinatura da malharia']]
    ]]
  };
  const ano=ui('tbAno'),turma=ui('tbTurma'),folha=ui('tbFolha');
  const ordem=new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'});
  let tipo='frequencia',anterior,selecionada;
  function serie(t){
    const n=chaveTurma(t.nome)[0];
    return '6789'.includes(n)?n:'outras';
  }
  function criar(p,tag,valor){
    const e=document.createElement(tag);
    if(valor!=null) e.textContent=valor;
    p.append(e);
    return e;
  }
  function botoes(id,opcoes,ativo){
    const div=ui(id);
    div.replaceChildren();
    for(const [key,label] of opcoes){
      const b=criar(div,'button',label);
      b.className='btn'+(key===ativo?'':' secundario');
      b.setAttribute('aria-pressed',String(key===ativo));
      b.onclick=()=>{tipo=key;desenhar();};
    }
  }
  function atualizar(){
    const lista=[...turmasVisiveis()].sort((a,b)=>ordem.compare(chaveTurma(a.nome),chaveTurma(b.nome))||ordem.compare(a.nome,b.nome));
    const mudou=anterior!==state.turmaAtiva;
    anterior=state.turmaAtiva;
    const atual=lista.find(t=>t.id===anterior);
    const filtro=mudou&&atual?serie(atual):ano.value;
    const id=mudou&&atual?atual.id:Number(turma.value);
    ano.replaceChildren(new Option('Todos os anos',''));
    for(const n of new Set(lista.map(serie))) ano.add(new Option(n==='outras'?'Sem ano definido':n+'º ano',n));
    ano.value=filtro;
    turma.replaceChildren();
    for(const t of lista.filter(t=>!ano.value||ano.value===serie(t))) turma.add(new Option(t.nome,t.id));
    if([...turma.options].some(o=>Number(o.value)===id)) turma.value=String(id);
    desenhar();
  }
  function campo(td,dono,chave,label){
    const input=criar(td,'input');
    input.type='text';
    input.autocomplete='off';
    input.maxLength=500;
    input.setAttribute('aria-label',label);
    input.value=dono.fichas?.[chave]||'';
    input.oninput=()=>{
      dono.fichas??={};
      if(input.value) dono.fichas[chave]=input.value;
      else delete dono.fichas[chave];
      salvar();
    };
    return input;
  }
  function desenhar(){
    const t=turmasVisiveis().find(x=>x.id===Number(turma.value));
    selecionada=t;
    const disponiveis=Object.entries(modelos).filter(([,m])=>m[0]!=='9º ano'||(t&&serie(t)==='9'));
    if(!disponiveis.some(([k])=>k===tipo)) tipo='frequencia';
    const [grupo,titulo,colunas,nota]=modelos[tipo];
    const grupos=new Map();
    for(const [k,[g]] of disponiveis) if(!grupos.has(g)) grupos.set(g,k);
    botoes('tbGrupos',[...grupos].map(([g,k])=>[k,g]),grupos.get(grupo));
    botoes('tbTipos',disponiveis.filter(([,m])=>m[0]===grupo).map(([k,m])=>[k,m[1]]),tipo);
    folha.replaceChildren();
    ui('tbPrint').disabled=!t;
    ui('tbAjuda').textContent=tipo==='malharia'?'Uma linha por remessa da turma.':'Os nomes acompanham o cadastro. Os campos desta ficha são independentes dos lançamentos de notas e faltas.';
    if(!t){folha.textContent='Nenhuma turma disponível.';return;}
    const alunos=alunosDaTurma(t.id).slice().sort((a,b)=>ordem.compare(a.nome,b.nome));
    const lote=tipo==='malharia';
    const gradeLivre=['frequencia','notas'].includes(tipo);
    folha.dataset.tipo=tipo;
    criar(folha,'h2',titulo+' · '+t.nome);
    criar(folha,'p',[state.config.escola,state.config.ano,lote?'Controle por remessa':alunos.length+' estudantes'].join('  •  '));
    if(nota) criar(folha,'p',nota);
    if(tipo==='reuniao'||tipo==='outros'){
      const rotulo=tipo==='reuniao'?'Data da reunião':'Modelo / cor';
      campo(criar(folha,'label',rotulo+'  '),t,tipo+'_0_0',rotulo);
    }
    const wrap=criar(folha,'div');
    wrap.className='tb-rolagem';
    const table=criar(wrap,'table');
    const head=table.createTHead(),r=head.insertRow();
    const duplo=colunas.some(Array.isArray);
    const sub=duplo?head.insertRow():null;
    const campos=[];
    function cabecalho(nome){
      const th=criar(r,'th',nome);
      th.rowSpan=duplo?2:1;
      return th;
    }
    cabecalho('Nº');
    if(!lote) cabecalho('Estudante');
    for(const col of colunas){
      if(Array.isArray(col)){
        criar(r,'th',col[0]).colSpan=col[1].length;
        for(const v of col[1]){criar(sub,'th',v);campos.push(col[0]+' '+v);}
      }else{
        const th=cabecalho(gradeLivre?'':col);
        if(gradeLivre){
          const input=campo(th,t,tipo+'_0_'+campos.length,'Cabeçalho '+col);
          input.placeholder=col;input.title='Edite este cabeçalho';
        }
        campos.push(col);
      }
    }
    const body=table.createTBody();
    const ultima=Math.max(0,...Object.keys(t.fichas||{}).filter(k=>k.startsWith('malharia_')).map(k=>Number(k.split('_')[1])));
    const total=lote?Math.max(12,ultima+1):alunos.length;
    for(let i=0;i<total;i++){
      const tr=body.insertRow(),a=alunos[i];
      criar(tr,'td',i+1);
      if(!lote){
        const nome=criar(tr,'td',a.nome);
        if(typeof seloSuperacao==='function') nome.insertAdjacentHTML('afterbegin',seloSuperacao(a));
      }
      campos.forEach((label,j)=>{
        const td=tr.insertCell();
        const input=campo(td,lote?t:a,tipo+'_'+(lote?i+1:0)+'_'+(gradeLivre?j+1:j),label+' · '+(lote?i+1:a.nome));
        if(label==='Data') input.placeholder='___ / ___';
      });
    }
    if(!total){
      criar(folha,'p','Cadastre estudantes na aba Alunos para preencher a lista desta turma.').className='tb-vazio';
      for(let i=1;i<=30;i++){
        const tr=body.insertRow();
        tr.className='tb-em-branco';
        criar(tr,'td',i);
        for(let j=0;j<=campos.length;j++) tr.insertCell();
      }
    }
    if(lote){
      const mais=criar(folha,'button','Adicionar remessa');
      mais.className='btn secundario';
      mais.onclick=()=>{
        const i=body.rows.length+1,tr=body.insertRow();
        criar(tr,'td',i);
        campos.forEach((label,j)=>campo(tr.insertCell(),t,'malharia_'+i+'_'+j,label+' · '+i));
        tr.querySelector('input').focus();
      };
    }
  }
  ano.onchange=atualizar;
  turma.onchange=desenhar;
  ui('tbPrint').onclick=()=>{
    if(!selecionada||!possoVerTurma(selecionada.id)) return;
    const copia=folha.cloneNode(true);
    copia.id='tbPapel';
    copia.querySelectorAll('input').forEach(el=>el.replaceWith(document.createTextNode(el.value||el.placeholder||' ')));
    copia.querySelectorAll('button').forEach(el=>el.remove());
    const estilo=criar(document.head,'style','@page{size:A4 '+(['frequencia','parcelas','malharia','outros','camiseta','matricula'].includes(tipo)?'landscape':'portrait')+';margin:10mm}');
    document.body.append(copia);
    document.body.classList.add('imprimindoFicha');
    try{window.print();}finally{document.body.classList.remove('imprimindoFicha');copia.remove();estilo.remove();}
  };
  return atualizar;
})();
