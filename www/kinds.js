/* ============================================================
   WHAT ARE YOU WRITING? The kinds of writing, a short guide for each
   (founder 2026-12-30), and the extra tools of "Writing for games":
   player choices, where each one leads, and character lines.
   The pick is DB.contract.kind. A book without a pick (every book made
   before this) keeps working as before: guided.js reads the genre text.
   Game data lives on the scene: choices [{text,to}], lines [{who,when,text}].
   "to" is another scene's id (scenes get one only when something leads to
   them), "end" for the end of the game, or "" for decide later.
   Texts are [English, Spanish] pairs; everything drawn here is .g-own.
   ============================================================ */
var KINDS = (function(){
const es=()=>LANG==="es";
const p=pair=>pair[es()?1:0];
const L=(a,b)=>es()?b:a;

const LIST=[
{id:"fiction", name:["Novel or short story","Novela o cuento"], sub:["An invented story, in chapters.","Una historia inventada, en capítulos."],
 ask:["E.g.: A girl finds a door in her school that nobody else can see.","Ej.: Una niña encuentra en su escuela una puerta que nadie más ve."],
 what:["You invent the people and what happens to them. What keeps the reader going is one question: will they get what they want?","Tú inventas a las personas y lo que les pasa. Lo que mantiene al lector leyendo es una pregunta: ¿va a conseguir lo que quiere?"],
 start:[["Choose one person and decide what they want.","Elige a una persona y decide qué quiere."],["Put something in the way: another person, a secret, a fear.","Ponle algo en el camino: otra persona, un secreto, un miedo."],["Begin on the day something changes, not years before.","Empieza el día en que algo cambia, no años antes."]],
 ex:["The letter had been under the door since Monday. Ana stepped over it every morning, the way you step over a sleeping dog.","La carta llevaba desde el lunes debajo de la puerta. Ana le pasaba por encima cada mañana, como quien esquiva a un perro dormido."],
 why:["Two sentences, and you already want to know what the letter says and why she won't open it.","Dos oraciones, y ya quieres saber qué dice la carta y por qué no la abre."],
 miss:[["Explaining everybody's past before anything happens.","Explicar el pasado de todos antes de que pase algo."],["Naming the feeling (“she was sad”) instead of showing what the person does.","Nombrar lo que siente (“estaba triste”) en vez de mostrar lo que hace."],["Making it too easy. If nothing stands in the way, there's no story.","Ponérselo muy fácil. Si nada estorba, no hay historia."]]},
{id:"memoir", name:["Memoir or true story","Memorias o historia real"], sub:["Your life, or something that really happened.","Tu vida, o algo que pasó de verdad."],
 ask:["E.g.: The story of my family in Asunción.","Ej.: La historia de mi familia en Asunción."],
 what:["It isn't your whole life. It's the part that changed you, told by the person you are today.","No es toda tu vida. Es la parte que te cambió, contada por la persona que eres hoy."],
 start:[["Pick one moment you still remember with your body: a smell, a sound, the heat.","Elige un momento que todavía recuerdas con el cuerpo: un olor, un sonido, el calor."],["Write it as a scene: where you were, who was there, what was said.","Escríbelo como una escena: dónde estabas, quién estaba, qué se dijo."],["Then add what you understand now that you didn't know then.","Después agrega lo que hoy entiendes y entonces no sabías."]],
 ex:["My father never said goodbye. He would check the tires, twice, and that was how we knew he was leaving for a long time.","Mi padre nunca se despedía. Revisaba las llantas, dos veces, y así sabíamos que se iba por mucho tiempo."],
 why:["One small, true detail says more about him than “he was a distant man”.","Un detalle pequeño y verdadero dice más de él que “era un hombre distante”."],
 miss:[["Telling everything in order, year by year. Choose what matters.","Contar todo en orden, año por año. Elige lo que importa."],["Always being the one who was right. Readers trust you when you admit mistakes.","Tener siempre la razón. El lector confía en ti cuando admites errores."],["Stopping because you don't remember the exact words. Write what you remember, and say so if you're not sure.","Detenerte porque no recuerdas las palabras exactas. Escribe lo que recuerdas, y dilo si no tienes la certeza."]]},
{id:"play", name:["Stage play","Obra de teatro"], sub:["For actors on a stage, in acts and scenes.","Para actuarse en un escenario, en actos y escenas."],
 ask:["E.g.: Two sisters have one night to empty their mother's house.","Ej.: Dos hermanas tienen una noche para vaciar la casa de su madre."],
 what:["The audience only knows what it can see and hear. Nobody can read a thought, so everything comes through what people say and do.","El público solo sabe lo que ve y oye. Nadie puede leer un pensamiento, así que todo pasa por lo que la gente dice y hace."],
 start:[["Choose one place where people can't easily leave.","Elige un lugar del que no sea fácil irse."],["Put two people there who want opposite things.","Pon ahí a dos personas que quieren cosas contrarias."],["Write the name, then what they say. Put actions in parentheses.","Escribe el nombre y luego lo que dice. Las acciones van entre paréntesis."]],
 ex:["ROSA: You kept the plates.\nINÉS: (without turning around) Somebody had to keep something.","ROSA: Guardaste los platos.\nINÉS: (sin voltear) Alguien tenía que guardar algo."],
 why:["They talk about plates, but we hear the argument underneath.","Hablan de platos, pero se oye la pelea que hay debajo."],
 miss:[["People telling each other what they both already know, just so the audience hears it.","Que se cuenten lo que ya saben, solo para que el público se entere."],["Changing places every page. Each change has to be built on a stage.","Cambiar de lugar en cada página. Cada cambio hay que construirlo en el escenario."],["Everybody talking the same way. Cover the names: can you tell who's speaking?","Que todos hablen igual. Tapa los nombres: ¿se nota quién habla?"]]},
{id:"screen", name:["Movie or series script","Guion de cine o serie"], sub:["What the camera sees and hears.","Lo que la cámara ve y oye."],
 ask:["E.g.: A night guard realizes the paintings move after midnight.","Ej.: Alguien que cuida un museo de noche descubre que los cuadros se mueven."],
 what:["You write pictures. If a camera can't show it or a microphone can't hear it, it doesn't go on the page.","Escribes imágenes. Si una cámara no puede mostrarlo ni un micrófono oírlo, no va en la página."],
 start:[["Open each scene by saying where and when: INSIDE. KITCHEN. NIGHT.","Abre cada escena diciendo dónde y cuándo: INTERIOR. COCINA. NOCHE."],["Describe only what we see, in the present: “Ana opens the drawer.”","Describe solo lo que se ve, en presente: “Ana abre el cajón”."],["Enter late, leave early: cut the hellos and goodbyes.","Entra tarde y sal pronto: quita los saludos y las despedidas."]],
 ex:["INSIDE. KITCHEN. NIGHT.\nAna sets the table for two. She looks at the clock. She puts one plate back.","INTERIOR. COCINA. NOCHE.\nAna pone la mesa para dos. Mira el reloj. Guarda un plato."],
 why:["Nobody speaks, and we know somebody isn't coming.","Nadie habla, y sabemos que alguien no va a llegar."],
 miss:[["Writing thoughts: “Ana remembers her childhood.” How would we see that?","Escribir pensamientos: “Ana recuerda su infancia”. ¿Cómo se vería eso?"],["Long speeches. Try the scene with half the words.","Discursos largos. Prueba la escena con la mitad de las palabras."],["Telling the camera where to go. That's the director's job.","Decirle a la cámara a dónde ir. Eso le toca a quien dirige."]]},
{id:"kids", name:["Children's book","Libro infantil"], sub:["A few words on each page, made to be read aloud.","Pocas palabras por página, para leerse en voz alta."],
 ask:["E.g.: A snail wants to win a race.","Ej.: Un caracol quiere ganar una carrera."],
 what:["The pictures tell half of the story. Your words tell the other half, and they have to sound good out loud.","Los dibujos cuentan la mitad de la historia. Tus palabras cuentan la otra mitad, y tienen que sonar bien en voz alta."],
 start:[["Choose a small, real problem: losing a toy, being afraid of the dark.","Elige un problema pequeño y real: perder un juguete, tenerle miedo a la oscuridad."],["Write one or two sentences per page, and give each page something new to see.","Escribe una o dos oraciones por página, y que en cada página haya algo nuevo que ver."],["Let the child in the story solve it, not a grown-up.","Que lo resuelva quien protagoniza el cuento, no una persona adulta."]],
 ex:["Page 1: Snail was slow.\nPage 2: Very slow.\nPage 3: So slow he's only now leaving page 1.","Página 1: Caracol era lento.\nPágina 2: Muy lento.\nPágina 3: Tan lento que apenas va saliendo de la página 1."],
 why:["Short, it plays with the page turn, and it's fun to say.","Es corto, juega con el cambio de página y da gusto decirlo."],
 miss:[["Ending with a lesson. If the story works, the lesson is already there.","Terminar con una moraleja. Si el cuento funciona, ya está ahí."],["Describing what the picture will show anyway.","Describir lo que el dibujo ya va a mostrar."],["Forcing rhymes. A good plain sentence beats a bad rhyme.","Forzar las rimas. Una buena oración sencilla le gana a una mala rima."]]},
{id:"game", name:["Writing for games","Escribir para juegos"], sub:["Quests, choices and where each one leads.","Misiones, decisiones y a dónde lleva cada una."],
 ask:["E.g.: You wake up on a ship with no crew, and someone is knocking from outside.","Ej.: Despiertas en un barco sin tripulación, y alguien toca desde afuera."],
 what:["In a game the player is the main character. You don't write what they do: you write what they find, what they can choose, and what changes because of it.","En un juego, quien juega es protagonista. No escribes lo que hace: escribes lo que encuentra, lo que puede elegir y lo que cambia por eso."],
 start:[["Write a quest: what the player has to do, and why it matters.","Escribe una misión: qué hay que hacer y por qué importa."],["End a scene with two or three choices. Under the page, say where each one leads.","Termina una escena con dos o tres decisiones. Debajo de la página, di a dónde lleva cada una."],["Add short character lines: what a guard says when you come close, or when you leave.","Agrega frases cortas de personajes: qué dice un guardia cuando te acercas o cuando te vas."]],
 ex:["The bridge is guarded. The guard is asleep.\n→ Cross without a sound.\n→ Wake him and pay.\n→ Take his keys.","El puente tiene guardia. El guardia duerme.\n→ Cruzar sin hacer ruido.\n→ Despertarlo y pagar.\n→ Quitarle las llaves."],
 why:["Three choices that say three different things about the player.","Tres decisiones que dicen tres cosas distintas de quien juega."],
 miss:[["Choices that lead to the same place. If nothing changes, players notice.","Decisiones que llevan al mismo lugar. Si nada cambia, se nota."],["Long texts to read. Let the player find the story in small pieces.","Textos largos. Deja que la historia se descubra en pedazos pequeños."],["Too many branches. Let some paths meet again, or you'll never finish.","Demasiados caminos. Deja que algunos se junten otra vez, o nunca vas a terminar."]]}
];
// Tips for a genre, at the end of the novel guide (founder 2026-12-30: thriller and horror, then romance and fantasy).
// re: what the writer may have typed in the Genre box, in either language; that one starts open.
const GENRES=[
{id:"thriller", re:/thriller|suspens|polic[ií]a|police|crime|crimen|noir|detective/i, name:["Tips for a thriller","Consejos para suspenso"],
 what:["The reader keeps going because time is running out.","El lector sigue porque el tiempo se acaba."],
 tips:[["Set a clock early: a date, a train, a phone about to die.","Pon un reloj desde el principio: una fecha, un tren, un celular a punto de apagarse."],
  ["Let the reader know something the hero doesn't. A bomb under the table is scarier when only we can see it.","Deja que el lector sepa algo que tu protagonista no sabe. Una bomba debajo de la mesa asusta más cuando solo la vemos nosotros."],
  ["Every answer should open a worse question.","Que cada respuesta abra una pregunta peor."],
  ["Stop the chapter just before the door opens, not after.","Corta el capítulo justo antes de que se abra la puerta, no después."],
  ["Play fair: hide the clue in plain sight, so the ending surprises and still makes sense.","Juega limpio: esconde la pista a la vista de todos, para que el final sorprenda y aun así tenga sentido."]],
 ex:["The message said: “Don't get on the 7:15.” Marta read it at 7:14, sitting by the window.","El mensaje decía: “No te subas al de las 7:15”. Marta lo leyó a las 7:14, sentada junto a la ventana."]},
{id:"horror", re:/horror|terror|miedo|scary|gothic|g[oó]tic/i, name:["Tips for horror","Consejos para terror"],
 what:["Fear lives in the waiting, not in the monster.","El miedo está en la espera, no en el monstruo."],
 tips:[["Start with a normal, safe place. Then change one small thing.","Empieza en un lugar normal y seguro. Luego cambia una sola cosa pequeña."],
  ["Show the monster late, and never all of it. What the reader imagines is worse.","Muestra al monstruo tarde, y nunca completo. Lo que imagina el lector es peor."],
  ["Use sound, smell and touch before sight.","Usa el sonido, el olor y el tacto antes que la vista."],
  ["Make us care about the person first. We're only afraid for someone who matters to us.","Haz que esa persona nos importe primero. Solo tememos por alguien que nos importa."],
  ["Give a good reason not to leave: a child upstairs, a locked road, a promise.","Da una buena razón para no irse: una niña arriba, un camino cerrado, una promesa."]],
 ex:["Every night Julia counted the stairs on her way up to bed. Twelve. Tonight there were thirteen.","Cada noche Julia contaba los escalones al subir a dormir. Doce. Esta noche eran trece."]},
{id:"romance", re:/roman(ce|t)|rom[aá]ntic|love story|historia de amor/i, name:["Tips for romance","Consejos para romance"],
 what:["The reader already hopes they'll end up together. What they want to know is how.","El lector ya espera que terminen juntos. Lo que quiere saber es cómo."],
 tips:[["Give each of them a life and a wish of their own before they meet.","Dale a cada quien su propia vida y su propio deseo antes de que se conozcan."],
  ["Find a real reason they can't be together. If one honest talk would fix it, it's too small.","Busca una razón de peso para que no puedan estar juntos. Si se arregla con una plática sincera, es muy pequeña."],
  ["Let love show in small acts: remembering how someone takes their coffee.","Que el amor se note en cosas pequeñas: acordarse de cómo le gusta el café."],
  ["Go slowly. A hand that almost touches another can be stronger than a kiss.","Ve despacio. Una mano que casi toca a otra puede ser más fuerte que un beso."],
  ["Each one should change a little because of the other.","Que cada quien cambie un poco gracias a la otra persona."]],
 ex:["He had bought two tickets, just in case. She saw the second one in his pocket and said nothing until the lights went out.","Él había comprado dos boletos, por si acaso. Ella vio el segundo en su bolsillo y no dijo nada hasta que se apagaron las luces."]},
{id:"fantasy", re:/fantas|magic|magia|m[aá]gic|fairy|hadas|dragon|drag[oó]n/i, name:["Tips for fantasy","Consejos para fantasía"],
 what:["The world is invented. What people feel in it has to be real.","El mundo es inventado. Lo que la gente siente en él tiene que ser real."],
 tips:[["Give your magic a price or a limit. If it can do anything, nothing is dangerous.","Ponle a tu magia un precio o un límite. Si lo puede todo, nada es peligroso."],
  ["Explain the world only when someone needs it, not all at the beginning.","Explica el mundo solo cuando alguien lo necesite, no todo al principio."],
  ["Mix the strange with the everyday: what do they eat, what does it cost, who sweeps?","Mezcla lo extraño con lo de todos los días: ¿qué comen, cuánto cuesta, quién barre?"],
  ["Keep a list of your rules and names in one place, so you don't contradict yourself.","Anota tus reglas y tus nombres en un solo lugar, para no contradecirte."],
  ["Few invented names, and easy to say out loud.","Pocos nombres inventados, y fáciles de decir en voz alta."]],
 ex:["The dragon charged two coins to cross the bridge. For three, it told you what was on the other side.","El dragón cobraba dos monedas por cruzar el puente. Por tres, te decía qué había del otro lado."]}
];
const OTHER={id:"other", name:["Something else","Otra cosa"], sub:["A plain page with chapters. No guide.","Una página sencilla con capítulos. Sin guía."]};
const by=id=>LIST.find(k=>k.id===id);

/** The kind in use: the writer's pick, else what the genre text says. */
function current(){ return (DB.contract||{}).kind==="other" ? "other" : G.bookKind(); }
const name=id=>p((by(id)||OTHER).name);
/** The genre the writer typed or picked, when it is one we have tips for. */
const genreId=()=>(GENRES.find(g=>g.re.test((DB.contract||{}).genre||""))||{}).id||"";
const GENRE_NAMES={thriller:["Thriller","Suspenso"],horror:["Horror","Terror"],romance:["Romance","Romance"],fantasy:["Fantasy","Fantasía"]};
/** For the Moon's instructions, in English. */
const forMoon=()=>({memoir:"a memoir (true events)",play:"a stage play",screen:"a movie or series script",kids:"a children's picture book",game:"a story for a video game, with player choices"}[G.bookKind()]||"fiction");

/* ---------- the guide ---------- */
let sheet=null, after=null, lastFocus=null;
function guideHtml(k){
  const li=a=>a.map(x=>`<li>${esc(p(x))}</li>`).join("");
  return `<div class="k-body" tabindex="0">
    <h2 id="guideTitle">${esc(p(k.name))}</h2>
    <p class="k-what">${esc(p(k.what))}</p>
    <h3>${L("How to start","Cómo empezar")}</h3><ol>${li(k.start)}</ol>
    <h3>${L("A small example","Un ejemplo pequeño")}</h3>
    <blockquote>${esc(p(k.ex)).replace(/\n/g,"<br>")}</blockquote><p class="k-why">${esc(p(k.why))}</p>
    <h3>${L("Common mistakes","Errores comunes")}</h3><ul>${li(k.miss)}</ul>
    ${k.id==="fiction"?GENRES.map(g=>`<details class="k-genre" data-genre="${g.id}" ${g.re.test((DB.contract||{}).genre||"")?"open":""}><summary>${esc(p(g.name))}</summary>
      <p class="k-what">${esc(p(g.what))}</p><ul>${li(g.tips)}</ul><blockquote>${esc(p(g.ex))}</blockquote></details>`).join(""):""}
  </div>
  <div class="k-foot"><button class="act g-big" data-k-close>${after?L("Continue","Seguir"):L("Close","Cerrar")}</button></div>`;
}
/** Opens a guide. then() runs when it's closed (first pick: go on to the next step). */
function open(id, then){
  const k=by(id); if(!k){ if(then) then(); return; }
  after=then||null; lastFocus=document.activeElement;
  if(!sheet){
    sheet=document.createElement("div"); sheet.id="guideSheet"; sheet.className="tipsheet g-own";
    sheet.setAttribute("role","dialog"); sheet.setAttribute("aria-modal","true"); sheet.setAttribute("aria-labelledby","guideTitle");
    sheet.addEventListener("click",e=>{ if(e.target===sheet || e.target.closest("[data-k-close]")) close(); });
    document.addEventListener("keydown",e=>{ if(e.key==="Escape" && !sheet.hidden) close(); });
    document.body.appendChild(sheet);
  }
  sheet.innerHTML=`<div class="sheet k-guide">${guideHtml(k)}</div>`; sheet.hidden=false;
  sheet.querySelector(".k-body").focus({preventScroll:true});
  const seen=DB.ui.guidesSeen||[]; if(!seen.includes(id)){ DB.ui.guidesSeen=seen.concat(id); save(); }
}
function close(){
  sheet.hidden=true; const f=after; after=null;
  if(f) f(); else if(lastFocus && lastFocus.isConnected) lastFocus.focus({preventScroll:true});
}
/** The writer picks a kind. Its guide opens by itself only the first time. */
function pick(id, then){
  DB.contract.kind=id; save(); renderPicker();
  if(by(id) && !(DB.ui.guidesSeen||[]).includes(id)) open(id, then||(()=>{}));
  else if(then) then();
}

/* ---------- the list in full view (Contract) ---------- */
function renderPicker(){
  const box=document.getElementById("kindPick"); if(!box) return;
  const c=current();
  box.innerHTML=`<label for="kindSel">${L("What are you writing?","¿Qué estás escribiendo?")}</label>
    <select id="kindSel">${LIST.concat(OTHER).map(k=>`<option value="${k.id}" ${k.id===c?"selected":""}>${esc(p(k.name))}</option>`).join("")}</select>
    ${by(c)?`<div class="btns"><button class="ghost" data-k-guide>${L("Read the short guide","Leer la guía corta")}</button></div>`:""}`;
}
document.addEventListener("change",e=>{ if(e.target.id==="kindSel") pick(e.target.value, ()=>renderAll()); });
document.addEventListener("click",e=>{ if(e.target.closest("[data-k-guide]")) open(current()); });

/* ============================================================
   WRITING FOR GAMES
   ============================================================ */
const isGame=()=>G.bookKind()==="game";
function idOf(s){ if(!s.id) s.id="s"+Date.now().toString(36)+Math.random().toString(36).slice(2,7); return s.id; }
const at=id=>id ? DB.scenes.findIndex(s=>s.id===id) : -1;
/** A scene's name from a choice: whole words, never cut in the middle of one. */
function shortName(tx){ const v=String(tx||"").trim().replace(/[.\s]+$/,""); return v.length<=60 ? v : v.slice(0,59).replace(/\s+\S*$/,"").replace(/[,;:\s]+$/,"")+"…"; }
const has=v=>!!String(v||"").trim();
/** Where a choice leads, in words. */
function whereTo(c){ if(c.to==="end") return L("The game ends","El juego termina"); const i=at(c.to); return i<0 ? L("not decided yet","sin decidir") : G.placeName(i); }

function boxHtml(i){
  const s=DB.scenes[i], choices=s.choices||[], lines=s.lines||[];
  const opts=c=>{ const cur=at(c.to);
    return `<option value="">${L("Decide later","Decidir después")}</option>`+
      G.ordered().filter(j=>j!==i).map(j=>`<option value="${j}" ${j===cur?"selected":""}>${esc(G.placeName(j))}</option>`).join("")+
      `<option value="new">${L("+ A new scene in this quest","+ Una escena nueva en esta misión")}</option>
       <option value="end" ${c.to==="end"?"selected":""}>${L("The game ends here","Aquí termina el juego")}</option>`; };
  return `<h3>${L("Player choices","Decisiones de quien juega")}</h3>
    <p class="hint">${L("What can the player do at the end of this scene? Leave it empty if the story simply goes on.","¿Qué se puede hacer al final de esta escena? Déjalo vacío si la historia simplemente sigue.")}</p>
    ${choices.map((c,n)=>`<div class="k-item">
      <label for="kc${n}">${L("Choice","Decisión")} ${n+1}</label>
      <input id="kc${n}" data-kc="${n}" value="${esc(c.text||"")}" placeholder="${esc(L("E.g.: Wake the guard and pay.","Ej.: Despertar al guardia y pagar."))}">
      <label for="kt${n}">${L("Leads to","Lleva a")}</label>
      <select id="kt${n}" data-kt="${n}">${opts(c)}</select>
      <div class="btns">${at(c.to)>=0?`<button class="ghost" data-kgo="${n}">${L("Open that scene","Abrir esa escena")}</button>`:""}<button class="mini" data-kdel="choices.${n}">${L("Remove","Quitar")}</button></div>
    </div>`).join("")}
    <p class="k-nudge" id="kNudge" role="status">${esc(STEPS.choiceNote(s))}</p>
    <div class="btns"><button class="ghost" data-kadd="choices">+ ${L("Add a choice","Agregar una decisión")}</button></div>
    <h3>${L("Character lines","Frases de personajes")}</h3>
    <p class="hint">${L("Short lines someone says while the player is around. They don't count as words of your story.","Frases cortas que alguien dice mientras se juega. No cuentan como palabras de tu historia.")}</p>
    ${lines.map((l,n)=>`<div class="k-item">
      <div class="row"><div><label for="kw${n}">${L("Who","Quién")}</label><input id="kw${n}" data-kl="${n}.who" value="${esc(l.who||"")}" placeholder="${esc(L("The guard","El guardia"))}"></div>
      <div><label for="kh${n}">${L("When","Cuándo")}</label><input id="kh${n}" data-kl="${n}.when" value="${esc(l.when||"")}" placeholder="${esc(L("You come close","Te acercas"))}"></div></div>
      <label for="kx${n}">${L("What they say","Qué dice")}</label>
      <textarea id="kx${n}" data-kl="${n}.text" rows="2" placeholder="${esc(L("“Nobody crosses after dark.”","“Nadie cruza de noche.”"))}">${esc(l.text||"")}</textarea>
      <div class="btns"><button class="mini" data-kdel="lines.${n}">${L("Remove","Quitar")}</button></div>
    </div>`).join("")}
    <div class="btns"><button class="ghost" data-kadd="lines">+ ${L("Add a line","Agregar una frase")}</button></div>`;
}
/** A new scene for this choice of scene i: in the same quest, named after the choice, after
 *  the scenes of the choices before it. Returns its index. */
function sceneFor(i,c){
  const s=DB.scenes[i], before=s.choices.slice(0,s.choices.indexOf(c)).map(x=>at(x.to));
  let j=i+1; while(before.includes(j)) j++;
  const n={chapter:s.chapter||"",kind:s.kind||"",title:shortName(c.text),pov:"",goal:"",conflict:"",outcome:"",text:"",html:"",done:false};
  c.to=idOf(n); DB.scenes.splice(j,0,n); return j;
}
let boxScene=-1;
/** Drawn under the writing area, in the guided page and in full view alike. */
function renderBox(i){
  const el=document.getElementById("gameBox"); if(!el) return;
  boxScene=i; const on=isGame() && !!DB.scenes[i] && !STEPS.active(DB.scenes[i]) && (DB.ui.draftMode||"write")==="write";
  el.hidden=!on; el.innerHTML= on ? boxHtml(i) : "";
}
function goTo(j){ commitEditor(); DB.ui.scene=j; save(); if(DB.ui.mode==="guided") G.show("page"); else { switchTab("draft"); renderDraft(); } window.scrollTo({top:0}); }

document.addEventListener("input",e=>{
  const d=e.target.dataset||{}, s=DB.scenes[boxScene]; if(!s || !e.target.closest("#gameBox")) return;
  if(d.kc!==undefined){ s.choices[+d.kc].text=e.target.value; save(); const n=document.getElementById("kNudge"); if(n) n.textContent=STEPS.choiceNote(s); }
  else if(d.kl){ const [n,f]=d.kl.split("."); s.lines[+n][f]=e.target.value; save(); }
});
document.addEventListener("change",e=>{
  const d=e.target.dataset||{}, s=DB.scenes[boxScene]; if(d.kt===undefined || !s) return;
  const c=s.choices[+d.kt], v=e.target.value;
  if(v==="new"){
    commitEditor();
    // This choice already has its own new scene, still empty: use that one, don't pile up copies.
    const had=DB.scenes[at(c.to)];
    if(had && had!==s && !words(had.text) && !(had.choices||[]).length && !(had.lines||[]).length){
      renderBox(boxScene); return toast(L("This choice already has its new scene. Tap “Open that scene”.","Esta decisión ya tiene su escena nueva. Toca «Abrir esa escena»."));
    }
    sceneFor(boxScene,c); save(); renderScenes(); renderDash();
    if(DB.ui.mode!=="guided") renderDraft();
    toast(L("New scene added to this quest","Escena nueva agregada a esta misión"));
  } else { c.to= v===""||v==="end" ? v : idOf(DB.scenes[+v]); save(); renderDash(); }
  renderBox(boxScene);
});
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-kadd],[data-kdel],[data-kgo],[data-kopen]"); if(!b) return;
  if(b.dataset.kopen!==undefined) return goTo(+b.dataset.kopen);
  const s=DB.scenes[boxScene]; if(!s) return;
  if(b.dataset.kgo!==undefined){ const j=at(s.choices[+b.dataset.kgo].to); if(j>=0) goTo(j); return; }
  if(b.dataset.kadd){ const k=b.dataset.kadd; (s[k]=s[k]||[]).push(k==="choices"?{text:"",to:""}:{who:"",when:"",text:""}); save(); renderBox(boxScene);
    const f=document.getElementById((k==="choices"?"kc":"kw")+(s[k].length-1)); if(f) f.focus(); return; }
  const [k,n]=b.dataset.kdel.split("."); s[k].splice(+n,1); save(); renderBox(boxScene); renderDash();
});

