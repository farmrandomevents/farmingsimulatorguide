// Run with local chromium + playwright. All auth and database operations are
// mocked in-browser; this never signs in or alters production.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const root=path.resolve(__dirname,'..');
 const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://localhost').pathname);const file=p.endsWith('/')?p+'index.html':p;try{res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']});}catch(e){server.close();throw e;}
 try{
 const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});await page.addInitScript(()=>{Math.random=()=>0;});page.on('dialog',d=>d.accept());const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({contentType:'application/javascript',body:`
 let signed=false, denied=false, row={state:null,version:0};
 window.supabase={createClient(){return {
 auth:{getUser:async()=>({data:{user:signed?{id:'mock-test-user'}:null}}),signInWithPassword:async c=>{signed=true;denied=c.email.startsWith('denied');return{}},signOut:async()=>{signed=false;return{}}},
 from(table){let update,select,conditions={};const q={select(v){select=v;return q},eq(k,v){conditions[k]=v;return q},update(v){update=v;return q},order(){return Promise.resolve({data:[{id:'test',name:'Testing'}]})},async maybeSingle(){if(table==='fsg_saved_farms')return {data:{name:'Testing',setup:{neighbours:[{name:'Oakridge Farm',farmer:'Arthur',type:'dairy',requires:['Hay'],deliveryPoint:'Hay barn'}]}}};if(denied)return{data:null};if(update){if(conditions.version!==row.version)return{data:null};row=JSON.parse(JSON.stringify(update));}return{data:JSON.parse(JSON.stringify(row))}}};return q;}
 }}};
 `}));
 await page.goto('http://127.0.0.1:'+server.address().port+'/farm-messages.html');
 await page.getByRole('link',{name:'Admin test login for Farm Messages'}).click();
 await page.getByRole('heading',{name:'Sign in to test'}).waitFor();
 assert.equal(await page.locator('#game').isVisible(),false);
 await page.getByLabel('Email').fill('denied@example.com');await page.getByLabel('Password').fill('test');await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await page.getByText('This account has not been authorised for the private test.').waitFor();
 assert.equal(await page.locator('#game').isVisible(),false);
 await page.getByLabel('Email').fill('test@example.com');await page.getByLabel('Password').fill('test');await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await page.locator('#farm-picker').selectOption('test');await page.locator('#player-name').fill('Mark');await page.locator('#farmhand-name').fill('David');
 await page.getByRole('button',{name:'Start test game'}).click();
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 assert.equal(await page.locator('#edit-player').inputValue(),'Mark');assert.equal(await page.locator('#edit-farmhand').inputValue(),'David');
 await page.locator('#edit-farmhand').fill('Tom');await page.getByRole('button',{name:'Save settings'}).click();
 await page.locator('#name-settings').waitFor({state:'hidden'});
 await page.getByRole('button',{name:/Arthur · Oakridge Farm/}).click();
 await page.getByRole('button',{name:'Could you improve the bonus?'}).click();await page.getByRole('button',{name:'Accept agreement'}).click();
 await page.locator('#chat').getByText('First delivery is due this month.',{exact:false}).waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await page.getByRole('button',{name:'In progress',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'New message',exact:true}).count(),0);
 await page.getByRole('button',{name:/I’ve delivered this month/}).click();await page.getByRole('button',{name:/I’ve received the.*bonus for/}).click();await page.locator('#chat').getByText(/I’ve received the.*bonus for/).waitFor();
 await page.getByRole('button',{name:'Archive',exact:true}).click();
 await page.getByRole('button',{name:'Archived',exact:true}).click();
 await page.getByRole('button',{name:/Arthur · Oakridge Farm/}).click();
 await page.getByRole('button',{name:'Unarchive',exact:true}).click();
 await page.getByRole('button',{name:'Inbox',exact:true}).click();

 await page.getByRole('button',{name:'Advance month',exact:false}).click();await page.getByText('April · Year 1',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Messages',exact:true}).click();
 await page.locator('#threads').getByText(/this month|next delivery/i).first().waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.setViewportSize({width:1100,height:800});
 await page.getByRole('button',{name:/Arthur · Oakridge Farm/}).first().click();
 assert.ok(await page.locator('#inbox').isVisible());assert.ok(await page.locator('#conversation').isVisible());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.getByRole('button',{name:'Back to chats'}).click();
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 assert.equal(await page.locator('#edit-farmhand').inputValue(),'Tom');await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.getByRole('button',{name:'Farm records',exact:true}).click();
 await page.getByRole('button',{name:'Add equipment',exact:true}).click();await page.getByLabel('Make / model').fill('John Deere 6155R');await page.getByLabel('Horsepower (0 if unknown)').fill('155');await page.getByRole('button',{name:'Send / save'}).click();
 await page.getByText('Please update the machinery register: John Deere 6155R',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Farm records',exact:true}).click();await page.getByText('John Deere 6155R · Tractor · 155 hp',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Add field',exact:true}).click();await page.getByLabel('Field number').fill('12');await page.getByLabel('Size in hectares').fill('4.5');await page.getByLabel('Crop',{exact:true}).selectOption('Wheat');await page.getByRole('button',{name:'Send / save'}).click();
 await page.getByText('Please update field 12 (Wheat).',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Farm Office',exact:true}).count(),0);await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByLabel('Message delivery').selectOption('random');await page.getByRole('button',{name:'Save settings'}).click();await page.getByRole('button',{name:'Start receiving messages'}).click();await page.getByRole('button',{name:'Pause messages'}).waitFor();await page.getByRole('button',{name:'Pause messages'}).click();await page.setViewportSize({width:360,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);console.log('PASS public link, mobile 360px and desktop 1100px: denied/authorised login, copy, negotiation, acceptance, delivery/payment, month, no overflow');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
