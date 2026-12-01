const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const { buildSync } = require('esbuild');
const chrome = process.env.CHROME_BIN || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'chromium');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'work-card-layout-'));
try {
  buildSync({ stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `import './src/index.css';

import React,{useEffect,useState} from 'react';import{createRoot}from'react-dom/client';
import{WorkSections}from'./src/components/home/WorkSections';
import{ModernCaseStudyCard}from'./src/components/modern/ModernCaseStudyCard';
const params=new URLSearchParams(location.search);document.documentElement.dataset.design='modern';
if(params.get('theme')!=='light')document.documentElement.classList.add('dark');
const image='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600"><rect width="1000" height="600" fill="#506a70"/></svg>');
const projects=[{id:'hr',title:'Designing a Trusted HR Self Service Agent',description:'Behavior design and evaluation for the company-wide HR AI agent',requiresPassword:true},
{id:'ask',title:'Ask Oracle in MyOracle',description:'Bringing conversational AI into enterprise search',requiresPassword:true},
{id:'tslim',title:'t:slim insulin pump',description:'Designed the first touchscreen insulin pump. FDA-cleared, 65% fewer use errors, 27% faster training.',projectLinks:[{label:'Read the Human Factors Study',href:'https://example.com/study',variant:'primary'},{label:'Named inventor on 9 patents',href:'https://example.com/patents',variant:'secondary'}]}].map(p=>({...p,published:true,projectType:'product-design',url:image}));
const sections=[{id:'featured',label:'Featured case studies',visible:true,layout:'featured',projectIds:projects.map(p=>p.id)}];
function App(){const[edit,setEdit]=useState(false);useEffect(()=>{(async()=>{const wait=()=>new Promise(r=>setTimeout(r,120));const check=(v,msg)=>{if(!v)throw Error(msg)};
for(const mode of [false,true]){setEdit(mode);await wait();
const cards=[...document.querySelectorAll('.modern-case-study-card')];const [lead,a,b]=cards.map(c=>c.getBoundingClientRect());
const media=cards.slice(1).map(c=>c.querySelector('.modern-case-study-card__image').getBoundingClientRect());
const close=(x,y)=>Math.abs(x-y)<1;
check(close(a.width,b.width),'equal card widths');
if(innerWidth>=768){check(close(a.top,b.top)&&close(a.bottom,b.bottom),'equal row card bounds');check(close(media[0].top,media[1].top)&&close(media[0].bottom,media[1].bottom),'aligned media');check(close(lead.width,a.width*2+24),'featured spans both columns');}
check(document.documentElement.scrollWidth<=innerWidth,'no overflow');
check(cards[1].tagName===(mode?'DIV':'BUTTON'),'protected card fixture');check(cards[2].tagName===(mode?'DIV':'A'),'linked card fixture');}
setEdit(false);await wait();document.body.dataset.layoutResult='passed';document.body.dataset.viewport=innerWidth;
})().catch(e=>document.body.dataset.layoutResult='FAILED: '+e.message);},[]);
return <main style={{padding:'24px',maxWidth:'1152px',margin:'auto'}}><WorkSections sections={sections} projects={projects} filter={null} isEditMode={edit} modern onCreate={()=>{}} renderCard={(p,layout)=>edit?<div className={'modern-case-study-dnd'+(layout==='wide'?' modern-case-study-dnd--wide':'')}><ModernCaseStudyCard project={p} layout={layout} isEditMode onClick={()=>{}}/></div>:<ModernCaseStudyCard project={p} layout={layout} onClick={()=>{}}/>}/></main>}
createRoot(document.querySelector('#root')).render(<App/>);
` }, bundle: true, format: 'iife', outfile: path.join(temp, 'fixture.js'), jsx: 'automatic', define: { 'import.meta.env': '{}' } });
  fs.writeFileSync(path.join(temp, 'fixture.html'), '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="'+pathToFileURL(path.join(temp, 'fixture.css'))+'"></head><body><div id="root"></div><script src="'+pathToFileURL(path.join(temp, 'fixture.js'))+'"></script></body></html>');
  for (const [width, theme] of [[1440, 'dark'], [900, 'light'], [500, 'light']]) {
    const html = execFileSync(chrome, ['--headless', '--disable-gpu', '--no-first-run', '--user-data-dir='+path.join(temp,'chrome-'+width), '--window-size='+width+',1100', '--virtual-time-budget=4000', '--dump-dom', pathToFileURL(path.join(temp,'fixture.html'))+'?theme='+theme], { encoding: 'utf8', maxBuffer: 4*1024*1024, stdio: ['ignore','pipe','pipe'] });
    const result = html.match(/data-layout-result="([^"]*)"/);
    assert.equal(result?.[1], 'passed', 'Card alignment at '+width+'px ('+theme+'): '+(result?.[1] || 'fixture did not complete'));
  }
  console.log('Protected and linked cards align in preview/edit modes at desktop, tablet, and narrow widths');
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
