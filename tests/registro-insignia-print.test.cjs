const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','registro.html'),'utf8');
const helper=src.slice(src.indexOf('async function imprimirRegistroListo('),src.indexOf('function imprimirPestanaActiva('));

function setup(){
 const pending=[],images=[],events=[];
 const headers=[0,1].map(()=>({prepend(img){images.push(img);}}));
 const area={firstElementChild:{querySelector(){return null;},querySelectorAll(selector){assert.equal(selector,'.print-hdr');return headers;}}};
 class Image {
   decode(){return new Promise((resolve,reject)=>pending.push({resolve:()=>{
     this.complete=true;this.naturalWidth=192;resolve();
   },reject}));}
 }
 const run=vm.runInNewContext(helper+'\nimprimirRegistroListo',{
   document:{getElementById:id=>id==='printArea'?area:null},Image,
   window:{print:()=>events.push('print')},alert:()=>events.push('alert')
 });
 return {run,pending,events,images,area};
}

test('Calificar waits for every official badge before opening print once',async()=>{
 const f=setup(),done=f.run();
 assert.deepEqual(f.images.map(img=>img.src),['icon-192.png','icon-192.png']);
 f.pending[1].resolve();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.events,[]);
 f.pending[0].resolve();await done;
 assert.deepEqual(f.events,['print']);
});

test('A broken badge stops printing and a superseded report cannot print the next one',async()=>{
 for(const stale of [false,true]){
   const f=setup(),done=f.run();
   if(stale)f.area.firstElementChild={};
   f.pending[0].resolve();
   if(stale)f.pending[1].resolve();else f.pending[1].reject(Error('image'));
   await done;
   assert.deepEqual(f.events,stale?[]:['alert']);
 }
});

test('Three print paths use the same barrier and screen height is released only on paper',()=>{
 assert.equal(src.match(/return imprimirRegistroListo\(\);/g).length,3);
 assert.equal(src.match(/window\.print\(\);/g).length,1);
 const css=src.slice(src.indexOf('/* Registro: paginación'),src.indexOf('</style>'));
 assert.match(css,/@media print\s*\{[^{}]*body\s*\{\s*min-height:0!important/);
 assert.match(css,/\.print-hdr img\s*\{[^}]*width:22mm; height:auto;/);
 assert.match(src,/<body class="min-h-screen /);
});

test('Print header balances the badge and centers both lines across the sheet',()=>{
 const css=src.slice(src.indexOf('/* Registro: paginación'),src.indexOf('</style>'));
 assert.match(css,/\.print-hdr\s*\{[^}]*grid-template-columns:22mm minmax\(0,1fr\) 22mm;[^}]*text-align:center;/);
 assert.match(css,/\.print-hdr img\s*\{[^}]*grid-column:1; grid-row:1 \/ 3;/);
 for(const tag of ['h1','h2'])assert.ok(css.includes('.print-hdr '+tag+' { grid-column:2;'));
 assert.doesNotMatch(css,/\.print-hdr\s*\{[^}]*text-align:left/);
});

test('Print margins suppress browser labels and leave room above both signature lines',()=>{
 const css=src.slice(src.indexOf('/* Registro: paginación'),src.indexOf('</style>'));
 for(const side of ['top','bottom'])assert.ok(css.includes('@'+side+'-left { content:" "; }'));
 assert.match(css,/\.bimestral-signature, #printArea \.print-sign div \{ margin-top:40mm;/);
 assert.match(css,/\.cierre-firmas \{ break-inside:avoid;/);
});

test('The last statistics block stays with both signatures in the print copy',()=>{
 let children;
 const group={append(...nodes){children=nodes;}};
 const stats={matches:s=>s.includes('.competence-stats'),before:node=>assert.equal(node,group)};
 const footer={previousElementSibling:stats};
 const organize=vm.runInNewContext(helper+'\nagruparFirmasImpresion',{document:{createElement:()=>group}});
 organize({querySelector:()=>footer});
 assert.equal(group.className,'cierre-firmas');
 assert.deepEqual(children,[stats,footer]);
});

test('Promedios without statistics keeps its last data row before the signatures',()=>{
 const row={cells:Array(4)},cell={},children=[];
 const end={append:r=>children.push(r),insertRow:()=>({insertCell:()=>cell})};
 const table={tBodies:[{lastElementChild:row}],createTBody:()=>end};
 const footer={previousElementSibling:{matches:s=>s.includes('.print-conclusions'),querySelector:()=>table}};
 cell.append=node=>children.push(node);
 const organize=vm.runInNewContext(helper+'\nagruparFirmasImpresion');
 organize({querySelector:()=>footer});
 assert.equal(end.className,'cierre-firmas');
 assert.equal(cell.colSpan,4);
 assert.deepEqual(children,[row,footer]);
});
