import './appearance.css';
import AnalysisRangeWarning from './analysis-range-warning';
import {draftingStep,fitPlanar,gridPixels,snapCoordinate,visibleSegment,wheelZoomFactor,zoomButtonFactor,zoomPlanar} from './drafting-grid';
import {planarLabels} from './planar-labels';
import type {Label} from './planar-labels';
import {DiagramScales,diagramPixels} from './diagram-scale';
import type {Diagram} from './diagram-scale';
import {analysisKey,useMaterialAnalysis} from './use-material-analysis';
import {elasticStressField,utilisationColor} from './result-fields';
import {StressGradients,StressLabels,DeflectionField,ResultFieldLegend} from './result-field-view';
import {UnitContext} from './unit-context';
import {AppearanceSettings} from './appearance';
import UnitSettingsPanel from './unit-settings';
import SettingsPanel from './settings-panel';
import {getUnits,quantity,display,modelNumber,formatNumber} from './units';
import MaterialResults,{responseColors,responseLabel} from './material-results';
import {setupCommands} from './studio-commands.js';
import StudioHeader from './studio-header';
import {ValueField} from './load-controls';
import {lazy,Suspense,useState,useEffect,useEffectEvent,useRef,useMemo} from 'react';
import {emptySpatialModel} from './spatial-model';
import type {SpatialModel} from './spatial-model';
import type {SpatialEntry} from './spatial-workspace';
const SpatialWorkspace=lazy(()=>import('./spatial-workspace'));
const blankSpatial=emptySpatialModel();
const compactScreen=window.matchMedia('(max-width:760px)');
function restoredTab(model?:Model){
 try{return model?.spatial&&sessionStorage.getItem('frame-studio-drawing-tab')==='spatial'?'spatial':'model';}
 catch{return 'model';}
}
import {MousePointer2,MoveUpRight,Link2,ArrowDown,RotateCcw,ZoomIn,ZoomOut,Maximize,FolderOpen,Trash2,X,ChevronRight,Check,Layers,Triangle,GitBranch,Hand,Ruler,Pin,PinOff,BoxSelect,AlertTriangle} from 'lucide-react';
import {example,uid,beamDefaults,project,crossings,connectCrossing,splitBeam,validModel,enforceConstraints,beamGroupName,cadPoint,ORIGIN,mergePoints,withLoadPositions,sketchMobility,translateSketch,applyCadDimension,SketchSolveError,LoadPositionError,setConstraintSuppressed,dimensionPoints,hasSketchReferences,isMemberPointConstraint} from './model';
import type {Model,Node,Beam,Load,Support,CadDimension,SketchConstraint} from './model';
import {solve} from './solver';
import {JointContinuity} from './geometry-panel';
import ContinuityPanel from './continuity-panel';
import DimensionLayer from './dimension-layer';
import {dimensionCandidate,emptyPick,placementOffset,addSketchConstraint} from './cad';
import type {DimensionPick} from './cad';
import SupportPalette,{SupportGlyph} from './support-symbol';
import LoadControls,{loadLength,caseNames} from './load-controls';
import {ReactionLayer} from './load-layer';
import LoadLayer from './load-layer';
import InlineEditor from './inline-editor';
import type {AnnotationTarget,InlineTarget} from './inline-editor';
import BeamLibrary from './beam-library';
import StudioDialog from './studio-dialog';
import ProjectPanel from './project-panel';
import MemberSettings from './member-settings';
import MemberAnnotationsPanel from './member-annotations-panel';
import ModelTree,{treeCommands} from './model-tree';
import PlanarRibbon from './planar-ribbon';
import {PickPrompt,RibbonGroup} from './cad-ribbon';
import {applySection} from './sections';
import type {SectionSpec} from './sections';
import {planarActions,quickPlanarConstraint} from './planar-quick';
import {toggleGeometry} from './sketch-actions';
import type {GeometryPick,SketchAction} from './sketch-actions';
import {SketchActionMenu} from './sketch-popover';
import type {CursorPosition} from './sketch-popover';
const SpatialResults=lazy(()=>import('./spatial-results'));
import {boxSelection,mergeSelection,removeSelected} from './selection';
import type {Picked} from './selection';
import ReversalPanel from './reversal-panel';
import {browserStore} from './local-storage';
import {recoverSession,useRecoveryDraft} from './use-recovery-draft';
import type {Project} from './local-storage';
type SketchConflict={kind?:'constraint'|'load'|'solver';pendingDimension?:CadDimension;loadIds?:string[];message:string;ids:string[];dimension?:string};
type Selection={type:'node'|'beam'|'load';id:string}|null;
const copy=<T,>(v:T):T=>structuredClone(v);

