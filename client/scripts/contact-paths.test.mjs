import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

for (const [language, path, title] of [
    ['pl', 'index.html', 'Aplikacje i automatyzacja dla hurtowni i firm'],
    ['en', 'en/index.html', 'Apps and automation for wholesalers and businesses'],
]) {
    test(`Prerendered ${language} home separates direct enquiries from ERP`, () => {
        const html = readFileSync(new URL('../dist/' + path, import.meta.url), 'utf8');
        assert.ok(html.includes(`<title>${title} | Konrad Sędkowski</title>`));
        const audience = language === 'pl' ? 'hurtowni' : 'wholesalers';
        for (const tag of ['description', 'og:title', 'og:description', 'twitter:title', 'twitter:description']) {
            const meta = html.split('="' + tag + '"')[1].split('>')[0];
            assert.ok(meta.includes(audience), tag);
        }
        const graph = JSON.parse(html.split('<script type="application/ld+json">')[1].split('</script>')[0])['@graph'];
        assert.equal(graph.find(node => node['@type'] === 'ProfessionalService').name, title + ' | Konrad Sędkowski');
        assert.ok(html.split('class="hero__lead">')[1].split('.')[0].includes(audience));
        const hero = html.split('id="hero-h"')[1]?.split('</section>')[0] ?? '';
        assert.ok(hero.includes('href="tel:+48514541251"') && hero.includes('+48 514 541 251'));
        assert.match(hero, /href="#call"/);
        assert.match(hero, /href="#work"/);
        assert.doesNotMatch(hero, /ERP|letmework/i);
        assert.match(html.split('id="erp-h"')[1]?.split('</section>')[0] ?? '', /letmework\.ai/);
        const call = html.split('id="call-h"')[1]?.split('</section>')[0] ?? '';
        assert.match(call, /<input[^>]*type="tel"[^>]*name="phone"/);
        assert.ok(call.indexOf('</form>') > 0 && call.indexOf('</form>') < call.indexOf('class="steps"'));
        assert.doesNotMatch(call, /letmework|invoice|faktura/i);
        const topic = language === 'pl' ? 'Aplikacja na zamówienie' : 'Custom app';
        assert.ok(call.includes('>' + topic + '</option>'));
        const footer = html.split('id="contact"')[1];
        assert.match(footer, /tel:\+48514541251[\s\S]*mailto:konrad.sedkowski@letmework\.ai/);
        const partner = html.split('id="erp-h"')[1].split('</section>')[0];
        assert.match(partner, /8×[\s\S]*Ulamex[\s\S]*8 → 1[\s\S]*Marketstal/);
        assert.doesNotMatch(partner, /10 tys|10k/);
    });
}

test('Callback field accepts landlines and trailing spaces and rejects malformed numbers', () => {
    const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
    const pattern = html.match(/id="lead-phone"[^>]+pattern="([^"]+)"/)[1];
    const valid = new RegExp('^(?:' + pattern + ')$', 'v');
    for (const phone of ['(22) 123 45 67', '+48 (22) 123 45 67 ', '500-000-000  ', '123456789012345']) assert.match(phone, valid);
    for (const phone of ['(22) 1234', '(22) 12345678901234', '(22 123 45 67', '1234567a', '1234567\t', '1234567\n']) assert.doesNotMatch(phone, valid);
});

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
        if (path.endsWith('/automatyzacja-hurtowni/')) assert.doesNotMatch(html, /10 tys\.|1 mln/);
        titles.add(html.match(/<title>(.+?)<\/title>/)[1]);
    }
    assert.equal(titles.size, 8);
});

test('Phone and lead events require opt-in and contain no form values', () => {
    const source = readFileSync(new URL('../src/lib/attribution.ts', import.meta.url), 'utf8');
    const code = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
    for (const decision of [null, 'denied', 'granted']) {
        const events = [];
        const analytics = {};
        runInNewContext(code, {
            exports: analytics,
            localStorage: { getItem: key => key === 'analytics-consent' ? decision : null },
            window: { gtag: (...args) => events.push(structuredClone(args)) },
        });
        analytics.trackPhone('Integracje API', 'hero');
        analytics.trackLead();
        assert.deepEqual(events, decision === 'granted' ? [
            ['event', 'click_phone', { service: 'Integracje API', placement: 'hero' }],
            ['event', 'generate_lead', { lead_source: 'direct', lead_campaign: '' }],
        ] : []);
    }
});
