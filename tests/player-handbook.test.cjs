const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const handbook=read('farm-events-handbook.html');
test('handbook anchor ids are unique and all contents entries exist',()=>{
 const ids=[...handbook.matchAll(/\bid="([^"]+)"/g)].map(a=>a[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const [,target] of handbook.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(target),target);
 for(const name of ['quick-start','play-styles','farm-settings','payment-farm','payments','neighbours','merchant-deliveries','playing-events','calendar','machinery','custom-events','saves','mobile','troubleshooting','references'])assert.ok(ids.includes(name),name);
});
test('payment guidance includes the additional haulage bonus and protects multi-farm saves',()=>{
 assert.match(handbook,/haulage bonus on top/i);
 assert.match(handbook,/reimburse only any unrecovered merchant purchase cost/i);
 assert.match(handbook,/Do not accept a merge warning on your only save/i);
 assert.match(handbook,/companion website, not a Farming Simulator mod/i);
});
test('handbook is discoverable from all entry points and core game controls remain in place',()=>{
 for(const name of ['index.html','farm-events-access.html','my-farm/index.html','random-events/index.html','random-events/demo.html']){
  const page=read(name);
  const links=[...page.matchAll(/href="([^"]*farm-events-handbook\.html(?:#[^"]*)?)"/g)].map(a=>a[1]);
  assert.ok(links.length,name);
  for(const link of links){
   const [file,fragment]=link.split('#');
   assert.equal(path.resolve(root,path.dirname(name),file),path.join(root,'farm-events-handbook.html'));
   if(fragment)assert.ok(handbook.includes('id="'+fragment+'"'),fragment);
  }
 }
 const game=read('random-events/index.html');
 for(const id of ['event','photo','eventAction','generate','mobileTools','mobileFarmName','mobileFarmDate','farmLaunch','farmEventsGame','event-neighbour'])assert.ok(game.includes('id="'+id+'"'),id);
 const farm=read('my-farm/index.html');
 for(const id of ['my-neighbours','neighbour-list','farm-settings-form','custom-events','save-and-return'])assert.ok(farm.includes('id="'+id+'"'),id);
});
test('existing payment-guide anchor remains compatible and update cache is versioned',()=>{
 assert.match(read('farm-events-access.html'),/id="payment-guide"/);
 assert.match(read('random-events/service-worker.js'),/v61-neighbour-profiles/);
});
