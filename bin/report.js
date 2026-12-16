'use strict';

// This function is embedded in the offline report. All input values go through
// textContent. The main report never embeds entire source documents.
function viewer() {
  const $ = id => document.getElementById(id);
  const { files, rows, result, fullDemo } = JSON.parse($('payload').textContent);
  const format = n => n.toLocaleString('en-US');
  const kind = { edit: 'Changed', add: 'Added', remove: 'Removed' };
  const short = v => typeof v === 'string' ? v : JSON.stringify(v);
  const label = key => Object.entries(key).map(([k, v]) =>
    result.key.length === 1 && typeof v === 'string' && !/^\d+$/.test(v)
      ? v : k + '=' + JSON.stringify(v)).join(' · ');
  function make(tag, value, css = '') {
    const node = document.createElement(tag);
    node.className = css;
    node.textContent = value;
    return node;
  }
  let entries, page = 0;
  const pageSize = 50;
  $('files').textContent = files.join('   →   ');
  $('title').textContent = fullDemo ? '1,000 orders. What changed?' : 'JSON comparison';
  $('demo').hidden = !fullDemo;
  $('example').hidden = !fullDemo;
  $('hint').hidden = !fullDemo;
  if (fullDemo) document.title = '1,000 orders · Rowglance JSON';

  function refresh() {
    const q = $('search').value.trim().toLowerCase();
    const mode = $('kind').value;
    const list = entries.filter(entry => (!mode || entry.type === mode) &&
      (!q || entry.search.includes(q)));
    const start = page * pageSize;
    const body = $('body');
    body.replaceChildren();
    for (const entry of list.slice(start, start + pageSize)) {
      const row = document.createElement('tr');
      const status = document.createElement('td');
      status.append(make('span', kind[entry.type], 'badge ' + entry.type));
      row.append(status, make('td', entry.id, 'id'), make('td', entry.field, 'field'));
      for (const side of ['before', 'after']) {
        const value = entry[side];
        const td = make('td', '', side);
        const code = make('code', value === undefined ? '—' : JSON.stringify(value),
          value === undefined ? 'missing' : '');
        td.append(code);
        row.append(td);
      }
      body.append(row);
    }
    $('empty').hidden = list.length !== 0;
    $('empty').textContent = entries.length ? 'No changes match your filters.' : 'All matched records agree.';
    $('range').textContent = list.length
      ? (start + 1) + '–' + Math.min(start + pageSize, list.length) + ' of ' + format(list.length) +
        (list.length === 1 ? ' entry' : ' entries')
      : '0 entries';
    $('pages').hidden = list.length <= pageSize;
    $('prev').disabled = page === 0;
    $('next').disabled = start + pageSize >= list.length;
  }

  function reset() {
    page = 0;
    refresh();
  }
  function render() {
    const report = fullDemo && $('timestamps').checked ? fullDemo : result;
    for (const field of ['changed', 'added', 'removed', 'unchanged']) {
      $(field).textContent = format(report.counts[field]);
    }
    $('settings').replaceChildren();
    for (const [name, value] of [['Records', rows || 'root'], ['Match by', report.key.join(', ')],
      ['Ignore', report.ignore.join(', ') || 'nothing']]) {
      const chip = make('span', name + ' ');
      chip.append(make('code', value));
      $('settings').append(chip);
    }
    entries = [];
    function add(type, key, change = { path: 'Whole record' }) {
      const id = label(key);
      const search = [id, change.path, short(change.before), short(change.after)].join(' ').toLowerCase();
      entries.push({ type, id, field: change.path, before: change.before, after: change.after, search });
    }
    for (const edit of report.changed) for (const change of edit.changes) add('edit', edit.key, change);
    for (const key of report.added) add('add', key);
    for (const key of report.removed) add('remove', key);
    $('hint').textContent = $('timestamps').checked
      ? 'Every timestamp changed. Turn them off to isolate the price edit.'
      : 'The order list was reversed and every timestamp changed. Only one price changed.';
    $('search').value = '';
    $('kind').value = '';
    reset();
  }
  $('timestamps').addEventListener('change', render);
  $('search').addEventListener('input', reset);
  $('kind').addEventListener('change', reset);
  $('prev').onclick = () => { page--; refresh(); };
  $('next').onclick = () => { page++; refresh(); };
  render();
}

