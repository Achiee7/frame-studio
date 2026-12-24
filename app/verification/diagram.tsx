import {useLayoutEffect, useRef, useState} from 'react';
import {RotateCcw, RotateCw, Scan} from 'lucide-react';
import {SupportGlyph} from '../support-symbol';
import {formatNumber} from '../units';
import {drawing, fibrePath, initialView, length, projection} from './drawing';
import type {Action, Drawing, View} from './drawing';
import type {BenchmarkModel, FibreCycle} from './checks';
import './diagram.css';

type Point = {x: number; y: number};
type Project = ReturnType<typeof projection>;
const position = (p: Point) => 'translate('+p.x+' '+p.y+')';
const angle = (a: Point, b: Point) => Math.atan2(b.y-a.y, b.x-a.x)*180/Math.PI;
const force = 'var(--force)';
const origin = {x: 0, y: 0, z: 0};
const axes = [{x: 1,y: 0,z: 0},{x: 0,y: 1,z: 0},{x: 0,y: 0,z: 1}];

function actionText({kind, vector}: Action) {
  return formatNumber(length(origin, vector)).replaceAll('.', '\u202f') + (kind === 'moment' ? ' kN·m' : kind === 'distributed' ? ' kN/m' : ' kN');
}

function Arrow({from, to, mini}: {from: Point; to: Point; mini: boolean}) {
  const size = mini ? 4 : 7;
  return <g transform={position(to)+' rotate('+angle(from,to)+')'} fill={force}>
    <path d={'M-'+Math.hypot(to.x-from.x,to.y-from.y)+' 0 H-2'} stroke={force} strokeWidth={mini ? 1.4 : 2}/>
    <path d={'M0 0 L-'+size+' -'+size/2+' v'+size+' Z'}/>
  </g>;
}

function ActionSymbol({load, project, mini, label}: {load: Action; project: Project; mini: boolean; label: boolean}) {
  const {kind, vector, member, position: at} = load;
  const p = project(at), size = mini ? 10 : 36;
  if (kind === 'distributed' && member) {
    const a = project(member.a), b = project(member.b);
    const count = mini ? 4 : 8;
    return <g>
      <line x1={a.x} y1={a.y-size} x2={b.x} y2={b.y-size} stroke={force} strokeWidth={1.4}/>
      {Array.from({length: count+1}, (_,i) => {
        const x = a.x+(b.x-a.x)*i/count, y = a.y+(b.y-a.y)*i/count;
        return <Arrow key={i} from={{x, y: y-size}} to={{x, y: y-(mini ? 2 : 5)}} mini={mini}/>;
      })}
      {label && <text x={(a.x+b.x)/2} y={(a.y+b.y)/2-size-12} fill={force}>{actionText(load)}</text>}
    </g>;
  }
  if (kind === 'moment') {
    // Trace the positive right-hand arc in XY or YZ, leaving room below for supports.
    const o = project(origin);
    const radius = (mini ? 6 : 22)/Math.max(...axes.map(v => Math.hypot(project(v).x-o.x,project(v).y-o.y)));
    const arc = Array.from({length: 33}, (_,i) => {
      const t = (i/32*1.25-0.125)*Math.PI*Math.sign(vector.x || vector.z);
      const u = radius*Math.cos(t), v = radius*Math.sin(t);
      return project({x:at.x+(vector.x ? 0 : u), y:at.y+(vector.x ? u : v), z:at.z+(vector.x ? v : 0)});
    });
    return <g>
      <polyline points={arc.map(q => q.x+','+q.y).join(' ')} stroke={force} strokeWidth={mini ? 1 : 1.8} fill="none"/>
      <Arrow from={arc[29]} to={arc[32]} mini={mini}/>
      {label && <text x={p.x} y={p.y-34} fill={force}>{actionText(load)}</text>}
    </g>;
  }
  const v = project(vector), o = project(origin);
  const norm = Math.hypot(v.x-o.x, v.y-o.y) || 1;
  const shift = (d: number) => ({x: p.x+d*(v.x-o.x)/norm, y: p.y+d*(v.y-o.y)/norm});
  const gap = mini ? 2 : 6, outward = vector.x !== 0;
  const from = shift(outward ? gap : -size-gap), to = shift(outward ? size+gap : -gap);
  return <g>
    <Arrow from={from} to={to} mini={mini}/>
    {label && <text x={outward ? p.x : from.x} y={outward ? Math.min(p.y,to.y)-26 : from.y-12} fill={force}>{actionText(load)}</text>}
  </g>;
}

