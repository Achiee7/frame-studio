import {solve} from '../solver.ts';
import {validModel} from '../model.ts';
import type {Model, Support} from '../model.ts';
import original from '../../scripts/fixtures/audit-original-frame.json' with {type: 'json'};
import audit from '../../scripts/fixtures/audit-reference.json' with {type: 'json'};
import {compare, exact, rejection, tex, toMM} from './checks.ts';
import {fourArmInputs, armWork, centreWork} from './four-arm.ts';
import type {Benchmark} from './checks.ts';
import type {RangeIssue} from '../analysis-validity.ts';

// Reference properties in kN and m, independent of the editor's presets.
const E = 200e6, A = 0.006, I = 3e-5, L = 4, P = 6, q = 3;
const EA = E*A, EI = E*I;
const bending = tex`EI=(200\cdot10^6)(3\cdot10^{-5})=6\,000\;\mathrm{kN\,m^2}`;
const axial = tex`EA=(200\cdot10^6)(0{,}006)=1\,200\,000\;\mathrm{kN}`;
const spanLoad = tex`L=4\;\mathrm m,\qquad P=6\;\mathrm{kN}`;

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
    setup: 'The left end is fixed. A downward point force acts at the free tip.',
    reference: 'Balance the support forces and moments, then integrate the bending curvature from the fixed end.',
    given: [spanLoad, bending, tex`EI\,u_y''(x)=-P(L-x),\qquad u_y(0)=u_y'(0)=0`],
    run(record) {
      const r = elastic(record(span())), tip = r.nodeDisplacements[1];
      return [
        compare('A · vertical reaction', r.reactions[0].fy, P, 'kN',
          tex`\sum F_y=R_{Ay}-6=0\quad\Rightarrow\quad R_{Ay}=P`),
        compare('A · moment reaction', r.reactions[0].m, P*L, 'kN·m',
          tex`\sum M_A=0\quad\Rightarrow\quad M_A=PL=6\cdot4`),
        compare('Root bending moment', r.samples[0].M, -P*L, 'kN·m',
          tex`M(0)=-M_A=-6\cdot4`),
        compare('B · vertical displacement', tip.uy*1000, -P*L**3/(3*EI)*1000, 'mm',
          [tex`u_y(L)=\int_0^L\frac{-P(L-x)^2}{EI}\,dx=-\frac{PL^3}{3EI}`, tex`u_y(L)=-\frac{6\cdot4^3}{3\cdot6\,000}${toMM}`]),
        compare('B · rotation', tip.rotations[0].value, -P*L**2/(2*EI), 'rad',
          [tex`\theta_B=\int_0^L\frac{-P(L-x)}{EI}\,dx`, tex`\theta_B=-\frac{PL^2}{2EI}=-\frac{6\cdot4^2}{2\cdot6\,000}`]),
        compare('Peak displacement', r.maxDisplacement, P*L**3/(3*EI)*1000, 'mm',
          tex`\delta_{\max}=|u_y(L)|=\frac{6\cdot4^3}{3\cdot6\,000}${toMM}`),
      ];
    },
  },
  {
    group: '2D elastic', name: 'Simply supported beam with an offset load',
    setup: 'A point force acts between a pin and a roller.',
    reference: 'Balance moments about each support. Shear jumps at the load, while moment and displacement remain continuous.',
    given: [spanLoad, bending, tex`a=1{,}2\;\mathrm m,\quad b=L-a=2{,}8\;\mathrm m`,
      tex`\frac{\partial M(x)}{\partial P}=\begin{cases}bx/L&0\le x\le a\\a(L-x)/L&a<x\le L\end{cases}`,
      tex`u_y(a)=-\frac1{EI}\int_0^L M(x)\frac{\partial M(x)}{\partial P}\,dx
        =-\frac{P(b^2 a^3+a^2 b^3)}{3EIL^2}`],
    run(record) {
      const m = span('pinned', 'roller'), a = 1.2, b = L-a;
      m.loads[0].t = a/L;
      const r = elastic(record(m)), sides = r.samples.filter(s => Math.abs(s.t-a/L) < 1e-10);
      if (sides.length !== 2) throw Error('Expected the left and right limits at the point load.');
      return [
        compare('A · vertical reaction', r.reactions[0].fy, P*b/L, 'kN',
          tex`R_A L=Pb\quad\Rightarrow\quad R_A=\frac{6\cdot2{,}8}{4}`),
        compare('B · vertical reaction', r.reactions[1].fy, P*a/L, 'kN',
          tex`R_B L=Pa\quad\Rightarrow\quad R_B=\frac{6\cdot1{,}2}{4}`),
        compare('Shear just before load', sides[0].V, P*b/L, 'kN',
          tex`V(a^-) = R_A =\frac{6\cdot2{,}8}{4}`),
        compare('Shear just after load', sides[1].V, -P*a/L, 'kN',
          tex`V(a^+) = R_A-P=4{,}2-6`),
        ...sides.flatMap((s, i) => [
          compare(i ? 'Moment after load' : 'Moment before load', s.M, P*a*b/L, 'kN·m',
            i ? tex`M(a^+)=R_B b=1{,}8\cdot2{,}8` : tex`M(a^-)=R_A a=4{,}2\cdot1{,}2`),
          compare(i ? 'Displacement after load' : 'Displacement before load', s.uy*1000, -P*a*a*b*b/(3*EI*L)*1000, 'mm',
            [tex`u_y(a^+)=u_y(a^-)=-\frac{Pa^2 b^2}{3EIL}`, tex`u_y(a)=-\frac{6(1{,}2)^2(2{,}8)^2}{3\cdot6\,000\cdot4}${toMM}`]),
        ]),
      ];
    },
  },
  {
    group: '2D elastic', name: 'Propped cantilever with an end release',
    setup: 'The right support restrains translation while the released beam end can rotate.',
    reference: 'Superpose the downward uniform load and an upward tip reaction so the end displacement vanishes.',
    given: [tex`L=4\;\mathrm m,\quad q=3\;\mathrm{kN/m}`, bending,
      tex`u_B=-\frac{qL^4}{8EI}+\frac{R_B L^3}{3EI}=0`],
    run(record) {
      const m = span('fixed', 'fixed');
      m.beams[0].releaseB = true;
      m.loads[0] = {...m.loads[0], type: 'distributed', fy: -q};
      const r = elastic(record(m)), mid = r.samples.find(s => Math.abs(s.t-0.5) < 1e-12)!;
      return [
        compare('A · vertical reaction', r.reactions[0].fy, 5*q*L/8, 'kN',
          tex`R_A=qL-R_B=3\cdot4-4{,}5`),
        compare('B · vertical reaction', r.reactions[1].fy, 3*q*L/8, 'kN',
          tex`R_B=\frac{qL^4}{8EI}\frac{3EI}{L^3}=\frac{3\cdot3\cdot4}{8}`),
        compare('A · moment reaction', r.reactions[0].m, q*L**2/8, 'kN·m',
          tex`M_A=qL\frac L2-R_B L=3\cdot4\cdot2-4{,}5\cdot4`),
        compare('B · moment reaction', r.reactions[1].m, 0, 'kN·m',
          tex`k_{\theta,B}=0\quad\Rightarrow\quad M_B=k_{\theta,B}\Delta\theta`),
        compare('Midspan displacement', mid.uy*1000, -q*L**4/(192*EI)*1000, 'mm',
          [tex`u_y(x)=-\frac{qx^2(6L^2-4Lx+x^2)}{24EI}+\frac{R_B x^2(3L-x)}{6EI}`, tex`u_y(L/2)=-\frac{qL^4}{192EI}=-\frac{3\cdot4^4}{192\cdot6\,000}${toMM}`]),
      ];
    },
  },
  {
    group: '2D elastic', name: 'Rigid right-angle frame',
    setup: 'The two legs meet at a rigid corner. The horizontal tip force also bends the horizontal leg.',
    reference: 'Add axial extension, movement due to joint rotation and bending of the upright.',
    given: [spanLoad, tex`H=2\;\mathrm m,\quad M_B=-PH=-12\;\mathrm{kN\,m}`, axial, bending,
      tex`\theta_B=-PHL/(EI)=-0{,}008\;\mathrm{rad}`],
    run(record) {
      const m = span(), H = 2;
      m.nodes.push({...m.nodes[1], id: 'C', y: H});
      m.beams.push({...m.beams[0], id: 'BC', family: 'BC', a: 'B', b: 'C'});
      m.loads[0] = {...m.loads[0], beam: 'BC', fx: P, fy: 0};
      const r = elastic(record(m)), tip = r.nodeDisplacements[2];
      return [
        compare('A · horizontal reaction', r.reactions[0].fx, -P, 'kN',
          tex`\sum F_x=R_{Ax}+6=0\quad\Rightarrow\quad R_{Ax}=-P`),
        compare('A · vertical reaction', r.reactions[0].fy, 0, 'kN',
          tex`\sum F_y=0\quad\Rightarrow\quad R_{Ay}=-P\sin(0)`),
        compare('A · moment reaction', r.reactions[0].m, P*H, 'kN·m',
          tex`M_A=PH=6\cdot2`),
        compare('AB · axial tension', r.samples[0].N, P, 'kN',
          tex`N_{AB}=-R_{Ax}=-(-6)`),
        compare('C · horizontal displacement', tip.ux*1000, P*(L/EA+H*H*L/EI+H**3/(3*EI))*1000, 'mm',
          [tex`u_{Cx}=\frac{PL}{EA}-H\theta_B+\frac{PH^3}{3EI}`, tex`u_{Cx}=\left(\frac{24}{1\,200\,000}+2(0{,}008)+\frac{6\cdot2^3}{18\,000}\right)${toMM}`]),
        compare('C · vertical displacement', tip.uy*1000, -P*H*L*L/(2*EI)*1000, 'mm',
          tex`u_{Cy}=\frac{M_BL^2}{2EI}=\frac{-12\cdot4^2}{2\cdot6\,000}${toMM}`),
        compare('C · rotation', tip.rotations[0].value, -P*H*(2*L+H)/(2*EI), 'rad',
          tex`\theta_C=\theta_B-\frac{PH^2}{2EI}=-0{,}008-\frac{6\cdot2^2}{12\,000}`),
      ];
    },
  },
  {
    group: '2D elastic', name: 'Two-bar truss',
    setup: 'Two equal struts rise 4 m from pins spaced 6 m apart.',
    reference: 'Symmetry cancels horizontal motion. Project each axial stiffness onto the vertical direction.',
    given: [axial, tex`P=6\;\mathrm{kN},\quad L=\sqrt{3^2+4^2}=5\;\mathrm m,\quad \sin\alpha=\frac45`],
    run(record) {
      const m = span('pinned');
      m.nodes[1] = {...m.nodes[1], x: 3, y: 4};
      m.nodes.push({...m.nodes[0], id: 'C', x: 6});
      m.beams[0].kind = 'strut';
      m.beams.push({...m.beams[0], id: 'BC', family: 'BC', a: 'B', b: 'C'});
      const r = elastic(record(m)), sin = 4/5;
      return [
        compare('Left bar · axial force', r.samples[0].N, -P/(2*sin), 'kN',
          tex`2N\sin\alpha=-P\quad\Rightarrow\quad N=-\frac{6}{2(4/5)}`),
        compare('Right bar · axial force', r.samples.at(-1)!.N, -P/(2*sin), 'kN',
          tex`N_{BC}=N_{AB}=-\frac{6}{2(4/5)}`),
        compare('Apex · horizontal displacement', r.nodeDisplacements[1].ux*1000, 0, 'mm',
          tex`N_{AB}=N_{BC}\quad\Rightarrow\quad u_{Bx}=-u_{Bx}`),
        compare('Apex · vertical displacement', r.nodeDisplacements[1].uy*1000, -P*5/(2*EA*sin**2)*1000, 'mm',
          [tex`k_y=2\frac{EA}{L}\sin^2\alpha=\frac{2(1\,200\,000)}5\left(\frac45\right)^2`, tex`u_{By}=-\frac{P}{k_y}=-\frac{6}{307\,200}${toMM}`]),
      ];
    },
  },
  {
    group: '2D elastic', name: 'Asymmetric four-arm frame',
    setup: 'Four pinned outer supports and a rigid centre loaded with +3 kN in X, −12 kN in Y and +1 kN·m.',
    reference: 'The independent Python solution reduces the four arms to three equations at the centre. The arrows give the member order. Each direction vector runs from the centre to a pin.',
    given: fourArmInputs,
    run(record) {
      const m = structuredClone(original.model);
      if (!validModel(m)) throw Error('Invalid four-arm reference fixture.');
      const r = elastic(record(m)), centre = r.nodeDisplacements.find(n => n.node === audit.center)!;
      const {U, reactions, members} = audit.baseline;
      return [
        compare('Centre · X displacement', centre.ux*1000, U[0]*1000, 'mm',
          centreWork(0)),
        compare('Centre · Y displacement', centre.uy*1000, U[1]*1000, 'mm',
          centreWork(1)),
        compare('Centre · rotation', centre.rotations[0].value, U[2], 'rad',
          centreWork(2)),
        ...reactions.flatMap(ref => {
          const support = r.reactions.find(n => n.node === ref.node)!;
          const work = armWork(ref.node);
          return [
            compare(ref.node+' · X reaction', support.fx, ref.fx, 'kN',
              work.x),
            compare(ref.node+' · Y reaction', support.fy, ref.fy, 'kN',
              work.y),
          ];
        }),
        ...members.flatMap(ref => {
          const samples = r.samples.filter(s => s.beam === ref.beam);
          const work = armWork(ref.beam);
          return [
            compare(ref.label+' · axial force', samples[0].N, ref.N, 'kN',
              work.axial),
            compare(ref.label+' · shear', samples[0].V, ref.V, 'kN',
              work.shear),
            compare(ref.label+' · start moment', samples[0].M, ref.Mstart, 'kN·m',
              work.start),
            compare(ref.label+' · end moment', samples.at(-1)!.M, ref.Mend, 'kN·m',
              work.end),
          ];
        }),
      ];
    },
  },
];

