import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

for (const [language, path, title] of [
    ['pl', 'index.html', 'Automatyzacja i aplikacje dla hurtowni'],
    ['en', 'en/index.html', 'Automation and apps for wholesalers'],
]) {
    test(`Prerendered ${language} home separates direct enquiries from ERP`, () => {
        const html = readFileSync(new URL('../dist/' + path, import.meta.url), 'utf8');
        assert.ok(html.includes(`<title>${title} | Konrad Sędkowski</title>`));
        const hero = html.split('id="hero-h"')[1]?.split('</section>')[0] ?? '';
        assert.ok(hero.includes('href="tel:+48514541251"') && hero.includes('+48 514 541 251'));
        assert.ok(/href="#call"[^>]*>[^<]*ERP/.test(hero));
        const call = html.split('id="call-h"')[1]?.split('</section>')[0] ?? '';
        assert.ok(call.includes('letmework.ai') && call.includes('<form'));
    });
}

test('All eight service pages are linked, indexed and prerendered', () => {
    const read = path => readFileSync(new URL('../dist/' + path, import.meta.url), 'utf8');
    const sitemap = read('sitemap.xml');
    const home = read('index.html');
    const paths = [...sitemap.matchAll(/<loc>https:\/\/ks-infra\.dev(\/uslugi\/[^/]+\/)<\/loc>/g)].map(match => match[1]);
    assert.equal(new Set(paths).size, 8);
    const titles = new Set();
    for (const path of paths) {
        const html = read(path.slice(1) + 'index.html');
        const url = 'https://ks-infra.dev' + path;
        assert.ok(home.includes(`href="${path}"`), path);
        assert.ok(html.includes(`rel="canonical" href="${url}"`));
        assert.ok(html.includes(`property="og:url" content="${url}"`));
        const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
        assert.ok(html.includes('data-analytics="https://www.googletagmanager.com/'));
        assert.ok(!html.includes("gtag('config'") && !html.includes('src="https://www.googletagmanager.com/'));
        assert.equal(schema.url, url);
        assert.equal(schema['@type'], 'Service');
        assert.ok(html.includes(`>${schema.name}</h1>`));
        assert.ok(html.includes(path.includes('/integracje-erp/') ? '/?topic=erp#call' : 'href="tel:+48514541251"'));
        titles.add(html.match(/<title>(.+?)<\/title>/)[1]);
    }
    assert.equal(titles.size, 8);
});
