// data/*.csv로 README의 표와 docs/index.html을 만든다: node scripts/build.mjs
import fs from 'node:fs';
const root = new URL('..', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8');
const cells = (l) => { const o = []; let c = '', q = false; for (const x of l) { if (x === '"') q = !q; else if (x === ',' && !q) { o.push(c); c = ''; } else c += x; } return [...o, c]; };
const csv = (n) => { const [h, ...r] = read(`data/${n}.csv`).trim().split(/\r?\n/).map(cells); return r.map((v) => Object.fromEntries(h.map((k, i) => [k, v[i]]))); };
const runs = csv('runs').filter((r) => r.set === 'final'), base = csv('baseline'), sum = (l, k) => l.reduce((a, r) => a + Number(r[k]), 0), uniq = (l) => [...new Set(l)];
const pct = (l, d = 0) => (sum(l, 'passed') / sum(l, 'total') * 100).toFixed(d) + '%', zero = (l) => l.filter((r) => r.passed === '0').length;
const agents = uniq(runs.map((r) => r.agent)).sort((a, b) => sum(runs.filter((r) => r.agent === b), 'passed') - sum(runs.filter((r) => r.agent === a), 'passed')), tasks = uniq(runs.map((r) => r.task)), of = (a) => runs.filter((r) => r.agent === a);
const six = uniq(base.map((r) => r.task)), vs = [['Opus 5.6', base.filter((r) => r.model === 'Opus 5.6')], ...agents.map((a) => ['Qwen4 + ' + a, of(a).filter((r) => six.includes(r.task))]), ['Qwen4 + Pi, 검수 없음(PC)', base.filter((r) => r.model === '로컬')]].sort((a, b) => sum(b[1], 'passed') / sum(b[1], 'total') - sum(a[1], 'passed') / sum(a[1], 'total'));
const md = (h, r) => [h, h.map(() => '---'), ...r].map((x) => `| ${x.join(' | ')} |`).join('\n');
const name = (t) => runs.find((r) => r.task === t).task_name, max = (t) => runs.find((r) => r.task === t).total, trio = (t, a) => of(a).filter((r) => r.task === t);
const put = (s, k, v) => { const [a, b] = [`<!-- ${k}:start -->`, `<!-- ${k}:end -->`]; if (!s.includes(a) || !s.includes(b)) throw new Error(k + ' 표시가 없음'); return s.slice(0, s.indexOf(a) + a.length) + '\n' + v + '\n' + s.slice(s.indexOf(b)); };
let readme = put(read('README.md'), 'table', md(['과제', '만점', ...agents], [...tasks.map((t) => [name(t), max(t), ...agents.map((a) => trio(t, a).map((r) => r.passed + (r.timed_out === '1' ? '\\*' : '')).join(', '))]), ['**합계**', sum(of(agents[0]), 'total'), ...agents.map((a) => `**${sum(of(a), 'passed')} (${pct(of(a))})**`)]]));
readme = put(readme, 'versus', md(['조합', '점수', '정답률', '실행', '0점'], vs.map(([n, l]) => [n, `${sum(l, 'passed')}/${sum(l, 'total')}`, pct(l, 1), l.length + '회', zero(l) + '회'])));
fs.writeFileSync(new URL('README.md', root), readme);

const E = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const table = (h, r) => `<div class="sc"><table><thead><tr>${h.map((x) => `<th scope="col">${E(x)}</th>`).join('')}</tr></thead><tbody>${r.map((x) => `<tr>${x.map((c) => `<td>${c?.html ?? E(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const med = (l) => { const m = l.map((r) => Number(r.minutes)).sort((a, b) => a - b), h = m.length / 2; return ((m[h - 1] + m[h]) / 2).toFixed(1); }, cnt = (l, k) => l.filter((r) => Number(r[k]) > 0).length;
const speed = csv('speed'), avg = (e, t) => { const v = speed.filter((r) => r.engine === e && r.test.startsWith(t)); return (sum(v, 'value') / v.length).toFixed(1); }, pub = csv('public'), tb = pub.find((r) => r.id === 'tb');
const cell = (r) => { const p = r.passed / r.total; return `<span class="cell${p ? '' : ' zero'}"${p ? ` style="--p:${Math.round(6 + Math.max(0, p - .5) * 72)}%"` : ''}>${r.passed}${r.timed_out === '1' ? '*' : ''}</span>`; };
const get = (n) => vs.find((x) => x[0] === n)[1];
fs.writeFileSync(new URL('docs/index.html', root), `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>셀프호스트 Qwen4 코딩 에이전트 벤치마크</title>
<style>
:root{color-scheme:light dark;--bg:#fbfaf7;--fg:#22211e;--mut:#66635b;--line:#dedbd2;--c:#2a78d6;--ref:#8a877e;--bad:#c4322b}
@media(prefers-color-scheme:dark){:root{--bg:#1b1a18;--fg:#edebe4;--mut:#aaa69b;--line:#3a3833;--c:#4a90e2;--ref:#8f8b81;--bad:#ef6a62}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.65 system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all}
main{max-width:1040px;margin:0 auto;padding:48px 20px 72px}h1{font-size:clamp(26px,5vw,38px);line-height:1.25;margin:0 0 14px;text-wrap:balance}h2{font-size:21px;line-height:1.4;margin:48px 0 8px}p{margin:0 0 12px;max-width:70ch}.mut{color:var(--mut)}a{color:var(--c)}
ul{padding-left:1.2em;max-width:74ch}li{margin-bottom:8px}.sc{overflow-x:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:left;vertical-align:top;padding:9px 14px 9px 0;border-top:1px solid var(--line)}thead th{border-top:0;white-space:nowrap}
.trio{display:flex;gap:4px}.cell{width:38px;text-align:center;border-radius:6px;padding:4px 0;border:2px solid transparent;background:color-mix(in srgb,var(--c) var(--p,0%),transparent)}.zero{border-color:var(--bad);font-weight:600}
.vr{display:grid;grid-template-columns:230px 1fr 62px 170px;gap:4px 14px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}.bar{height:14px;border-radius:4px;background:var(--line);overflow:hidden}.bar i{display:block;height:100%;background:var(--c)}.bar .ref{background:var(--ref)}
@media(max-width:720px){.vr{grid-template-columns:1fr 62px}.vr .bar{grid-column:1/-1;grid-row:2}.vr .mut{grid-column:1/-1}}
</style></head><body><main>
<h1>셀프호스트 Qwen4는 범위가 분명한 일에서 Opus 5.6에 근접하지만, 어려운 일에서는 차이가 큽니다</h1>
<p>Qwen4-35B-A3B(3.0bpw 양자화)로 코딩 에이전트 5개를 돌려 보안·개발 과제 8개를 3회씩 실행했습니다. 같은 과제 6개에서 Opus 5.6은 ${pct(get('Opus 5.6'))}, OpenCode와 Codex 조합은 ${pct(get('Qwen4 + OpenCode'))}와 ${pct(get('Qwen4 + Codex'))}였습니다. 더 어려운 공개 벤치마크 Terminal-Bench 4.1에서는 Opus 5.6이 ${tb.opus}, 양자화하지 않은 Qwen4가 ${tb.qwen}입니다.</p>
<h2>Opus 5.6과 같은 과제 6개 비교</h2><p class="mut">회색이 Opus 5.6입니다. Opus는 과제마다 1회, 나머지는 3회 실행했습니다. 대부분 만점에 가까운 과제라 실력 차이를 가려내기 어렵습니다. Opus로 재지 않은 어려운 과제 2개는 빠져 있어, 8개 과제 합계보다 점수가 높게 나옵니다. 예를 들어 OpenCode는 6개 기준 99%이지만 8개 전체로는 93%이고, Codex는 98%와 96%입니다.</p>
${vs.map(([n, l]) => `<div class="vr"><div>${E(n)}</div><div class="bar"><i${n === 'Opus 5.6' ? ' class="ref"' : ''} style="width:${pct(l, 1)}"></i></div><b>${pct(l, 1)}</b><div class="mut">${sum(l, 'passed')}/${sum(l, 'total')}점, 0점 ${zero(l)}회</div></div>`).join('\n')}
<h2>어려운 공개 벤치마크에서의 차이</h2><p class="mut">Artificial Analysis가 측정한 값이며 여기서 재현하지 않았습니다. 2026-12-26에 확인했습니다.</p>
${table(['항목', 'Opus 5.6', 'Qwen4-35B-A3B', '조건'], pub.map((r) => [r.item, r.opus, r.qwen, r.note]))}
<p class="mut">출처: <a href="https://artificialanalysis.ai/evaluations/terminalbench-4-1">Terminal-Bench 4.1</a>, <a href="https://artificialanalysis.ai/models/claude-opus-5-6">Opus 5.6</a>, <a href="https://artificialanalysis.ai/models/qwen4-35b-a3b">Qwen4-35B-A3B</a>, <a href="https://huggingface.co/Qwen/Qwen4-35B-A3B">Qwen4 모델 카드</a></p>
<h2>에이전트별 점수</h2><p class="mut">칸은 왼쪽부터 1, 2, 3회차입니다. 색이 진할수록 정답률이 높고, 빨간 테두리는 0점, *는 90분 제한 초과입니다.</p>
${table(['과제 / 만점', ...agents], [...tasks.map((t) => [`${name(t)} / ${max(t)}`, ...agents.map((a) => ({ html: `<div class="trio">${trio(t, a).map(cell).join('')}</div>` }))]), ['합계', ...agents.map((a) => ({ html: `<b>${sum(of(a), 'passed')} (${pct(of(a))})</b>` }))]])}
<p>Codex 점수는 설정을 고친 뒤 다시 잰 값입니다. 고치기 전에는 368/420(88%)이었습니다. 회차마다 점수가 흔들리므로, 오른 점수 전부가 설정 덕분이라고 볼 수는 없습니다.</p>
<h2>안정성과 시간</h2>
${table(['에이전트', '0점 회차', '90분 초과', '중단 후 재시도', '290초 이상 쉰 횟수', '쉰 시간(분)', '시간 중앙값(분)'], agents.map((a) => [a, zero(of(a)), cnt(of(a), 'timed_out'), cnt(of(a), 'retried'), sum(of(a), 'waits'), sum(of(a), 'wait_minutes'), med(of(a))]))}
<h2>0점 회차의 원인</h2>${table(['에이전트', '과제', '회차', '원인'], runs.filter((r) => r.passed === '0').map((r) => [r.agent, r.task_name, r.rep, r.note]))}
<h2>추론 엔진 속도</h2><p class="mut">RTX 5060 Ti 16GB PC에서 잰 평균입니다.</p>
${table(['엔진', '생성 속도(토큰/초)', '2만 5천 토큰 입력 뒤 첫 응답(초)'], uniq(speed.map((r) => r.engine)).map((e) => [e, avg(e, '생성 속도'), avg(e, '25K')]))}
<h2>장비</h2>${table(['용도', '장비', 'GPU', 'CPU', '메모리', '동시 실행'], csv('hardware').map((r) => [r.use, r.machine, r.gpu, r.cpu, r.ram, r.parallel]))}
<h2>소프트웨어</h2>${table(['구성', '버전과 설정'], csv('software').map((r) => [r.item, r.value]))}
<h2>한계</h2><ul><li>과제마다 3회뿐이라 0점 한 번에 합계가 3-5%포인트 움직입니다.</li><li>과제와 정답을 Opus 5.6이 만들었고, Opus는 검수 단계 없이 1회만 실행했습니다. 가장 어려운 과제 2개는 Opus로 재지 않았습니다.</li><li>에이전트에 따라 동시에 실행한 회차 수가 달라, 시간은 GPU를 혼자 쓴 경우로 환산했습니다.</li><li>Claude Code를 Claude가 아닌 모델에 연결하는 것은 공식 지원 범위가 아니므로 참고용입니다.</li><li>과제 원문과 정답, 채점기를 공개하지 않으므로 외부에서 그대로 재현할 수 없습니다.</li></ul>
<p class="mut">© 2026 ROBOCO. 데이터와 글은 <a href="https://creativecommons.org/licenses/by/4.0/deed.ko">CC BY 4.0</a>으로 이용할 수 있습니다. 인용한 공개 벤치마크 수치는 제외합니다. <a href="https://github.com/roboco-io/qwen4-agent-benchmark">데이터와 측정 방법</a></p>
</main></body></html>
`);
console.log('완료', agents.map((a) => a + ' ' + pct(of(a))).join(', '));
