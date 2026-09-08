#!/usr/bin/env node
import fs from 'node:fs/promises';

const argv = process.argv.slice(2);
const arg = name => { const i = argv.indexOf(name); return i === -1 ? null : argv[i + 1]; };
const inputPath = arg('--file');
const outputPath = arg('--out');
if (!inputPath) { console.error('Usage: chatgpt-render-observation-analysis --file joined.jsonl [--out report.md]'); process.exit(1); }

const rows = (await fs.readFile(inputPath, 'utf8')).split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(JSON.parse);
const eligible = rows.filter(r => r.renderer_measurement && typeof r.cited === 'boolean');
const cited = eligible.filter(r => r.cited);
const uncited = eligible.filter(r => !r.cited && typeof r.candidate_basis === 'string' && r.candidate_basis.trim());

const values = (group, key, scale = 1) => group.map(r => Number(r.renderer_measurement?.[key]) * scale).filter(Number.isFinite);
const quantile = (xs, q) => { const v = [...xs].sort((a,b) => a-b); if (!v.length) return null; const p = (v.length - 1) * q; const lo = Math.floor(p), hi = Math.ceil(p); return lo === hi ? v[lo] : v[lo] + (v[hi] - v[lo]) * (p - lo); };
const fmt = x => x == null ? 'n/a' : Number.isInteger(x) ? String(x) : x.toFixed(3);

function rankWithTies(a, b) {
  const all = a.map(x => ({x, g:0})).concat(b.map(x => ({x, g:1}))).sort((u,v) => u.x-v.x);
  const ranks = new Array(all.length); let i = 0;
  while (i < all.length) { let j=i+1; while (j<all.length && all[j].x===all[i].x) j++; const rank=(i+j+1)/2; for(let k=i;k<j;k++) ranks[k]=rank; i=j; }
  let ra=0; for(let k=0;k<all.length;k++) if(all[k].g===0) ra+=ranks[k];
  const n1=a.length,n2=b.length,u1=ra-n1*(n1+1)/2,u2=n1*n2-u1; return {u:Math.min(u1,u2), u1,n1,n2};
}
function mannWhitney(a,b) {
  if (a.length<2 || b.length<2) return {u:null,p:null,rb:null};
  const {u,u1,n1,n2}=rankWithTies(a,b); const all=[...a,...b].sort((x,y)=>x-y); let tieSum=0,i=0;
  while(i<all.length){let j=i+1;while(j<all.length&&all[j]===all[i])j++;const t=j-i;if(t>1)tieSum+=t*t*t-t;i=j;}
  const mean=n1*n2/2; const tieCorrection=tieSum/( (n1+n2)*(n1+n2-1) ); const variance=n1*n2*((n1+n2+1)-tieCorrection)/12;
  const z=(u1-mean-0.5*Math.sign(u1-mean))/Math.sqrt(variance); const p=2*(1-normalCdf(Math.abs(z))); const rb=(2*u1/(n1*n2))-1;
  return {u,p,rb};
}
function normalCdf(x){ return 0.5*(1+erf(x/Math.SQRT2)); }
function erf(x){ const sign=x<0?-1:1; x=Math.abs(x); const a1=.254829592,a2=-.284496736,a3=1.421413741,a4=-1.453152027,a5=1.061405429,p=.3275911; const t=1/(1+p*x); return sign*(1-(((((a5*t+a4)*t)+a3)*t+a2)*t+a1)*t*Math.exp(-x*x)); }
function seededRandom(seed){ let x=seed>>>0; return ()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296;}; }
function bootstrapRB(a,b,iterations=4000,seed=20260908){ if(a.length<2||b.length<2)return [null,null]; const rand=seededRandom(seed); const stats=[]; for(let k=0;k<iterations;k++){const sa=Array.from({length:a.length},()=>a[Math.floor(rand()*a.length)]);const sb=Array.from({length:b.length},()=>b[Math.floor(rand()*b.length)]);stats.push(mannWhitney(sa,sb).rb);} stats.sort((x,y)=>x-y);return [quantile(stats,.025),quantile(stats,.975)]; }
function bh(pairs){ const valid=pairs.filter(x=>Number.isFinite(x.p)).sort((a,b)=>a.p-b.p); const out=new Map(); let prev=1; for(let i=valid.length-1;i>=0;i--){const adj=Math.min(prev,valid[i].p*valid.length/(i+1));prev=adj;out.set(valid[i].name,adj);} return out; }

const specs=[
  ['contentDisplacementWords','Content displacement, words',1],
  ['contentDisplacementRatio','Content displacement ratio, %',100],
  ['firstRelevantChunk','First relevant chunk',1],
  ['visibleCoverage','Visible coverage, %',100],
  ['totalRenderedWords','Total rendered words',1],
];
const tests=[];
for(const [key,label,scale] of specs){const a=values(cited,key,scale),b=values(uncited,key,scale),test=mannWhitney(a,b),ci=bootstrapRB(a,b);tests.push({name:key,label,a,b,...test,ci});}
const adjusted=bh(tests.map(t=>({name:t.name,p:t.p})));

const promptCounts = group => new Set(group.map(r=>r.prompt_id).filter(Boolean)).size;
const responseCounts = group => new Set(group.map(r=>`${r.prompt_id}::${r.observation_run}`)).size;
const repeatMap=new Map(); for(const r of eligible){const key=`${r.prompt_id}::${r.observation_run}`; repeatMap.set(key,(repeatMap.get(key)||0)+1);}

const report=['# Public ChatGPT Observation Analysis','',`Input: \`${inputPath}\``,'','## Data gate','',`Response observations represented: ${responseCounts(eligible)}`,`Cited URL rows with renderer measurement: ${cited.length}`,`Uncited candidate rows with renderer measurement: ${uncited.length}`,`Distinct prompts represented: cited ${promptCounts(cited)}, uncited ${promptCounts(uncited)}`,'', 'Final inference is gated by the preregistered sample requirements.','', '## Primary renderer comparisons','', '| Metric | Cited N | Uncited N | Cited median | Uncited median | U | p | BH q | Rank biserial | 95% CI |','| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |'];
for(const t of tests) report.push(`| ${t.label} | ${t.a.length} | ${t.b.length} | ${fmt(quantile(t.a,.5))} | ${fmt(quantile(t.b,.5))} | ${fmt(t.u)} | ${fmt(t.p)} | ${fmt(adjusted.get(t.name))} | ${fmt(t.rb)} | ${fmt(t.ci[0])} to ${fmt(t.ci[1])} |`);
report.push('', '## Repetition structure','',`Eligible response groups: ${responseCounts(eligible)}`,`Distinct prompts in eligible rows: ${new Set(eligible.map(r=>r.prompt_id)).size}`,'', '## Interpretation boundary','', 'The primary test is descriptive because multiple source rows share the same prompt and response retrieval context. Renderer measurements remain a simulation. These results do not establish internal retrieval, ranking or citation causality.','');
if(outputPath) await fs.writeFile(outputPath,report.join('\n'),'utf8'); else process.stdout.write(report.join('\n'));
