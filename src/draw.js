const AG = ['Codex', 'OpenCode', 'Pi', 'Claude Code', 'Qwen Code'];
dash.calc('totals', {inputs: ['runs'], title: '에이전트별 합계', description: '8개 과제를 3회씩 실행한 24회의 합계와 안정성 지표', fn: (runs) => ['Codex', 'OpenCode', 'Pi', 'Claude Code', 'Qwen Code'].map((agent) => {
  const v = runs.filter((r) => r.set === 'final' && r.agent === agent), sum = (l, k) => l.reduce((s, r) => s + Number(r[k]), 0), cnt = (k) => v.filter((r) => Number(r[k]) > 0).length, nz = v.filter((r) => Number(r.passed) > 0);
  const m = v.map((r) => Number(r.minutes)).sort((a, b) => a - b), passed = sum(v, 'passed'), total = sum(v, 'total');
  return {agent, passed, total, pct: Math.round(passed / total * 100), zero: v.length - nz.length, pct_nonzero: Math.round(sum(nz, 'passed') / sum(nz, 'total') * 100), timed_out: cnt('timed_out'), retried: cnt('retried'), waits: sum(v, 'waits'), wait_minutes: sum(v, 'wait_minutes'), median_minutes: Math.round((m[11] + m[12]) / 2 * 10) / 10, output_tokens_k: Math.round(sum(v, 'output_tokens') / v.length / 1000)};
})});
dash.calc('pre', {inputs: ['runs'], title: 'Codex 설정을 고치기 전 합계', description: '압축 설정을 고치기 전에 잰 24회(설정과 무관한 소스 코드 감사 3회 포함)', fn: (runs) => {
  const v = runs.filter((r) => r.agent === 'Codex' && (r.set === 'pre' || r.task === 's1-code')), s = (k) => v.reduce((a, r) => a + Number(r[k]), 0);
  return [{agent: 'Codex', passed: s('passed'), total: s('total'), pct: Math.round(s('passed') / s('total') * 100)}];
}});
dash.calc('versus', {inputs: ['runs', 'baseline'], title: 'Opus 5.6과 같은 과제 6개 비교', description: 'Opus 5.6으로도 잰 과제 6개만 더한 정답률. Opus는 과제마다 1회, 나머지는 3회', fn: (runs, baseline) => {
  const six = ['f1-intrusion', 'f2-pcap', 's1-code', 's2-config', 't1-ioc', 't2-snap'], add = (stack, kind, v) => { const p = v.reduce((a, r) => a + Number(r.passed), 0), t = v.reduce((a, r) => a + Number(r.total), 0); const m = v.map((r) => Number(r.minutes)).sort((a, b) => a - b), h = m.length / 2; return {stack, kind, median_minutes: Math.round((m[h - 1] + m[h]) / 2 * 10) / 10, runs: v.length, passed: p, total: t, pct: Math.round(p / t * 1000) / 10, zero: v.filter((r) => Number(r.passed) === 0).length}; };
  const f = runs.filter((r) => r.set === 'final' && six.includes(r.task));
  return [add('Opus 5.6', 'opus', baseline.filter((r) => r.model === 'Opus 5.6')), ...['OpenCode', 'Codex', 'Pi', 'Qwen Code', 'Claude Code'].map((a) => add('Qwen4 + ' + a, 'verified', f.filter((r) => r.agent === a))), add('Qwen4 + Pi, 검수 없음(PC)', 'plain', baseline.filter((r) => r.model === '로컬'))].sort((a, b) => b.pct - a.pct);
}});
dash.calc('engines', {inputs: ['speed'], title: '엔진별 평균 속도', description: 'PC에서 잰 값의 평균. 생성 속도는 클수록, 첫 응답 시간은 작을수록 좋다', fn: (speed) => [...new Set(speed.map((r) => r.engine))].map((engine) => {
  const avg = (t) => { const v = speed.filter((r) => r.engine === engine && r.test.startsWith(t)).map((r) => Number(r.value)); return Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10; };
  return {engine, tps: avg('생성 속도'), first: avg('25K')};
})});
const el$ = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fail = (el, s) => { el.textContent = s === 'error' ? '데이터를 불러오지 못했습니다.' : '—'; };
const one = (name, id, field, find, unit = '') => dash.draw(name, (el) => { const t = dash.data(id), r = t.status === 'ok' && t.data.find(find); el.textContent = r ? r[field] + unit : '—'; });
const K = {cx: 'Codex', oc: 'OpenCode'};
for (const k in K) { one('b-' + k, 'totals', 'pct', (r) => r.agent === K[k], '%'); one('p-' + k, 'totals', 'passed', (r) => r.agent === K[k]); one('m-' + k, 'totals', 'total', (r) => r.agent === K[k]); one('z-' + k, 'totals', 'zero', (r) => r.agent === K[k]); one('s-' + k, 'versus', 'pct', (r) => r.stack === 'Qwen4 + ' + K[k], '%'); }
one('s-op', 'versus', 'pct', (r) => r.kind === 'opus', '%'); one('p-op', 'versus', 'passed', (r) => r.kind === 'opus'); one('m-op', 'versus', 'total', (r) => r.kind === 'opus');
one('pre-pct', 'pre', 'pct', () => true, '%'); one('pre-p', 'pre', 'passed', () => true); one('pre-t', 'pre', 'total', () => true);
one('c-old', 'cost', 'estimated_usd', (r) => r.id === 'old'); one('c-new', 'cost', 'estimated_usd', (r) => r.id === 'new');
dash.draw('versus', (el) => { // Qwen4 조합은 상단 카드와 같은 8개 과제 전체 점수, Opus와 PC 측정은 6개 과제 점수
  const v6 = dash.data('versus'), t8 = dash.data('totals'); if (v6.status !== 'ok' || t8.status !== 'ok') return fail(el, v6.status !== 'ok' ? v6.status : t8.status);
  const six = (kind, stack) => v6.data.filter((r) => r.kind === kind).map((r) => ({name: stack, kind, pct: Math.round(r.pct), source: 'versus', where: 'stack=' + encodeURIComponent(r.stack), note: `${r.passed}/${r.total}점, 0점 ${r.zero}회`}));
  const all = [...t8.data].sort((a, b) => b.passed - a.passed).map((r) => ({name: 'Qwen4 + ' + r.agent, kind: 'verified', pct: r.pct, source: 'totals', where: 'agent=' + encodeURIComponent(r.agent), note: `${r.passed}/${r.total}점, 0점 ${r.zero}회, 6개만 ${v6.data.find((x) => x.stack === 'Qwen4 + ' + r.agent).pct}%`}));
  el.replaceChildren(...[...six('opus', 'Opus 5.6 (6개 과제)'), ...all, ...six('plain', 'Qwen4 + Pi, 검수 없음 (PC, 6개 과제)')].map((r) => {
    const row = el$('div', 'vr'), bar = el$('div', 'bar'), i = el$('i'), v = el$('b', '', r.pct + '%'); i.style.width = r.pct + '%'; i.style.background = r.kind === 'opus' ? 'var(--cds-chart-muted)' : dash.colors[0]; if (r.kind === 'plain') i.style.opacity = '.45';
    v.dataset.source = r.source; v.dataset.field = 'pct'; v.dataset.where = r.where; bar.append(i);
    row.append(el$('div', '', r.name), bar, v, el$('div', 'mut n', r.note)); return row;
  }));
});
dash.draw('grid', (el) => {
  const d = dash.data('runs'); if (d.status !== 'ok') return el.replaceChildren();
  const v = d.data.filter((r) => r.set === 'final');
  el.replaceChildren(...[...new Map(v.map((r) => [r.task, r]))].map(([t, x]) => {
    const tr = el$('tr'), h = el$('th', '', x.task_name); h.scope = 'row'; h.append(el$('small', 'mut', ` /${x.total}`)); tr.append(h);
    for (const a of AG) {
      const td = el$('td'), trio = el$('div', 'trio');
      for (const r of v.filter((r) => r.task === t && r.agent === a)) {
        const p = r.passed / r.total, c = el$('span', 'cell' + (p ? '' : ' zero') + (r.timed_out === '1' ? ' mark' : ''), r.passed);
        c.dataset.source = 'runs'; c.dataset.field = 'passed'; c.dataset.where = 'run=' + r.run;
        if (p) c.style.background = `color-mix(in srgb, ${dash.colors[0]} ${Math.round(6 + Math.max(0, p - .5) * 72)}%, transparent)`;
        trio.append(c);
      }
      td.append(trio); tr.append(td);
    }
    return tr;
  }));
});
const table = (name, id, cols, pick = () => true, key = cols[0]) => dash.draw(name, (el) => {
  const d = dash.data(id); if (d.status !== 'ok') return el.replaceChildren();
  el.replaceChildren(...d.data.filter(pick).map((r) => { const tr = el$('tr'); tr.dataset.key = r[key]; tr.append(...cols.map((c) => el$('td', '', c === 'pct' ? r[c] + '%' : r[c]))); return tr; }));
});
table('stab', 'totals', ['agent', 'pct', 'zero', 'timed_out', 'retried', 'waits', 'wait_minutes', 'median_minutes', 'output_tokens_k']);
table('zeros', 'runs', ['agent', 'task_name', 'rep', 'note'], (r) => r.set === 'final' && Number(r.passed) === 0, 'run');
table('engines', 'engines', ['engine', 'tps', 'first']);
table('hw', 'hardware', ['use', 'machine', 'gpu', 'cpu', 'ram', 'parallel'], () => true, 'id');
table('sw', 'software', ['item', 'value'], () => true, 'id');
table('public', 'public', ['item', 'opus', 'qwen', 'note'], () => true, 'id');
one('pub-tb-opus', 'public', 'opus', (r) => r.id === 'tb'); one('pub-tb-qwen', 'public', 'qwen', (r) => r.id === 'tb');
