import { Module } from '@nestjs/common';
import { CaptchaGuard } from '../chat/infrastructure/guards/captcha.guard';
import { LeadController } from './lead.controller';

@Module({
    controllers: [LeadController],
    providers: [CaptchaGuard],
})
export class LeadModule { }
