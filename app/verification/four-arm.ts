import audit from '../../scripts/fixtures/audit-reference.json' with {type: 'json'};
import {matrix, texNumber as n, vector} from '../math-format.ts';
import {tex, toMM} from './checks.ts';

// Explain the independent Python reduction. Keep its saved values as the
// comparison targets, separate from the production stiffness assembly.
const {K, U, members} = audit.baseline;
const {nodes, beams} = audit.model;
const centre = nodes.find(node => node.id === audit.center)!;
const load = [3,-12,1];
const arms = beams.map((beam,i) => {
  const support = nodes.find(node => node.id === (beam.a === centre.id ? beam.b : beam.a))!;
  const dx = support.x-centre.x, dy = support.y-centre.y;
  const L = Math.hypot(dx,dy), c = dx/L, s = dy/L;
  const order = beam.a === centre.id ? tex`C\to ${support.id}` : tex`${support.id}\to C`;
  return {beam, support, order, dx, dy, L, c, s, ref: members[i]};
});

export const fourArmInputs = [
  tex`\mathbf d=(u_x,u_y,\theta)^T,\quad\mathbf F=(3,-12,1)^T`,
  tex`EA=210\cdot10^6(0{,}0008548),\quad EI=210\cdot10^6(4{,}3551\cdot10^{-7})`,
  tex`C=\text{centre},\quad\Delta_i=\mathbf x_{\rm pin}-\mathbf x_C,\qquad L_i=\|\Delta_i\|`,
  tex`\begin{array}{c|c|rrr}
    &\text{Start}\to\text{End}&\Delta x&\Delta y&L\;(\mathrm m)\\
    ${arms.map(({ref,order,dx,dy,L}) => tex`${ref.label}&${order}&${n(dx,8)}&${n(dy,8)}&${n(L,8)}`).join('\\\\')}
  \end{array}`,
  tex`(c_i,s_i)=\frac{\Delta_i}{L_i},\quad
      \mathbf a_i=(c_i,s_i,0)^T,\quad\mathbf b_i=(-s_i,c_i,L_i)^T`,
  tex`K=\sum_{i=1}^{4}\left(\frac{EA}{L_i}\mathbf a_i\mathbf a_i^T
       +\frac{3EI}{L_i^3}\mathbf b_i\mathbf b_i^T\right)`,
  tex`K\mathbf d=\mathbf F,\qquad K\approx ${matrix(K,7)}`,
  tex`\mathbf d\approx ${vector(U,10)}\quad(\mathrm m,\mathrm m,\mathrm{rad})`,
];

function determinant([[a,b,c],[d,e,f],[g,h,i]]: number[][]) {
  return a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
}

export function centreWork(index: number) {
  const replaced = K.map((row,i) => row.map((k,j) => index === j ? load[i] : k));
  const symbol = ['u_x','u_y',tex`\theta`][index], sub = index+1;
  return [
    tex`K_{${sub}}=K\ \text{with column }${sub}\ \text{replaced by }\mathbf F`,
    tex`K_{${sub}}\approx ${matrix(replaced,6)}`,
    tex`${symbol}=\frac{\det K_{${sub}}}{\det K}
      \approx\frac{${n(determinant(replaced),10)}}{${n(determinant(K),10)}}${index<2 ? toMM : ''}`,
  ];
}

export function armWork(id: string) {
  const {beam, order, L, c, s, ref} = arms.find(a => a.beam.id===id || a.support.id===id)!;
  const {E,A,I} = beam, {N,V} = ref;
  const u = c*U[0]+s*U[1], v = -s*U[0]+c*U[1];
  const direction = tex`${ref.label}:\ ${order},\quad (c,s)=\Delta/L\approx(${n(c,9)},${n(s,9)})`;
  const axial = [
    direction,
    tex`u=c\,u_x+s\,u_y\approx (${n(c,9)})(${n(U[0],10)})+(${n(s,9)})(${n(U[1],10)})`,
    tex`N=-\frac{EA}{L}u\approx-\frac{${n(E*A)}}{${n(L,9)}}(${n(u,10)})`,
  ];
  const shear = [
    direction,
    tex`v=-s\,u_x+c\,u_y\approx (${n(-s,9)})(${n(U[0],10)})+(${n(c,9)})(${n(U[1],10)})`,
    tex`\delta=v+L\theta\approx ${n(v,10)}+${n(L,9)}(${n(U[2],10)})`,
    tex`V=\frac{3EI}{L^3}\delta\approx\frac{3(${n(E*I,8)})}{${n(L,9)}^3}\cdot(${n(v+L*U[2],10)})`,
  ];
  const forces = tex`${ref.label}:\quad(N,V)\approx(${n(N,9)},${n(V,9)})\;\mathrm{kN}`;
  const pin = tex`M_{\rm pin}=k_{\theta,\rm pin}\,\Delta\theta=0\cdot\Delta\theta`;
  return {
    axial, shear,
    x: [direction,forces,tex`R_x=cN+sV\approx (${n(c,9)})(${n(N,9)})+(${n(s,9)})(${n(V,9)})`],
    y: [direction,forces,tex`R_y=sN-cV\approx (${n(s,9)})(${n(N,9)})-(${n(c,9)})(${n(V,9)})`],
    start: [direction, beam.a===centre.id ? tex`M_a=M_b-LV\approx 0-${n(L,9)}(${n(V,9)})` : pin],
    end: [direction, beam.b===centre.id ? tex`M_b=M_a+LV\approx 0+${n(L,9)}(${n(V,9)})` : pin],
  };
}
