/* Manifesta: convites + subliminal/supraliminal com a própria voz */
(function(){
// Endereço público do app. Preencha se usar APK, ex: 'https://seusite.com/'
const SITE='https://manifestaofc.netlify.app/';
const META={sub:2,sup:5};
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const ref=new URLSearchParams(location.search).get('ref');
if(ref&&/^[\w-]{10,128}$/.test(ref))put('mf_ref',ref);
if(typeof render!=='function')return; // no index.html só guarda o convite

let n=0,erro='',aviso='',rec=null,blob=null,prev='',voz=null,vozDe='';
sub.vs=80;
const instalado=()=>matchMedia('(display-mode: standalone)').matches||!!navigator.standalone||!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());
const liberado=t=>isOwner()||n>=META[t];
const base=()=>SITE||(location.protocol==='https:'&&location.hostname!=='localhost'?new URL('./',location.href).href:'');
const link=()=>base()?base()+'index.html?ref='+USER.uid:'';
const chave=()=>'voz_'+USER.uid;

async function sincronizar(){
 if(!USER||!db||(!USER.emailVerified&&USER.providerData.some(p=>p.providerId==='password')))return;
 const u=USER;n=+get('mf_n_'+u.uid)||0;erro='';
 try{
  const de=get('mf_ref'),nova=Date.now()-Date.parse(u.metadata.creationTime)<30*864e5;
  if(de&&de!==u.uid&&nova&&instalado()){
   const d=db.collection('convites').doc(u.uid);
   if(!(await d.get()).exists)await d.set({de,at:Date.now()});
   put('mf_ref',null);
  }
  n=(await db.collection('convites').where('de','==',u.uid).get()).size;put('mf_n_'+u.uid,n);
 }catch(e){erro='Não consegui atualizar os convites ('+(e.code||e.message)+').'}
 if(vozDe!==u.uid){vozDe=u.uid;try{voz=await idbDo('readonly',o=>o.get(chave()))||null}catch(e){voz=null}}
 if(S.prof&&S.prof.done)render();
}

window.convidar=async()=>{const url=link();if(!url){aviso='Falta preencher o endereço do app (SITE) no convites.js.';return render()}
 try{if(navigator.share)return await navigator.share({title:'Manifesta',text:'Instale o Manifesta pelo meu convite:',url});
  await navigator.clipboard.writeText(url);aviso='Link copiado.'}catch(e){if(e.name==='AbortError')return;aviso='Copie o link: '+url}render()};
window.usarConvite=()=>{const v=$('#cod').value.trim(),c=(v.match(/ref=([\w-]+)/)||[0,v])[1];
 if(!/^[\w-]{10,128}$/.test(c)||c===USER.uid){aviso='Convite inválido.';return render()}
 put('mf_ref',c);aviso=instalado()?'Convite registrado.':'Instale o app e abra por ele para o convite contar.';sincronizar()};
window.atualizarConvites=sincronizar;

const cartao=()=>`<div class="card"><h3>Convide amigos</h3><p class="mut">Conta quando a pessoa instala o app pelo seu link, cria a conta e abre o app.</p>
<p><b>${n}</b> ${n===1?'pessoa instalou':'pessoas instalaram'}</p>
<p class="mut">Subliminal: ${liberado('sub')?'liberado':n+' de 2'}<br>Supraliminal: ${liberado('sup')?'liberado':n+' de 5'}</p>
<button class="btn" style="width:100%" onclick="convidar()">Enviar meu convite</button>
<button class="btn ghost" style="width:100%;margin-top:8px" onclick="atualizarConvites()">Atualizar contagem</button>
<input id="cod" placeholder="Foi convidado? Cole o link aqui"><button class="btn ghost" style="width:100%" onclick="usarConvite()">Usar convite</button>
${aviso?`<p class="ainf">${esc(aviso)}</p>`:''}${erro?`<p class="amsg">${esc(erro)}</p>`:''}</div>`;

window.gravar=async()=>{
 if(rec){rec.stop();return}
 aviso='';
 try{const s=await navigator.mediaDevices.getUserMedia({audio:true}),parts=[],r=new MediaRecorder(s);
  r.ondataavailable=e=>parts.push(e.data);
  const max=setTimeout(()=>r.state!=='inactive'&&r.stop(),300000);
  r.onstop=()=>{clearTimeout(max);s.getTracks().forEach(t=>t.stop());blob=new Blob(parts,{type:r.mimeType});if(prev)URL.revokeObjectURL(prev);prev=URL.createObjectURL(blob);rec=null;render()};
  r.start();rec=r;
 }catch(e){aviso='Não consegui usar o microfone. Permita o acesso nas configurações do celular.'}
 render()};
window.salvarVoz=async()=>{try{await idbDo('readwrite',o=>o.put(blob,chave()));voz=blob;blob=null;aviso='Áudio salvo no app.'}catch(e){aviso='Não consegui salvar. Falta espaço no celular?'}render()};

window.tocar=async tipo=>{
 if(!voz||!liberado(tipo)||rec)return;
 const c=AU.c=AU.c||new(window.AudioContext||window.webkitAudioContext)();c.resume();
 const id=++sess,rapido=tipo==='sub';let buf;
 try{const a=await c.decodeAudioData(await voz.arrayBuffer());
  // supraliminal ganha 2 s de pausa entre as repetições
  buf=c.createBuffer(1,a.length+(rapido?0:a.sampleRate*2),a.sampleRate);buf.getChannelData(0).set(a.getChannelData(0));
 }catch(e){aviso='Não consegui abrir o áudio. Grave de novo.';return render()}
 const musicas=sub.k==='mus'?await musUrls():null;if(id!==sess)return;
 AU.start(sub.k,sub.m/100,musicas);sleepLock(true);
 const src=c.createBufferSource(),g=c.createGain();src.buffer=buf;src.loop=true;src.playbackRate.value=rapido?4:1;
 g.gain.value=(rapido?sub.v:sub.vs)/100;src.connect(g);g.connect(c.destination);src.start();AU.n.push(src);
 subSt={paused:0};const total=sub.min*60000;let el=0;
 $('#plti').textContent=rapido?'Subliminal':'Supraliminal';$('#plar').textContent='Minha voz';$('#sbt').textContent='';
 $('#plpp').innerHTML=PA;$('#pl1').textContent='0:00';$('#pl2').textContent=mmss(total);$('#plp').style.width='0';
 const capa=vbAll()[0];$('#plc').style.backgroundImage=capa?`url(${capa.img})`:'';
 document.querySelectorAll('.plk button:not(.pp)').forEach(b=>b.style.display='none');$('#sb').classList.add('on');
 clearInterval(siv);siv=setInterval(()=>{if(subSt.paused)return;el+=500;$('#plp').style.width=Math.min(100,el/total*100)+'%';$('#pl1').textContent=mmss(el);if(el>=total)stopAll()},500);
};
subCtl=()=>{subSt.paused=!subSt.paused;$('#plpp').innerHTML=subSt.paused?PL:PA;subSt.paused?AU.c.suspend():AU.c.resume()};

const chip=(on,fn,t)=>`<button class="chip ${on?'on':''}" onclick="${fn};render()">${t}</button>`;
function telaVoz(){
 const falta=t=>`<p class="mut">Bloqueado: ${n} de ${META[t]} convites.</p>`;
 let h=`<button class="btn ghost" onclick="go('met')">${ic('chevl',18)} Métodos</button><h1 style="margin-top:12px">Minha voz</h1>`;
 if(liberado('sub')||liberado('sup')){
  h+=`<div class="card"><h3>Grave suas afirmações</h3><p class="mut">Escreva fora do app, depois leia em voz alta aqui (até 5 minutos). O áudio fica só neste aparelho.</p>
  <button class="btn" style="width:100%" onclick="gravar()">${rec?'Parar gravação':voz?'Gravar de novo':'Gravar'}</button>
  ${rec?'<p class="ainf">Gravando…</p>':''}${blob?`<audio controls src="${prev}" style="width:100%;margin-top:10px"></audio><button class="btn" style="width:100%;margin-top:8px" onclick="salvarVoz()">Salvar no app</button>`:voz?'<p class="mut">Você já tem um áudio salvo.</p>':''}
  ${aviso?`<p class="ainf">${esc(aviso)}</p>`:''}</div>
  <div class="card"><h3>Som de fundo</h3><div class="chips">${[['pad','Pad etéreo'],['rain','Chuva'],['sea','Ondas'],['mus','Minha música']].map(x=>chip(sub.k===x[0],`sub.k='${x[0]}'`,x[1])).join('')}</div>${sub.k==='mus'?musBox('sub'):''}
  <h3>Duração</h3><div class="chips">${[15,30,60].map(m=>chip(sub.min===m,`sub.min=${m}`,m+' min')).join('')}</div>
  <h3>Volume do fundo</h3><input type="range" min="5" max="100" value="${sub.m}" oninput="sub.m=+this.value"></div>`;
 }
 [['sub','Subliminal','Sua voz acelerada e baixinha.','v',60],['sup','Supraliminal','Sua voz na velocidade normal.','vs',100]].forEach(([t,nome,desc,k,max])=>{
  h+=`<div class="card"><h3>${nome}</h3><p class="mut">${desc}</p>`+(liberado(t)?`<p class="mut">Volume da voz</p><input type="range" min="1" max="${max}" value="${sub[k]}" oninput="sub.${k}=+this.value"><button class="btn" style="width:100%" ${voz&&!rec?'':'disabled'} onclick="tocar('${t}')">Ouvir</button>`:falta(t))+'</div>'});
 $('#m').innerHTML=h+linha();
}

const linha=()=>`<div><div class="sec">Convites</div><div class="card lista"><button class="item" onclick="go('convite')"><span class="qd">${ic('plus',21)}</span><span class="tx2"><b>Convide amigos</b><small>Libere as funções de voz</small></span>${ic('chevr',18)}</button></div></div>`;

// aviso do canal: aparece até a pessoa fechar ou entrar
const CANAL='https://whatsapp.com/channel/0029VbEMboE4Spk8QTS8MW3v';
window.fecharZap=()=>{put('mf_zap','1');const e=$('#zap');if(e)e.remove()};
function avisoZap(){
 if(get('mf_zap')||$('#zap')||$('#auth').classList.contains('on'))return;
 document.body.insertAdjacentHTML('beforeend',`<div id="zap" role="dialog" aria-modal="true" aria-label="Novidades no WhatsApp" style="position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(2,8,30,.7)">
 <div class="card" style="position:relative;width:100%;max-width:360px;text-align:center;background-color:var(--b);margin:0;padding:28px 20px 20px">
 <button aria-label="Fechar" onclick="fecharZap()" style="position:absolute;top:10px;right:10px;background:none;border:0;padding:8px;cursor:pointer">${ic('x',22)}</button>
 <h2>Fique por dentro</h2><p class="mut">Entre no nosso canal do WhatsApp para saber das atualizações do app.</p><p class="mut">Ninguém vai saber o seu número.</p>
 <a class="btn" style="width:100%;margin-top:8px;text-decoration:none" href="${CANAL}" target="_blank" rel="noopener" onclick="fecharZap()">Entrar no canal</a></div></div>`);
}

const renderAntigo=render;
render=function(){renderAntigo();if(!(S.prof&&S.prof.done)||!USER)return;
 if(tab!=='sub'&&rec)rec.stop();
 if(tab==='sub')telaVoz();
 if(tab==='cfg'){const sup=[...$('#m').querySelectorAll('.sec')].find(e=>e.textContent==='Suporte');sup?sup.parentElement.insertAdjacentHTML('beforebegin',linha()):$('#m').insertAdjacentHTML('beforeend',linha())}
 if(tab==='convite')$('#m').innerHTML=`<div class="cab"><button class="volta" aria-label="Voltar" onclick="go('cfg')">${ic('chevl',22)}</button><h1>Convites</h1></div>`+cartao()};

Object.assign(M[8],{n:'Minha voz',d:'Subliminal e supraliminal com a sua gravação.',l:'Você escreve suas afirmações, grava com a sua própria voz e ouve sob um som relaxante. No Subliminal o áudio toca acelerado; no Supraliminal, normal. Não há prova científica de que funcione sozinho: use junto com os outros métodos.',st:['Escreva suas afirmações','Grave a sua voz e salve','Escolha o som de fundo e ouça']});

const entrarAntigo=handleUser;
handleUser=function(u,m){entrarAntigo(u,m);if(u){avisoZap();sincronizar()}};
if(USER){avisoZap();sincronizar()}

/* foguinho dos dias seguidos + plano liberado com 5 dias */
document.head.insertAdjacentHTML('beforeend',`<style>
.fogo{overflow:visible;transform-origin:50% 90%;animation:chama 1.1s ease-in-out infinite alternate}
.fogo .miolo{transform-origin:50% 90%;animation:chama .6s ease-in-out infinite alternate-reverse}
@keyframes chama{0%{transform:scale(1,.95) skewX(-3deg)}50%{transform:scale(.96,1.05) skewX(2deg)}100%{transform:scale(1.04,1) skewX(-1deg)}}
.passos{display:flex;gap:6px;margin:10px 0}.passos i{flex:1;height:8px;border-radius:8px;background:var(--ln)}
@media(prefers-reduced-motion:reduce){.fogo,.fogo .miolo{animation:none}}
</style>`);
// amarelo, laranja, vermelho, rosa, roxo, roxo forte (10+)
const CORES=[['#ffb300','#fff0a0'],['#ff8a00','#ffd23f'],['#ff4326','#ffab2e'],['#ff1f78','#ff8ac4'],['#a22bff','#eb9bff'],['#6a00ff','#d24dff']];
const cor=d=>CORES[d>=10?5:Math.min(Math.max(d,1),5)-1];
const chama=(d,z)=>{const[a,b]=cor(d);return `<svg class="fogo" width="${z}" height="${z}" viewBox="0 0 64 64" aria-hidden="true" style="filter:drop-shadow(0 0 ${z/7}px ${a});flex:none">
<path fill="${a}" d="M33 2C36 15 54 22 54 40c0 13-10 22-22 22S10 53 10 40c0-9 5-15 10-20 0 6 2 10 6 11C23 20 27 10 33 2Z"/>
<path class="miolo" fill="${b}" d="M33 29c2 8 11 11 11 21 0 7-5 11-12 11s-12-4-12-11c0-6 4-9 7-13 0 4 1 6 3 7-1-6 0-11 3-15Z"/></svg>`};
const local=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function dias(){
 if(!S.fogo)S.fogo=[...S.days];
 const hoje=local(new Date());if(!S.fogo.includes(hoje)){S.fogo.push(hoje);save()}
 let n=0;const d=new Date();while(S.fogo.includes(local(d))){n++;d.setDate(d.getDate()-1)}
 if(n>=5&&!S.planoLib){S.planoLib=1;save()}
 return n;
}
const planoLib=()=>isOwner()||!!S.planoLib;
const passos=n=>`<div class="passos">${[1,2,3,4,5].map(i=>`<i style="${i<=n?'background:'+cor(i)[0]:''}"></i>`).join('')}</div>`;
const trava=n=>`<h3>Seu plano personalizado</h3><p class="mut">Bloqueado. Use o app 5 dias seguidos para liberar: ${Math.min(n,5)} de 5.</p>${passos(n)}`;

const planoAntigo=genPlan;
genPlan=function(){if(S.prof&&S.prof.done&&USER){dias();if(!planoLib())return}return planoAntigo()};

document.head.insertAdjacentHTML('beforeend',`<style>@media(min-width:960px){main[data-tab=home]{display:block}main[data-tab=home]>*{max-width:680px;margin-left:auto;margin-right:auto}}</style>`);
M[10].n='VisionBoard';
const renderFogo=render;
render=function(){renderFogo();if(!(S.prof&&S.prof.done)||!USER)return;
 const n=dias(),m=$('#m');
 if(tab==='home'){
  const topo=m.querySelector('.topo');if(!topo)return;
  topo.querySelector('.mut').remove();
  [...m.querySelectorAll('.card h3')].filter(h=>h.textContent==='Seu plano personalizado').forEach(h=>h.parentElement.remove());
  const q=m.querySelector('.quadro');q.querySelector('.lbl').textContent='VisionBoard';q.querySelector('.btn.ghost').textContent='Abrir VisionBoard';m.appendChild(q);
 }
 if(tab==='recompensas')m.innerHTML=`<div class="cab"><button class="volta" aria-label="Voltar" onclick="go('cfg')">${ic('chevl',22)}</button><h1 style="font-size:22px">Recompensas do dia</h1></div>
  <div class="card" style="text-align:center">${chama(n,110)}<div style="font-size:44px;font-weight:700;line-height:1.1;color:${cor(n)[1]}">${n}</div><p class="mut">${n===1?'dia seguido':'dias seguidos'}</p></div>`+
  (planoLib()?planCard()||'<div class="card"><p class="mut">Plano liberado. Adicione um desejo para criar o seu.</p></div>':`<div class="card">${trava(n)}</div>`);
 if(tab==='plan'&&!planoLib())m.innerHTML=`<button class="btn ghost" onclick="go('cfg')">${ic('chevl',18)} Seu espaço</button><h1 style="margin-top:12px">Seu plano</h1><div class="card">${trava(n)}</div>`;
 if(tab==='cfg')m.querySelectorAll('.item').forEach(e=>{const t=e.querySelector('b').textContent;
  if(t==='Meu plano')e.remove();
  if(t.startsWith('Sequência'))e.outerHTML=`<button class="item" onclick="go('recompensas')"><span class="qd">${chama(n,26)}</span><span class="tx2"><b>Recompensas do dia</b><small>${n} ${n===1?'dia seguido':'dias seguidos'}</small></span>${ic('chevr',18)}</button>`});
};
if(USER)render();
})();