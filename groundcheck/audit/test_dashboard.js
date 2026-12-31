const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.join(__dirname,'../../public/groundcheck');
const page=fs.readFileSync(path.join(root,'index.html'),'utf8');
const scripts=[...page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
class E{
 constructor(tag='div',text=''){this.tag=tag;this._text=text;this.children=[];this.style={};this.events={};this.value='';}
 set textContent(t){this._text=String(t);this.children=[]};get textContent(){return this._text+this.children.map(c=>c.textContent).join(' ')}
 append(...els){this.children.push(...els)};replaceChildren(...els){this._text='';this.children=els}
 addEventListener(n,fn){this.events[n]=fn}
 click(){if(this.onclick)this.onclick({preventDefault(){}});else if(this.events.click)this.events.click({preventDefault(){}});else if(this.download)downloads.push({name:this.download,blob:blobs[this.href]})}
}
const ids={};for(const m of page.matchAll(/\bid="([^"]+)"/g)){assert(!ids[m[1]],'duplicate ID '+m[1]);ids[m[1]]=new E()}
ids['audit-data'].textContent=scripts.find(x=>x[1].includes('audit-data'))[2];
const document={createElement:t=>new E(t),getElementById:id=>{assert(ids[id],'missing '+id);return ids[id]}};
const downloads=[],blobs={};let sequence=0;
const ctx={document,window:{},URL:{createObjectURL:b=>{const url='blob:'+sequence++;blobs[url]=b;return url},revokeObjectURL(){}},Blob,setTimeout:()=>{}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root,'report.js'),'utf8'),ctx);
for(const s of scripts)if(!s[1].includes('application/json')&&!s[1].includes('src='))vm.runInContext(s[2],ctx);
assert.equal(ids.stats.children.length,4);assert(ids.stats.textContent.includes('34 → 5'));
assert.equal(ids.systems.children.length,4);assert.equal(ids.slices.children.length,9);
assert.equal(ctx.window.GROUNDCHECK.cases.length,216);
for(const [run,count] of [['174','13 / 216'],['175','9 / 216'],['178','9 / 216'],['reverse173','7 / 216'],['173','5 / 216']]){
 ids['audit-run'].value=run;ids['audit-run'].events.change();
 const row=ids['audit-rows'].children.find(c=>c.textContent.includes('Calibrated abstention'));
 assert(row.textContent.includes(count),row.textContent);
}
ids.threshold.value=70;ids.threshold.oninput();assert.equal(ids['threshold-value'].textContent,'0.70');
ids.scenario.value='missing';ids.scenario.onchange();assert(ids.records.textContent.includes('No evidence returned'));
ids.next.click();assert(ids.position.textContent.includes('2 of 24'));
ids.download.click();ids['download-inputs'].click();
(async()=>{assert.equal(downloads.length,2);
 const caseData=JSON.parse(await downloads[0].blob.text());assert.equal(caseData.scenario,'missing');
 const input=(await downloads[1].blob.text()).trim().split('\n').map(JSON.parse);
 assert.equal(input.length,216);assert(input.every(x=>!('expected' in x)&&!('scenario' in x)));
 console.log('PASS: 5 audit run selections, original threshold exploration, 9 scenario slices, case navigation, individual case export and 216 label-free input exports. DOM behavior harness, not rendered-browser testing.');
})().catch(e=>{console.error(e);process.exitCode=1});
