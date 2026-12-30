import { existsSync, readdirSync } from 'fs';
import { join, posix, sep } from 'path';
import { NextFunction, Request, Response } from 'express';

const OTHER_HANDLERS = /^\/(api|metrics|lab|admin|socket\.io)(\/|$)/;

export const staticNotFound = (root: string) => {
    const page = join(root, '404.html');
    const files = new Set(existsSync(page) ? readdirSync(root, { recursive: true }).map(file => `/${String(file).split(sep).join('/')}`) : []);

    return (req: Request, res: Response, next: NextFunction): void => {
        const isPageRequest = req.method === 'GET' || req.method === 'HEAD';
        const isKnownPage = !req.hostname.startsWith('api.') && (files.has(req.path) || files.has(posix.join(req.path, 'index.html')));
        if (!files.size || !isPageRequest || OTHER_HANDLERS.test(req.path) || isKnownPage) {
            next();
            return;
        }
        res.status(404).sendFile(page);
    };
};
