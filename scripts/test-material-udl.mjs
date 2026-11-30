import assert from 'node:assert/strict';
import {beamDefaults, example} from '../app/model.ts';
import {solveMaterial} from '../app/plastic.ts';
import {equilibrium} from '../app/reversals.ts';
import {sectionProperties} from '../app/sections.ts';
import {defaultMaterial} from '../app/materials.ts';
import {solve} from '../app/solver.ts';

const node = (id,x,y,support) => ({id,x,y,support,joint:'rigid'});
const beam = (id,a,b) => ({...beamDefaults,id,a,b,family:id});
const load = (beam,type,fy,m=0) => ({id:'load',beam,type,fx:0,fy,m,case:'Q',t:1});
const near = (value,reference,tolerance=1e-6) => assert.ok(
  Math.abs(value-reference)<=tolerance, `${value} differs from ${reference}`
);
function checkBalance(model,response,factor) {
  const {residual}=equilibrium(model,response,{G:factor,Q:factor,W:factor});
  for (const value of Object.values(residual)) near(value,0);
}
const geometry={shape:'rectangle',h:200,b:100,tw:0,tf:0,t:0,r:0};
const material={...defaultMaterial,hardening:.01,fu:undefined};
const section={id:'rect',name:'200 × 100',category:'Custom',geometry,E:material.E,...sectionProperties(geometry)};
const yieldMoment=material.fy*1000*section.I/(geometry.h/2000);
const cantilever={
  nodes:[node('a',0,0,'fixed'),node('b',2,0,'free')],
  beams:[beam('B1','a','b')],loads:[load('B1','distributed',-1.35*2*yieldMoment/4)]
};
const simple={
  nodes:[node('a',0,0,'pinned'),node('b',4,0,'roller')],
  beams:[beam('B1','a','b')],loads:[load('B1','distributed',-1.35*8*yieldMoment/16)]
};
const portal=example('portal');
portal.loads[0].fy=-2.8*8*yieldMoment/25;
for(const model of [cantilever,simple,portal]) {
  model.beams=model.beams.map(b=>({...b,E:section.E,A:section.A,I:section.I,profile:section.name,material,section}));
  const result=solveMaterial(model);
  assert.equal(result.status,'plastic');
  assert.equal(result.loadFactor,1);
  assert.ok(result.maxResidual>0 && result.maxResidual<result.loaded.maxDisplacement);
  assert.equal(result.unloadingHistory.at(-1).factor,0);
  checkBalance(model,result.loaded,1);
  checkBalance(model,result.unloaded,0);
}

// An isolated unloaded support has no stiffness-system DOFs. Its reaction is zero.
const orphan=structuredClone(cantilever);
orphan.loads[0].fy=-1;
orphan.nodes.push({...node('unused',2,2,'spring'),spring:8000});
for(const response of [solve(orphan),solveMaterial(orphan).loaded]) {
  const reaction=response.reactions.find(r=>r.node==='unused');
  near(reaction.fx,0);near(reaction.fy,0);near(reaction.m,0);
  checkBalance(orphan,response,1);
}

// 53 kN·m clockwise at the pinned prop with a 2.34 m unloaded extension.
const column={
  nodes:[node('base',0,0,'fixed'),node('prop',0,6.66,'pinned'),node('tip',0,9,'free')],
  beams:[beam('B1','base','prop'),beam('B2','prop','tip')],
  loads:[load('B1','moment',0,-53)]
};
const elastic=solve(column);
near(elastic.reactions[0].m,-53/2);
near(Math.abs(elastic.reactions[0].fx),1.5*53/6.66);
const response=solveMaterial(column);
assert.equal(response.status,'out-of-range');
assert.equal(response.reachedTarget,false);
// The range screen brackets its boundary with a finite adaptive load step.
near(response.loadFactor,.56391144,.0001);
near(response.loaded.reactions[0].fx,6.77106,.003);
near(response.loaded.reactions[0].m,-15.20792,.01);
near(response.loaded.reactions[1].fx,-6.77106,.003);
assert.ok(response.rangeStop.factor>response.loadFactor);
assert.equal(response.maxResidual,undefined);
checkBalance(column,response.loaded,response.loadFactor);
console.log('Passed: three yielding beam UDLs load and unload, orphan spring equilibrium, and the 53 kN·m column at its achieved load.');
