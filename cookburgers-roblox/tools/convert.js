// turns the phone game's data.js (+ cosmetics etc) into a Roblox module so every number matches
const fs=require('fs'),vm=require('vm');const D=process.argv[2];
const cut=(f,re)=>{const s=fs.readFileSync(D+'/'+f,'utf8');const m=s.match(re);if(!m)throw f+re;return m[0]};
let src=fs.readFileSync(D+'/data.js','utf8')+'\n'+cut('cosmetics.js',/const COS = \{[\s\S]*?\n\};/)+'\n'+cut('daily.js',/const DAILY = .*;/)+'\n'+cut('daily.js',/const QUESTS = \[[\s\S]*?\];/)+'\n'+cut('daily.js',/const PETS = \[[\s\S]*?\];/)+'\n'+cut('casino.js',/const CRATES = \[[\s\S]*?\];/)+'\n'+cut('events.js',/const PARTIES = \[[\s\S]*?\];/)+'\n'+cut('chars.js',/const EMOTES = \[[\s\S]*?\];/)+'\n'+cut('fx.js',/const AFKS = \[.*?\];/)+'\n'+cut('game.js',/const RB_PERKS = \[[\s\S]*?\];/);
const em=fs.readFileSync(D+'/emojis.js','utf8').match(/const \w+ = \[\s*\n?[\s\S]*?\n\];/)[0].replace(/const \w+/,'const EMOJIS');
src+='\n'+em+'\nout={RAR,RORDER,ING,ZONES,MUTS,WEATHER,POTS,DICE,NETS,UPGS:UPGS.map(u=>({id:u.id,n:u.n,base:u.base,gr:u.gr,max:u.max})),B,BASE_COLS,DECOR,COS,DAILY,QUESTS,PETS,CRATES,PARTIES,EMOTES:EMOTES.map(e=>({id:e.id,n:e.n,price:e.price,ev:e.ev})),AFKS,RB_PERKS,EMOJIS,INGO:Object.keys(ING),EVENTS:EVENTS.map(e=>({id:e.id,n:e.n,tag:e.tag,start:e.start/1000,stop:e.end/1000}))};';
const c={out:null,Date,Math,console,window:{}};vm.createContext(c);vm.runInContext(src,c);const o=c.out;
const col=new Set(['c','col','ground','ground2','sky','deck','aw','bun','botbun','sauce','cheese']);
const L=(v,k)=>{if(v===null||v===undefined)return'nil';if(typeof v==='number')return String(v);if(typeof v==='boolean')return String(v);
 if(typeof v==='string'){if(/^#[0-9a-f]{6}$/i.test(v))return String(parseInt(v.slice(1),16));return JSON.stringify(v)}
 if(Array.isArray(v))return'{'+v.map(x=>L(x)).join(',')+'}';
 return'{'+Object.entries(v).filter(([,x])=>x!==undefined&&x!==null).map(([k,x])=>(/^[A-Za-z_]\w*$/.test(k)&&k!=='end'?k:'["'+k+'"]')+'='+L(x,k)).join(',')+'}'};
let s='--!nocheck\n-- Made from the phone game (tools/convert.js). Colors are plain numbers.\nlocal D = {}\n';
for(const k in o){if(Array.isArray(o[k])&&typeof o[k][0]==='object')s+='D.'+k+' = {\n'+o[k].map(x=>'\t'+L(x)).join(',\n')+'\n}\n';else if(k==='ING')s+='D.ING = {\n'+Object.entries(o[k]).map(([a,b])=>'\t["'+a+'"]='+L(b)).join(',\n')+'\n}\n';else s+='D.'+k+' = '+L(o[k])+'\n'}
s+=`
D.VERSION = "1.0.0"
D.MAXLV = 5
D.BID, D.MUTX, D.MID, D.RI = {}, {}, {}, {}
for _, b in D.B do D.BID[b.id] = b end
for _, m in D.MUTS do D.MUTX[m.id] = m.x; D.MID[m.id] = m end
for i, r in D.RORDER do D.RI[r] = i - 1 end
D.RI.O = 8
D.SECRETS, D.ETERNAL_NEEDS = {}, {}
for _, b in D.B do
	if b.look.secret then table.insert(D.SECRETS, b) end
	if b.look.e then table.insert(D.ETERNAL_NEEDS, b.id) end
end
function D.find(list, id)
	for i, x in list do if x.id == id then return x, i end end
	return nil
end
return D
`;
fs.writeFileSync(process.argv[3],s);console.log(o.B.length,'burgers',o.EMOJIS.length,'emojis',s.length);