function rangeChecks(low: Model, high: Model, kind: RangeIssue['kind'], lowWork: string, highWork: string) {
  const below = solve(low).applicability!, above = solve(high).applicability!;
  return [
    exact('Below limit · accepted', below.ok && below.issues.length === 0, true,
      lowWork),
    exact('Above limit · accepted', above.ok, false,
      highWork),
    exact('Above limit · warning', above.issues.map(i => i.beam+' · '+i.kind).join(', ') || 'None', 'AB · '+kind,
      [highWork, tex`\text{Member } AB\ \Rightarrow\ \text{${kind.replace('-', ' ')} limit exceeded}`]),
  ];
}

export const planarLimits: Benchmark[] = [
  {
    group: 'Model limits', name: 'Unsupported 2D beam',
    setup: 'Both ends of a loaded beam are free.',
    reference: 'Rigid-body motion makes the stiffness matrix singular. The solver must report instability.',
    given: [spanLoad, tex`\sum R_y=0,\quad\sum F_y=0-6\ne0`],
    run: record => [rejection(() => solve(record(span('free'))), /^Unstable frame[.:]/, 'Unstable frame',
      [tex`\text{Free planar rigid motions}=2\ \text{translations}+1\ \text{rotation}`,
       tex`\dim\ker K\ge3\quad\Rightarrow\quad\det K=0`])],
  },
  {
    group: 'Model limits', name: '2D strain threshold',
    setup: 'A horizontal strut with free axial movement is loaded to 1,99% and 2,01% axial strain.',
    reference: 'Divide the axial force by the axial stiffness factor and compare both trials with the strain limit.',
    given: [axial, tex`\varepsilon=\frac{N}{EA},\quad\varepsilon_{\lim}=0{,}02`],
    run(record) {
      const low = span('fixed', 'roller');
      low.beams[0].kind = 'strut';
      low.loads[0].fy = 0;
      low.loads[0].fx = 0.0199*EA;
      const high = structuredClone(low);
      high.loads[0].fx = 0.0201*EA;
      return rangeChecks(record(low), record(high), 'strain',
        tex`\varepsilon_1=\frac{23\,880}{1\,200\,000}=0{,}0199<0{,}02`,
        tex`\varepsilon_2=\frac{24\,120}{1\,200\,000}=0{,}0201>0{,}02`);
    },
  },
  {
    group: 'Model limits', name: '2D rotation threshold',
    setup: 'A simply supported beam carries an end moment at the roller.',
    reference: 'Compare the end rotation with the rotation limit. Transverse movement stays below 2% of the span.',
    given: [bending, tex`L=4\;\mathrm m,\quad\theta_B=\frac{ML}{3EI},\quad\theta_{\lim}=0{,}1\;\mathrm{rad}`],
    run(record) {
      const low = span('pinned', 'roller');
      low.loads[0] = {...low.loads[0], type: 'moment', fy: 0, m: 449};
      const high = structuredClone(low);
      high.loads[0].m = 451;
      return rangeChecks(record(low), record(high), 'rotation',
        tex`\theta_1=\frac{449\cdot4}{3\cdot6\,000}\approx0{,}09978<0{,}1`,
        tex`\theta_2=\frac{451\cdot4}{3\cdot6\,000}\approx0{,}10022>0{,}1`);
    },
  },
  {
    group: 'Model limits', name: '2D displacement threshold',
    setup: 'A cantilever carries a downward tip force at two load levels.',
    reference: 'Compare the tip movement divided by the span with the 5% threshold.',
    given: [bending, tex`L=4\;\mathrm m,\quad\frac{|u_B|}{L}=\frac{PL^2}{3EI},\quad r_{\lim}=0{,}05`],
    run(record) {
      const low = span(), high = span();
      low.loads[0].fy = -56;
      high.loads[0].fy = -56.5;
      return rangeChecks(record(low), record(high), 'relative-displacement',
        tex`r_1=\frac{56\cdot4^2}{3\cdot6\,000}\approx0{,}04978<0{,}05`,
        tex`r_2=\frac{56{,}5\cdot4^2}{3\cdot6\,000}\approx0{,}05022>0{,}05`);
    },
  },
];
