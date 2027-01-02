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
 const newEvents=await page.evaluate(()=>['neighbour-2026-harvest-help','weather-2026-25'].map(id=>instantiate(events.find(e=>e.id===id))));
 assert.match(newEvents[0].description,/grain merchant/);assert.match(newEvents[1].description,/two hay bales/);assert.ok(newEvents.every(x=>x.tradeOffer&&!/available contract|contract payment/.test(x.description)));
 await page.close();
 const settings=await browser.newPage({viewport:{width:mobile?360:1100,height:800},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
 const settingsErrors=[];settings.on('pageerror',e=>settingsErrors.push(e.message));
 await settings.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({contentType:'application/javascript',body:`
 const key='mock-frequency-farm';let row=JSON.parse(localStorage.getItem(key)||'null')||{id:'test',name:'Testing',setup:{neighbours:[],cropsOwned:[],animalsOwned:[]},progress:{eventWeights:{haulage:85},calendar:{month:6,year:0,day:1,daysPerMonth:1}},setup_version:1,progress_version:1};
 window.supabase={createClient(){return {auth:{getSession:async()=>({data:{session:{user:{id:'tester',email:'test@example.com'}}}}),onAuthStateChange(){}},rpc:async()=>({data:true}),from(){let changes;const q={select(){return q},eq(){return q},order(){return Promise.resolve({data:[{id:row.id,name:row.name}]})},update(v){changes=v;return q},async maybeSingle(){if(changes){row={...row,...changes};localStorage.setItem(key,JSON.stringify(row));}return{data:JSON.parse(JSON.stringify(row))};}};return q;}}}};
 `}));
 await settings.goto('http://127.0.0.1:'+server.address().port+'/my-farm/?farm=test');
 await settings.getByRole('button',{name:'Event Settings',exact:true}).click();
 const toggle=settings.getByRole('switch',{name:'Farm-to-farm haulage enabled'}),slider=settings.getByRole('slider',{name:'Farm-to-farm haulage frequency'});
 assert.equal(await slider.inputValue(),'85');assert.equal(await toggle.isChecked(),true);
 await toggle.uncheck();assert.equal(await slider.isDisabled(),true);
 await settings.getByRole('button',{name:'Save Changes',exact:true}).click();await settings.getByText('Farm setup saved.',{exact:true}).waitFor();
 assert.equal(await settings.evaluate(()=>JSON.parse(localStorage.getItem('mock-frequency-farm')).progress.eventWeights.haulage),0);
 await settings.reload();await settings.getByRole('button',{name:'Event Settings',exact:true}).click();
 assert.equal(await toggle.isChecked(),false);assert.equal(await slider.inputValue(),'85');await toggle.check();assert.equal(await slider.isDisabled(),false);assert.equal(await slider.inputValue(),'85');
 await settings.getByRole('button',{name:'Restore default frequencies'}).click();assert.equal(await slider.inputValue(),'65');assert.equal(await toggle.isChecked(),true);
 // Optional extras must save on both phone and desktop and survive reload.
 if(mobile)await settings.getByRole('button',{name:'Back to Farm Settings'}).click();
 await settings.getByRole('button',{name:'Gameplay Extras',exact:true}).click();
 await settings.getByLabel('Farm characters',{exact:true}).check();
 await settings.getByRole('textbox',{name:'Person 1 name'}).fill('Jamie');
 await settings.getByText('Change portrait',{exact:true}).first().click();
 await settings.getByRole('button',{name:'Portrait 30',exact:true}).first().click();
 await settings.getByLabel('Enable merchant depot',{exact:true}).check();
 await settings.getByRole('button',{name:'Save Changes',exact:true}).click();await settings.getByText('Farm setup saved.',{exact:true}).waitFor();
 const stored=await settings.evaluate(()=>JSON.parse(localStorage.getItem('mock-frequency-farm')).setup);
 assert.equal(stored.charactersEnabled,true);assert.equal(stored.characters[0].name,'Jamie');assert.equal(stored.characters[0].portrait,30);assert.equal(stored.facilities.merchant.enabled,true);
 await settings.reload();await settings.getByRole('button',{name:'Gameplay Extras',exact:true}).click();
 assert.equal(await settings.getByRole('textbox',{name:'Person 1 name'}).inputValue(),'Jamie');
 assert.equal(await settings.getByLabel('Farm characters',{exact:true}).isChecked(),true);
 assert.ok(await settings.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(settingsErrors,[]);await settings.close();
 console.log('PASS '+(mobile?'360px contractor':'1100px mixed')+': weighted haulage draw, hidden finder, calendar unchanged, decline and reload');
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
