'use client';
import {useEffect, useRef, useState} from 'react';
import {Menu, X, Phone, MapPin, Sun, Moon, Settings, MessageCircle, CalendarDays, ShieldCheck, Download, LockKeyhole, LayoutDashboard, Building2} from 'lucide-react';
import {BRAND_SHORT, COMPANY_LEGAL_NAME, DGAV_LICENSE, FULL_ADDRESS, PHONE, PHONE_RAW, EMAIL, WHATSAPP, SEDES, url, getBusinessStatus, type BusinessStatus} from '../core/config';
import NovavetEmblem from './NovavetEmblem';

export default function SiteShell({children, en = false}: {children: React.ReactNode; en?: boolean}) {
  const [menu, setMenu] = useState(false);
  const [magic, setMagic] = useState(false);
  const [theme, setTheme] = useState('light');
  const [version] = useState('ELYSIUM OS · FAÇANHA MULTI-SEDE 1.0 PT');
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
    ['/#sedes', 'Unidades (3 Concelhos)', 'Clinics'],
    ['/servicios', 'Serviços & AMTQT', 'Services'],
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
        <div className="preloader" aria-label="A carregar Centro Veterinário Dr. Jorge Façanha">
          <NovavetEmblem size={64} />
          <span style={{fontWeight: 800, letterSpacing: '-0.02em', marginTop: 12}}>
            {BRAND_SHORT} · <small style={{fontWeight: 500}}>Vila Flor & Carrazeda de Ansiães</small>
          </span>
          <i />
        </div>
      )}

      {/* Barra Superior de Rede Multi-Concelho (Inspirada em Vet-Villalobos) */}
      <div className="topbar">
        <div className="topbar-left" style={{display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap'}}>
          <span
            className="status-pill"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '11px',
              fontWeight: 800,
              padding: '2px 9px',
              borderRadius: '99px',
              background: bizStatus.isOpen ? 'rgba(34, 197, 94, 0.16)' : 'rgba(224, 184, 74, 0.2)',
              color: bizStatus.isOpen ? '#15803d' : '#9a6b00',
            }}
          >
            <span style={{width: 7, height: 7, borderRadius: '50%', background: bizStatus.isOpen ? '#22c55e' : '#eab308'}} />
            {bizStatus.text}
          </span>
          {SEDES.map((s, i) => (
            <a key={s.id} href={`#sede-${s.id}`} style={{display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600}}>
              <Building2 size={11} /> 0{i + 1} · {s.name.split(' (')[0]}
            </a>
          ))}
        </div>

        <div className="topbar-right" style={{display: 'flex', alignItems: 'center', gap: 14}}>
          <a href={`tel:${PHONE_RAW}`} style={{display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 800}}>
            <Phone size={12} /> {PHONE}
          </a>
        </div>
      </div>

      <div className="header-wrap">
        <header className="header">
          <a className="brand" href={home} style={{display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none'}}>
            <NovavetEmblem size={40} />
            <span>
              <small style={{fontSize: '10px', letterSpacing: '0.12em', color: '#c59428', fontWeight: 800}}>VILA FLOR · CARRAZEDA · MONCORVO</small>
              <strong style={{display: 'block', fontSize: '16px'}}>Centro Veterinário Dr. Jorge Façanha</strong>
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
            <a className="language" href={other}>{en ? 'PT' : 'EN'}</a>
            <a className="button outline small" href={url('/portal')} style={{gap: 5}}>
              <LockKeyhole size={13} /> {t('Área Tutor', 'Portal')}
            </a>
            <a className="button outline small" href={url('/crm')} style={{gap: 5}}>
              <LayoutDashboard size={13} /> CRM
            </a>
            <a className="button small header-cta" href={url('/citas')} style={{gap: 6}}>
              <CalendarDays size={14} /> {t('Escolher Sede & Marcar', 'Choose Clinic & Book')}
            </a>
            <button
              className="icon-button menu-button"
              aria-label={menu ? 'Fechar menu' : 'Abrir menu'}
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
              REDE MULTI-SEDE NO SUL DO DISTRITO DE BRAGANÇA
            </span>
            <h2>{t('Duas sedes físicas e protocolos municipais sob uma mesma direção clínica.', 'Two clinics and municipal protocols under one clinical direction.')}</h2>
            <p style={{fontSize: '13.5px', color: '#c3d6cd', marginTop: 10, maxWidth: 440, lineHeight: 1.6}}>
              O Dr. Jorge Eduardo Claudino Façanha assegura cobertura médico-veterinária em Vila Flor, Carrazeda de Ansiães e Torre de Moncorvo com agenda unificada e fichas clínicas partilhadas.
            </p>
          </div>

          <div>
            <h3>As Nossas Unidades</h3>
            {SEDES.map((s) => (
              <a key={s.id} href={`#sede-${s.id}`}>
                {s.name}
              </a>
            ))}
          </div>

          <div>
            <h3>Plataforma Digital</h3>
            <a href={url('/citas')}>Agenda Multi-Sede (Vila Flor / Carrazeda)</a>
            <a href={url('/portal')}>Área Reservada do Tutor</a>
            <a href={url('/crm')}>CRM Unificado Multi-Sede</a>
            <a href={prefix + '/orientador'}>Orientador de Sintomas</a>
            <a href={prefix + '/diagnostico'}>Diagnóstico de Cuidado</a>
          </div>

          <div>
            <h3>Contacto Centralizado</h3>
            <a href={`tel:${PHONE_RAW}`} style={{color: '#fff', fontWeight: 800}}>{PHONE}</a>
            <a href={`mailto:${EMAIL}`} style={{color: 'var(--sage-glow)', marginTop: 4}}>{EMAIL}</a>
            <span style={{marginTop: 8, fontSize: 12, color: '#9db0a7'}}>Registo Oficial DGAV: {DGAV_LICENSE}</span>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {COMPANY_LEGAL_NAME} · DGAV {DGAV_LICENSE}</span>
          <div>
            <a href={url('/privacidad')}>Privacidade & RGPD</a>
            <button type="button" onClick={() => cookies.current?.showModal()}>Cookies</button>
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

      <dialog ref={settings} closedby="any" className="modal" aria-labelledby="facanha-settings-title">
        <button type="button" className="modal-close icon-button" onClick={() => settings.current?.close()} aria-label="Fechar"><X /></button>
        <span className="eyebrow">DR. JORGE FAÇANHA · SISTEMA</span>
        <h2 id="facanha-settings-title">Preferências do Utilizador</h2>
        <div className="setting">
          <span>Aspeto visual</span>
          <button type="button" className="button outline small" onClick={() => changeTheme(theme === 'light' ? 'dark' : 'light')}>
            {theme === 'light' ? <Sun size={17} /> : <Moon size={17} />} {theme === 'light' ? 'Modo Claro' : 'Modo Escuro'}
          </button>
        </div>
        <button
          type="button"
          className="button outline full"
          onClick={async () => {
            if (install.current) await install.current.prompt();
            else setMessage('No navegador móvel, escolha «Adicionar ao ecrã principal» para instalar a App Multi-Sede.');
          }}
        >
          <Download size={17} /> Instalar App Multi-Sede
        </button>
        {message && <p role="status">{message}</p>}
      </dialog>

      <dialog ref={cookies} closedby="any" className="modal" aria-labelledby="facanha-cookies-title">
        <button type="button" className="modal-close icon-button" onClick={() => cookies.current?.close()} aria-label="Fechar"><X /></button>
        <h2 id="facanha-cookies-title">Privacidade & RGPD (Lei n.º 58/2019)</h2>
        <p>Ficha clínica unificada entre Vila Flor e Carrazeda de Ansiães com proteção de dados em conformidade com a CNPD.</p>
        <button type="button" className="button full" onClick={saveConsent}>Guardar preferências</button>
      </dialog>
    </>
  );
}
