'use client';
import {useEffect, useRef, useState} from 'react';
import {Menu, X, Phone, MapPin, Sun, Moon, Settings, CalendarDays, ShieldCheck, Download, LockKeyhole, LayoutDashboard, Building2} from 'lucide-react';
import {CLINIC_PROFILES, url, getBusinessStatus, type BusinessStatus} from '../core/config';
import NovavetEmblem from './NovavetEmblem';

export default function SiteShell({
  children,
  en = false,
  activeClinic = 'macedo',
  onSelectClinic,
}: {
  children: React.ReactNode;
  en?: boolean;
  activeClinic?: 'macedo' | 'alfavet';
  onSelectClinic?: (id: 'macedo' | 'alfavet') => void;
}) {
  const [menu, setMenu] = useState(false);
  const [theme, setTheme] = useState('light');
  const [version] = useState('ELYSIUM OS · MACEDO & ALFAVET 1.0 PT');
  const [consent, setConsent] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('');
  const [bizStatus] = useState<BusinessStatus>(() => getBusinessStatus());

  const settings = useRef<HTMLDialogElement>(null);
  const cookies = useRef<HTMLDialogElement>(null);
  const install = useRef<any>(null);

  const prof = CLINIC_PROFILES[activeClinic] || CLINIC_PROFILES.macedo;
  const prefix = url(en ? '/en' : '');
  const home = url(en ? '/en' : '/');
  const other = url(en ? '/' : '/en');
  const t = (pt: string, english: string) => (en ? english : pt);

  useEffect(() => {
    const value = localStorage.getItem('theme_mode') === 'dark' ? 'dark' : 'light';
    setTheme(value);
    document.documentElement.dataset.theme = value;
    setConsent(!localStorage.getItem('ely-consent-v1'));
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

    return () => clearTimeout(timer);
  }, []);

  const nav = [
    ['/', 'Início', 'Home'],
    ['/#unidades', 'Macedo & Alfândega', 'Clinics'],
    ['/servicios', 'Serviços', 'Services'],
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
        <div className="preloader" aria-label={prof.brandName}>
          <NovavetEmblem size={64} label={activeClinic === 'alfavet' ? 'AF' : 'NM'} />
          <span style={{fontWeight: 800, marginTop: 12}}>
            {prof.shortName} · <small>{prof.city}</small>
          </span>
          <i />
        </div>
      )}

      {/* Topbar com Seletor Direto entre Dr. Nuno Morais (Macedo) e Alfavet (Alfândega da Fé) */}
      <div className="topbar">
        <div className="topbar-left" style={{display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap'}}>
          <span style={{fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase'}}>
            Alternar Clínica em Demonstração:
          </span>
          <div className="clinic-switcher-bar" role="group" aria-label="Selecionar clínica">
            <button
              type="button"
              className={`clinic-switcher-btn ${activeClinic === 'macedo' ? 'active' : ''}`}
              onClick={() => onSelectClinic?.('macedo')}
            >
              <Building2 size={12} style={{verticalAlign: 'middle', marginRight: 4}} />
              Dr. Nuno Morais (Macedo de Cavaleiros)
            </button>
            <button
              type="button"
              className={`clinic-switcher-btn ${activeClinic === 'alfavet' ? 'active' : ''}`}
              onClick={() => onSelectClinic?.('alfavet')}
            >
              <Building2 size={12} style={{verticalAlign: 'middle', marginRight: 4}} />
              Alfavet · Dra. Inês Pinto (Alfândega da Fé)
            </button>
          </div>
        </div>

        <div className="topbar-right" style={{display: 'flex', alignItems: 'center', gap: 14}}>
          <span style={{fontSize: 12, opacity: 0.9}}>
            <MapPin size={12} style={{verticalAlign: 'middle'}} /> {prof.street}, {prof.city}
          </span>
          <a href={`tel:${prof.phoneRaw}`} style={{display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 800}}>
            <Phone size={12} /> {prof.phone}
          </a>
        </div>
      </div>

      <div className="header-wrap">
        <header className="header">
          <a className="brand" href={home} style={{display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none'}}>
            <NovavetEmblem size={40} label={activeClinic === 'alfavet' ? 'AF' : 'NM'} />
            <span>
              <small style={{fontSize: '10px', letterSpacing: '0.12em', color: '#b36a2e', fontWeight: 800}}>{prof.dgav}</small>
              <strong style={{display: 'block', fontSize: '16px'}}>{prof.brandName}</strong>
            </span>
          </a>

          <nav className={menu ? 'nav open' : 'nav'} aria-label="Menu principal">
            {nav.map(([path, pt, english]) => (
              <a key={path} onClick={() => setMenu(false)} href={path === '/' ? home : prefix + path}>
                {t(pt, english)}
              </a>
            ))}
          </nav>

          <div className="header-actions" style={{display: 'flex', alignItems: 'center', gap: 8}}>
            <a className="language" href={other}>{en ? 'PT' : 'EN'}</a>
            <a className="button outline small" href={url(`/portal?clinica=${activeClinic}`)} style={{gap: 5}}>
              <LockKeyhole size={13} /> {t('Área Tutor', 'Portal')}
            </a>
            <a className="button outline small" href={url(`/crm?clinica=${activeClinic}`)} style={{gap: 5}}>
              <LayoutDashboard size={13} /> CRM
            </a>
            <a className="button small header-cta" href={url('/citas')} style={{gap: 6}}>
              <CalendarDays size={14} /> {t('Marcar Consulta', 'Book Visit')}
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
              {prof.dgav} · {prof.city.toUpperCase()}
            </span>
            <h2>{prof.brandName}</h2>
            <p style={{fontSize: '13.5px', color: '#c3d6cd', marginTop: 10, maxWidth: 440, lineHeight: 1.6}}>
              {prof.lead}
            </p>
          </div>

          <div>
            <h3>Unidades Regionais</h3>
            <button
              type="button"
              onClick={() => onSelectClinic?.('macedo')}
              style={{background: 'none', border: 0, color: '#fff', textAlign: 'left', padding: '4px 0', cursor: 'pointer', fontWeight: activeClinic === 'macedo' ? 800 : 400}}
            >
              Macedo de Cavaleiros · Dr. Nuno Morais
            </button>
            <button
              type="button"
              onClick={() => onSelectClinic?.('alfavet')}
              style={{background: 'none', border: 0, color: '#fff', textAlign: 'left', padding: '4px 0', cursor: 'pointer', fontWeight: activeClinic === 'alfavet' ? 800 : 400}}
            >
              Alfândega da Fé · Alfavet (Dra. Inês Pinto)
            </button>
          </div>

          <div>
            <h3>Ecossistema Digital</h3>
            <a href={url('/citas')}>Agenda Online 24/7</a>
            <a href={url(`/portal?clinica=${activeClinic}`)}>Área Reservada do Tutor</a>
            <a href={url(`/crm?clinica=${activeClinic}`)}>CRM Clínico ({prof.shortName})</a>
            <a href={prefix + '/orientador'}>Orientador de Sintomas</a>
          </div>

          <div>
            <h3>Contacto ({prof.city})</h3>
            <span style={{color: '#e5f2eb', fontWeight: 700}}>{prof.street}</span>
            <span>{prof.postal}</span>
            <a href={`tel:${prof.phoneRaw}`} style={{color: '#fff', fontWeight: 800, marginTop: 6}}>{prof.phone}</a>
            <a href={`mailto:${prof.email}`} style={{color: 'var(--sage-glow)', marginTop: 4}}>{prof.email}</a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {prof.brandName} · {prof.dgav}</span>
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

      <dialog ref={settings} closedby="any" className="modal" aria-labelledby="nm-settings-title">
        <button type="button" className="modal-close icon-button" onClick={() => settings.current?.close()} aria-label="Fechar"><X /></button>
        <span className="eyebrow">{prof.shortName.toUpperCase()}</span>
        <h2 id="nm-settings-title">Preferências do Sistema</h2>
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
            else setMessage('Escolha «Adicionar ao ecrã principal» no navegador para instalar a aplicação.');
          }}
        >
          <Download size={17} /> Instalar Aplicação (PWA)
        </button>
        {message && <p role="status">{message}</p>}
      </dialog>

      <dialog ref={cookies} closedby="any" className="modal" aria-labelledby="nm-cookies-title">
        <button type="button" className="modal-close icon-button" onClick={() => cookies.current?.close()} aria-label="Fechar"><X /></button>
        <h2 id="nm-cookies-title">Privacidade & RGPD (Lei n.º 58/2019)</h2>
        <p>Proteção de dados de tutores e registos clínicos em conformidade com o RGPD e a CNPD.</p>
        <button type="button" className="button full" onClick={saveConsent}>Guardar preferências</button>
      </dialog>
    </>
  );
}
