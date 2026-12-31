/* ============================================================
   ONE QUESTION AT A TIME (founder, 2026-12-31: his game book showed that the page
   never said what it needed). In the guided page, for every kind of writing: a small
   question stays above the text, with a finished example, and says when there is enough.
   It never blocks and never writes. The words go straight on the page; only a game's
   choices, and what happens after each one, have boxes of their own.
   On the scene: step = the question it is on (3 or more = all asked), stepW = its words
   when that question began. A scene without step was never asked (every older book).
   DB.ui.stepsOff = "Just let me write", for the whole book.
   ============================================================ */
var STEPS = (function(){
const L=(a,b)=>LANG==="es"?b:a, p=pair=>L(pair[0],pair[1]);
const has=v=>!!String(v||"").trim();

// q: the question. h: what it needs. ex: the same small story, continued from question to question.
const ASK={
fiction:{min:10, q:[
 {q:["Who is here, and what do they want right now?","¿Quién está aquí y qué quiere en este momento?"], h:["Something small is fine: to leave, to hide, to be forgiven.","Puede ser algo pequeño: irse, esconderse, que le perdonen."],
  ex:["Ana wants to leave the house before her mother wakes up.","Ana quiere salir de la casa antes de que despierte su madre."]},
 {q:["What gets in the way?","¿Qué se lo impide?"], h:["A person, a thing, a fear. Keep going on the same page.","Una persona, una cosa, un miedo. Sigue en la misma página."],
  ex:["There's a letter under the door. It has her name on it, in her father's handwriting.","Hay una carta debajo de la puerta. Trae su nombre, con la letra de su padre."]},
 {q:["What is different at the end?","¿Qué cambió al final?"], h:["Something they know, have or feel now that they didn't before.","Algo que ahora sabe, tiene o siente, y antes no."],
  ex:["She takes off her coat, sits on the floor and opens it.","Se quita el abrigo, se sienta en el piso y la abre."]}]},
memoir:{min:10, q:[
 {q:["Where were you, and who was there?","¿Dónde estabas y quién estaba ahí?"], h:["One place, one moment. Not the whole year.","Un lugar, un momento. No todo el año."],
  ex:["The street outside our house, still dark. My father was crouching by the car.","La calle frente a la casa, todavía oscura. Mi padre estaba agachado junto al coche."]},
 {q:["What happened that you still remember?","¿Qué pasó que todavía recuerdas?"], h:["What was done, what was said. Write it the way you remember it.","Qué se hizo, qué se dijo. Escríbelo como lo recuerdas."],
  ex:["He checked the tires, twice. He never said goodbye.","Revisó las llantas, dos veces. Nunca se despidió."]},
 {q:["What did you feel then, and what do you understand now?","¿Qué sentiste entonces y qué entiendes ahora?"], h:["Two short sentences are enough: one for then, one for today.","Bastan dos oraciones cortas: una de entonces, una de hoy."],
  ex:["I was angry for years. Now I think he was afraid we would ask him to stay.","Me duró años el enojo. Hoy creo que tenía miedo de que le pidiéramos quedarse."]}]},
play:{min:8, q:[
 {q:["Who is on stage, and what does each one want?","¿Quién está en el escenario y qué quiere cada quien?"], h:["Put it in parentheses, as a note for the actors.","Ponlo entre paréntesis, como nota para quien actúa."],
  ex:["(ROSA and INÉS pack their mother's kitchen. ROSA wants to finish tonight. INÉS doesn't want to finish at all.)","(ROSA e INÉS empacan la cocina de su madre. ROSA quiere terminar hoy. INÉS no quiere terminar nunca.)"]},
 {q:["What do they say to get it?","¿Qué dicen para conseguirlo?"], h:["The name, then what they say. Three or four lines.","El nombre y luego lo que dice. Tres o cuatro frases."],
  ex:["ROSA: You kept the plates.\nINÉS: (without turning around) Somebody had to keep something.","ROSA: Guardaste los platos.\nINÉS: (sin voltear) Alguien tenía que guardar algo."]},
 {q:["What changes before the lights go down?","¿Qué cambia antes de que se apaguen las luces?"], h:["Something the audience can see or hear.","Algo que el público pueda ver u oír."],
  ex:["(INÉS puts one plate in ROSA's box. Lights out.)","(INÉS pone un plato en la caja de ROSA. Oscuro.)"]}]},
screen:{min:6, q:[
 {q:["What do we see first?","¿Qué es lo primero que vemos?"], h:["Say where and when, then only what the camera sees.","Di dónde y cuándo, y luego solo lo que ve la cámara."],
  ex:["INSIDE. KITCHEN. NIGHT.\nA table set for two.","INTERIOR. COCINA. NOCHE.\nUna mesa puesta para dos."]},
 {q:["What does someone do?","¿Qué hace alguien?"], h:["Something a camera can show. Not what they think.","Algo que una cámara pueda mostrar. No lo que piensa."],
  ex:["Ana looks at the clock. She puts one plate back.","Ana mira el reloj. Guarda un plato."]},
 {q:["What makes us need the next scene?","¿Qué nos hace querer ver la siguiente escena?"], h:["Leave something open: a sound, a look, a door.","Deja algo abierto: un sonido, una mirada, una puerta."],
  ex:["A key turns in the front door. Ana turns off the light.","Una llave gira en la puerta. Ana apaga la luz."]}]},
kids:{min:3, q:[
 {q:["Who is it about, and what do they want?","¿De quién se trata y qué quiere?"], h:["One short sentence is enough.","Con una oración corta basta."],
  ex:["Snail wanted to win the race.","Caracol quería ganar la carrera."]},
 {q:["What goes wrong on this page?","¿Qué sale mal en esta página?"], h:["Something small and easy to draw.","Algo pequeño y fácil de dibujar."],
  ex:["But everybody else had already finished.","Pero ya todos habían llegado."]},
 {q:["What will the child want to see when the page turns?","¿Qué se va a querer ver al dar vuelta a la página?"], h:["Stop just before it happens.","Detente justo antes de que pase."],
  ex:["And then, one drop of rain fell…","Y entonces cayó una gota de lluvia…"]}]},
game:{min:8, q:[
 {q:["What does the player see?","¿Qué ve quien juega?"], h:["Where they are, and what needs doing.","Dónde está y qué hay que hacer."],
  ex:["The bridge is guarded. The guard is asleep. You have to be on the other side before sunrise.","El puente tiene guardia. El guardia duerme. Tienes que estar del otro lado antes de que amanezca."]},
 {q:["What can they do?","¿Qué puede hacer?"], h:["The player decides this, not the game. Give at least two choices.","Esto lo decide quien juega, no el juego. Da al menos dos opciones."], box:"choices",
  ex:["→ Cross without a sound.\n→ Wake the guard and pay.","→ Cruzar sin hacer ruido.\n→ Despertar al guardia y pagar."]},
 {q:["What happens after each one?","¿Qué pasa después de cada una?"], h:["Now the game answers. Each choice should change something.","Ahora responde el juego. Cada decisión debe cambiar algo."], box:"after",
  ex:["Cross without a sound → Halfway across, a board creaks. The guard opens one eye.\nWake the guard and pay → He counts the coins and asks your name.","Cruzar sin hacer ruido → A la mitad cruje una tabla. El guardia abre un ojo.\nDespertar al guardia y pagar → Cuenta las monedas y te pregunta cómo te llamas."]}]}
};
// One more question for a novel or story of these genres, before the last one.
const GENRE={
thriller:{q:["What is running out of time?","¿Qué se está quedando sin tiempo?"], h:["A clock, a train, a phone about to die.","Un reloj, un tren, un celular a punto de apagarse."], ex:["The taxi will wait five minutes. She has used three.","El taxi va a esperar cinco minutos. Ya lleva tres."]},
horror:{q:["What small thing is not right?","¿Qué cosa pequeña no está bien?"], h:["Small, and nobody explains it.","Pequeña, y que nadie la explique."], ex:["The ink is still wet. Her father died in March.","La tinta sigue fresca. Su padre murió en marzo."]},
romance:{q:["What keeps them apart today?","¿Qué impide hoy que estén juntos?"], h:["A real reason, one that a single talk wouldn't fix.","Una razón de peso, que no se arregle con una plática."], ex:["Outside, Marta is waiting in the car. She doesn't know Ana hasn't told anyone.","Afuera, Marta espera en el coche. No sabe que Ana no se lo ha contado a nadie."]},
fantasy:{q:["What does the magic cost?","¿Cuánto cuesta la magia?"], h:["A price, a limit, something that is lost.","Un precio, un límite, algo que se pierde."], ex:["Every letter from the other side erases one memory. She doesn't know which one until it's gone.","Cada carta del otro lado borra un recuerdo. No se sabe cuál hasta que ya no está."]}
};

const kind=()=>{ const k=(DB.contract||{}).kind; return ASK[k]?k:""; }; // only a kind the writer picked
function list(){
  const k=kind(); if(!k) return [];
  const g=k==="fiction" && GENRE[KINDS.genreId()];
  return g ? ASK[k].q.slice(0,2).concat(g, ASK[k].q.slice(2)) : ASK[k].q;
}
const fits=s=>!!s && !!kind() && s.kind!=="dedication";
/** This scene is being asked a question now. */
const active=s=>fits(s) && DB.ui.mode==="guided" && !DB.ui.stepsOff && s.step!==undefined && s.step<list().length;
/** All its questions were asked. */
const finished=s=>fits(s) && DB.ui.mode==="guided" && !DB.ui.stepsOff && s.step!==undefined && s.step>=list().length;
const count=s=>words(s.text||"");
const real=s=>(s.choices||[]).filter(c=>has(c.text));
const nl=t=>esc(t).replace(/\n/g,"<br>");

let at=-1, nagged=false;
const scene=()=>DB.scenes[at];

/** The writing page opened on scene i. */
function open(i){
  at=i; nagged=false; const s=scene(); if(!s) return;
  if(fits(s) && s.step===undefined && !DB.ui.stepsOff && !count(s) && !(s.choices||[]).length){ s.step=0; s.stepW=0; }
}

/* ---------- is there enough? ---------- */
const gameDecides=t=>/^\s*(if|when|si|cuando)\s/i.test(t||"");
/** What a scene's choices still need, or "" when they are fine. */
function choiceNote(s){
  const cs=real(s), odd=cs.find(c=>gameDecides(c.text));
  if(odd) return L("“"+odd.text.trim()+"” sounds like something the game decides, not the player. Write what the player can do; what the game answers comes after.","«"+odd.text.trim()+"» suena a algo que decide el juego, no quien juega. Escribe lo que se puede hacer; lo que responde el juego va después.");
  if(cs.length===1) return L("Only one choice so far. What else could they do?","Solo hay una opción por ahora. ¿Qué más se podría hacer?");
  return "";
}
const answered=c=>{ if(c.to==="end") return true; const j=KINDS.at(c.to); return j>=0 && count(DB.scenes[j])>0; };
/** {ok, tx}: tx is what to say now; shown under the question. */
function state(n){
  const s=scene(), st=list()[s.step], k=kind();
  if(st.box==="choices"){
    const cs=real(s), note=choiceNote(s);
    if(!cs.length) return {ok:false, tx:nagged?L("No choices yet. If the story simply goes on here, you can go on too.","Todavía no hay opciones. Si aquí la historia simplemente sigue, también puedes seguir."):""};
    return note ? {ok:false, tx:note} : {ok:true, tx:L("Good: the player has a real choice.","Bien: ya se puede elegir de verdad.")};
  }
  if(st.box==="after"){
    const cs=real(s), left=cs.find(c=>!answered(c));
    if(!cs.length) return {ok:true, tx:""};
    if(left) return {ok:false, tx:nagged?L("Nothing yet after “"+left.text.trim()+"”.","Todavía no pasa nada después de «"+left.text.trim()+"»."):""};
    return {ok:true, tx:L("Every choice has an answer.","Cada decisión tiene su respuesta.")};
  }
  const w=(n===undefined?count(s):n)-(s.stepW||0);
  if(k==="screen" && st===ASK.screen.q[1] && w>0){
    const m=/(^|[^\p{L}])(thinks|remembers|feels|wonders|piensa|recuerda|siente|se pregunta)(?=[^\p{L}]|$)/iu.exec((s.text||"").split(/\s+/).slice(-(w+2)).join(" "));
    if(m) return {ok:w>=ASK[k].min, tx:L("“"+m[2]+"”: how would a camera show that?","«"+m[2]+"»: ¿cómo lo mostraría una cámara?")};
  }
  if(w>=ASK[k].min) return {ok:true, tx:L("That's enough for this one. Go on, or keep writing.","Con eso basta para esta pregunta. Pasa a la siguiente o sigue escribiendo.")};
  return {ok:false, tx:!nagged?"": w<=0 ? L("Nothing for this one yet. One sentence is enough.","Todavía no hay nada para esta pregunta. Con una oración basta.") : L("Very short so far. Add one thing we could see or hear.","Va muy corto. Agrega algo que se pueda ver u oír.")};
}

/* ---------- what is drawn ---------- */
function choicesHtml(s){
  while((s.choices=s.choices||[]).length<2) s.choices.push({text:"",to:""});
  const eg=[["Cross without a sound","Cruzar sin hacer ruido"],["Wake the guard and pay","Despertar al guardia y pagar"]];
  return `<div class="s-box">${s.choices.map((c,n)=>`<div class="s-item">
      <label for="sc${n}">${L("The player can…","Se puede…")}</label>
      <div class="s-line"><input id="sc${n}" data-sc="${n}" value="${esc(c.text||"")}" autocomplete="off" placeholder="${esc(eg[n]?L("E.g.: ","Ej.: ")+p(eg[n]):"")}">
      ${s.choices.length>2?`<button class="mini" data-s="delChoice" data-n="${n}" aria-label="${L("Remove this choice","Quitar esta opción")}">✕</button>`:""}</div></div>`).join("")}
    <button class="ghost" data-s="addChoice">+ ${L("Another choice","Otra opción")}</button></div>`;
}
const toHtml=t=>String(t||"").split(/\n+/).filter(has).map(x=>"<p>"+esc(x.trim())+"</p>").join("");
function afterHtml(s){
  const cs=s.choices||[];
  if(!real(s).length) return `<p class="hint">${L("There are no choices in this scene, so the story simply goes on to the next one.","En esta escena no hay opciones, así que la historia sigue en la próxima.")}</p>`;
  return `<div class="s-box">${cs.map((c,n)=>{
    if(!has(c.text)) return "";
    const j=KINDS.at(c.to), d=DB.scenes[j], head=`→ ${esc(c.text.trim())}`;
    if(c.to==="end") return `<div class="s-item"><b class="s-ch">${head}</b><p class="s-said">${L("The game ends here.","Aquí termina el juego.")}</p><button class="mini" data-s="unend" data-n="${n}">${L("Write what happens instead","Mejor escribir qué pasa")}</button></div>`;
    // A scene already worked on in the page keeps its own page: shown here, opened there.
    if(d && d.html && d.html!==toHtml(d.text)) return `<div class="s-item"><b class="s-ch">${head}</b><p class="s-said">${esc((d.text||"").trim().slice(0,160))}${(d.text||"").trim().length>160?"…":""}</p><button class="mini" data-kopen="${j}">${L("Open that scene","Abrir esa escena")}</button></div>`;
    return `<div class="s-item"><label class="s-ch" for="sa${n}">${head}</label>
      <textarea id="sa${n}" data-sa="${n}" rows="3" placeholder="${L("What happens?","¿Qué pasa?")}">${esc(d?d.text||"":"")}</textarea>
      ${d?"":`<button class="mini" data-s="end" data-n="${n}">${L("The game ends here","Aquí termina el juego")}</button>`}</div>`; }).join("")}</div>`;
}
function draw(focus){
  const top=document.getElementById("gAsk"), more=document.getElementById("gAskMore"), s=scene(); if(!top || !more) return;
  const all=list(), on=active(s);
  top.hidden=!on; document.documentElement.classList.toggle("s-on", on);
  if(!on){
    top.innerHTML="";
    const done=finished(s);
    const next=done && KINDS.isGame() ? real(s).map(c=>KINDS.at(c.to)).filter((j,n,a)=>j>=0 && a.indexOf(j)===n) : [];
    more.innerHTML = !fits(s) ? "" : done
      ? `<div class="s-done"><p><b>${L("You have a whole scene.","Ya tienes una escena completa.")}</b> ${L("Keep writing as long as you like, or go on to what comes next.","Sigue escribiendo cuanto quieras, o pasa a lo que sigue.")}</p>
         ${next.length?`<div class="g-stack">${next.map(j=>`<button class="ghost g-choice" data-kopen="${j}"><span>${esc(G.placeName(j))}</span><small>${L("Go on with this scene","Seguir con esta escena")}</small></button>`).join("")}</div>`:""}
         <button class="g-link" data-s="again">${L("See the questions again","Ver las preguntas otra vez")}</button></div>`
      : `<button class="ghost s-start" data-s="start">${count(s)?L("Ask me questions about this part","Hazme preguntas sobre esta parte"):L("Help me with small questions","Ayúdame con preguntas pequeñas")}</button>`;
  } else {
    const st=all[s.step], last=s.step===all.length-1;
    // With boxes to fill in, what to do next comes after them; on the page, it stays above the text.
    const nav=`<p class="s-st" id="sState" role="status"></p>
      <div class="s-nav">${s.step?`<button class="ghost" data-s="back">‹ ${L("Back","Atrás")}</button>`:""}<button class="ghost" data-s="next" id="sNext"></button></div>`;
    top.classList.toggle("s-stick", !st.box);
    top.innerHTML=`<div class="s-lab">${L("Question","Pregunta")} ${s.step+1} ${L("of","de")} ${all.length}</div>
      <h2 class="s-q" tabindex="-1">${esc(p(st.q))}</h2>
      <p class="s-h">${esc(p(st.h))}</p>
      ${st.box?"":nav}`;
    more.innerHTML=`<details class="s-ex"><summary>${L("See an example","Ver un ejemplo")}</summary><blockquote>${nl(p(st.ex))}</blockquote></details>
      ${st.box==="choices"?choicesHtml(s):st.box==="after"?afterHtml(s):""}
      ${st.box?`<div class="s-after">${nav}</div>`:""}
      <button class="g-link" data-s="off">${L("Just let me write","Solo quiero escribir")}</button>`;
    top.dataset.last=last?"1":"";
    say();
    if(focus){ const h=top.querySelector(".s-q"); if(h) h.focus({preventScroll:true}); }
  }
  KINDS.renderBox(at); G.refreshBottom();
}
/** Under the question: is it enough? And the button that goes on. */
function say(n){
  const el=document.getElementById("sState"), b=document.getElementById("sNext"), s=scene(); if(!el || !b || !active(s)) return;
  const r=state(n), last=document.getElementById("gAsk").dataset.last, tx=(r.ok&&r.tx?"✓ ":"")+r.tx;
  if(el.textContent!==tx) el.textContent=tx;
  el.classList.toggle("is-ok", r.ok); b.classList.toggle("is-ok", r.ok);
  const lb=!r.ok && nagged ? L("Go on anyway","Seguir de todos modos") : last ? L("That's all","Ya está") : L("Next question ›","Siguiente ›");
  if(b.textContent!==lb) b.textContent=lb;
}
/** The line being written never hides under the question, nor under the phone's keyboard. */
let caretT=0;
function keepCaret(){
  const top=document.getElementById("gAsk"), ed=document.getElementById("draftArea"), sel=getSelection();
  if(!top || top.hidden || !top.classList.contains("s-stick") || !ed || document.activeElement!==ed || !sel.rangeCount || !sel.isCollapsed) return;
  const r=sel.getRangeAt(0); if(!ed.contains(r.startContainer)) return;
  let c=r.getClientRects()[0];
  if(!c){ const n=r.startContainer, el=n.nodeType===1 ? (n.childNodes[r.startOffset]||n.lastChild||n) : n.parentNode; c=(el.nodeType===1?el:el.parentNode).getBoundingClientRect();
    c={top:c.top, bottom:Math.min(c.bottom, c.top+32)}; }
  const vv=window.visualViewport, floor=(vv?vv.offsetTop+vv.height:innerHeight)-24, roof=top.getBoundingClientRect().bottom+14;
  if(c.top<roof) scrollBy(0, c.top-roof); else if(c.bottom>floor) scrollBy(0, Math.min(c.bottom-floor, c.top-roof));
}
const caretSoon=()=>{ clearTimeout(caretT); caretT=setTimeout(keepCaret,60); };
document.addEventListener("input",e=>{ if(e.target.id==="draftArea") caretSoon(); });
document.addEventListener("click",e=>{ if(e.target.closest("#draftArea")) caretSoon(); });
if(window.visualViewport) visualViewport.addEventListener("resize",caretSoon);

/* ---------- actions ---------- */
function go(n){ const s=scene(); s.step=n; nagged=false; s.stepW=count(s); save(); draw(true); const t=document.getElementById("gAsk"); (t && !t.hidden ? t : document.getElementById("gAskMore")).scrollIntoView({block:"start"}); }
// Going on must not close the keyboard while the writer is on the page.
document.addEventListener("mousedown",e=>{ if(e.target.closest("#gAsk [data-s], #gAskMore .s-nav [data-s]")) e.preventDefault(); });
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-s]"), s=scene(); if(!b || !s || !document.getElementById("gAsk")) return;
  const n=+b.dataset.n;
  commitEditor();
  switch(b.dataset.s){
    case "next": if(!state().ok && !nagged){ nagged=true; return say(); }
      s.choices && list()[s.step].box==="choices" && (s.choices=s.choices.filter(c=>has(c.text)||c.to));
      return go(s.step+1);
    case "back": return go(s.step-1);
    case "again": return go(0);
    case "start": DB.ui.stepsOff=false; return go(s.step!==undefined && s.step<list().length ? s.step : KINDS.isGame() && count(s) ? 1 : 0);
    case "off": DB.ui.stepsOff=true; save(); draw(); return toast(L("Just the page. The questions are one tap away.","Solo la página. Las preguntas están a un toque."));
    case "addChoice": s.choices.push({text:"",to:""}); save(); draw(); { const f=document.getElementById("sc"+(s.choices.length-1)); if(f) f.focus(); } return;
    case "delChoice": s.choices.splice(n,1); save(); return draw();
    case "end": s.choices[n].to="end"; save(); return draw();
    case "unend": s.choices[n].to=""; save(); draw(); { const f=document.getElementById("sa"+n); if(f) f.focus(); } return;
  }
});
document.addEventListener("input",e=>{
  const d=e.target.dataset||{}, s=scene(); if(!s) return;
  if(d.sc!==undefined){ s.choices[+d.sc].text=e.target.value; save(); say(); }
  else if(d.sa!==undefined){
    const c=s.choices[+d.sa]; let j=KINDS.at(c.to);
    if(j<0){ if(!has(e.target.value)) return; j=KINDS.sceneFor(at,c); DB.scenes[j].step=1; const x=e.target.parentElement.querySelector('[data-s="end"]'); if(x) x.remove(); }
    const t=DB.scenes[j]; t.html=toHtml(e.target.value); t.text=htmlToText(t.html); t.stepW=count(t);
    trackWords(); save(); say();
  }
});

return { open, draw, active, finished, choiceNote, type:n=>say(n), on:()=>!!kind() && !DB.ui.stepsOff, asks:()=>!!kind(), ASK, GENRE };
})();
