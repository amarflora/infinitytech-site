/* Infinity Tech Inc. — data platform walkthrough (home page, #data)

   An illustrative demonstration. A handful of made-up order records are followed from a source database to a
   dashboard: captured, landed, transformed, modelled, tested and published. A visitor can choose the source and the
   platform, run the pipeline, send a bad record through and watch the checks catch it, then fix it and run again.

   Everything shown is sample data that lives in this file. Nothing is fetched, stored or sent, and nothing here
   describes a client's system. Without JavaScript the page shows the six stages as a plain list instead. */
(function () {
  'use strict';
  var host = document.querySelector('[data-walk]');
  if (!host || !document.createElement || !Object.keys) return;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var SP = '␣';                                   // a visible mark for a trailing space in a raw value

  function h(tag, attrs, kids) {
    var e = document.createElement(tag), k;
    if (attrs) for (k in attrs) if (attrs[k] != null) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'cls') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c != null && c !== false) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function money(n) { return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function pad(s, n) { while (s.length < n) s += ' '; return s; }

  /* ---------- What can be chosen ---------- */
  var SRC = {
    oracle: { name: 'Oracle', table: 'SALES.ORDERS', cols: ['ORDER_ID', 'CUST_ID', 'STATUS', 'AMOUNT', 'UPDATED_AT'], types: ['NUMBER(10)', 'VARCHAR2(12)', 'VARCHAR2(16)', 'NUMBER(12,2)', 'DATE'],
      how: 'Changes are read from the redo log with LogMiner, not by querying the tables, so the load on the order system stays small.' },
    mssql: { name: 'SQL Server', table: 'dbo.Orders', cols: ['OrderID', 'CustomerID', 'Status', 'Amount', 'UpdatedAt'], types: ['int', 'nvarchar(12)', 'nvarchar(16)', 'decimal(12,2)', 'datetime2'],
      how: 'Change data capture reads the transaction log and records every insert, update and delete, so the order system is not queried for them.' },
    pg: { name: 'PostgreSQL', table: 'public.orders', cols: ['order_id', 'customer_id', 'status', 'amount', 'updated_at'], types: ['integer', 'text', 'text', 'numeric(12,2)', 'timestamptz'],
      how: 'Logical replication streams every change from the write-ahead log through a replication slot, so the order system is not queried for them.' }
  };
  var PLAT = {
    snowflake: { name: 'Snowflake', where: 'ANALYTICS.CORE', land: 'Change files arrive in cloud storage and Snowpipe loads them into a raw table.',
      gov: 'A masking policy hides the customer email from every role that does not need it.' },
    databricks: { name: 'Databricks', where: 'main.core', land: 'Change files arrive in cloud storage and Auto Loader appends them to a bronze Delta table.',
      gov: 'A Unity Catalog column mask hides the customer email, and lineage is recorded for every table.' },
    fabric: { name: 'Microsoft Fabric', where: 'Lakehouse / core', land: 'Change files arrive in OneLake and a pipeline appends them to a raw Delta table in the Lakehouse.',
      gov: 'Column-level security on the SQL endpoint hides the customer email, and a Purview sensitivity label marks the table.' }
  };
  var STAGES = ['Source', 'Ingest', 'Transform', 'Platform', 'Quality', 'Analytics'];
  var KEYS = { 'C-2041': 318, 'C-1187': 204, 'C-3310': 455, 'C-0452': 97, 'C-0778': 521 };
  var SEGMENT = { 'C-2041': 'Wholesale', 'C-1187': 'Retail', 'C-3310': 'Retail', 'C-0452': 'Wholesale', 'C-0778': 'Retail' };

  /* bad: 0 = a clean batch, 1 = a record with no customer is in the batch, 2 = that record has been corrected at the source */
  var S = { src: 'oracle', plat: 'snowflake', bad: 0, stage: 0, reached: 5, lang: 'dbt', model: 'fct_orders', running: false, timer: 0 };

  /* ---------- The sample data ---------- */
  function changes() {
    var c = [
      { op: 'insert', id: 10481, cust: 'C-2041', status: 'shipped', amount: 248, at: '09:12:04' },
      { op: 'insert', id: 10482, cust: 'C-1187', status: 'PAID' + SP, amount: 1120.5, at: '09:12:31' },
      { op: 'insert', id: 10483, cust: 'C-3310', status: 'paid', amount: 76.25, at: '09:13:02' },
      { op: 'update', id: 10483, cust: 'C-3310', status: 'shipped', amount: 76.25, at: '09:14:47' },
      { op: 'insert', id: 10484, cust: 'C-0452', status: 'cancelled', amount: 310, at: '09:15:10' },
      { op: 'insert', id: 10485, cust: 'C-2041', status: 'paid', amount: 412.75, at: '09:15:58' }
    ];
    if (S.bad) c.push({ op: 'insert', id: 10486, cust: null, status: 'paid', amount: 96.4, at: '09:16:22', flag: S.bad === 1 ? 'bad' : '' });
    if (S.bad === 2) c.push({ op: 'update', id: 10486, cust: 'C-0778', status: 'paid', amount: 96.4, at: '09:21:40', flag: 'new' });
    return c;
  }
  function current(clean) {                             // the latest change for each order; cleaned, or as the source holds it
    var seen = {};
    changes().forEach(function (r) { seen[r.id] = r; });
    return Object.keys(seen).map(function (k) { var r = seen[k];
      return { id: r.id, cust: r.cust, status: clean ? r.status.replace(SP, '').toLowerCase() : r.status, amount: r.amount, at: r.at, flag: r.cust ? (r.flag === 'new' ? 'new' : '') : 'bad' }; });
  }
  function published() { return current(true).filter(function (r) { return r.cust; }); }
  function held() { return current(true).filter(function (r) { return !r.cust; }); }
  function total(rows) { return rows.reduce(function (t, r) { return t + r.amount; }, 0); }
  function net(rows) { return total(rows.filter(function (r) { return r.status !== 'cancelled'; })); }

  /* ---------- Small pieces of the screens ---------- */
  function table(head, rows, sub) {                     // head: [label, 'num'?]; rows: { cells: [...], cls }
    var tr = h('tr', null, head.map(function (c, i) { return h('th', { scope: 'col', cls: c[1] || null }, [c[0], sub ? h('small', { text: sub[i] }) : null]); }));
    return h('table', { cls: 'walk-t' }, [h('thead', null, [tr]), h('tbody', null, rows.map(function (r) {
      return h('tr', { cls: r.cls || null }, r.cells.map(function (v, i) { return h('td', { cls: (head[i][1] || '') + (v === null ? ' null' : '') || null, text: v === null ? 'NULL' : String(v) }); })); }))]);
  }
  function code(text) {
    var pre = h('pre', { cls: 'walk-code' });
    text.split('\n').forEach(function (line, i) {
      if (i) pre.appendChild(document.createTextNode('\n'));
      pre.appendChild(/^\s*(--|#)/.test(line) ? h('span', { cls: 'c', text: line }) : document.createTextNode(line));
    });
    return pre;
  }
  function toggle(label, value, on, key) { return h('button', { type: 'button', cls: 'walk-tab', 'aria-pressed': on ? 'true' : 'false', 'data-set': value, 'data-k': key, text: label }); }

  /* ---------- The six stages ---------- */
  function sayFor(i) {
    var s = SRC[S.src], p = PLAT[S.plat], nCh = changes().length, nOrd = current().length, pub = published(), b = S.bad;
    if (i === 0) return { title: s.name + ' holds the orders', text: 'The business runs on this database, so nothing in it is changed. ' + s.how,
      facts: ['Table ' + s.table + ': ' + nOrd + ' orders in this sample.', 'The column names and types are the source’s own. They are standardised later.',
        b === 1 ? 'Order 10486 was saved without a customer, and the source accepted it.' : (b === 2 ? 'Order 10486 now has its customer: the record was corrected here, at the source.' : null)] };
    if (i === 1) return { title: 'Every change is captured and landed as it is', text: 'Each insert, update and delete becomes a change record. ' + p.land + ' Nothing is cleaned yet, so any run can be replayed from the raw layer.',
      facts: [nCh + ' change records for ' + nOrd + ' orders: order 10483 changed twice.', 'An orchestrator runs the steps in order, retries a step that fails and raises an alert if it keeps failing.',
        b === 2 ? 'The correction to order 10486 arrived as one more change record. No one reloaded anything by hand.' : null] };
    if (i === 2) return { title: 'Raw changes become clean, typed orders', text: 'A staging model renames and types the columns, tidies the values and keeps only the latest change for each order. The same logic is shown in dbt and in Spark.',
      facts: [nCh + ' change records become ' + nOrd + ' orders.', '“PAID' + SP + '” becomes “paid”, so one status is never counted as two.', 'The model is kept in version control with its tests and documentation.'] };
    if (i === 3) return { title: 'The model is built on ' + p.name, text: 'Orders are merged into a fact table with its dimensions, so analysts work from one documented model and not from the source’s own tables. Only the orders that changed are merged.',
      facts: ['Choose a table to see its rows.', p.gov, b === 1 ? 'Order 10486 is not in the fact table. It is waiting in quarantine.' : null] };
    if (i === 4) return { title: 'Checks run before anything is published', text: 'Tests run on the new data and the totals are reconciled with the source. A row that fails is held back with the rule it broke. It never reaches a dashboard, and it does not stop the rows that are sound.',
      facts: b === 1 ? ['1 of 6 checks failed.', 'Order 10486 is in quarantine and the data team has an alert naming the row and the rule.', 'The other ' + pub.length + ' orders are published.']
        : (b === 2 ? ['6 of 6 checks passed.', 'The corrected record passed every check and left quarantine on its own.', 'Source and platform both hold ' + pub.length + ' orders.'] : ['6 of 6 checks passed.', 'Source and platform both hold ' + pub.length + ' orders.']) };
    return { title: 'Dashboards read the published model', text: 'Reports, dashboards and AI features all read the same published tables, so every team works from the same numbers.',
      facts: [b === 1 ? 'One order is held back, and the dashboard says so rather than show a total that looks complete.' : 'The figures match the source: ' + pub.length + ' orders, CA$' + money(total(pub)) + ' in all.', 'Net revenue leaves out the cancelled order.'] };
  }

  function screenFor(i) {
    var s = SRC[S.src], p = PLAT[S.plat], c = s.cols, rows, kids;
    if (i === 0) {
      rows = current(false).map(function (r) { return { cls: r.flag, cells: [r.id, r.cust, r.status, money(r.amount), r.at] }; });
      return { bar: [s.table, s.name], body: [table([[c[0], 'num'], [c[1]], [c[2]], [c[3], 'num'], [c[4]]], rows, s.types)] };
    }
    if (i === 1) {
      rows = changes().map(function (r) { return { cls: r.flag, cells: [r.op, r.id, r.cust, r.status, money(r.amount), r.at] }; });
      var steps = [['Extract changes', 1], ['Land raw', 1], ['Transform', 2], ['Test', 4], ['Publish', 5]];
      return { bar: ['raw.orders_changes', 'append only'], body: [table([['_op'], [c[0], 'num'], [c[1]], [c[2]], [c[3], 'num'], ['_commit_ts']], rows),
        h('ol', { cls: 'walk-steps', 'aria-label': 'Steps of this run' }, steps.map(function (st) {
          var done = S.reached >= st[1], failed = done && st[0] === 'Test' && S.bad === 1, part = done && st[0] === 'Publish' && S.bad === 1;
          return h('li', { cls: failed ? 'fail' : (part ? 'part' : (done ? 'done' : null)) }, [st[0], h('span', { cls: 'sr-only', text: failed ? ' (a check failed)' : (part ? ' (done, one row held back)' : (done ? ' (done)' : ' (waiting)')) })]); }))] };
    }
    if (i === 2) {
      var w = Math.max(c[0].length, c[1].length, c[2].length, c[3].length, c[4].length), dbt = [
        '-- models/staging/stg_orders.sql', 'with ranked as (', '  select *,', '    row_number() over (', '      partition by ' + c[0], '      order by _commit_ts desc', '    ) as rn',
        '  from {{ source(\'erp\', \'orders_changes\') }}', ')', 'select',
        '  ' + pad('cast(' + c[0] + ' as integer)', w + 24) + 'as order_id,', '  ' + pad(c[1], w + 24) + 'as customer_id,', '  ' + pad('lower(trim(' + c[2] + '))', w + 24) + 'as status,',
        '  ' + pad('cast(' + c[3] + ' as decimal(12, 2))', w + 24) + 'as amount,', '  ' + pad(c[4], w + 24) + 'as updated_at', 'from ranked', 'where rn = 1', '  and _op <> \'delete\''].join('\n');
      var spark = ['# staging/stg_orders.py', 'from pyspark.sql import functions as F, Window', '', 'latest = (Window.partitionBy("' + c[0] + '")', '          .orderBy(F.col("_commit_ts").desc()))', '',
        'stg_orders = (', '    spark.read.table("raw.orders_changes")', '    .withColumn("rn", F.row_number().over(latest))', '    .where((F.col("rn") == 1) & (F.col("_op") != "delete"))', '    .select(',
        '        F.col("' + c[0] + '").cast("int").alias("order_id"),', '        F.col("' + c[1] + '").alias("customer_id"),', '        F.lower(F.trim("' + c[2] + '")).alias("status"),',
        '        F.col("' + c[3] + '").cast("decimal(12,2)").alias("amount"),', '        F.col("' + c[4] + '").alias("updated_at"),', '    )', ')'].join('\n');
      return { bar: [S.lang === 'dbt' ? 'stg_orders.sql' : 'stg_orders.py', h('span', { cls: 'walk-tabs', role: 'group', 'aria-label': 'Show the transformation in' }, [toggle('dbt', 'lang:dbt', S.lang === 'dbt', 'lang-dbt'), toggle('Spark', 'lang:spark', S.lang === 'spark', 'lang-spark')])],
        body: [code(S.lang === 'dbt' ? dbt : spark)] };
    }
    if (i === 3) {
      var pub = published(), models = {
        fct_orders: { cols: ['order_id', 'customer_key', 'date_key', 'status', 'amount'], keys: { order_id: 'key', customer_key: 'link', date_key: 'link' },
          head: [['order_id', 'num'], ['customer_key', 'num'], ['date_key', 'num'], ['status'], ['amount', 'num']], rows: pub.map(function (r) { return { cls: r.flag, cells: [r.id, KEYS[r.cust], 20260312, r.status, money(r.amount)] }; }) },
        dim_customer: { cols: ['customer_key', 'customer_id', 'segment', 'email'], keys: { customer_key: 'key', email: 'masked' },
          head: [['customer_key', 'num'], ['customer_id'], ['segment'], ['email']], rows: Object.keys(KEYS).filter(function (k) { return pub.some(function (r) { return r.cust === k; }); }).map(function (k) { return { cells: [KEYS[k], k, SEGMENT[k], '•••••• (masked)'] }; }) },
        dim_date: { cols: ['date_key', 'date', 'weekday', 'month'], keys: { date_key: 'key' }, head: [['date_key', 'num'], ['date'], ['weekday'], ['month']], rows: [{ cells: [20260312, '2026-03-12', 'Thursday', '2026-03'] }] }
      }, m = models[S.model];
      kids = [h('div', { cls: 'walk-models', role: 'group', 'aria-label': 'Tables in the model' }, Object.keys(models).map(function (name) {
        var mm = models[name];
        return h('button', { type: 'button', cls: 'walk-model', 'aria-pressed': name === S.model ? 'true' : 'false', 'data-set': 'model:' + name, 'data-k': 'model-' + name }, [h('b', { text: name }),
          h('span', { cls: 'walk-cols' }, mm.cols.map(function (col) { var kind = mm.keys[col]; return h('span', { cls: kind || null }, [col, kind ? h('i', { text: kind === 'key' ? ' key' : (kind === 'link' ? ' link' : ' masked') }) : null]); }))]); })),
        table(m.head, m.rows)];
      if (S.bad === 1 && S.model === 'fct_orders') kids.push(h('p', { cls: 'walk-aside warn', text: 'Order 10486 is held in quarantine and is not loaded.' }));
      return { bar: [p.where + ' / ' + S.model, p.name], body: kids };
    }
    if (i === 4) {
      var b = S.bad, all = current(true), ok = published(), q = held(), tests = [
        ['not_null', 'order_id, customer_id', b === 1 ? 'fail' : 'pass', b === 1 ? 'failed: 1 row' : 'passed'],
        ['unique', 'order_id', 'pass', 'passed'], ['accepted_values', 'status in (paid, shipped, cancelled)', 'pass', 'passed'],
        ['relationships', 'customer_id → dim_customer', 'pass', 'passed'], ['freshness', 'newest change under 15 minutes old', 'pass', 'passed'],
        ['reconciliation', b === 1 ? 'source ' + all.length + ' = ' + ok.length + ' published + ' + q.length + ' quarantined' : 'source ' + all.length + ' orders, CA$' + money(total(all)) + ' = platform', b === 1 ? 'note' : 'pass', b === 1 ? 'accounted for' : 'passed']];
      kids = [h('ul', { cls: 'walk-tests' }, tests.map(function (t) { return h('li', { cls: t[2] }, [h('span', null, [h('b', { text: t[0] }), ' ' + t[1]]), h('span', { cls: 'res', text: t[3] })]); }))];
      if (b === 1) kids.push(h('div', { cls: 'walk-verdict fail' }, [h('p', null, [h('b', { text: 'Held back: ' }), 'order 10486 has no customer. It is in quarantine with the rule it broke, an alert has gone to the data team, and the other ' + ok.length + ' orders are published.']),
        h('p', { cls: 'walk-acts' }, [h('button', { type: 'button', cls: 'walk-btn', 'data-do': 'fix', 'data-k': 'do-fix', text: 'Fix it and run again' }), h('button', { type: 'button', cls: 'walk-btn ghost', 'data-do': 'dash', 'data-k': 'do-dash', text: 'See the dashboard meanwhile' })])]));
      else kids.push(h('div', { cls: 'walk-verdict' }, [h('p', null, [h('b', { text: b === 2 ? 'Recovered: ' : 'Published: ' }), b === 2 ? 'the corrected record came through change capture, passed every check and left quarantine. Source and platform both hold ' + ok.length + ' orders, CA$' + money(total(ok)) + '.'
        : 'every check passed and the totals match the source. ' + ok.length + ' orders, CA$' + money(total(ok)) + '.']),
        b === 0 ? h('p', { cls: 'walk-acts' }, [h('button', { type: 'button', cls: 'walk-btn ghost', 'data-do': 'bad', 'data-k': 'do-bad', text: 'Send a bad record through' })]) : null]));
      return { bar: ['quality gate', 'before publish'], body: kids };
    }
    var rowsP = published(), q2 = held(), max = Math.max.apply(null, rowsP.map(function (r) { return r.amount; }));
    kids = [h('div', { cls: 'walk-kpis' }, [['Orders', String(rowsP.length)], ['Net revenue, CA$', money(net(rowsP))], ['Held back', String(q2.length)]].map(function (k, n) {
      return h('div', { cls: 'walk-kpi' + (n === 2 && q2.length ? ' warn' : '') }, [h('span', { text: k[0] }), h('b', { text: k[1] })]); })),
      h('div', { cls: 'walk-chart', role: 'img', 'aria-label': 'Order value by order: ' + rowsP.map(function (r) { return r.id + ' CA$' + money(r.amount) + (r.status === 'cancelled' ? ' (cancelled)' : ''); }).join(', ') },
        rowsP.map(function (r) { return h('div', { cls: 'walk-bar-col' }, [h('i', { cls: r.status === 'cancelled' ? 'off' : (r.flag === 'new' ? 'new' : null), style: 'height:' + Math.max(4, Math.round(r.amount / max * 100)) + '%' }), h('span', { text: String(r.id).slice(-3) })]); })),
      h('p', { cls: 'walk-aside' + (q2.length ? ' warn' : ''), text: q2.length ? 'One order is held back by a failed check. These figures leave it out until it is corrected.' : 'Order value in CA$, by order number. The dashed bar is the cancelled order.' })];
    return { bar: ['Orders dashboard', 'reads ' + p.where], body: kids };
  }

  /* ---------- Build the console once ---------- */
  function picker(legend, name, opts, value) {
    return h('fieldset', { cls: 'walk-pick' }, [h('legend', { text: legend }), h('div', null, Object.keys(opts).map(function (k) {
      var input = h('input', { type: 'radio', name: name, value: k }); input.checked = k === value;
      return h('label', null, [input, h('span', { text: opts[k].name })]); }))]);
  }
  var runBtn = h('button', { type: 'button', cls: 'walk-btn primary', 'data-do': 'run' }), badBtn = h('button', { type: 'button', cls: 'walk-btn', 'data-do': 'bad' }), resetBtn = h('button', { type: 'button', cls: 'walk-link', 'data-do': 'reset', text: 'Start over' });
  var rail = h('ol', { cls: 'walk-rail', 'aria-label': 'Stages of the pipeline' }, STAGES.map(function (name, i) {
    return h('li', null, [h('button', { type: 'button', 'data-stage': i, 'aria-controls': 'walk-panel' }, [h('span', { cls: 'n', text: '0' + (i + 1) + ' ' }), h('span', { cls: 'l', text: name }), h('span', { cls: 'sr-only st' })])]); }));
  var say = h('div', { cls: 'walk-say' }), screen = h('div', { cls: 'walk-screen' }), panel = h('div', { cls: 'walk-panel', id: 'walk-panel' }, [say, screen]);
  var status = h('p', { cls: 'walk-status', role: 'status', 'aria-live': 'polite' });
  var live = h('div', { cls: 'walk-live' }, [
    h('div', { cls: 'walk-ctl' }, [picker('Source system', 'walk-src', SRC, S.src), picker('Data platform', 'walk-plat', PLAT, S.plat), h('div', { cls: 'walk-run' }, [runBtn, badBtn])]),
    rail, panel, h('div', { cls: 'walk-foot' }, [status, resetBtn])]);

  function render() {
    var keep = document.activeElement && panel.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') : null;
    runBtn.textContent = S.running ? 'Running…' : 'Run the pipeline';
    runBtn.setAttribute('aria-disabled', S.running ? 'true' : 'false');
    badBtn.textContent = S.bad === 1 ? 'Fix it and run again' : 'Send a bad record';
    badBtn.setAttribute('data-do', S.bad === 1 ? 'fix' : 'bad');
    resetBtn.hidden = !S.bad;
    host.setAttribute('data-bad', S.bad);
    [].forEach.call(rail.querySelectorAll('button'), function (b, i) {
      var failed = i === 4 && S.bad === 1 && S.reached >= 4, done = i <= S.reached && !(S.running && i === S.stage);
      b.className = (failed ? 'fail ' : '') + (done ? 'done' : '');
      if (i === S.stage) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.querySelector('.st').textContent = failed ? ' (a check failed)' : (done ? ' (done)' : '');
    });
    rail.style.setProperty('--p', String(Math.max(0, Math.min(5, S.reached)) / 5));
    var t = sayFor(S.stage), sc = screenFor(S.stage);
    say.textContent = ''; screen.textContent = '';
    say.appendChild(h('p', { cls: 'walk-step', text: 'Stage ' + (S.stage + 1) + ' of 6' }));
    say.appendChild(h('h4', { text: t.title })); say.appendChild(h('p', { text: t.text }));
    say.appendChild(h('ul', null, t.facts.filter(Boolean).map(function (f) { return h('li', { text: f }); })));
    screen.appendChild(h('div', { cls: 'walk-bar' }, [h('span', { text: sc.bar[0] }), typeof sc.bar[1] === 'string' ? h('span', { text: sc.bar[1] }) : sc.bar[1]]));
    var body = h('div', { cls: 'walk-body' }, sc.body);
    screen.appendChild(body);
    if (body.scrollWidth > body.clientWidth + 1) { body.setAttribute('tabindex', '0'); body.setAttribute('role', 'region'); body.setAttribute('aria-label', sc.bar[0] + ', scrolls sideways'); }
    if (keep) { var again = panel.querySelector('[data-k="' + keep + '"]'); if (again) { try { again.focus({ preventScroll: true }); } catch (e) { again.focus(); } } }
  }
  function tell(text) { status.textContent = text; }
  function result() {
    var n = published().length;
    tell(S.bad === 1 ? 'Run finished with a failed check. Order 10486 is in quarantine; the other ' + n + ' orders are published.'
      : (S.bad === 2 ? 'Recovered. The corrected record passed every check: ' + n + ' orders published, and the totals match the source.' : 'Run complete. ' + changes().length + ' change records in, ' + n + ' orders published, 6 of 6 checks passed.'));
  }
  function stop() { clearTimeout(S.timer); S.running = false; }
  function reveal() {                                   // a run started from the controls: make sure the stages and the panel can be seen
    var r = rail.getBoundingClientRect(), p = panel.getBoundingClientRect(), vh = window.innerHeight || document.documentElement.clientHeight;
    if (r.top < 70 || p.bottom > vh + 40) { try { rail.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); } catch (e) { rail.scrollIntoView(true); } }
  }
  function run() {
    stop();
    var end = S.bad === 1 ? 4 : 5;
    if (reduce) { S.stage = end; S.reached = 5; render(); result(); return; }      // no travelling: show where the run ends
    S.running = true; S.stage = 0; S.reached = 0; render(); tell('Run started. Following the batch through the six stages.');
    (function next() {
      S.timer = setTimeout(function () {
        S.stage++; S.reached = S.stage;
        if (S.stage >= end) { S.running = false; S.reached = 5; render(); result(); return; }
        render(); next();
      }, 1500);
    })();
  }

  live.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('button') : null;
    if (!t || !live.contains(t)) return;
    var stage = t.getAttribute('data-stage'), act = t.getAttribute('data-do'), set = t.getAttribute('data-set');
    if (stage != null) { stop(); S.reached = 5; S.stage = +stage; render(); return; }
    if (set) { var kv = set.split(':'); S[kv[0]] = kv[1]; render(); return; }
    var inPanel = panel.contains(t);                    // a button inside the panel is rebuilt by the next render
    if (act === 'run') { if (!S.running) { run(); reveal(); } return; }
    if (act === 'bad') { S.bad = 1; run(); if (!inPanel) reveal(); }
    else if (act === 'fix') { S.bad = 2; run(); if (!inPanel) reveal(); }
    else if (act === 'dash') { stop(); S.reached = 5; S.stage = 5; render(); }
    else if (act === 'reset') { stop(); S.bad = 0; S.stage = 0; S.reached = 5; render(); tell('Back to a clean batch.'); return; }
    else return;
    if (inPanel) { try { rail.querySelector('[aria-current]').focus({ preventScroll: true }); } catch (e2) {} }   // the pressed button is gone: keep the keyboard's place on the current stage
  });
  live.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'walk-src') S.src = t.value; else if (t.name === 'walk-plat') S.plat = t.value; else return;
    render(); tell(SRC[S.src].name + ' to ' + PLAT[S.plat].name + '.');
  });

  var fallback = host.querySelector('.walk-static');
  if (fallback) fallback.hidden = true;
  host.appendChild(live);
  host.classList.add('is-live');
  render(); result();
})();
