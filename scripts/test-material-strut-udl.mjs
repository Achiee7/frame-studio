import assert from 'node:assert/strict';
import {defaultMaterial} from '../app/materials.ts';
import {solve} from '../app/solver.ts';
import {solveMaterial} from '../app/plastic.ts';

const steel={...defaultMaterial,E:200e6,fy:100,hardening:.1,fu:undefined,ultimateStrain:undefined};
const length=2,area=.001;
function bar(q,restraint='roller',material=steel,angle=0){
 const c=Math.cos(angle),s=Math.sin(angle);
 return {nodes:[{id:'a',x:0,y:0,support:'pinned',joint:'pin'},{id:'b',x:length*c,y:length*s,support:restraint,joint:'pin'}],
  beams:[{id:'bar',a:'a',b:'b',family:'member',kind:'strut',A:area,E:material.E,I:1e-6,profile:'Custom',material}],
  loads:[{id:'load',type:'distributed',beam:'bar',case:'G',t:0,fx:q*c,fy:q*s,m:0}]};
}
function near(a,b,tol=1e-6){assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} vs ${b}`);}
for(const restraint of ['pinned','roller']){
 const model=bar(25,restraint),elastic=solve(model),material=solveMaterial(model);
 assert.equal(material.status,'elastic');
 near(material.loaded.maxDisplacement,elastic.maxDisplacement);
 for(const p of material.loadedField){
  const force=25*length*((restraint==='pinned'?.5:1)-p.t);
  near(p.stress,Math.abs(force)/(area*1000));
 }
 assert.equal(material.maxResidual,0);
}
const oneEnd=solveMaterial(bar(60));
assert.equal(oneEnd.status,'plastic');
near(oneEnd.memberStates.bar.maxStress,120);
const H=steel.E*steel.hardening/(1-steel.hardening),yieldedLength=length*(120-100)/120;
const residualMm=1000*yieldedLength*(120-100)*1000/(2*H);
near(oneEnd.maxResidual,residualMm,.003);
near(oneEnd.loaded.maxDisplacement,1000*60*length**2/(2*steel.E*area)+residualMm,.003);
near(oneEnd.loadedField.at(-1).stress,0);
const closed=solveMaterial(bar(120,'pinned'));
assert.equal(closed.status,'plastic');
near(closed.loadedField[0].stress,120);
near(closed.loadedField.at(-1).stress,120);
near(closed.loadedField.find(p=>p.t===.5).stress,0);
assert.ok(closed.maxResidual>0);
const tensile={...steel,fu:110};
for(const q of [120,-120]){
 const stop=solveMaterial(bar(q,'pinned',tensile));
 assert.equal(stop.status,'failed');
 near(stop.loadFactor,110/120,1e-4);
 assert.equal(stop.loadedField[q>0?0:stop.loadedField.length-1].state,'failed');
}
assert.equal(solveMaterial(bar(-60,'roller',tensile)).status,'plastic');
const strainLimited=solveMaterial(bar(60,'roller',{...steel,ultimateStrain:.001}));
assert.equal(strainLimited.status,'failed');
near(strainLimited.loadFactor,(steel.fy+(.001-steel.fy*1000/steel.E)*steel.E*steel.hardening/1000)/120,1e-4);
const ideal=solveMaterial(bar(120,'pinned',{...steel,hardening:0}));
assert.equal(ideal.status,'failed');near(ideal.loadFactor,100/120,1e-4);
const inclined=bar(5,'pinned',steel,.63);
inclined.loads.push({...inclined.loads[0],type:'force',id:'p',t:.25});
near(solveMaterial(inclined).loaded.maxDisplacement,solve(inclined).maxDisplacement,1e-4);
console.log('Passed distributed strut end stresses, displacement, yielding, unloading, tensile limits and ideal-plastic capacity.');
