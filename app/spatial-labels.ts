import type {CanvasSize,ScreenPoint} from './spatial-projection';

type Box=ScreenPoint & {width:number;height:number};
type Support=ScreenPoint & {id:string;width:number;compactWidth:number};
export type SupportBox=Box & {compact:boolean};

// Measure in screen pixels so the readings stay the same size during orbit
// and zoom. Omit a box when there is no clear space. Selecting that support
// still opens its complete force and moment components in the inspector.
export function supportLabels(view:CanvasSize, supports:Support[], nodes:ScreenPoint[], selected?:string) {
  const {width:w,height:h}=view;
  const occupied:Box[]=[
    {x:w-211,y:0,width:211,height:54},
    {x:0,y:h-86,width:91,height:86},
    {x:w<610?w-235:w/2-130,y:h-50,width:260,height:50},
    ...nodes.map(p=>({x:p.x-16,y:p.y-20,width:40,height:36})),
  ];
  const labels=new Map<string,SupportBox>();
  const ordered=[...supports].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected));
  for (const p of ordered) {
    if(p.x<0||p.x>w||p.y<0||p.y>h) continue;
    const compactOnly=w<660||h<380;
    for(const compact of compactOnly?[true]:[false,true]) {
      const width=compact?p.compactWidth:p.width,height=compact?43:79;
      if(width>w-18 || height>h-18)continue;
      const gap=compact?31:45;
      const outward=p.x<w/2?-1:1;
      const directions=[outward,-outward];
      const candidates:ScreenPoint[]=[];
      for (const rise of [0,-height*.65,height*.65]) {
        for(const side of directions)
          candidates.push({x:p.x+(side<0?-width-gap:gap),y:p.y-height/2+rise});
      }
      for(const d of [1,-1])for(const offset of [0,-.45,.45])
        candidates.push({x:p.x-width/2+width*offset,y:p.y+(d<0?-height-gap:gap)});
      if(compact) {
        for(const y of [p.y-95,p.y+52,9,h-100])
          for (const x of [p.x-width/2,9,w-width-9]) candidates.push({x,y});
      }
      const positions=candidates.map(pos=>({
        x:Math.round(Math.max(8,Math.min(w-width-8,pos.x))),
        y:Math.round(Math.max(8,Math.min(h-height-8,pos.y))),
        width,height,compact,
      }));
      const clear=(box:Box)=>!occupied.some(b=>box.x+box.width+5>b.x&&box.x<b.x+b.width+5&&
        box.y+box.height+5>b.y&&box.y<b.y+b.height+5);
      const box=positions.find(clear);
      if(!box)continue;
      occupied.push(box);
      labels.set(p.id,box);
      break;
    }
    if(compactOnly && labels.size) break;
  }
  return labels;
}

export function spatialCaption(point:ScreenPoint,text:string,viewport:CanvasSize,left=false) {
  const width=Math.min(viewport.width-12,text.length*6.6+6);
  const x=Math.max(6,Math.min(viewport.width-width-6,point.x+(left?-width-6:6)));
  const top=x+width>viewport.width-210 ? 67:17;
  const bottom=viewport.height-(x<90?92:51);
  const y=Math.min(Math.max(top,bottom),Math.max(top,point.y-7));
  return {x,y};
}
