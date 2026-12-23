/* "Kithe presents Moonbook": the approved 10 s opening (Chat, v4), played
   every time the app is opened fresh. The page loads once per open, so coming
   back from the background never replays it. Tap anywhere to skip.
   It starts the moment the page opens (this script sits right after #intro),
   and the book loads behind it; the page calls INTRO.after() for what follows.
   In the phone app the app plays it instead (src/Intro.tsx); this page waits.
   Sound off: the video plays silent. Calm or reduce-motion: the final emblem
   as a still for 2 s instead. The video and still are packed in by build-www. */
window.INTRO=(function(){
const MP4="/*INTROMP4*/", STILL="/*INTROSTILL*/";
const BLUE="#0f1d5d", WHITE="#f2f4f4";
function bars(bg, dark){ try{ if(window.MuseNative && MuseNative.theme) MuseNative.theme(bg, dark); }catch(e){} }
let ended=false, waiting=[];
function after(f){ if(ended) f(); else waiting.push(f); }
function start(o){
  const el=document.getElementById("intro");
  let over=false, timers=[];
  function finish(){
    if(over) return; over=true;
    timers.forEach(clearTimeout);
    const v=el && el.querySelector("video"); if(v){ try{ v.pause(); }catch(e){} }
    if(el){ el.classList.add("out"); setTimeout(()=>{ el.hidden=true; el.innerHTML=""; }, 400); }
    ended=true; waiting.splice(0).forEach(f=>{ try{ f(); }catch(e){} });
  }
  if(!el){ finish(); return; }
  // A later page of the same open (another book, the shelf): the opening already played.
  if(document.documentElement.classList.contains("mb-quick")){ el.hidden=true; finish(); return; }
  // In the phone app the opening is played by the app itself, before this page has
  // even loaded; just wait for it to end.
  if(window.MuseNative && MuseNative.nativeIntro){
    el.hidden=true;
    MuseNative.introWait().then(finish, finish);
    return;
  }
  el.addEventListener("click", finish);
  const still = o.calm || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  if(still || !MP4){
    el.style.background=BLUE; bars(BLUE, true);
    el.innerHTML='<img alt="Moonbook" src="data:image/webp;base64,'+STILL+'">';
    timers.push(setTimeout(finish, 2000));
    return;
  }
  bars(WHITE, false);
  const v=document.createElement("video");
  // Straight from the packed data: the browser decodes it, no copying in script first.
  v.playsInline=true; v.muted=!o.sound; v.preload="auto"; v.src=MP4.indexOf("url:")===0 ? MP4.slice(4) : "data:video/mp4;base64,"+MP4; // the web app keeps the video beside the page
  v.addEventListener("ended", finish);
  v.addEventListener("error", finish);
  el.appendChild(v);
  // The page around the film turns blue with it (seen on wide screens): the film's own clock decides, 3.5 to 4.3 s.
  const mix=()=>{
    if(over) return;
    const u=Math.min(1,Math.max(0,(v.currentTime-3.5)/.8)), k=u*u*(3-2*u);
    el.style.background="rgb("+[[242,15],[244,29],[244,93]].map(c=>Math.round(c[0]+(c[1]-c[0])*k)).join(",")+")";
    if(u<1) requestAnimationFrame(mix);
  };
  requestAnimationFrame(mix);
  // The backdrop turns deep blue at about 3.3-4.3 s; the bars follow.
  timers.push(setTimeout(()=>{ if(!over) bars(BLUE, true); }, 3800));
  // Never let a stuck video block writing.
  timers.push(setTimeout(finish, 12000));
  const p=v.play();
  if(p && p.catch) p.catch(()=>{
    // Some phones refuse sound without a tap first: play silent rather than not at all.
    if(over) return; v.muted=true; v.play().catch(finish);
  });
}
return {start, after};
})();
// The writer's sound and Calm settings come with the book the app hands the page.
(function(){
  let ui={}; try{ ui=(window.MuseNative && MuseNative.bootUi) || JSON.parse(localStorage.getItem("musebook_v1")||"{}").ui || {}; }catch(e){}
  INTRO.start({ sound: ui.sound!==false, calm: !!ui.calm });
})();