const tools=[['select','Select',MousePointer2,'V'],['pan','Pan',Hand,'H'],['beam','Beam',MoveUpRight,'B'],['strut','Strut',GitBranch,'T'],['connect','Connect / hinge',Link2,'J'],['support','Support',Triangle,'S'],['force','Point force',ArrowDown,'F'],['moment','Moment',RotateCcw,'M'],['distributed','Distributed load',Layers,'D'],['dimension','Dimension',Ruler,'L']] as const;
export default function Studio(){
 const [initialSession]=useState(recoverSession),[libraryError,setStorageError]=useState('');
 const [showDimensions,setShowDimensions]=useState(true),[showConstraints,setShowConstraints]=useState(true),[mainMenu,setMainMenu]=useState(false),[resultsPanel,setResultsPanel]=useState(false),[visibilityOpen,setVisibilityOpen]=useState(false);
 const [pick,setPick]=useState<DimensionPick>(emptyPick),[mouse,setMouse]=useState({x:0,y:0}),[shift,setShift]=useState(false),[category,setCategory]=useState<'forces'|'structure'|'sketch'>('structure'),[docked,setDocked]=useState(false),[constraint,setConstraint]=useState('connect'),[constraintFirst,setConstraintFirst]=useState<string|null>(null),[inline,setInline]=useState<InlineTarget|null>(null),[showOrigin,setShowOrigin]=useState(true);
 const [constraintEditor,setConstraintEditor]=useState<{id:string;legacy:boolean;x:number;y:number}|null>(null);
 const [conflict,setConflict]=useState<SketchConflict|null>(null),[constraintPickType,setConstraintPickType]=useState<'point'|'member'|'midpoint'|null>(null);
 const [geometrySelection,setGeometrySelection]=useState<string|undefined>();
 const [m,setM]=useState<Model>(()=>initialSession.draft?.model??withLoadPositions(example())),[title,setTitle]=useState(initialSession.draft?.name??'Crossing beams study'),[tool,setTool]=useState('select'),[sel,setSel]=useState<Selection>(null),[view,setView]=useState({scale:68,x:90,y:420}),[size,setSize]=useState({w:800,h:650}),[hover,setHover]=useState<any>(null),[start,setStart]=useState<{x:number;y:number;node?:string;beam?:string;t?:number}|null>(null),[notice,setNotice]=useState(''),[modal,setModal]=useState(''),[tab,setTab]=useState(()=>restoredTab(initialSession.draft?.model)),[resultView,setResultView]=useState('M'),[resultScale,setResultScale]=useState(70),[combo,setCombo]=useState('Service'),[grid,setGrid]=useState(true),[labels,setLabels]=useState(true),[showLoads,setShowLoads]=useState(true),[snapGrid,setSnapGrid]=useState(true),[defaultSupport,setDefaultSupport]=useState<Support>('pinned'),[dirty,setDirty]=useState(initialSession.draft?.dirty??false),[projectId,setProjectId]=useState<string|null>(initialSession.draft?.projectId??null),[savedProjects,setSavedProjects]=useState<Project[]>([]),[right,setRight]=useState(false),[history,setHistory]=useState<Model[]>([]),[future,setFuture]=useState<Model[]>([]);
 const [projectSession,setProjectSession]=useState(0);
 const studioRef=useRef<HTMLElement>(null);
 const spatialOpen=tab==='spatial'||tab==='spatialResults';
 const collapsedItems=useEffectEvent(()=>{
   if(spatialOpen||treeOpen)return [];
   return treeCommands(m,picked=>selectFromTree(picked,false));
 });
 useEffect(()=>setupCommands(studioRef.current,collapsedItems),[]);
 const [quick,setQuick]=useState<{picks:GeometryPick[];at:CursorPosition;model:Model;error?:string}|null>(null);
 const quickPicks=quick?.model===m?quick:null;
 useEffect(()=>{try{sessionStorage.setItem('frame-studio-drawing-tab',spatialOpen?'spatial':'model');}catch{}},[spatialOpen]);
 const diagramScales=useRef(new DiagramScales()),[,refreshScales]=useState(0);
 const [multi,setMulti]=useState<Picked[]>([]),[box,setBox]=useState<{a:{x:number;y:number};b:{x:number;y:number}}|null>(null),[treeOpen,setTreeOpen]=useState(()=>!compactScreen.matches),[libraryVersion,setLibraryVersion]=useState(0);
 useEffect(()=>{
   function adapt(){setTreeOpen(!compactScreen.matches);}
   compactScreen.addEventListener('change',adapt);
   return ()=>compactScreen.removeEventListener('change',adapt);
 },[]);
 const [bulkSection,setBulkSection]=useState<SectionSpec|null>(null);
 const visibilityControls=useRef<HTMLDivElement>(null);
 const svg=useRef<SVGSVGElement>(null),canvas=useRef<HTMLDivElement>(null),file=useRef<HTMLInputElement>(null),drag=useRef<any>(null),modelRef=useRef(m);modelRef.current=m;
 const mobility=useMemo(()=>sketchMobility(m),[m.nodes,m.beams,m.dimensions,m.constraints,m.sketchConstraints,m.dimensionAnchor]);
 const conflictBeams=useMemo(()=>new Set(m.beams.filter(b=>conflict?.kind!=='load'&&conflict?.kind!=='solver'&&conflict?.ids.some(id=>id===b.id||id===b.a||id===b.b)).map(b=>b.id)),[m.beams,conflict]);
 const cross=useMemo(()=>crossings(m),[m.nodes,m.beams]),node=m.nodes.find(n=>sel?.type==='node'&&n.id===sel.id),beam=m.beams.find(b=>sel?.type==='beam'&&b.id===sel.id),load=m.loads.find(l=>sel?.type==='load'&&l.id===sel.id);
 const analysis=tab==='results';
 const nodesById=useMemo(()=>new Map(m.nodes.map(n=>[n.id,n])),[m.nodes]);
 const factors=useMemo(()=>combo==='ULS'?{G:1.35,Q:1.5,W:1.5}:combo==='G only'?{G:1,Q:0,W:0}:combo==='Q only'?{G:0,Q:1,W:0}:combo==='W only'?{G:0,Q:0,W:1}:{G:1,Q:1,W:1},[combo]);
 const fmt=(value:number,digits=3)=>modelNumber(m,value,digits);
 const [analysisMode,setAnalysisMode]=useState<'elastic'|'material'>('material'),[phase,setPhase]=useState<'loaded'|'unloaded'>('loaded');
 const requestKey=useMemo(()=>analysisKey(m,factors),[m.nodes,m.beams,m.loads,factors]);
 const materialState=useMaterialAnalysis(analysis&&analysisMode==='material',requestKey,m,factors);
 const checkStructure=analysis||!spatialOpen&&m.beams.length>0&&(m.loads.some(load=>load.fx!==0||load.fy!==0||load.m!==0)||m.nodes.some(node=>node.settlement));
 const linear=useMemo(()=>{if(!checkStructure)return {result:null,error:''};try{return {result:solve(m,factors),error:''};}catch(e){return {result:null,error:(e as Error).message};}},[requestKey,checkStructure]);
 const materialResponse=analysis&&analysisMode==='material'&&materialState.key===requestKey?materialState.data:undefined;
 const materialBusy=analysis&&analysisMode==='material'&&materialState.key!==requestKey;
 const materialPhase=phase==='unloaded'&&materialResponse?.unloaded?'unloaded':'loaded';
 const livePreview=materialBusy&&!!linear.result;
 const rawComputed=!analysis?{result:null,error:''}:analysisMode==='elastic'?linear:{result:materialResponse?(materialPhase==='unloaded'?materialResponse.unloaded??null:materialResponse.loaded):livePreview?linear.result:null,error:materialState.key===requestKey?materialState.error??'':analysis?linear.error:''};
 const rangeAssessment=materialResponse?.rangeStop?.assessment??rawComputed.result?.applicability,rangeInvalid=rangeAssessment?.ok===false;
 const result=rangeInvalid?null:rawComputed.result,computed={...rawComputed,result};
 const checkedMaterial=analysisMode==='material'&&materialState.key===requestKey?materialState:undefined;
 const checkRange=checkedMaterial?.data?.rangeStop
  ||(!checkedMaterial?.data&&linear.result?.applicability?.ok===false);
 const analysisIssue=linear.error||checkedMaterial?.error
  ||(checkRange?'The result exceeds the small-displacement model range.':'');
 const currentDiagram=(analysis && ['M','V','N','u'].includes(resultView)?resultView:undefined) as Diagram|undefined,diagramReference=currentDiagram?diagramScales.current.get(currentDiagram,result,view.scale):undefined;
 const acceptedResult=rangeInvalid&&materialResponse?.rangeStop&&materialResponse.loadFactor>0&&materialResponse.loaded.applicability?.ok?materialResponse.loaded:null;
 const fieldResult=result??acceptedResult;
 const stressField=useMemo(()=>!fieldResult?[]:materialResponse?(materialPhase==='unloaded'?materialResponse.unloadedField??[]:materialResponse.loadedField):elasticStressField(m,fieldResult),[materialResponse,materialPhase,fieldResult,requestKey]);
 const rangeField=rangeInvalid?(acceptedResult?.applicability??(!materialResponse?rangeAssessment:undefined)):undefined;
 const acceptedLoad=acceptedResult&&materialResponse?formatNumber(materialResponse.loadFactor*100,6)+'%':undefined;
 const reactionResult=materialResponse && materialResponse.loadFactor<=0 ? null : result??acceptedResult;
 const partialStep=tab==='results' && materialResponse && materialPhase==='loaded' && !materialResponse.reachedTarget ? materialResponse.loadFactor : undefined;
 const forceColor='var(--applied-load)';
 const visibleLoads=showLoads&&!(analysis&&analysisMode==='material'&&materialPhase==='unloaded');
 const loadStep=partialStep??(analysis && combo!=='Service'?1:undefined);
 const reactions=analysis && showLoads && resultView==='R'?reactionResult?.reactions:undefined;
 const amplitude=resultScale*Math.min(1,size.h/470,size.w/410);
 const connectedCount=useMemo(()=>node?m.beams.filter(b=>b.a===node.id||b.b===node.id).length:0,[node,m.beams]);
 const positionLoad=showDimensions?load?.id:undefined;
 const annotation=useMemo(()=>planarLabels(m,view,size,{
   labels,origin:showOrigin,loads:visibleLoads,positionLoad,constraints:showConstraints,results:analysis,
   factors,reactions,partialStep,reachedStep:loadStep,
   diagram:currentDiagram==='u'?undefined:currentDiagram,samples:result?.samples,reference:diagramReference,amplitude,
 }),[m,view,size,labels,showOrigin,visibleLoads,positionLoad,showConstraints,analysis,currentDiagram,result,diagramReference,amplitude,factors,reactions,partialStep,loadStep]);
 const diagramSamples=useMemo(()=>{
   const grouped=new Map<string, NonNullable<typeof result>['samples']>();
   for(const sample of result?.samples??[]){
     if(!grouped.has(sample.beam))grouped.set(sample.beam,[]);
     grouped.get(sample.beam)!.push(sample);
   }
   return grouped;
 },[result]);
 const unitPreferences=useMemo(()=>getUnits(m),[m.units,m.dimensionUnits]);

 const screen=(p:{x:number;y:number})=>({x:view.x+p.x*view.scale,y:view.y-p.y*view.scale});
 const gridUnit=quantity(unitPreferences,'length');
 const gridStep=draftingStep(gridPixels/view.scale,gridUnit.factor,Math.max(Math.abs(view.x),Math.abs(view.y))/view.scale);
 const gridMinor=gridStep*view.scale,gridMajor=5*gridMinor;
 const gridLabel=useMemo(()=>(gridStep/gridUnit.factor).toLocaleString('nl-NL',{maximumSignificantDigits:3})+' '+gridUnit.unit,[gridStep,gridUnit.factor,gridUnit.unit]);
 const snapValue=(v:number)=>snapGrid?snapCoordinate(v,gridStep):v;
 const autoFit=useRef(true);
 const lastSize=useRef(size);
 function fit(data=m){
  autoFit.current=true;
  const bounds=canvas.current?.getBoundingClientRect(),width=bounds?.width??size.w,height=bounds?.height??size.h;
  if(width<100||height<100)return;
  if(Math.abs(size.w-width)>.5||Math.abs(size.h-height)>.5)setSize({w:width,h:height});
  setView(fitPlanar(data.nodes,width,height,showOrigin,!!data.dimensions?.length));
 }
 function change(next:Model,editedNode?:string){try{next.dimensions=next.dimensions?.filter(d=>dimensionPoints(d).every(id=>id===ORIGIN||next.nodes.some(n=>n.id===id)));if(next.dimensionAnchor&&next.dimensionAnchor!==ORIGIN&&!next.nodes.some(n=>n.id===next.dimensionAnchor))next.dimensionAnchor=undefined;next.constraints=next.constraints?.filter(c=>next.beams.some(b=>b.id===c.reference)&&next.beams.some(b=>b.id===c.target));next.sketchConstraints=next.sketchConstraints?.filter(c=>hasSketchReferences(next,c));enforceConstraints(next,editedNode);if(!validModel(next))throw Error('That change would make the model invalid. Check member length and section values.');}catch(e){setNotice((e as Error).message);return false;}recordChange(next);setConflict(null);return true;}
 function recordChange(next:Model){
  setStart(null);
  const previous=modelRef.current;
  setHistory(h=>[...h.slice(-49),copy(previous)]);
  setFuture([]);setM(next);setDirty(true);
 }
 function changeSpatial(spatial:SpatialModel){recordChange({...modelRef.current,spatial});}
 function openGeometry(member?:string){setGeometrySelection(member);setModal('constraints');}
 function edit(fn:(n:Model)=>void){const next=copy(m);fn(next);change(next);}
 function resetPicks(){
  choose('select');setSel(null);setRight(false);setConflict(null);setBox(null);setResultsPanel(false);
  drag.current=null;
 }
 function undo(){if(!history.length)return;resetPicks();setFuture(f=>[copy(m),...f]);setM(history[history.length-1]);setHistory(h=>h.slice(0,-1));setDirty(true);}
 function redo(){if(!future.length)return;resetPicks();setHistory(h=>[...h,copy(m)]);setM(future[0]);setFuture(f=>f.slice(1));setDirty(true);}
 function remove(){const selection=multi.length?multi:sel?[sel]:[];if(!selection.length)return;if(change(removeSelected(m,selection))){setSel(null);setMulti([]);}}
 function pickPlanarGeometry(p:GeometryPick,at:CursorPosition) {
  const base=multi.length===1 && multi[0].type!=='load' ? [{type:multi[0].type==='beam'?'member' as const:'node' as const,id:multi[0].id}] : [];
  const previous=quickPicks?.picks??base.filter(item=>item.type!==p.type||item.id!==p.id);
  const picks=toggleGeometry(previous,p);
  setQuick(picks.length?{picks,at,model:m}:null);
  setMulti(picks.map(item=>({type:item.type==='member'?'beam':'node',id:item.id})));
  setRight(false);setSel(null);setInline(null);setConstraintEditor(null);
 }
 function quickClick(e:React.MouseEvent<SVGSVGElement>) {
  if(bulkSection){e.stopPropagation();const member=(e.target as Element).closest('[data-member]')?.getAttribute('data-member');if(member)toggleSectionTarget(member);return;}
  if(tab!=='model'||!(e.ctrlKey||e.metaKey)||e.button!==0)return;
  e.stopPropagation();e.preventDefault();
  const target=(e.target as Element).closest<SVGElement>('[data-node],[data-member],[data-origin]');
  const data=target?.dataset;
  let picked:GeometryPick|undefined;
  if(data?.origin)picked={type:'node',id:ORIGIN};
  else if(data?.node)picked={type:'node',id:data.node};
  else if(data?.member)picked={type:'member',id:data.member};
  else {
   const hit=snap(localPoint(e));
   if(hit.node)picked={type:'node',id:hit.node};
   else if(hit.beam)picked={type:'member',id:hit.beam};
  }
  if(picked)pickPlanarGeometry(picked,{x:e.clientX,y:e.clientY});
  else {setQuick(null);setMulti([]);}
 }
 function toggleSectionTarget(id:string){setMulti(previous=>previous.some(p=>p.type==='beam'&&p.id===id)?previous.filter(p=>p.id!==id):[...previous,{type:'beam',id}]);}
 function finishSections(){
  const targets=multi.filter(p=>p.type==='beam'&&m.beams.some(b=>b.id===p.id)).map(p=>p.id);
  if(bulkSection&&targets.length&&change(applySection(m,targets,bulkSection))){choose('select');setNotice('Section applied to '+targets.length+' members.');}
 }
 function startRibbonConstraint(id:string){
  const action=(id==='horizontal'?'alongX':id==='vertical'?'alongY':id) as SketchAction;
  const selected=sel?[sel]:multi;
  const targets=quickPicks?.picks??selected.flatMap<GeometryPick>(p=>{
   if(p.type==='beam'&&m.beams.some(b=>b.id===p.id))return [{type:'member',id:p.id}];
   if(p.type==='node'&&m.nodes.some(n=>n.id===p.id))return [{type:'node',id:p.id}];
   return [];
  });
  if(targets.length&&planarActions(m,targets).includes(action)){
   try{const next=quickPlanarConstraint(m,action,targets);if(change(next)){choose('select');setRight(false);setShowConstraints(true);keepSketchVisible(next);setNotice('Constraint applied.');}}catch(err){setNotice((err as Error).message);}
   return;
  }
  choose('constraint');setConstraint(id);
  if(targets.length===1){const p=targets[0];setConstraintFirst(p.id);setConstraintPickType(p.type==='node'?'point':'member');}
 }
 function applyQuickConstraint(action:SketchAction) {
  if(!quickPicks)return;
  try {
   const next=quickPlanarConstraint(m,action,quickPicks.picks);
   if(change(next)){choose('select');setSel(null);setShowConstraints(true);keepSketchVisible(next);setNotice('Constraint applied.');}
  } catch(err){setQuick({...quickPicks,error:(err as Error).message});}
 }
 function selectFromTree(p:Picked,add:boolean,cursor?:CursorPosition) {
   if(compactScreen.matches&&!add)setTreeOpen(false);
   if(bulkSection){
     if(p.type==='beam')toggleSectionTarget(p.id);
     return;
   }
   if(cursor&&tab==='model'&&p.type!=='load'){
     pickPlanarGeometry({type:p.type==='beam'?'member':'node',id:p.id},cursor);
     return;
   }
   if(!add)choose('select');
   else setQuick(null);
   selectItem(p,add);
   if(!add){
     setCategory(p.type==='load'?'forces':'structure');
     setRight(true);
     setResultsPanel(false);
   }
 }
 function selectItem(p:Picked,add=false){setSel(add?null:p);setMulti(old=>add?old.some(x=>x.type===p.type&&x.id===p.id)?old.filter(x=>x.type!==p.type||x.id!==p.id):mergeSelection(old.length?old:sel?[sel]:[],[p]):[p]);}
 function finishDrawing(){if(!['beam','strut'].includes(tool))return;choose('select');setNotice('Drawing finished. Select or dimension your frame.');}

 function choose(t:string){setQuick(null);setBulkSection(null);if(tab==='results'&&!['select','pan'].includes(t))return;setVisibilityOpen(false);setMulti([]);setTool(t);setStart(null);setHover(null);setPick(emptyPick());setConstraintFirst(null);setConstraintPickType(null);setInline(null);setConstraintEditor(null);if(!['select','pan'].includes(t))setSel(null);if(t==='support'){setCategory('structure');setRight(true);}else if(t!=='select')setRight(false);if(t==='dimension'||t==='constraint'){setCategory('sketch');setRight(false);if(t==='dimension')setShowDimensions(true);else setShowConstraints(true);}}
 function editInline(type:InlineTarget['type'],id:string,e:any){setRight(false);const r=canvas.current!.getBoundingClientRect();setInline({type,id,x:Math.max(12,Math.min(size.w-225,e.clientX-r.left+10)),y:Math.max(65,Math.min(size.h-210,e.clientY-r.top+10))});}
 function keepSketchVisible(data:Model){if(data.nodes.some(n=>{const p=screen(n);return p.x<35||p.x>size.w-90||p.y<75||p.y>size.h-60;}))fit(data);}
 function rejectSketch(message:string,ids:string[],dimension?:string){setConflict({message,ids,dimension});setNotice('');}
 function commitDimension(d:CadDimension,base=m){try{const applied=applyCadDimension(base,d);if(!applied.applied){setConflict({kind:applied.reason==='load-position'?'load':'solver',message:applied.message!,ids:[],pendingDimension:copy(d),loadIds:applied.loadIds});setNotice('');return false;}if(!change(applied.model))return false;if(!applied.reason)keepSketchVisible(applied.model);if(applied.reason){rejectSketch(applied.message??'This measurement is already defined. It was added as driven.',[d.a,d.b,d.c!,d.d!].filter(Boolean),d.id);}else setNotice(d.driving?'Dimension applied. Double-click to edit; drag its annotation to move.':'Driven dimension applied. It measures the sketch without controlling its shape.');return true;}catch(error){setConflict({kind:error instanceof LoadPositionError?'load':'solver',message:(error as Error).message,ids:[]});setNotice('');return false;}}
 function attachBlockedLoads(){if(!conflict?.pendingDimension||!conflict.loadIds?.length)return;const data=copy(m);for(const l of data.loads)if(conflict.loadIds.includes(l.id)){l.attachment=l.position?.from==='end'?'start':'end';l.t=l.attachment==='start'?0:1;delete l.position;}if(commitDimension(conflict.pendingDimension,data))setInline(null);}
 function applyAnnotation(target:AnnotationTarget,value:number,direction:number,driving:boolean){
  const data=copy(m);
  if(target.type==='dimension'){
   const dimension=data.dimensions?.find(d=>d.id===target.id);
   if(!dimension)return false;
   dimension.driving=driving;
   dimension.value=value*(['angle','direction'].includes(dimension.kind)?1:quantity(getUnits(data),'length').factor);
   return commitDimension(dimension);
  }
  const load=data.loads.find(l=>l.id===target.id);
  if(!load)return false;
  if(target.type==='position'){
   delete load.attachment;
   load.position={from:load.position?.from??'start',distance:value*quantity(getUnits(data),'length').factor,fixed:true};
  }else if(load.type==='moment'){
   load.m=value;
  }else{
   if(value<0){setNotice('A force magnitude cannot be negative. Change its direction instead.');return false;}
   const previous=Math.atan2(load.fy,load.fx);
   const delta=direction*Math.PI/180-previous;
   if(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))>1e-7)load.normal=undefined;
   load.fx=value*Math.cos(direction*Math.PI/180);
   load.fy=value*Math.sin(direction*Math.PI/180);
  }
  return change(data);
 }
 function deleteDimension(id:string){
  const data=copy(m);
  data.dimensions=data.dimensions?.filter(d=>d.id!==id);
  if(!change(data))return false;
  setNotice('Dimension removed. Undo restores it.');
  return true;
 }
 function editConstraint(id:string,legacy:boolean,e:any){e.stopPropagation();const r=canvas.current!.getBoundingClientRect();setInline(null);setConstraintEditor({id,legacy,x:Math.max(12,Math.min(size.w-235,e.clientX-r.left+12)),y:Math.max(60,Math.min(size.h-190,e.clientY-r.top+12))});}
 function toggleConstraint(id:string,suppressed:boolean){try{if(change(setConstraintSuppressed(m,id,suppressed)))setNotice(suppressed?'Constraint suppressed.':'Constraint re-enabled.');}catch(error){setNotice((error as Error).message);}}
 function deleteConstraint(id:string,legacy:boolean){const data=copy(m);if(legacy)data.constraints=data.constraints?.filter(c=>c.id!==id);else data.sketchConstraints=data.sketchConstraints?.filter(c=>c.id!==id);if(change(data)){setConstraintEditor(null);setNotice('Constraint removed. Undo restores it.');}}
 function annotationDrag(type:'dimension'|'load',id:string,e:any){if(e.button!==0||!['select','dimension'].includes(tool))return;e.stopPropagation();drag.current={type,id,dirty,model:copy(m),x:e.clientX,y:e.clientY,moved:false};}
 const candidate=tool==='dimension'?dimensionCandidate(m,pick,screen,mouse,shift):null;

 useEffect(()=>{if(!visibilityOpen)return;const close=(e:PointerEvent)=>{if(!(e.target as Element).closest('[aria-label="Visibility options"]')&&!visibilityControls.current?.contains(e.target as HTMLElement))setVisibilityOpen(false);};document.addEventListener('pointerdown',close,true);return()=>document.removeEventListener('pointerdown',close,true);},[visibilityOpen]);
 useEffect(()=>{const el=canvas.current;if(!el)return;const ro=new ResizeObserver(([e])=>{if(e.contentRect.width>0&&e.contentRect.height>0)setSize({w:e.contentRect.width,h:e.contentRect.height});});ro.observe(el);return()=>ro.disconnect();},[spatialOpen]);
 useEffect(()=>{try{setDocked(localStorage.getItem('frame-studio-community-dock')==='true');}catch{}},[]);
 useEffect(()=>{try{localStorage.setItem('frame-studio-community-dock',String(docked));}catch{}},[docked]);
 useEffect(()=>{const f=(e:KeyboardEvent)=>setShift(e.shiftKey);window.addEventListener('keydown',f);window.addEventListener('keyup',f);return()=>{window.removeEventListener('keydown',f);window.removeEventListener('keyup',f);};},[]);
 useEffect(()=>{
  const previous=lastSize.current;
  lastSize.current=size;
  if (autoFit.current) fit();
  else setView(v=>({...v,x:v.x+(size.w-previous.w)/2,y:v.y+(size.h-previous.h)/2}));
 },[size.w,size.h]);
 const recovery = useRecoveryDraft(initialSession,m,title,projectId,dirty);
 const storageError = libraryError || recovery.error;
 useEffect(()=>{
  function key(e:KeyboardEvent) {
   if (e.defaultPrevented || e.isComposing || e.altKey) return;
   const target = e.target as HTMLElement;
   const escape = e.key==='Escape';
   const ctrl = e.ctrlKey || e.metaKey;
   const k = e.key.toLowerCase();
   if (target.closest?.('dialog,.sketch-cursor-popover') || document.querySelector('dialog[open]')) return;
   if (mainMenu || modal) {
    if (escape) {
     e.preventDefault();
     if (mainMenu) setMainMenu(false);
     else setModal('');
    }
    if (ctrl && k==='s') e.preventDefault();
    return;
   }
   if (escape && drag.current) { cancelDrag(); return; }
   if (escape && visibilityOpen) { e.preventDefault(); setVisibilityOpen(false); return; }
   if (escape && treeOpen && compactScreen.matches) { e.preventDefault(); setTreeOpen(false); return; }
   const editing = target.closest?.('input,textarea,select,[contenteditable=true]');
   if (ctrl && k==='s') {
    e.preventDefault();
    if (editing) {
     // Numeric fields commit on blur. Let React commit before saving.
     target.blur();
     requestAnimationFrame(()=>studioRef.current?.querySelector<HTMLButtonElement>('.sub-actions [aria-label="Save project"]')?.click());
    } else save();
    return;
   }
   if (editing) return;
   if (ctrl && (k==='z'||k==='y')) {
    e.preventDefault();
    if (k==='y'||e.shiftKey) redo();
    else undo();
    return;
   }
   if (spatialOpen) {
    if (ctrl && k==='0') {
     e.preventDefault();
     studioRef.current?.querySelector<HTMLButtonElement>('.sp-canvas-view [aria-label="Fit 3D model"]')?.click();
    }
    return;
   }
   if (ctrl) {
    if (k==='0') { e.preventDefault(); fit(); }
    return;
   }
   if (bulkSection && (escape || e.key==='Enter')) {
    e.preventDefault();
    if (escape) choose('select');
    else finishSections();
    return;
   }
   if (e.key==='Enter' && ['beam','strut'].includes(tool) && !target.closest?.('button')) {
    e.preventDefault();
    finishDrawing();
    return;
   }
   if (escape) {
    setMulti([]);
    if (inline) { setInline(null); return; }
    if (constraintEditor) { setConstraintEditor(null); return; }
    if (tool==='dimension' && (pick.points.length||pick.members.length)) { setPick(emptyPick()); return; }
    if (tool==='constraint' && constraintFirst) { setConstraintFirst(null); return; }
    choose('select');
    setSel(null);
    return;
   }
   if (tab==='results') return;
   if (e.key==='Delete'||e.key==='Backspace') { e.preventDefault(); remove(); return; }
   const shortcut=tools.find(t=>t[3].toLowerCase()===k);
   if (shortcut) choose(shortcut[0]);
  }
  window.addEventListener('keydown',key);
  return ()=>window.removeEventListener('keydown',key);
 });
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),7500);return()=>clearTimeout(timer);},[notice]);
 function refreshProjects(){try{setSavedProjects(browserStore.listProjects(true));setStorageError('');}catch(e){setStorageError((e as Error).message);}}
 function listProjects(){refreshProjects();setModal('projects');}
 function openProject(id:string){if(dirty){setNotice('Save this frame or discard the draft in Projects before opening another project.');return;}try{const p=browserStore.loadProject(id);resetPicks();diagramScales.current.clear();setProjectSession(s=>s+1);setM(p.model);setTitle(p.name);setProjectId(p.id);setDirty(false);setHistory([]);setFuture([]);setSel(null);setTab(restoredTab(p.model));setModal('');fit(p.model);}catch(e){setNotice((e as Error).message);}}
 function save(asNew=false) {
  try {
   const project = browserStore.saveProject(title,m,asNew?null:projectId);
   setTitle(project.name);
   setProjectId(project.id);
   setDirty(false);
   refreshProjects();
   const issue = recovery.markSaved(project.name,project.id);
   setNotice(issue ? 'Project saved, but the recovery draft could not be updated. '+issue : 'Project saved in this browser.');
  } catch (error) {
   setStorageError((error as Error).message);
   setNotice((error as Error).message);
  }
 }
 function archiveProject(id:string,archived:boolean){try{browserStore.archiveProject(id,archived);refreshProjects();}catch(e){setNotice((e as Error).message);}}
 function backup(){try{const data=browserStore.exportBackup();downloadJson(data,'frame-studio-backup.json');setNotice('Saved projects and named beams exported. The recovery draft is separate; save or export it first.');}catch(e){setNotice((e as Error).message);}}
 function downloadJson(data:unknown,name:string){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function download() {
  const name=title.trim() || 'Untitled frame';
  downloadJson({format:'frame-studio-v1',name,model:m},name.replace(/[^a-z0-9-]/gi,'-')+'.json');
  setNotice('Exported the current frame. The browser draft is still available.');
 }
 async function importFile(file:File) {
  try {
   const data=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
   if (data?.format==='frame-studio-browser-backup-v1') {
    const restored=browserStore.importBackup(data);
    refreshProjects();
    setNotice(`Imported ${restored.projects} projects and ${restored.presets} named beams. Existing saved projects were kept.`);
    return;
   }
   if (dirty || modelRef.current!==m) throw Error('Save this frame or discard the draft in Projects before importing another one.');
   if (data?.format!=='frame-studio-v1' || !validModel(data.model) || (data.name!=null && typeof data.name!=='string')) {
    throw Error('Choose a valid Frame Studio JSON file. Original FrameDesign files are not supported.');
   }
   const next=withLoadPositions(data.model);
   if (!change(next)) return;
   resetPicks();
   diagramScales.current.clear();
   setProjectSession(s=>s+1);
   setHistory([]);
   setFuture([]);
   setTitle(data.name?.trim().slice(0,100) || 'Imported frame');
   setProjectId(null);
   setSel(null);
   setTab(restoredTab(next));
   fit(next);
   setModal('');
   setNotice('Frame imported. Save to keep a named copy in this browser.');
  } catch (error) {
   setNotice(error instanceof SyntaxError ? 'Could not read the file. Choose a valid Frame Studio JSON project or backup.' : (error as Error).message);
  }
 }
 function newFrame(name:string){if(dirty){setNotice('Save this frame or discard the draft in Projects before starting a new frame.');return;}const data=withLoadPositions(example(name));resetPicks();diagramScales.current.clear();if(!change(data))return;setHistory([]);setFuture([]);setTitle(name==='elevator'?'Asymmetric frame · driving dimensions':name==='cross'?'Crossing beams study':name==='portal'?'Portal frame':'Untitled frame');setProjectId(null);setSel(null);setTab('model');choose('select');fit(data);setModal('');}
 function localPoint(e:any){const r=svg.current!.getBoundingClientRect();return {x:(e.clientX-r.left-view.x)/view.scale,y:-(e.clientY-r.top-view.y)/view.scale};}
 const connectingPoints=tool==='constraint'&&constraint==='connect';
 const midpoints=connectingPoints?m.beams.map(b=>{
  const a=cadPoint(m,b.a),end=cadPoint(m,b.b);
  return {x:(a.x+end.x)/2,y:(a.y+end.y)/2,beam:b.id,midpoint:true};
 }):[];
 function snap(p:{x:number;y:number}):any{const tolerance=14/view.scale;const midpoint=midpoints
   .map(mid=>({...mid,d:Math.hypot(p.x-mid.x,p.y-mid.y)})).sort((a,b)=>a.d-b.d)[0];
  if(midpoint&&midpoint.d<9/view.scale
    &&!m.nodes.some(n=>n.id!==constraintFirst&&Math.hypot(p.x-n.x,p.y-n.y)<=midpoint.d)
    &&(!showOrigin||constraintFirst===ORIGIN||Math.hypot(p.x,p.y)>midpoint.d)){
   return {...midpoint,label:'Midpoint · click to select'};
  }
  if((tool==='dimension'||tool==='constraint'&&['connect','horizontal','vertical'].includes(constraint))&&showOrigin&&Math.hypot(p.x,p.y)<tolerance&&!m.nodes.some(n=>Math.hypot(n.x-p.x,n.y-p.y)<tolerance*.65))return {x:0,y:0,node:ORIGIN,label:'Sketch origin · reference only'};
  let nearestNode:Node|undefined,nodeIndex=0,limit=tolerance;
  for (const [index,n] of m.nodes.entries()) {
    const distance=Math.hypot(n.x-p.x,n.y-p.y);
    if(distance<limit){nearestNode=n;nodeIndex=index;limit=distance;}
  }
  if(nearestNode)return {...nearestNode,node:nearestNode.id,label:`Node ${nodeIndex+1} · connected`};
  if(tool==='connect'){const c=cross.find(c=>Math.hypot(c.x-p.x,c.y-p.y)<tolerance);if(c)return {...c,cross:c,label:'Crossing · click to connect both beams'};}
 let nearest:(ReturnType<typeof project>&{beam:string})|undefined;
 for(const beam of m.beams){
   const projection=project(p,nodesById.get(beam.a)!,nodesById.get(beam.b)!);
   if(projection.d<(nearest?.d??tolerance))nearest={...projection,beam:beam.id};
 }
 if(nearest)return {...nearest,label:`On member · ${fmt(nearest.t*100,1)}%`};return {x:snapValue(p.x),y:snapValue(p.y),label:snapGrid?`Grid · ${gridLabel}`:'Free position'};}
 function ensureNode(data:Model,p:any){if(p.node)return p.node;const n:Node={id:uid(),x:p.x,y:p.y,joint:'rigid',support:'free'};data.nodes.push(n);if(p.beam)splitBeam(data,p.beam,p.t,n.id);return n.id;}
 function canvasClick(e:any,override?:any){if(drag.current?.moved)return;const p=override??snap(localPoint(e));if(tool==='select'){setSel(null);setMulti([]);setConstraintEditor(null);return;}if(tool==='pan')return;if(tab==='results')return;if(tool==='dimension'){
 const mousePoint=screen(localPoint(e));
  const firstMember=m.beams.find(b=>b.id===pick.members[0]);
  const canPickPoint=p.node&&(!firstMember||p.node!==firstMember.a&&p.node!==firstMember.b);
  if(pick.points.length+pick.members.length===2
   ||firstMember&&!canPickPoint&&(!p.beam||p.beam===firstMember.id)){
   const d=dimensionCandidate(m,pick,screen,mousePoint,e.shiftKey);
   if(!d){setNotice('Parallel lines do not define an angle. Choose two nonparallel lines.');return;}
   if(['horizontal','vertical','length','aligned'].includes(d.kind)&&d.value<1e-5){
    setNotice('Choose a nonzero dimension, or use a horizontal / vertical constraint.');return;
   }
   d.id=uid();
   if(commitDimension(d)){setPick(emptyPick());setShowDimensions(true);}
   return;
  }
  if(p.node&&!pick.points.includes(p.node)){
   setPick({...pick,points:[...pick.points,p.node]});
   setNotice('');
  }else if(p.beam&&!pick.members.includes(p.beam)){
   const member=m.beams.find(b=>b.id===p.beam);
   if(member&&pick.points.some(id=>id===member.a||id===member.b)){
    setNotice('Choose a point separate from the reference member endpoints.');
    return;
   }
   setPick({...pick,members:[...pick.members,p.beam]});
   setNotice('');
  }
  return;
 }
 if(tool==='constraint'){
  const axis=['horizontal','vertical'].includes(constraint);
  const pickType=connectingPoints&&p.midpoint?'midpoint':(connectingPoints||axis)&&p.node?'point':'member';
  const id=pickType==='point'?p.node:p.beam;
  if(!id||!connectingPoints&&axis&&constraintPickType==='point'&&pickType!=='point'){
   setNotice(connectingPoints?'Pick a point, member or midpoint.':axis?'Pick one line, or pick two points (including the origin).':'Pick two lines directly on the drawing.');
   return;
  }
  const firstExists=constraintPickType==='point'
   ? constraintFirst===ORIGIN||m.nodes.some(n=>n.id===constraintFirst)
   : m.beams.some(b=>b.id===constraintFirst);
  const data=copy(m);
  let message='Constraint applied.';
  try{
   if(axis&&pickType==='member'){
    addSketchConstraint(data,constraint as SketchConstraint['type'],id);
   }else if(!constraintFirst||!firstExists){
    setConstraintFirst(id);
    setConstraintPickType(pickType);
    setNotice('');
    return;
   }else if(connectingPoints){
    if(constraintPickType==='point'&&pickType==='point'){
     if(constraintFirst===id)return;
     mergePoints(data,constraintFirst,id);
     message=[constraintFirst,id].includes(ORIGIN)?'Sketch anchored to the origin.':'Points connected.';
    }else if(constraintPickType==='point'||pickType==='point'){
     const pointFirst=constraintPickType==='point';
     const atMidpoint=(pointFirst?pickType:constraintPickType)==='midpoint';
     addSketchConstraint(data,atMidpoint?'midpoint':'pointOnMember',
      pointFirst?constraintFirst:id,pointFirst?id:constraintFirst,undefined,pointFirst);
     message=atMidpoint?'Point constrained to the member midpoint.':'Point constrained to slide along the member.';
    }else{
     setNotice('Pick a node or the sketch origin to connect to the selected member.');
     return;
    }
   }else{
    if(constraintFirst===id)return;
    addSketchConstraint(data,constraint as SketchConstraint['type'],constraintFirst,id,pickType==='point'?'points':undefined);
   }
   if(change(data)){
    keepSketchVisible(data);
    setConstraintFirst(null);
    setConstraintPickType(null);
    setNotice(message);
   }
  }catch(error){
   if(error instanceof SketchSolveError||error instanceof LoadPositionError)setConflict({kind:error instanceof LoadPositionError?'load':'solver',message:(error as Error).message,ids:[]});
   else rejectSketch((error as Error).message,[constraintFirst!,id].filter(Boolean));
  }
  return;
 }

 if(tool==='beam'||tool==='strut'){
   // Resolve both endpoints in one edit. A cancelled first pick must never
   // split a member, create an orphan joint, or enter the recovery draft.
   if(!start){
     setStart(p);
     setNotice('');
     return;
   }
   if(Math.hypot(p.x-start.x,p.y-start.y)<1e-8)return;
   if(start.beam&&start.beam===p.beam){setNotice('Both points lie on the same member.');return;}
   const data=copy(m);
   const a=ensureNode(data,start),b=ensureNode(data,p);
   if(a===b)return;
   if(data.beams.some(x=>x.a===a&&x.b===b||x.a===b&&x.b===a)){
     setNotice('These nodes already have a member.');
     return;
   }
   const member:Beam={id:uid(),a,b,family:uid(),...beamDefaults,kind:tool==='strut'?'strut':'beam'};
   data.beams.push(member);
   if(change(data)){
     const end=data.nodes.find(n=>n.id===b)!;
     setSel({type:'beam',id:member.id});
     setStart({x:end.x,y:end.y,node:b});
     setNotice('');
   }
   return;
 }
 if(tool==='connect'){const data=copy(m);if(p.cross){const id=connectCrossing(data,p.cross);change(data);setSel({type:'node',id});setNotice('Crossing connected. Beams remain continuous with independent rotations.');}else if(p.node){edit(d=>d.nodes.find(n=>n.id===p.node)!.joint='pin');setSel({type:'node',id:p.node});}else if(p.beam){const id=ensureNode(data,p);data.nodes.find(n=>n.id===id)!.joint='hinge';change(data);setSel({type:'node',id});setNotice('Internal hinge inserted. All attached ends are moment-released.');}else setNotice('Click a beam crossing, existing node, or a point on a member.');return;}
 if(tool==='support'){const data=copy(m);const id=ensureNode(data,p);data.nodes.find(n=>n.id===id)!.support=defaultSupport;change(data);setSel({type:'node',id});return;}
 if(['force','moment','distributed'].includes(tool)){let member=p.beam,t=p.t;if(p.node){const attached=m.beams.filter(b=>b.a===p.node||b.b===p.node);member=attached[0]?.id;t=attached[0]?.a===p.node?0:1;}if(!member){setNotice('Click directly on a member to place the load.');return;}const l:Load={id:uid(),beam:member,t:t??.5,type:tool as Load['type'],fx:0,fy:tool==='moment'?0:-10,m:tool==='moment'?10:0,case:'Q'};if(l.type!=='distributed'){if(p.node){l.attachment=l.t===0?'start':'end';}else l.position={from:'start',distance:l.t*loadLength(m,l),fixed:true};}edit(d=>d.loads.push(l));choose('select');setSel({type:'load',id:l.id});setCategory('forces');setRight(true);setNotice('Load placed. Double-click its value to edit; drag to relocate.');}}
 function selectAt(e:any,type:'node'|'beam'|'load',id:string){if(drag.current?.moved){e.stopPropagation();return;}if(tool==='select'){e.stopPropagation();setInline(null);setConstraintEditor(null);selectItem({type,id},e.shiftKey);setCategory(type==='load'?'forces':'structure');setResultsPanel(false);setRight(!e.shiftKey);}}
 function pointerDown(e:any,n?:Node){if(e.button===1||tool==='pan'){drag.current={type:'pan',x:e.clientX,y:e.clientY,view:{...view},autoFit:autoFit.current,moved:false};svg.current?.setPointerCapture(e.pointerId);e.preventDefault();}else if(tool==='select'&&n){e.stopPropagation();if(e.shiftKey)return;setSel({type:'node',id:n.id});setMulti([{type:'node',id:n.id}]);drag.current={type:'node',id:n.id,dirty,model:copy(m),x:e.clientX,y:e.clientY,moved:false};}else if(tool==='select'&&e.button===0){const r=canvas.current!.getBoundingClientRect(),a={x:e.clientX-r.left,y:e.clientY-r.top};drag.current={type:'box',a,x:e.clientX,y:e.clientY,add:e.shiftKey,moved:false};setBox({a,b:a});}}
 function memberPointerDown(e:any,b:Beam){if(tool!=='select'||e.button!==0)return;e.stopPropagation();if(e.shiftKey)return;const chosen=multi.some(x=>x.type==='beam'&&x.id===b.id)?multi:[{type:'beam' as const,id:b.id}];setSel({type:'beam',id:b.id});setMulti(chosen);const seeds=chosen.flatMap(x=>x.type==='node'?[x.id]:x.type==='beam'?(()=>{const beam=m.beams.find(b=>b.id===x.id)!;return [beam.a,beam.b];})():[]);drag.current={type:'sketch',seeds,dirty,model:copy(m),world:localPoint(e),x:e.clientX,y:e.clientY,moved:false};}
 function move(e:React.PointerEvent<SVGSVGElement>){
  // Selection and pan have no hover preview. Leave the drawing idle until a drag starts.
  if(!drag.current && (tool==='select'||tool==='pan'))return;
  const p=localPoint(e),sp=screen(p);
  if(tool==='dimension'){setMouse(sp);setShift(e.shiftKey);}
  if(drag.current){const d=drag.current;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>3){d.moved=true;svg.current?.setPointerCapture(e.pointerId);}if(d.type==='pan'){
    if(d.moved)autoFit.current=false;
    setView({...d.view,x:d.view.x+e.clientX-d.x,y:d.view.y+e.clientY-d.y});
  }else if(d.type==='box'){setBox({a:d.a,b:sp});}else if(d.moved){const data=copy<Model>(d.model);try{if(d.type==='sketch'){const dx=p.x-d.world.x,dy=p.y-d.world.y;translateSketch(data,d.seeds,snapValue(dx),snapValue(dy));}else if(d.type==='dimension'){const dim=data.dimensions!.find(x=>x.id===d.id)!;dim.offset=placementOffset(dim,data,screen,sp);}else if(d.type==='load'){const l=data.loads.find(l=>l.id===d.id)!,b=data.beams.find(b=>b.id===l.beam)!;if(l.type==='distributed')return;const a=cadPoint(data,b.a),z=cadPoint(data,b.b);const L=Math.hypot(z.x-a.x,z.y-a.y),station=project(p,a,z).t,tolerance=Math.min(.05,8/(L*view.scale));l.t=station<tolerance?0:station>1-tolerance?1:station;if(l.t===0||l.t===1){l.attachment=l.t===0?'start':'end';delete l.position;}else{delete l.attachment;const from=l.position?.from??'start';l.position={from,distance:(from==='start'?l.t:1-l.t)*L,fixed:true};}}else{const n=data.nodes.find(n=>n.id===d.id)!;n.x=snapValue(p.x);n.y=snapValue(p.y);enforceConstraints(data,d.id);}if(!validModel(data))throw Error('That edit conflicts with the frame geometry.');d.constraintError='';d.changed=true;setM(data);setDirty(true);setConflict(null);}catch(error){d.constraintError=(error as Error).message;}}return;}setHover(snap(p));}
 function cancelDrag(){
   const d=drag.current;
   if(d?.changed){setM(d.model);setDirty(d.dirty);}
   if(d?.type==='pan'){autoFit.current=d.autoFit;setView(d.view);}
   drag.current=null;
   setBox(null);
   setHover(null);
 }
 function pointerUp(){const finished=drag.current;if(drag.current?.type==='box'){const d=drag.current;if(d.moved&&box){const picked=boxSelection(m,box.a,box.b,screen);setMulti(d.add?mergeSelection(multi,picked):picked);setSel(picked.length===1?picked[0]:null);setRight(false);}setBox(null);}if(drag.current?.constraintError)setNotice(drag.current.constraintError);if(drag.current&&drag.current.type!=='pan'&&drag.current.moved&&drag.current.changed){if(validModel(modelRef.current)){setHistory(h=>[...h.slice(-49),finished.model]);setFuture([]);}else{setM(drag.current.model);setNotice('A member cannot have zero length.');}}const d=drag.current;setTimeout(()=>{if(drag.current===d)drag.current=null;},0);}
 function zoom(factor:number){autoFit.current=false;setView(v=>zoomPlanar(v,{x:size.w/2,y:size.h/2},factor));}
 useEffect(()=>{
  const element=svg.current;if(!element)return;
  function wheel(event:WheelEvent){
   event.preventDefault();
   const rect=element!.getBoundingClientRect(),anchor={x:event.clientX-rect.left,y:event.clientY-rect.top};
   const factor=wheelZoomFactor(event.deltaY,event.deltaMode,rect.height);
   autoFit.current=false;
   setView(v=>zoomPlanar(v,anchor,factor));
  }
  element.addEventListener('wheel',wheel,{passive:false});
  return ()=>element.removeEventListener('wheel',wheel);
 },[spatialOpen]);
 function updateNode(key:keyof Node,v:any){const data=copy(m);Object.assign(data.nodes.find(n=>n.id===node!.id)!,{[key]:v});change(data,key==='x'||key==='y'?node!.id:undefined);}
 const unattached=useMemo(()=>{
   const attached=new Set(m.beams.flatMap(b=>[b.a,b.b]));
   return m.nodes.filter(n=>!attached.has(n.id));
 },[m.nodes,m.beams]);

 
 const [spatialEntry,setSpatialEntry]=useState<SpatialEntry>();
 function openSpatial(results=false,entry?:Omit<SpatialEntry,'model'>){
  setSpatialEntry(entry?{...entry,model:m.spatial??blankSpatial}:undefined);
  const destination=results?'spatialResults':'spatial';
  if(tab===destination)return;
  if(start&&['beam','strut'].includes(tool))finishDrawing();
  else choose('select');
  setResultsPanel(false);setTab(destination);
 }
 function openResults(){
  choose('select');setTab('results');setRight(false);setResultsPanel(false);setInline(null);
 }
 const pickingSketch=tab==='model'&&(tool==='constraint'||tool==='dimension');
 const toolHint=tool==='constraint'?(constraintFirst?'Pick the second geometry · Escape clears selection':`Pick ${constraint==='connect'?'a point and a second point, member, or midpoint':constraint==='horizontal'||constraint==='vertical'?'one line or two points':'two lines'} for ${constraint}`):tool==='dimension'?(pick.points.length===1&&pick.members.length===1?'Click to place the perpendicular distance':pick.points.length===2?'Move preview · click to place · Shift = aligned':pick.members.length===2?'Move to choose the angle sector · click to place':pick.members.length?'Click to place length, pick a point for distance, or pick a second line for an angle':pick.points.length?'Pick a second point or a member':'Pick two points for a distance, or a member for its length.'):tool==='beam'||tool==='strut'?(start?'Click the next endpoint · Enter finishes · Escape cancels preview':'Click a start point · snap preview shows connections'):tool==='connect'?'Click a crossing to join beams, or a member to insert an internal hinge':tool==='support'?'Click a node or any point on a member to add a support':tool==='select'?'Ctrl-click a member or two items for constraints · double-click values to edit':tool==='pan'?'Drag to pan the drawing':'Click anywhere on a member to place a load';
 const notification = notice && <div className="toast" role="status">
  <span>{notice}</span>
  <button aria-label="Dismiss notification" onClick={()=>setNotice('')}><X size={16}/></button>
 </div>;
 return <UnitContext.Provider value={unitPreferences}><main className="studio" ref={studioRef}>
 <StudioHeader title={title} rename={value=>{setTitle(value);setDirty(true);}} dirty={dirty}
   saved={!!projectId} error={storageError} menu={mainMenu} setMenu={setMainMenu}
   open={id=>id==='projects'?listProjects():setModal(id)}
   undo={undo} redo={redo} save={()=>save()} canUndo={!!history.length} canRedo={!!future.length}
   tab={tab} switchTab={id=>{
     if(id==='model'){setTab('model');setResultsPanel(false);}
     else if(id==='results')openResults();
     else openSpatial(id==='spatialResults');
   }}/>
 {spatialOpen?<Suspense fallback={<p role="status">Opening 3D Model…</p>}>
  {tab==='spatialResults'?<SpatialResults key={projectSession} model={m.spatial??blankSpatial} onBack={()=>openSpatial()} onReviewConnections={diagnostic=>openSpatial(false,{review:true,diagnostic})} onInspectInstability={pick=>openSpatial(false,{pick})} onChange={changeSpatial}/>:<SpatialWorkspace entry={spatialEntry} key={projectSession} model={m.spatial??blankSpatial} onChange={changeSpatial}/>}
 </Suspense>:<>
 <PlanarRibbon results={tab==='results'} tool={tool} constraint={constraint} diagram={resultView} tree={treeOpen} visible={visibilityOpen}
  onTree={()=>setTreeOpen(!treeOpen)} onVisibility={()=>setVisibilityOpen(!visibilityOpen)} onTool={t=>{choose(t);if(t==='select')setRight(false);}}
  onConstraint={startRibbonConstraint} onSections={()=>setModal('beamLibrary')} onAudit={()=>setModal('audit')}
  onDiagram={id=>{setResultView(id);setRight(false);}} onReport={()=>setModal('reversals')} onOptions={()=>{setRight(false);setResultsPanel(!resultsPanel);}}>
  <RibbonGroup label="Analysis"><div className="ribbon-inputs"><label>Analysis model<select aria-label="Analysis model" value={analysisMode} onChange={e=>{setAnalysisMode(e.target.value as any);setPhase('loaded');}}><option value="material">Material · load / unload</option><option value="elastic">Linear elastic</option></select></label>{analysisMode==='material'&&<label>Deformation view<select aria-label="Deformation view" value={materialPhase} onChange={e=>setPhase(e.target.value as any)}><option value="loaded">Under applied loads</option><option value="unloaded" disabled={!materialResponse?.unloaded}>After unloading · permanent set</option></select></label>}<label>Load combination<select aria-label="Load combination" value={combo} onChange={e=>setCombo(e.target.value)}>{[['Service','Service · all loads'],['ULS','Factored · ULS'],['G only','Permanent only'],['Q only','Variable only'],['W only','Wind only']].map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label></div></RibbonGroup>
  {['M','V','N','u'].includes(resultView)&&<RibbonGroup label="Diagram scale"><div className="ribbon-scale"><input aria-label="Diagram magnification" title="Adjust the magnification of this result diagram" type="range" min="15" max="150" value={resultScale} onChange={e=>setResultScale(+e.target.value)}/><button disabled={!result||!currentDiagram} title="Fit this diagram to its current maximum" onClick={()=>{if(result&&currentDiagram){diagramScales.current.fit(currentDiagram,result,view.scale);refreshScales(v=>v+1);}}}>Fit diagram</button></div></RibbonGroup>}
 </PlanarRibbon>
 <div className={`workspace cad-workspace ribbon-workspace ${treeOpen?'with-tree':''} ${docked&&right?'docked':''} ${tab==='results'?'results-mode':''}`}>
 {treeOpen&&<ModelTree model={m} selected={multi.length?multi:sel?[sel]:[]} onClose={()=>setTreeOpen(false)} onSelect={selectFromTree}/>}

 <section className="canvas-area" ref={canvas} onPointerDownCapture={()=>{if(treeOpen&&compactScreen.matches)setTreeOpen(false);}}>
 {pickingSketch&&!inline&&!constraintEditor&&<PickPrompt label={tool==='dimension'?'Dimension':'Constraint'}>{toolHint}</PickPrompt>}
 <div className="canvas-top" ref={visibilityControls}>{visibilityOpen&&<div id="visibility-options" className="visibility-bar" role="group" aria-label="Drawing visibility"><label><input type="checkbox" checked={showDimensions} onChange={e=>setShowDimensions(e.target.checked)}/>Dimensions</label><label><input type="checkbox" checked={showConstraints} onChange={e=>{setShowConstraints(e.target.checked);if(!e.target.checked)setConstraintEditor(null);}}/>Constraints</label><label><input type="checkbox" checked={showLoads} onChange={e=>setShowLoads(e.target.checked)}/>Forces</label><label><input type="checkbox" checked={labels} onChange={e=>setLabels(e.target.checked)}/>Names</label><label><input type="checkbox" checked={showOrigin} onChange={e=>setShowOrigin(e.target.checked)}/>Sketch origin</label><label><input type="checkbox" checked={grid} onChange={e=>setGrid(e.target.checked)}/>Grid</label>{!analysis&&<label><input type="checkbox" checked={snapGrid} onChange={e=>setSnapGrid(e.target.checked)}/>Snap to grid</label>}</div>}</div>
 {tab==='results'&&analysisMode==='material'&&!rangeInvalid&&!computed.error&&<button className="material-status-pill" style={{color:materialResponse?responseColors[materialResponse.status]:undefined}} onClick={()=>{setResultsPanel(true);setRight(false);}}>{materialBusy?(livePreview?'Live elastic preview · material updating…':'Calculating material response…'):materialResponse?responseLabel(materialResponse,m):'Material analysis needs attention'}</button>}
 {tab==='results'&&rangeInvalid&&rangeAssessment&&<AnalysisRangeWarning model={m} assessment={rangeAssessment} material={materialResponse} acceptedLoad={acceptedLoad} rangeField={rangeField} displacementMm={materialResponse?.rangeStop?.displacementMm??rawComputed.result?.maxDisplacement} pending={materialBusy}/>}
 {tab==='results'&&resultsPanel&&<aside className="right-panel floating-panel result-options" aria-label="Result options"><div className="panel-title">{{stress:'NORMAL STRESS',M:'BENDING MOMENT',V:'SHEAR FORCE',N:'AXIAL FORCE',u:'DEFLECTION',R:'REACTIONS'}[resultView]}<button aria-label="Close result options" onClick={()=>setResultsPanel(false)}><X size={15}/></button></div><div className="property-section">{analysisMode==='material'&&materialResponse&&<MaterialResults result={materialResponse} model={m} title={title} factors={factors}/>}<div className="elastic-note"><b>{analysisMode==='material'?'Material response':'Elastic deflection'} · {quantity(unitPreferences,'deflection').unit}</b><p>{analysisMode==='material'?'Member colours show the percentage of yield stress. A range warning switches the scale to the model limits shown in the warning. Applied-load arrows stay red. The deflection curve has its own scale.':'Linear elasticity predicts recoverable deflection only. Select Material loading & unloading to calculate permanent set.'}</p></div><p className="muted">Double-click an existing load or dimension to edit its value on the drawing.</p></div></aside>}
 <svg ref={svg} data-sketch-surface="2D" onClickCapture={quickClick} onPointerDownCapture={e=>{
   if(bulkSection||tab==='model' && e.button===0 && (e.ctrlKey||e.metaKey)){e.stopPropagation();drag.current=null;}
   else if(quickPicks){setQuick(null);}
  }} className={'drawing tool-'+tool} width="100%" height="100%" onClick={canvasClick} onPointerDown={e=>pointerDown(e)} onPointerMove={move} onPointerUp={pointerUp} onPointerCancel={cancelDrag} onPointerLeave={()=>!drag.current&&setHover(null)} aria-label="Interactive frame drawing" role="application">
 <defs><pattern id="minorGrid" data-grid-step={gridStep} x={view.x%gridMinor} y={view.y%gridMinor} width={gridMinor} height={gridMinor} patternUnits="userSpaceOnUse"><path d={`M ${gridMinor} 0 L 0 0 0 ${gridMinor}`} fill="none" stroke="color-mix(in srgb, var(--line) 52%, var(--canvas-bg))" strokeWidth=".6"/></pattern><pattern id="majorGrid" x={view.x%gridMajor} y={view.y%gridMajor} width={gridMajor} height={gridMajor} patternUnits="userSpaceOnUse"><path d={`M ${gridMajor} 0 L 0 0 0 ${gridMajor}`} fill="none" stroke="var(--line)" strokeWidth=".85"/></pattern><marker id="forceArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill={forceColor}/></marker><marker id="reactionArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--info)"/></marker></defs>
 <rect width="100%" height="100%" fill="var(--canvas-bg)"/>{grid&&<><rect width="100%" height="100%" fill="url(#minorGrid)"/><rect width="100%" height="100%" fill="url(#majorGrid)"/></>}
 {tab==='results'&&<StressGradients model={m} field={stressField} screen={screen}/>}
 {m.beams.map((b,i)=>{const a=screen(nodesById.get(b.a)!),z=screen(nodesById.get(b.b)!),selected=sel?.type==='beam'&&sel.id===b.id||multi.some(x=>x.type==='beam'&&x.id===b.id);const segment=visibleSegment(a,z,size.w,size.h);if(!segment)return null;const name=annotation.names.get(b.id);
  return <g key={b.id} data-member={b.id} data-material-state={materialResponse?.memberStates[b.id].state} data-sketch-state={conflictBeams.has(b.id)?'conflict':mobility.fixedBeams.has(b.id)?'fully-constrained':'underconstrained'} onPointerDown={e=>memberPointerDown(e,b)} className={pick.members.includes(b.id)||constraintFirst===b.id?'picked-member':''} onClick={e=>selectAt(e,'beam',b.id)}><line {...segment} stroke={pickingSketch&&hover?.beam===b.id?'color-mix(in srgb, var(--accent) 30%, transparent)':'transparent'} strokeWidth={pickingSketch&&hover?.beam===b.id?10:20}/><line {...segment} stroke={tab==='results'?(rangeInvalid?utilisationColor(rangeField?.memberUtilisation?.[b.id]):resultView==='u'?'var(--muted)':`url(#member-stress-${i})`):conflictBeams.has(b.id)?'var(--danger)':pick.members.includes(b.id)||constraintFirst===b.id?'var(--accent)':mobility.fixedBeams.has(b.id)?'var(--ink)':'light-dark(#2464bc, #7db3ff)'} strokeWidth={tab==='results'&&resultView==='stress'?6:selected?5:3} strokeDasharray={b.kind==='strut'?'8 5':undefined} strokeLinecap="round"/><title>{annotation.captions.get(b.id)}</title>{name&&<g><rect x={name.x-name.width/2} y={name.y-9} width={name.width} height="18" rx="4" fill="var(--canvas-bg)" opacity=".94"/><text className="beam-label" x={name.x} y={name.y+4} textAnchor="middle">{name.text}</text></g>}{[b.releaseA,b.releaseB].map((r,j)=>r&&<circle key={j} cx={(j?z:a).x*.98+(j?a:z).x*.02} cy={(j?z:a).y*.98+(j?a:z).y*.02} r="5" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2"/>)}</g>;})}
 {showConstraints&&(m.constraints??[]).map((c,i)=>{const marker=annotation.constraints.get(c.id);if(!marker)return null;const {x,y}=marker;return <g className={'geometry-marker '+(c.suppressed?'constraint-suppressed':'')} data-constraint={c.id} data-suppressed={c.suppressed?'true':'false'} key={c.id} onPointerDown={e=>e.stopPropagation()} onClick={e=>editConstraint(c.id,true,e)}><LabelLeader label={marker}/><rect x={x-24} y={y-9} width="48" height="19" rx="4" fill="var(--panel)" stroke="var(--line)"/><text x={x} y={y+4} textAnchor="middle" fontSize="10" fill="var(--gas)">{`C${i+1} · ${c.type==='collinear'?'line':'90°'}`}</text></g>;})}
 {cross.map((c,i)=>{const p=screen(c);return <g key={i} className="cross-marker" onClick={e=>{if(tool==='select'){e.stopPropagation();setModal('audit');}}}><circle cx={p.x} cy={p.y} r="10" fill="var(--warn-bg)" stroke="var(--warn)" strokeDasharray="3 3"/><text x={p.x} y={p.y+4} textAnchor="middle" fill="var(--warn)" fontSize="13">×</text></g>;})}
 {result&&currentDiagram&&currentDiagram!=='u'&&m.beams.map(beam=>{
   const samples=diagramSamples.get(beam.id),caption=annotation.peaks.get(beam.id);
   if (!samples || !caption) return null;
   const a=screen(nodesById.get(beam.a)!),b=screen(nodesById.get(beam.b)!);
   const length=Math.hypot(b.x-a.x,b.y-a.y)||1;
   const nx=(b.y-a.y)/length,ny=(a.x-b.x)/length;
   const points=samples.map(sample=>{
     const p=screen(sample);
     const d=diagramPixels(sample[currentDiagram],diagramReference,amplitude,view.scale);
     return `${p.x+nx*d},${p.y+ny*d}`;
   });
   return <g key={beam.id} pointerEvents="none">
     <polygon points={`${a.x},${a.y} ${points.join(' ')} ${b.x},${b.y}`}
       fill="color-mix(in srgb, var(--ok) 13%, transparent)" stroke="var(--ok)" strokeWidth="1.2"/>
     <LabelLeader label={caption}/>
     <text className="result-label" textAnchor="middle" x={caption.x} y={caption.y+4}>{caption.text}</text>
   </g>;
 })}
 {result&&resultView==='u'&&<DeflectionField model={m} result={result} screen={screen} scale={amplitude} reference={diagramReference} cameraScale={view.scale}/>}
 {fieldResult&&resultView==='stress'&&<StressLabels model={m} field={stressField} screen={screen}/>}
 {m.nodes.map((n,i)=>{const p=screen(n),number=annotation.numbers.get(n.id),selected=sel?.type==='node'&&sel.id===n.id||multi.some(x=>x.type==='node'&&x.id===n.id);return <g key={n.id} data-node={n.id} data-sketch-state={mobility.fixedNodes.has(n.id)?'fully-constrained':'underconstrained'} onClick={e=>selectAt(e,'node',n.id)} onPointerDown={e=>pointerDown(e,n)} className="node"><title>{'N'+(i+1)}</title><circle cx={p.x} cy={p.y} r="13" fill="transparent"/>{n.support!=='free'&&<g transform={`translate(${p.x} ${p.y})`} color="var(--muted)"><SupportGlyph type={n.support}/></g>}{selected&&<circle cx={p.x} cy={p.y} r="13" fill="color-mix(in srgb, var(--accent) 12%, transparent)" stroke="var(--accent)" strokeWidth="1"/>}<circle cx={p.x} cy={p.y} r={n.joint==='rigid'?4.5:7} fill={n.joint==='rigid'?(mobility.fixedNodes.has(n.id)?'var(--ink)':'light-dark(#2464bc, #7db3ff)'):'var(--surface)'} stroke={mobility.fixedNodes.has(n.id)?'var(--ink)':'light-dark(#2464bc, #7db3ff)'} strokeWidth={n.joint==='rigid'?1.5:2.5}/>{n.joint==='pin'&&<circle cx={p.x} cy={p.y} r="2" fill="var(--accent)"/>}{number&&<text x={number.x} y={number.y+4} className="node-label" textAnchor="middle">{number.text}</text>}</g>;})}
 {annotation.positionLabel&&<LabelLeader label={annotation.positionLabel}/>}
 {visibleLoads&&<LoadLayer labels={annotation.loadLabels} reachedStep={loadStep} factors={factors} color={forceColor} model={m} screen={screen} selected={load?.id} positionLabel={annotation.positionLabel} onSelect={(id,e)=>selectAt(e,'load',id)} onDrag={(id,e)=>annotationDrag('load',id,e)} onEdit={(id,type,e)=>editInline(type,id,e)}/>}
 {reactions&&reactionResult&&<ReactionLayer labels={annotation.reactionLabels} model={m} result={reactionResult} screen={screen} width={size.w} reachedStep={partialStep}/>}
 {showDimensions&&<DimensionLayer model={m} screen={screen} conflictId={conflict?.dimension} onDrag={(id,e)=>annotationDrag('dimension',id,e)} onEdit={(id,e)=>editInline('dimension',id,e)}/>}
 {candidate&&<DimensionLayer model={m} screen={screen} preview={candidate}/>}
 {showOrigin&&(()=>{const p=screen({x:0,y:0});return <g className="sketch-origin" data-origin="true" pointerEvents="none"><path d={`M${p.x-9} ${p.y}h18 M${p.x} ${p.y-9}v18`} stroke="var(--gas)" strokeWidth="1.5"/><circle cx={p.x} cy={p.y} r="4" fill="var(--surface)" stroke="var(--gas)"/><text x={p.x} y={p.y-28} textAnchor="middle" fontSize="11" fill="var(--gas)" pointerEvents={tab==='model'?'auto':'none'} style={{cursor:'crosshair'}} onPointerDown={e=>e.stopPropagation()} onClick={e=>{if(['dimension','constraint'].includes(tool)){e.stopPropagation();canvasClick(e,{x:0,y:0,node:ORIGIN});}}}>{labels?'Origin':'O'}<title>Nonstructural sketch origin · select this label to dimension from it</title></text></g>;})()}
 {midpoints.map(midpoint=>{
  const p=screen(midpoint),selected=constraintPickType==='midpoint'&&constraintFirst===midpoint.beam;
  const active=selected||hover?.midpoint&&hover.beam===midpoint.beam;
  return <path key={midpoint.beam} data-midpoint={midpoint.beam} d={`M${p.x} ${p.y-5} l5 5 -5 5 -5 -5 Z`}
   fill={active?'var(--accent)':'var(--surface)'} stroke="var(--accent)" strokeWidth="1.5" pointerEvents="none"/>;
 })}
 {[...pick.points,...(tool==='constraint'&&constraintPickType==='point'&&constraintFirst&&cadPoint(m,constraintFirst)?[constraintFirst]:[])].map(id=>{const p=screen(cadPoint(m,id));return <circle key={id} cx={p.x} cy={p.y} r="12" fill="color-mix(in srgb, var(--accent) 12%, transparent)" stroke="var(--accent)" strokeWidth="2" pointerEvents="none"/>;})}
 {(m.sketchConstraints??[]).map(c=>{const b=m.beams.find(b=>b.id===c.a),p=c.type==='coincident'||isMemberPointConstraint(c)?screen(cadPoint(m,c.a)):c.scope==='points'?screen({x:(cadPoint(m,c.a).x+cadPoint(m,c.b!).x)/2,y:(cadPoint(m,c.a).y+cadPoint(m,c.b!).y)/2}):b?screen({x:(cadPoint(m,b.a).x+cadPoint(m,b.b).x)/2,y:(cadPoint(m,b.a).y+cadPoint(m,b.b).y)/2}):null;return p&&showConstraints?<g key={c.id} className={'sketch-constraint-marker '+(c.suppressed?'constraint-suppressed':'')} data-constraint={c.id} data-suppressed={c.suppressed?'true':'false'} onPointerDown={e=>e.stopPropagation()} onClick={e=>editConstraint(c.id,false,e)}><rect x={p.x-12} y={p.y+12} width="24" height="20" rx="4"/><text x={p.x} y={p.y+26} textAnchor="middle">{{horizontal:'—',vertical:'│',equal:'=',parallel:'∥',perpendicular:'⊥',collinear:'⋯',coincident:'⊙',pointOnMember:'⊙',midpoint:'◇'}[c.type]}</text><title>{c.type==='pointOnMember'?'Point on member':c.type==='midpoint'?'Midpoint':c.type} constraint{c.suppressed?' · suppressed':''} · click to manage</title></g>:null;})}
 {start&&<circle cx={screen(start).x} cy={screen(start).y} r={5} fill="var(--surface)" stroke="var(--accent)" strokeWidth={2} pointerEvents="none"/>}
 {start&&hover&&(()=>{const line=visibleSegment(screen(start),screen(hover),size.w,size.h);return line&&<line {...line} stroke="var(--accent)" strokeWidth="2" strokeDasharray="6 5" pointerEvents="none"/>;})()}
 {hover&&!candidate&&tool!=='select'&&tool!=='pan'&&<g pointerEvents="none"><circle cx={screen(hover).x} cy={screen(hover).y} r="10" fill="color-mix(in srgb, var(--accent) 12%, transparent)" stroke="var(--accent)" strokeDasharray={hover.node?undefined:'3 3'}/><rect x={screen(hover).x+16} y={screen(hover).y-36} width="230" height="24" rx="5" fill="var(--accent)"/><text x={screen(hover).x+24} y={screen(hover).y-20} fontSize="10" fill="var(--on-accent)">{hover.label}</text></g>}
 {box&&<rect className="selection-box" x={Math.min(box.a.x,box.b.x)} y={Math.min(box.a.y,box.b.y)} width={Math.abs(box.b.x-box.a.x)} height={Math.abs(box.b.y-box.a.y)} fill={box.b.x<box.a.x?"color-mix(in srgb, var(--ok) 12%, transparent)":"color-mix(in srgb, var(--info) 12%, transparent)"} stroke={box.b.x<box.a.x?"var(--ok)":"var(--info)"} strokeDasharray={box.b.x<box.a.x?"5 3":undefined} pointerEvents="none"/>}
 </svg>
 {tab==='model'&&quickPicks&&(quickPicks.picks.length===2||quickPicks.picks[0]?.type==='member')&&
  <SketchActionMenu at={quickPicks.at} picks={quickPicks.picks} space="2D" mode="constraint" actions={planarActions(m,quickPicks.picks)}
   describe={p=>p.id===ORIGIN?'Origin':p.type==='node'?'N'+(m.nodes.findIndex(n=>n.id===p.id)+1):'B'+(m.beams.findIndex(b=>b.id===p.id)+1)}
   error={quickPicks.error} onAction={applyQuickConstraint} onClose={()=>{setQuick(null);setMulti([]);}}/>}
 {bulkSection&&<div className="section-target-bar" role="region" aria-label="Apply section to multiple members"><strong>{bulkSection.name}</strong><span>Click members to select · {multi.length} selected</span><button disabled={!multi.length} onClick={finishSections}>Apply section</button><button onClick={()=>choose('select')}>Cancel</button></div>}
 {multi.length>1&&!quickPicks&&!bulkSection&&<div className="multi-selection" role="status"><BoxSelect size={15}/>{multi.length} selected{tab==='model'&&<button onClick={remove}><Trash2 size={14}/>Delete selection</button>}<button onClick={()=>{setMulti([]);setSel(null);}}>Clear</button></div>}
 {constraintEditor&&(()=>{const c=constraintEditor.legacy?m.constraints?.find(c=>c.id===constraintEditor.id):m.sketchConstraints?.find(c=>c.id===constraintEditor.id);if(!c)return null;const title=c.type==='rightAngle'?'Perpendicular':c.type==='coincident'?'Connect':c.type==='pointOnMember'?'Point on member':c.type==='midpoint'?'Midpoint':c.type,ids='reference'in c?[c.reference,c.target]:[c.a,c.b].filter(Boolean),pointNames=!('reference'in c)&&(c.type==='coincident'||('scope'in c&&c.scope==='points')),description=ids.map((id,index)=>id===ORIGIN?'Origin':pointNames||index===0&&!('reference'in c)&&isMemberPointConstraint(c)?`N${m.nodes.findIndex(n=>n.id===id)+1}`:`B${m.beams.findIndex(b=>b.id===id)+1}`).join(' ↔ ');return <section className="constraint-popover" role="dialog" aria-label="Constraint controls" style={{left:constraintEditor.x,top:constraintEditor.y}} onPointerDown={e=>e.stopPropagation()}><div className="constraint-popover-head"><strong>{title}</strong><button aria-label="Close constraint controls" onClick={()=>setConstraintEditor(null)}><X size={14}/></button></div><p>{description}</p><small>{c.suppressed?'Suppressed · not applied to the sketch':'Active sketch constraint'}</small><button className="constraint-action" onClick={()=>toggleConstraint(c.id,!c.suppressed)}>{c.suppressed?'Re-enable constraint':'Suppress constraint'}</button><button className="constraint-action remove" onClick={()=>deleteConstraint(c.id,constraintEditor.legacy)}><Trash2 size={13}/>Remove constraint</button></section>;})()}
 {inline&&(inline.type==='dimension'?m.dimensions?.some(d=>d.id===inline.id):m.loads.some(l=>l.id===inline.id))&&
  <InlineEditor key={inline.type+inline.id} model={m} target={inline}
   onApply={(value,direction,driving)=>applyAnnotation(inline,value,direction,driving)}
   onClose={()=>setInline(null)} onDelete={inline.type==='dimension'&&tab==='model'?()=>{if(deleteDimension(inline.id))setInline(null);}:undefined}/>}
 {tab==='results'&&!rangeInvalid&&fieldResult&&<ResultFieldLegend model={m} result={fieldResult} field={stressField} deflection={resultView==='u'&&!acceptedResult} preview={livePreview} elastic={analysisMode==='elastic'||livePreview} referenceMaximum={resultView==='u'?diagramReference?.maximum:undefined}/>}
 <div className="canvas-bottom"><div className="axis" aria-hidden="true"><span>↑ y</span><span>→ x</span></div><div className="canvas-bottom-actions"> {result&&<div className="analysis-summary"><span><small>MAX DEFLECTION</small><b>{display(m,result.maxDisplacement/1000,'deflection')}</b></span><span><small>MAX |M|</small><b>{display(m,result.maxMoment,'moment')}</b></span></div>}<div className="zoom" role="group" aria-label="Zoom controls"><button title="Zoom out" aria-label="Zoom out" onClick={()=>zoom(1/zoomButtonFactor)}><ZoomOut size={16}/></button><span>{(view.scale/68*100).toLocaleString('nl-NL',{maximumFractionDigits:view.scale<1?5:0})}%</span><button title="Zoom in" aria-label="Zoom in" onClick={()=>zoom(zoomButtonFactor)}><ZoomIn size={16}/></button><span className="divider"/><button title="Fit drawing (Ctrl+0)" aria-label="Fit drawing" onClick={()=>fit()}><Maximize size={16}/></button></div></div></div><div className={"canvas-legend "+(tab==='results'?'results-connection-legend':'')}><span className="cad-state-key"><i className="underconstrained-dot"/>Free / floating</span><span className="cad-state-key"><i className="constrained-dot"/>Fully constrained</span><span className="cad-state-key"><i className="conflict-dot"/>Conflict</span><span><i className="rigid-dot"/>Rigid joint</span><span><i className="pin-dot"/>Pinned connection</span><span><i className="cross-dot"/>Unconnected crossing</span></div>
 {conflict&&<div className={'sketch-conflict-banner '+(conflict.kind==='load'||conflict.kind==='solver'?'non-geometric-error':'')} role="alert"><span><b>{conflict.kind==='load'?'Load position blocks this edit':conflict.kind==='solver'?'Edit could not be resolved':'Constraint conflict'}</b>{conflict.message}{conflict.kind==='load'&&conflict.pendingDimension&&conflict.loadIds?.length&&<button className="resolve-load-position" onClick={attachBlockedLoads}>Attach blocking loads to member ends and apply</button>}</span><button aria-label="Dismiss constraint error" onClick={()=>setConflict(null)}><X size={16}/></button></div>}
 {tab==='model'&&analysisIssue&&<button className="model-analysis-alert" title={analysisIssue} onClick={openResults}>
  <AlertTriangle size={14}/> Analysis needs attention
 </button>}
 {tab==='results'&&computed.error&&<div className="analysis-banner error" role="alert">
  <strong>Analysis needs attention</strong><span>{computed.error}</span>
  {/^Unstable frame/i.test(computed.error)&&cross.length>0&&<span>
   Review {cross.length} member intersection{cross.length===1?'':'s'} without a shared joint under Building → Connections. Check the supports and end releases along the load path.
  </span>}
  <button onClick={()=>{setTab('model');}}>Back to model</button>
 </div>}
 </section>
 {right&&<aside className={'right-panel floating-panel '+(docked?'is-docked':'')} aria-label={category+' panel'}><div className="panel-title">{category==='forces'?'Load properties':tool==='support'&&!node?'Place support':beam?'Member properties':node?'Joint properties':'Properties'}<div><button title={docked?'Float panel':'Dock panel'} aria-label={docked?'Float panel':'Dock panel'} onClick={()=>setDocked(!docked)}>{docked?<PinOff size={14}/>:<Pin size={14}/>}</button><button title="Close tools" onClick={()=>setRight(false)}><X size={15}/></button></div></div>
 {category==='structure'&&tool==='support'&&!node&&<div className="property-section"><SupportPalette value={defaultSupport} onChange={setDefaultSupport}/><p className="palette-hint">Choose a symbol, then click a node or member on the drawing.</p></div>}

 {category==='structure'&&node?<><div className="selection-head"><span className="selection-icon"><Link2 size={22}/></span><div><h2>Node N{m.nodes.indexOf(node)+1}</h2><p>{connectedCount} connected {connectedCount===1?'member':'members'}</p></div></div><div className="property-section"><h3>POSITION</h3><div className="field-grid"><NumberField model={m} label="X position" unit="m" value={node.x} onChange={v=>updateNode('x',v)}/><NumberField model={m} label="Y position" unit="m" value={node.y} onChange={v=>updateNode('y',v)}/></div></div><div className="property-section"><h3>CONNECTION</h3><label>Joint behaviour<select value={node.joint} onChange={e=>updateNode('joint',e.target.value)}><option value="rigid">Rigid · common rotation</option><option value="pin">Pin · independent beam rotations</option><option value="hinge">Internal hinge · release all ends</option></select></label><div className="info-card"><Link2 size={16}/><p>{node.joint==='pin'?'Translations are shared. Each continuous beam keeps its own rotation through this joint.':node.joint==='hinge'?'All attached member ends rotate independently. No bending moment is transferred.':'Attached beams share translation and rotation. Bending moment is transferred.'}</p></div><JointContinuity model={m} node={node}/><h3>ATTACHED SEGMENTS</h3>{m.beams.filter(b=>b.a===node.id||b.b===node.id).map(b=><button className="attached" key={b.id} onClick={()=>setSel({type:'beam',id:b.id})}><span className="connected-check"><Check size={12}/></span>B{m.beams.indexOf(b)+1} <small>{b.profile}</small><ChevronRight size={13}/></button>)}</div><div className="property-section"><h3>SUPPORT</h3><SupportPalette value={node.support} onChange={v=>updateNode('support',v)}/><small>Use “Imposed Y displacement” below for support settlement.</small>{node.support==='spring'&&<NumberField model={m} label="Spring stiffness" min={0.0001} unit="kN/m" value={node.spring??10000} onChange={v=>updateNode('spring',v)}/>} {['pinned','roller','fixed','guided'].includes(node.support)&&<NumberField model={m} label="Imposed Y displacement" unit="mm" value={node.settlement??0} onChange={v=>updateNode('settlement',v)}/>}</div></>:
 category==='structure'&&beam?<MemberSettings key={beam.id} model={m} beam={beam} onChange={change} onSections={()=>setModal('beamLibrary')} onContinuity={()=>openGeometry(beam.id)} onNode={id=>{setSel({type:'node',id});setMulti([]);}} libraryVersion={libraryVersion}
 annotations={<MemberAnnotationsPanel model={m} beam={beam} canRemove={tab==='model'}
  onApply={applyAnnotation} onRemoveConstraint={deleteConstraint} onToggleConstraint={toggleConstraint} onRemoveDimension={deleteDimension}/>}/>: category==='forces'&&load?<LoadControls model={m} load={load} onChange={patch=>edit(d=>Object.assign(d.loads.find(l=>l.id===load.id)!,patch))}/>:
 category==='forces'?<div className="property-section"><h3>{tab==='results'?'ADJUST EXISTING LOADS':'APPLIED LOADS'}</h3>{m.loads.map((l,i)=><button className="load-list-item" key={l.id} onClick={()=>{setSel({type:'load',id:l.id});choose('select');}}><ArrowDown size={16}/><span>L{i+1} · {l.type==='force'?'Point force':l.type==='moment'?'Moment':'Distributed load'}<small>{caseNames[l.case]} · B{m.beams.findIndex(b=>b.id===l.beam)+1}</small></span></button>)}{!m.loads.length&&<p className="muted">Choose a load tool, then click a member.</p>}</div>:
 category==='structure'?<div className="property-section"><p className="muted">{tab==='results'?'Select an existing beam or support to adjust it.':'Choose a tool above, or select a beam or support on the drawing.'}</p><button className="tree" onClick={()=>setModal('beamLibrary')}><FolderOpen size={15}/>Sections…</button><button className="tree" onClick={()=>setModal('audit')}><Link2 size={15}/>Connections <span>{cross.length?`${cross.length} to review`:'✓'}</span></button></div>:null}
 {tab==='model'&&sel&&(category==='forces'&&load||category==='structure'&&(node||beam))&&<div className="property-section"><button className="danger" onClick={remove}><Trash2 size={14}/>Delete selected {sel.type}</button></div>}
 </aside>}
</div>
 <footer className="statusbar"><span className="status-hint">{pickingSketch?'Esc clears the current pick or exits the tool':toolHint}</span><span className="model-status"><span>{m.nodes.length} {m.nodes.length===1?'node':'nodes'} · {m.beams.length} {m.beams.length===1?'member':'members'}</span><span className={mobility.dof===0?'sketch-dof fully-defined':'sketch-dof'} title="Sketch freedom; physical supports do not anchor the sketch">{m.nodes.length?mobility.dof===0?'Fully constrained':`${mobility.dof} DOF`:'Empty sketch'}</span></span></footer></>}


 {!modal&&notification}
 <input type="file" accept=".json" hidden ref={file} onChange={e=>{if(e.target.files?.[0])importFile(e.target.files[0]);e.target.value='';}}/>
 {modal&&<StudioDialog label={modal} onClose={()=>setModal('')} notice={notification}><div className="modal-head"><div><span className="tiny">FRAME STUDIO</span><h2>{({settings:'Settings',projects:'Your projects',about:'About Frame Studio',help:'Help & shortcuts',audit:'Connection audit',members:'Members',loads:'Loads',constraints:'Beam continuity',dimensions:'CAD dimensions',reversals:'Load reversals and envelopes',beamLibrary:'Sections'} as any)[modal]}</h2></div><button title="Close dialog" onClick={()=>setModal('')}><X size={21}/></button></div>
 {modal==='settings'&&<SettingsPanel>
   <div className="workspace-settings">
     <AppearanceSettings/>
     <UnitSettingsPanel model={m} onChange={change}/>
     {!spatialOpen&&<>
       <Toggle label="Show sketch origin" checked={showOrigin} onChange={setShowOrigin}/>
       <Toggle label="Show grid" checked={grid} onChange={setGrid}/>
       <Toggle label={`Snap to adaptive grid (${gridLabel})`} checked={snapGrid} onChange={setSnapGrid}/>
     </>}
   </div>
   <p className="muted">Unit preferences are saved with the project. Visibility preferences affect this browser.</p>
 </SettingsPanel>}
 {modal==='reversals'&&<ReversalPanel model={m} factors={factors} title={title} onReversalChange={(id,allowed)=>edit(d=>d.loads.find(l=>l.id===id)!.canReverse=allowed)}/>}
 {modal==='beamLibrary'&&<BeamLibrary model={m} selected={beam?.id} onClose={()=>setModal('')} onApplyMultiple={section=>{choose('select');setSel(null);setBulkSection(section);setRight(false);setModal('');}} onChange={change} onLibraryChange={()=>setLibraryVersion(v=>v+1)}/>}

 {modal==='constraints'&&<ContinuityPanel key={geometrySelection??'all'} model={m} selected={geometrySelection} onChange={change}/>}
 {modal==='projects'&&<ProjectPanel projects={savedProjects} error={storageError} dirty={dirty}
   save={save} download={download} importFile={()=>file.current?.click()} backup={backup}
   start={newFrame} open={openProject} archive={archiveProject}
   discard={()=>{
     setProjectId(null);
     setDirty(false);
     setNotice('You can now open another frame. Your saved projects remain unchanged.');
   }}/>}
 {modal==='about'&&<><p>Frame Studio lets you draw, dimension and analyse 2D and 3D structural frames. Calculations and project storage run in your browser. No account is required.</p><p className="about-license">Copyright © 2026 Frame Studio contributors. Licensed under GNU GPL version 3 only. You may redistribute and modify this program under that license. It is provided without any warranty.</p><div className="project-tools"><a href="./LICENSE.txt" target="_blank" rel="noreferrer">Read GPL-3.0</a><a href="./frame-studio-source.zip" download>Download source code</a><a href="./THIRD_PARTY_NOTICES.txt" target="_blank" rel="noreferrer">Third-party notices</a></div></>}

 {modal==='help'&&<><dl className="shortcut-list">
   <div><dt>Find a command</dt><dd><kbd>Ctrl+K</kbd></dd></div>
   <div><dt>Save project</dt><dd><kbd>Ctrl+S</kbd></dd></div>
   <div><dt>Undo or redo</dt><dd><kbd>Ctrl+Z</kbd> <kbd>Ctrl+Y</kbd></dd></div>
   <div><dt>Fit drawing</dt><dd><kbd>Ctrl+0</kbd></dd></div>
   <div><dt>Select or pan in 2D</dt><dd><kbd>V</kbd> <kbd>H</kbd></dd></div>
   <div><dt>Draw a 2D beam or strut</dt><dd><kbd>B</kbd> <kbd>T</kbd></dd></div>
   <div><dt>Finish or cancel drawing</dt><dd><kbd>Enter</kbd> <kbd>Esc</kbd></dd></div>
  </dl><ol className="guide"><li><b>Draft in 3D.</b> Open 3D Model to draw on a workplane or enter XYZ coordinates. Ctrl-click geometry to choose a constraint. Set driving values with Dimension. Each drawing has its own Results tab.</li><li><b>Draw freely.</b> Choose Beam or Strut. Click start and end points. Keep clicking to extend; Enter finishes the sketch and Escape cancels the unfinished preview. Drag an empty area in Select for box selection: left to right selects contained items, right to left selects crossing items. Shift adds items. The model tree lists components and applied forces. Green snap previews identify existing nodes and members.</li><li><b>Connect intentionally.</b> Crossings stay separate until joined. Use Connect / hinge at the crossing. A pin joins translations and preserves independent rotation for each continuous beam. Click a member interior to insert a fully released internal hinge.</li><li><b>Dimension precisely.</b> Choose Dimension (L) and pick two nodes, or click a member. Move the preview to choose horizontal or vertical measurement; hold Shift for aligned distance. Pick a second line to measure an angle and choose its sector with the mouse. Double-click a dimension label to edit it; drag to move the annotation. Driving values reshape the drawing; reference values only measure. Select the purple origin label to anchor dimensions to the sketch origin. It adds no physical node or support. Blue geometry has remaining sketch freedom; black geometry is fully constrained. A dimensioned shape can still float until anchored to the origin. Drag a member to move its connected sketch. Conflicting or redundant dimensions become driven measurements, with red feedback and an error message. Dimensions never add structural supports or change releases.</li><li><b>Keep geometry aligned.</b> Choose a relationship from the Constraints group in the ribbon, then pick one or two lines on the drawing. Horizontal and vertical work on one line or two picked points. The picked line adjusts first; the wider constrained group moves when necessary. The relationship is maintained during dragging and coordinate edits. Click its symbol on the sketch to suppress, re-enable or remove it. These are drawing constraints, not restraints on the deformed structure. Collinearity does not join beam groups; use the separate continuity action when two connected segments should form one continuous beam.</li><li><b>Place loads anywhere.</b> Choose a force, moment, or distributed load. Click on a member, then edit magnitude, direction and a position dimension directly on the drawing or in the Forces panel.</li><li><b>Analyse and inspect.</b> Results provides bending, shear, axial force, deflection, and reactions. Double-click force and dimension values to adjust them in place. Drag forces along their member and dimensions to a clearer position. Deflection labels use your selected units. Material analysis calculates plastic strain and permanent set by incremental loading and unloading. Green is elastic, orange is plastic, red is an entered material limit or ideal plastic mechanism, and gray is unresolved. Use the three visibility checkboxes to reduce clutter. Report lets you choose which actual loads can reverse, exclude impossible combinations and download a printable report.</li><li><b>Save locally.</b> The save icon stores a named project in this browser. Projects lets you reopen it, save a copy, and export or import JSON backups. Browser storage is specific to this site and device; clearing it removes local projects.</li></ol><div className="scope-note"><b>Analysis scope</b><p>Small displacement, linear elastic Euler–Bernoulli frame analysis. G, Q, W load cases; Service sums them, ULS uses 1,35G + 1,5Q + 1,5W. These are editable modelling scenarios, not a code-compliant combination generator. Material mode adds bilinear distributed-fibre plasticity and unloading; no buckling, second-order effects, connection failure, creep or fracture propagation checks. Section properties and all results require independent verification. Original FrameDesign files cannot be imported.</p></div></>}
 {modal==='audit'&&<><p className="muted">A solid node is rigid. A ring marks a pin or internal hinge. A dashed amber crossing means the members are not connected.</p><div className="audit-summary"><b>{cross.length}</b> unconnected crossings <b>{unattached.length}</b> isolated nodes</div>{cross.length?cross.map((c,i)=><div className="audit-row" key={i}><span><b>B{m.beams.findIndex(b=>b.id===c.a)+1} × B{m.beams.findIndex(b=>b.id===c.b)+1}</b><small>x {fmt(c.x)}, y {fmt(c.y)} m · separate</small></span><button className="primary" disabled={tab==='results'} onClick={()=>{const d=copy(m),id=connectCrossing(d,c);change(d);setSel({type:'node',id});}}>Connect with pin</button></div>):<div className="audit-ok"><Check/>No unconnected crossings.</div>}{m.nodes.filter(n=>m.beams.filter(b=>b.a===n.id||b.b===n.id).length>1).map(n=><button className="project-row" key={n.id} onClick={()=>{setSel({type:'node',id:n.id});setModal('');}}><Link2 size={17}/><span><b>N{m.nodes.indexOf(n)+1} · {n.joint==='pin'?'Crossing pin':n.joint==='hinge'?'Internal hinge':'Rigid joint'}</b><small>{m.beams.filter(b=>b.a===n.id||b.b===n.id).length} connected members</small></span><ChevronRight size={16}/></button>)}</>}
 {modal==='members'&&m.beams.map((b,i)=><button className="project-row" key={b.id} onClick={()=>{setSel({type:'beam',id:b.id});setModal('');}}><MoveUpRight size={17}/><span><b>B{i+1} · {beamGroupName(m,b.family)}</b><small>{b.kind} · {b.profile} · E {fmt(b.E/1e6)} GPa</small></span><ChevronRight size={16}/></button>)}
 {modal==='loads'&&<>{m.loads.length?m.loads.map((l,i)=><button className="project-row" key={l.id} onClick={()=>{setSel({type:'load',id:l.id});setModal('');}}><ArrowDown size={17}/><span><b>L{i+1} · {l.type} · {l.case}</b><small>B{m.beams.findIndex(b=>b.id===l.beam)+1} · {fmt(l.t*100)}% from start</small></span><ChevronRight size={16}/></button>):<p>No loads yet. Choose a load tool, then click a member.</p>}</>}
 </StudioDialog>}
 </main></UnitContext.Provider>;
}
function LabelLeader({label}:{label:Label}) {
 const {x,y,width,anchor}=label;
 if (!anchor) return null;
 const edgeX=Math.max(x-width/2,Math.min(x+width/2,anchor.x));
 const edgeY=Math.max(y-9,Math.min(y+9,anchor.y));
 if (Math.hypot(anchor.x-edgeX,anchor.y-edgeY)<18) return null;
 return <line x1={anchor.x} y1={anchor.y} x2={edgeX} y2={edgeY}
   stroke="var(--muted)" strokeDasharray="2 3" opacity=".8" pointerEvents="none"/>;
}
function NumberField({model,label,unit,value,onChange,min,max}:{model:Model;label:string;unit:string;value:number;onChange:(v:number)=>void;min?:number;max?:number}){const kind=unit==='mm'?'deflection':unit==='m'?'length':'stiffness',q=quantity(getUnits(model),kind),base=unit==='mm'?.001:1;return <ValueField label={label} unit={q.unit} value={value*base/q.factor} min={min===undefined?undefined:min*base/q.factor} max={max===undefined?undefined:max*base/q.factor} onChange={v=>onChange(v*q.factor/base)}/>;}

function Toggle({label,checked,onChange}:{label:string;checked:boolean;onChange:(v:boolean)=>void}){return <label className="toggle-row"><span>{label}</span><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/></label>;}