function Dimension({x1, x2, y, text}: {x1: number; x2: number; y: number; text: string}) {
  return <g>
    <path d={`M${x1} ${y}H${x2} M${x1-3} ${y+4}l6 -8 M${x2-3} ${y+4}l6 -8`} stroke="var(--muted)" strokeWidth={1}/>
    <text x={(x1+x2)/2} y={y} fill="var(--muted)">{text}</text>
  </g>;
}

function AxisKey({project}: {project: Project}) {
  const o = project(origin);
  const vectors = axes.map(p => ({x: project(p).x-o.x, y: project(p).y-o.y}));
  const k = 21/Math.max(...vectors.map(v => Math.hypot(v.x,v.y)));
  return <g>{vectors.map(({x,y},i) => <g key={i} fill={['var(--force)','var(--ok)','var(--info)'][i]}>
    <path d={`M0 0L${x*k} ${y*k}`} stroke="currentColor" strokeWidth="1.5"/>
    <text x={x*k*1.5} y={y*k*1.5}>{'XYZ'[i]}</text>
  </g>)}</g>;
}

function FrameGraphic({frame, view, width, height, mini}: {
  frame: Drawing; view: View; width: number; height: number; mini: boolean;
}) {
  const {nodes, members, loads, spatial} = frame;
  const project = projection(frame, view, width, height, mini);
  const simple = !spatial && members.length === 1;
  const four = members.length === 4;
  const cuts = simple ? [0,...loads.filter(l => l.kind === 'force').map(l => l.position.x).filter(x => x > 0 && x < nodes[1].x),nodes[1].x] : [];
  return <>
    {spatial && !mini && <g transform={`translate(39 ${members.length===3 ? 41 : height-39})`}><AxisKey project={project}/></g>}
    {members.map(m => {
      const a = project(m.a), b = project(m.b), degrees = angle(a,b);
      const isStrut = m.kind === 'strut';
      const span = Math.hypot(b.x-a.x,b.y-a.y);
      return <g key={m.id} transform={position(a)+' rotate('+degrees+')'}>
        <line x2={span} stroke={isStrut ? 'var(--actuator)' : 'var(--accent)'} strokeWidth={mini ? 2.4 : isStrut ? 4 : 6} strokeLinecap="round"/>
        {!mini && !simple && members.length !== 3 && <g transform={`translate(${span/2} ${spatial || four && m.a.support==='free' && degrees>0 ? 16 : -14})`}>
          <text fill="var(--muted)" transform={Math.abs(degrees)>90 ? 'rotate(180)' : ''}>
            {four ? m.label : formatNumber(length(m.a,m.b))+' m'}
          </text>
        </g>}
        {[m.releaseA,m.releaseB].map((released,i) => released &&
          <circle key={i} cx={i ? span-(mini ? 4 : 10) : mini ? 4 : 10} r={mini ? 2 : 5} stroke="var(--accent)" strokeWidth="1.8" fill="var(--surface)"/>)}
      </g>;
    })}
    {nodes.map(n => {
      const p = project(n);
      const member = members.find(m => m.a===n || m.b===n)!;
      const direction = angle(p,project(member.a===n ? member.b : member.a));
      const outer = four && n.support !== 'free';
      const atMoment = loads.some(l => l.kind==='moment' && length(l.position,n)<1e-8);
      const shift = atMoment ? 32 : n.support === 'fixed' ? 26 : 17;
      const below = n.support === 'free' && (members.length === 1 || n.id==='C' || spatial && members.length===2);
      return <g key={n.id} transform={position(p)}>
        {n.support !== 'free' && <g transform={`rotate(${n.support==='fixed' ? direction+90 : 0}) scale(${mini ? 0.26 : 0.78})`}>
          <SupportGlyph type={n.support}/>
        </g>}
        <circle r={mini ? 1.7 : 3.8} fill="var(--surface)" stroke="var(--ink)" strokeWidth={mini ? 1 : 1.6}/>
        {!mini && (!four || outer) && <text fill="var(--ink)"
          x={p.x < width/2 ? -shift : shift} y={below ? 16 : -10}>
          {n.id}
        </text>}
      </g>;
    })}
    {loads.map((l,i) => <ActionSymbol key={i} load={l} project={project} mini={mini} label={!mini && !four}/>)}
    {!mini && cuts.slice(1).map((x,i) => <Dimension key={i} x1={project({...origin,x:cuts[i]}).x}
      x2={project({...origin,x}).x} y={height-15} text={formatNumber(x-cuts[i])+' m'}/>)}
    {!mini && spatial && members[0].roll !== 0 && <RollAxes project={project} member={members[0]}/>}
  </>;
}

