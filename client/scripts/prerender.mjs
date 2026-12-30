// Writes the rendered home page into dist/index.html (PL) and dist/en/index.html (EN), with the EN head.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const SITE = 'https://ks-infra.dev';
const ROOT = '<div id="root"></div>';
const { render, renderService, services, renderSubiekt, SUBIEKT_PAGE } = await import(pathToFileURL(resolve('dist-ssr/prerender.js')).href);

const swap = (html, from, to) => {
    if (html.split(from).length !== 2) throw new Error(`prerender: expected exactly one ${JSON.stringify(from.slice(0, 60))}`);
    return html.replace(from, () => to);
};

const template = readFileSync('dist/index.html', 'utf8');
const pl = swap(template, ROOT, `<div id="root"><div data-prerender>${render('pl')}</div></div>`);

const EN_TITLE = 'Apps and automation for wholesalers and businesses | Konrad Sędkowski';
const EN_DESC = 'I build web and mobile apps for wholesalers and other businesses. I automate workflows, integrate systems via APIs and implement AI. Explore my projects.';
let en = swap(template, ROOT, `<div id="root"><div data-prerender>${render('en')}</div></div>`);
en = swap(en, '<html lang="pl"', '<html lang="en"');
en = en.replace(/<title>[^<]*<\/title>/, `<title>${EN_TITLE}</title>`);
en = en.replace(/<script type="application\/ld\+json">(.*?)<\/script>/, (_, json) => {
    const schema = JSON.parse(json);
    const service = schema['@graph'].find(node => node['@type'] === 'ProfessionalService');
    service.name = EN_TITLE;
    service.url = SITE + '/en/';
    return `<script type="application/ld+json">${JSON.stringify(schema)}</script>`;
});
for (const [attr, name, value] of [
    ['name', 'description', EN_DESC],
    ['property', 'og:title', EN_TITLE],
    ['property', 'og:description', EN_DESC],
    ['property', 'og:url', `${SITE}/en/`],
    ['property', 'og:locale', 'en_GB'],
    ['name', 'twitter:title', EN_TITLE],
    ['name', 'twitter:description', EN_DESC]
]) {
    const pattern = new RegExp(`(<meta\\s+${attr}="${name}"\\s+content=")[^"]*(")`);
    if (!pattern.test(en)) throw new Error(`prerender: no meta ${name}`);
    en = en.replace(pattern, (_, a, b) => `${a}${value}${b}`);
}
en = swap(en, `<link rel="canonical" href="${SITE}/" />`, `<link rel="canonical" href="${SITE}/en/" />`);

function writePage(path, { title, description }, body, schema) {
    let html = swap(template, ROOT, `<div id="root"><div data-prerender>${body}</div></div>`);
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
    for (const [attr, name, value] of [
        ['name', 'description', description],
        ['property', 'og:title', title],
        ['property', 'og:description', description],
        ['property', 'og:url', `${SITE}${path}`],
        ['name', 'twitter:title', title],
        ['name', 'twitter:description', description]
    ]) {
        const pattern = new RegExp(`(<meta\\s+${attr}="${name}"\\s+content=")[^"]*(")`);
        if (!pattern.test(html)) throw new Error(`prerender: no meta ${name}`);
        html = html.replace(pattern, (_, a, b) => `${a}${value}${b}`);
    }
    html = swap(html, `<link rel="canonical" href="${SITE}/" />`, `<link rel="canonical" href="${SITE}${path}" />`);
    html = html.replace(/\s*<link rel="alternate" hreflang="[^"]+" href="[^"]+" \/>/g, '');
    if (schema) {
        html = html.replace('<script async src="https://www.googletagmanager.com/', '<script async data-analytics="https://www.googletagmanager.com/');
        html = html.replace('<script src="/assets/backgrounds/backgrounds.js"><\\/script>', '');
        html = swap(html, "gtag('config', 'G-0R94NJ3ZDK');", '');
        // Only ship styles for the preview actually rendered on this page.
        const phone = body.includes('class="trkm"');
        const unused = ['/mockups-erp.css', '/assets/diagrams/diagram.css', '/assets/ui/cards.css',
            '/assets/backgrounds/backgrounds.css', '/assets/icons/icon.css', '/mockups-tracker-case.css',
            ...(phone ? ['/mockups-case.css', '/assets/ui/window/fragment.css', '/assets/ui/base.css'] : ['/mockups-tracker.css'])];
        for (const href of unused) html = html.replace(`<link rel="stylesheet" href="${href}">`, '');
        const json = JSON.stringify(schema).replaceAll('<', '\\u003c');
        html = html.replace(/<script type="application\/ld\+json">.*?<\/script>/, () =>
            `<script type="application/ld+json">${json}</script>`);
    }
    mkdirSync(`dist${path}`, { recursive: true });
    writeFileSync(`dist${path}index.html`, html);
}

writePage(SUBIEKT_PAGE.path, SUBIEKT_PAGE.meta, renderSubiekt());
for (const service of services) {
    const { path, title: name, lead: description } = service;
    const provider = service.erp
        ? { '@type': 'Organization', name: 'letmework.ai sp. z o.o.', url: 'https://letmework.ai/' }
        : { '@type': 'Person', '@id': `${SITE}/#konrad`, name: 'Konrad Sędkowski', telephone: '+48514541251' };
    writePage(path, { title: `${name} | Konrad Sędkowski`, description }, renderService(service), {
        '@context': 'https://schema.org', '@type': 'Service', name, description, url: SITE + path, provider,
    });
}

writeFileSync('dist/index.html', pl);
mkdirSync('dist/en', { recursive: true });
writeFileSync('dist/en/index.html', en);
rmSync('dist-ssr', { recursive: true, force: true });
console.log(`prerender: dist/index.html ${pl.length} B, dist/en/index.html ${en.length} B`);
