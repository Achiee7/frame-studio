import assert from 'node:assert/strict';
import {spatialCaption,supportLabels} from '../app/spatial-labels.ts';

const supports=[
  {id:'N1',x:200,y:315},{id:'N2',x:512,y:560},
  {id:'N3',x:880,y:390},{id:'N4',x:420,y:220},
].map(p=>({...p,width:178,compactWidth:113}));
const view={width:1100,height:680};
const labels=supportLabels(view,supports,supports);
assert.equal(labels.size,4);
for (const [id,label] of labels) {
  assert.ok(label.x>=0&&label.y>=0&&label.x+label.width<view.width&&label.y+label.height<view.height);
  assert.equal(label.compact,false);
  for(const [other,b] of labels)if(id!==other) {
    assert.ok(label.x+label.width<b.x||b.x+b.width<label.x||label.y+label.height<b.y||b.y+b.height<label.y);
  }
  for(const p of supports)assert.ok(p.x<label.x||p.x>label.x+label.width||p.y<label.y||p.y>label.y+label.height);
}

const phone={width:375,height:300};
const collapsed=supports.map(s=>({...s,x:140,y:205}));
const compact=supportLabels(phone,collapsed,collapsed,'N3');
assert.ok(compact.has('N3'));
assert.equal([...compact.keys()][0],'N3');
for(const label of compact.values())assert.ok(label.compact);
assert.equal(supportLabels(phone,[{...supports[0],x:-40}],[]).size,0);
const p=spatialCaption({x:381,y:50},'T 1,23 kN·m',phone);
assert.ok(p.x>0&&p.x<305&&p.y>58);
console.log('3D support readings, priority, compact mode and edge placement passed.');
