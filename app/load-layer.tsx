import type {Result} from './solver';
import {display,formatNumber} from './units';
import type {Model} from './model';
import type {Point} from './cad';
import {loadCaption} from './planar-labels';
import type {Label, PositionLabel, Reactions} from './planar-labels';

type LoadProps = {
  model:Model;
  screen:(p:Point)=>Point;
  reachedStep?:number;
  factors?:Record<string,number>;
  labels?:Map<string,Label>;
  color?:string;
  selected?:string;
  positionLabel?:PositionLabel;
  onSelect:(id:string,e:React.MouseEvent)=>void;
  onDrag:(id:string,e:React.PointerEvent)=>void;
  onEdit:(id:string,kind:'load'|'position',e:React.MouseEvent)=>void;
};

export default function LoadLayer({
  model,screen,reachedStep,factors,labels,selected,positionLabel,
  onSelect,onDrag,onEdit,color='var(--applied-load)',
}:LoadProps) {
  const members=new Map(model.beams.map(b=>[b.id,b]));
  const nodes=new Map(model.nodes.map(n=>[n.id,n]));
  return <g>{model.loads.map((load,i)=>{
    const beam=members.get(load.beam)!;
    const start=nodes.get(beam.a)!,end=nodes.get(beam.b)!;
    const a=screen(start),b=screen(end);
    const at=(t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
    const p=at(load.t),active=selected===load.id;
    const mag=Math.hypot(load.fx,load.fy);
    const dx=mag?load.fx/mag:0,dy=mag?-load.fy/mag:1;
    const caption=loadCaption(model,load,factors,reachedStep);
    const label=labels?.get(load.id);
    const excluded=reachedStep!==undefined && factors?.[load.case]===0;
    const edit=(kind:'load'|'position')=>(e:React.MouseEvent)=>{
      e.stopPropagation();
      onEdit(load.id,kind,e);
    };
    return <g className={'load '+(active?'selected':'')} data-load={load.id} key={load.id}
      onClick={e=>onSelect(load.id,e)} onPointerDown={e=>onDrag(load.id,e)}>
      <title>{'L'+(i+1)+' · '+caption.title+' · Drag along member or double-click the value to edit'}</title>
      {active&&<circle cx={p.x} cy={p.y} r="14" fill="color-mix(in srgb, var(--applied-load) 15%, transparent)" stroke={color} strokeDasharray="3 3"/>}
      <g opacity={excluded ? .32 : 1}>
        {load.type==='moment'?(
          <path d={`M${p.x-17},${p.y+7} A20 20 0 1 ${load.m>=0?0:1} ${p.x+17},${p.y+7}`} fill="none" stroke={color} strokeWidth="2" markerEnd="url(#forceArrow)"/>
        ):load.type==='force'?<>
          <line x1={p.x-dx*52} y1={p.y-dy*52} x2={p.x} y2={p.y} stroke="transparent" strokeWidth="20"/>
          <line x1={p.x-dx*52} y1={p.y-dy*52} x2={p.x} y2={p.y} stroke={color} strokeWidth="2" markerEnd="url(#forceArrow)"/>
        </>:<>
          {Array.from({length:9},(_,j)=>{
            const r=at(j/8);
            return <line key={j} x1={r.x-dx*40} y1={r.y-dy*40} x2={r.x} y2={r.y} stroke={color} strokeWidth="1.5" markerEnd="url(#forceArrow)"/>;
          })}
          <line x1={a.x-dx*40} y1={a.y-dy*40} x2={b.x-dx*40} y2={b.y-dy*40} stroke={color} strokeWidth="1.5"/>
        </>}
      </g>
      <text x={label?.x??p.x-dx*52+8} y={label?label.y+4:p.y-dy*52-9}
        className="load-label" textAnchor={label?'middle':'start'} style={{fill:color}}
        onClick={e=>e.stopPropagation()} onDoubleClick={edit('load')}>{label?.text??caption.title}</text>
      {active&&positionLabel&&
        <g className="load-position" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} onDoubleClick={edit('position')}>
          <path d={positionLabel.path} fill="none" stroke={color} strokeWidth="1"/>
          <text x={positionLabel.x} y={positionLabel.y+4} className="load-label" style={{fill:color}} textAnchor="middle">
            {positionLabel.text}
          </text>
          <title>Position dimension · Double-click to edit</title>
        </g>}
    </g>;
  })}</g>;
}

type ReactionProps = {
  model:Model;
  result:Result;
  screen:(node:Point)=>Point;
  width:number;
  reachedStep?:number;
  labels?:Map<string,Reactions>;
};

export function ReactionLayer({model,result,screen,width,reachedStep,labels}:ReactionProps) {
  const step=reachedStep===undefined?'':' · '+formatNumber(reachedStep*100,6)+'% load';
  const nodes=new Map(model.nodes.map(n=>[n.id,n]));
  return <g pointerEvents="none">{result.reactions.map(r=>{
    const p=screen(nodes.get(r.node)!);
    const positions=labels?.get(r.node);
    return <g key={r.node}>
      {(['fx','fy','m'] as const).map(axis=>{
        const value=r[axis];
        if (Math.abs(value)<=1e-9) return null;
        const label=positions?.[axis];
        const prefix={fx:'Rx',fy:'Ry',m:'M'}[axis];
        const dx=axis==='fx'?Math.sign(value)*42:0;
        const dy=axis==='fy'?-Math.sign(value)*42:axis==='m'?32:0;
        const right=p.x>width/2;
        return <g key={axis}>
          {axis!=='m'&&<line x1={p.x} y1={p.y} x2={p.x+dx} y2={p.y+dy} stroke="var(--info)" strokeWidth="2" markerEnd="url(#reactionArrow)"/>}
          <text x={label?.x??p.x+dx+(right?-8:8)} y={label?label.y+4:p.y+dy-8}
            textAnchor={label?'middle':right?'end':'start'} className="reaction-label">
            {label?.text??prefix+' '+display(model,value,axis==='m'?'moment':'force')+step}
          </text>
        </g>;
      })}
    </g>;
  })}</g>;
}
