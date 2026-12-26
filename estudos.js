/* Manifesta: estudos sobre Lei da Suposição (o dono publica, todos leem) */
(function(){
if(typeof render!=='function')return;

// botão no menu de baixo, antes do de IA
ICP.book='<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>';
TABS.splice(TABS.findIndex(t=>t[0]==='ia'),0,['estudos','book','Estudos']);
$('#nav').dataset.b='';
// o destaque do menu agora divide o espaço por 6
document.head.insertAdjacentHTML('beforeend','<style>@media(max-width:959px){nav .dot{width:calc((100% - 12px)/6)}}</style>');

let lista=null,carregando=0,erro='',ultima='';
const f={id:'',titulo:'',texto:'',link:'',busy:0,msg:'',err:''};

const limparForm=()=>Object.assign(f,{id:'',titulo:'',texto:'',link:'',err:''});
const arrumarLink=v=>{v=v.trim();if(!v)return'';if(!/^https?:\/\//i.test(v))v='https://'+v;
 try{const u=new URL(v);return u.hostname.includes('.')?u.href:''}catch(e){return''}};
const origem=l=>{try{const h=new URL(l).hostname.replace(/^www\./,'');
 return h==='x.com'||h==='twitter.com'?'Abrir no X':/^threads\.(net|com)$/.test(h)?'Abrir no Threads':'Abrir link'}catch(e){return'Abrir link'}};
const motivo=(e,acao)=>e&&e.code==='permission-denied'
 ?'Sem permissão para '+acao+'. Confira as regras da coleção "estudos" no Firebase.'
 :'Não consegui '+acao+' ('+((e&&(e.code||e.message))||'erro')+'). Tente de novo.';

async function carregar(){
 if(!db||!USER||carregando)return;
 carregando=1;erro='';render();
 try{const q=await db.collection('estudos').orderBy('at','desc').limit(100).get();lista=q.docs.map(d=>Object.assign({},d.data(),{id:d.id}))}
 catch(e){erro=motivo(e,'carregar os estudos')}
 carregando=0;render();
}
window.estRecarregar=carregar;
window.estCampo=(k,v)=>{f[k]=v};

window.estPublicar=async()=>{
 if(f.busy||!isOwner())return;
 const titulo=f.titulo.trim(),texto=f.texto.trim(),link=arrumarLink(f.link);
 f.msg='';f.err='';
 if(!titulo){f.err='Escreva um título.';return render()}
 if(!link){f.err='Cole um link válido.';return render()}
 f.busy=1;render();
 try{const dados={titulo:titulo.slice(0,100),texto:texto.slice(0,600),link};
  if(f.id)await db.collection('estudos').doc(f.id).update(dados);
  else await db.collection('estudos').add(Object.assign(dados,{at:Date.now()}));
  const editou=f.id;limparForm();f.msg=editou?'Alterações salvas.':'Publicado.';f.busy=0;carregar()}
 catch(e){f.busy=0;f.err=motivo(e,'publicar');render()}
};
window.estEditar=id=>{const x=(lista||[]).find(y=>y.id===id);if(!x)return;
 Object.assign(f,{id,titulo:x.titulo,texto:x.texto||'',link:x.link,msg:'',err:''});render();$('#estform').scrollIntoView({behavior:'smooth'})};
window.estCancelar=()=>{limparForm();f.msg='';render()};
window.estApagar=async id=>{
 if(!isOwner()||!confirm('Apagar esta publicação?'))return;
 try{await db.collection('estudos').doc(id).delete();if(f.id===id)limparForm();f.msg='Publicação apagada.';carregar()}
 catch(e){f.err=motivo(e,'apagar');render()}
};

const post=(x,dono)=>`<div class="card"><h3>${esc(x.titulo)}</h3>${x.texto?`<p class="out mut">${esc(x.texto)}</p>`:''}
<a class="btn" style="width:100%;text-decoration:none" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">${origem(x.link)}</a>
${dono?`<div class="row" style="margin-top:8px"><button class="btn ghost" onclick="estEditar('${x.id}')">Editar</button><button class="btn ghost" onclick="estApagar('${x.id}')">Apagar</button></div>`:''}</div>`;

const posts=(dono,vazio)=>{
 if(erro)return`<div class="card"><p class="amsg">${esc(erro)}</p><button class="btn ghost" style="width:100%" onclick="estRecarregar()">Tentar de novo</button></div>`;
 if(!lista)return`<div class="card"><p class="mut">Carregando…</p></div>`;
 return lista.length?lista.map(x=>post(x,dono)).join(''):`<div class="card"><p class="mut">${vazio}</p></div>`;
};

const formulario=()=>`<div id="estform" class="card"><h3>${f.id?'Editar publicação':'Nova publicação de estudo'}</h3>
<input maxlength="100" placeholder="Título" value="${esc(f.titulo)}" oninput="estCampo('titulo',this.value)">
<textarea rows="3" maxlength="600" placeholder="Sobre o que é (opcional)" oninput="estCampo('texto',this.value)">${esc(f.texto)}</textarea>
<input type="url" inputmode="url" autocapitalize="off" placeholder="Link do Threads ou do X" value="${esc(f.link)}" oninput="estCampo('link',this.value)">
${f.err?`<div class="amsg">${esc(f.err)}</div>`:''}${f.msg?`<div class="ainf">${esc(f.msg)}</div>`:''}
<button class="btn" style="width:100%;margin-top:6px" onclick="estPublicar()" ${f.busy?'disabled':''}>${f.busy?'Salvando…':f.id?'Salvar alterações':'Publicar'}</button>
${f.id?'<button class="btn ghost" style="width:100%;margin-top:8px" onclick="estCancelar()">Cancelar edição</button>':''}</div>`;

const renderAntes=render;
render=function(){
 renderAntes();
 if(!(S.prof&&S.prof.done)||!USER)return;
 const m=$('#m');
 if(tab==='estudos')m.innerHTML=`<h1>Estudos</h1><p class="mut" style="text-align:center">Aprenda sobre a Lei da Suposição.</p>`+posts(false,'Ainda não há estudos publicados. Volte em breve.');
 if(tab==='admin'&&isOwner()){const h=m.querySelector('h1');
  if(h)h.insertAdjacentHTML('afterend',formulario()+`<div><div class="sec">Estudos publicados</div>${posts(true,'Nenhuma publicação ainda.')}</div>`)}
 // busca de novo sempre que a pessoa entra em uma dessas telas
 if(tab!==ultima){ultima=tab;if(tab==='estudos'||tab==='admin')carregar()}
};
if(USER)render();
})();