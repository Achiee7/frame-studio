import {runBenchmarks} from './checks.ts';
import {materialCases} from './material.ts';
import {planar, planarLimits} from './planar.ts';
import {spatial, spatialLimits} from './spatial.ts';

export function verifySolvers() {
  return runBenchmarks([...planar, ...spatial, ...materialCases, ...planarLimits, ...spatialLimits]);
}