function renderReport(payload) {
  const data = JSON.stringify(payload).replace(/[<>&\u2028\u2029]/g, c =>
    '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Rowglance JSON · Comparison</title>
<style>
*{box-sizing:border-box} [hidden]{display:none!important}
:root{font-family:"Segoe UI",system-ui,sans-serif;color:#16233b;background:#f6f7fc;font-size:15px}
body{margin:0} header{background:#fff;border-bottom:1px solid #e0e4ed}
.wrap{width:min(1090px,91%);margin:auto} .line,header .wrap,.tools,.foot,.brand,.switch{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
header .wrap{min-height:72px;padding:14px 0}.brand{gap:10px;font-weight:720;font-size:21px;letter-spacing:-.8px}
.brand b{font:600 12px ui-monospace,monospace;letter-spacing:.02em;color:#5549bd;background:#efedff;padding:5px 8px;border-radius:6px}
.privacy{display:flex;align-items:center;gap:7px;font-size:13px;color:#206250}
main.wrap{padding:42px 0 56px} .eyebrow{font-size:11px;letter-spacing:.16em;color:#5448ce;text-transform:uppercase;font-weight:720;margin:0 0 10px}
h1{font-size:clamp(29px,4vw,45px);letter-spacing:-.052em;line-height:1.13;margin:0 0 12px;font-weight:730}
#files{font:13px/1.5 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;color:#56637d}
.switch{background:#fff;border:1px solid #d6dcee;border-radius:12px;padding:13px 16px;font-size:14px;font-weight:600;gap:12px;cursor:pointer}
.switch input{appearance:none;margin:0;width:38px;height:22px;border-radius:22px;background:#8793a9;cursor:pointer;padding:3px}
.switch input:checked{background:#5046dc}.switch input:before{content:"";display:block;width:16px;height:16px;background:white;border-radius:50%}
.switch input:checked:before{transform:translateX(16px)}
#hint{margin:18px 0 0;color:#475571;line-height:1.5}
.totals{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:27px 0 18px}
.stat,.report{border:1px solid #dfe3ef;border-radius:16px;background:white;box-shadow:0 4px 14px #283c6a05}
.stat{padding:18px 21px;color:#56647f;font-size:14px;font-weight:560}
.stat span{display:flex;align-items:center;gap:8px}.stat span:before{content:"";width:9px;height:9px;background:var(--dot);border-radius:50%}
.stat strong{font-size:35px;letter-spacing:-.04em;display:block;margin-top:6px;line-height:1.15;color:#18253d;font-variant-numeric:tabular-nums}
.stat:first-child{background:#5046d9;color:#fff;border-color:#5046d9}.stat:first-child strong{color:white}
.report{overflow:hidden}.tools,.foot{padding:17px 22px}.tools{border-bottom:1px solid #e4e7f1}
.tools h2{margin:0;font-size:18px;letter-spacing:-.4px}.controls{display:flex;gap:10px;flex-wrap:wrap}
select,input[type=search],button{font:inherit;font-size:14px;padding:9px 12px;background:#fff;color:inherit;border:1px solid #d6ddea;border-radius:9px}
button,select{cursor:pointer}button:disabled{opacity:.45;cursor:default}button:hover:enabled{background:#eeefff}
:focus-visible{outline:3px solid #968fff;outline-offset:2px}
input[type=search]{width:215px} .scroll{overflow-x:auto} table{width:100%;text-align:left;border-collapse:collapse;min-width:690px;table-layout:fixed}
th{font-size:12px;color:#56617a;font-weight:600;background:#f8f9fd}th,td{padding:14px 22px;overflow-wrap:anywhere}
td{border-top:1px solid #e9ebf3;padding-block:19px}
code,.id,.field{font:14px/1.55 "Cascadia Mono",Consolas,monospace}.id{font-weight:bold}.field{color:#53617c}
.badge{padding:5px 10px;border-radius:8px;font-size:12px;font-weight:650}.edit{background:#eeecff;color:#5046c5}.add,.after code{background:#e4f7ef;color:#08694a}.remove,.before code{background:#fff0ee;color:#b53635}
td code{padding:3px 8px;display:inline-block;border-radius:6px;font-weight:600;white-space:pre-wrap}
td code.missing{background:none;color:#68758d}.foot{border-top:1px solid #e8ebf4;color:#5b6782;font-size:13px}
#settings{display:flex;gap:10px 20px;flex-wrap:wrap;overflow-wrap:anywhere}#settings code{font-size:13px;color:#374463}
#empty{text-align:center;color:#56647f;padding:12px}#example{margin:17px 2px;color:#5b6881;font-size:13px;line-height:1.65}#example code{font-size:13px}
@media(max-width:760px){.totals{grid-template-columns:1fr 1fr;gap:10px}.stat{padding:15px}.stat strong{font-size:28px}main.wrap{padding-top:25px}.controls,input[type=search]{width:100%} .privacy{font-size:12px}.tools,.foot{padding:15px}}
</style></head><body>
<header><div class="wrap"><div class="brand"><svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#5046dc"/><path d="M7 9h18M7 16h9M7 23h11" stroke="white" stroke-width="3" stroke-linecap="round"/><path d="m21 14 4 4-4 4" stroke="#b4ffcf" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>Rowglance <b>JSON</b></div><span class="privacy"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="4" y="8" width="12" height="10" rx="2"/><path d="M6.5 8V5a3.5 3.5 0 0 1 7 0v3"/></svg>Offline report</span></div></header>
<main class="wrap">
<div class="line"><div><p class="eyebrow">${payload.fullDemo ? 'Sample API responses' : 'API snapshots'}</p>
<h1 id="title">JSON comparison</h1><div id="files"></div></div>
<label class="switch" id="demo" hidden><input type="checkbox" role="switch" id="timestamps">Include timestamps</label></div>
<p id="hint" hidden></p>
<section class="totals" aria-label="Record counts" aria-live="polite">
<div class="stat" style="--dot:#bcffdd"><span>Changed</span><strong id="changed"></strong></div>
<div class="stat" style="--dot:#18a67c"><span>Added</span><strong id="added"></strong></div>
<div class="stat" style="--dot:#e26862"><span>Removed</span><strong id="removed"></strong></div>
<div class="stat" style="--dot:#94a2b9"><span>Unchanged</span><strong id="unchanged"></strong></div></section>
<section class="report"><div class="tools"><h2>Change details</h2>
<div class="controls"><select id="kind" aria-label="Filter by change"><option value="">All changes</option><option value="edit">Changed</option><option value="add">Added</option><option value="remove">Removed</option></select><input id="search" type="search" placeholder="Search ID, field or value" aria-label="Search changes"></div></div>
<div class="scroll"><table aria-label="Record differences"><thead><tr><th>Status</th><th>Record ID</th><th>Field</th><th>Before</th><th>After</th></tr></thead><tbody id="body"></tbody></table></div>
<p id="empty" hidden></p>
<div class="foot"><div id="settings"></div><span id="range" role="status"></span><span id="pages" hidden><button id="prev">Previous</button> <button id="next">Next</button></span></div></section>
<p id="example" hidden>Sample data only. Toggle timestamps to compare both views, or search for <code>ORD-1042</code> to inspect that order.</p>
<noscript>Enable JavaScript in this local file to view the report.</noscript>
</main>
<script type="application/json" id="payload">${data}</script>
<script>(${viewer.toString()})()</script></body></html>`;
}
exports.renderReport = renderReport;
