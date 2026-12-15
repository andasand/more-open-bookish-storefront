import {mkdir,readFile,writeFile,cp} from 'node:fs/promises';
await mkdir('dist/static',{recursive:true});
await cp('static','dist/static',{recursive:true});
let html=await readFile('static/index.html','utf8');
html=html.replace('Learning store · test orders only','Private demo workspace · test orders only').replace('Synthetic accounts shared by anyone using this local demo.','Demo accounts belong to your browser’s private workspace. Use fictional details.').replace('Real accounts and records. Test orders, no charges.','A private demo for your browser. Test orders, no charges.');
await writeFile('dist/index.html',html);
// One self-contained module avoids a build dependency and serves Pages advanced mode.
let worker=await readFile('cloudflare/worker.mjs','utf8');
const catalog=await readFile('cloudflare/catalog.mjs','utf8');
worker=worker.replace("import { CATALOG } from './catalog.mjs';",catalog.replace('export const','const'));
await writeFile('dist/_worker.js',worker);
await writeFile('dist/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]},null,2));
await writeFile('dist/_headers',`/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: same-origin\n  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'\n`);
await mkdir('dist/docs',{recursive:true});
await writeFile('dist/docs/index.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Store API</title><link rel="stylesheet" href="/static/styles.css"><main class="inner-view"><p class="eyebrow">OPEN BOOK</p><h1>The store API</h1><p>This hosted edition uses Cloudflare Pages Functions and a D1 relational database. The repository also contains the original FastAPI implementation for local learning.</p><p>Each browser has an isolated demo workspace. Test orders collect no money and ship nothing.</p><ul><li>GET /api/products</li><li>POST /api/register and /api/token</li><li>GET and PATCH /api/me</li><li>GET and POST /api/orders</li><li>POST /api/orders/{id}/cancel</li><li>Staff: /api/admin/overview, /customers and /orders</li><li>Staff: /api/admin/customers/{id}/notes</li><li>Staff: /api/orders/{id}/status</li></ul><p><a class="primary-button" href="/">Back to the store</a></p></main></html>`);
console.log('Built dist: store, Pages API, isolated demo workspace and local artwork.');
