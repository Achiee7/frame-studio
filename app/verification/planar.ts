import {solve} from '../solver.ts';
import {validModel} from '../model.ts';
import type {Model, Support} from '../model.ts';
import original from '../../scripts/fixtures/audit-original-frame.json' with {type: 'json'};
import audit from '../../scripts/fixtures/audit-reference.json' with {type: 'json'};
import {compare, exact, rejection} from './checks.ts';
import type {Benchmark} from './checks.ts';
import type {RangeIssue} from '../analysis-validity.ts';

// Reference properties in kN and m, independent of the editor's presets.
const E = 200e6, A = 0.006, I = 3e-5, L = 4, P = 6, q = 3;
const EA = E*A, EI = E*I;
const properties = 'E = 200 GPa, A = 60 cm², I = 3 000 cm⁴.';

function span(left: Support = 'fixed', right: Support = 'free'): Model {
  return {
    nodes: [
      {id: 'A', x: 0, y: 0, joint: 'rigid', support: left},
      {id: 'B', x: L, y: 0, joint: 'rigid', support: right},
    ],
    beams: [{id: 'AB', a: 'A', b: 'B', family: 'AB', kind: 'beam', profile: 'Custom', E, A, I}],
    loads: [{id: 'P', beam: 'AB', type: 'force', t: 1, fx: 0, fy: -P, m: 0, case: 'Q'}],
  };
}

function elastic(model: Model) {
  const result = solve(model);
  if (!result.applicability?.ok) throw Error('Expected a finite result within the linear model range.');
  return result;
}

