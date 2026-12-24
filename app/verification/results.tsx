import {memo, useState} from 'react';
import {ChevronRight,CircleCheck,CircleX} from 'lucide-react';
import {equation} from '../report-math';
import {mathCss} from '../report-math-css';
import type {CaseResult, Check, VerificationReport} from './checks';
import {ModelView, Thumbnail} from './diagram';

export default function Cases({report}: {report: VerificationReport}) {
  return <>
      <style>{mathCss}</style>
      {[...new Set(report.cases.map(c => c.group))].map(group => {
        const cases = report.cases.filter(c => c.group === group);
        return <section key={group}>
          <h3>{group}<span>{cases.filter(c => c.passed).length} / {cases.length}</span></h3>
          {cases.map(c => <BenchmarkRow key={c.name} result={c}/>)}
        </section>;
      })}
  </>;
}

// Only mount typeset equations that are visible. The same strict KaTeX
// renderer as the calculation report includes accessible MathML.
const MathBlock = memo(function MathBlock({lines}: {lines: string[]}) {
  return <div className="benchmark-math" dangerouslySetInnerHTML={{__html: lines.map(equation).join('')}}/>;
});

function BenchmarkRow({result}: {result: CaseResult}) {
  const {name, setup, reference, given, checks, passed, problem} = result;
  const [expanded, setExpanded] = useState(!passed);
  return <details className="benchmark" open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary>
      <ChevronRight className="benchmark-arrow" size={15}/>
      {result.models.length ? <Thumbnail model={result.models[0]}/> : <span/>}
      <span>{name}</span>
      <span className="benchmark-outcome" data-passed={passed}>
        {passed ? <CircleCheck size={14}/> : <CircleX size={14}/>}{passed ? 'Pass' : 'Fail'}
      </span>
    </summary>
    <div className="benchmark-body">
      {expanded && result.models.length>0 && <ModelView models={result.models} name={name}/>}
      <p>{setup}</p>
      <h4>Reference method</h4>
      <p>{reference}</p>
      {expanded && <MathBlock lines={given}/>}
      {problem && <p className="verification-problem">{problem}</p>}
      {checks.length > 0 && <Comparisons name={name} checks={checks} expanded={expanded}/>}
    </div>
  </details>;
}

function Comparisons({name, checks, expanded}: Pick<CaseResult, 'name' | 'checks'> & {expanded: boolean}) {
  const [shown, setShown] = useState<string[]>([]);
  const all = shown.length === checks.length;
  return <>
    <div className="benchmark-controls">
      <h4>Reference calculations</h4>
      <button onClick={() => setShown(all ? [] : checks.map(c => c.label))}>
        {all ? 'Hide all steps' : 'Show all steps'}
      </button>
    </div>
    <table aria-label={name}>
      <thead><tr><th>Check</th><th>Reference</th><th>Solver</th><th>Abs. error</th><th>Tolerance</th></tr></thead>
      <tbody>{checks.map(check => <CheckRow key={check.label} check={check}
        open={expanded && shown.includes(check.label)}
        toggle={() => setShown(old => old.includes(check.label)
          ? old.filter(label => label !== check.label) : [...old, check.label])}/>)}</tbody>
    </table>
  </>;
}

const decimal = new Intl.NumberFormat('nl-NL', {maximumSignificantDigits: 7, useGrouping: false});
const scientific = new Intl.NumberFormat('nl-NL', {maximumSignificantDigits: 4, notation: 'scientific'});
function value(v: number | string | undefined) {
  if (typeof v !== 'number') return v ?? '—';
  if (!v) return '0';
  return (Math.abs(v) < 0.0001 || Math.abs(v) >= 1e6 ? scientific : decimal).format(v);
}

function CheckRow({check, open, toggle}: {check: Check; open: boolean; toggle: () => void}) {
  const {label, unit, expected, actual, error, tolerance, passed} = check;
  return <>
    <tr data-passed={passed}>
      <th scope="row">{!passed && <strong>Fail · </strong>}{label}{unit && <span> ({unit})</span>}</th>
      <td data-label="Reference">
        <button className="reference-value" aria-expanded={open} aria-label={`${value(expected)} · Calculation for ${label}`}
          title={String(expected)} onClick={toggle}>
          <ChevronRight size={13}/>{value(expected)}
        </button>
      </td>
      <td data-label="Solver" title={String(actual)}>{value(actual)}</td>
      <td data-label="Abs. error">{value(error)}</td>
      <td data-label="Tolerance">{value(tolerance)}</td>
    </tr>
    {open && <tr className="benchmark-steps">
      <td colSpan={5}><strong>{label}</strong><MathBlock lines={check.steps}/></td>
    </tr>}
  </>;
}
