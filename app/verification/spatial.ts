import {solveSpatial, SpatialRangeError} from '../spatial-analysis.ts';
import {SpatialInstabilityError} from '../spatial-instability.ts';
import type {SpatialModel, Vec3} from '../spatial-model.ts';
import {compare, exact, tex, toMM} from './checks.ts';
import type {Benchmark} from './checks.ts';

const L = 3, P = 4;
const E = 200e6, G = 80e6, A = 0.008, Iy = 4e-5, Iz = 1.6e-5, J = 2e-5;
const section = {name: 'Benchmark', E, G, A, Iy, Iz, J, roll: 0};
const bending = tex`EI_y=(200\cdot10^6)(4\cdot10^{-5})=8\,000\;\mathrm{kN\,m^2}`;
const axial = tex`EA=(200\cdot10^6)(0{,}008)=1\,600\,000\;\mathrm{kN}`;
const torsion = tex`GJ=(80\cdot10^6)(2\cdot10^{-5})=1\,600\;\mathrm{kN\,m^2}`;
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
    setup: 'Local y rolls toward global Z. The unequal bending stiffnesses produce sideways movement.',
    reference: 'Resolve the vertical load onto the principal axes. Apply cantilever bending in each plane and rotate the displacements back.',
    given: [
      tex`L=3\;\mathrm m,\quad P=4\;\mathrm{kN},\quad E=200\cdot10^6\;\mathrm{kN/m^2}`,
      tex`F_{y'}=-P\sin30^\circ=-2\;\mathrm{kN},\quad F_{z'}=-P\cos30^\circ=-2\sqrt3\;\mathrm{kN}`,
      tex`I_y=4\cdot10^{-5}\;\mathrm{m^4},\quad I_z=1{,}6\cdot10^{-5}\;\mathrm{m^4}`,
      tex`u_{y'}=\frac{F_{y'}L^3}{3EI_z},\qquad u_{z'}=\frac{F_{z'}L^3}{3EI_y}`,
      tex`S=\sqrt3(1/I_y-1/I_z),\quad D=3/I_y+1/I_z`,
    ],
    run(record) {
      const r = solveSpatial(record(cantilever(30))), tip = r.nodes[1];
      const side = Math.sqrt(3)*(1/Iy-1/Iz), down = 3/Iy+1/Iz;
      return [
        compare('B · Y displacement', tip.displacement.y*1000, P*L**3*side/(12*E)*1000, 'mm',
          [tex`U_Y=u_{y'}\cos30^\circ-u_{z'}\sin30^\circ=\frac{PL^3}{12E}\,S`,
           tex`U_Y=\frac{4\cdot3^3\sqrt3}{12(200\cdot10^6)}(25\,000-62\,500)${toMM}`]),
        compare('B · Z displacement', tip.displacement.z*1000, -P*L**3*down/(12*E)*1000, 'mm',
          [tex`U_Z=u_{y'}\sin30^\circ+u_{z'}\cos30^\circ=-\frac{PL^3}{12E}\,D`,
           tex`U_Z=-\frac{4\cdot3^3}{12(200\cdot10^6)}(3\cdot25\,000+62\,500)${toMM}`]),
        compare('B · Y rotation', tip.rotation!.y, P*L**2*down/(8*E), 'rad',
          [tex`\theta_Y=-U'_Z(L)=-\frac{3U_Z}{2L}=\frac{PL^2}{8E}\,D`, tex`\theta_Y=\frac{4\cdot3^2}{8(200\cdot10^6)}(137\,500)`]),
        compare('B · Z rotation', tip.rotation!.z, P*L**2*side/(8*E), 'rad',
          [tex`\theta_Z=U'_Y(L)=\frac{3U_Y}{2L}=\frac{PL^2}{8E}\,S`, tex`\theta_Z=\frac{4\cdot3^2\sqrt3}{8(200\cdot10^6)}(25\,000-62\,500)`]),
        compare('A · Y moment', r.reactions[0].moment.y, -P*L, 'kN·m',
          tex`M_{Ay}=-PL=-4\cdot3`),
        compare('A · Z force', r.reactions[0].force.z, P, 'kN',
          tex`R_{Az}+(-4)=0\quad\Rightarrow\quad R_{Az}=P`),
      ];
    },
  },
  {
    group: '3D elastic', name: 'Corner frame in bending and torsion',
    setup: 'The vertical force at C bends both legs and twists AB.',
    reference: 'Balance the moment of the tip force about A. Add the vertical movement caused by twist to the bending of both legs.',
    given: [tex`L=AB=3\;\mathrm m,\quad H=BC=2\;\mathrm m,\quad P=4\;\mathrm{kN}`, bending, torsion,
      tex`\mathbf r_C\times\mathbf F=(L,H,0)\times(0,0,-P)=(-PH,PL,0)`],
    run(record) {
      const m = cantilever(), H = 2;
      m.nodes.push({...m.nodes[1], id: 'C', y: H});
      m.members.push({...m.members[0], id: 'BC', a: 'B', b: 'C'});
      m.loads![0].targetId = 'C';
      const r = solveSpatial(record(m)), twist = -P*H*L/(G*J);
      return [
        compare('A · X moment', r.reactions[0].moment.x, P*H, 'kN·m',
          tex`M_{Ax}=PH=4\cdot2`),
        compare('A · Y moment', r.reactions[0].moment.y, -P*L, 'kN·m',
          tex`M_{Ay}=-PL=-4\cdot3`),
        compare('AB · internal torque', r.members[0].samples[0].T, -P*H, 'kN·m',
          tex`T_{AB}=-M_{Ax}=-4\cdot2`),
        compare('B · twist about X', r.nodes[1].rotation!.x, twist, 'rad',
          tex`\phi_B=\frac{T_{AB}L}{GJ}=\frac{-8\cdot3}{1\,600}`),
        compare('C · Z displacement', r.nodes[2].displacement.z*1000, (H*twist-P*(L**3+H**3)/(3*E*Iy))*1000, 'mm',
          [tex`U_{Cz}=H\phi_B-\frac{P(L^3+H^3)}{3EI_y}`, tex`U_{Cz}=\left[2(-0{,}015)-\frac{4(3^3+2^3)}{3\cdot8\,000}\right]${toMM}`]),
      ];
    },
  },
  {
    group: '3D elastic', name: 'Uniform load between fixed supports',
    setup: 'The beam is fixed at both ends and carries a uniform downward load.',
    reference: 'Both displacement and slope vanish at each end. Integrating the beam equation gives the following interior displacement.',
    given: [tex`L=3\;\mathrm m,\quad q=6\;\mathrm{kN/m}`, bending,
      tex`EI_y U_Z^{(4)}=-q,\qquad U_Z(x)=-\frac{qx^2(L-x)^2}{24EI_y}`],
    run(record) {
      const m = cantilever(), q = 6;
      m.nodes[1].support = 'fixed';
      m.loads = [{id: 'q', target: 'member', targetId: 'AB', kind: 'distributed', t: 0, vector: xyz(0, 0, -q)}];
      const r = solveSpatial(record(m)), mid = r.members[0].samples.find(s => Math.abs(s.t-0.5) < 1e-12)!;
      return [
        compare('A · Z force', r.reactions[0].force.z, q*L/2, 'kN',
          tex`R_{Az}=qL/2=6\cdot3/2`),
        compare('B · Z force', r.reactions[1].force.z, q*L/2, 'kN',
          tex`R_{Bz}=qL-R_{Az}=6\cdot3-9`),
        compare('A · Y moment', r.reactions[0].moment.y, -q*L**2/12, 'kN·m',
          tex`M_{Ay}=EI_y U''_Z(0)=-\frac{qL^2}{12}=-\frac{6\cdot3^2}{12}`),
        compare('B · Y moment', r.reactions[1].moment.y, q*L**2/12, 'kN·m',
          tex`M_{By}=-M_{Ay}=\frac{6\cdot3^2}{12}`),
        compare('Midspan · Z displacement', mid.displacement.z*1000, -q*L**4/(384*E*Iy)*1000, 'mm',
          [tex`U_Z(L/2)=-\frac{qL^4}{384EI_y}`, tex`U_Z(L/2)=-\frac{6\cdot3^4}{384\cdot8\,000}${toMM}`]),
        compare('Peak displacement', r.maxDisplacement*1000, q*L**4/(384*E*Iy)*1000, 'mm',
          [tex`U'_Z(x)=-\frac{qx(L-x)(L-2x)}{12EI_y}=0\quad\Rightarrow\quad x=L/2\ \text{inside the span}`, tex`\delta_{\max}=|U_Z(L/2)|=\frac{6\cdot3^4}{384\cdot8\,000}${toMM}`]),
      ];
    },
  },
  {
    group: '3D elastic', name: 'Three inclined struts',
    setup: 'Three pins lie 1 m from the base centre, 120° apart. The common apex is 1 m above the base.',
    reference: 'Symmetry gives equal axial forces. Project each strut stiffness onto the vertical axis.',
    given: [axial, tex`P=4\;\mathrm{kN},\quad L=\sqrt{1^2+1^2}=\sqrt2\;\mathrm m,\quad \sin\alpha=1/\sqrt2`],
    run(record) {
      const base = [xyz(1,0,0), xyz(-0.5,Math.sqrt(3)/2,0), xyz(-0.5,-Math.sqrt(3)/2,0)];
      const m: SpatialModel = {
        nodes: base.map((v, i) => ({...v, id: 'A'+i, joint: 'rigid', support: 'pinned'})),
        members: base.map((_, i) => ({id: 'S'+i, kind: 'strut', a: 'A'+i, b: 'B', section})),
        loads: [{id: 'P', target: 'node', targetId: 'B', kind: 'force', t: 0, vector: xyz(0, 0, -P)}],
      };
      m.nodes.push({id: 'B', ...xyz(0,0,1), joint: 'rigid', support: 'free'});
      const r = solveSpatial(record(m)), tip = r.nodes.find(n => n.id === 'B')!;
      return [
        compare('Apex · Z displacement', tip.displacement.z*1000, -P*2*Math.sqrt(2)/(3*E*A)*1000, 'mm',
          [tex`k_Z=3\frac{EA}{L}\sin^2(45^\circ)=\frac{3(1\,600\,000)}{2\sqrt2}`, tex`U_Z=-\frac{P}{k_Z}=-\frac{4\cdot2\sqrt2}{3(1\,600\,000)}${toMM}`]),
        ...base.map((_, i) => compare('Strut '+(i+1)+' · axial force', r.members[i].samples[0].N, -P*Math.sqrt(2)/3, 'kN',
          tex`3N\sin\alpha=-P\quad\Rightarrow\quad N_{A_{${i}}B}=-\frac{4\sqrt2}{3}`)),
      ];
    },
  },
];

