const notes={
sentinel:{title:'SENTINEL AI',tags:'Python · YOLO · SQLite · Technical documentation',intro:'A railway crowd-risk prototype with public guides covering how the system works, how to demonstrate it, and where its limits lie.',sections:[['Understanding the architecture','The architecture guide separates local processing and warning work from remote synchronization. It explains the component dependencies, incident lifecycle, and recovery behavior.'],['Helping someone run a demo','The demo guide includes a checklist, commands for different shells, a walkthrough, and expected behavior during a connectivity interruption. It distinguishes a controlled demo override from actual physical network loss.'],['Documenting the boundary','The limitations document describes the prototype scope and explicitly excludes certified railway thresholds, calibrated density, and guaranteed incident prevention. These notes describe the repository documentation; they are not independent validation of operational performance.']],flow:'Camera or video → detection → local incident journal → local warning + background sync'},

cpip:{title:'Content Portfolio Intelligence Platform',tags:'Documentation · Python · SQL · Power BI',intro:'A data platform that brings information from three sources into a central SQL warehouse and makes it useful to finance and content stakeholders.',sections:[['What I documented','I documented the database schema and KPI calculation logic. The schema describes how the data is organized; the KPI logic explains how the platform turns that data into business metrics. Both help connect the implementation to the reporting needs.'],['How the system works','The ETL pipeline loads 350K–550K records from three sources. Data is cleaned and validated, then SQL joins, common table expressions, and window functions calculate KPIs and trends. Power BI dashboards present the results to two stakeholder teams.'],['Automating content decisions','A rule engine supports five decisions: Renew, Renegotiate, Promote, Archive, and Remove. A FastAPI service exposes this logic, with JWT authentication, unit tests, and Docker packaging.']],flow:'3 data sources → ETL and validation → SQL warehouse → KPIs → dashboards and decision rules'},
sales:{title:'AI Sales Automation Platform',tags:'In progress · Claude API · n8n · PostgreSQL',intro:'A CRM-style sales platform for real estate developers, combining a Claude API integration with workflow automation and structured lead data.',sections:[['What the workflows handle','The platform has 12 n8n workflows for lead follow-ups, appointment scheduling, prospect re-engagement, and failed-event recovery. These workflows automate recurring steps in the sales process.'],['Keeping tenant data separate','I designed a seven-table PostgreSQL schema with row-level security. Tenant data isolation matters because the platform supports multiple tenants: access needs to be scoped to the appropriate tenant’s records.'],['Prioritizing leads','An 18-signal scoring model groups prospects into four tiers: VIP, Hot, Warm, and Cold. This gives the platform a consistent way to rank leads for follow-up. The project is still in progress.']],flow:'Lead data → scoring and workflow logic → follow-up, scheduling, or re-engagement'},
medical:{title:'Brain Tumor Classification Assistant',tags:'PyTorch · Gradio · Groq API · SQLite',intro:'A student machine learning project that combines a three-class MRI classifier with a web interface and an LLM assistant layer.',sections:[['The classification model','I fine-tuned a PyTorch model to classify MRI scans into three classes. The model is presented through a Gradio interface deployed on Hugging Face Spaces.'],['The assistant layer','An assistant layer uses the Groq API and SQLite alongside the classification application. The classifier and the language model have different roles: one classifies images; the other supports the assistant interface.'],['Scope','This is an educational classification project. It is not a clinical diagnostic tool. These notes describe the project’s components without claiming clinical validation.']],flow:'MRI input → PyTorch classifier → Gradio interface\nAlongside: Groq API assistant + SQLite'}
};
document.documentElement.classList.add('js');
const cpipRepo='https://github.com/shoryamittal/Content-Portfolio-Intelligence-Platform_CPIP_';
const sentinelRepo='https://github.com/shoryamittal/SENTINEL-AI--Station-Emergency-Network-for-Transit-Intelligence-Notification-and-Early-warning-Log';
const projectEvidence={
  cpip:{status:'Resume project snapshot',facts:[['Data sources','3'],['Records','350K–550K'],['Stakeholder teams','2']],repo:cpipRepo,docs:[['Power BI data-model guide',cpipRepo+'/blob/main/powerbi/PowerBI_Data_Model_Guide.md']]},
  sales:{status:'In progress',facts:[['Workflows','12'],['Database tables','7'],['Lead-scoring signals','18']],docs:[]},
  medical:{status:'Student project',facts:[['Output classes','3'],['Interface','Gradio'],['Assistant API','Groq']],repo:'https://github.com/shoryamittal/brain_tumor_classification',docs:[]},
  sentinel:{status:'Prototype · public repository',facts:[['Vision','YOLO'],['Persistence','SQLite'],['Guides','Architecture + demo']],repo:sentinelRepo,docs:[['Architecture',sentinelRepo+'/blob/main/docs/ARCHITECTURE.md'],['Demo procedure',sentinelRepo+'/blob/main/docs/DEMO.md'],['Limitations and scope',sentinelRepo+'/blob/main/docs/LIMITATIONS.md']]}
};
const guides={
  model:{path:'CPIP / POWERBI / DATA MODEL GUIDE',title:'From schema to report',intro:'A guide to the star-schema relationships and report structure, followed by the steps for importing data and adding DAX measures in Power BI.',format:'Model guide + procedure',reader:'Someone setting up the Power BI report',items:['Fact and dimension tables, join keys, and relationships','A recommended four-page report structure','Data import, type checks, and DAX measure setup'],url:cpipRepo+'/blob/main/powerbi/PowerBI_Data_Model_Guide.md'},
  demo:{path:'SENTINEL / DOCS / DEMO',title:'Run the SENTINEL demo',intro:'A procedure for preparing and demonstrating the prototype, including what to show during a connectivity interruption and what should happen when connectivity returns.',format:'Checklist + step-by-step walkthrough',reader:'Someone preparing a project demonstration',items:['A pre-demo checklist and prerequisites','Commands for Git Bash, Linux, and Windows PowerShell','A timed walkthrough with observable steps','The distinction between a demo override and physical network loss'],url:sentinelRepo+'/blob/main/docs/DEMO.md'},
  architecture:{path:'SENTINEL / DOCS / ARCHITECTURE',title:'How the pieces connect',intro:'An explanation of the local processing and warning path, and the separate background work used to synchronize incidents remotely.',format:'System explanation + component diagrams',reader:'A developer or reviewer learning the design',items:['Component dependencies and the safety and continuity planes','SQLite persistence and the incident lifecycle','How event identity is preserved across retries and recovery','Prototype scope and the production scaling boundary'],url:sentinelRepo+'/blob/main/docs/ARCHITECTURE.md'}
};

