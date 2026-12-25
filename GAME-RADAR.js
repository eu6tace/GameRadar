// GAME RADAR — Scriptable widget v2
// Uses GitHub Contents API (avoids stale raw.githubusercontent.com CDN cache).
const DATA_URL = "https://api.github.com/repos/eu6tace/GameRadar/contents/events.json?ref=main";
const CACHE_NAME = "gameradar-events.json";
const C = {
  wine:new Color("#64243F"), plum:new Color("#351A2B"),
  dark:new Color("#171019"), white:Color.white(),
  muted:new Color("#D0B9C6"), accent:new Color("#F0A9C8")
};
const fm=FileManager.local();
const cachePath=fm.joinPath(fm.documentsDirectory(),CACHE_NAME);
const validDate=v=>{if(!v)return null;const d=new Date(v);return isNaN(d.getTime())?null:d;};

function activeEvents(payload){
  const now=Date.now();
  return (Array.isArray(payload.events)?payload.events:[])
    .filter(e=>e&&e.game&&e.title&&(!validDate(e.deadline)||validDate(e.deadline).getTime()>now))
    .sort((a,b)=>{
      const da=validDate(a.deadline),db=validDate(b.deadline);
      if(!da&&!db)return 0;if(!da)return 1;if(!db)return -1;return da-db;
    });
}
async function loadFeed(){
  let networkError=null;
  try{
    const req=new Request(DATA_URL);
    req.method="GET";
    req.headers={"Accept":"application/vnd.github.raw+json","User-Agent":"GAME-RADAR-Scriptable"};
    req.timeoutInterval=20;
    const raw=await req.loadString();
    const data=JSON.parse(raw);
    if(!data||!Array.isArray(data.events))throw new Error("GitHub вернул JSON без массива events");
    fm.writeString(cachePath,JSON.stringify(data));
    return {data,online:true,error:null};
  }catch(e){networkError=String(e);}
  if(fm.fileExists(cachePath)){
    try{
      const cached=JSON.parse(fm.readString(cachePath));
      if(Array.isArray(cached.events))return {data:cached,online:false,error:networkError};
    }catch(e){networkError+="; cache: "+e;}
  }
  return {data:{updatedAt:null,events:[]},online:false,error:networkError};
}
function add(parent,value,size,color,bold=false){
  const t=parent.addText(String(value));
  t.font=bold?Font.boldSystemFont(size):Font.systemFont(size);
  t.textColor=color;t.lineLimit=1;return t;
}
function deadline(v){
  const d=validDate(v);
  return d?d.toLocaleDateString("ru-RU",{day:"2-digit",month:"2-digit"}):"";
}
function row(parent,e,compact=false){
  const r=parent.addStack();r.centerAlignContent();
  if(!compact){add(r,"•",15,C.accent,true);r.addSpacer(5);}
  const box=r.addStack();box.layoutVertically();
  add(box,e.game,compact?10:11,C.white,true);
  if(!compact)add(box,e.title,9,C.muted);
  r.addSpacer();if(e.deadline)add(r,deadline(e.deadline),9,C.accent);
}
function header(parent,n,online){
  const r=parent.addStack();r.centerAlignContent();
  add(r,"◈",16,C.accent,true);r.addSpacer(5);
  add(r,"GAME RADAR",11,C.white,true);r.addSpacer();
  add(r,(online?"LIVE":"OFFLINE")+" · "+n,8,online?C.accent:C.muted,true);
}
const result=await loadFeed();
const events=activeEvents(result.data),count=events.length;
const w=new ListWidget(),family=config.widgetFamily;
const g=new LinearGradient();g.colors=[C.wine,C.plum,C.dark];
g.locations=[0,0.55,1];g.startPoint=new Point(0,0);g.endPoint=new Point(1,1);
w.backgroundGradient=g;w.setPadding(12,14,12,14);

if(family==="accessoryCircular"){
 const n=add(w,count,25,C.white,true);n.centerAlignText();
 const l=add(w,"СОБЫТИЙ",8,C.accent,true);l.centerAlignText();
}else if(family==="accessoryInline"){
 add(w,"◈ GAME RADAR · "+count+" событий",12,C.white,true);
}else if(family==="accessoryRectangular"){
 header(w,count,result.online);w.addSpacer(4);
 if(!count)add(w,result.error?"Нет данных":"Нет активных событий",10,C.muted);
 for(const e of events.slice(0,2))add(w,e.game+" · "+e.title,9,C.white);
}else if(family==="small"){
 header(w,count,result.online);w.addSpacer(5);add(w,count,36,C.white);
 add(w,"АКТИВНЫЕ СОБЫТИЯ",8,C.accent,true);w.addSpacer(5);
 if(count)row(w,events[0],true);else add(w,result.error?"Ошибка загрузки":"Новых наград нет",9,C.muted);
}else if(family==="medium"){
 header(w,count,result.online);w.addSpacer(8);
 const m=w.addStack();m.centerAlignContent();add(m,count,34,C.white);m.addSpacer(9);
 const info=m.addStack();info.layoutVertically();add(info,"АКТИВНЫЕ",9,C.accent,true);add(info,"события",10,C.muted);
 w.addSpacer(7);
 if(!count)add(w,result.error?"Не удалось загрузить фид":"Пока нет актуальных событий",10,C.muted);
 for(const e of events.slice(0,3)){row(w,e);w.addSpacer(5);}
}else{
 header(w,count,result.online);w.addSpacer(12);
 const m=w.addStack();m.centerAlignContent();add(m,count,42,C.white);m.addSpacer(12);
 const info=m.addStack();info.layoutVertically();add(info,"АКТИВНЫЕ",10,C.accent,true);add(info,"игровые события",11,C.muted);
 w.addSpacer(12);
 if(!count)add(w,result.error?"Ошибка загрузки фида":"Нет активных событий",11,C.muted);
 for(const e of events.slice(0,8)){row(w,e);w.addSpacer(9);}
 w.addSpacer();add(w,"UPDATED · "+(result.data.updatedAt||"нет данных"),8,C.muted);
}
const first=events.find(e=>e.claimUrl||e.sourceUrl);
w.url=first?(first.claimUrl||first.sourceUrl):"https://github.com/eu6tace/GameRadar";
w.refreshAfterDate=new Date(Date.now()+30*60*1000);
Script.setWidget(w);
if(config.runsInApp){
 if(family==="small")w.presentSmall();
 else if(family==="medium")w.presentMedium();
 else if(family==="large")w.presentLarge();
 else if(family==="accessoryCircular")w.presentAccessoryCircular();
 else if(family==="accessoryRectangular")w.presentAccessoryRectangular();
 else if(family==="accessoryInline")w.presentAccessoryInline();
 else w.presentMedium();
}
Script.complete();
