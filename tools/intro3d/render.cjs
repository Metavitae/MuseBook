// node render.cjs <work dir> <out dir> <frames: 200,290 or 131-215>   (work dir holds plate.png and old/fNNN.png)
const http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require(process.env.PW||"playwright-core");
const [work,out,list]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const fr=list.split(",").flatMap(s=>{const [a,b]=s.split("-").map(Number);return b?Array.from({length:b-a+1},(_,i)=>a+i):[a];});
const type={".html":"text/html",".js":"text/javascript",".png":"image/png"};
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(q.url),base=u.startsWith("/work/")?path.resolve(work):__dirname,f=path.resolve(base,"."+(u.startsWith("/work/")?u.slice(5):u));
 if(!f.startsWith(base+path.sep)||!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{"content-type":type[path.extname(f)]||"application/octet-stream"});fs.createReadStream(f).pipe(s);});
srv.listen(0,"127.0.0.1",async()=>{let b;try{
 b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:["--enable-unsafe-swiftshader",...(process.env.GL?["--use-angle="+process.env.GL,"--ignore-gpu-blocklist"]:["--use-angle=swiftshader"])]});
 const p=await b.newPage();p.on("console",m=>console.log(m.text().slice(0,300)));p.on("pageerror",e=>console.log("ERR",e.message));
 await p.goto(`http://127.0.0.1:${srv.address().port}/scene.html`);await p.waitForFunction("window.ready",null,{timeout:30000});
 const t0=Date.now();for(const n of fr)fs.writeFileSync(path.join(out,"f"+String(n).padStart(3,"0")+".png"),Buffer.from(await p.evaluate(n=>frame(n),n),"base64"));
 console.log(fr.length+" frames, "+((Date.now()-t0)/fr.length|0)+" ms each");
}catch(e){console.log(e.message);process.exitCode=1;}finally{if(b)await b.close();srv.close();}});
