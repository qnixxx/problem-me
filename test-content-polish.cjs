'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=__dirname;
const pages=['replay.html','problem.html',
'index.html','techniques.html',
'5-whys.html','fishbone.html','pareto.html','comparison.html',
'articles/5-whys.html','articles/fishbone.html','articles/pareto.html','articles/comparison.html',
'privacy.html','features.html',
'explore.html','foundations.html','choose-method.html','professional-cases.html','practice.html','glossary.html',
'evidence-lab.html','lab-signin.html','lab-warehouse.html','lab-migration.html',
'special-investigation-3sat.html'
];
const cases=['5-whys.html','fishbone.html','pareto.html','comparison.html'];
const guides=pages.filter(p=>p.startsWith('articles/'));
const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
const robots=fs.readFileSync(path.join(root,'robots.txt'),'utf8');
assert(robots.includes('Sitemap: https://problem.me/sitemap.xml'),'robots sitemap advertised');
const found=[...sitemap.matchAll(/<loc>https:\/\/problem\.me\/([^<]*)<\/loc>/g)].map(m=>m[1]||'index.html');
assert.equal(found.length,pages.length,'sitemap has one URL per public content page');
assert.equal(new Set(found).size,found.length,'sitemap paths unique');
assert.deepEqual([...found].sort(),[...pages].sort(),'sitemap matches editorial routes');
const pattern=/<meta\s+(?:name="robots"\s+content="noindex|content="noindex[^"]*"\s+name="robots")/i;
function checkSheet(html, page, name){
 const prefix=page.startsWith('articles/')?'../':'';
 const paths=[...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/gi)]
   .map(m=>m[1].split(/[?#]/)[0]);
 assert.equal(paths.filter(href=>href===prefix+name).length,1,page+' loads '+name+' once');
 assert(fs.existsSync(path.join(root,name)),name+' exists');
}
for(const p of pages){
 const html=fs.readFileSync(path.join(root,p),'utf8');
 const head=html.split('</head>')[0];
 const preview='https://problem.me/problem-me-orbit.jpg';
 for(const key of ['og:image','twitter:image']){
   assert.equal(head.split('"'+key+'"').length,2,p+' one '+key);
   assert(head.includes('"'+key+'" content="'+preview+'"'),p+' shared social artwork '+key);
   assert(head.includes('"'+key+':alt" content="problem.me'),p+' social image description');
 }
 assert(head.includes('name="twitter:card" content="summary_large_image"'),p+' large preview');
 assert(fs.existsSync(path.join(root,'problem-me-orbit.jpg')),'social artwork is packaged');
 assert(!/\b(?:academy|course structure|kepner.tregoe)\b/i.test(head.match(/<title>(.*?)<\/title>/i)[1]),p+' independent title');
 assert(html.includes('explore.html#sources'),p+' sources in footer');
 assert(!/href="(?:\.\.\/)?(?:articles\/)?(?:academy|kepner-tregoe)\.html/.test(html),p+' links directly to current pages');
 assert(!pattern.test(head),p+' should be indexable');
 assert(!/\bv(?:0|2)\.\d+(?:\.\d+)?\b/i.test(html),p+' must not mention a superseded version');
 assert(head.includes('https://problem.me/'+(p==='index.html'?'':p)),p+' canonical or social URL');
 assert(!/<(?:input|textarea|select|form)\b/i.test(html),p+' no editable input');
 assert(head.includes("connect-src 'none'"),p+' outbound requests forbidden');
 if(p==='replay.html'){
   const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
   assert.equal(scripts.length,1);
   const js=scripts[0][1];
   const digest=require('node:crypto').createHash('sha256').update(js).digest('base64');
   assert(head.includes("script-src 'sha256-"+digest+"';"),'only approved replay script');
   assert(!/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(js),'replay stays in memory');
 }else{
   assert(!/<(?:button|script)\b/i.test(html)&&head.includes("script-src 'none'"),p+' script-free reading page');
 }
 const prefix=p.startsWith('articles/')?'../':'';
 for(const name of ['site-structure.css','studio.css','design.css'])checkSheet(head,p,name);
 assert(!/capybara|capy-status|pm-boot-intro|pm-footer-cursor/i.test(html),p+' no retired branding');
 assert((html.match(/class="pm-global-header"/g)||[]).length===1,p+' exactly one global header');
 assert((html.match(/class="pm-global-footer"/g)||[]).length===1,p+' exactly one simple footer');
 const footer=html.match(/<footer class="pm-global-footer">([\s\S]*?)<\/footer>/);
 assert(footer,p+' footer exists');
 assert(footer[1].includes('class="pm-footer-word"'),p+' footer word can highlight on hover');
 assert(footer[1].includes('class="pm-footer-dot"'),p+' footer keeps the green dot-me segment');
 assert(html.includes('problem<em>.me</em>'),p+' header wordmark');
 assert((html.match(/class="pm-global-nav"/g)||[]).length===1,p+' primary navigation');
 const primary=html.match(/<nav class="pm-global-nav"[^>]*>([\s\S]*?)<\/nav>/);
 assert(primary,p+' primary nav exists');
 const items=[...primary[1].matchAll(/<a href="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(items,['index.html','explore.html','techniques.html','practice.html'].map(x=>prefix+x),p+' same four top-level destinations');
 if(p!=='index.html'){
   assert(html.includes('class="pm-breadcrumbs"'),p+' contextual breadcrumb');
   assert(html.includes('class="pm-crumbs-inner"'),p+' breadcrumb trail');
 }
 if(cases.includes(p)||guides.includes(p)){
   assert(/rel="canonical"/i.test(head),p+' canonical link');
   assert(/property="og:description"/i.test(head),p+' sharing description');
   assert(!/og:description"\s+content="[^"]*\binteractive\b/i.test(head),p+' obsolete preview copy');
 }
}
const studio=fs.readFileSync(path.join(root,'studio.css'),'utf8');
assert(studio.length>14000,'sitewide Studio Edition contains full design treatments');
assert(studio.includes('prefers-reduced-motion:reduce'),'Studio Edition motion accessibility');
assert(!studio.includes('@import') && !studio.includes('https://') && !studio.includes('http://'),'no remote style or font dependencies');
for(const component of ['.pm-global-header','.pm-journey-card','.ev-case','.library-grid','.ac-hero-split','.pm-footer-title']){
 assert(studio.includes(component),'Studio Edition styles '+component);
}
for(const [i,page] of cases.entries()){
 const asset='signal-'+i+'.svg';
 assert(fs.existsSync(path.join(root,asset)),asset+' method artwork');
 for(const route of ['index.html','techniques.html','articles/'+page,page]){
   const html=fs.readFileSync(path.join(root,route),'utf8');
   const images=[...html.matchAll(/<img\b[^>]*src="([^"?]+)[^"]*"/g)].map(m=>path.basename(m[1]));
   assert.equal(images.filter(name=>name===asset).length,1,route+' includes '+asset+' once');
 }
 const report=fs.readFileSync(path.join(root,page),'utf8');
 for(const id of ['story','figure','analysis']){
   assert(report.includes('id="'+id+'"')&&report.includes('href="#'+id+'"'),page+' linked '+id);
 }
 checkSheet(report,page,'outages.css');
}
for(const p of ['foundations.html','choose-method.html','professional-cases.html','practice.html','glossary.html']){
 const html=fs.readFileSync(path.join(root,p),'utf8');
 assert(html.includes('ac-shell ac-hero-split'),'Explore cover split on '+p);
 assert(html.includes('class="ac-hero-portrait"'),'Explore signal cover on '+p);
 assert(/class="ac-hero-portrait">\s*<img[^>]*alt=""/.test(html),'decorative cover art on '+p);
}
const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
const feature=fs.readFileSync(path.join(root,'features.html'),'utf8');
assert(home.includes('application-version" content="1.0"'),'v1.0 release metadata');
assert(home.includes('class="field"')&&fs.existsSync(path.join(root,'field.svg')),'home orbital illustration');
assert(feature.includes('Inside problem.me') && feature.includes('id="overview"'),'project overview');
assert(!feature.includes('RELEASE HISTORY') && !feature.includes('class="timeline"'),'no historical release timeline');
assert(fs.existsSync(path.join(root,'brand.css')),'current design stylesheet');
assert(!fs.readdirSync(root).some(n=>/^RELEASE-v/i.test(n)),'release history documents removed from production tree');
assert(home.includes('Skip to main content'),'keyboard Skip link');
assert((home.match(/class="pm-journey-card"/g)||[]).length===3,'three distinct homepage destinations');
assert(!home.includes('id="mission"')&&!home.includes('id="academy-paths"')&&!home.includes('id="launch"'),'homepage avoids duplicate funnels');
const design=fs.readFileSync(path.join(root,'design.css'),'utf8');
assert(design.includes('prefers-reduced-motion:no-preference'),'wordmark motion preference');
for(const animation of ['pm-loop-turn','pm-spectral-shift'])assert(design.includes('@keyframes '+animation),animation);
assert(!fs.readdirSync(root).some(n=>n.endsWith('.js')),'site root has no application JavaScript');
const academy=fs.readFileSync(path.join(root,'explore.html'),'utf8');
const pathfinder=fs.readFileSync(path.join(root,'choose-method.html'),'utf8');
const professionals=fs.readFileSync(path.join(root,'professional-cases.html'),'utf8');
const practice=fs.readFileSync(path.join(root,'practice.html'),'utf8');
const glossary=fs.readFileSync(path.join(root,'glossary.html'),'utf8');
assert(home.includes('href="explore.html"'),'Explore visible on home');
assert(academy.includes('href="foundations.html"')&&academy.includes('href="professional-cases.html"'),'learning path navigation');
assert(academy.includes('id="sources"'),'Explore maintains source section');
for(const term of ['ITIL®','PeopleCert','Kepner–Tregoe','Kepner-Tregoe, Inc.','ASQ','not affiliated with','independent field guide']){
 assert(academy.includes(term),'Explore attribution mentions '+term);
}
const comparisonGuide=fs.readFileSync(path.join(root,'articles/comparison.html'),'utf8');
assert(comparisonGuide.includes('href="../explore.html#sources"'),'Comparison field guide links to attribution');
assert(comparisonGuide.includes('Problem.me created the depot example'),'Comparison guide independently positioned');
assert(pathfinder.includes('Pareto Analysis')&&pathfinder.includes('Comparative diagnosis'),'method-selection content');
assert((professionals.match(/class="ac-case"/g)||[]).length===4,'four professional cases');
assert((practice.match(/class="ac-quiz"/g)||[]).length===8,'eight self-checks');
assert((practice.match(/<details>/g)||[]).length===8,'eight native disclosure answers');
assert((glossary.match(/class="ac-term"/g)||[]).length===22,'22 glossary definitions');
for(const p of ['explore.html','foundations.html','choose-method.html','professional-cases.html','practice.html','glossary.html']){
 const html=fs.readFileSync(path.join(root,p),'utf8');
 checkSheet(html,p,'academy.css');
 assert(html.includes('Skip to content'),'Explore keyboard skip '+p);
 assert(html.includes('href="explore.html"'),'Explore navigation '+p);
}
const labs=['lab-signin.html','lab-warehouse.html','lab-migration.html'];
const labHub=fs.readFileSync(path.join(root,'evidence-lab.html'),'utf8');
assert(practice.includes('href="evidence-lab.html"'),'Evidence Lab discoverable from Practice');
assert(academy.includes('Did the new booking system shorten the queue?'),'original public service example');
assert((academy.match(/class="ac-card"/g)||[]).length===11,'Explore has seven questions and four method cards');
assert((labHub.match(/class="ev-case"/g)||[]).length===3,'Evidence Lab has three scenario cards');
for(const p of labs){
 const html=fs.readFileSync(path.join(root,p),'utf8');
 checkSheet(html,p,'evidence-lab.css');
 assert(html.includes('id="brief"'),p+' case brief');
 assert(html.includes('id="debrief"'),p+' verification debrief');
 for(const stage of ['stage1','stage2','stage3'])assert(html.includes('id="'+stage+'"'),p+' missing '+stage);
 assert((html.match(/<details class="ev-branch(?: caution)?">/g)||[]).length===6,p+' six decision disclosures');
 assert((html.match(/<details class="ev-evidence">/g)||[]).length===3,p+' three evidence packets');
 assert((html.match(/<summary>/g)||[]).length===9,p+' native disclosure summaries');
 assert((html.match(/href="#stage2"/g)||[]).length>=2,p+' decision progression');
 assert((html.match(/href="#stage3"/g)||[]).length>=2,p+' decision progression');
 assert((html.match(/href="#debrief"/g)||[]).length>=2,p+' debrief progression');
 assert(html.includes('FICTIONAL'),p+' fictional data labeling');
}
assert(labHub.includes('href="lab-signin.html"')&&labHub.includes('href="lab-warehouse.html"')&&labHub.includes('href="lab-migration.html"'),'all three Lab routes discoverable');
for(const page of labs){
 const html=fs.readFileSync(path.join(root,page),'utf8');
 assert(/class="ev-hero-art">\s*<img[^>]*alt=""/.test(html),page+' decorative lab illustration');
 assert(html.includes('class="ev-investigation-frame"'),page+' evidence framing');
 assert(html.includes('class="ev-frame-grid"'),page+' observed vs unknown grid');
 assert(html.includes('class="ev-review"'),page+' reasoning and verification workshop');
 assert((html.match(/class="ev-check-grid"/g)||[]).length===1,page+' verification actions');
 assert(html.includes('Evidence boundary'),page+' knowledge limits');
}
assert(labHub.includes('id="investigation-route"'),'shared investigation learning route');
assert(!home.includes('NO INPUT. JUST INSIGHT_'),'homepage uses learning-first language');
assert(!academy.includes('STILL COMPLETELY READ-ONLY_'),'Explore does not foreground platform restrictions');
assert(!labHub.includes('NO DATA ENTRY'),'Lab uses investigator-first labels');
for(const p of ['5-whys.html','fishbone.html','pareto.html','comparison.html']){
 const html=fs.readFileSync(path.join(root,p),'utf8');
 assert(!html.includes('READ-ONLY CASE STUDY'),p+' editorial case label');
}
const special=fs.readFileSync(path.join(root,'special-investigation-3sat.html'),'utf8');
assert(practice.includes('href="special-investigation-3sat.html"'),'Special Investigation discoverable under Practice');
assert(feature.includes('href="special-investigation-3sat.html"'),'Special Investigation in current feature overview');
assert(special.includes('SPECIAL INVESTIGATION 001'),'the named special-investigation series');
assert(special.includes('signal-0.svg'),'special investigation illustration');
checkSheet(special,'special-investigation-3sat.html','special-investigation.css');
assert(special.includes('href="practice.html"'),'returns to parent Practice section');
assert(special.includes('href="https://openai.com/index/building-scientific-understanding-with-academic-communities/"'),'official research source');
assert(special.includes('does not prove P = NP'),'no exaggerated theorem claim');
assert(special.includes('Case study in evaluating a research claim') && special.includes('primary source for the authors’ claim'),'research claim identified and qualified');
assert((special.match(/<tr data-sat=/g)||[]).length===8,'all eight 3-SAT assignments');
assert((special.match(/<tr data-sat="yes"/g)||[]).length===4,'precisely four satisfying assignments');
assert((special.match(/<tr data-sat="no"/g)||[]).length===4,'precisely four failing assignments');
assert((special.match(/<details class="sat-disclosure">/g)||[]).length===4,'four inspectable worked responses');
assert(!/<(?:form|input|textarea|button|select|script)\b/i.test(special),'Special Investigation preserves no-input boundary');
const clauses=[[1,2,3],[-1,2,-3],[1,-2,3],[-1,-2,3]];
let solutions=0;
for(let k=0;k<8;k++){
 const bits=[Boolean(k&4),Boolean(k&2),Boolean(k&1)];
 const satisfied=clauses.every(clause=>clause.some(lit=>lit>0?bits[lit-1]:!bits[-lit-1]));
 if(satisfied)solutions++;
}
assert.equal(solutions,4,'published logic puzzle checked independently');
const record=fs.readFileSync(path.join(root,'problem.html'),'utf8');
for(const id of ['scope','contain','test','change','verify']){
 assert(home.includes('href="problem.html#'+id+'"')&&record.includes('id="'+id+'"'),'reachable problem stage '+id);
}
assert(record.includes('id="worksheet"')&&record.includes('id="review"'),'review and reusable record');
console.log('PASS v1.0 Studio Edition: 25 educational pages, illustrated method covers, unified design and no visitor inputs.');
