import React, { useRef, useState } from 'react';
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3';
import { useLanguage } from '../LanguageContext';
import { getAttribution, trackLead, trackPhone } from '../lib/attribution';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const CAPTCHA_TIMEOUT_MS = 10000;

const LeadForm: React.FC = () => {
  const { content, language } = useLanguage();
  const { form } = content.home.call;
  const phone = content.contact.phone;
  const { executeRecaptcha } = useGoogleReCaptcha();
  const statusRef = useRef<HTMLParagraphElement>(null);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);

  const say = (text: string, withPhone = false) => {
    const status = statusRef.current;
    if (!status) return;
    status.textContent = text;
    if (!withPhone) return;
    const link = document.createElement('a');
    link.className = 'link';
    link.href = `tel:${phone.replaceAll(' ', '')}`;
    link.textContent = phone;
    link.onclick = () => trackPhone(content.home.hero.title, 'form_error');
    status.append(' ', link);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    if (inFlight.current) return;
    const formElement = event.currentTarget;
    if (!formElement.checkValidity()) return;
    const data = new FormData(formElement);
    const service = String(data.get('service') || '');
    const attribution = getAttribution();
    inFlight.current = true;
    setSending(true);
    say(form.sending);

    try {
      const captcha = await Promise.race([
        Promise.resolve().then(() => executeRecaptcha?.('lead_submit')).catch(() => undefined),
        new Promise<undefined>(resolve => setTimeout(resolve, CAPTCHA_TIMEOUT_MS)),
      ]);
      const response = await fetch(`${API_BASE_URL}/lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.get('name'),
          email: data.get('email'),
          phone: String(data.get('phone') || '').replace(/ +$/, '') || undefined,
          message: data.get('message'),
          service: service || undefined,
          language,
          captcha,
          ...attribution,
        }),
      });
      if (!response.ok) throw new Error(`Lead request failed: ${response.status}`);

      trackLead();
      formElement.reset();
      say(form.sent);
    } catch {
      say(form.failed, true);
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  return (
    <form className="form" method="post" noValidate data-fix={form.fix} onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="lead-name">{form.name}</label>
        <input id="lead-name" name="name" type="text" autoComplete="name" required minLength={2} maxLength={100} aria-describedby="lead-name-error" />
        <p className="field__error" id="lead-name-error" hidden>{form.nameError}</p>
      </div>
      <div className="field">
        <label htmlFor="lead-email">{form.email}</label>
        <input id="lead-email" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={200} aria-describedby="lead-email-error" />
        <p className="field__error" id="lead-email-error" hidden>{form.emailError}</p>
      </div>
      <div className="field field--full">
        <label htmlFor="lead-phone">{form.phone}</label>
        <input id="lead-phone" type="tel" name="phone" autoComplete="tel"
          pattern="(?=(?:\D*\d){7,15} *$)(?:\+?\d|(?:\+\d{1,3} ?)?\(\d{2,3}\))(?:[ \-]?\d)+ *" aria-describedby="lead-phone-error" />
        <p className="field__error" id="lead-phone-error" hidden>{form.phoneError}</p>
      </div>
      <div className="field field--full">
        <label htmlFor="lead-service">{form.service}</label>
        <select id="lead-service" name="service" defaultValue="">
          <option value="">{form.serviceOther}</option>
          <option value={form.analysis}>{form.analysis}</option>
          <option value={form.app}>{form.app}</option>
          {content.home.services.items.map(item => (
            <option key={item.title} value={item.title}>{item.title}</option>
          ))}
          <option value={content.home.product.topic}>{content.home.product.topic}</option>
        </select>
      </div>
      <div className="field field--full">
        <label htmlFor="lead-message">{form.message}</label>
        <textarea id="lead-message" name="message" required minLength={10} maxLength={3000} rows={4} aria-describedby="lead-message-error" />
        <p className="field__error" id="lead-message-error" hidden>{form.messageError}</p>
      </div>
      <div className="btn-row">
        <button className="btn btn--primary" type="submit" aria-busy={sending || undefined} disabled={sending}>{content.home.hero.primary}</button>
      </div>
      <p className="form__status" role="status" data-form-status ref={statusRef} />
      <p className="t-small muted">{form.privacy}</p>
    </form>
  );
};

export default LeadForm;
