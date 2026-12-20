#!/usr/bin/env node
// Static checks for a part site (no browser needed).
//
// Usage: node check_site.js <part folder> [--pages chapters/ch004-s1.html ...] [--json]
//
// Checks every HTML page (or only --pages):
//   html      tags balanced, viewport meta has viewport-fit=cover, theme-color meta present
//   links     local src/href files exist, #anchors exist (same page and other pages), duplicate ids
//   offline   no external scripts, styles, fonts or images (links to sources are fine)
//   review    flashcard/quiz JSON parses, answer indexes valid, minimum counts on section pages
//   learning  section pages have objectives, big ideas, a reveal per 1,500 words and a widget per
//             3,000 words of the page (at least one of each)
//   corrections every .beyond block is data-kind="correction" with a source link (rules/corrections.md)
//   ids       book tables/figures use id="table-N-M" / id="fig-N-M"
//   js        `node --check` on every script under assets/js
// Exit 1 when anything fails. With --json the last line is {"problems":[{file,msg}], "totals":{}}.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const args = process.argv.slice(2);
const site = path.resolve(args[0] || '.');
const asJson = args.includes('--json');
const pi = args.indexOf('--pages');
const only = pi >= 0 ? args.slice(pi + 1).filter((a) => !a.startsWith('--')) : null;

const MIN = { flashcards: 12, quiz: 6 };          // per section page (see rules/learning.md)
const PER = { reveal: 1500, widget: 3000 };       // one per this many words of the page, at least one
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const problems = [];
const totals = { pages: 0, flashcards: 0, quiz: 0, widgets: 0, corrections: 0 };
const report = (file, msg) => problems.push({ file: path.relative(site, file).replace(/\\/g, '/'), msg });

function listHtml() {
  if (only) return only.map((p) => path.resolve(site, p));
  const out = [];
  if (fs.existsSync(path.join(site, 'index.html'))) out.push(path.join(site, 'index.html'));
  for (const d of ['chapters']) {
    const dir = path.join(site, d);
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.endsWith('.html') && !f.startsWith('_')) out.push(path.join(dir, f));
  }
  return out;
}

function stripScripts(html) {
  return html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, (m) => m.replace(/[^\n]/g, ' '));
}

function checkBalance(file, html) {
  // drop comments and attribute values (attributes such as data-q may legitimately hold markup)
  const body = stripScripts(html).replace(/<!--[\s\S]*?-->/g, '').replace(/="[^"]*"/g, '=""');
  const stack = [];
  for (const m of body.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)) {
    const [, close, tagRaw, , selfClose] = m;
    const tag = tagRaw.toLowerCase();
    if (VOID.has(tag) || selfClose) continue;
    if (!close) { stack.push(tag); continue; }
    if (['p', 'li', 'td', 'th', 'tr', 'option', 'dt', 'dd'].includes(tag) && stack.lastIndexOf(tag) < 0) continue;
    while (stack.length && stack[stack.length - 1] !== tag && ['p', 'li', 'td', 'th', 'tr', 'option', 'dt', 'dd', 'thead', 'tbody'].includes(stack[stack.length - 1])) stack.pop();
    if (stack[stack.length - 1] === tag) stack.pop();
    else { report(file, `unbalanced </${tag}> (open: ${stack.slice(-3).join(' > ') || 'none'})`); return; }
  }
  const left = stack.filter((t) => !['p', 'li', 'td', 'th', 'tr', 'option', 'html', 'body', 'head', 'tbody', 'thead', 'dt', 'dd'].includes(t));
  if (left.length) report(file, `unclosed tags: ${left.slice(-5).join(', ')}`);
}

