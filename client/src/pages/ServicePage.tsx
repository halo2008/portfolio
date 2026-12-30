import React, { useEffect } from 'react';
import { renderPreview } from '../components/WorkPreview';
import CookieConsent from '../components/CookieConsent';
import TrackerPhone from '../components/mockups/TrackerMockups';
import { TRACKER_MOCKUP } from '../components/mockups/trackerMockupData';
import type { Service } from '../data/services';
import { useLanguage } from '../LanguageContext';
import { trackPhone, withSource } from '../lib/attribution';
import { loadKit, ServiceLinks } from './HomePage';

export default function ServicePage({ service }: { service: Service }) {
    const { content: { name, contact } } = useLanguage();
    const source = withSource('/');
    const href = service.erp ? `${source}${source.includes('?') ? '&' : '?'}topic=erp#call` : `tel:${contact.phone.replaceAll(' ', '')}`;
    const action = service.erp ? 'Zapytaj o ERP' : `Zadzwoń ${contact.phone}`;
    useEffect(() => {
        document.documentElement.lang = 'pl';
        document.title = `${service.title} | ${name}`;
        loadKit();
    }, [service, name]);

    return <>
        <header className="nav">
            <div className="wrap nav__bar">
                <a className="skip-link" href="#top">Przejdź do treści</a>
                <a className="nav__logo" href={withSource('/')}><span className="mark mark--initial" aria-hidden="true">K</span>{name}</a>
                <a className="link" style={{ marginInlineStart: 'auto' }} href="#oferta">Usługi</a>
            </div>
        </header>
        <main id="top">
            <section className="hero hero--centred" data-enter="" aria-labelledby="hero-h">
                <div className="wrap"><div className="hero-text">
                    <div className="hero__c">
                        <h1 id="hero-h">{service.title}</h1>
                        <p className="hero__lead">{service.lead}</p>
                        <div className="btn-row">
                            <a className="btn btn--primary" href={href} onClick={service.erp ? undefined : () => trackPhone(service.title, 'hero')}>{action}</a>
                            <a className="btn btn--secondary" href="#projekt">Zobacz przykład</a>
                        </div>
                    </div>
                    <div className="hero__window ground-surface">
                        <div className="ly-piece preview__stage">
                            {renderPreview(service.preview, 'pl')}
                            {service.preview === 'crmApp' && (
                                <div className="service-calls"><TrackerPhone screen="calls" data={TRACKER_MOCKUP.pl} /></div>
                            )}
                        </div>
                    </div>
                </div></div>
            </section>
            <section className="section ground-surface" id="projekt" style={{ minHeight: '100svh' }} aria-labelledby="example-h">
                <div className="wrap grid grid--top">
                    <div className="span-5">
                        <h2 className="t-label" id="example-h">Przykład z projektu · {service.title}</h2>
                        <p className="mo-wh__text" data-moment="word-highlight">{service.example}</p>
                    </div>
                    <div className="faq span-6 start-7">
                        {service.faq.map(([question, answer]) => (
                            <div className="faq__item" key={question}><h3>{question}</h3><p>{answer}</p></div>
                        ))}
                        <div className="btn-row">
                            <a className="btn btn--primary" href={href} onClick={service.erp ? undefined : () => trackPhone(service.title, 'example')}>{action}</a>
                            {!service.erp && <a className="btn btn--secondary" href={withSource('/#call')}>Opisz projekt w formularzu</a>}
                        </div>
                        <a className="link" href={withSource(service.erp ? '/nakladka-subiekt-gt/' : '/#work')}>
                            {service.erp ? 'Sprawdź nakładkę na Subiekt GT' : 'Zobacz pozostałe realizacje'}
                        </a>
                    </div>
                </div>
            </section>
        </main>
        <footer className="footer ground-inverse" id="oferta">
            <div className="wrap">
                <ServiceLinks current={service.path} />
            </div>
        </footer>
        <CookieConsent />
    </>;
}
