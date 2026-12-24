import {formatNumber} from './units.ts';

export function texNumber(v:number,digits=6):string{
 if(!Number.isFinite(v))throw Error('Non-finite value in calculation report');
 if(v!==0&&(Math.abs(v)<1e-4||Math.abs(v)>=1e7)){const [m,e]=v.toExponential(digits).split('e');return `${formatNumber(Number(m),digits).replace(',','{,}').replaceAll('.','{.}')}\\times10^{${Number(e)}}`;}
 return formatNumber(v,digits).replace(',','{,}').replaceAll('.','{.}');
}
export const matrix=(rows:number[][],digits=5)=>'\\begin{bmatrix}'+rows.map(row=>row.map(v=>texNumber(v,digits)).join('&')).join('\\\\')+'\\end{bmatrix}';
export const vector=(xs:number[],digits=6)=>matrix(xs.map(x=>[x]),digits);