function element(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
function externalLink(text,url,className){const a=element('a',text,className);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}

const menuToggle=document.getElementById('menu-toggle');
const nav=document.getElementById('site-nav');
function closeMenu(){menuToggle.setAttribute('aria-expanded','false');nav.classList.remove('open');}
menuToggle.addEventListener('click',()=>{const open=menuToggle.getAttribute('aria-expanded')!=='true';menuToggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open);});
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){closeMenu();menuToggle.focus();}});
document.addEventListener('click',e=>{if(!e.target.closest('.site-header'))closeMenu();});

const filters=[...document.querySelectorAll('.filter')];
filters.forEach(button=>button.addEventListener('click',()=>{
  filters.forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});
  let count=0;
  document.querySelectorAll('.project').forEach(card=>{const show=button.dataset.filter==='all'||card.dataset.categories.split(' ').includes(button.dataset.filter);card.hidden=!show;if(show)count++;});
  document.getElementById('filter-status').textContent=button.dataset.filter==='all'?'Showing all 4 projects':`Showing ${count} projects`;
}));

const tabs=[...document.querySelectorAll('[data-doc]')];
const docLayout=window.matchMedia('(max-width:800px)');
function syncTabOrientation(){document.querySelector('.doc-tabs').setAttribute('aria-orientation',docLayout.matches?'horizontal':'vertical');}
syncTabOrientation();docLayout.addEventListener('change',syncTabOrientation);
function selectGuide(tab){
  const guide=guides[tab.dataset.doc];
  tabs.forEach(t=>{const active=t===tab;t.classList.toggle('active',active);t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;});
  const panel=document.getElementById('doc-preview');panel.setAttribute('aria-labelledby',tab.id);panel.replaceChildren();
  panel.append(element('p',guide.path,'mono doc-path'),element('h3',guide.title),element('p',guide.intro));
  const dl=element('dl',undefined,'doc-meta');
  for(const [label,value]of [['Format',guide.format],['Reader',guide.reader]]){const row=element('div');row.append(element('dt',label),element('dd',value));dl.append(row);}
  panel.append(dl,element('h4','Inside the guide'));
  const list=element('ul');guide.items.forEach(item=>list.append(element('li',item)));panel.append(list,externalLink('Open original guide ↗',guide.url,'button primary'),element('p','This is a condensed overview. Use the original document for the full instructions.','doc-disclosure'));
}
tabs.forEach((tab,index)=>{
  tab.addEventListener('click',()=>selectGuide(tab));
  tab.addEventListener('keydown',e=>{let next;if(e.key==='ArrowDown'||e.key==='ArrowRight')next=(index+1)%tabs.length;if(e.key==='ArrowUp'||e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;if(e.key==='Home')next=0;if(e.key==='End')next=tabs.length-1;if(next!==undefined){e.preventDefault();tabs[next].focus();selectGuide(tabs[next]);}});
});

const dialog=document.getElementById('project-dialog');
let lastTrigger;
function openProject(button){
  lastTrigger=button;const key=button.dataset.project,n=notes[key],evidence=projectEvidence[key];
  document.getElementById('copy-status').textContent='';
  const content=document.getElementById('dialog-content');content.replaceChildren();
  content.append(element('p',evidence.status,'project-status'));
  const title=element('h2',n.title);title.id='dialog-title';content.append(title,element('p',n.tags,'mono'));
  const facts=element('dl',undefined,'project-facts');
  evidence.facts.forEach(([label,value])=>{const item=element('div');item.append(element('dt',label),element('dd',value));facts.append(item);});
  content.append(facts,element('p',n.intro),element('div',n.flow,'note-flow'));
  for(const [heading,body]of n.sections)content.append(element('h3',heading),element('p',body));
  const resources=element('div',undefined,'project-resources');resources.append(element('h3','Explore the source'));
  if(evidence.repo)resources.append(externalLink('Open project repository ↗',evidence.repo));
  evidence.docs.forEach(([label,url])=>resources.append(externalLink(label+' ↗',url)));
  if(!evidence.repo)resources.append(element('p','This project is in progress. Email me to discuss the workflow design.'));
  content.append(resources);dialog.showModal();dialog.scrollTop=0;document.body.style.overflow='hidden';document.getElementById('close-dialog').focus();
}
document.querySelectorAll('[data-project]').forEach(button=>button.addEventListener('click',()=>openProject(button)));
document.getElementById('close-dialog').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
dialog.addEventListener('close',()=>{document.body.style.overflow='';lastTrigger?.focus();});

async function copyText(text,status,success){try{await navigator.clipboard.writeText(text);status.textContent=success;}catch{status.textContent=text;}}
document.getElementById('copy-project-link').addEventListener('click',()=>{if(!lastTrigger)return;const u=new URL(location.href);u.searchParams.set('project',lastTrigger.dataset.project);u.hash='work';copyText(u.href,document.getElementById('copy-status'),'Project link copied.');});
document.getElementById('copy-email').addEventListener('click',()=>copyText('Shoryamittal9653@gmail.com',document.getElementById('email-status'),'Email address copied.'));
document.getElementById('year').textContent=new Date().getFullYear();
const requestedProject=new URLSearchParams(location.search).get('project');
if(requestedProject&&notes[requestedProject])document.querySelector(`[data-project="${requestedProject}"]`)?.click();
