import {useUnits} from './unit-context';
import {quantity,settingNumber} from './units';
import type {SpatialModel,Vec3} from './spatial-model';
import type {SpatialResult} from './spatial-analysis';
import type {CanvasSize,ScreenPoint} from './spatial-projection';
import {supportLabels} from './spatial-labels';

export type Project3D=(point:Vec3)=>ScreenPoint;
const axes=['x','y','z'] as const;
const origin={x:0,y:0,z:0};
const unitAxes={x:{x:1,y:0,z:0},y:{x:0,y:1,z:0},z:{x:0,y:0,z:1}};
const arrowBlue='var(--info)',appliedLoadRed='var(--applied-load)';
export const magnitude=(v:Vec3)=>Math.hypot(v.x,v.y,v.z);
export const addScaled=(a:Vec3,b:Vec3,k:number)=>({x:a.x+b.x*k,y:a.y+b.y*k,z:a.z+b.z*k});
function cross(a:Vec3,b:Vec3){return {x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x};}
const unit=(a:Vec3)=>addScaled(origin,a,1/(magnitude(a)||1));
function lerp(a:Vec3,b:Vec3,t:number){return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t};}
function arrowHead(tip:ScreenPoint,direction:ScreenPoint,color:string) {
  const scale=1/(Math.hypot(direction.x,direction.y)||1),ux=direction.x*scale,uy=direction.y*scale;
  const bx=tip.x-7*ux,by=tip.y-7*uy;
  return <polygon fill={color} stroke="none" points={`${tip.x},${tip.y} ${bx-3*uy},${by+3*ux} ${bx+3*uy},${by-3*ux}`}/>;
}
type ArrowProps={project:Project3D;position:Vec3;vector:Vec3;text?:string;color:string;reaction?:boolean;pixels?:number;labelShift?:number};

/** Orthographic world-to-screen scale stays the same for all three axes. */
function projectionScale(project:Project3D){
  const o=project(origin);
  const scales=axes.map(axis=>{const p=project(unitAxes[axis]);return (p.x-o.x)**2+(p.y-o.y)**2;});
  return Math.sqrt((scales[0]+scales[1]+scales[2])/2)||1;
}
function facesViewer(project:Project3D,vector:Vec3){
  const o=project(origin),p=axes.map(axis=>project(unitAxes[axis]));
  const tangent={x:p[0].x-o.x,y:p[1].x-o.x,z:p[2].x-o.x};
  const up={x:o.y-p[0].y,y:o.y-p[1].y,z:o.y-p[2].y};
  const toward=cross(tangent,up);
  return toward.x*vector.x+toward.y*vector.y+toward.z*vector.z>0;
}
function arrowEnds({project,position,vector,reaction,pixels=40}:ArrowProps){
  const o=project(position),end=project(addScaled(position,unit(vector),pixels/projectionScale(project)));
  const direction={x:end.x-o.x,y:end.y-o.y};
  const tail=reaction?o:{x:o.x-direction.x,y:o.y-direction.y};
  const tip=reaction?end:o;
  return {o,direction,tip,tail};
}
export function ForceArrow(props:ArrowProps){
  const {color,text,reaction,labelShift=0}=props;
  const {o,direction,tip,tail}=arrowEnds(props);
  if(magnitude(props.vector)===0)return null;
  const edge=reaction?tip:tail,side=direction.x*(reaction?1:-1)<0?-1:1;
  return <g pointerEvents="none">
    {Math.hypot(direction.x,direction.y)<3?
      <g><circle cx={o.x} cy={o.y} r="4.7" fill="var(--surface)" stroke={color} strokeWidth="1.5"/>
        {facesViewer(props.project,props.vector)?<circle cx={o.x} cy={o.y} r="1.7" fill={color}/>:
          <path d={`M${o.x-2.6} ${o.y-2.6}l5.2 5.2m0 -5.2l-5.2 5.2`} stroke={color} strokeWidth="1.2"/>}</g>:
      <><path d={`M${tail.x} ${tail.y} L${tip.x} ${tip.y}`} fill="none" stroke={color} strokeWidth="1.8"/>{arrowHead(tip,direction,color)}</>}
    {text&&<text className="sr-svg-value" style={{fill:color}} x={edge.x+side*5} y={edge.y-4+labelShift} textAnchor={side<0?'end':'start'}>{text}</text>}
  </g>;
}
export function MomentArrow({project,position,vector,text,color,labelShift=0,pixels=20}:ArrowProps){
  if(magnitude(vector)===0)return null;
  const n=unit(vector),u=unit(cross(Math.abs(n.z)<.85?unitAxes.z:unitAxes.x,n)),v=cross(n,u);
  const scale=pixels/projectionScale(project);
  const points=Array.from({length:25},(_,i)=>{
    const angle=-Math.PI*.42+i/24*Math.PI*1.63;
    return project(addScaled(addScaled(position,u,scale*Math.cos(angle)),v,scale*Math.sin(angle)));
  });
  const tip=points[24],before=points[22];
  const label=points.reduce((a,b)=>a.y<b.y?a:b);
  return <g pointerEvents="none"><polyline points={points.map(p=>p.x+','+p.y).join(' ')} stroke={color} strokeWidth="1.7" fill="none"/>
    {arrowHead(tip,{x:tip.x-before.x,y:tip.y-before.y},color)}
    {text&&<text className="sr-svg-value" style={{fill:color}} x={label.x+5} y={label.y-5+labelShift}>{text}</text>}
  </g>;
}

