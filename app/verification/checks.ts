export type Check = {
  label: string;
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
  run: () => Check[];
};

export type CaseResult = Omit<Benchmark, 'run'> & {
  checks: Check[];
  passed: boolean;
  problem?: string;
};

// In the reported unit. Keep the floor for zero displacement much smaller
// than the smallest displacement under test. Never round before comparing.
const floors = {kN: 1e-8, 'kN·m': 1e-8, mm: 1e-9, rad: 1e-12, MPa: 1e-8, '': 1e-12};
type Unit = keyof typeof floors;

export function compare(label: string, actual: number, expected: number, unit: Unit,
  tolerance = floors[unit] + 1e-8 * Math.abs(expected)): Check {
  const error = Math.abs(actual - expected);
  if (![actual, expected, tolerance, error].every(Number.isFinite) || tolerance < 0) {
    // Preserve NaN / Infinity / missing values in the JSON report.
    return {label, actual: String(actual), expected: String(expected), unit, passed: false};
  }
  return {label, actual, expected, unit, error, tolerance, passed: error <= tolerance};
}

export function exact(label: string, actual: string | boolean, expected: string | boolean): Check {
  return {label, actual: String(actual), expected: String(expected), passed: actual === expected};
}

// A different exception (e.g. a missing fixture) must fail the benchmark.
export function rejection(action: () => unknown, reason: RegExp, expected: string): Check {
  try {
    action();
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    return {label: 'Diagnosis', actual: error.message, expected, passed: reason.test(error.message)};
  }
  return exact('Diagnosis', 'Accepted', expected);
}

export function runBenchmarks(benchmarks: Benchmark[]) {
  if (!benchmarks.length) throw Error('No solver benchmarks were registered.');
  const cases = benchmarks.map(({run, ...details}): CaseResult => {
    try {
      const checks = run();
      if (!checks.length) throw Error('No checks were returned.');
      return {...details, checks, passed: checks.every(check => check.passed)};
    } catch (error) {
      return {...details, checks: [], passed: false, problem: error instanceof Error ? error.message : String(error)};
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