const idCache = new Map();
function idsOf(file) {
  if (!idCache.has(file)) {
    const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    idCache.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
}

for (const file of listHtml()) {
  if (!fs.existsSync(file)) { report(file, 'file does not exist'); continue; }
  const html = fs.readFileSync(file, 'utf8');
  const dir = path.dirname(file);
  const isSection = /chapters[\\/]ch\d{3}-s\d+\.html$/.test(file);
  totals.pages++;

  checkBalance(file, html);
  const vp = html.match(/<meta[^>]+name="viewport"[^>]*>/i);
  if (!vp || !/viewport-fit=cover/.test(vp[0])) report(file, 'viewport meta must include viewport-fit=cover');
  if (!/<meta[^>]+name="theme-color"/i.test(html)) report(file, 'missing <meta name="theme-color">');

  // ids and anchors
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dups = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
  if (dups.length) report(file, `duplicate ids: ${dups.join(', ')}`);
  for (const m of html.matchAll(/\s(?:src|href)="([^"]*)"/g)) {
    const v = m[1];
    if (!v || /^(mailto:|tel:|javascript:|data:)/.test(v)) continue;
    if (/^https?:/.test(v)) continue;
    if (v.includes('{{')) continue;      // template placeholder, filled by assemble_site.py (lint_text.py flags leftovers)
    const [p, hash] = v.split('#');
    const target = p ? path.resolve(dir, p.split('?')[0]) : file;
    if (p && !fs.existsSync(target)) { report(file, `missing file ${p}`); continue; }
    if (hash && hash !== 'top' && target.endsWith('.html') && !idsOf(target).has(hash)) report(file, `anchor ${v} has no target`);
  }
  // offline: no external resources
  for (const m of html.matchAll(/<(script|img|link|iframe|video|audio|source)\b[^>]*\s(?:src|href)="(https?:[^"]+)"/gi)) {
    if (m[1].toLowerCase() === 'link' && !/rel="(?:stylesheet|preload|icon|modulepreload)"/i.test(m[0])) continue;
    report(file, `external resource ${m[2]} (the site must work offline)`);
  }
  if (/@import\s+url\(["']?https?:/i.test(html)) report(file, 'external @import in a style block');

  // review data
  let cards = 0, quiz = 0;
  for (const m of html.matchAll(/<script type="application\/json" class="(\w+)"[^>]*>([\s\S]*?)<\/script>/g)) {
    let data;
    try { data = JSON.parse(m[2]); } catch (e) { report(file, `invalid ${m[1]} JSON: ${e.message}`); continue; }
    if (!Array.isArray(data)) { report(file, `${m[1]} JSON must be an array`); continue; }
    if (m[1] === 'flashcards') { cards += data.length; data.forEach((c, i) => { if (!c.q || !c.a) report(file, `flashcard ${i + 1} needs q and a`); }); }
    if (m[1] === 'quiz') {
      quiz += data.length;
      data.forEach((q, i) => {
        if (!Array.isArray(q.options) || q.options.length < 3) report(file, `quiz item ${i + 1} needs 3+ options`);
        else if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)) report(file, `quiz item ${i + 1} has an invalid answer index`);
        if (!q.explain) report(file, `quiz item ${i + 1} has no explanation`);
      });
      const pos = new Set(data.map((q) => q.answer));
      if (data.length >= 6 && pos.size < 3) report(file, 'quiz answers sit in too few positions; vary them');
    }
  }
  totals.flashcards += cards; totals.quiz += quiz;
  const visible = stripScripts(html);
  const widgets = (visible.match(/class="widget\b/g) || []).length;
  totals.widgets += widgets;
  if (isSection) {
    if (cards < MIN.flashcards) report(file, `only ${cards} flashcards (minimum ${MIN.flashcards})`);
    if (quiz < MIN.quiz) report(file, `only ${quiz} quiz questions (minimum ${MIN.quiz})`);
    if (!/class="objectives\b/.test(visible)) report(file, 'no objectives list (.objectives)');
    if (!/class="tldr\b/.test(visible)) report(file, 'no big-ideas box (.tldr)');
    const left = [...new Set([...html.matchAll(/\{\{([A-Z_]+)[^}]*\}\}/g)].map((m) => m[1]))];
    if (left.length) report(file, `template placeholders left: ${left.join(', ')}`);
    // page words: the hero and the book's content, not the review section
    const body = visible.split(/<section\b[^>]*class="review\b/)[0].replace(/<[^>]+>/g, ' ');
    const words = (body.match(/[A-Za-z0-9À-ɏ]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;
    const reveals = (visible.match(/class="reveal\b/g) || []).length;
    const needW = Math.max(1, Math.floor(words / PER.widget));
    const needR = Math.max(1, Math.floor(words / PER.reveal));
    if (widgets < needW) report(file, `only ${widgets} interactive widget(s) (.widget) for ${words} words; at least ${needW} (one per ${PER.widget} words): the page must be a course, not the book`);
    if (reveals < needR) report(file, `only ${reveals} think-then-reveal prompt(s) (.reveal) for ${words} words; at least ${needR} (one per ${PER.reveal} words)`);
    for (const m of visible.matchAll(/<(table|figure|div|section)\b[^>]*\sid="(table|fig)(\d+)[-_.](\d+)"/g)) {
      report(file, `use id="${m[2]}-${m[3]}-${m[4]}" for book ${m[2] === 'fig' ? 'figures' : 'tables'}`);
    }
  }

  // corrections: <… class="beyond" data-kind="correction" [data-date="YYYY-MM"]> … <a class="source" href="https://…">
  const re = /<(aside|div|span|p|li|section)\b([^>]*\bclass="[^"]*\bbeyond\b[^"]*"[^>]*)>/g;
  for (const m of visible.matchAll(re)) {
    totals.corrections++;
    const tag = m[1];
    const start = m.index + m[0].length;
    // find the matching close tag
    let depth = 1, i = start, end = visible.length;
    const tagRe = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
    tagRe.lastIndex = start;
    let t;
    while ((t = tagRe.exec(visible))) { depth += t[1] ? -1 : 1; if (depth === 0) { end = t.index; break; } i = tagRe.lastIndex; }
    const inner = visible.slice(start, end);
    const kind = (m[2].match(/data-kind="([^"]+)"/) || [])[1];
    const label = inner.replace(/<[^>]+>/g, ' ').slice(0, 60).trim();
    if (kind !== 'correction') report(file, `.beyond block must be data-kind="correction" (only confirmed corrections come from outside the book, rules/corrections.md): "${label}"`);
    if (!/<a\b[^>]*class="[^"]*\bsource\b[^"]*"[^>]*href="https?:\/\/[^"\s]+\.[^"\s]+"/.test(inner)) report(file, `.beyond block has no well-formed source link (a.source): "${label}"`);
    const date = (m[2].match(/data-date="([^"]*)"/) || [])[1];
    if (date !== undefined && !/^\d{4}(-\d{2})?$/.test(date)) report(file, `correction data-date must be "YYYY" or "YYYY-MM": "${label}"`);
  }
}

// scripts
const jsDir = path.join(site, 'assets', 'js');
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
for (const f of walk(jsDir).filter((f) => f.endsWith('.js'))) {
  if (only && !only.some((p) => f.includes(path.basename(p, '.html')))) continue;
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { report(f, 'syntax error: ' + String(e.stderr || e.message).split('\n').slice(0, 4).join(' ')); }
}

for (const p of problems) console.log(`${p.file}: ${p.msg}`);
console.log(`${totals.pages} pages, ${totals.flashcards} flashcards, ${totals.quiz} quiz questions, ${totals.widgets} widgets, ${totals.corrections} corrections, ${problems.length} problem(s)`);
if (asJson) console.log(JSON.stringify({ problems, totals }));
process.exit(problems.length ? 1 : 0);