function outsideRange(model: SpatialModel, kind: SpatialRangeError['issue']['kind'], work: string) {
  let diagnosis = 'Accepted';
  try {
    solveSpatial(model);
  } catch (error) {
    if (!(error instanceof SpatialRangeError)) throw error;
    diagnosis = error.issue.beam+' · '+error.issue.kind;
  }
  return exact('Above limit · warning', diagnosis, 'AB · '+kind,
    [work, tex`\text{Member } AB\ \Rightarrow\ \text{${kind.replace('-', ' ')} limit exceeded}`]);
}

export const spatialLimits: Benchmark[] = [
  {
    group: 'Model limits', name: 'Torque about a free axis',
    setup: 'A beam is pinned at both ends. A 1 kN·m couple acts along its axis.',
    reference: 'Neither support restrains axial spin. A nonzero net torque must trigger a rotational instability.',
    given: [tex`M_{Ax}=M_{Bx}=0,\quad T=1\;\mathrm{kN\,m}`],
    run(record) {
      const m = cantilever();
      m.nodes.forEach(node => node.support = 'pinned');
      m.loads = [{id: 'T', target: 'node', targetId: 'B', kind: 'moment', t: 0, vector: xyz(1, 0, 0)}];
      const work = tex`\sum M_x=0+0+1\ne0\quad\Rightarrow\quad\text{unrestrained rotation about }X`;
      try {
        solveSpatial(record(m));
      } catch (error) {
        if (!(error instanceof SpatialInstabilityError)) throw error;
        return [exact('Instability type', error.instability.kind, 'rotation', work)];
      }
      return [exact('Instability type', 'Accepted', 'rotation', work)];
    },
  },
  {
    group: 'Model limits', name: '3D displacement threshold',
    setup: 'A downward tip force is applied to the cantilever at two different levels.',
    reference: 'Compare displacement relative to length. Both tip slopes remain below the rotation limit.',
    given: [bending, tex`L=3\;\mathrm m,\qquad r=\frac{|U_Z|}{L}=\frac{PL^2}{3EI_y},\quad r_{\lim}=0{,}05`],
    run(record) {
      const low = cantilever(), high = cantilever();
      low.loads![0].vector.z = -132;
      high.loads![0].vector.z = -134;
      return [
        compare('Below limit · Z displacement', solveSpatial(record(low)).nodes[1].displacement.z*1000, -148.5, 'mm',
          [tex`r_1=\frac{132\cdot3^2}{3\cdot8\,000}=0{,}0495<0{,}05`, tex`U_Z=-r_1 L=-0{,}0495\cdot3${toMM}`]),
        outsideRange(record(high), 'relative-displacement', tex`r_2=\frac{134\cdot3^2}{3\cdot8\,000}=0{,}05025>0{,}05`),
      ];
    },
  },
  {
    group: 'Model limits', name: '3D rotation threshold',
    setup: 'Pure torque twists the cantilever about its longitudinal axis.',
    reference: 'Compare the twist with the rotation threshold. There is no translation or axial strain.',
    given: [torsion, tex`L=3\;\mathrm m,\quad\phi=\frac{TL}{GJ},\quad\phi_{\lim}=0{,}1\;\mathrm{rad}`],
    run(record) {
      const low = cantilever();
      low.loads = [{id: 'T', target: 'node', targetId: 'B', kind: 'moment', t: 0, vector: xyz(53,0,0)}];
      const high = structuredClone(low);
      high.loads![0].vector.x = 54;
      return [
        compare('Below limit · twist', solveSpatial(record(low)).nodes[1].rotation!.x, 53*L/(G*J), 'rad',
          [tex`\phi_1=\frac{53\cdot3}{1\,600}<0{,}1\ \mathrm{rad}`, tex`\phi_1=\frac{159}{1\,600}`]),
        outsideRange(record(high), 'rotation', tex`\phi_2=\frac{54\cdot3}{1\,600}=0{,}10125>0{,}1\;\mathrm{rad}`),
      ];
    },
  },
  {
    group: 'Model limits', name: '3D strain threshold',
    setup: 'An axial force pulls on the cantilever at two different levels.',
    reference: 'Compare the axial strain with the 2% limit and calculate the extension for the lower load.',
    given: [axial, tex`L=3\;\mathrm m,\quad\varepsilon=\frac{N}{EA},\quad\varepsilon_{\lim}=0{,}02`],
    run(record) {
      const low = cantilever(), high = cantilever();
      low.loads![0].vector = xyz(31840,0,0);
      high.loads![0].vector = xyz(32160,0,0);
      return [
        compare('Below limit · extension', solveSpatial(record(low)).nodes[1].displacement.x*1000, 0.0199*L*1000, 'mm',
          [tex`\varepsilon_1=\frac{31\,840}{1\,600\,000}=0{,}0199<0{,}02`, tex`U_X=\varepsilon_1 L=0{,}0199\cdot3${toMM}`]),
        outsideRange(record(high), 'strain', tex`\varepsilon_2=\frac{32\,160}{1\,600\,000}=0{,}0201>0{,}02`),
      ];
    },
  },
];
