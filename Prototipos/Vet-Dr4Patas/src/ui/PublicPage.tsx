'use client';
import {useState, useEffect} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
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
import {CLINIC_PROFILES, ORIGIN, services, url} from '../core/config';

export default function PublicPage({slug = '', en = false}: {slug?: string; en?: boolean}) {
  const [activeClinic, setActiveClinic] = useState<'dr4patas' | 'mogadouro'>('dr4patas');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('clinica') === 'mogadouro') setActiveClinic('mogadouro');
  }, []);

  const prof = CLINIC_PROFILES[activeClinic];
  const t = (pt: string, english: string) => (en ? english : pt);
  const p = url(en ? '/en' : '');
  const home = !slug;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'VeterinaryCare',
    name: prof.brandName,
    url: ORIGIN,
    telephone: prof.phoneRaw,
    email: prof.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: prof.street,
      addressLocality: prof.city,
      addressRegion: 'Bragança',
      addressCountry: 'PT',
    },
  };

  return (
    <SiteShell en={en} activeClinic={activeClinic} onSelectClinic={setActiveClinic}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(schema)}} />
      <main id="main">
        {home ? (
          <Home prof={prof} activeClinic={activeClinic} setActiveClinic={setActiveClinic} t={t} p={p} en={en} />
        ) : (
          <SubPage slug={slug} prof={prof} en={en} />
        )}
      </main>
    </SiteShell>
  );
}