function RollAxes({project, member}: {project: Project; member: Drawing['members'][number]}) {
  const t = member.roll*Math.PI/180, c = Math.cos(t), s = Math.sin(t);
  const centre = project({...member.b, x: (member.a.x+member.b.x)/2});
  const o = project(origin), factor = 34/Math.max(...axes.map(v => Math.hypot(project(v).x-o.x,project(v).y-o.y)));
  return <g transform={position(centre)}>
    {[{x:0,y:c,z:s},{x:0,y:-s,z:c}].map((axis,i) => {
      const p = project(axis), x = (p.x-o.x)*factor, y = (p.y-o.y)*factor;
      return <g key={i}>
        <line x2={x} y2={y} stroke="var(--gas)" strokeWidth={2}/>
        <text x={x*1.3} y={y*1.3} fill="var(--gas)">{i ? 'z′' : 'y′'}</text>
      </g>;
    })}
  </g>;
}

function FibreGraphic({cycle, width, height, mini}: {cycle: FibreCycle; width: number; height: number; mini: boolean}) {
  const path = fibrePath(cycle), margin = mini ? 7 : 33;
  const x = (i: number) => margin+path[i].strain/cycle.strain*(width-2*margin);
  const y = (i: number) => height/2-path[i].stress/path[2].stress*(height/2-margin);
  return <>
    <path d={`M${margin} 8 V${height-6} M${margin-5} ${height/2}H${width-5}`} stroke="var(--muted)" fill="none"/>
    {[0,2].map(start => <polyline key={start} points={[start,start+1,start+2].map(i => x(i)+','+y(i)).join(' ')}
      stroke={start ? 'var(--actuator)' : 'var(--accent)'} strokeWidth={mini ? 1.7 : 2.5} fill="none"/>)}
    {!mini && <g fill="currentColor">
      {path.map((_,i) => <circle key={i} cx={x(i)} cy={y(i)} r={3}/>)}
      <text x={margin+4} y={14}>σ (MPa)</text>
      <text x={width-margin} y={height/2+14}>ε (%)</text>
      <text x={x(2)} y={y(2)-14} textAnchor="end">{formatNumber(path[2].stress)} MPa</text>
      <text x={margin} y={height-12} textAnchor="start">{formatNumber(path[4].stress)} MPa</text>
      <text x={x(2)} y={height/2-13}>{formatNumber(cycle.strain*100)}</text>
      <text x={margin-12} y={height/2}>0</text>
    </g>}
  </>;
}

export function Thumbnail({model}: {model: BenchmarkModel}) {
  const size = {width: 84, height: 44, mini: true};
  return <svg className="model-thumbnail model-graphic" viewBox="0 0 84 44" aria-hidden="true">
    {'strain' in model ? <FibreGraphic cycle={model} {...size}/> :
      <FrameGraphic frame={drawing(model)} view={initialView} {...size}/>}
  </svg>;
}

