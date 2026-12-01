const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(require('node:os').tmpdir(), `work-sections-save-${process.pid}.cjs`);
// A small hook harness exercises the actual persistence callback with a fake profile API.
// Effects are disabled so this test cannot issue network requests or start autosave timers.
require('esbuild').build({
  stdin: { contents: `export { useHomePageContent } from './src/hooks/useHomePageContent'; export {createDefaultHomePageContent} from './src/lib/homePageContent';`, resolveDir: process.cwd() },
  outfile: file, bundle: true, platform: 'node', format: 'cjs', define: { 'import.meta.env': '{}' },
  plugins: [{ name: 'hook-harness', setup(build) {
    build.onResolve({ filter: /^react$|^sonner$|supabaseClient$/ }, args => ({ path: args.path, namespace: 'harness' }));
    build.onLoad({ filter: /.*/, namespace: 'harness' }, args => ({ contents: args.path === 'react'
      ? 'exports.useRef=v=>({current:v});exports.useCallback=f=>f;exports.useEffect=()=>{};exports.useState=v=>[typeof v==="function"?v():v,()=>{}];'
      : args.path === 'sonner' ? 'exports.toast=new Proxy({}, {get:()=>()=>{}});'
      : 'exports.supabase=globalThis.__workSectionApi;' }));
  } }],
}).then(async () => {
  const storage = new Map();
  global.localStorage = { setItem: (k,v)=>storage.set(k,v), getItem:k=>storage.get(k)??null, removeItem:k=>storage.delete(k) };
  let row = { hero_text: {}, updated_at: 'initial' }, writes = [], insertCount = 0, active = 0, maxActive = 0, race = false;
  global.__workSectionApi = {
    auth: { getUser: async () => ({data:{user:{id:'owner',email:'owner@example.test'}}}) },
    from() {
      let payload, revision, operation = 'read';
      const query = {
        select(){return query;}, eq(key,value){if(key==='updated_at')revision=value;return query;}, is(key,value){if(key==='updated_at')revision=value;return query;},
        update(value){operation='update';payload=value;return query;},
        insert(){insertCount++;throw Error('Unexpected insert');},
        async maybeSingle(){
          if(operation==='read') return {data:structuredClone(row),error:null};
          active++;maxActive=Math.max(active,maxActive);
          await new Promise(resolve=>setTimeout(resolve,10));
          if(race){race=false;row.updated_at='concurrent';}
          if(row.updated_at!==revision){active--;return {data:null,error:null};}
          row={...payload,updated_at:'revision-'+(writes.length+1)};writes.push(row.hero_text);active--;
          return {data:structuredClone(row),error:null};
        },
      }; return query;
    },
  };
  const m = require(file);
  const options = { bumpBioEditorRevision(){}, isEditingHeroRef:{current:false}, greetingsTextValueRef:{current:''},setIsEditingHero(){},isEditingHero:false,greetingsTextValue:'' };
  const hook = m.useHomePageContent(options);
  const draft = label => ({...m.createDefaultHomePageContent(),workSections:[{id:'work',label,visible:true,layout:'grid',projectIds:['project']}]});
  assert.deepEqual(await Promise.all([hook.persistHomePageNow(draft('First')),hook.persistHomePageNow(draft('Second'))]),[true,true]);
  assert.equal(maxActive,1);
  assert.deepEqual(writes.map(x=>x.workSections[0].label),['First','Second']);
  row.updated_at='external-change';
  assert.equal(await hook.persistHomePageNow(draft('Retained draft')),false);
  assert.equal(writes.length,2);
  assert.equal(JSON.parse(storage.get('heroText')).workSections[0].label,'Retained draft');
  // A separate hook has no prior revision yet; CAS still detects a write between read and update.
  const other = m.useHomePageContent(options);race=true;
  assert.equal(await other.persistHomePageNow(draft('Race draft')),false);
  assert.equal(insertCount,0);
  assert.equal(JSON.parse(storage.get('heroText')).workSections[0].label,'Race draft');
  assert.equal(await hook.persistHomePageNow(draft('   ')),false);
  assert.equal(writes.length,2);
  console.log('Serialized home saves, stale revisions, mid-save races, retained drafts, and label validation checks passed');
}).catch(error => { console.error(error); process.exitCode=1; }).finally(()=>{fs.rmSync(file,{force:true});delete global.__workSectionApi;delete global.localStorage;});
