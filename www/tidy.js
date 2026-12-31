/* ============================================================
   TIDY MY TEXT: signs and spacing, put right when the writer asks (founder, 2026-12-31:
   never while writing, so the flow isn't touched). No AI, no internet.
   - Looks at one part or the whole book, groups what it finds, changes nothing until "Fix".
   - SURE groups come ticked (one right answer). ASK groups depend on meaning: they come unticked.
   - The rules follow the language of the TEXT (not of the app) and the kind of writing.
   - One tap undoes it all; a part written in since then is left as it is.
   scan() is plain text in, edits out: {s, e, rep, g}. Edits never overlap.
   ============================================================ */
window.TIDY=(function(){
const L=(a,b)=>LANG==="es"?b:a;
const UP="A-ZÁÉÍÓÚÜÑ", LO="a-záéíóúüñ", LET=UP+LO;
const GROUPS={
  spaces:["Extra spaces","Espacios de más"],
  before:["Space before a sign","Espacio antes de un signo"],
  after:["Missing space after a sign","Falta un espacio después de un signo"],
  dots:["Three dots, as one sign","Puntos suspensivos, en un solo signo"],
  quotes:["Curly quotes and apostrophes","Comillas y apóstrofos de imprenta"],
  dash:["Long dashes for dialogue","Rayas de diálogo"],
  heads:["Scene headings in capitals","Encabezados de escena en mayúsculas"],
  names:["Character names in capitals","Nombres de personajes en mayúsculas"],
  open:["Missing ¿ or ¡","Falta ¿ o ¡"],
  accents:["Missing accents","Faltan acentos"],
  caps:["Capital letter after a period","Mayúscula después de un punto"],
  comma:["Comma before “pero”","Coma antes de «pero»"]
};
const ASK=["open","accents","caps","comma"];
// Only words that are always written with an accent: "mas", "sabia", "papa" or "esta" depend on meaning, so they aren't here.
const ACC={};
("también después además jamás todavía así aquí ahí allí allá acá detrás atrás quizás quizá día días había habías habían habíamos tenía tenían teníamos quería querían podía podían "+
 "decía decían hacía hacían sentía sentían vivía vivían corazón razón fácil difícil fáciles difíciles música teléfono país países rápido rápida árbol árboles lápiz café  "+
 "través según ningún algún están estábamos éramos íbamos sábado miércoles única únicos último últimos última últimas próximo próxima página páginas cárcel ángel jardín sillón camión avión adiós "+
 "pequeñísimo muchísimo muchísima muchísimas muchísimos").split(" ").forEach(w=>{ ACC[w.normalize("NFD").replace(/[\u0301]/g,"").normalize("NFC")]=w; });
["hacia","ultimo","rapido"].forEach(w=>delete ACC[w]); // "hacia" is a word of its own

/** Is this text Spanish? By its small words, which no text can avoid; short texts follow the book, then the app. */
function isEs(tx, fallback){
  const w=" "+tx.toLowerCase().replace(/[^a-záéíóúüñ]+/g," ")+" ";
  const n=l=>l.reduce((a,x)=>a+w.split(" "+x+" ").length-1,0);
  const e=n(["el","la","los","que","de","y","en","una","con","no","por","se"]), i=n(["the","and","of","to","was","with","you","that","it","is","his","her"]);
  return e+i<4 ? fallback : e>i;
}
const match=(s,c,to)=> c===c.toUpperCase() && c!==c.toLowerCase() ? to[0].toUpperCase()+to.slice(1) : to;

function scan(tx, o){
  const out=[], es=o.es, kind=o.kind||"", script=kind==="play"||kind==="screen";
  const add=(g,s,e,rep)=>{ if(tx.slice(s,e)!==rep && !skip.some(([a,b])=>s<b && e>a)) out.push({g,s,e,rep}); };
  const each=(re,f)=>{ for(const m of tx.matchAll(re)) f(m, m.index); };
  // Addresses and e-mails keep their own dots.
  const skip=[]; each(/\S*(?:https?:|www\.|@\w)\S*/gi,(m,i)=>skip.push([i,i+m[0].length]));
  const SP="[ \\u00a0]", re=(s,f="g")=>new RegExp(s,f);

  /* --- one right answer --- */
  each(re(`(\\S)(${SP}{2,})(?=\\S)`),(m,i)=>add("spaces",i+1,i+1+m[2].length, / [,;:.!?]/.test(" "+tx[i+1+m[2].length]) ? "" : " "));
  if(!script) each(re(`^${SP}+(?=\\S)`,"gm"),(m,i)=>add("spaces",i,i+m[0].length,""));
  each(re(`([${LET}\\d"”»)])(${SP})([,;:.!?])(?=[\\s\\u00a0"”»]|$)`,"gm"),(m,i)=>add("before",i+1,i+2,""));
  each(re(`([${LET}])(${SP})[,;](?=[${LET}])`),(m,i)=>add("before",i+1,i+2,""));
  each(re(`([(¿¡“«])(${SP}+)(?=[${LET}])`),(m,i)=>add("before",i+1,i+1+m[2].length,""));
  each(re(`([${LET}]${SP}?[,;])(?=[${LET}¿¡])`),(m,i)=>{ const a=i+m[0].length; add("after",a,a," "); });
  each(re(`([${LO}]{2}[.?!…])(?=[¿¡]?[${UP}][${LO}])`),(m,i)=>add("after",i+3,i+3," "));
  each(/(^|[^.])\.{3}(?!\.)/gm,(m,i)=>{ const a=i+m[1].length; add("dots",a,a+3,"…"); });
  // Straight quotes: only when the line's marks pair up cleanly.
  let at=0;
  for(const line of tx.split("\n")){
    const q=[]; for(let k=0;k<line.length;k++) if(line[k]==='"') q.push(k);
    const ok=q.length%2===0 && q.every((k,n)=> n%2===0
      ? (k===0 || /[\s\u00a0([—¿¡-]/.test(line[k-1])) && /[^\s\u00a0]/.test(line[k+1]||" ")
      : /[^\s\u00a0]/.test(line[k-1]) && (k===line.length-1 || /[\s\u00a0.,;:!?…)\]—-]/.test(line[k+1])));
    if(ok) q.forEach((k,n)=>add("quotes",at+k,at+k+1,n%2?"”":"“"));
    // Dialogue: a line of speech opens with a long dash (many type ".-" for it, as on a typewriter). A plain list (no sign at its end) stays a list.
    if(es && !script){
      const m=line.match(/^([ \u00a0]*)(\.-{1,2}|-{1,2}|–|—)([ \u00a0]*)(?=[¿¡“"«…A-ZÁÉÍÓÚÜÑa-záéíóúüñ])/);
      if(m && (m[2]==="—" ? m[3] : m[2][0]==="." || /[.!?…,:;—”»"-][ \u00a0]*$/.test(line))){
        const a=at+m[1].length; add("dash",a,a+m[2].length+m[3].length,"—");
        for(const v of line.matchAll(/[ \u00a0](-{1,2}|–)[ \u00a0]?(?=(?:dijo|digo|dije|respondió|respondí|contestó|contesté|preguntó|pregunté|gritó|grité|murmuró|susurró|exclamó|añadió|insistió|pensó|pensé)(?![a-záéíóúüñ]))/g))
          add("dash",at+v.index+1,at+v.index+v[0].length,"—");
      }
    }
    at+=line.length+1;
  }
  each(re(`[${LET}]'(?=[${LET}])`),(m,i)=>add("quotes",i+1,i+2,"’"));
  if(kind!=="screen"){
    each(re(`([${LET},”"])(${SP}?)--(${SP}?)(?=[${LET}“"¿¡])`),(m,i)=>add("dash",i+1+m[2].length,i+3+m[2].length,"—"));
    if(!es) each(re(`([${LET},])${SP}[-–]${SP}(?=[${LET}“"])`),(m,i)=>add("dash",i+2,i+3,"—"));
  }
  if(kind==="screen") each(/^[ \u00a0]*((?:int|ext|int\.?\/ext)\.? .*)$/gim,(m,i)=>{ if(/^(int|ext)[./ ]/i.test(m[1]) && m[1].length<80){ const a=i+m[0].length-m[1].length; add("heads",a,a+m[1].length,m[1].toUpperCase()); } });
  if(script){
    const seen={}, cue=re(`^${SP}*([${UP}][${LET}'’.-]*(?: [${UP}][${LET}'’.-]*){0,2})(?=${SP}*(?:\\([^)\\n]*\\))?:)`,"gm");
    each(cue,m=>{ const k=m[1].toUpperCase(); seen[k]=(seen[k]||0)+1; });
    each(cue,(m,i)=>{ if(seen[m[1].toUpperCase()]>1){ const a=i+m[0].length-m[1].length; add("names",a,a+m[1].length,m[1].toUpperCase()); } });
  }

  /* --- depends on meaning: shown, never ticked --- */
  if(es){
    each(/[^.!?…\n]*[!?]/g,(m,i)=>{
      const end=m[0].slice(-1), mark=end==="?"?"¿":"¡", seg=m[0].slice(0,-1);
      if(!seg.trim() || /[¿¡]/.test(seg)) return;
      let a=seg.match(/^[\s\u00a0—–"“«(-]*/)[0].length;
      const w=[...seg.matchAll(/[,;:—][ \u00a0]*(?=(?:y |o |pero |entonces )?(?:por qu[eé]|qu[eé]|qui[eé]n|c[oó]mo|cu[aá]ndo|cu[aá]nto|cu[aá]l|d[oó]nde|ad[oó]nde)(?![a-záéíóúüñ]))/gi)].pop();
      if(w && end==="?") a=w.index+w[0].length;
      add("open",i+a,i+a,mark);
    });
    each(re(`(^|[^${LET}])([${LET}]+)(?![${LET}])`,"gm"),(m,i)=>{
      const w=m[2], a=i+m[1].length, low=w.toLowerCase();
      const to=ACC[low] || (/[a-z]{2}[cs]ion$/.test(low) ? low.slice(0,-3)+"ión" : "");
      if(to) add("accents",a,a+w.length, w===w.toUpperCase()&&w.length>1 ? to.toUpperCase() : match(low,w[0],to));
    });
    each(re(`([${LO}])(${SP})(?=pero${SP}[${LO}])`),(m,i)=>add("comma",i+1,i+1,","));
  } else each(/(^|[\s\u00a0“"(—])i(?=[\s\u00a0,;]|['’](?:m|ll|ve|d)\b)/gm,(m,i)=>{ const a=i+m[1].length; add("caps",a,a+1,"I"); });
  each(re(`([${LO}]{4}\\.)(${SP}+)([${LO}])(?=[${LO}]*[\\s\\u00a0,])`),(m,i)=>{ const a=i+m[0].length-1; add("caps",a,a+1,m[3].toUpperCase()); });

  // Two rules on the same letters: the first one stays, the other is found on the next look.
  const rank=Object.keys(GROUPS);
  out.sort((a,b)=>rank.indexOf(a.g)-rank.indexOf(b.g));
  const keep=[]; out.forEach(x=>{ if(!keep.some(y=> x.s<y.e && x.e>y.s || x.s===y.s && x.e===y.e)) keep.push(x); });
  return keep.sort((a,b)=>a.s-b.s||a.e-b.e);
}

/* ---------- the part's own formatting stays: edits go into its pieces of text ---------- */
function lines(box){ // each block (or loose run of text) with its pieces; <br> counts as a line break
  const all=[]; let cur=null;
  const open=()=>{ cur={tx:"",parts:[]}; all.push(cur); };
  (function walk(n){ n.childNodes.forEach(c=>{
    if(c.nodeType===3){ if(!cur) open(); cur.parts.push({n:c,at:cur.tx.length}); cur.tx+=c.nodeValue; }
    else if(c.nodeType===1){ if(c.tagName==="BR"){ if(!cur) open(); cur.tx+="\n"; }
      else if(/^(P|DIV|H\d|BLOCKQUOTE|LI)$/.test(c.tagName)){ cur=null; walk(c); cur=null; } else walk(c); }
  }); })(box);
  return all;
}
function boxOf(html){ const b=document.createElement("div"); b.innerHTML=sanitizeHTML(html||""); return b; }
function look(s, o){ // → what was found in this part
  const found=[], ls=lines(boxOf(s.html));
  const es=o.es===undefined ? isEs(ls.map(l=>l.tx).join(" "), o.bookEs) : o.es;
  ls.forEach((l,n)=>scan(l.tx,{es,kind:o.kind}).forEach(x=>found.push(Object.assign(x,{line:n, scene:s, tx:l.tx, on:!ASK.includes(x.g)}))));
  return found;
}
function put(html, edits){
  const box=boxOf(html), ls=lines(box);
  edits.slice().sort((a,b)=>b.line-a.line||b.s-a.s||b.e-a.e).forEach(x=>{
    const ps=ls[x.line].parts; let left=x.rep, done=false;
    // From the last piece to the first, so earlier positions stay true; the new sign goes into the piece where the change starts.
    for(let k=ps.length-1;k>=0;k--){
      const p=ps[k], len=p.len===undefined?(p.len=p.n.nodeValue.length):p.len, a=Math.max(x.s,p.at), b=Math.min(x.e,p.at+len);
      const owns=!done && x.s>=p.at && (x.s<p.at+len || x.s===x.e && x.s===p.at+len);
      if(a<b || owns){ const v=p.n.nodeValue, i=a-p.at, j=Math.max(i,b-p.at); p.n.nodeValue=v.slice(0,i)+(owns?left:"")+v.slice(j); if(owns) done=true; }
    }
  });
  return box.innerHTML;
}

/* ---------- the sheet ---------- */
let st=null; // {scope, es, found, result}
let undo=null;
const here=()=>DB.scenes[Math.min(DB.ui.scene||0, DB.scenes.length-1)];
const kind=()=> (window.G && G.bookKind && G.bookKind()) || "";
function find(){
  const list=st.scope==="part" ? [here()] : DB.scenes, all=DB.scenes.map(s=>s.text||"").join(" ");
  const bookEs=isEs(all, LANG==="es");
  st.found=[]; list.filter(Boolean).forEach(s=>st.found.push(...look(s,{es:st.es,bookEs,kind:kind()})));
  st.reads= st.es===undefined ? (st.scope==="part" ? isEs((here()||{}).text||"",bookEs) : bookEs) : st.es;
}
function open(scope){
  try{ commitEditor(); }catch(e){}
  if(!DB.scenes.some(s=>(s.text||"").trim())) return toast(L("There's no written text yet.","Todavía no hay texto escrito."));
  if(document.activeElement && document.activeElement.blur) document.activeElement.blur();
  st={scope:scope||"part"}; if(st.scope==="part" && !((here()||{}).text||"").trim()) st.scope="book";
  find(); draw(); const h=document.querySelector("#tidy h2"); if(h) h.focus();
}
function close(){ st=null; const el=document.getElementById("tidy"); if(el) el.remove(); }
const cut=(x,rep)=>{ // the words around the change, before and after it
  let a=Math.max(0,x.s-18), b=Math.min(x.tx.length,x.e+18);
  if(a) a=x.s-(x.tx.slice(a,x.s).replace(/^\S*\s/,"")||x.tx.slice(a,x.s)).length;
  if(b<x.tx.length) b=x.e+(x.tx.slice(x.e,b).replace(/\s\S*$/,"")||x.tx.slice(x.e,b)).length;
  const mid=rep===null?x.tx.slice(x.s,x.e):rep;
  return esc(x.tx.slice(a,x.s))+(mid?`<b>${esc(mid).replace(/[ \u00a0]/g,"␣")}</b>`:"")+esc(x.tx.slice(x.e,b));
};
const row=x=>`<span class="ti-ex"><span class="ti-was">${cut(x,null)}</span><span class="ti-now"><i aria-hidden="true">→</i> ${cut(x,x.rep)}</span></span>`;
const things=n=>L(n===1?"1 thing":fmt(n)+" things", n===1?"1 cosa":fmt(n)+" cosas");
const MAX=60;
function groupHtml(g){
  const xs=st.found.filter(x=>x.g===g); if(!xs.length) return "";
  const on=xs.filter(x=>x.on).length;
  return `<div class="ti-g" data-tg="${g}">
    <label class="ti-h"><input type="checkbox" data-tgroup="${g}" ${on===xs.length?"checked":""}><span><b>${esc(L(...GROUPS[g]))}</b><small>${on&&on<xs.length?fmt(on)+L(" of "," de "):""}${fmt(xs.length)}</small></span></label>
    ${row(xs[0])}
    ${xs.length>1?`<details class="ti-all"><summary>${L("See them one by one","Verlas una por una")}</summary><div data-tlist="${g}"></div></details>`:""}</div>`;
}
function listHtml(g){
  const xs=st.found.filter(x=>x.g===g);
  return xs.slice(0,MAX).map(x=>`<label class="ti-i"><input type="checkbox" data-tone="${st.found.indexOf(x)}" ${x.on?"checked":""}>${row(x)}</label>`).join("")+
    (xs.length>MAX?`<p class="ti-note">${L("And ","Y ")+fmt(xs.length-MAX)+L(" more. Fix these first, then look again."," más. Arregla estas primero y vuelve a buscar.")}</p>`:"");
}
function draw(){
  let el=document.getElementById("tidy"); if(!el){ el=document.createElement("div"); el.id="tidy"; el.className="g-own"; document.body.appendChild(el); }
  const top=el.querySelector(".ti-sheet"), y=top?top.scrollTop:0;
  const sure=Object.keys(GROUPS).filter(g=>!ASK.includes(g)).map(groupHtml).join(""), ask=ASK.map(groupHtml).join("");
  const body= st.result ? `<p class="ti-ok">✓ ${L("Fixed ","Listo: ")+things(st.result.n)+L(".",st.result.n===1?" arreglada.":" arregladas.")}</p>
      <p class="ti-note">${L("Read it once more. If something isn't how you meant it, undo everything or change it by hand.","Léelo una vez más. Si algo no quedó como querías, deshaz todo o cámbialo a mano.")}</p>
      <div class="ti-foot"><button class="ghost" data-t="undo">${L("Undo all of it","Deshacer todo")}</button><button class="act" data-t="close">${L("Done","Listo")}</button></div>`
    : `<div class="ti-row" role="group" aria-label="${L("Where to look","Dónde buscar")}"><button class="g-chip" data-t="part" aria-pressed="${st.scope==="part"}">${L("This part","Esta parte")}</button><button class="g-chip" data-t="book" aria-pressed="${st.scope==="book"}">${L("The whole book","Todo el libro")}</button></div>
      <p class="ti-note">${st.reads?L("Read as Spanish.","Leído como español."):L("Read as English.","Leído como inglés.")} <button class="g-link" data-t="lang">${st.reads?L("It's English","Es inglés"):L("It's Spanish","Es español")}</button></p>
      ${sure?`<h3>${L("Signs and spacing","Signos y espacios")}</h3>${sure}`:""}
      ${ask?`<h3>${L("Your call","Tú decides")}</h3><p class="ti-note">${L("These depend on what you mean. Tick the ones you want.","Estas dependen de lo que quieres decir. Marca las que quieras.")}</p>${ask}`:""}
      ${sure||ask?"":`<p class="ti-ok">✓ ${L("Nothing to fix here.","Aquí no hay nada que arreglar.")}</p>`}
      ${undo?`<button class="g-link" data-t="undo">${L("Undo the last tidy","Deshacer el último arreglo")}</button>`:""}
      <div class="ti-foot"><button class="ghost" data-t="close">${sure||ask?L("Leave it as it is","Dejarlo como está"):L("Close","Cerrar")}</button>${sure||ask?`<button class="act" data-t="fix" id="tiFix"></button>`:""}</div>`;
  el.innerHTML=`<div class="g-scrim" data-t="close"></div><div class="g-sheet ti-sheet" role="dialog" aria-modal="true" aria-labelledby="tiT"><h2 id="tiT" tabindex="-1">${L("Tidy my text","Arreglar mi texto")}</h2>
    ${st.result?"":`<p class="ti-note">${L("Nothing changes until you tap Fix. Your words stay yours: only signs, spaces and accents.","Nada cambia hasta que toques Arreglar. Tus palabras no se tocan: solo signos, espacios y acentos.")}</p>`}${body}</div>`;
  el.querySelector(".ti-sheet").scrollTop=y; count();
}
function count(){ const b=document.getElementById("tiFix"); if(!b) return; const n=st.found.filter(x=>x.on).length; b.disabled=!n; b.textContent=n?L("Fix ","Arreglar ")+things(n):L("Nothing ticked","Nada marcado"); }
function heads(g){ // the group's own tick and number, after one line changes
  const xs=st.found.filter(x=>x.g===g), on=xs.filter(x=>x.on).length, box=document.querySelector(`#tidy [data-tg="${g}"]`); if(!box) return;
  const c=box.querySelector("[data-tgroup]"); c.checked=on===xs.length; c.indeterminate=on>0&&on<xs.length;
  box.querySelector(".ti-h small").textContent=(on&&on<xs.length?fmt(on)+L(" of "," de "):"")+fmt(xs.length);
}
function write(s,html){ s.html=sanitizeHTML(html); s.text=htmlToText(s.html); }
function refresh(){ // the page being written shows the new text
  save();
  const ed=document.getElementById("draftArea"); if(ed && DB.scenes[edIdx]){ ed.innerHTML=DB.scenes[edIdx].html||""; edDirty=false; edRange=null; }
  if(window.G && G.screen==="finish") G.show("finish"); // a file made before this is out of date
}
function fix(){
  try{ commitEditor(); }catch(e){}
  const by=new Map(); st.found.filter(x=>x.on).forEach(x=>{ if(!by.has(x.scene)) by.set(x.scene,[]); by.get(x.scene).push(x); });
  const was=[]; let n=0;
  by.forEach((xs,s)=>{ const before=s.html; write(s,put(before,xs)); was.push({s,before,after:s.html}); n+=xs.length; });
  undo={book:DB,was}; refresh(); st.result={n}; draw();
}
function back(){
  const u=undo; undo=null; if(!u || u.book!==DB) return close();
  let kept=0; try{ commitEditor(); }catch(e){}
  u.was.forEach(x=>{ if(DB.scenes.includes(x.s) && x.s.html===x.after) { x.s.html=x.before; x.s.text=htmlToText(x.before); } else kept++; });
  refresh(); close();
  toast(kept?L("Undone, except where you've written since.","Deshecho, menos donde ya escribiste algo nuevo."):L("Undone. Your text is as it was.","Deshecho. Tu texto quedó como estaba."));
}
document.addEventListener("click",e=>{
  const o=e.target.closest("[data-tidy]"); if(o) return open(o.dataset.tidy);
  const b=e.target.closest("#tidy [data-t]"); if(!b || !st) return;
  switch(b.dataset.t){
    case "close": return close();
    case "part": case "book": st.scope=b.dataset.t; find(); return draw();
    case "lang": st.es=!st.reads; find(); return draw();
    case "fix": return fix();
    case "undo": return back();
  }
});
document.addEventListener("change",e=>{
  if(!st || !e.target.closest("#tidy")) return; const d=e.target.dataset;
  if(d.tgroup){ st.found.forEach(x=>{ if(x.g===d.tgroup) x.on=e.target.checked; }); const l=document.querySelector(`#tidy [data-tlist="${d.tgroup}"]`); if(l && l.innerHTML) l.innerHTML=listHtml(d.tgroup); heads(d.tgroup); }
  if(d.tone!==undefined){ const x=st.found[+d.tone]; x.on=e.target.checked; heads(x.g); }
  count();
});
document.addEventListener("toggle",e=>{ if(st && e.target.open && e.target.matches && e.target.matches("#tidy details")){ const l=e.target.querySelector("[data-tlist]"); if(!l.innerHTML) l.innerHTML=listHtml(l.dataset.tlist); } },true);
document.addEventListener("keydown",e=>{ if(st && e.key==="Escape") close(); });
return { open, close, scan, put, look, isEs, isOpen:()=>!!st };
})();
