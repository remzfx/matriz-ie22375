/* Pure annual allocation. The calendar adapter owns timetable and reservation rules. */
(function(root){
 'use strict';
 const key=(r)=>JSON.stringify([r.teacher,r.course,r.section]);
 const month=r=>r.date.slice(0,7);
 const monthly=r=>month(r)+'|'+key(r);
 const schoolMonth=ym=>{const n=Number(ym.slice(5,7));return n>=3&&n<=12;};
 const inSchoolYear=r=>schoolMonth(month(r));
 const cell=(date,hour)=>date+'|'+hour;
 const compare=(a,b)=>String(a)<String(b)?-1:String(a)>String(b)?1:0;
 const serial=m=>Number(m.slice(0,4))*12+Number(m.slice(5,7));
 const axes=['teacher','section','course'];
 function count(map,k,n=1){map.set(k,(map.get(k)||0)+n);}
 const sectionMonth=r=>month(r)+'|'+r.section;
 const dayNumber=r=>Date.parse(r.date)/86400000;
 const sectionDay=r=>[dayNumber(r),r.section].join('|');
 function addHours(state,r,hours){
  axes.forEach((field,i)=>count(state.counts[i],r[field],hours));
  count(state.combos,key(r),hours);
  count(state.months,monthly(r),hours);
  count(state.sectionsByMonth,sectionMonth(r),hours);
  count(state.sectionsByDay,sectionDay(r),hours);
 }
 function summarize(history,selected){
  const state={counts:axes.map(()=>new Map()),combos:new Map(),months:new Map(),sectionsByMonth:new Map(),sectionsByDay:new Map()};
  history.forEach(r=>addHours(state,r,1));selected.forEach(r=>addHours(state,r,2));
  return state;
 }
 const equityGain=(hours,delta)=>Math.log1p(delta/(1+hours));
 function shiftMonth(id,offset){
  const index=serial(id)+offset-1,y=Math.floor(index/12),m=index%12+1;
  return y+'-'+String(m).padStart(2,'0')+id.slice(7);
 }
 const chronological=(a,b)=>compare(a.date,b.date)||a.h1-b.h1||compare(key(a),key(b));
 const startsAfter=(r,close)=>!close||r.date>close.date||(r.date===close.date&&r.h1>close.h2);
 const endSlot=r=>cell(r.date,String(r.h2).padStart(2,'0'));
 const blockId=r=>JSON.stringify([r.date,r.h1,r.h2,key(r)]);
 function resources(r){return [cell(r.date,r.h1),cell(r.date,r.h2),'round|'+key(r)];}
 function extendCoverage(rows,byResource,frequency,priority){
  const occupied=new Map(),assigned=new Map(),trail=[];
  function write(row,add){
   if(add)assigned.set(key(row),row);else assigned.delete(key(row));
   for(const id of resources(row)){
    if(add)occupied.set(id,row);else occupied.delete(id);
   }
  }
  for(const row of rows)write(row,true);
  // A failed branch rolls back every displaced row. The bounds apply per
  // evaluated prefix, keeping the yearly search responsive in the browser.
  let budget=12000,attempts;
  function place(combo,ancestors){
   if(assigned.has(combo))return true;
   if(ancestors.size>=8)return false;
   const path=new Set(ancestors).add(combo);
   for(const row of byResource.get('round|'+combo)||[]){
    if(--budget<0||--attempts<0)return false;
    const displaced=new Set(resources(row).map(id=>occupied.get(id)).filter(Boolean));
    if([...displaced].some(other=>path.has(key(other))))continue;
    const checkpoint=trail.length;
    for(const other of displaced){write(other,false);trail.push([other,true]);}
    write(row,true);trail.push([row,false]);
    if([...displaced].every(other=>place(key(other),path)))return true;
    while(trail.length>checkpoint)write(...trail.pop());
   }
   return false;
  }
  const pending=[...frequency.keys()].filter(id=>!assigned.has(id))
   .sort((a,b)=>priority(b)-priority(a)||frequency.get(a)-frequency.get(b)||compare(a,b));
  for(let pass=0;pass<3&&budget>0;pass++){
   const before=assigned.size;
   for(const id of pending){
    if(budget<=0)break;
    attempts=1200;
    place(id,new Set());
    trail.length=0;
   }
   if(assigned.size===before)break;
  }
  return [...assigned.values()];
 }
 function optimize(history,opportunities,debt,capacity){
  const fixed=summarize(history,[]),used=new Set(history.map(r=>cell(r.date,r.hour)));
  const edges=opportunities.filter(r=>!fixed.months.has(monthly(r))&&!used.has(cell(r.date,r.h1))&&!used.has(cell(r.date,r.h2)));
  const frequency=new Map(),teacherSlots=new Map(),byResource=new Map();
  const priority=id=>debt.get(id)?.streak||0;
  for(const r of edges){
   count(frequency,key(r));
   if(!teacherSlots.has(r.teacher))teacherSlots.set(r.teacher,new Set());
   teacherSlots.get(r.teacher).add(cell(r.date,r.h1));
   for(const resource of resources(r)){
    if(!byResource.has(resource)) byResource.set(resource,[]);
    byResource.get(resource).push(r);
   }
  }
  const teacherFrequency=new Map([...teacherSlots].map(([id,slots])=>[id,slots.size]));
  function rank(a,b){
   return priority(key(b))-priority(key(a))||frequency.get(key(a))-frequency.get(key(b))||
    teacherFrequency.get(a.teacher)-teacherFrequency.get(b.teacher)||
    compare(debt.get(key(a))?.last?.date||'',debt.get(key(b))?.last?.date||'')||chronological(a,b);
  }
  edges.sort(rank);
  for(const list of byResource.values())list.sort(rank);
  const lastDates=[key,r=>r.teacher,r=>r.section].map(field=>{
   const dates=new Map();
   for(const r of history){const id=field(r);if(!dates.has(id))dates.set(id,new Set());dates.get(id).add(dayNumber(r));}
   return {field,dates};
  });
  const referenceDay=edges.reduce((first,r)=>Math.min(first,dayNumber(r)),Infinity);
  const slotCost=new Map(),elapsed=new Map();
  for(const r of edges){
   const day=dayNumber(r);
   slotCost.set(r,day*100+r.h2);
   elapsed.set(r,lastDates.reduce((total,{field,dates})=>{
    let last=referenceDay-366;
    for(const date of dates.get(field(r))||[])if(date<=referenceDay&&date>last)last=date;
    return total+referenceDay-last;
   },0));
  }
  function evaluateChanges(state,removed,added,base){
   const changes=axes.map(()=>new Map()),months=new Map(),combos=new Map(),sectionsByMonth=new Map(),sectionsByDay=new Map();
   function move(rows,delta){
    for(const r of rows){
     axes.forEach((field,i)=>count(changes[i],r[field],delta));
     count(months,monthly(r),delta);count(combos,key(r),delta);
     count(sectionsByMonth,sectionMonth(r),delta);
     count(sectionsByDay,sectionDay(r),delta);
    }
   }
   move(removed,-2);move(added,2);
   const next=base.slice();
   next[0]+=added.length-removed.size;
   for(const [i,delta] of changes.entries())for(const [id,hours] of delta){
    const before=state.counts[i].get(id)||0;
    const opportunities=capacity[i].get(id)||1;
    const penalty=((before+hours)**2-before**2)/opportunities;
    next[5]-=penalty;
    if(i===2)next[6]-=penalty;
   }
   for(const [rows,sign] of [[removed,-1],[added,1]])for(const row of rows){
    next[1]+=sign*priority(key(row));
    next[8]-=sign*slotCost.get(row);
    next[2]+=sign/frequency.get(key(row));
    next[7]+=sign*elapsed.get(row);
   }
   for(const [id,hours] of combos)next[3]+=equityGain(state.combos.get(id)||0,hours);
   for(const [id,hours] of sectionsByMonth){
    const before=state.sectionsByMonth.get(id)||0;
    next[4]-=((before+hours)**3-before**3)/Math.sqrt(capacity[3].get(id)||1);
   }
   const touched=new Set([...months.keys()].flatMap(id=>[id,shiftMonth(id,-1)]));
   for(const id of touched){
    const other=shiftMonth(id,1),a=state.months.get(id)||0,b=state.months.get(other)||0;
    next[9]+=Number(a>0&&b>0)-Number(a+(months.get(id)||0)>0&&b+(months.get(other)||0)>0);
   }
   const nextDay=(id,delta)=>String(Number(id.slice(0,id.indexOf('|')))+delta)+id.slice(id.indexOf('|'));
   for(const id of new Set([...sectionsByDay.keys()].flatMap(id=>[id,nextDay(id,-1)]))){
    const other=nextDay(id,1),a=state.sectionsByDay.get(id)||0,b=state.sectionsByDay.get(other)||0;
    next[9]+=Number(a>0&&b>0)-Number(a+(sectionsByDay.get(id)||0)>0&&b+(sectionsByDay.get(other)||0)>0);
   }
   return next;
  }
  function better(a,b){for(let i=0;i<a.length;i++){if(Math.abs(a[i]-b[i])>1e-9)return a[i]>b[i];}return false;}
  let current=[],occupancy=new Map();
  const index=rows=>new Map(rows.flatMap(r=>resources(r).map(k=>[k,r])));
  const add=(r)=>{current.push(r);resources(r).forEach(k=>occupancy.set(k,r));};
  // Seed in three coverage passes, with scarce choices first and stable ties.
  const seeded=axes.map(()=>new Set());
  for(let priority=0;priority<3;priority++)for(const r of edges){
   if(resources(r).some(k=>occupancy.has(k))) continue;
   if(priority===0&&seeded[0].has(r.teacher))continue;
   if(priority===1&&seeded[1].has(r.section)&&seeded[2].has(r.course))continue;
   add(r);axes.forEach((f,i)=>seeded[i].add(r[f]));
  }
  let state=summarize(history,current);
  let value=evaluateChanges(fixed,new Set(),current,Array(10).fill(0));
  // Insert a different edge, displace conflicts, then repair through every freed resource.
  // The bounded neighborhood handles both competing starts and displaced combinations.
  for(let pass=0;pass<3;pass++){
   let improved=false;
   for(const edge of edges){
    const blocked=new Set(resources(edge).map(k=>occupancy.get(k)).filter(Boolean));
    if(blocked.has(edge))continue;
    const occupiedAfterRemoval=k=>occupancy.has(k)&&!blocked.has(occupancy.get(k));
    const edgeResources=new Set(resources(edge));
    const alternatives=new Set([...blocked].flatMap(r=>resources(r).flatMap(k=>(byResource.get(k)||[]).slice(0,12))));
    const candidates=[...alternatives].filter(r=>!resources(r).some(k=>occupiedAfterRemoval(k)||edgeResources.has(k))).sort(rank);
    const variants=[[edge]];
    for(const first of candidates.slice(0,8)){
     const added=[edge,first],local=new Set([...edgeResources,...resources(first)]);
     for(const other of candidates){
      if(added.length>=1+blocked.size)break;
      if(resources(other).some(k=>local.has(k)))continue;
      added.push(other);resources(other).forEach(k=>local.add(k));
     }
     variants.push(added);
    }
    let best=null,bestValue=value;
    for(const added of variants){
     const next=evaluateChanges(state,blocked,added,value);
     if(better(next,bestValue)){best=added;bestValue=next;}
    }
    if(best){
     current=current.filter(r=>!blocked.has(r)).concat(best);
     state=summarize(history,current);value=bestValue;occupancy=index(current);improved=true;
    }
   }
   if(!improved)break;
  }
  return (current.length===frequency.size?current:extendCoverage(current,byResource,frequency,priority)).sort(chronological);
 }
 function completeBlocks(history,consecutive=(a,b)=>b===a+1){
  const ordered=history.slice().sort((a,b)=>compare(a.date,b.date)||a.hour-b.hour);
  const blocks=[];
  for(let i=0;i+1<ordered.length;i++){
   const a=ordered[i],b=ordered[i+1];
   if(a.date!==b.date||b.hour!==a.hour+1||key(a)!==key(b)||!consecutive(a.hour,b.hour))continue;
   blocks.push({...a,h1:a.hour,h2:b.hour});i++;
  }
  return blocks;
 }
 function readExclusions(value){
  const result={};
  if(!value||typeof value!=='object'||Array.isArray(value))return result;
  for(const [year,rows] of Object.entries(value)){
   if(!/^\d{4}$/.test(year)||!Array.isArray(rows))continue;
   const accepted=new Map();
   for(const row of rows){
    if(typeof row?.id!=='string'||typeof row.reason!=='string'||!row.reason.trim()||
       row.reason.length>240||typeof row.at!=='string'||!Number.isFinite(Date.parse(row.at))||row.by!=='pip')continue;
    accepted.set(row.id,{id:row.id,reason:row.reason.trim(),at:row.at,by:row.by});
   }
   if(accepted.size)result[year]=[...accepted.values()];
  }
  return result;
 }
 function rounds(target,blocks,closures=[]){
  const universe=new Set(target),pending=new Set(universe),completed=[],partial=[],closed=[],credits=new Map(),anomalies=[],complete=new Map();
  const debt=new Map([...universe].map(id=>[id,{missed:0,streak:0,recovered:0,last:null}]));
  const markers=closures.slice().sort((a,b)=>compare(endSlot(a),endSlot(b)));
  let start=null,index=0;
  function finish(close,reason){
   if(!start)return;
   const round={number:closed.length+1,start,close,reason,pending:[...pending]};
   closed.push(round);
   (pending.size?partial:completed).push(round);
   for(const id of pending){debt.get(id).missed++;debt.get(id).streak++;}
   start=null;
   for(const id of universe)pending.add(id);
  }
  for(const row of blocks.slice().sort(chronological)){
   while(index<markers.length&&endSlot(markers[index])<endSlot(row)){
    const marker=markers[index++];finish(marker,marker.reason);
   }
   const id=key(row);
   count(complete,id);
   if(!inSchoolYear(row)||!universe.has(id))continue;
   if(!pending.delete(id)){anomalies.push({row,round:closed.length+1});continue;}
   start ||= row;
   const balance=debt.get(id);
   const recovered=balance.streak>0;
   if(recovered)balance.recovered++;
   balance.streak=0;balance.last=row;
   credits.set(blockId(row),{row,round:closed.length+1,recovered});
   if(!pending.size)finish(row,'completa');
  }
  while(index<markers.length){
   const marker=markers[index++];finish(marker,marker.reason);
  }
  return {completed,partial,closed,credits,anomalies,complete,pending,start,target:universe,debt};
 }
 // Reallocate only automatic blocks inside their original round. A full
 // round keeps its last block, so moving an earlier block cannot move its cut.
 function rebalance(input,solution){
  const baseline=validate(input,solution).rounds;
  if(!solution.rows.length)return solution;
  const selected=new Set(solution.rows),state=summarize(input.history,solution.rows);
  const occupied=new Map(input.history.map(r=>[cell(r.date,r.hour),null]));
  const slots=r=>[cell(r.date,r.h1),cell(r.date,r.h2)];
  for(const r of selected)for(const slot of slots(r))occupied.set(slot,r);
  const bands=[...baseline.closed];
  if(baseline.start)bands.push({number:bands.length+1,pending:[...baseline.pending]});
  const byRound=new Map(),byCombo=new Map(),roundOf=new Map(),pinned=new Set();
  const dimensions=[sectionMonth,r=>'section|'+r.section,r=>'teacher|'+r.teacher,r=>'course|'+r.course,r=>'combo|'+key(r)];
  const demand=new Map(),totals=new Map();
  for(const r of input.opportunities){
   if(!baseline.target.has(key(r))||!inSchoolYear(r))continue;
   for(const field of dimensions){
    const id=field(r);
    if(!demand.has(id))demand.set(id,new Set());
    demand.get(id).add(monthly(r));
   }
   const i=bands.findIndex(b=>!b.close||endSlot(r)<=endSlot(b.close));
   if(i<0||!startsAfter(r,bands[i-1]?.close))continue;
   const round=bands[i].number,bandKey=round+'|'+key(r);
   if(!byRound.has(round))byRound.set(round,[]);
   if(!byCombo.has(bandKey))byCombo.set(bandKey,[]);
   byRound.get(round).push(r);byCombo.get(bandKey).push(r);roundOf.set(r,round);
  }
  for(const r of selected){
   roundOf.set(r,baseline.credits.get(blockId(r)).round);
   if(baseline.completed.some(b=>blockId(b.close)===blockId(r)))pinned.add(r);
  }
  for(const r of input.history)for(const field of dimensions)count(totals,field(r));
  for(const r of selected)for(const field of dimensions)count(totals,field(r),2);
  const ordered=solution.rows.slice().sort(chronological);
  const sortedOptions=rows=>rows.slice().sort(chronological);
  for(const [id,options] of byCombo)byCombo.set(id,sortedOptions(options));
  function alternatives(r){
   return byCombo.get(roundOf.get(r)+'|'+key(r))||[];
  }
  const shiftedDay=(id,delta)=>String(Number(id.slice(0,id.indexOf('|')))+delta)+id.slice(id.indexOf('|'));
  function change(removed,added){
   const months=new Map(),fields=dimensions.map(()=>new Map()),days=new Map();
   for(const [items,delta] of [[removed,-2],[added,2]])for(const r of items){
    count(months,monthly(r),delta);count(days,sectionDay(r),delta);
    dimensions.forEach((f,i)=>count(fields[i],f(r),delta));
   }
   if([...months].some(([id,delta])=>(state.months.get(id)||0)+delta>2))return null;
   const equity=fields.map((changes,i)=>[...changes].reduce((total,[id,delta])=>{
    const before=totals.get(id)||0,available=Math.max(1,demand.get(id)?.size||0);
    return total+(i===0?((before+delta)**3-before**3)/Math.sqrt(available):
     ((before+delta)**2-before**2)/available);
   },0));
   let consecutive=0;
   for(const id of new Set([...days.keys()].flatMap(id=>[id,shiftedDay(id,-1)]))){
    const other=shiftedDay(id,1),a=state.sectionsByDay.get(id)||0,b=state.sectionsByDay.get(other)||0;
    consecutive+=Number(a+(days.get(id)||0)>0&&b+(days.get(other)||0)>0)-Number(a>0&&b>0);
   }
   const dateCost=rows=>rows.reduce((n,r)=>n+dayNumber(r),0);
   return {removed,added,fields,score:[equity[0],equity[1]+equity[2]+equity[3],equity[4],consecutive,dateCost(added)-dateCost(removed)]};
  }
  function better(a,b){
   for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>1e-9)return a[i]<b[i];
   return false;
  }
  function apply({removed,added,fields}){
   for(const [items,delta] of [[removed,-2],[added,2]])for(const r of items){
    addHours(state,r,delta);
    if(delta<0){selected.delete(r);for(const id of slots(r))occupied.delete(id);}
    else {selected.add(r);for(const id of slots(r))occupied.set(id,r);}
   }
   fields.forEach(changes=>{for(const [id,delta] of changes)count(totals,id,delta);});
  }
  function exchange(candidate,original){
   const blockers=new Set(slots(candidate).filter(id=>occupied.has(id)).map(id=>occupied.get(id)));
   blockers.delete(original);
   const displaced=[...blockers];
   if(displaced.some(r=>r===null||pinned.has(r)))return null;
   const removed=original?[original,...displaced]:displaced;
   if(!displaced.length)return change(removed,[candidate]);
   const freeOf=r=>slots(r).every(id=>!occupied.has(id)||removed.includes(occupied.get(id)));
   const options=displaced.map(r=>alternatives(r).filter(freeOf));
   let budget=48;
   let winner=null;
   function move(index,added,taken){
    if(index===options.length){
     const proposal=change(removed,added);
     if(proposal&&(!winner||better(proposal.score,winner.score)))winner=proposal;
     return;
    }
    for(const alternative of options[index]){
     const needed=slots(alternative);
     if(needed.some(id=>taken.has(id)))continue;
     if(--budget<0)return;
     move(index+1,[...added,alternative],new Set([...taken,...needed]));
    }
   }
   move(0,[candidate],new Set(slots(candidate)));
   return winner;
  }
  // Keep at least one pending combination in each partial round. Insertions
  // can satisfy a pending combination earlier without shifting any round cut.
  const pendingByRound=new Map(bands.map(band=>[band.number,new Set(band.pending)]));
  function fill(){
   const creditStreak=new Map([...baseline.target].map(id=>[id,0]));
   for(const band of bands){
    const pending=pendingByRound.get(band.number);
    const options=sortedOptions(byRound.get(band.number)||[]).sort((a,b)=>
     creditStreak.get(key(b))-creditStreak.get(key(a))||chronological(a,b));
    for(const candidate of options){
     if(!pending.has(key(candidate))||(band.close&&pending.size===1))continue;
     const proposal=exchange(candidate,undefined);
     if(proposal){apply(proposal);pending.delete(key(candidate));}
    }
    for(const id of baseline.target)creditStreak.set(id,pending.has(id)?creditStreak.get(id)+1:0);
   }
  }
  fill();
  const neutral=Array(5).fill(0);
  for(let pass=0;pass<2;pass++){
   let changed=false;
   for(const row of (pass?sortedOptions([...selected]):ordered)){
    if(!selected.has(row)||pinned.has(row))continue;
    let winner=null;
    for(const candidate of alternatives(row)){
     if(blockId(candidate)===blockId(row))continue;
     const proposal=exchange(candidate,row);
     if(proposal&&better(proposal.score,winner?.score||neutral))winner=proposal;
    }
    if(winner){apply(winner);changed=true;}
   }
   if(!changed)break;
  }
  fill();
  // A same-round substitution can improve the distribution across groups.
  // Keep every previously covered combination and never trade away debt or
  // a historical credit. Compare the resulting timeline before accepting it.
  const preserved=completeBlocks(input.history,input.consecutive);
  const markers=[...(input.closures||[]),...solution.closures];
  let current=rounds(input.target,[...preserved,...selected],markers);
  const covered=state=>new Set([...state.credits.values()].map(c=>key(c.row)));
  const recoveries=state=>[...state.debt.values()].reduce((total,balance)=>total+balance.recovered,0);
  let changes=0;
  for(const band of bands){
   if(!band.pending.length)continue;
   const options=sortedOptions(byRound.get(band.number)||[]);
   for(const candidate of options){
    if(changes>=32)break;
    const timeline=current.closed[band.number-1];
    const pending=timeline?.pending||[...current.pending];
    if(!pending.includes(key(candidate)))continue;
    const victims=new Set(slots(candidate).filter(id=>occupied.has(id)).map(id=>occupied.get(id)));
    if(victims.size!==1||victims.has(null))continue;
    const [victim]=victims;
    if(pinned.has(victim)||roundOf.get(victim)!==band.number||current.complete.get(key(victim))<=1)continue;
    const proposal=change([victim],[candidate]);
    if(!proposal||!better(proposal.score,neutral))continue;
    const debtAt=id=>{
     let n=0;
     for(let i=band.number-2;i>=0&&current.closed[i].pending.includes(id);i--)n++;
     return n;
    };
    if(debtAt(key(candidate))<debtAt(key(victim)))continue;
    const next=rounds(input.target,[...preserved,...[...selected].filter(r=>r!==victim),candidate],markers);
    const nextCovered=covered(next);
    if(next.closed.length!==current.closed.length||recoveries(next)<recoveries(current)||
       [...covered(current)].some(id=>!nextCovered.has(id)))continue;
    apply(proposal);current=next;changes++;
   }
  }
  const result={...solution,rows:sortedOptions([...selected])};
  const verified=validate(input,result).rounds;
  if(result.rows.some(r=>verified.credits.get(blockId(r)).round!==roundOf.get(r))){
   throw new Error('El ajuste de equidad alteró la secuencia de rondas.');
  }
  return result;
 }
 function solve(input){
  const {history,opportunities,target,consecutive,closures=[],canClose=()=>true,protectedBlocks=[]}=input;
  const universe=new Set(target),preserved=completeBlocks(history,consecutive).filter(inSchoolYear);
  const schoolOpportunities=opportunities.filter(inSchoolYear).sort(chronological);
  const capacity=[...axes.map(field=>r=>r[field]),sectionMonth].map(field=>{
   const months=new Map();
   for(const r of schoolOpportunities){
    if(!universe.has(key(r)))continue;
    const id=field(r);
    if(!months.has(id))months.set(id,new Set());
    months.get(id).add(monthly(r));
   }
   return new Map([...months].map(([id,available])=>[id,available.size]));
  });
  const rows=[],calendar=history.slice(),addedClosures=[];
  const markers=closures.slice().sort((a,b)=>compare(endSlot(a),endSlot(b)));
  const protectedIds=new Set(protectedBlocks);
  let close=null;
  while(universe.size){
   const boundary=markers.find(marker=>!close||endSlot(marker)>endSlot(close));
   const inside=row=>startsAfter(row,close)&&(!boundary||endSlot(row)<=endSlot(boundary))&&universe.has(key(row));
   const existing=preserved.filter(inside);
   const fixed=summarize(calendar,[]),occupied=new Set(calendar.map(r=>cell(r.date,r.hour)));
   const eligible=schoolOpportunities.filter(row=>inside(row)&&!fixed.months.has(monthly(row))&&
     !occupied.has(cell(row.date,row.h1))&&!occupied.has(cell(row.date,row.h2)));
   const ends=[...new Set([...existing,...eligible].map(endSlot))].sort(compare);
   if(!ends.length){if(!boundary)break;close=boundary;continue;}
   const closedThrough=row=>close&&endSlot(row)<=endSlot(close);
   const {debt}=rounds(universe,[...preserved,...rows].filter(closedThrough),[...markers,...addedClosures].filter(closedThrough));
   const proposals=new Map();
   function propose(end){
    if(proposals.has(end))return proposals.get(end);
    const within=row=>compare(endSlot(row),end)<=0;
    const first=new Map();
    for(const row of existing)if(within(row)&&!first.has(key(row)))first.set(key(row),row);
    const proposed=optimize(calendar,eligible.filter(row=>within(row)&&!first.has(key(row))),debt,capacity);
    const covered=[...first.values(),...proposed].sort(chronological);
    const result={proposed,covered,debtScore:covered.reduce((sum,r)=>sum+(debt.get(key(r))?.streak||0),0)};
    proposals.set(end,result);
    return result;
   }
   function earliest(choice){
    let lo=choice.covered.length-1,hi=ends.indexOf(endSlot(choice.covered.at(-1)))-1;
    while(lo<=hi){
     const mid=Math.floor((lo+hi)/2),candidate=propose(ends[mid]);
     if(candidate.covered.length<choice.covered.length||
        (candidate.covered.length===choice.covered.length&&candidate.debtScore<choice.debtScore)){lo=mid+1;continue;}
     choice=candidate;hi=ends.indexOf(endSlot(choice.covered.at(-1)))-1;
    }
    return choice;
   }
   let choice=propose(ends.at(-1));
   if(!choice.covered.length){if(!boundary)break;close=boundary;continue;}
   // Prefer the earliest prefix at the best coverage and debt recovery found.
   choice=earliest(choice);
   // Compare waiting for the last new combination with using interim capacity.
   const firstByCombo=new Map();
   for(const row of [...existing,...eligible].sort(chronological)){
    if(!firstByCombo.has(key(row)))firstByCombo.set(key(row),row);
   }
   const full=choice.covered.length===universe.size,lastCovered=choice.covered.at(-1),finalMonth=month(lastCovered);
   const firstAvailableInFinal=choice.covered.some(r=>month(firstByCombo.get(key(r)))===finalMonth);
   const combineInFull=full&&[...debt.values()].some(d=>d.streak);
   const repeats=full&&!firstAvailableInFinal?[]:eligible.filter(row=>{
    const earlier=firstByCombo.get(key(row));
    return earlier&&month(earlier)<month(row)&&(month(row)<finalMonth||
      (combineInFull&&endSlot(row)<endSlot(lastCovered)));
   });
   let reason='sin-cobertura';
   const examined=new Set();
   for(const repeat of repeats){
    const checkpoint={date:repeat.date,h2:repeat.h1-1},slot=endSlot(checkpoint);
    if(examined.has(slot))continue;
    if(examined.size===6)break;
    examined.add(slot);
    const early=propose(slot),atSlot=repeats.filter(r=>r.date===repeat.date&&r.h1===repeat.h1);
    const attended=early.covered.some(r=>month(r)<month(repeat)&&atSlot.some(candidate=>key(candidate)===key(r)));
    if(!attended||!canClose(early.covered.at(-1).date))continue;
    if(full){
     const waiting=new Set(early.covered.map(key));
     const deferred=choice.covered.filter(r=>!waiting.has(key(r)));
     if(deferred.some(r=>month(firstByCombo.get(key(r)))<finalMonth))continue;
     const reserved=new Set(choice.proposed.flatMap(r=>[cell(r.date,r.h1),cell(r.date,r.h2)]));
     const spare=new Set();
     for(const r of repeats){
      if(endSlot(r)<=slot||!waiting.has(key(r))||reserved.has(cell(r.date,r.h1))||reserved.has(cell(r.date,r.h2)))continue;
      spare.add(month(r));
     }
     // Require evidence of recurring idle capacity, or an existing debt to
     // preserve when just one intermediate month remains. The full plan's
     // slots stay available for combinations that have yet to be served.
     if(spare.size<2&&!(spare.size&&deferred.some(r=>debt.get(key(r))?.streak)))continue;
    }
    choice=earliest(early);reason='continuidad';break;
   }
   for(const row of choice.proposed){
    rows.push(row);calendar.push({...row,hour:row.h1},{...row,hour:row.h2});
   }
   const last=choice.covered.at(-1);
   if(choice.covered.length===universe.size){close=last;continue;}
   const credited=new Set(choice.covered.map(key));
   const nextProtected=existing.find(r=>startsAfter(r,last)&&credited.has(key(r))&&protectedIds.has(blockId(r)));
   if(boundary&&reason!=='continuidad'&&!nextProtected){close=boundary;continue;}
   let marker=last;
   if(!canClose(last.date)){
    const next=eligible.find(row=>startsAfter(row,last));
    if(!next){if(!boundary)break;close=boundary;continue;}
    marker={date:next.date,h2:next.h1-1};
   }
   close={date:marker.date,h2:marker.h2,reason};
   addedClosures.push(close);
  }
  return rebalance(input,{rows:rows.sort(chronological),closures:addedClosures});
 }
 function adjacentMonths(months){
  const groups=new Map(),out=[];
  for(const [entry,hours] of months){
   if(!hours)continue;
   const m=entry.slice(0,7),combo=entry.slice(8);
   if(!groups.has(combo))groups.set(combo,[]);
   groups.get(combo).push(m);
  }
  for(const [combo,dates] of groups) {
   dates.sort();
   for(let i=1;i<dates.length;i++)if(serial(dates[i])-serial(dates[i-1])===1)out.push({combo,previous:dates[i-1],month:dates[i]});
  }
  return out;
 }
 function validate({history,opportunities,target,consecutive,closures=[],canClose=()=>true,protectedBlocks=[]},{rows,closures:addedClosures=[]}){
  const allowed=new Set(opportunities.map(blockId));
  const used=new Set(history.map(r=>cell(r.date,r.hour)));
  const months=summarize(history,[]).months;
  for(const r of rows){
   if(!inSchoolYear(r))throw new Error('El bloque está fuera del periodo escolar de marzo a diciembre.');
   if(!allowed.has(blockId(r))||r.h2!==r.h1+1||(consecutive&&!consecutive(r.h1,r.h2))||
      used.has(cell(r.date,r.h1))||used.has(cell(r.date,r.h2))||(months.get(monthly(r))||0)+2>2){
    throw new Error('La propuesta contiene un bloque no disponible o supera el límite mensual.');
   }
   used.add(cell(r.date,r.h1));used.add(cell(r.date,r.h2));count(months,monthly(r),2);
  }
  const state=rounds(target,[...completeBlocks(history,consecutive),...rows],[...closures,...addedClosures]);
  const partial=new Set(state.partial.map(r=>endSlot(r.close)));
  if(addedClosures.some(r=>!inSchoolYear(r)||!canClose(r.date)||!partial.delete(endSlot(r)))){
   throw new Error('La propuesta contiene un cierre parcial no válido.');
  }
  if(rows.some(r=>!state.credits.has(blockId(r))))throw new Error('La propuesta repite una combinación o adelanta una ronda.');
  const affected=new Set(protectedBlocks.filter(id=>!state.credits.has(id)).map(id=>JSON.parse(id)[0].slice(0,7)));
  if(affected.size)throw new Error('La regeneración interrumpe una ronda de un mes posterior. Incluye estos meses en la regeneración conjunta: '+[...affected].sort(compare).join(', ')+'.');
  return {...summarize(history,rows),rounds:state};
 }
 const api={key,month,monthly,compare,schoolMonth,solve,validate,summarize,adjacentMonths,completeBlocks,rounds,readExclusions};
 root.IEAipDistribucion=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
