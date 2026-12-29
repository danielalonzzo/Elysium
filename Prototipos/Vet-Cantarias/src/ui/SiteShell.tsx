'use client';
import {useEffect, useRef, useState} from 'react';
import {Menu, X, Phone, MapPin, Sun, Moon, Settings, MessageCircle, CalendarDays, ShieldCheck, Download, LockKeyhole, LayoutDashboard} from 'lucide-react';
import {BRAND, BRAND_SHORT, TAGLINE, COMPANY_LEGAL_NAME, TECHNICAL_DIRECTOR, DGAV_LICENSE, ADDRESS_STREET, ADDRESS_POSTAL, ADDRESS_CITY, FULL_ADDRESS, PHONE, PHONE_RAW, PHONE_LINES, EMAIL, WHATSAPP, url, getBusinessStatus, type BusinessStatus} from '../core/config';
import NovavetEmblem from './NovavetEmblem';

export default function SiteShell({children, en = false}: {children: React.ReactNode; en?: boolean}) {
  const [menu, setMenu] = useState(false);
  const [magic, setMagic] = useState(false);
  const [theme, setTheme] = useState('light');
  const [version] = useState(`ELYSIUM OS · ${BRAND_SHORT.toUpperCase()} 1.0 PT`);
  const [consent, setConsent] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('');
  const [bizStatus, setBizStatus] = useState<BusinessStatus>(() => getBusinessStatus());

  const settings = useRef<HTMLDialogElement>(null);
  const cookies = useRef<HTMLDialogElement>(null);
  const install = useRef<any>(null);

  const prefix = url(en ? '/en' : '');
  const home = url(en ? '/en' : '/');
  const other = url(en ? '/' : '/en');
  const t = (pt: string, english: string) => (en ? english : pt);

  useEffect(() => {
    const value = localStorage.getItem('theme_mode') === 'dark' ? 'dark' : 'light';
    setTheme(value);
    document.documentElement.dataset.theme = value;
    setConsent(!localStorage.getItem('ely-consent-v1'));
    const updateStatus = () => setBizStatus(getBusinessStatus());
    updateStatus();
    const statusInterval = setInterval(updateStatus, 30000);
    const timer = setTimeout(() => setReady(true), 450);

    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent, dialog: HTMLDialogElement) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[closedby="any"]')) {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
        dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
      }
    }

    return () => {
      clearTimeout(timer);
      clearInterval(statusInterval);
    };
  }, []);

  const nav = [
    ['/', 'Início', 'Home'],
    ['/#pilares', 'Especialidades', 'Specialties'],
    ['/servicios', 'Serviços & OMV', 'Services'],
    ['/orientador', 'Orientador', 'Symptom Guide'],
    ['/diagnostico', 'Diagnóstico', 'Check-up'],
    ['/#contacto', 'Contactos', 'Contact'],
  ];

  function changeTheme(mode: string) {
    setTheme(mode);
    document.documentElement.dataset.theme = mode;
    localStorage.setItem('theme_mode', mode);
  }

  function saveConsent() {
    setConsent(false);
    localStorage.setItem('ely-consent-v1', JSON.stringify({version: '1.0', timestamp: new Date().toISOString(), necessary: true}));
    cookies.current?.close();
  }

  return (
    <>
      <a className="skip-link" href="#main">
        {t('Saltar para o conteúdo', 'Skip to content')}
      </a>

      {!ready && (
        <div className="preloader" aria-label={`A carregar ${BRAND_SHORT}`}>
          <NovavetEmblem size={64} />
          <span style={{fontWeight: 800, letterSpacing: '-0.02em', marginTop: 12}}>
            {BRAND_SHORT} · <small style={{fontWeight: 500}}>{ADDRESS_CITY}</small>
          </span>
          <i />
        </div>
      )}

      <div className="topbar">
        <div className="topbar-left" style={{display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap'}}>
          <span
            className={`status-pill ${bizStatus.state}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '11px',
              fontWeight: 800,
              padding: '2px 9px',
              borderRadius: '99px',
              background: bizStatus.isOpen ? 'rgba(34, 197, 94, 0.16)' : 'rgba(234, 179, 8, 0.18)',
              color: bizStatus.isOpen ? '#15803d' : '#b45309',
            }}
          >
            <span style={{width: 7, height: 7, borderRadius: '50%', background: bizStatus.isOpen ? '#22c55e' : '#eab308'}} />
            {bizStatus.text}
          </span>
          <span style={{display: 'inline-flex', alignItems: 'center', gap: 4, opacity: 0.9}}>
            <MapPin size={12} /> {ADDRESS_STREET}, {ADDRESS_CITY} · DGAV {DGAV_LICENSE}
          </span>
        </div>

        <div className="topbar-right" style={{display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap'}}>
          {(PHONE_LINES || [{label: 'Telefone', display: PHONE, raw: PHONE_RAW}]).map((l: any, idx: number) => (
            <a key={idx} href={`tel:${l.raw}`} style={{display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, fontSize: '12px'}}>
              <Phone size={11} /> {l.display}
            </a>
          ))}
        </div>
      </div>

      <div className="header-wrap">
        <header className="header">
          <a className="brand" href={home} style={{display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none'}}>
            <NovavetEmblem size={38} />
            <span>
              <small style={{fontSize: '10px', letterSpacing: '0.12em', color: 'var(--teal)', fontWeight: 800}}>
                {ADDRESS_CITY.toUpperCase()} · DGAV {DGAV_LICENSE}
              </small>
              <strong style={{display: 'block', fontSize: '16px'}}>{BRAND}</strong>
            </span>
          </a>

          <nav className={menu ? 'nav open' : 'nav'} aria-label={t('Menu principal', 'Main navigation')}>
            {nav.map(([path, pt, english]) => (
              <a key={path} onClick={() => setMenu(false)} href={path === '/' ? home : prefix + path}>
                {t(pt, english)}
              </a>
            ))}
          </nav>

          <div className="header-actions" style={{display: 'flex', alignItems: 'center', gap: 8}}>
            <a className="language" href={other} aria-label={t('English version', 'Versão em Português')}>
              {en ? 'PT' : 'EN'}
            </a>
            <a className="button outline small" href={url('/portal')} style={{gap: 5}}>
              <LockKeyhole size={13} /> {t('Área Tutor', 'Client Portal')}
            </a>
            <a className="button outline small" href={url('/crm')} style={{gap: 5}}>
              <LayoutDashboard size={13} /> CRM
            </a>
            <a className="button small header-cta" href={url('/citas')} style={{gap: 6}}>
              <CalendarDays size={14} /> {t('Marcar Consulta', 'Book Visit')}
            </a>
            <button
              className="icon-button menu-button"
              aria-label={menu ? t('Fechar menu', 'Close menu') : t('Abrir menu', 'Open menu')}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </header>
      </div>

      {children}

      <footer className="footer">
        <div className="footer-top">
          <div>
            <span className="eyebrow" style={{color: 'var(--sage-glow)'}}>
              {BRAND_SHORT.toUpperCase()} · {ADDRESS_CITY.toUpperCase()}
            </span>
            <h2>{TAGLINE}</h2>
            <p style={{fontSize: '13.5px', color: '#c3d6cd', marginTop: 10, maxWidth: 440, lineHeight: 1.6}}>
              Direção Clínica: {TECHNICAL_DIRECTOR} · {FULL_ADDRESS}. Ecossistema digital com Agenda Online 24/7, Área Privada do Tutor e conformidade RGPD (Lei n.º 58/2019).
            </p>
          </div>

          <div>
            <h3>{t('Serviços Clínicos', 'Clinical Services')}</h3>
            <a href={prefix + '/servicios'}>{t('Consultas & Medicina Preventiva', 'Consultations & Prevention')}</a>
            <a href={prefix + '/servicios'}>{t('Cirurgia & Diagnóstico', 'Surgery & Diagnostics')}</a>
            <a href={prefix + '/orientador'}>{t('Orientador de Sintomas', 'Symptom Guide')}</a>
            <a href={prefix + '/diagnostico'}>{t('Diagnóstico de Cuidado', 'Care Check-up')}</a>
          </div>

          <div>
            <h3>{t('Plataforma Digital Elysium', 'Digital Platform')}</h3>
            <a href={url('/citas')}>{t('Agenda Online 24/7', 'Online Booking 24/7')}</a>
            <a href={url('/portal')}>{t('Área Reservada do Tutor (SIAC)', 'Tutor Private Area')}</a>
            <a href={url('/crm')}>{t('Acesso Equipa · CRM Clínico', 'Staff CRM Access')}</a>
            <a href="https://vetcall.ipb.pt" target="_blank" rel="noopener noreferrer">Urgências Rotativas Bragança (VetCall) ↗</a>
          </div>

          <div>
            <h3>{t('Morada & Contactos', 'Location & Contacts')}</h3>
            <span style={{color: '#e5f2eb', fontWeight: 700}}>{ADDRESS_STREET}</span>
            <span>{ADDRESS_POSTAL} {ADDRESS_CITY}</span>
            <a href={`tel:${PHONE_RAW}`} style={{color: '#fff', fontWeight: 800, marginTop: 6}}>{PHONE}</a>
            <a href={`mailto:${EMAIL}`} style={{color: 'var(--sage-glow)', marginTop: 6}}>{EMAIL}</a>
          </div>
        </div>

        <div
          style={{
            marginTop: 36,
            padding: '18px 22px',
            borderRadius: '14px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 16,
            fontSize: '11.5px',
            color: '#c4d7ce',
          }}
        >
          <div>
            <strong style={{display: 'block', color: '#fff'}}>{COMPANY_LEGAL_NAME}</strong>
            <span>{FULL_ADDRESS}</span>
          </div>
          <div>
            <strong style={{display: 'block', color: 'var(--sage-glow)'}}>Registo Oficial CAMV DGAV: {DGAV_LICENSE}</strong>
            <span>Direção Técnica: {TECHNICAL_DIRECTOR}</span>
          </div>
          <div>
            <strong style={{display: 'block', color: '#fff'}}>Proteção de Dados & Conformidade</strong>
            <span>RGPD (UE) 2016/679 · Lei n.º 58/2019 (CNPD) · Registo SIAC</span>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {BRAND_SHORT} · DGAV {DGAV_LICENSE}</span>
          <div>
            <a href={url('/privacidad')}>{t('Privacidade & RGPD', 'Privacy & GDPR')}</a>
            <button type="button" onClick={() => cookies.current?.showModal()}>{t('Cookies', 'Cookies')}</button>
          </div>
          <a href="https://elysiumdr.pt" target="_blank" rel="noopener noreferrer">
            Desenvolvido por Elysium λ
          </a>
        </div>

        <button type="button" className="version" onClick={() => settings.current?.showModal()}>
          <span className="status-dot" style={{background: bizStatus.isOpen ? '#22c55e' : '#eab308'}} />
          {version}
          <Settings size={12} />
        </button>
      </footer>

      <div className="magic-wrap">
        <div className="magic-dock">
          <a href={url('/citas')} aria-label="Marcar consulta">
            <CalendarDays size={19} />
          </a>
          <span />
          <button type="button" aria-label="Contacto rápido" aria-expanded={magic} onClick={() => setMagic(!magic)}>
            {magic ? <X size={20} /> : <MessageCircle size={20} />}
          </button>
          <span />
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
            <Phone size={18} />
          </a>
        </div>
        {magic && (
          <div className="magic-menu">
            <a href={`tel:${PHONE_RAW}`}>
              <Phone size={16} /> {PHONE}
            </a>
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={16} /> WhatsApp {BRAND_SHORT}
            </a>
            <a href={url('/portal')}>
              <LockKeyhole size={16} /> Área Privada do Tutor
            </a>
          </div>
        )}
      </div>

      {consent && (
        <aside className="cookie-banner" aria-label="Cookies">
          <ShieldCheck size={22} />
          <div>
            <strong>{t('Privacidade & Conformidade RGPD (Lei n.º 58/2019).', 'Privacy & GDPR Compliance.')}</strong>
            <p>{t('Utilizamos apenas armazenamento técnico essencial para preferências locais e agendamento clínico.', 'We only use essential technical storage for local preferences and clinical booking.')}</p>
          </div>
          <button type="button" onClick={() => cookies.current?.showModal()}>{t('Detalhes', 'Details')}</button>
          <button type="button" className="button small" onClick={saveConsent}>{t('Aceitar essenciais', 'Accept essential')}</button>
        </aside>
      )}

      <dialog ref={settings} closedby="any" className="modal" aria-labelledby="settings-title">
        <button type="button" className="modal-close icon-button" onClick={() => settings.current?.close()} aria-label="Fechar">
          <X />
        </button>
        <span className="eyebrow">{BRAND_SHORT.toUpperCase()} · SISTEMA</span>
        <h2 id="settings-title">{t('Preferências do Utilizador', 'User Preferences')}</h2>
        <div className="setting">
          <span>{t('Aspeto visual', 'Appearance')}</span>
          <button type="button" className="button outline small" onClick={() => changeTheme(theme === 'light' ? 'dark' : 'light')}>
            {theme === 'light' ? <Sun size={17} /> : <Moon size={17} />} {theme === 'light' ? 'Modo Claro' : 'Modo Escuro'}
          </button>
        </div>
        <div className="setting">
          <span>Fuso horário oficial</span>
          <strong>Europe/Lisbon ({ADDRESS_CITY}, PT)</strong>
        </div>
        <button
          type="button"
          className="button outline full"
          onClick={async () => {
            if (install.current) await install.current.prompt();
            else setMessage(`No navegador móvel, selecione «Adicionar ao ecrã principal» para instalar a PWA da ${BRAND_SHORT}.`);
          }}
        >
          <Download size={17} /> Instalar App {BRAND_SHORT} (PWA)
        </button>
        {message && <p role="status">{message}</p>}
      </dialog>

      <dialog ref={cookies} closedby="any" className="modal" aria-labelledby="cookies-title">
        <button type="button" className="modal-close icon-button" onClick={() => cookies.current?.close()} aria-label="Fechar">
          <X />
        </button>
        <h2 id="cookies-title">{t('Política de Cookies & RGPD', 'Cookies & GDPR Policy')}</h2>
        <p>Em cumprimento do Regulamento Geral sobre a Proteção de Dados (UE) 2016/679 e da Lei n.º 58/2019 (CNPD), este portal não utiliza cookies publicitários de terceiros.</p>
        <button type="button" className="button full" onClick={saveConsent}>{t('Guardar preferências', 'Save preferences')}</button>
      </dialog>
    </>
  );
}