export function SpatialStationAxes({project,position,member,showAxes}:{
  project:Project3D;position:Vec3;member:SpatialResult['members'][number];showAxes:boolean;
}){
  const o=project(position),scale=25/projectionScale(project);
  const directions=[{key:'x',axis:member.localX,color:'light-dark(#a86046, #ffa38b)'},{key:'y',axis:member.localY,color:'light-dark(#3a8050, #95d39a)'},{key:'z',axis:member.localZ,color:'light-dark(#4774a6, #8dcaff)'}];
  return <g pointerEvents="none" aria-label={'Inspection station on '+member.id}>
    {showAxes&&directions.map(({key,axis,color})=>{
      const end=project(addScaled(position,axis,scale)),d={x:end.x-o.x,y:end.y-o.y};
      if(Math.hypot(d.x,d.y)<3)return null;
      return <g key={key}><path d={`M${o.x} ${o.y}L${end.x} ${end.y}`} fill="none" stroke={color} strokeWidth="1.4"/>
        {arrowHead(end,d,color)}<text className="sr-svg-value" x={end.x+(d.x<0?-3:3)} y={end.y-2} textAnchor={d.x<0?'end':'start'} style={{fill:color}}>{key}</text></g>;
    })}
    <circle cx={o.x} cy={o.y} r="4" fill="var(--surface)" stroke="var(--muted)" strokeWidth="2"/>
  </g>;
}

export function SpatialLoadOverlay({model,project,labels=true}:{model:SpatialModel;project:Project3D;labels?:boolean}){
  const units=useUnits(),nodes=new Map(model.nodes.map(n=>[n.id,n])),members=new Map(model.members.map(m=>[m.id,m]));
  return <g pointerEvents="none" aria-label="Applied 3D loads">{(model.loads??[]).map(load=>{
    const member=load.target==='member'?members.get(load.targetId):undefined;
    const a=nodes.get(member?.a??load.targetId),b=member?nodes.get(member.b):a;
    if(!a||!b||magnitude(load.vector)===0)return null;
    const q=quantity(units,load.kind==='distributed'?'distributed':load.kind==='moment'?'moment':'force');
    const text=labels?load.id+' · '+settingNumber(magnitude(load.vector)/q.factor,units,false)+' '+q.unit:undefined;
    const props={project,position:member?lerp(a,b,load.t):a,vector:load.vector,color:appliedLoadRed,text};
    if(load.kind==='moment')return <MomentArrow key={load.id} {...props}/>;
    if(load.kind==='distributed'){
      const distribution={...props,pixels:30};
      const stations=[0,.167,.333,.5,.667,.833,1];
      const first=arrowEnds({...distribution,position:a}).tail,last=arrowEnds({...distribution,position:b}).tail;
      return <g key={load.id}><title>{load.id} · uniform load on {load.targetId}</title>
        <line x1={first.x} y1={first.y} x2={last.x} y2={last.y} stroke={appliedLoadRed} opacity=".8"/>
        {stations.map(t=><ForceArrow key={t} {...distribution} position={lerp(a,b,t)} text={t===.5?text:undefined}/>)}
      </g>;
    }
    return <ForceArrow key={load.id} {...props}/>;
  })}</g>;
}

type ReactionProps={
  model:SpatialModel;
  result:SpatialResult;
  project:Project3D;
  labels:boolean;
  viewport:CanvasSize;
  selected?:string;
};

