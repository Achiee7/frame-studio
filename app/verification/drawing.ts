import type {BenchmarkModel, FibreCycle} from './checks.ts';
import type {Vec3} from '../spatial-model.ts';
import {project3D} from '../spatial-projection.ts';

export type Frame = Exclude<BenchmarkModel, FibreCycle>;
export type View = {yaw: number; pitch: number};
type Point = {x: number; y: number};
export const initialView: View = {yaw: 0.52, pitch: 0.38};
export const length = (a: Vec3, b: Vec3) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z);
const point = (p: Point): Vec3 => ({x: p.x, y: p.y, z: 'z' in p ? Number(p.z) : 0});
const along = (a: Vec3, b: Vec3, t: number) => ({
  x: a.x+(b.x-a.x)*t, y: a.y+(b.y-a.y)*t, z: a.z+(b.z-a.z)*t,
});

// Keep member stations and load vectors in world coordinates until projection.
export function drawing(model: Frame) {
  const spatial = 'members' in model;
  const nodes = model.nodes.map(n => ({...point(n), id: n.id, support: n.support}));
  const node = (id: string) => nodes.find(n => n.id === id)!;
  const members = (spatial ? model.members : model.beams).map((b, i) => ({
    id: b.id, a: node(b.a), b: node(b.b), kind: b.kind,
    label: 'B'+(i+1), roll: spatial ? model.members[i].section?.roll ?? 0 : 0,
    releaseA: 'releaseA' in b && !!b.releaseA, releaseB: 'releaseB' in b && !!b.releaseB,
  }));
  function station(id: string, t: number) {
    const member = members.find(b => b.id === id)!;
    return along(member.a, member.b, t);
  }
  const loads = spatial ? (model.loads ?? []).map(l => ({
    kind: l.kind, vector: l.vector,
    position: l.target === 'node' ? node(l.targetId) : station(l.targetId, l.t),
    member: members.find(b => b.id === l.targetId),
  })) : model.loads.map(l => ({
    kind: l.type, vector: {x: l.fx, y: l.fy, z: l.m},
    position: station(l.beam, l.t), member: members.find(b => b.id === l.beam),
  }));
  return {spatial, nodes, members, loads};
}

export type Drawing = ReturnType<typeof drawing>;
export type Action = Drawing['loads'][number];

export function projection(frame: Drawing, view: View, width: number, height: number, mini: boolean) {
  const camera = {...view, height: 1, target: {x: 0,y: 0,z: 0}};
  const raw = (p: Vec3) => frame.spatial ? project3D(p, camera, {width: 1, height: 1}) : {x: p.x, y: -p.y, depth: 0};
  const points = frame.nodes.map(raw);
  const x = points.map(p => p.x), y = points.map(p => p.y);
  const dx = Math.max(...x)-Math.min(...x), dy = Math.max(...y)-Math.min(...y);
  const horizontal = frame.loads.some(l => l.kind === 'force' && l.vector.x !== 0);
  const top = mini ? 12 : frame.loads.some(l => l.vector.y < 0 || l.kind !== 'moment' && l.vector.z < 0) ? 64 : 48;
  const bottom = mini ? 10 : 49;
  const side = mini ? 15 : horizontal || frame.spatial ? Math.min(width*0.25, 82) : 46;
  const scale = Math.min((width-2*side)/Math.max(dx, 1e-8), (height-top-bottom)/Math.max(dy, 1e-8));
  return (p: Vec3) => {
    const q = raw(p);
    return {
      x: width/2+(q.x-Math.min(...x)-dx/2)*scale,
      y: (height+top-bottom)/2+(q.y-Math.min(...y)-dy/2)*scale,
      depth: q.depth,
    };
  };
}

export function fibrePath({strain, material}: FibreCycle) {
  // Analytic kinematic-hardening path for the prescribed strain cycle.
  const E = material.E/1000, yieldStrain = material.fy/E, tangent = material.hardening*E;
  const peak = material.fy + tangent*(strain-yieldStrain);
  return [
    {strain: 0, stress: 0}, {strain: yieldStrain, stress: material.fy},
    {strain, stress: peak}, {strain: strain-2*yieldStrain, stress: peak-2*material.fy},
    {strain: 0, stress: material.fy*(material.hardening-1)},
  ];
}
