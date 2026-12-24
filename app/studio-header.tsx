import {useEffect, useRef} from 'react';
import {Box, ChartNoAxesCombined, FileText, FolderOpen, HelpCircle, Menu, Redo2, Save, Search, Settings2, Undo2, Waypoints} from 'lucide-react';
import {AppearanceSettings} from './appearance';

const tabs = [
  ['model', '2D Model', Waypoints],
  ['results', '2D Results', ChartNoAxesCombined],
  ['spatial', '3D Model', Box],
  ['spatialResults', '3D Results', ChartNoAxesCombined],
] as const;

type Props = {
  title:string;
  rename:(value:string)=>void;
  dirty:boolean;
  saved:boolean;
  error:string;
  menu:boolean;
  setMenu:(open:boolean)=>void;
  open:(page:string)=>void;
  undo:()=>void;
  redo:()=>void;
  save:()=>void;
  canUndo:boolean;
  canRedo:boolean;
  tab:string;
  switchTab:(tab:string)=>void;
};

export default function StudioHeader(p:Props) {
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);
  const status = p.error ? 'Storage issue' : p.dirty ? 'Unsaved changes' : p.saved ? 'Saved in this browser' : 'Browser draft';
  const {setMenu} = p;
  useEffect(()=>{
    if (!p.menu) return;
    function outside(e:Event) {
      const target = e.target as Node;
      if (!button.current?.contains(target) && !menu.current?.contains(target)) setMenu(false);
    }
    function escape(e:KeyboardEvent) {
      if(e.key==='Escape'){
        e.preventDefault();
        e.stopPropagation();
        setMenu(false);
        button.current?.focus();
      }
    }
    document.addEventListener('keydown',escape,true);
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('focusin',outside,true);
    return ()=>{
      document.removeEventListener('keydown',escape,true);
      document.removeEventListener('pointerdown',outside,true);
      document.removeEventListener('focusin',outside,true);
    };
  },[p.menu,setMenu]);
  function open(id:string) {
    setMenu(false);
    button.current?.focus();
    p.open(id);
  }
  return <header className="topbar">
    <div className="brand" aria-label="Frame Studio">
      <span className="brandmark" aria-hidden="true">
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M4 20V5H20V20M4 5L20 20M20 5L4 20"/>
          <circle cx="4" cy="5" r="2"/><circle cx="20" cy="5" r="2"/><circle cx="12" cy="12.5" r="2"/>
        </svg>
      </span>
      <strong>Frame <span>Studio</span></strong>
    </div>
    <div className="project-heading">
      <input aria-label="Project name" value={p.title} spellCheck={false} maxLength={100} onChange={e=>p.rename(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/>
    </div>
    <nav className="sub-left mode-tabs" aria-label="Workspace mode">
      {tabs.map(([id,label,Icon])=><button key={id} className={p.tab===id?'tab active':'tab'}
        aria-pressed={p.tab===id} onClick={()=>p.switchTab(id)}><Icon size={15}/>{label}</button>)}
    </nav>
    <div className="header-actions">
      <span className="save-state" role="status" title={p.error||status}
        data-state={p.error?'error':p.dirty?'dirty':p.saved?'saved':'draft'}>{status}</span>
      <button className="find-command" title="Find a command (Ctrl+K)" aria-label="Find a command" aria-keyshortcuts="Control+k Meta+k"><Search size={17}/></button>
      <div className="sub-actions" role="group" aria-label="Project actions">
        <button onClick={p.undo} disabled={!p.canUndo} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 size={17}/></button>
        <button onClick={p.redo} disabled={!p.canRedo} title="Redo (Ctrl+Y)" aria-label="Redo"><Redo2 size={17}/></button>
        <button onClick={p.save} title="Save project (Ctrl+S)" aria-label="Save project" className={p.dirty?'save-dirty':''}><Save size={17}/></button>
      </div>
      <button className="main-menu-button" ref={button} aria-label="Main menu" title="Main menu" aria-controls="main-menu"
        aria-expanded={p.menu} onClick={()=>setMenu(!p.menu)}><Menu size={20}/></button>
    </div>
    <nav hidden={!p.menu} id="main-menu" ref={menu} className="main-menu" aria-label="Project menu">
      <button data-keywords="new open export import backup archive copy project" onClick={()=>open('projects')}><FolderOpen size={17}/>Projects</button>
      <button data-keywords="appearance theme grid units solver verification validation benchmarks" onClick={()=>open('settings')}><Settings2 size={17}/>Settings</button>
      <button onClick={()=>open('help')}><HelpCircle size={17}/>Help &amp; shortcuts</button>
      <button onClick={()=>open('about')}><FileText size={17}/>About &amp; license</button>
      {p.menu&&<AppearanceSettings/>}
    </nav>
  </header>;
}
