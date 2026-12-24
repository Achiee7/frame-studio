import {lazy, Suspense, useEffect, useState} from 'react';
import type {ReactNode} from 'react';
import {CircleCheck, CircleX, Download, ListChecks, RotateCw, SlidersHorizontal} from 'lucide-react';
import type {VerificationReport} from './verification/checks';
import './settings-panel.css';

const Cases = lazy(() => import('./verification/results'));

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
      <p>Open a case to see the model. Select a reference value for its calculation. Displayed values are rounded. Checks use full precision and fixed units.</p>
      <Suspense fallback={<p>Loading models…</p>}><Cases report={report}/></Suspense>
      <p className="verification-revision">For numerical checks, the absolute error must stay within the listed tolerance.
        {' '}For model limits, a pass means the solver handled the test as expected.
        {revision && <> Source revision <code>{revision.slice(0, 7)}</code>.</>}</p>
    </>}
  </section>;
}
