/* Manifesta: notificações push (lembretes de hora em hora e avisos do dono) */
(function(){
if(typeof render!=='function')return;
const VAPID='BB9ns0mS0iIZu954-WzRjcOdwYephHKtk07WsHuiS6tXlJvVGCJoXQ5SLM7HhgB9PnY2mgbQuJrZk1anYKHOs60';
const suporta='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const chave=()=>'mf_push_'+USER.uid;
const ativo=()=>suporta&&!!USER&&get(chave())==='1'&&Notification.permission==='granted';
let msg='',busy=0,ultimo='',timer=0;
const av={titulo:'Manifesta',texto:'',busy:0,msg:'',err:''};

const bytes=s=>Uint8Array.from(atob((s+'='.repeat((4-s.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const idDe=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('');
const frases=()=>[...new Set(pend().flatMap(d=>aflist(d)))].slice(0,60).map(x=>x.slice(0,180));

async function inscricao(criar){
 const reg=await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;
 let s=await reg.pushManager.getSubscription();
 if(!s&&criar)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(VAPID)});
 return s;
}
async function salvar(s){
 const p=S.prof||{},dados={msgs:frases(),wake:p.wake||'07:00',sleep:p.sleep||'23:00',tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Sao_Paulo'};
 const j=s.toJSON(),h=await idDe(j.endpoint),sig=USER.uid+h+JSON.stringify(dados);
 if(sig===ultimo)return;
 await db.collection('push').doc(USER.uid).set(Object.assign({aparelhos:{[h]:j}},dados),{merge:true});
 ultimo=sig;
}
window.ligarPush=async()=>{
 if(busy)return;msg='';
 if(!suporta){msg='Este navegador não aceita notificações. No iPhone, adicione o app à Tela de Início e abra por lá.';return render()}
 busy=1;
 try{
  if(await Notification.requestPermission()!=='granted')msg='As notificações estão bloqueadas. Libere nas configurações do celular.';
  else{const s=await inscricao(true);await salvar(s);put(chave(),'1');msg='Lembretes ativados.'}
 }catch(e){msg='Não consegui ativar ('+(e.code||e.message)+').'}
 busy=0;render();
};
window.desligarPush=async()=>{
 try{const s=await inscricao(false);
  if(s){const h=await idDe(s.endpoint);await db.collection('push').doc(USER.uid).set({aparelhos:{[h]:firebase.firestore.FieldValue.delete()}},{merge:true});await s.unsubscribe()}
  put(chave(),null);ultimo='';msg='Lembretes desativados.'}
 catch(e){msg='Não consegui desativar ('+(e.code||e.message)+').'}
 render();
};
// ao sair da conta, este aparelho para de receber
const sairAntes=aOut;
aOut=async function(){if(ativo())await window.desligarPush();return sairAntes()};

window.avCampo=(k,v)=>{av[k]=v};
window.enviarAviso=async()=>{
 if(av.busy||!isOwner())return;
 av.msg='';av.err='';
 const titulo=av.titulo.trim(),texto=av.texto.trim();
 if(!titulo||!texto){av.err='Escreva o título e a mensagem.';return render()}
 if(!confirm('Enviar esta notificação para todos?'))return;
 av.busy=1;render();
 try{
  const r=await fetch('/.netlify/functions/avisar',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await USER.getIdToken()},body:JSON.stringify({titulo,texto})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(j.erro||'erro '+r.status);
  av.texto='';av.msg='Enviada para '+j.enviados+' aparelho(s).'+(j.falhas?' Falharam: '+j.falhas+'.':'');
 }catch(e){av.err='Não consegui enviar ('+e.message+').'}
 av.busy=0;render();
};

const cartao=()=>`<div class="card"><h3>Lembretes</h3><p class="mut">Uma afirmação sua a cada 1 hora, enquanto você está acordado.</p>
<button class="btn ${ativo()?'ghost':''}" style="width:100%" onclick="${ativo()?'desligarPush()':'ligarPush()'}">${ic('bell',17)} ${ativo()?'Desativar lembretes':'Ativar lembretes'}</button>
${msg?`<p class="ainf">${esc(msg)}</p>`:''}</div>`;
const painel=()=>`<div class="card"><h3>Enviar notificação para todos</h3>
<input maxlength="60" placeholder="Título" value="${esc(av.titulo)}" oninput="avCampo('titulo',this.value)">
<textarea rows="3" maxlength="180" placeholder="Mensagem" oninput="avCampo('texto',this.value)">${esc(av.texto)}</textarea>
${av.err?`<div class="amsg">${esc(av.err)}</div>`:''}${av.msg?`<div class="ainf">${esc(av.msg)}</div>`:''}
<button class="btn" style="width:100%;margin-top:6px" onclick="enviarAviso()" ${av.busy?'disabled':''}>${av.busy?'Enviando…':'Enviar para todos'}</button></div>`;

const renderAntes=render;
render=function(){
 renderAntes();
 if(!(S.prof&&S.prof.done)||!USER)return;
 const m=$('#m');
 if(tab==='cfg'){const p=m.querySelector('.perfil');if(p)p.insertAdjacentHTML('afterend',cartao())}
 if(tab==='admin'&&isOwner()){const h=m.querySelector('h1');if(h)h.insertAdjacentHTML('afterend',painel())}
 // mantém no servidor as afirmações mais novas
 if(ativo()){clearTimeout(timer);timer=setTimeout(async()=>{try{const s=await inscricao(true);await salvar(s)}catch(e){}},3000)}
};
if(USER)render();
})();
