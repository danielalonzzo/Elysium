'use client';
import {useState, useEffect} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Clock3,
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
  COMPANY_LEGAL_NAME,
  TECHNICAL_DIRECTOR,
  DGAV_LICENSE,
  FULL_ADDRESS,
  GPS_LAT,
  GPS_LNG,
  MAP_EMBED,
  PHONE,
  PHONE_RAW,
  EMAIL,
  WHATSAPP,
  ORIGIN,
  SEDES,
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
    department: SEDES.map((s) => ({
      '@type': 'VeterinaryCare',
      name: `${BRAND} · ${s.name}`,
      telephone: PHONE_RAW,
      address: {'@type': 'PostalAddress', streetAddress: s.address, addressCountry: 'PT'},
    })),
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
              <span className="novavet-badge-sub">CAMV DGAV {DGAV_LICENSE} · Rede Esterilização AMTQT</span>
            </div>

            <div className="novavet-title-lockup">
              <h1 className="novavet-main-title" style={{fontSize: 'clamp(38px, 5.4vw, 66px)'}}>
                Dr. Jorge Façanha
                <span className="novavet-signature">três concelhos, um mesmo rigor clínico.</span>
              </h1>
            </div>

            <p className="novavet-hero-lead">
              {t(
                'Rede médico-veterinária sob direção clínica do Dr. Jorge Eduardo Claudino Façanha com consultórios em Vila Flor (Rua do Hospital, 12) e Carrazeda de Ansiães (Rua Tenente Aviador Melo Rodrigues, 85), e protocolos ativos de esterilização em Torre de Moncorvo e na Terra Quente Transmontana.',
                'Veterinary network directed by Dr. Jorge Eduardo Claudino Façanha with clinics in Vila Flor and Carrazeda de Ansiães, plus municipal neutering protocols in Torre de Moncorvo.'
              )}
            </p>

            <div className="novavet-metrics-grid">
              <div className="novavet-metric-card">
                <strong>02 Consultórios</strong>
                <span>Vila Flor & Carrazeda de Ansiães</span>
              </div>
              <div className="novavet-metric-card">
                <strong>03 Municípios</strong>
                <span>Cobertura clínica e protocolos AMTQT</span>
              </div>
              <div className="novavet-metric-card">
                <strong>{DGAV_LICENSE}</strong>
                <span>Registo Oficial CAMV DGAV</span>
              </div>
              <div className="novavet-metric-card">
                <strong>Ficha Única</strong>
                <span>Histórico partilhado entre sedes</span>
              </div>
            </div>

            <div className="novavet-hero-actions">
              <a className="button" href={url('/citas')}>
                <CalendarDays size={17} />
                {t('Escolher Sede & Marcar Consulta', 'Choose Clinic & Book Visit')}
              </a>
              <a className="button outline" href="#sedes">
                <Building2 size={17} />
                {t('Ver Horários por Concelho', 'See Hours by Municipality')}
              </a>
              <a className="button outline" href={url('/portal')}>
                <LockKeyhole size={17} />
                {t('Área do Tutor', 'Tutor Portal')}
              </a>
              <a className="button outline" href={url('/crm')}>
                <LayoutDashboard size={17} />
                {t('CRM Multi-Sede', 'Multi-Clinic CRM')}
              </a>
            </div>
          </div>

          <div className="novavet-hero-visual">
            <div className="novavet-showcase-frame" style={{padding: 28, background: 'linear-gradient(145deg, #163247, #0e2231)', color: '#fff', borderRadius: 24}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18}}>
                <NovavetEmblem size={64} />
                <div>
                  <span style={{fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: '#e0b84a'}}>DIREÇÃO CLÍNICA · DGAV {DGAV_LICENSE}</span>
                  <h2 style={{margin: '4px 0 0', fontSize: 22, color: '#fff'}}>{TECHNICAL_DIRECTOR}</h2>
                  <small style={{color: '#c7d6e2'}}>Médico Veterinário · Vila Flor, Carrazeda & Moncorvo</small>
                </div>
              </div>

              <div style={{display: 'grid', gap: 12}}>
                {SEDES.map((s, idx) => (
                  <div key={s.id} style={{padding: '13px 16px', borderRadius: 14, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.14)'}}>
                    <strong style={{color: '#e0b84a', display: 'block', fontSize: 12.5}}>0{idx + 1} · {s.name}</strong>
                    <div style={{fontSize: 12.5, color: '#e6eef5', marginTop: 3}}>{s.address}</div>
                    <small style={{color: '#adc2d1', display: 'block', marginTop: 3}}>{s.hours}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ÍNDICE DE SEDES (INSPIRADO EM VET-VILLALOBOS) */}
      <Reveal>
        <section className="section" id="sedes">
          <div className="novavet-section-header">
            <span className="eyebrow">REDE CLÍNICA MULTI-CONCELHO</span>
            <h2>
              Consulte onde atendemos em cada dia
              <br />
              <span>e agende sem interromper cirurgias.</span>
            </h2>
            <p>
              Para garantir que o Dr. Jorge Façanha dedica total atenção a cada paciente em consulta ou bloco operatório, a agenda online mostra em tempo real as vagas disponíveis em Vila Flor e em Carrazeda de Ansiães.
            </p>
          </div>

          <div className="facanha-sedes-grid">
            {SEDES.map((s, i) => (
              <article className="facanha-sede-card" id={`sede-${s.id}`} key={s.id}>
                <span className="facanha-sede-num">UNIDADE 0{i + 1} · {s.id.toUpperCase()}</span>
                <h3 style={{margin: 0, fontSize: 21}}>{s.name}</h3>
                <p style={{margin: 0, fontSize: 13.5, display: 'flex', gap: 8, alignItems: 'flex-start'}}>
                  <MapPin size={16} style={{flexShrink: 0, marginTop: 2, color: '#1d3f58'}} />
                  <span>{s.address}</span>
                </p>
                <p style={{margin: 0, fontSize: 13.5, display: 'flex', gap: 8, alignItems: 'flex-start'}}>
                  <Clock3 size={16} style={{flexShrink: 0, marginTop: 2, color: '#c59428'}} />
                  <span>{en ? s.enHours : s.hours}</span>
                </p>
                <div style={{display: 'flex', gap: 10, marginTop: 'auto', paddingTop: 12, flexWrap: 'wrap'}}>
                  <a className="button small" href={url('/citas')}>
                    <CalendarDays size={14} /> Marcar nesta unidade
                  </a>
                  <a className="button outline small" href={s.map} target="_blank" rel="noopener noreferrer">
                    <Navigation size={14} /> Mapa GPS ↗
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      </Reveal>

      {/* SERVIÇOS & PROTOCOLOS MUNICIPAIS */}
      <Reveal>
        <section className="section novavet-clinic-section" id="consultorio">
          <div className="novavet-section-header">
            <span className="eyebrow">SERVIÇOS MÉDICO-VETERINÁRIOS & PROTOCOLOS AMTQT</span>
            <h2>
              Medicina preventiva, cirurgia de esterilização
              <br />
              <span>e avaliações sanitárias DGAV.</span>
            </h2>
          </div>

          <div className="novavet-clinic-grid">
            {services.map((srv) => (
              <div className="novavet-clinic-card" key={srv.id}>
                <span className="eyebrow" style={{color: '#1d3f58', marginBottom: 8}}>{srv.tag}</span>
                <h3>{en ? srv.en : srv.name}</h3>
                <p>{en ? srv.english : srv.text}</p>
                <div style={{marginTop: 14}}>
                  <a className="text-link" href={url('/citas')}>
                    Escolher unidade e agendar <ArrowRight size={15} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      </Reveal>

      {/* FERRAMENTAS DE APOIO AO TUTOR */}
      <Reveal>
        <section className="section" id="ferramentas">
          <CareDiagnostic en={en} />
          <div style={{marginTop: 36}}>
            <SymptomGuide embedded en={en} />
          </div>
          <div style={{marginTop: 36}}>
            <PetAgeCalculator en={en} />
          </div>
        </section>
      </Reveal>

      {/* CONTACTOS & MAPA */}
      <Reveal>
        <section className="section novavet-contact-section" id="contacto">
          <div className="novavet-contact-grid">
            <div className="novavet-contact-info-col">
              <span className="eyebrow">CONTACTO UNIFICADO MULTI-SEDE</span>
              <h2>
                Fale connosco ou agende
                <br />
                <span>em Vila Flor e Carrazeda de Ansiães.</span>
              </h2>
              <div className="novavet-info-lines">
                {SEDES.map((s) => (
                  <div className="novavet-info-line" key={s.id}>
                    <MapPin className="novavet-info-icon" />
                    <div>
                      <strong>{s.name}</strong>
                      <span>{s.address}</span>
                      <small>{s.hours}</small>
                    </div>
                  </div>
                ))}
                <div className="novavet-info-line">
                  <Phone className="novavet-info-icon" />
                  <div>
                    <strong>Linha Direta Dr. Jorge Façanha</strong>
                    <a href={`tel:${PHONE_RAW}`} style={{fontWeight: 800, fontSize: 17}}>{PHONE}</a>
                  </div>
                </div>
                <div className="novavet-info-line">
                  <Mail className="novavet-info-icon" />
                  <div>
                    <strong>E-mail</strong>
                    <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
                  </div>
                </div>
              </div>
            </div>

            <div className="novavet-contact-form-col">
              <div className="novavet-form-card">
                <div className="novavet-form-head">
                  <span className="eyebrow">PEDIDO DE MARCAÇÃO OU ESCLARECIMENTO</span>
                  <h3>Envie a sua mensagem indicando o seu concelho</h3>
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
              title="Localização Centro Veterinário Dr. Jorge Façanha em Vila Flor"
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
        <span className="eyebrow">CENTRO VETERINÁRIO DR. JORGE FAÇANHA · DGAV {DGAV_LICENSE}</span>
        <h1>
          {slug === 'orientador'
            ? 'Orientador de Sintomas'
            : slug === 'diagnostico'
            ? 'Diagnóstico de Cuidado'
            : slug === 'servicios'
            ? 'Serviços & Protocolos Municipais (Vila Flor, Carrazeda e Moncorvo)'
            : slug === 'privacidad'
            ? 'Privacidade, RGPD & Registo DGAV'
            : 'Contactos & Unidades'}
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
      ) : slug === 'privacidad' ? (
        <div className="legal" style={{maxWidth: 840, margin: '32px auto', lineHeight: 1.7}}>
          <h2>{COMPANY_LEGAL_NAME}</h2>
          <p><strong>Diretor Clínico:</strong> {TECHNICAL_DIRECTOR}</p>
          <p><strong>Registo Oficial DGAV:</strong> {DGAV_LICENSE}</p>
          <p><strong>Unidades:</strong> {FULL_ADDRESS}</p>
          <p>Tratamento de dados clínicos e fiscais em estrita conformidade com o RGPD e a Lei n.º 58/2019 (CNPD).</p>
        </div>
      ) : (
        <div style={{maxWidth: 860, margin: '32px auto'}}>
          <ContactForm en={en} />
        </div>
      )}
    </div>
  );
}
