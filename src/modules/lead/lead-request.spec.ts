import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { LeadRequestDto } from './lead.controller';

// The same options as the global pipe in main.ts: unknown fields are rejected.
const pipe = new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true });
const validate = (body: object) => pipe.transform(body, { type: 'body', metatype: LeadRequestDto });
const lead = { name: 'Jan Test', email: 'jan@example.com', message: 'Proszę o kontakt w sprawie analizy.' };

describe('LeadRequestDto', () => {
    it('accepts the source of the visit sent by the form', async () => {
        const body = { ...lead, source: 'tiktok', medium: 'video', campaign: 'film01', content: 'a', landing: '/nakladka-subiekt-gt/', referrer: 'www.tiktok.com' };

        await expect(validate(body)).resolves.toMatchObject(body);
    });

    it.each(['+48 500 000 000', '500-000-000', '123456789012345'])('accepts a callback number %s', async phone => {
        await expect(validate({ ...lead, phone })).resolves.toMatchObject({ phone });
    });

    it.each(['(22) 123 45 67', '500 000 000', '+48 (22) 123 45 67'])('accepts %s with trailing spaces', async phone => {
        await expect(validate({ ...lead, phone: phone + '  ' })).resolves.toMatchObject({ phone });
    });

    it('trims callback numbers up to 40 characters and rejects longer input', async () => {
        const phone = '(22) 123 45 67';
        await expect(validate({ ...lead, phone: phone.padEnd(40) })).resolves.toMatchObject({ phone });
        await expect(validate({ ...lead, phone: phone.padEnd(41) })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects 98,000 spaces followed by a letter in under 100 ms', async () => {
        const body = { ...lead, phone: ' '.repeat(98_000) + 'a' };
        const start = performance.now();
        await expect(validate(body)).rejects.toBeInstanceOf(BadRequestException);
        expect(performance.now() - start).toBeLessThan(100);
    });

    it.each(['(22) 1234', '(22) 12345678901234', '(22 123 45 67', '1234567\n', '1234567\t', '1234567\x00', '123', '1234567890123456', '1234567\n<!channel>', '500-000-abc', 500000000])('rejects an invalid phone %p', async phone => {
        await expect(validate({ ...lead, phone })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a source longer than 200 characters', async () => {
        await expect(validate({ ...lead, campaign: 'x'.repeat(201) })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('still rejects fields it does not know', async () => {
        await expect(validate({ ...lead, utm_source: 'tiktok' })).rejects.toBeInstanceOf(BadRequestException);
    });
});
