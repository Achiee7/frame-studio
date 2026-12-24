import {fiberResponse} from '../materials.ts';
import {solveMaterial} from '../plastic.ts';
import type {Model} from '../model.ts';
import {compare, exact} from './checks.ts';
import type {Benchmark} from './checks.ts';

const E = 200e6, fy = 240e3, hardening = 0.02;
const material = {id: 'test', name: 'Bilinear', family: 'Test', E, fy: fy/1000, hardening};
const b = 0.05, h = 0.1, A = b*h, I = b*h**3/12;
const properties = 'E = 200 GPa, yield stress = 240 MPa, post-yield slope = 2% of E.';

function bar(force: number): Model {
  return {
    nodes: [
      {id: 'A', x: 0, y: 0, joint: 'rigid', support: 'fixed'},
      {id: 'B', x: 1, y: 0, joint: 'rigid', support: 'roller'},
    ],
    beams: [{
      id: 'AB', a: 'A', b: 'B', family: 'AB', kind: 'strut', profile: 'Rectangle', E, A, I, material: {...material},
      section: {id: 'rect', name: 'Rectangle', category: 'Custom', E, A, I,
        geometry: {shape: 'rectangle', b: 50, h: 100, tw: 0, tf: 0, t: 0, r: 0}},
    }],
    loads: [{id: 'P', type: 'force', beam: 'AB', t: 1, fx: force, fy: 0, m: 0, case: 'Q'}],
  };
}

export const materialCases: Benchmark[] = [
  {
    group: 'Material', name: 'Plastic extension and permanent set',
    setup: 'A 1 m bar with area 50 cm² carries 1 320 kN in tension, then unloads to zero force. ' + properties,
    reference: 'At stress σ = P/A, strain is fy/E + (σ − fy)/Et. Unloading recovers σ/E. The remaining extension is permanent.',
    run() {
      const P = 1320, stress = P/A, strain = fy/E+(stress-fy)/(hardening*E);
      const r = solveMaterial(bar(P));
      return [
        exact('Response', r.status, 'plastic'),
        exact('Target reached', r.reachedTarget, true),
        compare('Support reaction', r.loaded.reactions[0].fx, -P, 'kN'),
        compare('Loaded extension', r.loaded.nodeDisplacements[1].ux*1000, strain*1000, 'mm'),
        compare('Final load factor', r.unloadingHistory.at(-1)!.factor, 0, ''),
        compare('Unloaded extension', r.unloaded!.nodeDisplacements[1].ux*1000, (strain-stress/E)*1000, 'mm'),
        compare('Unloaded reaction', r.unloaded!.reactions[0].fx, 0, 'kN'),
      ];
    },
  },
  {
    group: 'Material', name: 'Reverse yielding of a fibre',
    setup: 'A single fibre reaches 0,4% tensile strain, then returns to zero strain. ' + properties,
    reference: 'Reverse yielding starts after a strain drop of 2fy/E. At zero strain, kinematic hardening gives σ = −(1 − Et/E)fy.',
    run() {
      const strain = 0.004;
      const peak = fiberResponse(strain, {plastic: 0, yielded: false}, material);
      const reversed = fiberResponse(0, peak.state, material);
      return [
        compare('Peak stress', peak.stress/1000, (fy+hardening*(E*strain-fy))/1000, 'MPa'),
        compare('Final stress', reversed.stress/1000, -(1-hardening)*fy/1000, 'MPa'),
        compare('Final plastic strain', reversed.state.plastic, (1-hardening)*fy/E, ''),
        compare('Final tangent / E', reversed.tangent/E, hardening, ''),
      ];
    },
  },
  {
    group: 'Material', name: 'Plastic bending of a rectangular section',
    setup: 'A 1 m cantilever, 50 mm wide and 100 mm deep, carries a 27,5 kN·m end moment. E = 200 GPa, yield stress = 240 MPa, zero hardening.',
    reference: 'Integrating the elastic core and yielded bands gives M = fy·b(h²/4 − c²/3). The core half-depth c sets curvature κ = fy/(Ec). Unloading removes M/(EI).',
    run() {
      const M = 27.5, c = Math.sqrt(3*(h*h/4-M/(fy*b)));
      const curvature = fy/(E*c), residual = curvature-M/(E*I);
      const m = bar(0);
      m.nodes[1].support = 'free';
      m.beams[0].kind = 'beam';
      m.beams[0].material = {...material, hardening: 0};
      m.loads[0] = {...m.loads[0], type: 'moment', m: M};
      // Pure moment gives constant curvature. At peak load, both yield
      // fronts coincide with layer boundaries (±25 mm). Two-point Gauss
      // integration per layer is then exact for the quadratic stress × y.
      const r = solveMaterial(m, undefined, {divisions: 1, steps: 16, layers: 48});
      return [
        exact('Response', r.status, 'plastic'),
        exact('Target reached', r.reachedTarget, true),
        compare('Moment reaction', r.loaded.reactions[0].m, -M, 'kN·m'),
        compare('Loaded tip rotation', r.loaded.nodeDisplacements[1].rotations[0].value, curvature, 'rad'),
        compare('Loaded tip displacement', r.loaded.nodeDisplacements[1].uy*1000, curvature/2*1000, 'mm'),
        compare('Permanent tip displacement', r.unloaded!.nodeDisplacements[1].uy*1000, residual/2*1000, 'mm'),
        compare('Permanent tip rotation', r.unloaded!.nodeDisplacements[1].rotations[0].value, residual, 'rad'),
        compare('Unloaded moment reaction', r.unloaded!.reactions[0].m, 0, 'kN·m'),
      ];
    },
  },
  {
    group: 'Material', name: 'Tensile limit during loading',
    setup: 'A 1 m bar with area 50 cm² has a 264 MPa tensile limit. The target is 1 500 kN. ' + properties,
    reference: 'The limiting load fraction is fu·A/P = 0,88. Allow one minimum load step (1/16 384) to locate the crossing. No unloading result should follow.',
    run() {
      const m = bar(1500);
      m.beams[0].material = {...material, fu: 264};
      const r = solveMaterial(m);
      return [
        exact('Response', r.status, 'failed'),
        exact('Target reached', r.reachedTarget, false),
        exact('Failed member', r.failureBeam!, 'AB'),
        compare('Load fraction', r.loadFactor, 264e3*A/1500, '', 1/16384 + 1e-12),
        exact('Tensile limit reached', r.memberStates.AB.maxStress >= 264, true),
        exact('Unloading withheld', r.unloaded === undefined && r.maxResidual === undefined, true),
      ];
    },
  },
];
