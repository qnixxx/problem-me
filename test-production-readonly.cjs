'use strict';
// Browser regression for all published problem.me v1.0 educational pages.
// Enforces no visitor-input controls, third-party requests, or application storage.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=__dirname;
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.jpeg':'image/jpeg','.jpg':'image/jpeg','.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
 let file=path.resolve(root,'.'+pathname);
 if(pathname.endsWith('/'))file=path.join(file,'index.html');
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 fs.readFile(file,(err,bytes)=>{res.writeHead(err?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(err?'Missing':bytes);});
});
const routes=['index.html','replay.html','problem.html','techniques.html','5-whys.html','fishbone.html','pareto.html','comparison.html',
'articles/5-whys.html','articles/fishbone.html','articles/pareto.html','articles/comparison.html',
'privacy.html','features.html',
'explore.html','foundations.html','choose-method.html','professional-cases.html','practice.html','glossary.html',
'evidence-lab.html','lab-signin.html','lab-warehouse.html','lab-migration.html','special-investigation-3sat.html'];
const cases=['5-whys.html','fishbone.html','pareto.html','comparison.html'];
async function checkBrands(page,route,motion){
 for(const selector of ['.pm-global-brand','.pm-footer-title']){
  const brand=page.locator(selector);
  assert(await brand.isVisible(),route+' visible '+selector);
  const state=await brand.evaluate(el=>{
    const loop=getComputedStyle(el,'::before');
    const suffix=getComputedStyle(el.querySelector('em,.pm-footer-dot'));
    return {text:el.textContent,icon:loop.backgroundImage.startsWith('url(')&&parseFloat(loop.width)>0,
      animations:[loop.animationName,suffix.animationName]};
  });
  assert.equal(state.text,'problem.me',route+' '+selector);
  assert(state.icon,route+' orbital mark');
  assert.deepEqual(state.animations,motion?['pm-loop-turn','pm-spectral-shift']:['none','none'],route+' motion preferences');
 }
}
async function checkArt(page,selector,signals){
 const images=await page.locator(selector).evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{
   img.loading='eager';
   await img.decode();
   const rect=img.getBoundingClientRect();
   return {path:new URL(img.src).pathname,alt:img.getAttribute('alt'),visible:rect.width>0&&rect.height>0};
 })));
 assert.deepEqual(images.map(img=>img.path),signals.map(i=>'/signal-'+i+'.svg'),selector+' matching artwork');
 assert(images.every(img=>img.visible&&img.alt===''),selector+' decorative images');
}
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const base='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  for(const width of [1440,390,320]){
   const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
   const page=await ctx.newPage();
   const errors=[],missing=[],external=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.status()>=400)missing.push(r.status()+' '+r.url());});
   page.on('request',r=>{if(!r.url().startsWith(base))external.push(r.url());});
   for(const route of routes){
    await page.goto(base+'/'+route,{waitUntil:'load'});
    assert(await page.title(),route+' title');
    const sheets=await page.locator('link[rel="stylesheet"]').evaluateAll(links=>
      links.map(link=>({path:new URL(link.href).pathname,loaded:Boolean(link.sheet)&&!link.disabled})));
    for(const name of ['site-structure.css','studio.css','design.css']){
      const matches=sheets.filter(sheet=>sheet.path==='/'+name);
      assert.equal(matches.length,1,route+' loads '+name+' once');
      assert(matches[0].loaded,route+' applies '+name);
    }
    assert.equal(await page.locator('main').count(),1,route+' main landmark');
    assert.equal(await page.locator('.pm-global-header').count(),1,route+' consistent global header');
    assert.equal(await page.locator('.pm-global-nav a').count(),4,route+' four top-level links');
    assert.deepEqual(await page.locator('.pm-global-nav a').allTextContents(),['Home','Explore','Methods','Practice'],route+' predictable nav labels');
    if(width<=390){
      const header=await page.locator('.pm-global-header').evaluate(el=>{
        const nav=el.querySelector('.pm-global-nav');
        const links=[...nav.querySelectorAll('a')];
        const active=nav.querySelector('a[aria-current]');
        return {height:el.getBoundingClientRect().height,
          targets:links.map(a=>a.getBoundingClientRect().height),
          activeBackground:active?getComputedStyle(active).backgroundColor:null,
          underline:active?getComputedStyle(active).borderBottomWidth:null};
      });
      assert(header.height<=100,route+' mobile header is compact: '+header.height);
      assert(header.targets.every(h=>h>=43),route+' mobile nav tap targets remain >=44px');
      if(header.activeBackground){
        assert.equal(header.activeBackground,'rgba(0, 0, 0, 0)',route+' active tab has no large filled pill');
        assert.equal(header.underline,'2px',route+' active tab uses a slim underline');
      }
    }
    assert.equal(await page.locator('.pm-global-footer').count(),1,route+' one compact footer');
    assert.equal(await page.locator('.pm-global-footer a[href$="explore.html#sources"]').count(),1,route+' sources link');
    await checkBrands(page,route,false);
    if(!['index.html','replay.html','techniques.html','glossary.html'].includes(route)){
      const map=page.locator('main .reading-map');
      assert(await map.isVisible(),route+' reading map');
      assert(await map.locator('a').evaluateAll(as=>as.length>=3&&as.every(a=>
        document.getElementById(a.hash.slice(1))&&a.getBoundingClientRect().height>=44)),route+' usable shortcuts');
    }
    if(route!=='index.html'){
      assert.equal(await page.locator('.pm-breadcrumbs').count(),1,route+' breadcrumbs');
      assert.equal(await page.locator('.pm-breadcrumbs [aria-current="location"]').count(),1,route+' current breadcrumb location');
    }

    if(route==='problem.html'){
      await page.locator('#review summary').click();
      assert(await page.locator('#review p').first().isVisible(),'closure feedback opens');
      await page.locator('#review summary').click();
      assert(await page.locator('#review p').first().isHidden(),'closure feedback collapses');
      await page.emulateMedia({media:'print'});
      assert(await page.locator('#worksheet li').last().isVisible(),'printable worksheet');
      assert(await page.locator('#scope').isHidden(),'worked answers excluded from print');
      await page.emulateMedia({media:'screen'});
    }
    if(route==='replay.html'){
      assert.equal(await page.locator('input,textarea,form,select,[contenteditable],script[src]').count(),0);
      assert.equal(await page.locator('#track button').count(),5);
      assert.equal(await page.locator('#pause').getAttribute('aria-label'),'Play motion');
      for(let i=0;i<5;i++){
        assert.equal(await page.locator('#track button').nth(i).getAttribute('aria-current'),'step');
        for(const choice of [1,0]){
          await page.locator('.choice').nth(choice).click();
          assert(await page.locator('.result').isVisible());
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'decision fits viewport');
        }
        await page.locator('#next').click();
      }
      assert(await page.locator('#report').isVisible());
      assert((await page.locator('#report').innerText()).includes('5 of 5'));
      assert(await page.locator('#print').isVisible());
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'report fits viewport');
      await page.locator('#report .edit').first().click();
      await page.locator('#track button').nth(1).click();
      assert.equal(await page.locator('#rate').textContent(),'8.0%');
      await page.locator('#reset').click();
      assert.equal(await page.locator('#stageNo').textContent(),'0 / 5 reviewed');
      await page.locator('.choice').first().click();
      await page.reload();
      assert.equal(await page.locator('#stageNo').textContent(),'0 / 5 reviewed');
    }else{
    assert.equal(await page.locator('input,textarea,form,select,button,script,[contenteditable]').count(),0,route+' user input, button or script');
    }
    assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0,route+' browser persistence');
    assert.equal(await page.locator('html.investigation-embedded, .site-drawer, .workspace-shell, .pm-reasoning').count(),0,route+' retired interactive UI');
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    if(overflow>2){
     const details=await page.evaluate(()=>[...document.querySelectorAll('*')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+3).slice(0,12).map(e=>({el:e.tagName,cls:e.className,width:e.clientWidth,scroll:e.scrollWidth,text:(e.textContent||'').trim().slice(0,35)})));
     console.log('OVERFLOW '+route+' '+width+'px '+JSON.stringify(details));
    }
    assert(overflow<=2,route+' horizontal overflow '+width+'px: '+overflow);
    if(cases.includes(route)){
      assert.equal(await page.locator('#story .events li').count(),4,route+' four incident stages');
      const diagram=page.locator('#figure svg[role="img"]');
      assert(await diagram.isVisible(),route+' visible diagram');
      await assert.doesNotReject(()=>diagram.evaluate(svg=>{
        const title=document.getElementById(svg.getAttribute('aria-labelledby'));
        if(!title?.textContent.trim()||!svg.contains(title))throw Error('Missing diagram title');
      }),route+' accessible diagram');
      assert(await page.locator('#figure figcaption').isVisible(),route+' diagram explanation');
    }
    const broken=await page.locator('img').evaluateAll(async imgs=>{
      await Promise.all(imgs.map(img=>new Promise(ok=>{
        img.loading='eager';if(img.complete){ok();return;}
        img.addEventListener('load',ok,{once:true});img.addEventListener('error',ok,{once:true});
      })));
      return imgs.filter(img=>!img.complete||!img.naturalWidth).map(img=>img.src);
    });
    assert.deepEqual(broken,[],route+' images');
    if(route.startsWith('articles/')){
      await checkArt(page,'.signal-card .pm-guide-art img',[cases.indexOf(route.slice('articles/'.length))]);
      const rects=await page.locator('.readonly-guide-actions .readonly-guide-action').evaluateAll(links=>links.map(link=>{
        const r=link.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,height:r.height};
      }));
      assert.equal(rects.length,2,route+' two guide actions');
      assert(rects.every(r=>r.height>=44),route+' guide tap targets');
      const [a,b]=rects;
      assert(!(a.x<b.right-1&&b.x<a.right-1&&a.y<b.bottom-1&&b.y<a.bottom-1),route+' guide links overlap');
      if(width<=390)assert(b.y>=a.bottom+8,route+' guide actions must be stacked on mobile');
    }
    if(cases.includes(route)){
      const rectangles=await page.locator('.readonly-actions a').evaluateAll(links=>links.map(link=>{
        const r=link.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};
      }));
      assert.equal(rectangles.length,2,route+' two concluding links');
      assert(rectangles.every(r=>r.height>=44),route+' touch target');
      const [a,b]=rectangles;
      assert(!(a.x<b.right-1&&b.x<a.right-1&&a.y<b.bottom-1&&b.y<a.bottom-1),route+' links overlap');
      if(width<=390)assert(b.y>=a.bottom+8,route+' mobile links must stack');
    }
   }
   assert.deepEqual(errors,[],'script errors at '+width);
   assert.deepEqual(missing,[],'missing content at '+width);
   assert.deepEqual(external,[],'external network calls at '+width);
   await page.goto(base+'/index.html');
   assert.equal(await page.locator('.readonly-skip-link[href="#top"]').count(),1,'homepage keyboard Skip link');
   assert(await page.locator('main#top').isVisible(),'homepage content visible immediately');
   assert.equal(await page.locator('.pm-boot-intro').count(),0,'no blocking intro');
   await page.locator('.readonly-skip-link').focus();
   assert.equal(await page.locator('.readonly-skip-link').evaluate(el=>getComputedStyle(el).top),'10px','Skip link appears when focused');

   assert.equal(await page.locator('#start .pm-journey-card').count(),3,'three homepage starting paths');
   assert.equal(await page.locator('#techniques .tech').count(),4,'homepage case cards');
   assert.equal(await page.locator('#techniques img.pm-featured-art').count(),4,'four illustrated homepage techniques');
   assert.equal(await page.locator('#techniques .tech pre').count(),0,'homepage art is not crowded by redundant ASCII diagrams');
   assert(await page.locator('img.field').evaluate(img=>img.complete&&img.naturalWidth>0),'orbital hero loads');
   await checkArt(page,'#techniques img.pm-featured-art',[0,1,2,3]);
   const pins=page.locator('.orbit-map a');
   assert.equal(await pins.count(),3,'three orbital destinations');
   assert(await pins.evaluateAll(as=>as.every(a=>{
     const b=a.getBoundingClientRect();
     return b.left>=0&&b.right<=innerWidth+1&&b.height>=44;
   })),'orbital links fit the viewport');
   const reveal=page.locator('#quick-case summary');
   await reveal.click();
   assert.deepEqual(await page.locator('#quick-case details .reading b').allTextContents(),['1%','2%']);
   assert(await page.locator('#quick-case details a').isVisible(),'revealed investigation link');
   await reveal.click();
   assert(!await page.locator('#quick-case details a').isVisible(),'close reveal');
   await page.goto(base+'/techniques.html');
   const questions=page.locator('.picker details');
   assert.equal(await questions.count(),4);
   for(const question of await questions.all()){
     await question.locator('summary').click();
     assert.equal(await question.locator('a:visible').count(),2,'method and worked example');
   }
   assert.equal(await page.locator('.tech-card').count(),4,'library cases');
   assert.equal(await page.locator('.tech-card .visual img').count(),4,'method library has four matching illustrated covers');
   assert.equal(await page.locator('.tech-card .visual pre').count(),0,'no ASCII diagram beneath illustrated covers');
   await checkArt(page,'.tech-card .visual img',[0,1,2,3]);
   assert.equal(await page.locator('#field-guides .guide-card').count(),4,'field guides');
   await page.goto(base+'/features.html');
   assert.equal(await page.locator('.feature-path').count(),4,'v1.0 learning pillars');
   assert.equal(await page.locator('.feature-link').count(),4,'learning resources including 3-SAT');
   assert.equal(await page.locator('.feature-principles li').count(),3,'v1.0 approach');
   assert.equal(await page.locator('article.release,.timeline').count(),0,'feature page contains no historical release timeline');
   assert(await page.getByRole('heading',{name:/Inside problem.me/}).isVisible(),'v1.0 feature overview visible');
   await page.goto(base+'/explore.html');
   assert(await page.locator('main').isVisible(),'Explore content visible');
   assert.equal(await page.locator('.ac-card').count(),11,'Explore questions and method cards');
   for(const p of ['foundations.html','choose-method.html','professional-cases.html','practice.html','glossary.html']){
      await page.goto(base+'/'+p);
      assert.equal(await page.locator('.ac-hero-portrait img').count(),1,p+' illustration-led editorial hero');
      assert(await page.locator('.ac-hero-portrait img').evaluate(img=>img.complete&&img.naturalWidth>0),p+' hero illustration loaded');
   }
   await page.goto(base+'/explore.html');
   await page.goto(base+'/professional-cases.html');
   assert.equal(await page.locator('article.ac-case').count(),4,'four professional cases');
   await page.goto(base+'/practice.html');
   assert.equal(await page.locator('.ac-quiz details').count(),8,'read-only practice self-checks');
   await page.locator('.ac-quiz details').first().locator('summary').click();
   assert(await page.locator('.ac-quiz details').first().getAttribute('open')!==null,'native disclosure works');
   assert.equal(await page.locator('input,textarea,button,select,form,script').count(),0,'practice remains no-input');
   await page.goto(base+'/practice.html');
   assert.equal(await page.locator('a[href="special-investigation-3sat.html"]').count(),1,'Special Investigation visible under Practice');
   await page.goto(base+'/special-investigation-3sat.html');
   assert(await page.getByRole('heading',{name:/Boolean satisfiability/}).isVisible(),'3-SAT main title visible');
   assert.equal(await page.locator('.sat-clause').count(),4,'four example 3-SAT clauses');
   assert.equal(await page.locator('table.sat-table tbody tr').count(),8,'eight assignments');
   assert.equal(await page.locator('table.sat-table tbody tr[data-sat="yes"]').count(),4,'four satisfying assignments');
   assert.equal(await page.locator('.sat-disclosure').count(),4,'worked explanations and truth table');
   await page.locator('.sat-disclosure').first().locator('summary').click();
   assert(await page.locator('.sat-disclosure').first().evaluate(e=>e.open),'native 3-SAT explanation opens');
   await page.locator('.sat-disclosure').nth(2).locator('summary').click();
   assert(await page.locator('.sat-disclosure').nth(2).evaluate(e=>e.open),'truth table disclosure opens');
   assert(await page.locator('table.sat-table').isVisible(),'truth table becomes visible');
   assert.equal(await page.locator('input,textarea,form,select,button,script').count(),0,'3-SAT lesson contains no user input or scripts');
   await page.goto(base+'/glossary.html');
   assert.equal(await page.locator('.term-list a').count(),22,'glossary links');
   await page.locator('.term-list a[href="#term-baseline"]').click();
   assert(await page.locator('.ac-term:target').isVisible(),'glossary term selected');
   assert.equal(await page.locator('.ac-term').count(),22,'Explore glossary');
   await page.goto(base+'/index.html');
   assert.equal(await page.locator('#start a[href="explore.html"]').count(),1,'Explore homepage discovery');
   assert.equal(await page.locator('#start a[href="techniques.html"]').count(),1,'technique homepage discovery');
   assert.equal(await page.locator('#start a[href="practice.html"]').count(),1,'practice homepage discovery');
   await page.goto(base+'/evidence-lab.html');
   assert.equal(await page.locator('.ev-case').count(),3,'Lab hub contains three investigations');
   await checkArt(page,'.ev-case img',[2,3,0]);
   for(const lab of ['lab-signin.html','lab-warehouse.html','lab-migration.html']){
     await page.goto(base+'/'+lab);
     assert.equal(await page.locator('.ev-stage').count(),3,lab+' three stages');
     assert.equal(await page.locator('.ev-investigation-frame').count(),1,lab+' objective and evidence framing');
     assert.equal(await page.locator('.ev-frame-panel').count(),2,lab+' observed and unknown comparison');
     assert.equal(await page.locator('.ev-review').count(),1,lab+' reasoning workshop');
     assert.equal(await page.locator('.ev-check-grid article').count(),3,lab+' verification plan');
     await checkArt(page,'.ev-hero-art img',[lab==='lab-warehouse.html'?1:2]);
     assert.equal(await page.locator('.ev-evidence').count(),3,lab+' three evidence disclosures');
     assert.equal(await page.locator('.ev-branch').count(),6,lab+' six branching choices');
     assert.equal(await page.locator('#debrief').count(),1,lab+' debrief');
     await page.locator('.ev-evidence summary').first().click();
     assert(await page.locator('.ev-evidence').first().evaluate(e=>e.open),lab+' evidence disclosure opens');
     await page.locator('.ev-branch summary').first().click();
     assert(await page.locator('.ev-branch').first().evaluate(e=>e.open),lab+' decision disclosure opens');
     assert.equal(await page.locator('.ev-branch').first().locator('a[href="#stage2"]').count(),1,lab+' first decision progresses to next stage');
     assert.equal(await page.locator('form,input,textarea,select,button,script,[contenteditable]').count(),0,lab+' no interactive inputs');
     assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0,lab+' no browser storage');
   }
   assert.deepEqual(errors,[],'Lab browser errors at '+width);
   assert.deepEqual(missing,[],'Lab missing resources at '+width);
   assert.deepEqual(external,[],'Lab external requests at '+width);
   console.log('PASS problem.me v1.0 at '+width+'px: '+routes.length+' routes, no inputs, storage or external requests');
   await ctx.close();
  }
  const legacy=await browser.newPage();
  for(const [old,current] of [['academy','explore'],['kepner-tregoe','comparison'],['articles/kepner-tregoe','articles/comparison']]){
    await legacy.goto(base+'/'+old+'.html');
    await legacy.waitForURL(base+'/'+current+'.html',{timeout:5000});
    assert(await legacy.locator('main h1').isVisible(),old+' reaches the replacement page');
  }
  await legacy.close();
  const motion=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'});
  try{
    const page=await motion.newPage();
    await page.goto(base+'/index.html');
    await checkBrands(page,'index.html',true);
    const word=page.locator('.pm-footer-word');
    const before=await word.evaluate(el=>getComputedStyle(el).color);
    await page.locator('.pm-footer-title').hover();
    await page.waitForFunction(color=>getComputedStyle(document.querySelector('.pm-footer-word')).color!==color,before,{timeout:2000});
    console.log('PASS animated wordmarks and footer hover');
  }finally{await motion.close();}
 }finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok));}
})().catch(err=>{console.error(err);process.exitCode=1;});
