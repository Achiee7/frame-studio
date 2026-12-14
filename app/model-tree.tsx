import {useMemo} from 'react';
import {ArrowDown, GitBranch, MoveUpRight, RotateCcw, X} from 'lucide-react';
import type {Model} from './model';
import type {Picked} from './selection';
import {SupportGlyph} from './support-symbol';
import {display} from './units';

type Props = {
  model: Model;
  selected: Picked[];
  onSelect: (picked: Picked, add: boolean, cursor?:{x:number;y:number}) => void;
  onClose: () => void;
};

type TreeItem = {
  picked: Picked;
  name: string;
  keywords: string;
  support?: Model['nodes'][number]['support'];
  moment?: boolean;
  details?: string;
};

// Use the same numbering and names in the tree and in search. Member numbering
// follows model order, even when segments of one family are interleaved.
function treeRows(model:Model) {
  const members=new Map<string,TreeItem[]>();
  const numbers=new Map<string,number>();
  model.beams.forEach((beam,i)=>{
    const group=members.get(beam.family)??[];
    group.push({
      picked:{type:'beam',id:beam.id},
      name:'B'+(i+1)+' · '+beam.profile,
      keywords:beam.kind+' member',
    });
    members.set(beam.family,group);
    numbers.set(beam.id,i+1);
  });
  const nodes=model.nodes.map((node,i):TreeItem=>({
    picked:{type:'node',id:node.id},
    name:'N'+(i+1)+' · '+node.support,
    keywords:'joint node support',
    support:node.support,
  }));
  const loads=model.loads.map((load,i):TreeItem=>{
    const moment=load.type==='moment',distributed=load.type==='distributed';
    const name=moment?'Moment':distributed?'Distributed load':'Point force';
    const value=moment?load.m:Math.hypot(load.fx,load.fy);
    const units=moment?'moment':distributed?'distributed':'force';
    return {
      picked:{type:'load',id:load.id},moment,
      name:'L'+(i+1)+' · '+name,
      details:display(model,value,units)+' · B'+numbers.get(load.beam),
      keywords:'load',
    };
  });
  return {members,nodes,loads};
}

export function treeCommands(model:Model,select:(picked:Picked)=>void) {
  const {members,nodes,loads}=treeRows(model);
  return [...Array.from(members.values()).flat(),...nodes,...loads].map(row=>({
    name:row.name,keywords:[row.keywords,row.details].join(' '),action:()=>select(row.picked),
  }));
}

export default function ModelTree({model,selected,onSelect,onClose}:Props) {
  const {members,nodes,loads}=useMemo(()=>treeRows(model),[model]);
  const active=new Set(selected.map(item=>item.type+':'+item.id));
  function row({picked,name,keywords,support,moment,details}:TreeItem) {
    const Icon=moment?RotateCcw:picked.type==='load'?ArrowDown:MoveUpRight;
    const pressed=active.has(picked.type+':'+picked.id);
    return <button key={picked.id} className={pressed?'active':''} aria-pressed={pressed}
      aria-label={name} data-keywords={keywords}
      onClick={e=>onSelect(picked,e.shiftKey||e.ctrlKey||e.metaKey,e.ctrlKey||e.metaKey?{x:e.clientX,y:e.clientY}:undefined)}>
      {support?<svg width="25" height="29" viewBox="-20 -3 40 45" aria-hidden="true"><SupportGlyph type={support}/></svg>
        :<Icon size={picked.type==='beam'?14:13}/>}
      <span>{name}{details&&<small>{details}</small>}</span>
    </button>;
  }
  return <aside data-sketch-surface="tree" className="model-tree-panel" aria-label="Model tree">
    <header><b><GitBranch size={15}/> Model tree</b><button aria-label="Collapse model tree" onClick={onClose}><X size={15}/></button></header>
    <details className="tree-root" open>
      <summary>Components <small>{model.beams.length+nodes.length}</small></summary>
      <details open>
        <summary>Members <small>{model.beams.length} {model.beams.length===1?'segment':'segments'}</small></summary>
        {Array.from(members,([family,items],i)=><details key={family} open>
          <summary>Beam {i+1}</summary>
          {items.map(row)}
        </details>)}
      </details>
      <details>
        <summary>Joints &amp; supports <small>{nodes.length}</small></summary>
        {nodes.map(row)}
      </details>
    </details>
    <details className="tree-root" open>
      <summary>Forces <small>{loads.length}</small></summary>
      {loads.map(row)}
      {loads.length===0&&<small className="model-tree-empty">No applied loads</small>}
    </details>
  </aside>;
}