export const planar: Benchmark[] = [
  {
    group: '2D elastic', name: 'Cantilever with a tip load',
    setup: '4 m span, fixed at A. A 6 kN downward force acts at B. ' + properties,
    reference: 'Euler–Bernoulli bending gives uᵧ = −PL³/(3EI) and θ = −PL²/(2EI). The support resists the force and its moment PL.',
    run() {
      const r = elastic(span()), tip = r.nodeDisplacements[1];
      return [
        compare('A · vertical reaction', r.reactions[0].fy, P, 'kN'),
        compare('A · moment reaction', r.reactions[0].m, P*L, 'kN·m'),
        compare('Root bending moment', r.samples[0].M, -P*L, 'kN·m'),
        compare('B · vertical displacement', tip.uy*1000, -P*L**3/(3*EI)*1000, 'mm'),
        compare('B · rotation', tip.rotations[0].value, -P*L**2/(2*EI), 'rad'),
        compare('Peak displacement', r.maxDisplacement, P*L**3/(3*EI)*1000, 'mm'),
      ];
    },
  },
  {
    group: '2D elastic', name: 'Simply supported beam with an offset load',
    setup: 'Pin at A, roller at B, L = 4 m. A 6 kN downward force acts at a = 1,2 m from A. ' + properties,
    reference: 'With b = L − a, the reactions are Pb/L and Pa/L. At the load, M = Pab/L and uᵧ = −Pa²b²/(3EIL).',
    run() {
      const m = span('pinned', 'roller'), a = 1.2, b = L-a;
      m.loads[0].t = a/L;
      const r = elastic(m), sides = r.samples.filter(s => Math.abs(s.t-a/L) < 1e-10);
      if (sides.length !== 2) throw Error('Expected the left and right limits at the point load.');
      return [
        compare('A · vertical reaction', r.reactions[0].fy, P*b/L, 'kN'),
        compare('B · vertical reaction', r.reactions[1].fy, P*a/L, 'kN'),
        compare('Shear just before load', sides[0].V, P*b/L, 'kN'),
        compare('Shear just after load', sides[1].V, -P*a/L, 'kN'),
        ...sides.flatMap((s, i) => [
          compare(i ? 'Moment after load' : 'Moment before load', s.M, P*a*b/L, 'kN·m'),
          compare(i ? 'Displacement after load' : 'Displacement before load', s.uy*1000, -P*a*a*b*b/(3*EI*L)*1000, 'mm'),
        ]),
      ];
    },
  },
  {
    group: '2D elastic', name: 'Propped cantilever with an end release',
    setup: 'Fixed supports 4 m apart. Only the B end of the beam is released. Downward load q = 3 kN/m. ' + properties,
    reference: 'Zero deflection at B requires a prop force of 3qL/8. Superposition gives uᵧ(L/2) = −qL⁴/(192EI).',
    run() {
      const m = span('fixed', 'fixed');
      m.beams[0].releaseB = true;
      m.loads[0] = {...m.loads[0], type: 'distributed', fy: -q};
      const r = elastic(m), mid = r.samples.find(s => Math.abs(s.t-0.5) < 1e-12)!;
      return [
        compare('A · vertical reaction', r.reactions[0].fy, 5*q*L/8, 'kN'),
        compare('B · vertical reaction', r.reactions[1].fy, 3*q*L/8, 'kN'),
        compare('A · moment reaction', r.reactions[0].m, q*L**2/8, 'kN·m'),
        compare('B · moment reaction', r.reactions[1].m, 0, 'kN·m'),
        compare('Midspan displacement', mid.uy*1000, -q*L**4/(192*EI)*1000, 'mm'),
      ];
    },
  },
  {
    group: '2D elastic', name: 'Rigid right-angle frame',
    setup: 'From fixed A, AB runs 4 m right and BC rises H = 2 m. C carries 6 kN to the right. ' + properties,
    reference: 'AB extends by PL/EA and rotates by −PHL/EI. At C the horizontal movement is PL/EA + PH²L/EI + PH³/(3EI).',
    run() {
      const m = span(), H = 2;
      m.nodes.push({...m.nodes[1], id: 'C', y: H});
      m.beams.push({...m.beams[0], id: 'BC', family: 'BC', a: 'B', b: 'C'});
      m.loads[0] = {...m.loads[0], beam: 'BC', fx: P, fy: 0};
      const r = elastic(m), tip = r.nodeDisplacements[2];
      return [
        compare('A · horizontal reaction', r.reactions[0].fx, -P, 'kN'),
        compare('A · vertical reaction', r.reactions[0].fy, 0, 'kN'),
        compare('A · moment reaction', r.reactions[0].m, P*H, 'kN·m'),
        compare('AB · axial tension', r.samples[0].N, P, 'kN'),
        compare('C · horizontal displacement', tip.ux*1000, P*(L/EA+H*H*L/EI+H**3/(3*EI))*1000, 'mm'),
        compare('C · vertical displacement', tip.uy*1000, -P*H*L*L/(2*EI)*1000, 'mm'),
        compare('C · rotation', tip.rotations[0].value, -P*H*(2*L+H)/(2*EI), 'rad'),
      ];
    },
  },
  {
    group: '2D elastic', name: 'Two-bar truss',
    setup: 'Two 5 m struts rise 4 m from pins 6 m apart. A 6 kN load acts down at the apex. E = 200 GPa, A = 60 cm².',
    reference: 'Each bar carries −P/(2 sin α) with sin α = 4/5. The combined vertical stiffness is 2EA sin²α / 5 m.',
    run() {
      const m = span('pinned');
      m.nodes[1] = {...m.nodes[1], x: 3, y: 4};
      m.nodes.push({...m.nodes[0], id: 'C', x: 6});
      m.beams[0].kind = 'strut';
      m.beams.push({...m.beams[0], id: 'BC', family: 'BC', a: 'B', b: 'C'});
      const r = elastic(m), sin = 4/5;
      return [
        compare('Left bar · axial force', r.samples[0].N, -P/(2*sin), 'kN'),
        compare('Right bar · axial force', r.samples.at(-1)!.N, -P/(2*sin), 'kN'),
        compare('Apex · horizontal displacement', r.nodeDisplacements[1].ux*1000, 0, 'mm'),
        compare('Apex · vertical displacement', r.nodeDisplacements[1].uy*1000, -P*5/(2*EA*sin**2)*1000, 'mm'),
      ];
    },
  },
  {
    group: '2D elastic', name: 'Asymmetric four-arm frame',
    setup: 'Four pinned outer supports and a rigid centre loaded with +3 kN in X, −12 kN in Y and +1 kN·m.',
    reference: 'Independent Python solution from scripts/reference-frame.py. Condensing each outer pin leaves three equilibrium equations at the centre.',
    run() {
      const m = structuredClone(original.model);
      if (!validModel(m)) throw Error('Invalid four-arm reference fixture.');
      const r = elastic(m), centre = r.nodeDisplacements.find(n => n.node === audit.center)!;
      const {U, reactions, members} = audit.baseline;
      return [
        compare('Centre · X displacement', centre.ux*1000, U[0]*1000, 'mm'),
        compare('Centre · Y displacement', centre.uy*1000, U[1]*1000, 'mm'),
        compare('Centre · rotation', centre.rotations[0].value, U[2], 'rad'),
        ...reactions.flatMap(ref => {
          const support = r.reactions.find(n => n.node === ref.node)!;
          return [
            compare(ref.node+' · X reaction', support.fx, ref.fx, 'kN'),
            compare(ref.node+' · Y reaction', support.fy, ref.fy, 'kN'),
          ];
        }),
        ...members.flatMap(ref => {
          const samples = r.samples.filter(s => s.beam === ref.beam);
          return [
            compare(ref.label+' · axial force', samples[0].N, ref.N, 'kN'),
            compare(ref.label+' · shear', samples[0].V, ref.V, 'kN'),
            compare(ref.label+' · start moment', samples[0].M, ref.Mstart, 'kN·m'),
            compare(ref.label+' · end moment', samples.at(-1)!.M, ref.Mend, 'kN·m'),
          ];
        }),
      ];
    },
  },
];