function describe(frame: Drawing) {
  const parts: string[] = [];
  for (const support of ['fixed','pinned','roller'] as const) {
    const ids = frame.nodes.filter(n => n.support===support).map(n => n.id);
    if (ids.length) parts.push(({fixed:'Fixed', pinned:'Pinned',roller:'Roller'})[support]+' '+ids.join(', '));
  }
  if (!parts.length) parts.push('No supports');
  for (const m of frame.members) {
    if (m.releaseA || m.releaseB) parts.push('Release at '+(m.releaseA ? m.a.id : m.b.id));
    if (m.roll) parts.push('Section roll '+m.roll+'°');
  }
  if (frame.members.length===3) parts.push('3 × '+formatNumber(length(frame.members[0].a,frame.members[0].b))+' m');
  if (frame.members.length===4) parts.push('Centre C');
  if (frame.loads.length>1) parts.push(...frame.loads.map(l => (l.kind==='moment' ? '↺ ' : l.vector.x ? '→ ' : '↓ ')+actionText(l)));
  return parts.join(' · ');
}

export function ModelView({models, name}: {models: BenchmarkModel[]; name: string}) {
  const [selected, setSelected] = useState(0);
  const [view,setView] = useState(initialView);
  const pointer = useRef<Point & View | null>(null);
  const box = useRef<HTMLElement>(null);
  const [width,setWidth] = useState(560);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(Math.max(252,e.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  const model = models[selected];
  const frame = 'strain' in model ? null : drawing(model);
  const orbit = frame?.spatial;
  const height = frame?.members.length === 4 ? 262 : orbit || frame && frame.members.length>1 ? 224 : 168;
  const caption = frame ? describe(frame) : 'Reference path from zero strain to peak strain and back';
  const description = frame?.loads.length===1 ? caption+' · '+actionText(frame.loads[0]) : caption;
  const rotate = (by: number) => setView({...view, yaw:view.yaw+by});
  return <figure className="model-view" ref={box}>
    <div className="model-toolbar">
      <strong>{frame ? orbit ? '3D model' : '2D model' : 'Fibre response'}</strong>
      {models.length>1 && <div role="group" aria-label="Test load">
        {models.map((_,i) => <button key={i} aria-pressed={i===selected} onClick={() => setSelected(i)}>{i ? 'Above limit' : 'Below limit'}</button>)}
      </div>}
      {orbit && <div role="group" aria-label="3D view">
        <span>Drag to orbit</span>
        <button title="Rotate left" aria-label="Rotate left" onClick={() => rotate(-Math.PI/6)}><RotateCcw size={14}/></button>
        <button title="Reset view" aria-label="Reset view" onClick={() => setView(initialView)}><Scan size={15}/></button>
        <button title="Rotate right" aria-label="Rotate right" onClick={() => rotate(Math.PI/6)}><RotateCw size={14}/></button>
      </div>}
    </div>
    <svg viewBox={`0 0 ${width} ${height}`} className="model-graphic" data-orbit={!!orbit} role="img" aria-label={name+' · '+description}
      onPointerDown={e => {
        if (!orbit || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        pointer.current = {x:e.clientX, y:e.clientY, ...view};
      }}
      onPointerMove={e => {
        const start = pointer.current;
        if (start && e.currentTarget.hasPointerCapture(e.pointerId)) setView({
          yaw:start.yaw+(e.clientX-start.x)*0.012, pitch:Math.max(0.08,Math.min(1.35,start.pitch+(e.clientY-start.y)*0.01)),
        });
      }}
      onLostPointerCapture={() => pointer.current=null}>
      {'strain' in model ? <FibreGraphic cycle={model} width={width} height={height} mini={false}/> :
        <FrameGraphic frame={frame!} view={view} width={width} height={height} mini={false}/>}
    </svg>
    <figcaption>{frame ? caption : <><b>Loading</b> · <b>Unloading</b> · Reference path</>}</figcaption>
  </figure>;
}
