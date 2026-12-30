import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { verifyCaptcha } from './verify-captcha';

@Injectable()
export class CaptchaGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = request.body.captcha;

    if (!token && process.env.NODE_ENV === 'production') {
       throw new HttpException('Captcha missing', HttpStatus.FORBIDDEN);
    }

    if (!(await verifyCaptcha(token))) {
      throw new HttpException('Bot detected', HttpStatus.FORBIDDEN);
    }

    return true;
  }
}