/* "Find my other versions" (founder, 2026-12-30): the bookshelf looks in the backup folder for
   books and versions written on other devices, compares them with the ones here, and brings one
   over only when the writer says so. The looking and comparing happen in src/versions.ts. */
const VERS=(()=>{
  const $=id=>document.getElementById(id), es=()=>LANG==="es", L=(en,sp)=>es()?sp:en;
  const num=n=>fmt(n)+" "+(n===1?L("word","palabra"):L("words","palabras"));
  const here=()=>MuseNative.web?L("This device","Este dispositivo"):L("This phone","Este celular");
  let list=null, at=null, armed=false, armTimer=null, busy=false;
  const box=()=>$("vers");
  function day(s){
    const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s||""); if(!m) return "";
    const d=new Date(+m[1],m[2]-1,+m[3]), now=new Date(), n=Math.round((new Date(now.toDateString())-d)/864e5);
    const w=n<=0?L("today","hoy"):n===1?L("yesterday","ayer"):(es()?"el ":"")+d.toLocaleDateString(es()?"es-MX":"en-US",{day:"numeric",month:"long",year:d.getFullYear()===now.getFullYear()?undefined:"numeric"});
    return L("last written ","última escritura: ")+w;
  }
  const meta=v=>[num(v.words),day(v.written)].filter(Boolean).join(" · ");
  const name=v=>v.device||L("Older copy, no device name","Copia antigua, sin nombre de dispositivo");
  function show(html, focus){
    box().innerHTML=html; box().hidden=false; document.documentElement.classList.add("on-vers");
    window.scrollTo(0,0); const h=box().querySelector("h2"); if(h && focus!==false){ h.tabIndex=-1; h.focus({preventScroll:true}); }
  }
  function close(){ list=at=null; box().hidden=true; box().innerHTML=""; document.documentElement.classList.remove("on-vers"); window.scrollTo(0,0); }
  const back=(to,label)=>`<button class="ghost v-back" data-v="${to}">‹ ${label}</button>`;
  const head=`<h2>${"%"}</h2>`, title=()=>head.replace("%",L("My other versions","Mis otras versiones"));
  const error=()=>L("Couldn't open the folder with your copies. Check your internet and try again.","No se pudo abrir la carpeta de tus copias. Revisa tu internet e inténtalo otra vez.");

  async function look(pick){
    if(busy) return; busy=true;
    show(back("close",L("My books","Mis libros"))+title()+`<p class="v-wait" role="status">${L("Looking in the folder where your copies are… It can take a minute.","Buscando en la carpeta de tus copias… Puede tardar un minuto.")}</p>`);
    try{
      const r=await (pick?MuseNative.versionsPick():MuseNative.versions());
      if(box().hidden) return; // left while it was looking
      if(!r) return close();
      if(!r.folder) return noFolder(r);
      list=r; drawList();
    }catch(e){ if(!box().hidden) show(back("close",L("My books","Mis libros"))+title()+`<p>${error()}</p><button class="act" data-v="look">${L("Try again","Intentar otra vez")}</button>`); }
    finally{ busy=false; }
  }
  function noFolder(r){
    const can=r.canFolder!==false;
    show(back("close",L("My books","Mis libros"))+title()+
      `<p>${can?L("Moonbook needs to know where your copies are. Pick the main folder where all your devices save them.","Moonbook necesita saber dónde están tus copias. Elige la carpeta principal donde las guardan todos tus dispositivos.")
        :L("This browser can't look inside folders. Pick the backup files yourself: their names say “app backup, don't open”.","Este navegador no puede ver dentro de tus carpetas. Elige tú los archivos: su nombre dice «respaldo de la app, no abrir».")}</p>
      <div class="v-acts">${can?`<button class="act" data-v="folder">${L("Pick the folder","Elegir la carpeta")}</button>`:""}${r.pick?`<button class="${can?"ghost":"act"}" data-v="pick">${L("Pick backup files","Elegir archivos")}</button>`:""}</div>`);
  }
  function says(v){
    const re=v.edited?" "+(v.edited===1?L("1 paragraph is worded differently.","1 párrafo está escrito de otra forma."):L(v.edited+" paragraphs are worded differently.",v.edited+" párrafos están escritos de otra forma.")):"";
    return v.verdict==="same"?L("The same as here.","Igual que aquí.")
      :v.verdict==="ahead"?L("Has "+num(v.onlyTheirs)+" that aren't here.","Tiene "+num(v.onlyTheirs)+" que no están aquí.")+re
      :v.verdict==="behind"?L("Nothing new. The one here has "+num(v.onlyMine)+" more.","Nada nuevo. La de aquí tiene "+num(v.onlyMine)+" más.")+re
      :v.verdict==="both"?L("Each one has something the other doesn't: "+num(v.onlyTheirs)+" only there, "+num(v.onlyMine)+" only here.","Cada una tiene algo que la otra no: "+num(v.onlyTheirs)+" solo allá, "+num(v.onlyMine)+" solo aquí.")+re
      :v.verdict==="edited"?L("The same story.","La misma historia.")+re
      :L("The same text. Only the plan or the notes are different.","El mismo texto. Solo cambian el plan o las notas.");
  }
  function drawList(){
    at=null;
    const tag=`<span class="v-new">${L("newest","la más nueva")}</span>`;
    const books=list.books.map((g,i)=>{
      // "Newest" only when one version was really written on a later day than all the others.
      const days=[g.written||"",...g.versions.map(v=>v.written)], top=days.slice().sort().pop(), one=days.filter(d=>d===top).length===1;
      const rows=g.versions.map((v,j)=>`<div class="v-row"><div class="v-who"><b>${esc(name(v))}</b>${one&&v.written===top&&days.length>1&&(g.id||g.versions.length>1)?tag:""}</div>
        <div class="shelf-meta">${meta(v)}</div>${g.id?`<p>${says(v)}</p>`:""}
        ${!g.id?`<button class="act" data-v="add" data-n="${v.n}">${L("Add to my books","Agregar a mis libros")}</button>`:v.verdict==="same"?"":`<button class="${v.verdict==="behind"?"ghost":"act"}" data-v="open" data-i="${i}" data-j="${j}">${L("Compare","Comparar")}</button>`}</div>`).join("");
      return `<div class="v-book"><h3>${esc(g.title||L("Untitled book","Libro sin título"))}</h3>
        ${g.id?`<div class="v-row v-here"><div class="v-who"><b>${here()}</b>${one&&g.written===top?tag:""}</div><div class="shelf-meta">${meta(g)}</div></div>`:`<p class="v-note">${L("Not on this device yet.","Todavía no está en este dispositivo.")}</p>`}${rows}</div>`;
    }).join("");
    show(back("close",L("My books","Mis libros"))+title()+
      (books||`<p>${L("Nothing from your other devices yet. When another device backs up to this same folder, its books appear here.","Todavía no hay nada de tus otros dispositivos. Cuando otro guarde sus copias en esta misma carpeta, sus libros aparecerán aquí.")}</p>`)+
      (list.unread?`<p class="v-note">⚠ ${L("Some files or folders couldn't be read, so something may be missing.","No se pudieron leer algunos archivos o carpetas, así que puede faltar algo.")}</p>`:"")+
      `<p class="v-note">${L("Missing something recent? Open that book on the other device and close it, so it saves a copy. Drive can take a few minutes to show it.","¿Falta algo reciente? Abre ese libro en el otro dispositivo y ciérralo para que guarde una copia. Drive puede tardar unos minutos en mostrarla.")}</p>
      <button class="ghost" data-v="look">${L("Look again","Buscar otra vez")}</button>`);
  }
  const PLAN={contract:["the book's details","los datos del libro"],premise:["the premise","la premisa"],bible:["characters and places","personajes y lugares"],beats:["the outline","la estructura"],scenes:["scene cards","las tarjetas de escena"],ideas:["ideas","las ideas"],moon:["the Moon's opinions","las opiniones de la Luna"]};
  function partName(p,kind){
    const K={dedication:["Dedication","Dedicatoria"],prologue:["Prologue","Prólogo"],epilogue:["Epilogue","Epílogo"]}[p.kind];
    const W={play:["Act","Acto"],screen:["Sequence","Secuencia"],kids:["Page","Página"],game:["Quest","Misión"]}[kind]||["Chapter","Capítulo"];
    const a=K?L(...K):p.chapter?L(...W)+" "+p.chapter:"";
    return [a,p.title&&p.title!==a?p.title:""].filter(Boolean).join(" · ")||L("Untitled scene","Escena sin título");
  }
  async function open(i,j){
    if(busy) return; busy=true;
    const g=list.books[i], v=g.versions[j];
    try{ const c=await MuseNative.versionCompare(v.n,g.id); at={g,v,c}; armed=false; drawCompare(); }
    catch(e){ toast(L("Couldn't compare them.","No se pudieron comparar.")); }
    finally{ busy=false; }
  }
  function acts(){
    const {v}=at, both=v.verdict==="both", no=v.verdict==="behind", main=both||no?"ghost":"act";
    return `<button class="${main}${armed?" v-armed":""}" data-v="replace">${armed?L("Tap again to use it here","Toca otra vez para usarla aquí"):L("Bring it here","Traerla aquí")}</button>
      <button class="${both?"act":"ghost"}" data-v="both">${L("Keep both","Quedarme con las dos")}</button>`;
  }
  function drawCompare(){
    const {g,v,c}=at, who=esc(name(v));
    const st=p=>p.state==="same"?L("the same","igual"):p.state==="theirs"?L("only there","solo allá"):p.state==="mine"?L("only here","solo aquí")
      :[p.theirs?"+"+num(p.theirs)+L(" there"," allá"):"",p.mine?"+"+num(p.mine)+L(" here"," aquí"):"",p.edited?p.edited+" "+(p.edited===1?L("reworded","con cambios"):L("reworded","con cambios")):"",p.extra?L("choices or lines","opciones o diálogos"):""].filter(Boolean).join(" · ");
    let first=true;
    const parts=c.parts.map(p=>{
      const label=`<span class="v-part">${esc(partName(p,c.kind))}</span><span class="v-st">${st(p)}</span>`;
      if(p.state==="same" || !p.hunks.some(h=>h.p)) return `<div class="v-same">${label}</div>`;
      const body=p.hunks.map(h=>h.t==="same"?`<div class="v-skip">${h.n===1?L("1 paragraph the same","1 párrafo igual"):L(h.n+" paragraphs the same",h.n+" párrafos iguales")}</div>`
        :`<div class="v-${h.t}"><span class="v-side">${h.t==="mine"?here():who}</span>${h.p.map(x=>`<p>${esc(x)}</p>`).join("")}</div>`).join("");
      const o=first; first=false;
      return `<details${o?" open":""}><summary>${label}</summary>${body}</details>`;
    }).join("");
    const plan=c.plan.length&&v.verdict!=="same"?`<p class="v-note">${L("Also different: ","También cambia: ")}${c.plan.map(k=>L(...PLAN[k])).join(", ")}.</p>`:"";
    show(back("list",L("Other versions","Otras versiones"))+`<h2>${esc(g.title)}</h2>
      <div class="v-two"><div class="v-key-mine"><b>${here()}</b><span class="shelf-meta">${meta(g)}</span></div><div class="v-key-theirs"><b>${who}</b><span class="shelf-meta">${meta(v)}</span></div></div>
      <p class="v-says">${says(v)}</p>${plan}
      <div class="v-acts" id="versActs">${acts()}</div>
      <p class="v-note">${L("“Bring it here” replaces the one here, after saving a copy of it. “Keep both” adds the other as a separate book.","«Traerla aquí» reemplaza la de aquí, después de guardar una copia. «Quedarme con las dos» agrega la otra como libro aparte.")}</p>
      ${parts}`);
  }
  async function use(n,how,id,said){
    if(busy) return; busy=true;
    box().querySelectorAll("button").forEach(b=>b.disabled=true);
    try{ const books=await MuseNative.versionUse(n,how,id); close(); SHELF.set(books); toast(said); }
    catch(e){ box().querySelectorAll("button").forEach(b=>b.disabled=false); toast(L("It didn't work. Your book here hasn't changed.","No se pudo. Tu libro de aquí no cambió.")); }
    finally{ busy=false; }
  }
  document.addEventListener("click", async e=>{
    const b=e.target.closest("[data-v]"); if(!b || b.disabled) return;
    const v=b.dataset.v;
    if(v==="close") return close();
    if(v==="list") return drawList();
    if(v==="look") return look();
    if(v==="pick") return look(true);
    if(v==="folder"){ try{ if(await MuseNative.backupFolder()) look(); }catch(x){ toast(error()); } return; }
    if(v==="open") return open(+b.dataset.i,+b.dataset.j);
    if(v==="add") return use(+b.dataset.n,"add",null,L("Added to your books.","Agregado a tus libros."));
    if(v==="both") return use(at.v.n,"both",at.g.id,L("Now you have both.","Ahora tienes las dos."));
    if(v==="replace"){
      clearTimeout(armTimer);
      if(!armed){ armed=true; $("versActs").innerHTML=acts(); armTimer=setTimeout(()=>{ armed=false; if(at && $("versActs")) $("versActs").innerHTML=acts(); },5000); return; }
      armed=false;
      use(at.v.n,"replace",at.g.id,L("Done. A copy of the one you had here is saved.","Listo. La que tenías aquí quedó guardada en una copia."));
    }
  });
  return {look};
})();
