import type {Load,Model} from './model';
import type {Result,Sample} from './solver';
import {display, formatNumber} from './units.ts';
import {diagramPixels} from './diagram-scale.ts';
import type {DiagramReference} from './diagram-scale';

type Point = {x:number;y:number};
export type Label = Point & {text:string;width:number;anchor?:Point};
export type PositionLabel = Label & {path:string; anchor:Point};
export type Reactions = Partial<Record<'fx'|'fy'|'m',Label>>;
type View = Point & {scale:number};
type Options = {
  labels:boolean;
  origin:boolean;
  loads:boolean;
  positionLoad?:string;
  constraints:boolean;
  results:boolean;
  diagram?:'M'|'V'|'N';
  samples?:Sample[];
  reference?:DiagramReference;
  amplitude:number;
  factors?:Record<string,number>;
  reachedStep?:number;
  reactions?:Result['reactions'];
  partialStep?:number;
};

export function loadCaption(model:Model,load:Load,factors?:Record<string,number>,step?:number) {
  const value=load.type==='moment'?load.m:Math.hypot(load.fx,load.fy);
  const entered=display(model,value,load.type);
  if (step===undefined) return {text:entered,title:entered};
  const applied=display(model,value*(factors?.[load.case]??0)*step,load.type)+' applied';
  return {text:applied,title:entered+' entered · '+applied};
}

