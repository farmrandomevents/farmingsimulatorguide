const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('book editions link to the exact confirmed listings and explain QR eligibility',()=>{
 const s=read('books.html');
 assert.match(s,/<h3>Full-colour edition<\/h3>[\s\S]*?href="https:\/\/www.amazon.co.uk\/dp\/B0HV8QXCWQ"/);
 assert.match(s,/<h3>Black-and-white edition<\/h3>[\s\S]*?href="https:\/\/www.amazon.co.uk\/dp\/B0HVVHCY6D"/);
 assert.match(s,/Both editions include a QR code/);
 assert.match(s,/this book does not include a QR code or companion gameplay access[\s\S]*?href="https:\/\/www.amazon.co.uk\/dp\/B0GXDY8VL8"/);
 const data=[...s.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(m=>JSON.parse(m[1]));
 assert.equal(data[0].mainEntity.itemListElement.length,3);
 assert.ok(data[0].mainEntity.itemListElement.every(item=>item.item['@type']==='Book'&&!item.item.offers));
});
test('public sitemap retains guides and includes all new conversion pages without private saves or placeholders',()=>{
 const urls=[...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
 assert.equal(urls.length,new Set(urls).size);
 assert.equal(urls.filter(u=>u.includes('/guides/')).length,93);
 for(const p of ['books.html','farm-events.html','farm-events-handbook.html','farm-events-access.html','random-events/demo.html'])assert.ok(urls.includes('https://farmingsimulatorguide.com/'+p),p);
 for(const p of ['my-farm/','random-events/index.html','ai-competitors.html','campaigns.html','farm-messages.html','multiplayer-events.html'])assert.ok(!urls.includes('https://farmingsimulatorguide.com/'+p),p);
});
test('public pages have canonical metadata and private pages are noindex',()=>{
 const pages=['index.html','books.html','farm-events.html','farm-events-access.html','farm-events-handbook.html','random-events/demo.html','gameplay-guides.html','about.html','contact.html','book-owners.html'];
 for(const p of pages){const s=read(p);assert.ok(s.includes('rel="canonical" href="https://farmingsimulatorguide.com/'+(p==='index.html'?'':p)+'"'),p);assert.match(s,/<meta name="description" content="[^"]+"/);assert.equal((s.match(/<h1\b/g)||[]).length,1,p)}
 for(const p of ['my-farm/index.html','random-events/index.html','ai-competitors.html','campaigns.html','farm-messages.html','multiplayer-events.html','random-events.html'])assert.match(read(p),/<meta name="robots" content="noindex/);
});
test('conversion links are visible on the main acquisition pages and preserve key game controls',()=>{
 for(const p of ['index.html','farm-events.html','farm-events-access.html','farm-events-handbook.html','random-events/demo.html','gameplay-guides.html']){
  const s=read(p);assert.match(s,/class="book-promo/);assert.match(s,/href="(?:\.\.\/)?books\.html#ultimate-gameplay-guide"/);
 }
 const game=read('random-events/index.html');for(const id of ['event','photo','eventAction','generate','mobileTools','mobileFarmName','mobileFarmDate','farmLaunch','farmEventsGame','event-neighbour'])assert.ok(game.includes('id="'+id+'"'),id);
});
test('shared guide conversion component adds one books link and does not touch non-guide pages',()=>{
 const src=read('navigation.js'),part=src.slice(src.indexOf('// One relevant, unobtrusive next step'));
 class Node{constructor(name){this.name=name;this.children=[]}append(...x){this.children.push(...x)}setAttribute(){}querySelector(selector){return this.children.find(x=>'.'+x.className===selector)}}
 const run=(pathname,article)=>{const head=new Node('head'),context=vm.createContext({URL,navigationScript:'https://farmingsimulatorguide.com/navigation.js',location:{pathname},document:{head,querySelector:()=>article,createElement:n=>new Node(n)}});vm.runInContext(part,context);return context};
 const article=new Node('main'),ctx=run('/guides/wheat.html',article);assert.equal(article.children.length,1);const actions=article.children[0].children[2];assert.equal(actions.children[0].href,'https://farmingsimulatorguide.com/books.html');assert.equal(actions.children[1].href,'https://farmingsimulatorguide.com/random-events/demo.html');
 // A second script execution has fresh lexical scope and still must not add another panel.
 run('/guides/wheat.html',article);assert.equal(article.children.length,1);
 const other=new Node('main');run('/my-farm/',other);assert.equal(other.children.length,0);
});


test('actual cropped book covers are clickable, with no oversized tractor banner',()=>{
 const s=read('books.html');
 assert.doesNotMatch(s,/book-hero-art|assets\/books\.webp/);
 const cards=[...s.matchAll(/<a class="cover-link" href="([^"]+)"[^>]*><img src="([^"]+)"/g)];
 assert.deepEqual(cards.map(m=>m[1]),['https://www.amazon.co.uk/dp/B0HV8QXCWQ','https://www.amazon.co.uk/dp/B0HVVHCY6D','https://www.amazon.co.uk/dp/B0GXDY8VL8']);
 assert.equal(cards[0][2],cards[1][2]);assert.notEqual(cards[0][2],cards[2][2]);
 for(const [,url,img] of cards){const bytes=fs.readFileSync(path.join(root,img));assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(bytes.length>10000);}
 assert.match(s,/book-catalogue\.css\?v=1/);assert.match(read('book-catalogue.css'),/@media\(max-width:700px\)/);
 assert.match(s,/id="ultimate-gameplay-guide"/);assert.match(s,/id="realistic-roleplaying-guide"/);
});
