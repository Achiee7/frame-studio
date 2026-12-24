import {solveSpatial, SpatialRangeError} from '../spatial-analysis.ts';
import {SpatialInstabilityError} from '../spatial-instability.ts';
import type {SpatialModel, Vec3} from '../spatial-model.ts';
import {compare, exact} from './checks.ts';
import type {Benchmark} from './checks.ts';

const L = 3, P = 4;
const E = 200e6, G = 80e6, A = 0.008, Iy = 4e-5, Iz = 1.6e-5, J = 2e-5;
const section = {name: 'Benchmark', E, G, A, Iy, Iz, J, roll: 0};
const properties = 'E = 200 GPa, Iy = 4 000 cm⁴, Iz = 1 600 cm⁴.';
const xyz = (x: number, y: number, z: number): Vec3 => ({x, y, z});

function cantilever(roll = 0): SpatialModel {
  return {
    nodes: [
      {id: 'A', ...xyz(0, 0, 0), support: 'fixed', joint: 'rigid'},
      {id: 'B', ...xyz(L, 0, 0), support: 'free', joint: 'rigid'},
    ],
    members: [{id: 'AB', a: 'A', b: 'B', kind: 'beam', section: {...section, roll}}],
    loads: [{id: 'P', target: 'node', targetId: 'B', kind: 'force', t: 0, vector: xyz(0, 0, -P)}],
  };
}

export const spatial: Benchmark[] = [
  {
    group: '3D elastic', name: 'Bending with a 30° section roll',
    setup: 'A 3 m cantilever along X carries 4 kN in −Z. Local y rolls toward +Z. ' + properties,
    reference: 'Resolve the load along the two principal axes and rotate the deflections back. With D = PL³/(12E), UY = √3 D(1/Iy − 1/Iz) and UZ = −D(3/Iy + 1/Iz).',
    run() {
      const r = solveSpatial(cantilever(30)), tip = r.nodes[1];
      const side = Math.sqrt(3)*(1/Iy-1/Iz), down = 3/Iy+1/Iz;
      return [
        compare('B · Y displacement', tip.displacement.y*1000, P*L**3*side/(12*E)*1000, 'mm'),
        compare('B · Z displacement', tip.displacement.z*1000, -P*L**3*down/(12*E)*1000, 'mm'),
        compare('B · Y rotation', tip.rotation!.y, P*L**2*down/(8*E), 'rad'),
        compare('B · Z rotation', tip.rotation!.z, P*L**2*side/(8*E), 'rad'),
        compare('A · Y moment', r.reactions[0].moment.y, -P*L, 'kN·m'),
        compare('A · Z force', r.reactions[0].force.z, P, 'kN'),
      ];
    },
  },
  {
    group: '3D elastic', name: 'Corner frame in bending and torsion',
    setup: 'AB runs 3 m along X from fixed A. BC runs 2 m along Y. C carries 4 kN in −Z. G = 80 GPa, J = 2 000 cm⁴. ' + properties,
    reference: 'With L = AB and H = BC, the torque −PH twists AB. The vertical tip movement is −P[(L³ + H³)/(3EIy) + H²L/(GJ)].',
    run() {
      const m = cantilever(), H = 2;
      m.nodes.push({...m.nodes[1], id: 'C', y: H});
      m.members.push({...m.members[0], id: 'BC', a: 'B', b: 'C'});
      m.loads![0].targetId = 'C';
      const r = solveSpatial(m), twist = -P*H*L/(G*J);
      return [
        compare('A · X moment', r.reactions[0].moment.x, P*H, 'kN·m'),
        compare('A · Y moment', r.reactions[0].moment.y, -P*L, 'kN·m'),
        compare('AB · internal torque', r.members[0].samples[0].T, -P*H, 'kN·m'),
        compare('B · twist about X', r.nodes[1].rotation!.x, twist, 'rad'),
        compare('C · Z displacement', r.nodes[2].displacement.z*1000, (H*twist-P*(L**3+H**3)/(3*E*Iy))*1000, 'mm'),
      ];
    },
  },
  {
    group: '3D elastic', name: 'Uniform load between fixed supports',
    setup: 'A 3 m beam along X is fixed at both ends. Uniform load q = 6 kN/m acts in −Z. ' + properties,
    reference: 'Both nodal displacements vanish. Inside the span, uZ(x) = −qx²(L − x)²/(24EIy). The supports carry opposite moments of magnitude qL²/12.',
    run() {
      const m = cantilever(), q = 6;
      m.nodes[1].support = 'fixed';
      m.loads = [{id: 'q', target: 'member', targetId: 'AB', kind: 'distributed', t: 0, vector: xyz(0, 0, -q)}];
      const r = solveSpatial(m), mid = r.members[0].samples.find(s => Math.abs(s.t-0.5) < 1e-12)!;
      return [
        compare('A · Z force', r.reactions[0].force.z, q*L/2, 'kN'),
        compare('B · Z force', r.reactions[1].force.z, q*L/2, 'kN'),
        compare('A · Y moment', r.reactions[0].moment.y, -q*L**2/12, 'kN·m'),
        compare('B · Y moment', r.reactions[1].moment.y, q*L**2/12, 'kN·m'),
        compare('Midspan · Z displacement', mid.displacement.z*1000, -q*L**4/(384*E*Iy)*1000, 'mm'),
        compare('Peak displacement', r.maxDisplacement*1000, q*L**4/(384*E*Iy)*1000, 'mm'),
      ];
    },
  },
  {
    group: '3D elastic', name: 'Three inclined struts',
    setup: 'Three pins lie 1 m from the base centre, 120° apart. Their common apex is 1 m above it and carries 4 kN down. E = 200 GPa, A = 80 cm².',
    reference: 'Each strut is √2 m long and inclined 45°. Force equilibrium gives N = −P√2/3. Projecting each axial stiffness gives KZ = 3EA/(2√2 m).',
    run() {
      const base = [xyz(1,0,0), xyz(-0.5,Math.sqrt(3)/2,0), xyz(-0.5,-Math.sqrt(3)/2,0)];
      const m: SpatialModel = {
        nodes: base.map((v, i) => ({...v, id: 'A'+i, joint: 'rigid', support: 'pinned'})),
        members: base.map((_, i) => ({id: 'S'+i, kind: 'strut', a: 'A'+i, b: 'B', section})),
        loads: [{id: 'P', target: 'node', targetId: 'B', kind: 'force', t: 0, vector: xyz(0, 0, -P)}],
      };
      m.nodes.push({id: 'B', ...xyz(0,0,1), joint: 'rigid', support: 'free'});
      const r = solveSpatial(m), tip = r.nodes.find(n => n.id === 'B')!;
      return [
        compare('Apex · Z displacement', tip.displacement.z*1000, -P*2*Math.sqrt(2)/(3*E*A)*1000, 'mm'),
        ...base.map((_, i) => compare('Strut '+(i+1)+' · axial force', r.members[i].samples[0].N, -P*Math.sqrt(2)/3, 'kN')),
      ];
    },
  },
];

