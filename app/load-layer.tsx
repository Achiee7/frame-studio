import type {Result} from './solver';
import {display,formatNumber} from './units';
import type {Model} from './model';
import type {Point} from './cad';
const f=(v:number)=>+v.toFixed(3);
export default function LoadLayer({model:m,reachedStep,factors,screen,selected,showPositions,onSelect,onDrag,onEdit,color='var(--applied-load)'}:{reachedStep?:number;factors?:Record<string,number>;color?:string;model:Model;screen:(p:Point)=>Point;selected?:string;showPositions:boolean;onSelect:(id:string,e:React.MouseEvent)=>void;onDrag:(id:string,e:React.PointerEvent)=>void;onEdit:(id:string,kind:'load'|'position',e:React.MouseEvent)=>void}){
 return <g>{m.loads.map((l,i)=>{const b=m.beams.find(b=>b.id===l.beam)!,a=m.nodes.find(n=>n.id===b.a)!,z=m.nodes.find(n=>n.id===b.b)!,p=screen({x:a.x+(z.x-a.x)*l.t,y:a.y+(z.y-a.y)*l.t}),mag=Math.hypot(l.fx,l.fy),dx=mag?l.fx/mag:0,dy=mag?-l.fy/mag:1,len=52,label={x:p.x-dx*len+8,y:p.y-dy*len-9},active=selected===l.id,L=Math.hypot(z.x-a.x,z.y-a.y),s=screen(l.position?.from==='end'?z:a),nx=-(screen(z).y-screen(a).y)/(L||1),ny=(screen(z).x-screen(a).x)/(L||1),N=Math.hypot(nx,ny)||1,ox=nx/N*28,oy=ny/N*28;
 const loadText=(value:number,kind:'moment'|'force'|'distributed')=>{
   const entered=display(m,value,kind);
   if(reachedStep===undefined)return entered;
   const applied=value*(factors?.[l.case]??0)*reachedStep;
   return entered+' entered · '+display(m,applied,kind)+' applied';
 };
 return <g className={'load '+(active?'selected':'')} data-load={l.id} key={l.id} onClick={e=>onSelect(l.id,e)} onPointerDown={e=>onDrag(l.id,e)}><title>{`L${i+1} · drag along member; double-click value to edit`}</title>{active&&<circle cx={p.x} cy={p.y} r="14" fill="color-mix(in srgb, var(--applied-load) 15%, transparent)" stroke={color} strokeDasharray="3 3"/>}
 {l.type==='moment'?<><path d={`M${p.x-17},${p.y+7} A20 20 0 1 ${l.m>=0?0:1} ${p.x+17},${p.y+7}`} fill="none" stroke={color} strokeWidth="2" markerEnd="url(#forceArrow)"/><text x={p.x+24} y={p.y-15} className="load-label" style={{fill:color}} onClick={e=>e.stopPropagation()} onDoubleClick={e=>{e.stopPropagation();onEdit(l.id,'load',e);}}>{loadText(l.m,'moment')}</text></>:l.type==='force'?<><line x1={p.x-dx*len} y1={p.y-dy*len} x2={p.x} y2={p.y} stroke="transparent" strokeWidth="20"/><line x1={p.x-dx*len} y1={p.y-dy*len} x2={p.x} y2={p.y} stroke={color} strokeWidth="2" markerEnd="url(#forceArrow)"/><text x={label.x} y={label.y} className="load-label" style={{fill:color}} onClick={e=>e.stopPropagation()} onDoubleClick={e=>{e.stopPropagation();onEdit(l.id,'load',e);}}>{loadText(mag,'force')}</text></>:<>{Array.from({length:9},(_,j)=>{const r=screen({x:a.x+(z.x-a.x)*j/8,y:a.y+(z.y-a.y)*j/8});return <line key={j} x1={r.x-dx*40} y1={r.y-dy*40} x2={r.x} y2={r.y} stroke={color} strokeWidth="1.5" markerEnd="url(#forceArrow)"/>;})}<line x1={screen(a).x-dx*40} y1={screen(a).y-dy*40} x2={screen(z).x-dx*40} y2={screen(z).y-dy*40} stroke={color} strokeWidth="1.5"/><text x={screen(a).x+(screen(z).x-screen(a).x)*.2-dx*45+8} y={screen(a).y+(screen(z).y-screen(a).y)*.2-dy*45-8} className="load-label" style={{fill:color}} onClick={e=>e.stopPropagation()} onDoubleClick={e=>{e.stopPropagation();onEdit(l.id,'load',e);}}>{loadText(mag,'distributed')}</text></>}
 {active&&showPositions&&!l.attachment&&l.type!=='distributed'&&<g className="load-position" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} onDoubleClick={e=>{e.stopPropagation();onEdit(l.id,'position',e);}}><path d={`M${s.x} ${s.y} l${ox*1.2} ${oy*1.2} M${p.x} ${p.y} l${ox*1.2} ${oy*1.2} M${s.x+ox} ${s.y+oy} L${p.x+ox} ${p.y+oy}`} fill="none" stroke={color} strokeWidth="1"/><text x={(s.x+p.x)/2+ox+5} y={(s.y+p.y)/2+oy-6} className="load-label" style={{fill:color}}>{display(m,l.position?.distance??l.t*L,'length')}</text><title>Position dimension · double-click to edit</title></g>}
 </g>;
 })}</g>;
}

export function ReactionLayer({model,result,screen,width,reachedStep}:{
 model:Model;result:Result;screen:(node:Point)=>Point;width:number;reachedStep?:number;
}){
 const step=reachedStep===undefined?'':' · '+formatNumber(reachedStep*100,6)+'% load';
 return <g pointerEvents="none">{result.reactions.map(r=>{
   const p=screen(model.nodes.find(n=>n.id===r.node)!);
   const right=p.x>width/2;
   return <g key={r.node}>
     {Math.abs(r.fx)>1e-9&&<>
       <line x1={p.x} y1={p.y} x2={p.x+Math.sign(r.fx)*42} y2={p.y} stroke="var(--info)" strokeWidth="2" markerEnd="url(#reactionArrow)"/>
       <text x={p.x+(r.fx>=0?46:-46)} y={p.y+16} textAnchor={r.fx>=0?'start':'end'} className="reaction-label">Rx {display(model,r.fx,'force')}{step}</text>
     </>}
     {Math.abs(r.fy)>1e-9&&<>
       <line x1={p.x} y1={p.y} x2={p.x} y2={p.y-Math.sign(r.fy)*42} stroke="var(--info)" strokeWidth="2" markerEnd="url(#reactionArrow)"/>
       <text x={p.x+(right?-8:8)} y={right?p.y+(r.fy>0?-16:44):p.y-Math.sign(r.fy)*48} textAnchor={right?'end':'start'} className="reaction-label">Ry {display(model,r.fy,'force')}{step}</text>
     </>}
     {Math.abs(r.m)>1e-9&&<text x={p.x+18} y={p.y+36} className="reaction-label">M {display(model,r.m,'moment')}{step}</text>}
   </g>;
 })}</g>;
}
