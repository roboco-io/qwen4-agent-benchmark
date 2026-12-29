// data/*.csv로 README의 표와 docs/index.html을 만든다: node scripts/build.mjs
import fs from 'node:fs'; import vm from 'node:vm';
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

// 결과 페이지: src/body.html의 data-draw 자리를 src/draw.js가 계산한 내용으로 채워 정적 HTML로 만든다.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
class El { // draw.js가 쓰는 만큼만 흉내 낸 DOM 요소
  constructor(tag) { this.tag = tag; this.kids = []; this.style = {}; this.dataset = {}; }
  set textContent(t) { this.kids = [t ?? '']; }
  append(...k) { this.kids.push(...k); }
  replaceChildren(...k) { this.kids = k; }
  get inner() { return this.kids.map((k) => k instanceof El ? k.outer : esc(k)).join(''); }
  get outer() {
    const css = Object.entries(this.style).map(([k, v]) => `${k}:${v}`).join(';'), attr = (n, v) => v ? ` ${n}="${esc(v)}"` : '';
    return `<${this.tag}${attr('class', this.className)}${attr('scope', this.scope)}${attr('style', css)}>${this.inner}</${this.tag}>`;
  }
}
const data = Object.fromEntries(['runs', 'baseline', 'speed', 'hardware', 'software', 'public', 'cost'].map((n) => [n, csv(n)])), draws = {};
const dash = { colors: ['var(--chart-1)'], calc: (id, o) => { data[id] = o.fn(...o.inputs.map((k) => data[k])); }, draw: (n, f) => { draws[n] = f; }, data: (id) => data[id] ? { status: 'ok', data: data[id] } : { status: 'error' } };
vm.runInNewContext(read('src/draw.js'), { dash, document: { createElement: (t) => new El(t) } });
const body = read('src/body.html').replace(/<(\w+)([^>]*?) data-draw="([^"]+)"([^>]*)>—?<\/\1>/g, (_, tag, a, name, b) => {
  if (!draws[name]) throw new Error('그리기 없음: ' + name);
  const el = new El(tag); draws[name](el); if (!el.inner || el.inner === '—') throw new Error('값 없음: ' + name);
  return `<${tag}${a}${b}>${el.inner}</${tag}>`;
}).replace(/ data-(source|field|where|row-key|embeddable|read)(="[^"]*")?/g, '');
if (/data-draw|>—</.test(body)) throw new Error('채우지 못한 자리가 있음');
const title = body.match(/<h1[^>]*>(.*?)<\/h1>/)[1], desc = '셀프호스트 Qwen4-35B-A3B로 코딩 에이전트 5개를 비교한 벤치마크 결과';
fs.writeFileSync(new URL('docs/index.html', root), `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>셀프호스트 Qwen4 코딩 에이전트 벤치마크</title>
<meta name="description" content="${desc}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}">
<meta property="og:type" content="article"><meta property="og:locale" content="ko_KR"><meta property="og:url" content="https://roboco.io/qwen4-agent-benchmark/"><link rel="canonical" href="https://roboco.io/qwen4-agent-benchmark/">
<meta property="og:image" content="https://roboco.io/qwen4-agent-benchmark/og.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="코딩 에이전트별 점수: Codex 96%, OpenCode 93%, Pi 88%, Claude Code 86%, Qwen Code 84%">
<meta name="twitter:card" content="summary_large_image"><!-- 이미지 원본은 src/og/og.html. 점수가 바뀌면 이미지와 대체 텍스트도 다시 만든다. -->
<style>
${read('src/style.css')}</style></head><body>
${body}</body></html>
`);
// 한국어 평가 페이지: src/korean.html에 공유용 태그만 더한다. 수치는 페이지에 직접 적혀 있다.
const ko = read('src/korean.html'), kt = ko.match(/<h1>(.*?)<\/h1>/)[1], ku = 'https://roboco.io/qwen4-agent-benchmark/korean/', kd = 'PC에서 돌리는 압축 Qwen4-35B-A3B에 같은 문제를 영문과 한국어로 풀게 해 비교한 결과';
fs.mkdirSync(new URL('docs/korean/', root), { recursive: true });
fs.writeFileSync(new URL('docs/korean/index.html', root), ko.replace('</title>', () => `</title>\n<meta name="description" content="${kd}"><meta property="og:title" content="${kt}"><meta property="og:description" content="${kd}"><meta property="og:type" content="article"><meta property="og:locale" content="ko_KR"><meta property="og:url" content="${ku}"><link rel="canonical" href="${ku}"><meta property="og:image" content="${ku}og.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="로컬 Qwen4의 영문과 한국어 점수: 독해 99%와 95%, 전문 지식 84%와 78%, 지시 준수 93%와 78%, 실무 과제 100%와 96%"><meta name="twitter:card" content="summary_large_image"><!-- 이미지 원본은 src/og-korean/og.html. 점수가 바뀌면 이미지와 대체 텍스트도 다시 만든다. -->`));
console.log('완료', agents.map((a) => a + ' ' + pct(of(a))).join(', '));