// Keep hit targets close to the objects they belong to. Use the short member
// ID at small scales or near another label. The full value stays in its title.
export function planarLabels(model:Model, view:View, size:{w:number;h:number}, options:Options) {
  const {w,h}=size;
  const screen=(p:Point)=>({x:view.x+p.x*view.scale,y:view.y-p.y*view.scale});
  const nodes=new Map(model.nodes.map(n=>[n.id,screen(n)]));
  const beams=new Map(model.beams.map(b=>[b.id,{a:nodes.get(b.a)!,b:nodes.get(b.b)!}]));
  const names=new Map<string,Label>();
  const numbers=new Map<string,Label>();
  const loadLabels=new Map<string,Label>();
  let positionLabel:PositionLabel|undefined;
  const reactionLabels=new Map<string,Reactions>();
  const peaks=new Map<string,Label>();
  const constraints=new Map<string,Label>();
  const captions=new Map<string,string>();
  const boxes:{x:number;y:number;width:number;height:number}[]=[];
  function reserve(p:Point,width:number,height=18){
    boxes.push({...p,width,height});
  }
  function place(text:string, width:number, choices:Point[], required=false) {
    const fits=(p:Point)=>p.x-width/2>=3 && p.x+width/2<=w-3 && p.y>10 && p.y<h-10;
    const free=(p:Point)=>!boxes.some(b=>Math.abs(p.x-b.x)<(width+b.width)/2+3 && Math.abs(p.y-b.y)<(18+b.height)/2+2);
    let point=choices.find(p=>fits(p)&&free(p));
    if (!point && required) {
      const center=choices[0];
      const offsets=[-21,0,21,-42,42].flatMap(dy=>[-.65,.65,-1,1].map(f=>({x:center.x+f*width,y:center.y+dy})));
      point=offsets.find(p=>fits(p)&&free(p));
    }
    if (!point && required) {
      // Keep essential readings on screen at the boundary, but don't pin
      // readings for off-screen geometry to the edges while panning.
      const near=choices.filter(p=>p.x>=-width && p.x<=w+width && p.y>=-40 && p.y<=h+40);
      const clamped=near.map(p=>({x:Math.min(w-width/2-5,Math.max(width/2+5,p.x)),y:Math.min(h-13,Math.max(13,p.y))}));
      point=clamped.find(p=>fits(p)&&free(p))??choices.find(fits)??clamped[0]??choices[0];
    }
    if(!point)return;
    reserve(point,width);
    return {...point,text,width};
  }
  reserve({x:w-86,y:h-26},172,52);
  if(options.results) {
    reserve({x:112,y:22},216,36);
    if (h>240)reserve({x:w-(w<522?55:120),y:22},w<522?104:240,36);
    if(h>300)reserve({x:w-(w<370?98:260),y:h-(w<370?69:30)},197,50);
  }
  for(const node of model.nodes) {
    const p=nodes.get(node.id)!;
    reserve(p,18);
    if(node.support!=='free')reserve({x:p.x,y:p.y+20},33,30);
  }
  if(options.origin)reserve({x:view.x,y:view.y-32},61,16);

  if(options.loads)for(const load of model.loads){
    const beam=beams.get(load.beam);
    if(!beam)continue;
    const {a,b}=beam;
    const t=load.type==='distributed' ? .2 : load.t;
    const p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    const magnitude=Math.hypot(load.fx,load.fy);
    const length=load.type==='force'?52:45;
    const dx=magnitude?-length*load.fx/magnitude:0,dy=magnitude?length*load.fy/magnitude:-length;
    const moment=load.type==='moment';
    if(moment)reserve(p,44,44);
    else reserve({x:p.x+dx/2,y:p.y+dy/2},Math.abs(dx)+9,Math.abs(dy)+9);

    const caption=loadCaption(model,load,options.factors,options.reachedStep);
    const text=options.partialStep!==undefined && w>=650 ? caption.title : caption.text;
    const width=text.length*6.4+9;
    const x=moment?p.x:p.x+dx,y=moment?p.y:p.y+dy;
    const offset=width/2+(moment?26:9);
    const choices=[-13,13,-32,32].flatMap(d=>[
      {x:x+offset,y:y+d},{x:x-offset,y:y+d},{x,y:y+d+(moment?Math.sign(d)*18:0)},
    ]);
    loadLabels.set(load.id,place(text,width,choices,true)!);

    if (load.id===options.positionLoad && !load.attachment && load.type!=='distributed') {
      const start=load.position?.from==='end'?b:a;
      const span=Math.hypot(b.x-a.x,b.y-a.y);
      const ox=28*(a.y-b.y)/(span||1),oy=28*(b.x-a.x)/(span||1);
      const anchor={x:(start.x+p.x)/2+ox,y:(start.y+p.y)/2+oy};
      const value=display(model,load.position?.distance??load.t*span/view.scale,'length');
      const width=value.length*6.4+8;
      const path=`M${start.x} ${start.y} l${ox*1.2} ${oy*1.2} M${p.x} ${p.y} l${ox*1.2} ${oy*1.2} M${start.x+ox} ${start.y+oy} L${p.x+ox} ${p.y+oy}`;
      // Keep other markers clear of the two ends and middle of the dimension.
      for (const t of [0,.5,1]) {
        reserve({x:start.x+(p.x-start.x)*t+ox,y:start.y+(p.y-start.y)*t+oy},7,7);
      }
      const offsets=[16,-16,33,-33].map(d=>({x:anchor.x+ox*d/28,y:anchor.y+oy*d/28}));
      offsets.push({x:anchor.x+width/2+7,y:anchor.y},{x:anchor.x-width/2-7,y:anchor.y});
      positionLabel={...place(value,width,offsets,true)!,anchor,path};
    }
  }

  for (const reaction of options.reactions??[]) {
    const p=nodes.get(reaction.node);
    if(!p)continue;
    if(Math.abs(reaction.fx)>1e-9)reserve({x:p.x+21*Math.sign(reaction.fx),y:p.y},51,12);
    if(Math.abs(reaction.fy)>1e-9)reserve({x:p.x,y:p.y-21*Math.sign(reaction.fy)},12,51);
  }
  const step=options.partialStep===undefined?'':' · '+formatNumber(options.partialStep*100,6)+'% load';
  for (const reaction of options.reactions??[]) {
    const p=nodes.get(reaction.node);
    if(!p)continue;
    const labels:Reactions={};
    for (const axis of ['fx','fy','m'] as const) {
      const value=reaction[axis];
      if (Math.abs(value)<=1e-9) continue;
      const prefix={fx:'Rx',fy:'Ry',m:'M'}[axis];
      const text=prefix+' '+display(model,value,axis==='m'?'moment':'force')+step;
      const width=text.length*6.35+6;
      const dir=p.x>w/2?-1:1;
      const x=p.x+(axis==='fx'?Math.sign(value)*42:0);
      const y=p.y+(axis==='fy'?-Math.sign(value)*42:axis==='m'?35:0);
      const choices=[-11,12,-31,32,-51,52].flatMap(d=>[
        {x:x+dir*(width/2+9),y:y+d},
        {x:x-dir*(width/2+9),y:y+d},
      ]);
      labels[axis]=place(text,width,choices,true);
    }
    reactionLabels.set(reaction.node,labels);
  }
  const diagram=options.diagram;
  if(diagram && options.samples) {
    const maxima=new Map<string, Sample>();
    for(const sample of options.samples) {
      const current=maxima.get(sample.beam);
      if(!current||Math.abs(sample[diagram])>Math.abs(current[diagram]))maxima.set(sample.beam,sample);
    }
    for(const [id,peak] of maxima){
      const ends=beams.get(id);
      if(!ends)continue;
      const {a,b}=ends, length=Math.hypot(b.x-a.x,b.y-a.y)||1;
      const nx=(b.y-a.y)/length,ny=(a.x-b.x)/length;
      const value=peak[diagram],pixels=diagramPixels(value,options.reference,options.amplitude,view.scale);
      const point=screen(peak),x=point.x+nx*pixels,y=point.y+ny*pixels;
      const text=display(model,value,diagram==='M'?'moment':'force');
      const width=text.length*6.6+10;
      const sign=Math.sign(pixels||1),offset=width/2+6;
      const choices=[20,39,58].flatMap(d=>[
        {x:x+sign*nx*d,y:y+sign*ny*d},
        {x:x+offset,y:y-d},{x:x-offset,y:y-d},
        {x:x+offset,y:y+d},{x:x-offset,y:y+d},
      ]);
      peaks.set(id,{...place(text,width,choices,true)!,anchor:{x,y}});
    }
  }
  if(options.constraints)for(const c of model.constraints??[]){
    const ends=beams.get(c.target);
    if(!ends)continue;
    const x=(ends.a.x+ends.b.x)/2,y=(ends.a.y+ends.b.y)/2;
    const choices=[19,39,-19,-39].flatMap(d=>[{x,y:y+d},{x:x+33,y:y+d},{x:x-33,y:y+d}]);
    const marker=place('',48,choices,!options.results);
    if(marker)constraints.set(c.id,{...marker,anchor:{x,y}});
  }
  if (options.labels)model.nodes.forEach((node,i)=>{
    const p=nodes.get(node.id)!;
    const text='N'+(i+1),width=text.length*6.4+4;
    const choices=[-13,14,-30,31].flatMap(d=>[
      {x:p.x+width/2+11,y:p.y+d},{x:p.x-width/2-11,y:p.y+d},
    ]);
    const number=place(text,width,choices);
    if (number) numbers.set(node.id,number);
  });
  model.beams.forEach((beam,i)=>{
    const {a,b}=beams.get(beam.id)!;
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2,length=Math.hypot(b.x-a.x,b.y-a.y);
    const id='B'+(i+1),caption=id+' · '+beam.profile+' · '+display(model,length/view.scale,'length');
    captions.set(beam.id,caption);
    if(!options.labels||length<50)return;
    const width=caption.length*6.4+16;
    const choices=[.5,.36,.64].flatMap(t=>[-17,17].map(offset=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t+offset})));
    const full=!options.results&&length>width+40 ? place(caption,width,choices) : undefined;
    const label=full??place(id,32,[...choices,{x:x-26,y},{x:x+26,y},{x,y:y-36}]);
    if(label)names.set(beam.id,label);
  });
  return {names,peaks,constraints,captions,numbers,loadLabels,reactionLabels,positionLabel};
}
