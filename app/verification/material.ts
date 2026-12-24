import {fiberResponse} from '../materials.ts';
import {solveMaterial} from '../plastic.ts';
import type {Model} from '../model.ts';
import {compare, exact, tex, toMM} from './checks.ts';
import type {Benchmark} from './checks.ts';

const E = 200e6, fy = 240e3, hardening = 0.02;
const material = {id: 'test', name: 'Bilinear', family: 'Test', E, fy: fy/1000, hardening};
const b = 0.05, h = 0.1, A = b*h, I = b*h**3/12;
const properties = tex`E=200\,000\;\mathrm{MPa},\quad f_y=240\;\mathrm{MPa},\quad E_t=0{,}02E=4\,000\;\mathrm{MPa}`;
const unload = tex`\kappa_{\rm res}=\kappa-\frac M{EI}=0{,}048-\frac{27{,}5}{833{,}333\ldots}=0{,}015\;\mathrm{m^{-1}}`;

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
    setup: 'The bar is pulled past yield and unloaded to zero force.',
    reference: 'Add the elastic and post-yield strains. Only the elastic part of the total strain recovers on unloading.',
    given: [properties, tex`L=1\,000\;\mathrm{mm},\quad A=5\,000\;\mathrm{mm^2}`,
      tex`\sigma=\frac{P}{A}=\frac{1\,320\cdot10^3}{5\,000}=264\;\mathrm{MPa}<2f_y`],
    run(record) {
      const P = 1320, stress = P/A, strain = fy/E+(stress-fy)/(hardening*E);
      const r = solveMaterial(record(bar(P)));
      return [
        exact('Response', r.status, 'plastic',
          tex`\sigma_{\max}=264>f_y=240\;\mathrm{MPa}\ \Rightarrow\ \text{plastic extension}`),
        exact('Target reached', r.reachedTarget, true,
          [tex`E_t=4\,000\;\mathrm{MPa}>0,\quad\varepsilon=0{,}0072<0{,}02`, tex`\text{No failure limit specified}\quad\Rightarrow\quad\lambda=1`]),
        compare('Support reaction', r.loaded.reactions[0].fx, -P, 'kN',
          tex`R_{Ax}+1\,320=0\quad\Rightarrow\quad R_{Ax}=-P`),
        compare('Loaded extension', r.loaded.nodeDisplacements[1].ux*1000, strain*1000, 'mm',
          [tex`\varepsilon=\frac{f_y}{E}+\frac{\sigma-f_y}{E_t}=\frac{240}{200\,000}+\frac{264-240}{4\,000}=0{,}0072`, tex`\Delta L=\varepsilon L=0{,}0072\cdot1\,000`]),
        compare('Final load factor', r.unloadingHistory.at(-1)!.factor, 0, '',
          tex`\lambda_{\rm end}=\frac{P_{\rm end}}{P}=\frac{0}{1\,320}`),
        compare('Unloaded extension', r.unloaded!.nodeDisplacements[1].ux*1000, (strain-stress/E)*1000, 'mm',
          [tex`\Delta\varepsilon_{\rm elastic}=\frac{\sigma}{E}=\frac{264}{200\,000}=0{,}00132`, tex`\Delta L_{\rm res}=(0{,}0072-0{,}00132)\cdot1\,000`]),
        compare('Unloaded reaction', r.unloaded!.reactions[0].fx, 0, 'kN',
          tex`R_{Ax,\rm end}+0=0\quad\Rightarrow\quad R_{Ax,\rm end}`),
      ];
    },
  },
  {
    group: 'Material', name: 'Reverse yielding of a fibre',
    setup: 'A single fibre is stretched and brought back to zero strain.',
    reference: 'With kinematic hardening, the elastic reversal spans twice the yield strain. Further reversal follows the post-yield slope.',
    given: [properties, tex`\varepsilon_1=0{,}004,\quad\varepsilon_2=0,\quad\varepsilon_y=\frac{240}{200\,000}=0{,}0012`],
    run(record) {
      const {strain} = record({strain: 0.004, material});
      const peak = fiberResponse(strain, {plastic: 0, yielded: false}, material);
      const reversed = fiberResponse(0, peak.state, material);
      return [
        compare('Peak stress', peak.stress/1000, (fy+hardening*(E*strain-fy))/1000, 'MPa',
          [tex`\sigma_1=f_y+E_t(\varepsilon_1-\varepsilon_y)`, tex`\sigma_1=240+4\,000(0{,}004-0{,}0012)`]),
        compare('Final stress', reversed.stress/1000, -(1-hardening)*fy/1000, 'MPa',
          [tex`\varepsilon_r=\varepsilon_1-2\varepsilon_y=0{,}0016,\quad \sigma_r=251{,}2-2(240)=-228{,}8\;\mathrm{MPa}`, tex`\sigma_2=\sigma_r+E_t(0-\varepsilon_r)=-228{,}8-4\,000(0{,}0016)`]),
        compare('Final plastic strain', reversed.state.plastic, (1-hardening)*fy/E, '',
          tex`\varepsilon_{p,2}=\varepsilon_2-\sigma_2/E=0-\frac{-235{,}2}{200\,000}`),
        compare('Final tangent / E', reversed.tangent/E, hardening, '',
          tex`\varepsilon_2<\varepsilon_r\quad\Rightarrow\quad\frac{d\sigma/d\varepsilon}{E}=\frac{4\,000}{200\,000}`),
      ];
    },
  },
  {
    group: 'Material', name: 'Plastic bending of a rectangular section',
    setup: 'The rectangular section has zero hardening. The end moment produces constant curvature.',
    reference: 'Integrate the elastic core and the yielded bands to find the core half-depth and curvature.',
    given: [
      tex`b=0{,}05\;\mathrm m,\quad h=0{,}1\;\mathrm m,\quad L=1\;\mathrm m,\quad M=27{,}5\;\mathrm{kN\,m}`,
      tex`f_y=240\,000\;\mathrm{kN/m^2},\quad E=200\cdot10^6\;\mathrm{kN/m^2}`,
      tex`EI=\frac{Ebh^3}{12}=833{,}333\ldots\;\mathrm{kN\,m^2}`,
      tex`M=2b\left(\int_0^c E\kappa y^2\,dy+\int_c^{h/2} f_y y\,dy\right)=f_y b\left(\frac{h^2}4-\frac{c^2}3\right)`,
      tex`c=\sqrt{3\left(\frac{0{,}1^2}4-\frac{27{,}5}{240\,000(0{,}05)}\right)}=0{,}025\;\mathrm m`,
      tex`\kappa=\frac{f_y}{Ec}=\frac{240\,000}{200\cdot10^6(0{,}025)}=0{,}048\;\mathrm{m^{-1}}`,
    ],
    run(record) {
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
      const r = solveMaterial(record(m), undefined, {divisions: 1, steps: 16, layers: 48});
      return [
        exact('Response', r.status, 'plastic',
          [tex`M_y=f_ybh^2/6=20\;\mathrm{kN\,m},\quad M_p=f_ybh^2/4=30\;\mathrm{kN\,m}`, tex`M_y<M<M_p\quad\Rightarrow\quad\text{partly yielded}`]),
        exact('Target reached', r.reachedTarget, true,
          [tex`M_p=f_ybh^2/4=30\;\mathrm{kN\,m}>27{,}5\;\mathrm{kN\,m}`, tex`\kappa L=0{,}048<0{,}1,\quad \kappa L/2=0{,}024<0{,}05,\quad\kappa h/2=0{,}0024<0{,}02`]),
        compare('Moment reaction', r.loaded.reactions[0].m, -M, 'kN·m',
          tex`M_A+27{,}5=0\quad\Rightarrow\quad M_A=-M`),
        compare('Loaded tip rotation', r.loaded.nodeDisplacements[1].rotations[0].value, curvature, 'rad',
          tex`\theta_B=\int_0^L\kappa\,dx=\kappa L=0{,}048\cdot1`),
        compare('Loaded tip displacement', r.loaded.nodeDisplacements[1].uy*1000, curvature/2*1000, 'mm',
          tex`u_{By}=\frac{\kappa L^2}{2}=\frac{0{,}048\cdot1^2}{2}${toMM}`),
        compare('Permanent tip displacement', r.unloaded!.nodeDisplacements[1].uy*1000, residual/2*1000, 'mm',
           [unload, tex`u_{\rm res}=\frac{\kappa_{\rm res}L^2}{2}=\frac{0{,}015\cdot1^2}{2}${toMM}`]),
        compare('Permanent tip rotation', r.unloaded!.nodeDisplacements[1].rotations[0].value, residual, 'rad',
           [unload, tex`\theta_{\rm res}=\kappa_{\rm res}L=0{,}015\cdot1`]),
        compare('Unloaded moment reaction', r.unloaded!.reactions[0].m, 0, 'kN·m',
          tex`M_{A,\rm end}+0=0\quad\Rightarrow\quad M_{A,\rm end}`),
      ];
    },
  },
  {
    group: 'Material', name: 'Tensile limit during loading',
    setup: 'The arrow shows the requested tensile load. The material limit stops loading before that target.',
    reference: 'Compare the limiting force with the target. The solver may take one minimum load step beyond the exact crossing.',
    given: [properties, tex`f_u=264\;\mathrm{MPa}=264\,000\;\mathrm{kN/m^2}`,
      tex`A=0{,}005\;\mathrm{m^2},\quad P_{\rm target}=1\,500\;\mathrm{kN}`,
      tex`P_u=f_u A=264\,000(0{,}005)=1\,320\;\mathrm{kN}`,
      tex`\Delta\lambda_{\min}=\frac{1}{16\,384},\quad \mathrm{tol}=\Delta\lambda_{\min}+10^{-12}`],
    run(record) {
      const m = bar(1500);
      m.beams[0].material = {...material, fu: 264};
      const r = solveMaterial(record(m));
      return [
        exact('Response', r.status, 'failed',
          tex`P_{\rm target}=1\,500>1\,320=P_u\quad\Rightarrow\quad\text{tensile stop}`),
        exact('Target reached', r.reachedTarget, false,
          tex`\lambda_u=1\,320/1\,500=0{,}88<1`),
        exact('Failed member', r.failureBeam!, 'AB',
          tex`N_{AB}=P,\quad \sigma_{AB}=\frac{P}{A}\quad\Rightarrow\quad\text{AB reaches }f_u`),
        compare('Load fraction', r.loadFactor, 264e3*A/1500, '',
          tex`\lambda_u=\frac{f_u A}{P_{\rm target}}=\frac{264\,000(0{,}005)}{1\,500}`, 1/16384 + 1e-12),
        exact('Tensile limit reached', r.memberStates.AB.maxStress >= 264, true,
          tex`\sigma(\lambda_u)=\frac{0{,}88(1\,500)}{0{,}005}=264\,000\;\mathrm{kN/m^2}=f_u`),
        exact('Unloading withheld', r.unloaded === undefined && r.maxResidual === undefined, true,
          tex`\lambda_u=0{,}88<1\quad\Rightarrow\quad\text{stop before unloading}`),
      ];
    },
  },
];