export function SpatialReactionOverlay({model,result,project,labels,viewport,selected}:ReactionProps) {
  const units=useUnits(),nodes=new Map(model.nodes.map(node=>[node.id,node]));
  const f=quantity(units,'force'),m=quantity(units,'moment');
  const maxForce=Math.max(0,...result.reactions.map(r=>magnitude(r.force)));
  const maxMoment=Math.max(0,...result.reactions.map(r=>magnitude(r.moment)));
  const compact=viewport.width<660||viewport.height<380;
  const supports=result.reactions.flatMap(r=>{
    const position=nodes.get(r.id);
    if (!position || !(magnitude(r.force)||magnitude(r.moment))) return [];
    const screen=project(position);
    const id=r.id.length>9?r.id.slice(0,8)+'…':r.id;
    const rows=axes.map(axis=>({
      axis,
      force:settingNumber(r.force[axis]/f.factor,units,false),
      moment:settingNumber(r.moment[axis]/m.factor,units,false),
    }));
    const totals=[
      '|R| '+settingNumber(magnitude(r.force)/f.factor,units,false)+' '+f.unit,
      '|M| '+settingNumber(magnitude(r.moment)/m.factor,units,false)+' '+m.unit,
    ];
    const nameWidth=Math.max(30,7*id.length+13);
    const forceWidth=6.7*Math.max(f.unit.length+4,...rows.map(row=>row.force.length))+10;
    const momentWidth=6.7*Math.max(m.unit.length+4,...rows.map(row=>row.moment.length))+10;
    const width=Math.ceil(nameWidth+forceWidth+momentWidth+10);
    const compactWidth=nameWidth+Math.ceil(6.5*Math.max(...totals.map(t=>t.length)))+9;
    return [{...screen,id:r.id,r,displayName:id,position,rows,totals,nameWidth,forceWidth,width,compactWidth}];
  });
  const focus=selected??supports.find(s=>magnitude(s.r.force)===maxForce)?.id;
  const boxes=labels?supportLabels(viewport,supports,model.nodes.map(project),focus):null;
  return <g pointerEvents="none" aria-label="3D support reactions">
    {supports.map(({r,position})=><g key={r.id} opacity={compact&&focus!==r.id ? .68 : 1}>
      {axes.map((axis,index)=>{
        const force=r.force[axis],moment=r.moment[axis];
        return <g key={axis}>
          {Math.abs(force)>maxForce*1e-10&&<ForceArrow project={project} position={position}
            vector={{...origin,[axis]:force}} color={arrowBlue} reaction pixels={compact?24:40}/>}
          {Math.abs(moment)>maxMoment*1e-10&&<MomentArrow project={project} position={position}
            vector={{...origin,[axis]:moment}} color={arrowBlue} pixels={compact?10+index*3:15+index*4}/>}
        </g>;
      })}
    </g>)}
    {boxes&&supports.map(s=>{
      const box=boxes.get(s.id);
      if(!box)return null;
      const {x,y,width,height}=box;
      const edgeX=Math.max(x,Math.min(x+width,s.x)),edgeY=Math.max(y,Math.min(y+height,s.y));
      const forceX=s.nameWidth+s.forceWidth;
      return <g key={s.id} className="sr-reaction" data-support={s.id}>
        <title>{s.id+' · '+s.rows.map(row=>'R'+row.axis+' '+row.force+' '+f.unit+' · M'+row.axis+' '+row.moment+' '+m.unit).join(' · ')}</title>
        <line x1={s.x} y1={s.y} x2={edgeX} y2={edgeY} stroke="var(--info)" strokeDasharray="3 3"/>
        <g transform={`translate(${x} ${y})`}>
          <rect width={width} height={height} rx="6" fill="var(--surface)" fillOpacity=".97"
            stroke={selected===s.id?'var(--accent)':'var(--line)'}/>
          <text x="8" y={box.compact?25:16} className="sr-reaction-id">{s.displayName}</text>
          {box.compact?s.totals.map((line,i)=><text key={line} x={s.nameWidth} y={17+15*i}>{line}</text>):<>
            <g textAnchor="end" className="sr-reaction-units">
              <text x={forceX} y="16">R ({f.unit})</text>
              <text x={width-8} y="16">M ({m.unit})</text>
            </g>
            <line x1="7" x2={width-7} y1="23" y2="23" stroke="var(--line)"/>
            {s.rows.map((row,i)=><g key={row.axis} transform={`translate(0 ${38+i*16})`}>
              <text x="9">{row.axis.toUpperCase()}</text>
              <text x={forceX} textAnchor="end">{row.force}</text>
              <text x={width-8} textAnchor="end">{row.moment}</text>
            </g>)}
          </>}
        </g>
      </g>;
    })}
  </g>;
}
