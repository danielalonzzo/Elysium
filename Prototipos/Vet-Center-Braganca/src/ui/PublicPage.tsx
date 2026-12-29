'use client';
import {useState, useEffect} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  HeartPulse,
  LayoutDashboard,
  LockKeyhole,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import SiteShell from './SiteShell';
import ContactForm from './ContactForm';
import NovavetEmblem from './NovavetEmblem';
import CareDiagnostic from './CareDiagnostic';
import SymptomGuide from './SymptomGuide';
import PetAgeCalculator from './PetAgeCalculator';
import MythQuiz from './MythQuiz';
import Reveal from './Reveal';
import {
  BRAND,
  BRAND_SHORT,
  TAGLINE,
  COMPANY_LEGAL_NAME,
  TECHNICAL_DIRECTOR,
  DGAV_LICENSE,
  ADDRESS_STREET,
  ADDRESS_POSTAL,
  ADDRESS_CITY,
  FULL_ADDRESS,
  GPS_LAT,
  GPS_LNG,
  MAP,
  MAP_EMBED,
  PHONE,
  PHONE_RAW,
  PHONE_LINES,
  EMAIL,
  WHATSAPP,
  ORIGIN,
  services,
  url,
  getBusinessStatus,
} from '../core/config';

export default function PublicPage({slug = '', en = false}: {slug?: string; en?: boolean}) {
  const t = (pt: string, english: string) => (en ? english : pt);
  const p = url(en ? '/en' : '');
  const home = !slug;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'VeterinaryCare',
    name: BRAND,
    legalName: COMPANY_LEGAL_NAME,
    url: ORIGIN,
    telephone: PHONE_RAW,
    email: EMAIL,
    address: {
      '@type': 'PostalAddress',
      streetAddress: ADDRESS_STREET,
      addressLocality: ADDRESS_CITY,
      postalCode: ADDRESS_POSTAL,
      addressRegion: 'Bragança',
      addressCountry: 'PT',
    },
    geo: {'@type': 'GeoCoordinates', latitude: GPS_LAT, longitude: GPS_LNG},
  };

  return (
    <SiteShell en={en}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(schema)}} />
      <main id="main">
        {home ? <Home t={t} p={p} en={en} /> : <SubPage slug={slug} t={t} p={p} en={en} />}
      </main>
    </SiteShell>
  );
}

