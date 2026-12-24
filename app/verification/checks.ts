import type {MaterialSpec} from '../materials.ts';
import type {Model} from '../model.ts';
import type {SpatialModel} from '../spatial-model.ts';
import {texNumber} from '../math-format.ts';

// Keep the studio's decimal comma. Space digit groups so a thousands
// separator cannot be mistaken for a decimal point in a substitution.
export const tex = (parts: TemplateStringsArray, ...args: (string | number)[]) =>
  String.raw(parts, ...args).replaceAll('{.}', '\\,');
export const toMM = tex`\,\mathrm m\cdot10^3\,\frac{\mathrm{mm}}{\mathrm m}`;
type Steps = string | string[];
const lines = (work: Steps) => Array.isArray(work) ? [...work] : [work];

export type FibreCycle = {strain: number; material: MaterialSpec};
export type BenchmarkModel = Model | SpatialModel | FibreCycle;

export type Check = {
  label: string;
  steps: string[];
  actual: number | string;
  expected: number | string;
  unit?: string;
  error?: number;
  tolerance?: number;
  passed: boolean;
};

export type Benchmark = {
  group: '2D elastic' | '3D elastic' | 'Material' | 'Model limits';
  name: string;
  setup: string;
  reference: string;
  given: string[];
  run: (record: <T extends BenchmarkModel>(input: T) => T) => Check[];
};

export type CaseResult = Omit<Benchmark, 'run'> & {
  models: BenchmarkModel[];
  checks: Check[];
  passed: boolean;
  problem?: string;
};

// In the reported unit. Keep the floor for zero displacement much smaller
// than the smallest displacement under test. Never round before comparing.
const floors = {kN: 1e-8, 'kN·m': 1e-8, mm: 1e-9, rad: 1e-12, MPa: 1e-8, '': 1e-12};
type Unit = keyof typeof floors;

export function compare(label: string, actual: number, expected: number, unit: Unit,
  work: Steps,
  tolerance = floors[unit] + 1e-8 * Math.abs(expected)): Check {
  const error = Math.abs(actual - expected);
  const steps = lines(work);
  if (![actual, expected, tolerance, error].every(Number.isFinite) || tolerance < 0) {
    // Preserve NaN / Infinity / missing values in the JSON report.
    return {label, steps, actual: String(actual), expected: String(expected), unit, passed: false};
  }
  const suffix = unit ? tex`\,\mathrm{${unit === 'kN·m' ? 'kN\\,m' : unit}}` : '';
  const relation = Number.isInteger(expected) ? '=' : tex`\approx`;
  steps[steps.length-1] += tex`${relation} ${texNumber(expected,8)}${suffix}`;
  return {label, steps, actual, expected, unit, error, tolerance, passed: error <= tolerance};
}

export function exact(label: string, actual: string | boolean, expected: string | boolean, work: Steps): Check {
  return {label, steps: lines(work), actual: String(actual), expected: String(expected), passed: actual === expected};
}

// A different exception (e.g. a missing fixture) must fail the benchmark.
export function rejection(action: () => unknown, reason: RegExp, expected: string, work: Steps): Check {
  try {
    action();
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    return {label: 'Diagnosis', steps: lines(work), actual: error.message, expected, passed: reason.test(error.message)};
  }
  return exact('Diagnosis', 'Accepted', expected, work);
}

export function runBenchmarks(benchmarks: Benchmark[]) {
  if (!benchmarks.length) throw Error('No solver benchmarks were registered.');
  const cases = benchmarks.map(({run, ...details}): CaseResult => {
    const models: BenchmarkModel[] = [];
    try {
      // Snapshot the actual inputs before solving, including expected rejections.
      const checks = run(input => {
        models.push(structuredClone(input));
        return input;
      });
      if (!checks.length) throw Error('No checks were returned.');
      return {...details, models, checks, passed: checks.every(check => check.passed)};
    } catch (error) {
      return {...details, models, checks: [], passed: false, problem: error instanceof Error ? error.message : String(error)};
    }
  });
  const checks = cases.flatMap(c => c.checks);
  return {
    cases,
    passed: cases.every(c => c.passed),
    passedCases: cases.filter(c => c.passed).length,
    passedChecks: checks.filter(c => c.passed).length,
    totalChecks: checks.length,
  };
}

export type VerificationReport = ReturnType<typeof runBenchmarks>;
