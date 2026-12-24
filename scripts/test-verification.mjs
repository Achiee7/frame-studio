import assert from 'node:assert/strict';
import katex from 'katex';
import {compare, exact, rejection, runBenchmarks} from '../app/verification/checks.ts';
import {drawing, fibrePath, initialView, projection} from '../app/verification/drawing.ts';
import {verifySolvers} from '../app/verification/suite.ts';
import original from './fixtures/audit-original-frame.json' with {type: 'json'};
import audit from './fixtures/audit-reference.json' with {type: 'json'};

const report = verifySolvers();
for (const result of report.cases) {
  console.log(`[${result.passed ? 'PASS' : 'FAIL'}] ${result.group} / ${result.name} (${result.checks.length})`);
  if (result.problem) console.error(result.problem);
  for (const check of result.checks.filter(c => !c.passed)) {
    const limit = check.tolerance === undefined ? '' : `, absolute error ${check.error}, allowed ${check.tolerance}`;
    console.error(`  ${check.label}: got ${check.actual}, expected ${check.expected} ${check.unit ?? ''}${limit}`);
  }
}
console.log(`${report.passedCases}/${report.cases.length} benchmarks, ${report.passedChecks}/${report.totalChecks} checks passed.`);
assert.ok(report.passed, 'Solver verification failed');
assert.equal(report.cases.length, 22);
assert.equal(report.totalChecks, 120);
assert.equal(new Set(report.cases.map(c => c.name)).size, report.cases.length);
assert.deepEqual(verifySolvers(), report, 'Rerunning must not modify the benchmark inputs');
assert.deepEqual(JSON.parse(JSON.stringify(report)), report, 'Reports must be portable');

// Exercise all the worked references, including status and rejection checks.
// Render with the same strict settings as the browser's calculation report.
function checkEquations(lines) {
  assert.ok(lines.length);
  for (const line of lines) {
    assert.ok(line.trim());
    assert.doesNotMatch(line, /undefined|NaN|Infinity|\{\.\}/);
    const markup = katex.renderToString(line, {
      displayMode: true, throwOnError: true, strict: 'error', trust: false, output: 'htmlAndMathml',
    });
    assert.match(markup, /<math /);
  }
}
for (const c of report.cases) {
  checkEquations(c.given);
  assert.equal(new Set(c.checks.map(k => k.label)).size, c.checks.length);
  for (const check of c.checks) checkEquations(check.steps);
}

// Draw the recorded solver inputs at both thumbnail and full size. The
// rejected models must also be present so their boundary conditions are visible.
const frames = report.cases.filter(c => 'nodes' in c.models[0]);
assert.equal(frames.filter(c => 'beams' in c.models[0]).length, 13);
assert.equal(frames.filter(c => 'members' in c.models[0]).length, 8);
assert.equal(frames.filter(c => c.models.length === 2).length, 6);
for (const {models, name} of frames) {
  assert.equal(models.length, name.endsWith('threshold') ? 2 : 1);
  if (models.length === 2) {
    assert.deepEqual(models[0].nodes, models[1].nodes);
    assert.notDeepEqual(models[0].loads, models[1].loads);
  }
  for (const model of models) {
    const frame = drawing(model);
    assert.equal(frame.loads.length, model.loads.length);
    assert.equal(frame.members.length, (model.beams ?? model.members).length);
    for (const [width, height, mini] of [[84,44,true], [280,224,false], [650,224,false]]) {
      const project = projection(frame, initialView, width, height, mini);
      for (const point of [...frame.nodes, ...frame.loads.map(l => l.position)]) {
        const {x, y} = project(point);
        assert.ok(x > 0 && x < width && y > 0 && y < height, name);
      }
      if (frame.spatial) {
        const rotated = projection(frame, {...initialView, yaw: 1}, width, height, mini);
        assert.notDeepEqual(frame.nodes.map(project), frame.nodes.map(rotated));
      }
    }
  }
}
const diagram = name => drawing(frames.find(c => c.name.includes(name)).models[0]);
assert.deepEqual(diagram('offset load').loads[0].position, {x: 1.2, y: 0, z: 0});
assert.equal(diagram('end release').members[0].releaseB, true);
assert.equal(diagram('four-arm').loads.length, 3);
assert.equal(diagram('section roll').members[0].roll, 30);
assert.equal(diagram('inclined struts').members.length, 3);
const fibre = report.cases.find(c => 'strain' in c.models[0]);
const path = fibrePath(fibre.models[0]);
assert.equal(path[2].stress, fibre.checks[0].expected);
assert.equal(path.at(-1).stress, fibre.checks[1].expected);
assert.equal(path.at(-1).strain, 0);

// The independent Python reduction assumes these support and load conditions.
assert.deepEqual(audit.model, original.model);
for (const node of audit.model.nodes) {
  assert.equal(node.support, node.id === audit.center ? 'free' : 'pinned');
}
const loads = audit.model.loads.map(load => {
  const member = audit.model.beams.find(b => b.id === load.beam);
  assert.ok((load.t === 0 && member.a === audit.center) || (load.t === 1 && member.b === audit.center));
  assert.ok(load.type === 'force' || load.type === 'moment');
  return load.type === 'force' ? [load.fx, load.fy, 0] : [0, 0, load.m];
});
assert.deepEqual([0, 1, 2].map(i => loads.reduce((sum, load) => sum + load[i], 0)), [3, -12, 1]);

// Exercise the failure paths without modifying solver code or reference data.
assert.throws(() => runBenchmarks([]), /No solver benchmarks/);
const trial = run => ({group: '2D elastic', name: 'Test', setup: '', reference: '', given: [], run});
const faults = runBenchmarks([
  trial(() => [compare('Reversed sign', -4, 4, 'kN', 'P')]),
  trial(() => [compare('Near zero', 1e-7, 0, 'mm', 'u')]),
  trial(() => [compare('Outside tolerance', 1.0001, 1, 'rad', 'x')]),
  ...[NaN, Infinity, -Infinity, undefined].map(value => trial(() => [compare('Nonfinite', value, 0, 'mm', 'x')])),
  trial(() => [compare('Invalid reference', 1, Infinity, 'mm', 'x')]),
  trial(() => [compare('Invalid tolerance', 1, 1, 'mm', 'x', Infinity)]),
  trial(() => [rejection(() => {}, /Unstable/, 'Unstable', 'x')]),
  trial(() => [rejection(() => { throw Error('Bad input'); }, /Unstable/, 'Unstable', 'x')]),
  trial(() => []),
  trial(() => { throw Error('Unexpected error'); }),
  trial(() => [compare('Within tolerance', 1e-12, 0, 'mm', 'u'), exact('Response', 'plastic', 'plastic', 'x')]),
]);
assert.equal(faults.passed, false);
assert.equal(faults.passedCases, 1);
assert.equal(faults.passedChecks, 2);
assert.equal(faults.cases.at(-2).problem, 'Unexpected error');
assert.ok(faults.cases.at(-1).passed, 'A failed benchmark must not prevent later checks');
