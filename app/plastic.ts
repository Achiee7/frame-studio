import {assessResult} from './analysis-validity.ts';
import type {Applicability} from './analysis-validity.ts';
import type {StressPoint} from './result-fields';
import {assembleFrame,solve} from './solver.ts';
import type {Result,Sample} from './solver.ts';
import type {Model,Beam} from './model';
import {sectionForBeam,sectionProperties,geometryError} from './sections.ts';
import {materialForBeam,fiberResponse,validMaterial} from './materials.ts';
import type {Fiber,FiberState} from './materials.ts';
export type FibreTrace={beam:string;element:number;station:number;y:number;strain:number;previousPlastic:number;trial:number;relative:number;increment:number;stress:number;plastic:number;H:number};
export type MaterialResult={rangeStop?:{phase:'loading'|'unloading';factor:number;displacementMm:number;assessment:Applicability};loaded:Result;unloaded?:Result;status:'elastic'|'plastic'|'failed'|'incomplete'|'out-of-range';memberStates:Record<string,{state:'elastic'|'plastic'|'failed';maxStress:number;maxStrain:number;maxPlasticStrain:number;failureLimitSet:boolean}>;loadFactor:number;reachedTarget:boolean;maxResidual?:number;message:string;history:{factor:number;displacement:number;strain:number}[];warnings:string[];failureBeam?:string;equilibriumError:number;trace?:FibreTrace;unloadingHistory:{factor:number;displacement:number;strain:number}[];loadedField:StressPoint[];unloadedField?:StressPoint[]};
export function sectionFibers(b:Beam,layers=48):Fiber[]{
 if(b.kind==='strut')return [{y:0,area:b.A}];
 const g=sectionForBeam(b).geometry;if(!g||geometryError(g))throw Error(`${b.profile}: define a cross-section shape in Sections before calculating plastic deformation. Area and I alone do not determine plastic capacity.`);
 const exact=sectionProperties(g);if(Math.abs(exact.A/b.A-1)>.03||Math.abs(exact.I/b.I-1)>.03)throw Error(`${b.profile}: stored A/I differ from its geometry by more than 3%. Reapply the section before material analysis.`);
 const rounded=(w:number,h:number,r:number,y:number)=>{y=Math.abs(y);if(y>=h/2)return 0;if(!r||y<=h/2-r)return w;return w-2*r+2*Math.sqrt(Math.max(0,r*r-(y-h/2+r)**2));};
 const width=(y:number)=>{const z=Math.abs(y);if(g.shape==='rectangle')return g.b;if(g.shape==='i'){if(z>=g.h/2-g.tf)return g.b;const v=g.h/2-g.tf-z;return g.tw+(g.r&&v<g.r?2*(g.r-Math.sqrt(Math.max(0,g.r*g.r-(g.r-v)**2))):0);}if(g.shape==='rhs')return rounded(g.b,g.h,g.r,y)-rounded(g.b-2*g.t,g.h-2*g.t,g.ri??Math.max(0,g.r-g.t),y);return 2*Math.sqrt(Math.max(0,(g.h/2)**2-y*y))-2*Math.sqrt(Math.max(0,(g.h/2-g.t)**2-y*y));};
 const out:Fiber[]=[];for(let i=0;i<layers;i++)for(const t of [-1/Math.sqrt(3),1/Math.sqrt(3)]){const y=-g.h/2+(i+.5+t/2)*g.h/layers;out.push({y:y/1000,area:Math.max(0,width(y))*g.h/layers/2/1e6});}
 const area=out.reduce((a,f)=>a+f.area,0);out.forEach(f=>f.area*=b.A/area);const I=out.reduce((a,f)=>a+f.area*f.y*f.y,0),scale=Math.sqrt(b.I/I);out.forEach(f=>f.y*=scale);out.push({y:g.h/2000*scale,area:0},{y:-g.h/2000*scale,area:0});return out;
}
function increment(K:number[][],rhs:number[],active:number[]){const scales=active.map(i=>Math.sqrt(Math.abs(K[i][i]))||1),A=active.map((i,r)=>active.map((j,c)=>K[i][j]/scales[r]/scales[c])),b=active.map((i,r)=>rhs[i]/scales[r]);for(let p=0;p<A.length;p++){let pivot=p;for(let i=p+1;i<A.length;i++)if(Math.abs(A[i][p])>Math.abs(A[pivot][p]))pivot=i;if(Math.abs(A[pivot][p])<1e-12)throw Error('singular tangent');[A[p],A[pivot]]=[A[pivot],A[p]];[b[p],b[pivot]]=[b[pivot],b[p]];for(let i=p+1;i<A.length;i++){const f=A[i][p]/A[p][p];if(!f)continue;for(let j=p+1;j<A.length;j++)A[i][j]-=f*A[p][j];b[i]-=f*b[p];}}const x=Array(A.length).fill(0);for(let i=x.length-1;i>=0;i--){let sum=b[i];for(let j=i+1;j<x.length;j++)sum-=A[i][j]*x[j];x[i]=sum/A[i][i];}return active.map((_,i)=>x[i]/scales[i]);}
// Enforce axial equilibrium throughout a uniformly loaded strut:
// sigma(t) = meanStress + stressDrop*(1/2-t). Determine its constant part
// from compatibility of the endpoint extension with the fibre strains.
const strutStations=Array.from({length:33},(_,i)=>({t:i/32,w:(i===0||i===32?.5:1)/32}));
function strutResponse(meanStrain:number,stressDrop:number,states:FiberState[][],m:ReturnType<typeof materialForBeam>){
 const {E}=m,fy=m.fy*1000,H=m.hardening?E*m.hardening/(1-m.hardening):0;
 const offsets=strutStations.map(p=>stressDrop*(.5-p.t));
 const previousMean=states.reduce((sum,s,i)=>sum+strutStations[i].w*s[0].plastic,0);
 let mean=E*(meanStrain-previousMean);
 if(!H){
  const capacity=fy-Math.abs(stressDrop)/2;
  if(capacity < -1e-10*fy)throw Error('plastic mechanism tangent');
  const bounded=Math.max(-Math.max(0,capacity),Math.min(Math.max(0,capacity),mean));
  const strains=states.map((s,i)=>(bounded+offsets[i])/E+s[0].plastic);
  if(bounded!==mean){
   const end=Math.sign(mean)*stressDrop>=0?0:strains.length-1;
   strains[end]+=(mean-bounded)/(E*strutStations[end].w);
  }
  return {strains,tangent:bounded===mean?E:0};
 }
 const evaluate=(stress:number)=>{
  let avg=0,compliance=0;
  const strains=strutStations.map(({w},i)=>{
   const old=states[i][0].plastic,sigma=stress+offsets[i],relative=sigma-H*old;
   const excess=Math.max(0,Math.abs(relative)-fy);
   const strain=sigma/E+old+Math.sign(relative)*excess/H;
   avg+=w*strain;compliance+=w*(1/E+(excess>0?1/H:0));
   return strain;
  });
  return {avg,strains,compliance};
 };
 // Every station has positive compliance. Bracket the monotone compatibility
 // equation, using Newton on its piecewise-linear branches when possible.
 let ev=evaluate(mean);
 let lo=mean-Math.max(0,ev.avg-meanStrain)*E,hi=mean+Math.max(0,meanStrain-ev.avg)*E;
 for(let i=0;i<60&&Math.abs(ev.avg-meanStrain)>1e-14*Math.max(1,Math.abs(meanStrain));i++){
  if(ev.avg>meanStrain)hi=mean;else lo=mean;
  const next=mean-(ev.avg-meanStrain)/ev.compliance;
  mean=next>=lo&&next<=hi?next:(lo+hi)/2;ev=evaluate(mean);
 }
 return {strains:ev.strains,tangent:1/ev.compliance};
}
function integrateStrutStrain(strains:number[],t:number){
 const last=strains.length-1,at=t*last;
 let extension=0;
 for(let i=0;i<Math.ceil(at);i++){
  const part=Math.min(1,at-i);
  extension+=part*(strains[i]+part*(strains[i+1]-strains[i])/2)/last;
 }
 return extension;
}
export function solveMaterial(model:Model,factors:Record<string,number>={G:1,Q:1,W:1},options:{divisions?:number;steps?:number;layers?:number}={}):MaterialResult{
 if(model.beams.length>20)throw Error('Material and unloading analysis currently supports up to 20 members. Elastic analysis supports larger frames.');
 if(model.nodes.some(n=>Math.abs(n.settlement??0)>1e-12))throw Error('Material analysis currently requires zero imposed support settlements. Use elastic analysis for that support condition.');
 const elastic=solve(model,factors); // Detect an initially unstable frame before plasticity can be blamed.
 const sys=assembleFrame(model,factors,options.divisions??8,true),{elements,keys,K:elasticK,F,fixed,size}=sys;
 const active=keys.map((_,i)=>i).filter(i=>!fixed.has(i)&&elasticK[i].some(x=>Math.abs(x)>1e-12));
 const mat=new Map(model.beams.map(b=>[b.id,materialForBeam(b)])),fib=new Map(model.beams.map(b=>[b.id,sectionFibers(b,options.layers??48)]));
 for(const m of mat.values())if(!validMaterial(m))throw Error('Check the selected material properties and failure limits.');
 const stations=[{t:0,w:1/6},{t:.5,w:2/3},{t:1,w:1/6}];
 const stationSets=elements.map(e=>e.beam.kind==='strut'&&e.qx!==0?strutStations:stations);
 type State=FiberState[][][];let states:State=elements.map((e,i)=>stationSets[i].map(()=>fib.get(e.beam.id)!.map(()=>({plastic:0,yielded:false}))));
 function assemble(U:number[],previous:State,loadFactor=0){
  const axialStrains:(number[]|undefined)[]=[];
  const K=Array.from({length:size},()=>Array(size).fill(0)),internal=Array(size).fill(0),trial:State=[],localForces:number[][]=[],memberStates:MaterialResult['memberStates']={},points:StressPoint[]=[];let failed:string|undefined,trace:FibreTrace|undefined;
  model.beams.forEach(b=>memberStates[b.id]={state:'elastic',maxStress:0,maxStrain:0,maxPlasticStrain:0,failureLimitSet:mat.get(b.id)!.fu!==undefined||mat.get(b.id)!.ultimateStrain!==undefined});
  elements.forEach((e,ei)=>{const d=e.T.map(row=>row.reduce((s,v,j)=>s+v*U[e.indices[j]],0)),fe=Array(6).fill(0),ke=Array.from({length:6},()=>Array(6).fill(0)),m=mat.get(e.beam.id)!,fs=fib.get(e.beam.id)!,ms=memberStates[e.beam.id];trial[ei]=[];
   const axial=stationSets[ei]===strutStations?strutResponse((d[3]-d[0])/e.L,loadFactor*e.qx*e.L/e.beam.A,previous[ei],m):undefined;
   axialStrains[ei]=axial?.strains;
   stationSets[ei].forEach(({t,w},si)=>{const point:StressPoint={beam:e.beam.id,t:e.t0+(e.t1-e.t0)*t,stress:0,strain:0,plasticStrain:0,ratio:0,state:'elastic',failureRatio:m.fu!==undefined||m.ultimateStrain!==undefined?0:undefined};points.push(point);trial[ei][si]=[];const curv=[0,(-6+12*t)/e.L**2,(-4+6*t)/e.L,0,(6-12*t)/e.L**2,(-2+6*t)/e.L];fs.forEach((f,fi)=>{const B=curv.map((v,i)=>(i===0?-1/e.L:i===3?1/e.L:0)-(e.beam.kind==='strut'?0:f.y*v)),strain=axial?.strains[si]??B.reduce((s,v,j)=>s+v*d[j],0),r=fiberResponse(strain,previous[ei][si][fi],m);trial[ei][si][fi]=r.state;point.stress=Math.max(point.stress,Math.abs(r.stress)/1000);point.strain=Math.max(point.strain,Math.abs(strain));point.plasticStrain=Math.max(point.plasticStrain,Math.abs(r.state.plastic));point.ratio=point.stress/m.fy;if(r.state.yielded&&point.state!=='failed')point.state='plastic';if(r.failed)point.state='failed';if(point.failureRatio!==undefined)point.failureRatio=Math.max(point.failureRatio,m.fu===undefined?0:Math.max(0,r.stress)/(m.fu*1000),m.ultimateStrain===undefined?0:Math.abs(strain)/m.ultimateStrain);if(!trace||Math.abs(strain)>Math.abs(trace.strain))trace={beam:e.beam.id,element:ei+1,station:e.t0+(e.t1-e.t0)*t,y:f.y,strain,previousPlastic:previous[ei][si][fi].plastic,trial:r.trial,relative:r.relative,increment:r.increment,stress:r.stress,plastic:r.state.plastic,H:r.H};ms.maxStress=Math.max(ms.maxStress,Math.abs(r.stress)/1000);ms.maxStrain=Math.max(ms.maxStrain,Math.abs(strain));ms.maxPlasticStrain=Math.max(ms.maxPlasticStrain,Math.abs(r.state.plastic));if(r.state.yielded&&ms.state!=='failed')ms.state='plastic';if(r.failed){failed=e.beam.id;ms.state='failed';}const area=f.area*w*e.L;for(let i=0;i<6;i++){fe[i]+=B[i]*r.stress*area;for(let j=0;j<6;j++)ke[i][j]+=B[i]*(axial?.tangent??r.tangent)*B[j]*area;}});});
   localForces[ei]=fe;
   for(let i=0;i<6;i++){for(let p=0;p<6;p++)internal[e.indices[i]]+=e.T[p][i]*fe[p];for(let j=0;j<6;j++){let v=0;for(let p=0;p<6;p++)for(let q=0;q<6;q++)v+=e.T[p][i]*ke[p][q]*e.T[q][j];K[e.indices[i]][e.indices[j]]+=v;}}
  });
  for(const n of model.nodes)if(n.support==='spring'){const y=keys.indexOf(n.id+':y');if(y<0)continue;K[y][y]+=n.spring??10000;internal[y]+=(n.spring??10000)*U[y];}
  return {K,internal,trial,localForces,memberStates,failed,trace,points,axialStrains};
 }
 type Evaluation=ReturnType<typeof assemble>;
 function equilibrium(lambda:number,previousU:number[],previous:State){
  let U=[...previousU];
  fixed.forEach((v,i)=>U[i]=v);
  const tolerance=1e-8*Math.max(1,...F.map(f=>Math.abs(lambda*f)));
  let ev=assemble(U,previous,lambda);
  const residual=(evaluation:Evaluation)=>F.map((force,i)=>lambda*force-evaluation.internal[i]);
  const infinityNorm=(r:number[])=>Math.max(0,...active.map(i=>Math.abs(r[i])));
  for(let it=0;it<45;it++){
   const res=residual(ev),norm=infinityNorm(res);
   if(norm<tolerance)return {U,ev,error:norm};
   let du:number[];
   try{du=increment(ev.K,res,active);}
   catch(error){
    if((error as Error).message==='singular tangent'&&[...mat.values()].every(m=>m.hardening===0)&&Object.values(ev.memberStates).some(s=>s.state==='plastic'))throw Error('plastic mechanism tangent');
    throw error;
   }
   // The tangent gives a descent direction for incremental potential energy.
   // Project force and moment residuals onto that direction so their work has
   // common units; individual reactions can redistribute as fibres first yield.
   const work=(r:number[])=>active.reduce((sum,id,j)=>sum+du[j]*r[id],0);
   const initialWork=work(res);
   let accepted=false;
   for(let step=1;step>=1/1024;step/=2){
    const next=[...U];
    active.forEach((id,i)=>next[id]+=du[i]*step);
    const trial=assemble(next,previous,lambda),nextResidual=residual(trial);
    if(infinityNorm(nextResidual)<tolerance || (initialWork>0&&Math.abs(work(nextResidual))<initialWork*(1-1e-4*step))){
     U=next;ev=trial;accepted=true;break;
    }
   }
   if(!accepted)throw Error('Newton line search could not reduce the residual work.');
  }
  throw Error('Newton iterations did not converge.');
 }
 function recover(U:number[],ev:Evaluation,lambda:number):Result{const samples:Sample[]=[];elements.forEach((e,ei)=>{const d=e.T.map(row=>row.reduce((s,v,j)=>s+v*U[e.indices[j]],0)),end=ev.localForces[ei].map((f,i)=>f-lambda*e.f[i]);const strains=ev.axialStrains[ei];
  const transverse=(node:string)=>-e.sn*U[keys.indexOf(node+':x')]+e.c*U[keys.indexOf(node+':y')];
  for(let j=0;j<=8;j++){const t=j/8,station=e.t0+(e.t1-e.t0)*t,x=t*e.L,ax=strains?d[0]+e.L*integrateStrutStrain(strains,t):(1-t)*d[0]+t*d[3],v=e.beam.kind==='strut'?(1-station)*transverse(e.beam.a)+station*transverse(e.beam.b):(1-3*t*t+2*t**3)*d[1]+e.L*(t-2*t*t+t**3)*d[2]+(3*t*t-2*t**3)*d[4]+e.L*(-t*t+t**3)*d[5];samples.push({beam:e.beam.id,t:e.t0+(e.t1-e.t0)*t,x:e.a.x+(e.b.x-e.a.x)*t,y:e.a.y+(e.b.y-e.a.y)*t,ux:e.c*ax-e.sn*v,uy:e.sn*ax+e.c*v,N:-end[0]-lambda*e.qx*x,V:end[1]+lambda*e.qy*x,M:-end[2]+end[1]*x+lambda*e.qy*x*x/2});}});const R=ev.internal.map((v,i)=>v-lambda*F[i]),nodeDisplacements=model.nodes.map(n=>({node:n.id,ux:U[keys.indexOf(n.id+':x')]??0,uy:U[keys.indexOf(n.id+':y')]??0,rotations:keys.flatMap((key,i)=>key.startsWith(n.id+':r:')?[{key,value:U[i]}]:[])})),reactions=model.nodes.filter(n=>n.support!=='free').map(n=>({node:n.id,fx:R[keys.indexOf(n.id+':x')]??0,fy:n.support==='spring'?-(n.spring??10000)*(U[keys.indexOf(n.id+':y')]??0):R[keys.indexOf(n.id+':y')]??0,m:keys.reduce((s,k,i)=>s+(k.startsWith(n.id+':r:')?R[i]:0),0)}));const result:Result={samples,nodeDisplacements,reactions,maxDisplacement:Math.max(0,...samples.map(s=>Math.hypot(s.ux,s.uy)))*1000,maxMoment:Math.max(0,...samples.map(s=>Math.abs(s.M)))};return {...result,applicability:assessResult(model,result,Object.fromEntries(Object.entries(ev.memberStates).map(([id,state])=>[id,state.maxStrain])))};}
 const firstStep=Math.min(1/(options.steps??32),.5/Math.max(1,elastic.applicability!.utilisation)),minimumStep=Math.max(1e-12,Math.min(1/16384,firstStep/512));let rangeStop:MaterialResult['rangeStop'];
 let U=Array(size).fill(0),lambda=0,step=firstStep,last=assemble(U,states),equilibriumError=0,failureBeam:string|undefined,status:MaterialResult['status']='elastic',message='Target loads reached; unload to zero for permanent set.',history:MaterialResult['history']=[{factor:0,displacement:0,strain:0}];
 while(lambda<1-1e-9){const target=Math.min(1,lambda+step);let next;try{next=equilibrium(target,U,states);}catch(error){if(step>minimumStep){step/=2;continue;}const mechanism=(error as Error).message==='plastic mechanism tangent';status=mechanism?'failed':'incomplete';if(mechanism)for(const point of last.points)if(point.ratio>=.999)point.state='failed';if(mechanism)for(const [id,v] of Object.entries(last.memberStates))if(v.maxStress>=mat.get(id)!.fy*.999)v.state='failed';message=mechanism?'Plastic mechanism in the ideal perfectly plastic model: the next load increment has no tangent stiffness.':'Equilibrium could not be resolved. Numerical non-convergence is not proof of material failure.';break;}
  const candidate=recover(next.U,next.ev,target);if((next.ev.failed||!candidate.applicability!.ok)&&step>minimumStep){step/=2;continue;}if(!candidate.applicability!.ok){rangeStop={phase:'loading',factor:target,displacementMm:candidate.maxDisplacement,assessment:candidate.applicability!};status='out-of-range';message='Loading stopped at the small-displacement model limit. The requested load response and permanent set are unavailable. This is not a material-failure verdict.';break;}U=next.U;states=next.ev.trial;last=next.ev;equilibriumError=next.error;lambda=target;const loaded=recover(U,last,lambda);history.push({factor:lambda,displacement:loaded.maxDisplacement,strain:Math.max(...Object.values(last.memberStates).map(s=>s.maxStrain))});if(next.ev.failed){failureBeam=next.ev.failed;status='failed';message='A specified tensile stress or absolute strain limit was reached. Loading stopped; deformation after rupture is not calculated.';break;}step=Math.min(1/(options.steps??32),step*1.5);
 }
 const loaded=recover(U,last,lambda),trace=last.trace,loadedField=last.points,memberStates=last.memberStates,unloadingHistory:MaterialResult['history']=[],warnings=['Small-displacement distributed-fibre Euler–Bernoulli model; no buckling, second-order effects, connections, shear failure, creep, fatigue or fracture propagation.'];
 if(Object.values(memberStates).some(s=>!s.failureLimitSet))warnings.push('Some materials have no failure limit. Their elastic/plastic response is calculated, but material failure cannot be ruled out.');
 if(Math.max(...Object.values(memberStates).map(s=>s.maxStrain))>.02||Math.max(...loaded.nodeDisplacements.flatMap(n=>n.rotations.map(r=>Math.abs(r.value))))>.1)warnings.push('Strains or rotations exceed the intended small-displacement range. A geometrically nonlinear analysis is required.');
 let unloaded:Result|undefined,maxResidual:number|undefined,unloadedField:StressPoint[]|undefined;
 if(status!=='failed'&&status!=='incomplete'&&status!=='out-of-range'){status=Object.values(memberStates).some(s=>s.state==='plastic')?'plastic':'elastic';try{unloadingHistory.push(history[history.length-1]);for(let i=1;i<=(options.steps??32);i++){const next=equilibrium(lambda*(1-i/(options.steps??32)),U,states);U=next.U;states=next.ev.trial;last=next.ev;const v=recover(U,last,lambda*(1-i/(options.steps??32)));if(!v.applicability!.ok){rangeStop={phase:'unloading',factor:lambda*(1-i/(options.steps??32)),displacementMm:v.maxDisplacement,assessment:v.applicability!};throw Error('unloading outside model range');}unloadingHistory.push({factor:lambda*(1-i/(options.steps??32)),displacement:v.maxDisplacement,strain:Math.max(...Object.values(last.memberStates).map(s=>s.maxStrain))});}unloaded=recover(U,last,0);unloadedField=last.points;maxResidual=unloaded.maxDisplacement;if(maxResidual<1e-7)maxResidual=0;message=status==='plastic'?'Yielding occurred. Permanent set is calculated by unloading all entered forces to zero.':'No fibres yielded in this material model. Elastic deflection recovers after unloading.';}catch{status=rangeStop?'out-of-range':'incomplete';message=rangeStop?'Unloading exceeded the small-displacement model range. No reliable permanent-set result or failure verdict is available.':'Loading converged, but unloading did not. Permanent deformation is unavailable; no zero residual is assumed.';}}
 return {loaded,unloaded,maxResidual,status,memberStates,loadFactor:lambda,reachedTarget:lambda>=1-1e-9,message,history,warnings,failureBeam,equilibriumError,trace,unloadingHistory,loadedField,unloadedField,rangeStop};
}