/** What still needs a decision: choices that lead nowhere, and scenes nothing leads to. */
function check(){
  const order=G.ordered().filter(i=>DB.scenes[i].kind!=="dedication"), open=[], reached=new Set(), todo=order.slice(0,1);
  const real=s=>(s.choices||[]).filter(c=>has(c.text)||c.to);
  order.forEach(i=>real(DB.scenes[i]).forEach(c=>{ if(c.to!=="end" && at(c.to)<0) open.push({i,text:c.text}); }));
  while(todo.length){ const i=todo.pop(); if(reached.has(i)) continue; reached.add(i);
    const cs=real(DB.scenes[i]);
    if(cs.length) cs.forEach(c=>{ const j=at(c.to); if(j>=0) todo.push(j); });
    else { const nx=order[order.indexOf(i)+1]; if(nx!==undefined) todo.push(nx); } }
  return {open, lost:order.filter(i=>!reached.has(i))};
}
function pathsHtml(){
  if(!isGame() || !DB.scenes.length) return "";
  const {open,lost}=check(), row=(i,tx)=>`<button class="ghost g-choice" data-kopen="${i}"><span>${esc(G.placeName(i))}</span><small>${esc(tx)}</small></button>`;
  const any=DB.scenes.some(s=>(s.choices||[]).length);
  return `<div class="card g-own k-paths"><h3>${L("Paths of your story","Caminos de tu historia")}</h3>${
    !any ? `<p class="hint">${L("No choices yet. Open a scene and look under the page to add one.","Todavía no hay decisiones. Abre una escena y busca debajo de la página para agregar una.")}</p>`
    : !open.length && !lost.length ? `<p class="hint">${L("Every choice leads somewhere, and every scene can be reached.","Cada decisión lleva a algún lado y se puede llegar a todas las escenas.")}</p>`
    : `<div class="g-stack">${open.map(o=>row(o.i, L("Leads nowhere yet: ","Todavía no lleva a ningún lado: ")+(has(o.text)?o.text:L("a choice without text","una decisión sin texto")))).join("")}${lost.map(i=>row(i, L("No choice leads here yet.","Ninguna decisión lleva aquí todavía."))).join("")}</div>`}</div>`;
}

/** A scene's html for reading and files: in a game, its choices and lines come after the text. */
function extra(s){
  if(!isGame()) return "";
  const cs=(s.choices||[]).filter(c=>has(c.text)), ls=(s.lines||[]).filter(l=>has(l.text));
  return (cs.length?`<p><b>${L("Player choices","Decisiones de quien juega")}</b></p>`+cs.map(c=>`<p>→ ${esc(c.text.trim())} <i>(${esc(whereTo(c))})</i></p>`).join(""):"")+
    (ls.length?`<p><b>${L("Character lines","Frases de personajes")}</b></p>`+ls.map(l=>`<p><b>${esc((l.who||"").trim()||"?")}</b>${has(l.when)?` <i>(${esc(l.when.trim())})</i>`:""}: ${esc(l.text.trim())}</p>`).join(""):"");
}
const html=s=>(s.html||"")+extra(s);

return { GENRE_NAMES, genreId, at, sceneFor, LIST, OTHER, by, name, current, forMoon, open, pick, renderPicker, isGame, renderBox, pathsHtml, extra, html, check, p };
})();
