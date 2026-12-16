const url = Deno.env.get('SUPABASE_URL')!;
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers = {
  'Access-Control-Allow-Origin':'*',
  'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info',
  'Access-Control-Allow-Methods':'POST,OPTIONS',
  'Cache-Control':'no-store'
};
const reply=(status:number)=>Response.json({ok:status===200},{status,headers});
async function call(path:string,body:unknown,token=secret,method='POST'){
  return fetch(url+path,{method,headers:{apikey:secret,Authorization:'Bearer '+token,
    'Content-Type':'application/json'},body:JSON.stringify(body)});
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers});
  if(req.method!=='POST'||!req.headers.get('apikey')) return reply(403);
  try{
    const b=await req.json();
    if(b.acao==='aprovar'){
      const jwt=req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
      if(!jwt||jwt===secret) return reply(403);
      const auth=await call('/rest/v1/rpc/eti_admin',{},jwt);
      if(!auth.ok||await auth.json()!==true) return reply(403);
      if(!Array.isArray(b.turmas)||!b.turmas.length||typeof b.uid!=='string') return reply(400);
      const lista=await call('/rest/v1/rpc/eti_professores_pendentes',{},jwt);
      if(!lista.ok||!(await lista.json()).some((u:{uid:string})=>u.uid===b.uid)) return reply(409);
      const acesso=await fetch(url+'/rest/v1/eti_acesso?select=turma',{headers:{apikey:secret,Authorization:'Bearer '+jwt}});
      if(!acesso.ok) return reply(403);
      const permitidas=new Set((await acesso.json()).map((r:{turma:string})=>r.turma));
      if(!b.turmas.every((t:string)=>permitidas.has(t))) return reply(403);
      const confirmado=await call('/auth/v1/admin/users/'+b.uid,{email_confirm:true},secret,'PUT');
      if(!confirmado.ok) return reply(502);
      const granted=await call('/rest/v1/rpc/eti_autorizar',{alvo:b.uid,perfil:'professor',selecionadas:b.turmas},jwt);
      return reply(granted.ok?200:409);
    }
    // Solicitação pública, sempre sem sessão, perfil administrativo ou turmas.
    if(b.acao!=='solicitar'||typeof b.nome!=='string'||!b.nome.trim()||b.nome.length>80||
       typeof b.password!=='string'||b.password.length<8||b.password.length>128||
       typeof b.email!=='string'||b.email.length>254||!/^\S+@\S+\.\S+$/.test(b.email)) return reply(400);
    const ip=req.headers.get('x-forwarded-for')?.split(',')[0]||'unknown';
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip+secret));
    const rate=await call('/rest/v1/rpc/eti_limite',{chave_ip:btoa(String.fromCharCode(...new Uint8Array(hash)))});
    if(!rate.ok||await rate.json()!==true) return reply(429);
    const criado=await call('/auth/v1/admin/users',{email:b.email.trim(),password:b.password,
      email_confirm:false,user_metadata:{nome:b.nome.trim(),pedido:'professor'}});
    if(criado.ok) return reply(200);
    const erro=await criado.json();
    return reply(['email_exists','user_already_exists'].includes(erro.error_code)?200:400);
  }catch{return reply(500);}
});
