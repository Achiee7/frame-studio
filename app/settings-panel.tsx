import {useEffect, useState} from 'react';
import type {ReactNode} from 'react';
import {ChevronRight, CircleCheck, CircleX, Download, ListChecks, RotateCw, SlidersHorizontal} from 'lucide-react';
import type {CaseResult, Check, VerificationReport} from './verification/checks';
import './settings-panel.css';

export default function SettingsPanel({children}: {children: ReactNode}) {
  const [verification, setVerification] = useState(false);
  return <>
    <div className="settings-switch" role="group" aria-label="Settings section">
      <button aria-pressed={!verification} onClick={() => setVerification(false)}><SlidersHorizontal size={15}/>Preferences</button>
      <button aria-pressed={verification} onClick={() => setVerification(true)}><ListChecks size={16}/>Solver verification</button>
    </div>
    <div className="settings-content" key={String(verification)}>
      {verification ? <VerificationPanel/> : children}
    </div>
  </>;
}

type Run = {report: VerificationReport; completedAt: string};
const revision = import.meta.env.VITE_SOURCE_REVISION;

function download({report, completedAt}: Run) {
  const data = JSON.stringify({completedAt, revision, ...report}, null, 2);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], {type: 'application/json'}));
  link.download = 'frame-studio-verification.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function VerificationPanel() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Run | string | null>(null);
  useEffect(() => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./verification/worker.ts', import.meta.url), {type: 'module'});
    } catch {
      setResult('The verification worker could not start.');
      return;
    }
    function finish(value: Run | string) {
      worker.terminate();
      clearTimeout(timer);
      setResult(value);
    }
    const timer = setTimeout(() => finish('The verification run timed out.'), 30000);
    worker.onmessage = ({data}: MessageEvent<VerificationReport>) => finish({report: data, completedAt: new Date().toISOString()});
    worker.onerror = () => finish('The verification worker could not run. Reload the page or try again.');
    worker.onmessageerror = () => finish('The browser could not read the verification results.');
    return () => {
      clearTimeout(timer);
      worker.terminate();
    };
  }, [attempt]);

  const run = typeof result === 'string' ? null : result;
  const report = run?.report;
  return <section className="verification" aria-label="Solver verification">
    <p>These benchmarks run in your browser on built-in examples. They leave your project untouched and cannot certify a structural design.</p>
    <div className="verification-overview">
      <div role="status" aria-atomic="true">
        {report ? <div className="verification-score" data-passed={report.passed}>
          {report.passed ? <CircleCheck size={23}/> : <CircleX size={23}/>}
          <div>
            <strong>{report.passedCases} of {report.cases.length} benchmarks passed</strong>
            <span>{report.cases.some(c => c.problem)
              ? 'Some benchmarks could not complete'
              : `${report.passedChecks} of ${report.totalChecks} checks passed`}</span>
          </div>
        </div> : result === null ? 'Running solver benchmarks…' : <span className="verification-problem">{String(result)}</span>}
      </div>
      <div className="verification-actions">
        {run && <button aria-label="Download JSON report" title="Download full-precision results as JSON" onClick={() => download(run)}><Download size={15}/>JSON</button>}
        <button disabled={result === null} onClick={() => {setResult(null); setAttempt(n => n+1);}}><RotateCw size={15}/>Run again</button>
      </div>
    </div>
    {report && <>
      {!report.passed && <p role="alert" className="verification-problem">At least one benchmark failed. Check the discrepancies before relying on solver results.</p>}
      <p>Expand a case to compare the solver with its reference. Values are rounded here. Checks use full precision and fixed units.</p>
      {[...new Set(report.cases.map(c => c.group))].map(group => {
        const cases = report.cases.filter(c => c.group === group);
        return <section key={group}>
          <h3>{group}<span>{cases.filter(c => c.passed).length} / {cases.length}</span></h3>
          {cases.map(c => <BenchmarkRow key={c.name} result={c}/>)}
        </section>;
      })}
      <p className="verification-revision">For numerical checks, the absolute error must stay within the listed tolerance.
        {' '}For model limits, a pass means the solver handled the test as expected.
        {revision && <> Source revision <code>{revision.slice(0, 7)}</code>.</>}</p>
    </>}
  </section>;
}

function BenchmarkRow({result}: {result: CaseResult}) {
  const {name, setup, reference, checks, passed, problem} = result;
  return <details className="benchmark" open={!passed}>
    <summary>
      <ChevronRight className="benchmark-arrow" size={15}/>
      <span>{name}</span>
      <span className="benchmark-outcome" data-passed={passed}>
        {passed ? <CircleCheck size={14}/> : <CircleX size={14}/>}{passed ? 'Pass' : 'Fail'}
      </span>
    </summary>
    <div className="benchmark-body">
      <p>{setup}</p>
      <p>{reference}</p>
      {problem && <p className="verification-problem">{problem}</p>}
      {checks.length > 0 && <table aria-label={name}>
        <thead><tr><th>Check</th><th>Reference</th><th>Solver</th><th>Abs. error</th><th>Tolerance</th></tr></thead>
        <tbody>{checks.map(check => <CheckRow key={check.label} check={check}/>)}</tbody>
      </table>}
    </div>
  </details>;
}

const decimal = new Intl.NumberFormat('nl-NL', {maximumSignificantDigits: 7, useGrouping: false});
const scientific = new Intl.NumberFormat('nl-NL', {maximumSignificantDigits: 4, notation: 'scientific'});
function value(v: number | string | undefined) {
  if (typeof v !== 'number') return v ?? '—';
  if (!v) return '0';
  return (Math.abs(v) < 0.0001 || Math.abs(v) >= 1e6 ? scientific : decimal).format(v);
}

function CheckRow({check}: {check: Check}) {
  const {label, unit, expected, actual, error, tolerance, passed} = check;
  return <tr data-passed={passed}>
    <th scope="row">{!passed && <strong>Fail · </strong>}{label}{unit && <span> ({unit})</span>}</th>
    <td data-label="Reference" title={String(expected)}>{value(expected)}</td>
    <td data-label="Solver" title={String(actual)}>{value(actual)}</td>
    <td data-label="Abs. error">{value(error)}</td>
    <td data-label="Tolerance">{value(tolerance)}</td>
  </tr>;
}