function Home({t, p, en}: any) {
  const [status, setStatus] = useState(() => getBusinessStatus());
  useEffect(() => {
    const i = setInterval(() => setStatus(getBusinessStatus()), 30000);
    return () => clearInterval(i);
  }, []);

  return (
    <>
      <section className="novavet-hero">
        <div className="novavet-hero-container">
          <div className="novavet-hero-content">
            <div className="novavet-hero-badge-wrap">
              <span className="novavet-badge" suppressHydrationWarning>
                <span className="status-dot" style={{background: status.isOpen ? '#22c55e' : '#eab308'}} />
                {status.text}
              </span>
              <span className="novavet-badge-sub">DGAV {DGAV_LICENSE} · {TECHNICAL_DIRECTOR}</span>
            </div>

            <div className="novavet-title-lockup">
              <h1 className="novavet-main-title" style={{fontSize: 'clamp(38px, 5.4vw, 66px)'}}>
                {BRAND}
                <span className="novavet-signature">{TAGLINE.toLowerCase()}.</span>
              </h1>
            </div>

            <p className="novavet-hero-lead">
              {COMPANY_LEGAL_NAME} ({ADDRESS_STREET}, {ADDRESS_POSTAL} {ADDRESS_CITY}) sob direção clínica de <strong>{TECHNICAL_DIRECTOR}</strong>. Agendamento online 24/7 para consultas, cirurgia, banhos/tosquias, hotel animal, assistência pecuária e Área Privada do Tutor com conformidade RGPD (Lei n.º 58/2019).
            </p>

            <div className="vet3-lines-banner" aria-label="Linhas de contacto direto">
              {(PHONE_LINES || [{label: 'Linha Direta', display: PHONE, raw: PHONE_RAW}]).map((l: any, idx: number) => (
                <a key={idx} href={`tel:${l.raw}`} className="vet3-line-card">
                  <div>
                    <small>{l.label}</small>
                    <strong>{l.display}</strong>
                  </div>
                  <Phone size={18} color="var(--teal)" />
                </a>
              ))}
            </div>

            <div className="novavet-hero-actions" style={{marginTop: 24}}>
              <a className="button" href={url('/citas')}>
                <CalendarDays size={17} />
                {t('Marcar Consulta / Tosquia / Hotel', 'Book Appointment Online')}
              </a>
              <a className="button outline" href={url('/portal')}>
                <LockKeyhole size={17} />
                {t('Área Privada do Tutor (SIAC)', 'Tutor Private Portal')}
              </a>
              <a className="button outline" href={p + '/orientador'}>
                <HeartPulse size={17} />
                {t('Orientador de Sintomas', 'Symptom Triage')}
              </a>
              <a className="button outline" href={url('/crm')}>
                <LayoutDashboard size={17} />
                {t('Abrir CRM Clínico', 'Open Clinical CRM')}
              </a>
            </div>
          </div>

          <div className="novavet-hero-visual">
            <div className="novavet-showcase-frame" style={{padding: 28, background: 'linear-gradient(145deg, var(--teal), var(--green))', color: '#fff', borderRadius: 24}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18}}>
                <NovavetEmblem size={64} />
                <div>
                  <span style={{fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: 'var(--sage-glow)'}}>
                    REGISTO DGAV {DGAV_LICENSE}
                  </span>
                  <h2 style={{margin: '4px 0 0', fontSize: 22, color: '#fff'}}>{BRAND}</h2>
                  <small style={{color: '#cfe0d6'}}>{ADDRESS_STREET} · {ADDRESS_POSTAL} {ADDRESS_CITY}</small>
                </div>
              </div>

              {/* Widget do Serviço de Urgência Rotativo Médico-Veterinário de Bragança (VetCall) */}
              <div style={{display: 'grid', gap: 12, marginTop: 14}}>
                <div style={{padding: '14px 16px', borderRadius: 14, background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.16)'}}>
                  <strong style={{color: 'var(--sage-glow)', display: 'block', fontSize: 13}}>
                    Direção Clínica: {TECHNICAL_DIRECTOR}
                  </strong>
                  <p style={{margin: '4px 0 0', fontSize: 13, color: '#e3efe8'}}>
                    Atendimento personalizado, lembretes automáticos de vacinação/desparasitação e envio encriptado de relatórios e análises ao abrigo do RGPD.
                  </p>
                </div>
                <div style={{padding: '14px 16px', borderRadius: 14, background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.16)'}}>
                  <strong style={{color: 'var(--sage-glow)', display: 'block', fontSize: 13}}>
                    Serviço de Urgência Rotativo de Bragança (VetCall 24h)
                  </strong>
                  <p style={{margin: '4px 0 0', fontSize: 12.5, color: '#e3efe8'}}>
                    Articulação permanente com a rede médico-veterinária de urgências 24h/365d de Bragança (Prémio de Honra OMV 2024) e programa Cheque Veterinário OMV.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Reveal>
        <section className="section novavet-clinic-section" id="pilares">
          <div className="novavet-section-header">
            <span className="eyebrow">{BRAND.toUpperCase()} · BRAGANÇA</span>
            <h2>
              Cuidados clínicos completos
              <br />
              <span>e plataforma digital para tutores.</span>
            </h2>
            <p>{FULL_ADDRESS} · Direção Técnica: {TECHNICAL_DIRECTOR}</p>
          </div>

          <div className="novavet-clinic-grid">
            {services.map((srv: any) => (
              <div className="novavet-clinic-card" key={srv.id}>
                <span className="eyebrow" style={{color: 'var(--teal)', marginBottom: 8}}>{srv.tag}</span>
                <h3>{en ? srv.en : srv.name}</h3>
                <p>{en ? srv.english : srv.text}</p>
                <div style={{marginTop: 14}}>
                  <a className="text-link" href={url('/citas')}>
                    {t('Agendar este serviço', 'Book this service')} <ArrowRight size={15} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="section" id="ferramentas">
          <CareDiagnostic en={en} />
          <div style={{marginTop: 36}}>
            <SymptomGuide embedded en={en} />
          </div>
          <div style={{marginTop: 36}}>
            <PetAgeCalculator en={en} />
          </div>
          <div style={{marginTop: 36}}>
            <MythQuiz en={en} />
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="section novavet-contact-section" id="contacto">
          <div className="novavet-contact-grid">
            <div className="novavet-contact-info-col">
              <span className="eyebrow">CONTACTOS & LOCALIZAÇÃO EM BRAGANÇA</span>
              <h2>{BRAND}</h2>
              <div className="novavet-info-lines">
                <div className="novavet-info-line">
                  <MapPin className="novavet-info-icon" />
                  <div>
                    <strong>{ADDRESS_STREET}</strong>
                    <span>{ADDRESS_POSTAL} {ADDRESS_CITY}</span>
                  </div>
                </div>
                <div className="novavet-info-line">
                  <Phone className="novavet-info-icon" />
                  <div>
                    <strong>Contacto Telefónico</strong>
                    <a href={`tel:${PHONE_RAW}`} style={{fontWeight: 800, color: 'var(--teal)', fontSize: 17}}>{PHONE}</a>
                  </div>
                </div>
                <div className="novavet-info-line">
                  <Mail className="novavet-info-icon" />
                  <div>
                    <strong>Correio Eletrónico</strong>
                    <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
                  </div>
                </div>
                <div className="novavet-info-line">
                  <ShieldCheck className="novavet-info-icon" />
                  <div>
                    <strong>Registo Oficial DGAV & OMV</strong>
                    <span>{DGAV_LICENSE} · {TECHNICAL_DIRECTOR}</span>
                  </div>
                </div>
              </div>
              <div className="novavet-quick-action-btns">
                <a className="button" href={MAP} target="_blank" rel="noopener noreferrer">
                  <Navigation size={16} /> Abrir no Google Maps <ArrowUpRight size={14} />
                </a>
                <a className="button outline" href={WHATSAPP} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={16} /> WhatsApp Direto
                </a>
              </div>
            </div>

            <div className="novavet-contact-form-col">
              <div className="novavet-form-card">
                <div className="novavet-form-head">
                  <span className="eyebrow">PEDIDO ONLINE · {BRAND_SHORT.toUpperCase()}</span>
                  <h3>Envie o seu pedido de consulta, hotel ou tosquia</h3>
                  <p>A sua mensagem dá entrada diretamente no CRM de {BRAND_SHORT}.</p>
                </div>
                <ContactForm en={en} />
              </div>
            </div>
          </div>

          <div className="novavet-map-wrapper">
            <iframe
              src={MAP_EMBED}
              width="100%"
              height="360"
              style={{border: 0, borderRadius: '24px', display: 'block'}}
              loading="lazy"
              title={`Localização ${BRAND} em Bragança`}
            />
          </div>
        </section>
      </Reveal>
    </>
  );
}

function SubPage({slug, en}: any) {
  return (
    <div className="section novavet-static-page">
      <div className="page-hero">
        <span className="eyebrow">{BRAND.toUpperCase()} · DGAV {DGAV_LICENSE}</span>
        <h1>
          {slug === 'orientador'
            ? 'Orientador de Sintomas'
            : slug === 'diagnostico'
            ? 'Diagnóstico de Cuidado & Bem-Estar'
            : slug === 'servicios'
            ? 'Serviços Clínicos & Especialidades'
            : slug === 'privacidad'
            ? 'Privacidade, RGPD & Registo DGAV'
            : 'Contacto & Marcações em Bragança'}
        </h1>
      </div>

      {slug === 'orientador' ? (
        <SymptomGuide en={en} />
      ) : slug === 'diagnostico' ? (
        <>
          <CareDiagnostic en={en} />
          <PetAgeCalculator en={en} />
          <MythQuiz en={en} />
        </>
      ) : slug === 'servicios' ? (
        <div className="novavet-clinic-grid" style={{maxWidth: 1120, margin: '28px auto'}}>
          {services.map((srv: any) => (
            <div className="novavet-clinic-card" key={srv.id}>
              <span className="eyebrow">{srv.tag}</span>
              <h3>{srv.name}</h3>
              <p>{srv.text}</p>
              <a className="button small" href={url('/citas')} style={{marginTop: 12}}>
                Marcar Consulta <ArrowUpRight size={14} />
              </a>
            </div>
          ))}
        </div>
      ) : slug === 'privacidad' ? (
        <div className="legal" style={{maxWidth: 840, margin: '32px auto', lineHeight: 1.7}}>
          <h2>Informação Regulamentar & Proteção de Dados (Lei n.º 58/2019)</h2>
          <p><strong>Entidade:</strong> {COMPANY_LEGAL_NAME}</p>
          <p><strong>Direção Técnica:</strong> {TECHNICAL_DIRECTOR}</p>
          <p><strong>Registo Oficial DGAV:</strong> {DGAV_LICENSE}</p>
          <p><strong>Morada:</strong> {FULL_ADDRESS}</p>
          <p><strong>Contactos:</strong> {PHONE} | {EMAIL}</p>
          <p>Os dados pessoais e clínicos recolhidos destinam-se exclusivamente à prestação de cuidados médico-veterinários, registo SIAC e envio de lembretes sanitários autorizados pelo tutor, nos termos do RGPD (UE) 2016/679 e da Lei n.º 58/2019 (CNPD).</p>
        </div>
      ) : (
        <div style={{maxWidth: 860, margin: '32px auto'}}>
          <ContactForm en={en} />
        </div>
      )}
    </div>
  );
}
