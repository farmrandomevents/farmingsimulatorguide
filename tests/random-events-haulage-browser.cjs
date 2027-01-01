const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const root=path.resolve(__dirname,'..');
 const server=http.createServer((req,res)=>{let p=path.join(root,new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';try{res.setHeader('Content-Type',p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':p.endsWith('.webp')?'image/webp':'text/html');res.end(fs.readFileSync(p));}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']});
 try{
 for(const mobile of [false,true]){
 const page=await browser.newPage({viewport:{width:mobile?360:1100,height:800},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const setup={neighbourMode:'realistic',neighbours:[{name:'Oakridge Farm',type:'arable',produce:['Wheat'],requires:[],deliveryPoint:'Grain store',haulage:{dispatch:['bulk'],receive:[],hire:[]}},{name:'Merchant Depot',type:'other',produce:[],requires:['Wheat'],deliveryPoint:'Intake',haulage:{dispatch:[],receive:['bulk'],hire:[]}}]};
 await page.addInitScript(({setup})=>{if(!localStorage.getItem('fsg-random-events-farm-setup-v1'))localStorage.setItem('fsg-random-events-farm-setup-v1',JSON.stringify(setup));if(!localStorage.getItem('fsg-first-events-test-v1'))localStorage.setItem('fsg-first-events-test-v1',JSON.stringify({tracking:true,calendar:{month:6,year:0,day:1,daysPerMonth:1},selected:[6],sequence:2}));}, {setup});
 await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({contentType:'application/javascript',body:'window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:"test"}}})},rpc:async()=>({data:true})})};'}));
 await page.goto('http://127.0.0.1:'+server.address().port+'/random-events/');
 if(mobile)await page.getByRole('button',{name:'Play on this device'}).click();
 await page.waitForFunction(()=>typeof state!=='undefined'&&typeof showEvent==='function');
 // Force a specific eligible random card, avoiding unrelated random draws.
 await page.evaluate(()=>{const e=eligible().find(e=>e.id==='local-haulage-bulk');if(!e)throw Error('route unavailable');const v=instantiate(e);autoTrack(v);state.periodEvents=[v];showEvent(v);persist();});
 await page.locator('#eventActionText').getByText(/Hand over all sale proceeds/).waitFor();
 assert.ok(await page.locator('#eventActionText').textContent().then(t=>t.includes('Merchant Depot (Intake)')));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.locator('#bannerDecline').click();
 assert.ok(await page.evaluate(()=>state.active.some(x=>x.eventId==='local-haulage-bulk'&&x.declined&&x.completed)));
 assert.equal(await page.locator('#bannerDecline').isVisible(),false);
 assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('fsg-first-events-test-v1')).active.some(x=>x.declined)));
 await page.reload();if(mobile)await page.getByRole('button',{name:'Play on this device'}).click();
 await page.waitForFunction(()=>typeof state!=='undefined'&&typeof showEvent==='function');
 assert.ok(await page.evaluate(()=>state.active.some(x=>x.declined)));
 await page.evaluate(()=>{const e=eligible().find(e=>e.id==='local-haulage-bulk');const v=instantiate(e);autoTrack(v);state.periodEvents=[v];showEvent(v);persist();});
 await page.locator('#bannerComplete').click();
 assert.ok(await page.evaluate(()=>state.active.filter(x=>x.eventId==='local-haulage-bulk').every(x=>x.completed)));
 assert.deepEqual(errors,[]);
 await page.close();console.log('PASS '+(mobile?'360px mobile':'1100px desktop')+': matched route, fee-only settlement, decline and persisted completion');
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
