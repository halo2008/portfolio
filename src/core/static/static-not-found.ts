import { existsSync, readdirSync } from 'fs';
import { join, posix, sep } from 'path';
import { NextFunction, Request, Response } from 'express';

const BACKEND = /^\/(api|metrics|socket\.io)(\/|$)/;
const APP_PAGE = /^\/(lab|admin)\/?$/;

const decodePath = (path: string): string => {
    try {
        return decodeURIComponent(path);
    } catch {
        return '';
    }
};

export const staticNotFound = (root: string) => {
    const page = join(root, '404.html');
    const files = new Set(existsSync(page) ? readdirSync(root, { recursive: true }).map(file => `/${String(file).split(sep).join('/')}`) : []);

    return (req: Request, res: Response, next: NextFunction): void => {
        const isPageRequest = req.method === 'GET' || req.method === 'HEAD';
        const path = decodePath(req.path);
        const isKnownPage = !req.hostname.startsWith('api.')
            && (APP_PAGE.test(path) || files.has(path) || files.has(posix.join(path, 'index.html')));
        if (!files.size || !isPageRequest || BACKEND.test(req.path) || isKnownPage) {
            next();
            return;
        }
        res.status(404).sendFile(page);
    };
};
