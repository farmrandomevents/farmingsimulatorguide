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
 const setup={contractWorkMode:mobile?'contractor':'mixed',contractServices:['bulk','supply'],cropsOwned:[],animalsOwned:[],neighbourMode:'realistic',neighbours:[{name:'Oakridge Farm',type:'arable',produce:['Wheat'],requires:[]},{name:'Willow Brook Farm',type:'dairy',produce:[],requires:['Wheat']}]};
 await page.addInitScript(({setup})=>{if(!localStorage.getItem('fsg-random-events-farm-setup-v1'))localStorage.setItem('fsg-random-events-farm-setup-v1',JSON.stringify(setup));if(!localStorage.getItem('fsg-first-events-test-v1'))localStorage.setItem('fsg-first-events-test-v1',JSON.stringify({tracking:true,calendar:{month:6,year:0,day:1,daysPerMonth:1},selected:[1,6],sequence:2}));}, {setup});
 await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({contentType:'application/javascript',body:'window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:"test"}}})},rpc:async()=>({data:true})})};'}));
 await page.goto('http://127.0.0.1:'+server.address().port+'/random-events/');
 if(mobile)await page.getByRole('button',{name:'Play on this device'}).click();
 await page.waitForFunction(()=>typeof state!=='undefined'&&typeof addContractWork==='function');
 await page.locator('#addContractWork').waitFor();
 const before=await page.evaluate(()=>JSON.stringify([state.calendar,state.periodKey,state.periodEvents]));
 if(mobile)assert.ok(await page.evaluate(()=>eligible().every(e=>FSGContractor.isWork(e)||e.custom?.category===6)));
 assert.equal(await page.locator('#contractWorkChoice option').count(),2);
 await page.locator('#contractWorkChoice').selectOption('local-supply-bulk');
 await page.locator('#addContractWork').click();
 await page.locator('#eventActionText').getByText(/Normal sale price plus/).waitFor();
 assert.equal(await page.evaluate(()=>JSON.stringify([state.calendar,state.periodKey,state.periodEvents])),before);
 assert.ok(await page.evaluate(()=>state.active.some(x=>x.eventId==='local-supply-bulk'&&!x.completed)));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.locator('#bannerComplete').click();
 assert.ok(await page.evaluate(()=>state.active.some(x=>x.eventId==='local-supply-bulk'&&x.completed)));
 assert.equal(await page.locator('#contractWorkChoice option').count(),1);
 await page.locator('#addContractWork').click();
 await page.locator('#bannerDecline').click();
 assert.ok(await page.evaluate(()=>state.active.some(x=>x.eventId==='local-haulage-bulk'&&x.declined&&x.completed)));
 assert.equal(await page.locator('#addContractWork').isEnabled(),false);
 await page.reload();if(mobile)await page.getByRole('button',{name:'Play on this device'}).click();
 await page.waitForFunction(()=>typeof state!=='undefined'&&typeof addContractWork==='function');
 assert.ok(await page.evaluate(()=>state.active.some(x=>x.eventId==='local-haulage-bulk'&&x.declined)));
 assert.equal(await page.evaluate(()=>JSON.stringify([state.calendar,state.periodKey,state.periodEvents])),before);
 assert.deepEqual(errors,[]);
 await page.close();console.log('PASS '+(mobile?'360px contractor':'1100px mixed')+': selected work, calendar unchanged, completion, decline and reload');
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
