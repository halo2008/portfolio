import { mkdirSync, mkdtempSync, writeFileSync } from 'fs';
import { AddressInfo } from 'net';
import { tmpdir } from 'os';
import { join } from 'path';
import * as express from 'express';
import { staticNotFound } from './static-not-found';

describe('staticNotFound', () => {
    const root = mkdtempSync(join(tmpdir(), 'static-'));
    mkdirSync(join(root, 'en'));
    ['index.html', '404.html', 'robots.txt', 'en/index.html'].forEach(file => writeFileSync(join(root, file), file));
    const app = express();
    app.use(staticNotFound(root));
    app.use((_req, res) => { res.send('next'); });
    const server = app.listen(0);
    const get = async (path: string, method = 'GET') => {
        const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, { method });
        return { status: res.status, body: await res.text() };
    };

    afterAll(() => { server.close(); });

    it.each(['/', '/?utm_source=x', '/en', '/en/', '/robots.txt', '/%65n/', '/lab', '/lab/', '/admin', '/api/internal/status', '/metrics'])('passes %s on', async (path) => {
        expect(await get(path)).toEqual({ status: 200, body: 'next' });
    });

    it.each(['/missing', '/lab/x', '/admin/x', '/uslugi/missing/', '/labs', '/%E0%A4%A', '/..%2f..%2fetc/passwd'])('answers %s with the 404 page', async (path) => {
        expect(await get(path)).toEqual({ status: 404, body: '404.html' });
    });

    it('does not serve a second copy of the site on the api host', () => {
        const res = { status: jest.fn().mockReturnThis(), sendFile: jest.fn() } as any;
        const next = jest.fn();
        const visit = (path: string) => staticNotFound(root)({ method: 'GET', hostname: 'api.ks-infra.dev', path } as any, res, next);
        ['/', '/en/', '/lab', '/admin'].forEach(visit);
        expect(res.status).toHaveBeenCalledTimes(4);
        expect(next).not.toHaveBeenCalled();
        visit('/api/internal/status');
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('leaves other methods alone', async () => {
        expect((await get('/missing', 'POST')).status).toBe(200);
    });
});
