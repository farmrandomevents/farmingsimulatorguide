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
 const setup={cropsOwned:[],animalsOwned:[],neighbourMode:'realistic',neighbours:[{name:'Oakridge Farm',type:'arable',produce:['Wheat'],requires:[]},{name:'Willow Brook Farm',type:'chickens',produce:[],requires:['Wheat']}]};
 const keys=['0','1','2','3','4','5','6','7','8','9','supply','haulage','agreement'];
 const weights=Object.fromEntries(keys.map(k=>[k,k==='haulage'?65:0]));
 await page.addInitScript(({setup,weights})=>{if(!localStorage.getItem('fsg-random-events-farm-setup-v1'))localStorage.setItem('fsg-random-events-farm-setup-v1',JSON.stringify(setup));if(!localStorage.getItem('fsg-first-events-test-v1'))localStorage.setItem('fsg-first-events-test-v1',JSON.stringify({tracking:true,calendar:{month:6,year:0,day:1,daysPerMonth:1},selected:[6],eventWeights:weights,minEvents:1,maxEvents:1,sequence:2}));}, {setup,weights});
 await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({contentType:'application/javascript',body:'window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:"test"}}})},rpc:async()=>({data:true})})};'}));
 await page.goto('http://127.0.0.1:'+server.address().port+'/random-events/');
 if(mobile)await page.getByRole('button',{name:'Play on this device'}).click();
 await page.waitForFunction(()=>typeof state!=='undefined'&&typeof generate==='function');
 assert.equal(await page.locator('#contractWorkBoard').count(),0);
 assert.ok(await page.evaluate(()=>eligible().length>0&&eligible().every(e=>FSGFarmSetup.eventGroup(e)==='haulage')));
 const before=await page.evaluate(()=>JSON.stringify(state.calendar));
 await page.evaluate(()=>generate());
 assert.ok(await page.evaluate(()=>state.periodEvents.length===1&&state.periodEvents[0].category===6));
 assert.equal(await page.evaluate(()=>JSON.stringify(state.calendar)),before);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.locator('#bannerDecline').click();
 assert.ok(await page.evaluate(()=>state.active.some(x=>x.declined&&x.completed)));
 await page.reload();if(mobile)await page.getByRole('button',{name:'Play on this device'}).click();
 await page.waitForFunction(()=>typeof state!=='undefined'&&typeof generate==='function');
 assert.ok(await page.evaluate(()=>state.active.some(x=>x.declined&&x.completed)));
 assert.equal(await page.evaluate(()=>state.eventWeights.haulage),65);
 assert.equal(await page.evaluate(()=>state.eventWeights.agreement),0);
 assert.equal(await page.evaluate(()=>JSON.stringify(state.calendar)),before);
 assert.deepEqual(errors,[]);
 await page.close();console.log('PASS '+(mobile?'360px contractor':'1100px mixed')+': weighted haulage draw, hidden finder, calendar unchanged, decline and reload');
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