function Home({prof, activeClinic, setActiveClinic, t, p, en}: any) {
  return (
    <>
      <section className="novavet-hero">
        <div className="novavet-hero-container">
          <div className="novavet-hero-content">
            <div className="novavet-hero-badge-wrap">
              <span className="novavet-badge">
                <span className="status-dot" style={{background: '#22c55e'}} />
                {prof.city.toUpperCase()} · {prof.dgav}
              </span>
              <span className="novavet-badge-sub">{prof.director}</span>
            </div>

            <div className="novavet-title-lockup">
              <h1 className="novavet-main-title" style={{fontSize: 'clamp(36px, 5vw, 62px)'}}>
                {prof.shortName}
                <span className="novavet-signature">
                  {activeClinic === 'dr4patas'
                    ? 'urgências 24h, fisioterapia, exóticos e pet hotel em Mirandela.'
                    : 'diagnóstico raio-x, laboratório próprio, cirurgia e estética em Mogadouro.'}
                </span>
              </h1>
            </div>

            <p className="novavet-hero-lead">{prof.lead}</p>

            <div className="novavet-hero-actions">
              <a className="button" href={url('/citas')}>
                <CalendarDays size={17} />
                {activeClinic === 'dr4patas' ? 'Marcar Consulta / Reservar Hotel' : 'Marcar Consulta / Raio-X / Tosquia'}
              </a>
              <a className="button outline" href={url(`/portal?clinica=${activeClinic}`)}>
                <LockKeyhole size={17} />
                Portal do Tutor (Packs & Sessões)
              </a>
              <a className="button outline" href={url(`/crm?clinica=${activeClinic}`)}>
                <LayoutDashboard size={17} />
                Abrir CRM ({prof.shortName})
              </a>
              <a className="button outline" href={`tel:${prof.phoneRaw}`}>
                <Phone size={17} />
                {prof.phone}
              </a>
            </div>
          </div>

          <div className="novavet-hero-visual">
            <div className="novavet-showcase-frame" style={{padding: 28, background: 'linear-gradient(145deg, #1e293b, #0f172a)', color: '#fff', borderRadius: 24}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18}}>
                <NovavetEmblem size={64} label={activeClinic === 'mogadouro' ? 'MG' : '4P'} />
                <div>
                  <span style={{fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: '#fda4af'}}>{prof.dgav}</span>
                  <h2 style={{margin: '4px 0 0', fontSize: 22, color: '#fff'}}>{prof.brandName}</h2>
                  <small style={{color: '#cbd5e1'}}>{prof.street} · {prof.postal}</small>
                </div>
              </div>

              <div style={{display: 'grid', gap: 12}}>
                <div style={{padding: '14px 16px', borderRadius: 14, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)'}}>
                  <strong style={{color: '#fda4af', display: 'block', fontSize: 13}}>
                    {activeClinic === 'dr4patas' ? 'Pacotes de Fisioterapia, Pet Hotel & Dog Walking' : 'Raio-X Digital, Análises Clínicas & Correo Corporativo RGPD'}
                  </strong>
                  <p style={{margin: '4px 0 0', fontSize: 12.5, color: '#e2e8f0'}}>
                    {activeClinic === 'dr4patas'
                      ? 'Gestão automática de pacotes de 5/10 sessões de reabilitação, controlo de ocupação do Pet Hotel e validação de pagamentos MB WAY.'
                      : 'Evolução de site informativo para PWA com Agenda Online, lembretes automáticos e migração de soniaborges@hotmail.com para correio corporativo RGPD.'}
                  </p>
                </div>
                <div style={{padding: '14px 16px', borderRadius: 14, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)'}}>
                  <strong style={{color: '#fda4af', display: 'block', fontSize: 13}}>Alternar Clínica em Demonstração</strong>
                  <div style={{display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap'}}>
                    <button
                      type="button"
                      onClick={() => setActiveClinic('dr4patas')}
                      className="button small"
                      style={{minHeight: 36, padding: '0 14px', opacity: activeClinic === 'dr4patas' ? 1 : 0.65}}
                    >
                      Dr. 4 Patas (Mirandela)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveClinic('mogadouro')}
                      className="button small"
                      style={{minHeight: 36, padding: '0 14px', opacity: activeClinic === 'mogadouro' ? 1 : 0.65}}
                    >
                      Consultório de Mogadouro
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PACOTES DE SESSÕES, REABILITAÇÃO, HOTEL & DIAGNÓSTICO */}
      <Reveal>
        <section className="section" id="pacotes">
          <div className="novavet-section-header">
            <span className="eyebrow">UPGRADE FUNCIONAL ELYSIUM · PORTAL DO TUTOR + CRM</span>
            <h2>
              Mais do que um site informativo:
              <br />
              <span>pacotes de sessões, reservas de hotel e CRM clínico.</span>
            </h2>
          </div>

          <div className="novavet-clinic-grid">
            {services.map((srv) => (
              <div className="novavet-clinic-card" key={srv.id}>
                <span className="eyebrow" style={{color: '#7c1d34'}}>{srv.tag}</span>
                <h3>{srv.name}</h3>
                <p>{srv.text}</p>
                <a className="text-link" href={url(`/portal?clinica=${activeClinic}`)} style={{marginTop: 12}}>
                  Gerir no Portal do Tutor <ArrowRight size={15} />
                </a>
              </div>
            ))}
          </div>
        </section>
      </Reveal>

      {/* FERRAMENTAS INTERATIVAS DE TRIAGEM 24H */}
      <Reveal>
        <section className="section">
          <SymptomGuide embedded en={en} />
          <div style={{marginTop: 36}}>
            <CareDiagnostic en={en} />
          </div>
          <div style={{marginTop: 36}}>
            <PetAgeCalculator en={en} />
          </div>
        </section>
      </Reveal>

      {/* CONTACTO & MAPA */}
      <Reveal>
        <section className="section novavet-contact-section" id="contacto">
          <div className="novavet-contact-grid">
            <div className="novavet-contact-info-col">
              <span className="eyebrow">CONTACTOS & LOCALIZAÇÃO · {prof.city.toUpperCase()}</span>
              <h2>{prof.brandName}</h2>
              <div className="novavet-info-lines">
                <div className="novavet-info-line">
                  <MapPin className="novavet-info-icon" />
                  <div>
                    <strong>{prof.street}</strong>
                    <span>{prof.postal}</span>
                  </div>
                </div>
                <div className="novavet-info-line">
                  <Clock3 className="novavet-info-icon" />
                  <div>
                    <strong>Horário & Atendimento</strong>
                    <span>{prof.hours}</span>
                  </div>
                </div>
                <div className="novavet-info-line">
                  <Phone className="novavet-info-icon" />
                  <div>
                    <strong>Linha Direta / Urgências</strong>
                    <a href={`tel:${prof.phoneRaw}`} style={{fontWeight: 800, fontSize: 17}}>{prof.phone}</a>
                  </div>
                </div>
                <div className="novavet-info-line">
                  <Mail className="novavet-info-icon" />
                  <div>
                    <strong>Correio Eletrónico</strong>
                    <a href={`mailto:${prof.email}`}>{prof.email}</a>
                  </div>
                </div>
              </div>
              <div className="novavet-quick-action-btns">
                <a className="button" href={prof.map} target="_blank" rel="noopener noreferrer">
                  <Navigation size={16} /> Como Chegar (GPS) <ArrowUpRight size={14} />
                </a>
                <a className="button outline" href={prof.whatsapp} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={16} /> WhatsApp
                </a>
              </div>
            </div>

            <div className="novavet-contact-form-col">
              <div className="novavet-form-card">
                <div className="novavet-form-head">
                  <span className="eyebrow">PEDIDO DE CONSULTA, FISIOTERAPIA OU HOTEL</span>
                  <h3>Envie a sua mensagem direta à equipa clínica</h3>
                </div>
                <ContactForm en={en} />
              </div>
            </div>
          </div>

          <div className="novavet-map-wrapper">
            <iframe
              src={`https://maps.google.com/maps?q=${prof.lat},${prof.lng}&hl=pt&z=15&output=embed`}
              width="100%"
              height="360"
              style={{border: 0, borderRadius: '24px', display: 'block'}}
              loading="lazy"
              title={`Localização ${prof.brandName}`}
            />
          </div>
        </section>
      </Reveal>
    </>
  );
}

function SubPage({slug, prof, en}: any) {
  return (
    <div className="section novavet-static-page">
      <div className="page-hero">
        <span className="eyebrow">{prof.brandName.toUpperCase()}</span>
        <h1>
          {slug === 'orientador'
            ? 'Orientador de Sintomas 24h'
            : slug === 'diagnostico'
            ? 'Diagnóstico de Cuidado'
            : slug === 'servicios'
            ? `Serviços e Especialidades em ${prof.city}`
            : slug === 'privacidad'
            ? 'Privacidade, RGPD & Registo DGAV'
            : `Contacto em ${prof.city}`}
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
          <h2>{prof.brandName}</h2>
          <p><strong>Direção Clínica:</strong> {prof.director}</p>
          <p><strong>Morada:</strong> {prof.street}, {prof.postal}</p>
          <p>Proteção de dados em conformidade com o RGPD (UE) 2016/679 e a Lei n.º 58/2019 (CNPD).</p>
        </div>
      ) : (
        <div style={{maxWidth: 860, margin: '32px auto'}}>
          <ContactForm en={en} />
        </div>
      )}
    </div>
  );
}
