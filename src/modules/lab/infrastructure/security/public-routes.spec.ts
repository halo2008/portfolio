import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR, NestFactory } from '@nestjs/core';
import { INestApplication } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { LeadController } from '../../../lead/lead.controller';
import { SlackService } from '../../../slack/slack.service';
import { IdentityCleanupService } from '../../application/services/identity-cleanup.service';
import { ScheduledCleanupController } from '../delivery/scheduled-cleanup.controller';
import { SecurityInterceptor } from './security.interceptor';

const postMessage = jest.fn().mockResolvedValue(true);
const cleanupExpiredUsers = jest.fn().mockResolvedValue({ processed: 0, succeeded: 0, failed: 0, errors: [] });

@Module({
    controllers: [LeadController, ScheduledCleanupController],
    providers: [
        { provide: APP_INTERCEPTOR, useClass: SecurityInterceptor },
        { provide: SlackService, useValue: { postMessage } },
        { provide: IdentityCleanupService, useValue: { cleanupExpiredUsers } },
        { provide: HttpService, useValue: {} },
    ],
})
class TestModule { }

describe('routes without a login', () => {
    const originalEnv = process.env;
    let app: INestApplication;
    const post = async (path: string, headers = {}, body = {}) =>
        (await fetch(`${await app.getUrl()}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })).status;

    beforeAll(async () => {
        process.env = { ...originalEnv, NODE_ENV: 'test', CLOUD_SCHEDULER_SECRET: 'expected' };
        delete process.env.RECAPTCHA_SECRET_KEY;
        app = await NestFactory.create(TestModule, { logger: false });
        app.setGlobalPrefix('api');
        await app.listen(0, '127.0.0.1');
    });
    afterAll(async () => {
        await app.close();
        process.env = originalEnv;
    });

    it('delivers an enquiry from the contact form', async () => {
        expect(await post('/api/lead', {}, { name: 'Jan', email: 'jan@example.com', message: 'Dzień dobry, proszę o kontakt' })).toBe(202);
        expect(postMessage).toHaveBeenCalledTimes(1);
    });

    it('runs the scheduled cleanup only with the right secret', async () => {
        expect(await post('/api/scheduler/cleanup', { 'x-cloud-scheduler-secret': 'mismatch' })).toBe(403);
        expect(cleanupExpiredUsers).not.toHaveBeenCalled();
        expect(await post('/api/scheduler/cleanup', { 'x-cloud-scheduler-secret': 'expected' })).toBe(201);
        expect(cleanupExpiredUsers).toHaveBeenCalledTimes(1);
    });
});
