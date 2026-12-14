import {useState} from 'react';
import {ChevronRight,Download,FolderOpen,GitBranch,Link2,Plus,Ruler,Save,Upload} from 'lucide-react';
import type {Project} from './local-storage';

const examples = [
  ['cross','Crossing beams','Continuous beams and a pin joint',Link2],
  ['portal','Portal frame','Two supports and a distributed load',GitBranch],
  ['elevator','Asymmetric frame','Six driving dimensions',Ruler],
  ['empty','Blank frame','Start with an open canvas',Plus],
] as const;

type Props={
  projects:Project[];
  error:string;
  dirty:boolean;
  save:(asNew:boolean)=>void;
  download:()=>void;
  importFile:()=>void;
  backup:()=>void;
  discard:()=>void;
  start:(name:string)=>void;
  open:(id:string)=>void;
  archive:(id:string,archived:boolean)=>void;
};

export default function ProjectPanel(p:Props) {
  const [query,setQuery]=useState('');
  const active=p.projects.filter(project=>!project.archived);
  const archived=p.projects.filter(project=>project.archived);
  const filter=active.length>4?query.trim().toLocaleLowerCase():'';
  const matches=active.filter(project=>project.name.toLocaleLowerCase().includes(filter));
  return <>
    <p>Projects and named beams stay in this browser on this device. Export the current frame to move it, or back up your saved library before clearing browser data.</p>
    {p.error&&<p role="alert" className="geometry-error">{p.error}</p>}
    {p.dirty&&<div className="draft-actions">
      <strong>Unsaved changes</strong>
      <button className="primary" onClick={()=>p.save(false)}>Save changes</button>
      <button className="text-button danger" onClick={p.discard}>Discard draft</button>
    </div>}
    <div className="project-tools">
      <button onClick={p.download}><Download size={16}/>Export current frame</button>
      <button onClick={p.importFile}><Upload size={16}/>Import frame or backup</button>
      <button onClick={()=>p.save(true)}><Save size={16}/>Save a copy</button>
      <button onClick={p.backup}><Download size={16}/>Back up saved projects and beams</button>
    </div>
    <h3>START A FRAME</h3>
    <div className="template-grid">
      {examples.map(([id,title,description,Icon])=>
        <button key={id} onClick={()=>p.start(id)}>
          <Icon size={20}/><span><b>{title}</b><small>{description}</small></span>
        </button>)}
    </div>
    <h3>SAVED IN THIS BROWSER</h3>
    {active.length>4&&<input type="search" value={query} onChange={event=>setQuery(event.target.value)}
      aria-label="Filter projects" placeholder="Find a saved project"/>}
    {matches.map(project=><div className="local-project-row" key={project.id}>
      <button className="project-row" onClick={()=>p.open(project.id)}>
        <FolderOpen size={18}/><span><b>{project.name}</b>
          <small>{new Date(project.updatedAt).toLocaleString()}</small>
        </span><ChevronRight size={16}/>
      </button>
      <button onClick={()=>p.archive(project.id,true)} aria-label={'Archive '+project.name}>Archive</button>
    </div>)}
    {!matches.length&&<p>{filter?'No projects match your search.':'Choose Save to keep a named project here.'}</p>}
    {!!archived.length&&<details className="archived-projects">
      <summary>Archived projects ({archived.length})</summary>
      {archived.map(project=><div className="local-project-row" key={project.id}>
        <span>{project.name}</span>
        <button onClick={()=>p.archive(project.id,false)} aria-label={'Restore '+project.name}>Restore</button>
      </div>)}
    </details>}
  </>;
}
