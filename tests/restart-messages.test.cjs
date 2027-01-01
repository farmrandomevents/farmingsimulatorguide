const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'),c=vm.createContext({window:{},localStorage:{getItem:()=>null,setItem(){}}});
for(const f of ['random-events/farm-setup.js','random-events/supply-agreements.js','farm-messages-test/engine.js'])vm.runInContext(read(f),c);
const S=c.window.FSGFarmSetup,A=c.window.FSGSupplyAgreements,E=c.window.FSGMessages;
const round=x=>JSON.parse(JSON.stringify(x));
test('restart clears gameplay only, keeps preferences and single recoverable exact previous snapshot',()=>{
 const p={tracking:true,calendar:{year:4,month:8,day:2,daysPerMonth:4},frequency:'monthly',selected:[6],currency:'EUR',areaUnit:'hectares',minEvents:2,maxEvents:4,active:[{id:'a'}],used:['x'],current:{id:'a'},weatherHistory:[1],insuranceClaims:[2],supplyAgreements:{records:[{completionPaid:true}]}};
 const next=S.restartProgress(p,11,3,'now');
 assert.equal(next.calendar.year,2);assert.equal(next.calendar.month,11);assert.equal(next.calendar.day,1);assert.equal(next.calendar.daysPerMonth,4);
 assert.equal(next.currency,'EUR');assert.equal(next.maxEvents,4);assert.equal(next.tracking,true);
 for(const k of ['active','used','current','weatherHistory','insuranceClaims','supplyAgreements'])assert.equal(next[k],undefined);
 assert.deepEqual(round(next.restartBackup.progress),p);assert.deepEqual(round(S.restoreProgress(next,'later')).supplyAgreements,p.supplyAgreements);
 const newer=S.restartProgress(next,0,1);assert.equal(newer.restartBackup.progress.restartBackup,undefined);
 assert.throws(()=>S.restartProgress(p,12,1));assert.throws(()=>S.restartProgress(p,0,0));
});
test('restart UI is on individual farm and updates only versioned progress; old saved reset redirects',()=>{
 const js=read('my-farm/farm-settings.js'),html=read('my-farm/index.html'),gen=read('random-events/generator.js');
 assert.match(html,/id="game-options"/);assert.match(html,/id="restart-month"/);assert.match(html,/id="restore-game"/);
 assert.match(js,/farms.save\(window.FSGAccount,farm,'progress',progress\)/);assert.match(js,/if\(!saved\)throw new Error\('Progress changed/);assert.match(gen,/Restart Game in My Farm/);
});
test('all new offers vary quantities, scale rewards, retain accepted and pending original terms',()=>{
 const make=()=>({tracking:true,calendar:{month:2,year:0},selected:[6],neighbourMode:'casual'});
 let s=make(),o=A.offer(s,S,()=>0);assert.equal(o.quantity,'6 hay bales');assert.equal(o.bonus,750);
 s=make();let i=0;o=A.offer(s,S,()=>[0,.99,.99][i++]);assert.equal(o.quantity,'12 hay bales');assert.equal(o.bonus,1500);assert.equal(o.completion,3000);
 o.bonus=250;o.completion=500;assert.equal(A.offer(s,S).bonus,250);assert.ok(A.accept(s,o.id));assert.equal(s.supplyAgreements.records[0].bonus,250);
});
test('messages copies real neighbour configurations, never modifies original or production progress',()=>{
 const farm={name:'Testing',setup:{neighbours:[{name:'Oakridge Farm',farmer:'Arthur',type:'dairy',requires:['Hay'],deliveryPoint:'Hay barn'}]},progress:{active:[1]}};
 const before=round(farm),s=E.create(farm,2,1,{rng:()=>0});assert.deepEqual(farm,before);assert.equal(s.neighbours[0].name,'Oakridge Farm');assert.equal(s.neighbours[0].deliveryPoint,'Hay barn');assert.equal(s.active,undefined);assert.equal(s.threads[0].kind,'supply');
});
test('negotiations happen once, accept persisted contract, monthly reminders and payments idempotent',()=>{
 let s=E.create(null,2,1,{rng:()=>0}),t=s.threads[0],o=A.pending(s),old=o.bonus;assert.ok(E.reply(s,t.id,1));assert.ok(o.bonus>=old);assert.equal(E.options(s,t).length,2);assert.ok(E.reply(s,t.id,0));assert.equal(E.reply(s,t.id,0),false);
 let a=A.book(s).records[0];assert.ok(A.deliver(s,a.id,E.abs(s)));assert.ok(A.recordPayment(s,a.id,E.abs(s)));assert.equal(A.recordPayment(s,a.id,E.abs(s)),false);
 s=round(s);E.advance(s);assert.ok(s.threads[0].messages.some(m=>m.text.includes('reminder')));assert.equal(A.recordPayment(s,a.id,a.month),false);
 E.advance(s);assert.equal(A.book(s).records[0].deliveries[1].status,'missed');
});
test('15 branching story templates, seasonal messages, quiet months, persistent conversations',()=>{
 assert.equal(E.stories.length,15);let s=E.create(null,0,1),seen=new Set(),quiet=0;
 for(let i=0;i<36;i++){for(const t of s.threads){if(t.storyId){seen.add(t.storyId);const st=E.stories.find(x=>x.id===t.storyId);assert.ok(!st.season||st.season.includes(t.messages[0].month%12));}if(E.options(s,t).length)E.reply(s,t.id,E.options(s,t).length-1);}
 const before=s.threads.length;E.advance(s,()=>((i*37)%100)/100);if(s.threads.length===before)quiet++;s=round(s);}
 assert.ok(seen.size>=9);assert.ok(quiet>0);assert.equal(s.calendar.year,3);
});
test('test permissions use allowlisted owned row, no client INSERT, no production mutations',()=>{
 const sql=read('farm-messages-test/private-test-schema.sql'),js=read('farm-messages-test/app.js');
 assert.match(sql,/enable row level security/);assert.match(sql,/revoke all.*public, anon, authenticated/);assert.match(sql,/grant update\(state,version\)/);assert.doesNotMatch(sql,/grant insert/i);assert.match(sql,/with check \(\(select auth.uid\(\)\) = user_id\)/);
 assert.match(js,/eq\('user_id',user.id\).eq\('version',row.version\)/);assert.doesNotMatch(js,/from\('fsg_saved_farms'\)\.(update|insert|delete|upsert)/);assert.match(js,/storageKey:'fsg-messages-test-auth'/);
});
test('mobile-style UI handlers deny unauthorised accounts and allow private conversation, delivery and month actions',async()=>{
 class Node{
  constructor(tag='div',text=''){this.tag=tag;this.textContent=text;this.children=[];this.hidden=false;this.disabled=false;this.value='';this.attrs={};}
  append(...n){this.children.push(...n)} replaceChildren(...n){this.children=n} add(n){this.children.push(n);if(this.children.length===1)this.value=String(n.value)} setAttribute(k,v){this.attrs[k]=v;}
 }
 const nodes={},$=id=>nodes[id]??=new Node(), flatten=n=>[n,...n.children.flatMap(flatten)],find=(root,t)=>flatten(root).find(n=>n.textContent===t);
 const document={getElementById:$,createElement:tag=>new Node(tag),querySelectorAll:()=>[]};
 let signed=false,denied=false,db={state:null,version:0};
 const client={auth:{getUser:async()=>({data:{user:signed?{id:'tester'}:null}}),signInWithPassword:async input=>{signed=true;denied=input.email==='deny@example.com';return{}},signOut:async()=>{signed=false;return{}}},
 from(table){let update,conditions={};const q={select(){return q},update(v){update=v;return q},eq(k,v){conditions[k]=v;return q},order(){return Promise.resolve({data:[{id:'test',name:'Testing'}]})},async maybeSingle(){if(table==='fsg_saved_farms')return{data:{name:'Testing',setup:{neighbours:[{name:'Oakridge Farm',farmer:'Arthur',type:'dairy',requires:['Hay'],deliveryPoint:'Hay barn'}]}}};if(denied)return{data:null};if(update){if(conditions.version!==db.version)return{data:null};db=round(update);}return{data:round(db)}}};return q;}};
 const w={supabase:{createClient:()=>client},matchMedia:()=>({matches:true})},context=vm.createContext({window:w,document,confirm:()=>true,Option:class extends Node{constructor(text,value){super('option',text);this.value=value;}},localStorage:{getItem:()=>null,setItem(){}},location:{reload(){}},setInterval(){}});
 for(const f of ['random-events/farm-setup.js','random-events/supply-agreements.js','farm-messages-test/shared-rules.js','farm-messages-test/dialogue.js','farm-messages-test/engine.js','farm-messages-test/phase.js','farm-messages-test/conversations.js','farm-messages-test/experience.js'])vm.runInContext(read(f),context);w.FSGPhaseUI={render(){}};vm.runInContext('Math.random=()=>0',context);vm.runInContext(read('farm-messages-test/app.js'),context);
 const event=email=>({preventDefault(){},target:{email:{value:email},password:{value:'mock'},reset(){}}});
 await $('login-form').onsubmit(event('deny@example.com'));assert.match($('status').textContent,/not been authorised/);assert.equal(db.state,null);
 await $('login-form').onsubmit(event('allow@example.com'));assert.equal($('setup').hidden,false);
 $('farm-picker').value='test';$('start-month').value='2';$('start-year').value='1';await $('new-game').onsubmit({preventDefault(){}});assert.equal(db.state.farmName,'Testing');
 $('threads').children[0].onclick();await new Promise(r=>setImmediate(r));
 find($('replies'),'Could you improve the bonus?').onclick();await new Promise(r=>setImmediate(r));
 find($('replies'),'Accept agreement').onclick();await new Promise(r=>setImmediate(r));assert.equal(db.state.supplyAgreements.records.length,1);
 const delivery=$('replies').children.find(n=>n.textContent.startsWith('I’ve delivered this month'));delivery.onclick();await new Promise(r=>setImmediate(r));
 $('replies').children.find(n=>n.textContent.startsWith('I’ve received the')).onclick();await new Promise(r=>setImmediate(r));assert.equal(db.state.supplyAgreements.records[0].deliveries[0].paid,true);
 $('advance').onclick();await new Promise(r=>setImmediate(r));assert.equal(db.state.calendar.month,3);
});

test('old saved chats sort by latest message, archived accepted agreements reopen for reminders',()=>{
 let s=E.create(null,2,1,{rng:()=>0}),t=s.threads[0],id=t.id;
 assert.equal(E.archive(s,id),false);assert.ok(E.reply(s,id,0));assert.ok(E.archive(s,id));
 assert.equal(E.inbox(s).length,0);assert.equal(E.inbox(s,true)[0].id,id);
 s.threads.push({id:'older',messages:[{month:E.abs(s),text:'Hi'}],stage:'closed'});
 s=round(s);E.advance(s);assert.equal(E.inbox(s).find(x=>x.id===id).archived,false);
 assert.ok(E.inbox(s).find(x=>x.id===id).unread);
 assert.ok(E.inbox(s).findIndex(x=>x.id===id)<E.inbox(s).findIndex(x=>x.id==='older'));
 assert.equal(E.archive(s,id),true);assert.equal(E.archive(s,id,false),true);
});
test('price counteroffers are short, do not repeat original request, do not duplicate commitments',()=>{
 const s=E.create(null,2,1,{rng:()=>0}),t=s.threads[0],o=A.pending(s);
 assert.ok(E.reply(s,t.id,1));const text=t.messages.at(-1).text;
 assert.match(text,/£/);assert.ok(!text.includes(o.quantity));assert.ok(text.length<120);
 assert.ok(E.reply(s,t.id,0));assert.equal(A.book(s).records.length,1);assert.equal(E.reply(s,t.id,0),false);
 const old={id:'old-story',kind:'story',stage:'reply',storyId:'grain',messages:[{month:E.abs(s),text:'Original offer'}],point:'Grain store',name:'Oakridge'};
 s.threads.push(old);assert.ok(E.reply(s,old.id,1));assert.match(old.messages.at(-1).text,/£900/);
 assert.ok(E.reply(s,old.id,0));assert.equal(s.tasks.at(-1).bonus,900);assert.equal(E.reply(s,old.id,0),false);
});
test('weather and crop warnings come from farmhand, restrictions are optional and expire',()=>{
 let s=E.create(null,0,1),farms=0,restrictions=0;
 for(let i=0;i<60;i++){
  for(const t of s.threads){const story=E.stories.find(x=>x.id===t.storyId);
   if(story?.role==='farmhand'){assert.equal(t.farmer,'Farmhand');assert.equal(t.name,'Your farm');farms++;}
   if(E.options(s,t).length){if(['flood','pest'].includes(t.storyId)){assert.ok(E.reply(s,t.id,0));assert.ok(s.tasks.at(-1).restriction);restrictions++;}else E.reply(s,t.id,E.options(s,t).length-1);}
  }
  E.advance(s,()=>((i*37)%100)/100);
 }
 assert.ok(farms>0);assert.ok(restrictions>0);
 assert.ok(s.tasks.filter(t=>t.restriction).every(t=>t.status==='expired'||t.status==='delivered'));
});

test('public coming-soon page offers only a link to the existing private login',()=>{
 const html=read('farm-messages.html');
 assert.match(html,/Coming soon/);
 assert.match(html,/href="farm-messages-test\/"[^>]*>Admin test login<\/a>/);
 assert.doesNotMatch(html,/<input[^>]+type="password"/);
});