function rangeChecks(low: Model, high: Model, kind: RangeIssue['kind']) {
  const below = solve(low).applicability!, above = solve(high).applicability!;
  return [
    exact('Below limit · accepted', below.ok && below.issues.length === 0, true),
    exact('Above limit · accepted', above.ok, false),
    exact('Above limit · warning', above.issues.map(i => i.beam+' · '+i.kind).join(', ') || 'None', 'AB · '+kind),
  ];
}

export const planarLimits: Benchmark[] = [
  {
    group: 'Model limits', name: 'Unsupported 2D beam',
    setup: 'Both ends of a loaded beam are free.',
    reference: 'Rigid-body motion makes the stiffness matrix singular. The solver must report instability.',
    run: () => [rejection(() => solve(span('free')), /^Unstable frame[.:]/, 'Unstable frame')],
  },
  {
    group: 'Model limits', name: '2D strain threshold',
    setup: 'A horizontal strut with free axial movement is loaded to 1,99% and 2,01% axial strain.',
    reference: 'For N = εEA, the first case lies below the 2% strain limit and the second must trigger the strain warning.',
    run() {
      const low = span('fixed', 'roller');
      low.beams[0].kind = 'strut';
      low.loads[0].fy = 0;
      low.loads[0].fx = 0.0199*EA;
      const high = structuredClone(low);
      high.loads[0].fx = 0.0201*EA;
      return rangeChecks(low, high, 'strain');
    },
  },
  {
    group: 'Model limits', name: '2D rotation threshold',
    setup: 'A simply supported 4 m beam carries 449 or 451 kN·m at the roller. ' + properties,
    reference: 'The end rotation ML/(3EI) crosses 0,1 rad while transverse displacement stays below 2% of the span.',
    run() {
      const low = span('pinned', 'roller');
      low.loads[0] = {...low.loads[0], type: 'moment', fy: 0, m: 449};
      const high = structuredClone(low);
      high.loads[0].m = 451;
      return rangeChecks(low, high, 'rotation');
    },
  },
  {
    group: 'Model limits', name: '2D displacement threshold',
    setup: 'A 4 m cantilever carries 56 or 56,5 kN down at its tip. ' + properties,
    reference: 'The relative displacement PL²/(3EI) crosses 5% at 56,25 kN. The rotation stays below 0,1 rad.',
    run() {
      const low = span(), high = span();
      low.loads[0].fy = -56;
      high.loads[0].fy = -56.5;
      return rangeChecks(low, high, 'relative-displacement');
    },
  },
];
