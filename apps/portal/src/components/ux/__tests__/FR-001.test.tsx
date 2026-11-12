/**
 * FR-001 (BP-UX-ACCESSIBILITY-001): automated checks catch inaccessible focus
 * return, chart-only meaning, gesture-only action and undersized targets, and
 * a critical defect blocks the journey.
 */
import { describe, expect, it } from 'vitest';
import {
  findChartOnlyMeaning,
  findGestureOnlyActions,
  findHoverOnlyActions,
  findUndersizedTargets,
  focusReturnFinding,
  journeyVerdict,
  auditDom,
} from '@/lib/ux/ux-a11y-audit';
import { ChartWithTable } from '../ChartWithTable';
import { renderUx, sized } from './ux-test-utils';

function mount(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  document.body.appendChild(root);
  return root;
}

describe('BPA-UX-ACCESSIBILITY D3 FR-001', () => {
  it('catches a target below 48 x 48 px and allows only a recorded exception above 24 px', () => {
    const root = mount('<button id="a">A</button><button id="b">B</button><a id="c" href="#x" data-ux-target-exception="inline text link">C</a><a id="d" href="#y" data-ux-target-exception="dense grid">D</a>');
    sized(root.querySelector('#a')!, 20, 20);
    sized(root.querySelector('#b')!, 48, 48);
    sized(root.querySelector('#c')!, 30, 24);
    sized(root.querySelector('#d')!, 30, 18);
    const found = findUndersizedTargets(root).map((f) => f.selector);
    expect(found).toHaveLength(2);
    expect(found.some((s) => s.includes('#a'))).toBe(true);
    expect(found.some((s) => s.includes('#d'))).toBe(true);
    root.remove();
  });

  it('catches an action that is invisible until hover, but not a skinned checkbox', () => {
    const root = mount('<table><tr><td><button id="h" style="opacity:0">Edit</button></td><td><span><input id="cb" type="checkbox" style="opacity:0" aria-label="Select"></span></td></tr></table>');
    const found = findHoverOnlyActions(root);
    expect(found).toHaveLength(1);
    expect(found[0].defect).toBe('HOVER_ONLY');
    expect(found[0].severity).toBe('critical');
    root.remove();
  });

  it('catches a chart with no table or text equivalent; an aria-label alone is not an equivalent', () => {
    const root = mount(
      '<svg id="bad" role="img" aria-label="Attendance chart"></svg>' +
        '<p id="desc">Week 3 was highest at 95 percent.</p><svg id="described" role="img" aria-describedby="desc"></svg>' +
        '<svg class="MuiSvgIcon-root" role="img"></svg>' +
        '<figure><div data-ux-chart></div><table><tr><td>1</td></tr></table></figure>',
    );
    const found = findChartOnlyMeaning(root);
    expect(found.map((f) => f.selector)).toEqual([expect.stringContaining('#bad')]);
    root.remove();
  });

  it('passes the shared ChartWithTable component', () => {
    const { container } = renderUx(
      <ChartWithTable
        title="Attendance"
        summary="Highest in week 3."
        chart={<svg role="img" aria-label="Attendance" />}
        columns={[{ key: 'w', label: 'Week' }, { key: 'r', label: 'Rate', numeric: true }]}
        rows={[{ w: 'Week 3', r: 95 }]}
        rowKey={(r) => String(r.w)}
      />,
    );
    expect(findChartOnlyMeaning(container)).toEqual([]);
  });

  it('catches a gesture-only action and accepts a visible button alternative', () => {
    const root = mount(
      '<li id="g1" data-ux-gesture="swipe-to-archive">Swipe me</li>' +
        '<li id="g2" data-ux-gesture="swipe-to-archive" data-ux-gesture-alternative="alt">Swipe me</li><button id="alt">Archive</button>' +
        '<li id="g3" draggable="true" data-ux-gesture-alternative="hidden-alt">Drag</li><button id="hidden-alt" style="opacity:0">Move</button>',
    );
    const found = findGestureOnlyActions(root).map((f) => f.selector);
    expect(found).toHaveLength(2);
    expect(found.some((s) => s.includes('#g1'))).toBe(true);
    expect(found.some((s) => s.includes('#g3'))).toBe(true);
    root.remove();
  });

  it('catches focus that did not return to the trigger', () => {
    const root = mount('<button id="t">Open</button>');
    const trigger = root.querySelector('#t')!;
    expect(focusReturnFinding(trigger, document.body)?.defect).toBe('FOCUS_LOST');
    expect(focusReturnFinding(trigger, document.body)?.severity).toBe('critical');
    expect(focusReturnFinding(trigger, trigger)).toBeNull();
    root.remove();
  });

  it('a critical defect blocks the journey; a clean journey passes', () => {
    const clean = mount('<button id="ok">OK to keep</button>');
    sized(clean.querySelector('#ok')!, 48, 48);
    expect(journeyVerdict(auditDom(clean, 'clean')).status).toBe('PASS');
    clean.remove();
    const bad = mount('<li data-ux-gesture="long-press">Hold</li>');
    const verdict = journeyVerdict(auditDom(bad, 'bad'));
    expect(verdict.status).toBe('BLOCKED');
    expect(verdict.blocking[0].defect).toBe('GESTURE_ONLY');
    bad.remove();
  });
});