function outsideRange(model: SpatialModel, kind: SpatialRangeError['issue']['kind']) {
  let diagnosis = 'Accepted';
  try {
    solveSpatial(model);
  } catch (error) {
    if (!(error instanceof SpatialRangeError)) throw error;
    diagnosis = error.issue.beam+' · '+error.issue.kind;
  }
  return exact('Above limit · warning', diagnosis, 'AB · '+kind);
}

export const spatialLimits: Benchmark[] = [
  {
    group: 'Model limits', name: 'Torque about a free axis',
    setup: 'A beam is pinned at both ends. A 1 kN·m couple acts along its axis.',
    reference: 'Neither support restrains axial spin. A nonzero net torque must trigger a rotational instability.',
    run() {
      const m = cantilever();
      m.nodes.forEach(node => node.support = 'pinned');
      m.loads = [{id: 'T', target: 'node', targetId: 'B', kind: 'moment', t: 0, vector: xyz(1, 0, 0)}];
      try {
        solveSpatial(m);
      } catch (error) {
        if (!(error instanceof SpatialInstabilityError)) throw error;
        return [exact('Instability type', error.instability.kind, 'rotation')];
      }
      return [exact('Instability type', 'Accepted', 'rotation')];
    },
  },
  {
    group: 'Model limits', name: '3D displacement threshold',
    setup: 'A 3 m cantilever carries 132 or 134 kN in −Z. ' + properties,
    reference: 'The relative displacement PL²/(3EIy) goes from 4,95% to 5,025%. Both tip slopes stay below 0,1 rad.',
    run() {
      const low = cantilever(), high = cantilever();
      low.loads![0].vector.z = -132;
      high.loads![0].vector.z = -134;
      return [
        compare('Below limit · Z displacement', solveSpatial(low).nodes[1].displacement.z*1000, -148.5, 'mm'),
        outsideRange(high, 'relative-displacement'),
      ];
    },
  },
  {
    group: 'Model limits', name: '3D rotation threshold',
    setup: 'A 3 m cantilever carries a pure torque of 53 or 54 kN·m. G = 80 GPa, J = 2 000 cm⁴.',
    reference: 'The twist TL/(GJ) crosses 0,1 rad without any translation or axial strain.',
    run() {
      const low = cantilever();
      low.loads = [{id: 'T', target: 'node', targetId: 'B', kind: 'moment', t: 0, vector: xyz(53,0,0)}];
      const high = structuredClone(low);
      high.loads![0].vector.x = 54;
      return [
        compare('Below limit · twist', solveSpatial(low).nodes[1].rotation!.x, 53*L/(G*J), 'rad'),
        outsideRange(high, 'rotation'),
      ];
    },
  },
  {
    group: 'Model limits', name: '3D strain threshold',
    setup: 'A 3 m cantilever carries axial forces of 31 840 and 32 160 kN. E = 200 GPa, A = 80 cm².',
    reference: 'Axial strain N/(EA) increases from 1,99% to 2,01%. Only the higher strain exceeds the 2% limit.',
    run() {
      const low = cantilever(), high = cantilever();
      low.loads![0].vector = xyz(31840,0,0);
      high.loads![0].vector = xyz(32160,0,0);
      return [
        compare('Below limit · extension', solveSpatial(low).nodes[1].displacement.x*1000, 0.0199*L*1000, 'mm'),
        outsideRange(high, 'strain'),
      ];
    },
  },
];
