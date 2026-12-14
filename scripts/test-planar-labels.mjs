import assert from 'node:assert/strict';
import {planarLabels} from '../app/planar-labels.ts';
import {example} from '../app/model.ts';
import {fitPlanar} from '../app/drafting-grid.ts';

const model=example('cross');
const options={labels:true,loads:true,constraints:true,origin:true,results:false,amplitude:70};
for(const size of [{w:320,h:245},{w:390,h:273},{w:390,h:312},{w:1024,h:712}]) {
  const view=fitPlanar(model.nodes,size.w,size.h,true,false);
  const {names,captions}=planarLabels(model,view,size,options);
  assert.equal(captions.size,model.beams.length);
  assert.ok(names.size>0);
  for(const [id,a] of names) {
    assert.ok(a.x>=a.width/2 && a.x<=size.w-a.width/2);
    assert.ok(a.y>=10 && a.y<=size.h-10);
    for(const [other,b] of names) if(id!==other)
      assert.ok(Math.abs(a.x-b.x)>(a.width+b.width)/2 || Math.abs(a.y-b.y)>18);
  }
  const load=model.loads[0];
  const layout=planarLabels(model,view,size,{...options,positionLoad:load.id});
  const label=layout.positionLabel;
  assert.ok(label?.text && label.path.startsWith('M'));
  for(const other of [...layout.loadLabels.values(),...layout.constraints.values(),...layout.numbers.values(),...layout.names.values()]) {
    assert.ok(Math.abs(label.x-other.x)>(label.width+other.width)/2 || Math.abs(label.y-other.y)>18,
      'Dimension touches '+(other.text || 'a constraint')+' at '+size.w+'px');
  }
  assert.equal(planarLabels(model,view,size,options).positionLabel,undefined);
  assert.equal(planarLabels(model,view,size,{...options,positionLoad:load.id,loads:false}).positionLabel,undefined);
  const beam=model.beams[0],start=model.nodes.find(n=>n.id===beam.a);
  const samples=[1,-4,3].map(M=>({beam:beam.id,x:start.x,y:start.y,M}));
  const result=planarLabels(model,view,size,{...options,diagram:'M',samples,results:true,reference:{maximum:4,cameraScale:view.scale}});
  assert.equal(result.peaks.size,1);
  assert.match(result.peaks.get(beam.id).text,/-4/);
  const hidden=planarLabels(model,view,size,{...options,labels:false,constraints:false});
  assert.equal(hidden.names.size,0);
  assert.equal(hidden.constraints.size,0);
  assert.equal(hidden.captions.size,model.beams.length);
}
console.log('Planar label placement, visibility and peak value checks passed.');
