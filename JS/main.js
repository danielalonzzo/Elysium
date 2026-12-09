const elysiumMainScript = document.currentScript;
const elysiumScriptBase = elysiumMainScript && elysiumMainScript.src
    ? new URL('.', elysiumMainScript.src)
    : new URL('JS/', document.baseURI);

// The lambda is a short inter-page transition, never an initial-load screen.
const navigationMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
// Long enough for the restored pulse and light sweep to be perceptible, while
// remaining a brief route transition rather than an initial-load gate.
const navigationTransitionDuration = 520;
let navigationInProgress = false;
let navigationTimer = 0;
let navigationRecoveryTimer = 0;

function normalizeNavigationOverlay(overlay) {
    if (!overlay) return null;
    overlay.classList.remove('is-loaded', 'is-leaving');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.setAttribute('inert', '');
    return overlay;
}

function getNavigationOverlay() {
    let overlay = document.getElementById('elysium-preloader');
    if (overlay) return normalizeNavigationOverlay(overlay);

    overlay = document.createElement('div');
    overlay.id = 'elysium-preloader';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.setAttribute('inert', '');

    const content = document.createElement('div');
    content.className = 'preloader-content';

    const lambda = document.createElement('span');
    lambda.className = 'preloader-lambda';
    lambda.setAttribute('aria-hidden', 'true');
    lambda.textContent = 'λ';

    content.appendChild(lambda);
    overlay.appendChild(content);
    document.body.appendChild(overlay);
    return overlay;
}

function resetNavigationTransition() {
    navigationInProgress = false;
    clearTimeout(navigationTimer);
    clearTimeout(navigationRecoveryTimer);
    navigationTimer = 0;
    navigationRecoveryTimer = 0;
    normalizeNavigationOverlay(document.getElementById('elysium-preloader'));
}

function getNavigationDestination(event) {
    if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
    ) return null;

    const eventTarget = event.target;
    const target = eventTarget instanceof Element ? eventTarget : eventTarget && eventTarget.parentElement;
    const link = target && target.closest('a[href]');
    if (!link || link.hasAttribute('download') || link.closest('[data-no-transition]')) return null;
    if (link.getAttribute('aria-disabled') === 'true' || link.isContentEditable) return null;

    const linkTarget = (link.getAttribute('target') || '').toLowerCase();
    if (linkTarget && linkTarget !== '_self') return null;

    const rawHref = (link.getAttribute('href') || '').trim();
    if (!rawHref || rawHref === '#' || rawHref.startsWith('#')) return null;

    let destination;
    try {
        destination = new URL(rawHref, window.location.href);
    } catch (error) {
        return null;
    }

    if (!['http:', 'https:'].includes(destination.protocol) || destination.origin !== window.location.origin) {
        return null;
    }

    const current = new URL(window.location.href);
    const sameDocument = destination.pathname === current.pathname && destination.search === current.search;
    if (sameDocument) return null;

    return destination;
}

function handleNavigationTransition(event) {
    const destination = getNavigationDestination(event);
    if (!destination || navigationMotionQuery.matches) return;

    event.preventDefault();
    if (navigationInProgress) return;
    navigationInProgress = true;

    const overlay = getNavigationOverlay();

    requestAnimationFrame(() => {
        overlay.classList.add('is-leaving');

        navigationTimer = window.setTimeout(() => {
            window.location.assign(destination.href);
        }, navigationTransitionDuration);

        // If navigation is cancelled by the browser or a development tool,
        // restore the current page instead of leaving an inert overlay behind.
        navigationRecoveryTimer = window.setTimeout(resetNavigationTransition, 8000);
    });
}

normalizeNavigationOverlay(document.getElementById('elysium-preloader'));
document.addEventListener('click', handleNavigationTransition);
window.addEventListener('pageshow', resetNavigationTransition);
document.addEventListener('visibilitychange', () => {
    if (!document.hidden) resetNavigationTransition();
});

// Google Analytics 4. Load the destination independently from GTM because the
// Analytics property must not depend on an unpublished container change.
const GOOGLE_ANALYTICS_ID = 'G-PY4LMCTNG9';
window.dataLayer = window.dataLayer || [];
window.gtag = window.gtag || function () {
    window.dataLayer.push(arguments);
};
window.gtag('js', new Date());
window.gtag('config', GOOGLE_ANALYTICS_ID);

if (!document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_ID}"]`)) {
    const analyticsScript = document.createElement('script');
    analyticsScript.async = true;
    analyticsScript.src = `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_ID}`;
    document.head.appendChild(analyticsScript);
}

// Keep third-party analytics out of the critical path. GTM starts on the
// visitor's first interaction, so it cannot delay the initial LCP/TBT audit.
function loadGoogleTagManager() {
    document.removeEventListener('pointerdown', loadGoogleTagManager);
    document.removeEventListener('keydown', loadGoogleTagManager);
    window.removeEventListener('wheel', loadGoogleTagManager);
    document.body.classList.add('ambient-motion');

    // Most legacy pages still bootstrap GTM in their head. Avoid inserting a
    // second container when this shared script runs on those routes.
    if (document.querySelector('script[src*="googletagmanager.com/gtm.js?id=GTM-NDDNWMFH"]')) return;

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-NDDNWMFH';
    document.head.appendChild(script);
}

document.addEventListener('pointerdown', loadGoogleTagManager, { once: true, passive: true });
document.addEventListener('keydown', loadGoogleTagManager, { once: true });
window.addEventListener('wheel', loadGoogleTagManager, { once: true, passive: true });

document.addEventListener('DOMContentLoaded', () => {
    const currentHostname = window.location.hostname.toLowerCase();
    const currentPathname = window.location.pathname || '/';
    const pageParams = new URLSearchParams(window.location.search);
    const isLocal = ['localhost', '127.0.0.1', '::1'].includes(currentHostname);
    // `.com` en la raíz es el sitio global (`/`, `/es/`, `/pt/`). Costa Rica es
    // `elysiumdr.cr`, sitio nacional con traducción dinámica como `.es` y `.pt`;
    // `/cr/` dentro de `.com` es su dirección antigua (y la de pruebas en local).
    const isGlobalDomain = currentHostname === 'elysiumdr.com' || currentHostname === 'www.elysiumdr.com';
    const isCostaRicaDomain = currentHostname === 'elysiumdr.cr' || currentHostname === 'www.elysiumdr.cr';
    const isCostaRicaSite = isCostaRicaDomain || ((isGlobalDomain || isLocal) && (
        currentPathname === '/cr' ||
        currentPathname.startsWith('/cr/') ||
        currentPathname.startsWith('/_national/cr/')
    )) || (isLocal && pageParams.get('national') === 'cr');
    const localNationalSite = isLocal && ['es', 'pt', 'cr'].includes(pageParams.get('national'))
        ? pageParams.get('national')
        : (isLocal && isCostaRicaSite ? 'cr' : null);
    const nationalLanguage = currentHostname.endsWith('.es')
        ? 'es'
        : currentHostname.endsWith('.pt')
            ? 'pt'
            : isCostaRicaSite
                ? 'es'
                : localNationalSite === 'cr'
                    ? 'es'
                    : localNationalSite;
    const isNationalDomain = Boolean(nationalLanguage);
    const hasCostaRicaReferrer = (() => {
        try {
            const ref = new URL(document.referrer);
            return ref.origin === window.location.origin && (
                /^\/cr(?:\/|$)/.test(ref.pathname) ||
                new URLSearchParams(ref.search).get('region') === 'CR'
            );
        } catch {
            return false;
        }
    })();
    const isCostaRicaSharedRoute = (pageParams.get('region') === 'CR' || hasCostaRicaReferrer) && (
        currentPathname === '/profiles' ||
        currentPathname === '/library' ||
        currentPathname.startsWith('/library/')
    );
    const currentRegion = (isCostaRicaSite || isCostaRicaSharedRoute)
        ? 'CR'
        : nationalLanguage === 'es'
            ? 'ES'
            : nationalLanguage === 'pt'
                ? 'PT'
                : isGlobalDomain ? 'GLOBAL' : 'EU';
    // Páginas con una sola URL para los tres idiomas (la biblioteca, `/library`):
    // el idioma lo pone la propia página en `<html lang>` y lo cambia sin
    // recargar, así que aquí no se navega a `/es/…` ni a `/pt/…`.
    const hasInlineLanguage = document.documentElement.dataset.langSwitch === 'inline';

    const REGION_LABELS = {
        en: { EU: 'EUROPE', ES: 'SPAIN', PT: 'PORTUGAL', CR: 'COSTA RICA', GLOBAL: 'GLOBAL' },
        es: { EU: 'EUROPA', ES: 'ESPAÑA', PT: 'PORTUGAL', CR: 'COSTA RICA', GLOBAL: 'GLOBAL' },
        pt: { EU: 'EUROPA', ES: 'ESPANHA', PT: 'PORTUGAL', CR: 'COSTA RICA', GLOBAL: 'GLOBAL' }
    };
    // El español de cada región lleva su bandera: España en `.eu` y `.es`, Costa
    // Rica en `.com` y en `elysiumdr.cr`.
    const SPANISH_FLAG = (isGlobalDomain || currentRegion === 'CR') ? 'cr' : 'es';
    const LANGUAGE_FLAGS = {
        en: '/Images/Optimized/flag-eu-64.webp',
        es: `/Images/Optimized/flag-${SPANISH_FLAG}-64.webp`,
        pt: '/Images/Optimized/flag-pt-64.webp'
    };
    const flagAlt = language => language === 'en' ? 'EU' : language === 'es' ? SPANISH_FLAG.toUpperCase() : 'PT';
    const SWITCHABLE_MARKETING_PAGES = new Set([
        '', 'about', 'case-moyra', 'case-pmorais', 'case-valtrix', 'contact',
        'danielalonzzo', 'onboarding', 'portfolio', 'privacy',
        'prototype-moyra', 'prototype-pmorais', 'prototype-valtrix',
        'research', 'research/data-driven-sme-intelligence',
        'research/ontology-research', 'review-aarias', 'review-pmorais', 'review-puravidapets', 'services', 'terms',
        'thank-you'
    ]);

    function supportsSharedSwitchers() {
        return SWITCHABLE_MARKETING_PAGES.has(getCanonicalPagePath());
    }

    function languageFromPath() {
        if (hasInlineLanguage) {
            const declared = (document.documentElement.lang || '').slice(0, 2).toLowerCase();
            return ['en', 'es', 'pt'].includes(declared) ? declared : 'en';
        }
        if (isNationalDomain) {
            // En `.es` y `.pt` el idioma lo cambia `elysium-i18n.js` sin tocar la
            // URL y lo declara en `<html lang>`: leer solo `?lang=` dejaba la
            // etiqueta de región («SPAIN») en el idioma nativo tras traducir.
            const declared = (document.documentElement.lang || '').slice(0, 2).toLowerCase();
            if (['en', 'es', 'pt'].includes(declared)) return declared;
            const requested = pageParams.get('lang');
            return ['en', 'es', 'pt'].includes(requested) ? requested : nationalLanguage;
        }
        const pathname = window.location.pathname;
        if (pathname === '/es' || pathname.startsWith('/es/')) return 'es';
        if (pathname === '/pt' || pathname.startsWith('/pt/')) return 'pt';
        return 'en';
    }

    function ensureRegionSwitcher() {
        let dropdown = document.querySelector('.region-switcher-dropdown');
        if (dropdown) return dropdown;
        if (!supportsSharedSwitchers()) return null;

        const navbar = document.querySelector('.navbar .container');
        const brand = navbar && navbar.querySelector('.nav-brand');
        if (!navbar || !brand) return null;

        let brandContainer = navbar.querySelector('.nav-brand-container');
        if (!brandContainer) {
            brandContainer = document.createElement('div');
            brandContainer.className = 'nav-brand-container';
            brand.before(brandContainer);
            brandContainer.appendChild(brand);
        }

        dropdown = document.createElement('div');
        dropdown.className = 'region-switcher-dropdown';
        dropdown.innerHTML = `
            <button type="button" class="region-switcher-trigger" aria-expanded="false" aria-haspopup="true">
                <span class="region-tag"></span>
                <span class="region-arrow" aria-hidden="true">▼</span>
            </button>
            <div class="region-switcher-menu" role="menu">
                <a href="https://elysiumdr.eu/?region=EU&amp;override=true" class="region-item" role="menuitem" data-region="EU">EUROPE</a>
                <a href="https://elysiumdr.es/?region=ES" class="region-item" role="menuitem" data-region="ES">SPAIN</a>
                <a href="https://elysiumdr.pt/?region=PT" class="region-item" role="menuitem" data-region="PT">PORTUGAL</a>
                <a href="https://elysiumdr.cr/?region=CR" class="region-item" role="menuitem" data-region="CR">COSTA RICA</a>
                <a href="https://elysiumdr.com/" class="region-item" role="menuitem" data-region="GLOBAL">GLOBAL</a>
            </div>`;
        brandContainer.appendChild(dropdown);
        return dropdown;
    }

    function ensureLanguageSwitcher() {
        if (document.querySelector('.lang-switcher-dropdown')) return;
        if (!supportsSharedSwitchers()) return;

        const navbar = document.querySelector('.navbar .container');
        if (!navbar) return;
        const language = languageFromPath();
        const page = getCanonicalPagePath();
        const targetPaths = {
            en: `/${page}`,
            es: `/es/${page}`,
            pt: `/pt/${page}`
        };

        const dropdown = document.createElement('div');
        dropdown.className = 'lang-switcher-dropdown';
        const option = (code, name) => isNationalDomain
            ? `<button type="button" class="lang-option" data-lang="${code}" role="menuitem">${name} <img src="${LANGUAGE_FLAGS[code]}" alt="${flagAlt(code)}" class="flag-icon"></button>`
            : `<a href="${targetPaths[code]}" class="lang-select" data-lang="${code}" role="menuitem">${name} <img src="${LANGUAGE_FLAGS[code]}" alt="${flagAlt(code)}" class="flag-icon"></a>`;
        dropdown.innerHTML = `
            <button type="button" class="lang-switcher-trigger" aria-expanded="false" aria-haspopup="true" aria-label="${language === 'es' ? 'Seleccionar idioma' : language === 'pt' ? 'Selecionar idioma' : 'Select language'}">
                <span class="lang-current-label">${language.toUpperCase()}</span>
                <img src="${LANGUAGE_FLAGS[language]}" alt="${flagAlt(language)}" class="flag-icon">
                <span class="lang-arrow" aria-hidden="true">▼</span>
            </button>
            <div class="lang-switcher-menu" role="menu">
                ${option('en', 'English')}
                ${option('es', 'Español')}
                ${option('pt', 'Português')}
            </div>`;

        const navigation = navbar.querySelector('.nav-links');
        if (navigation) navigation.appendChild(dropdown);
        else navbar.appendChild(dropdown);
    }

    function synchronizeRegionUI() {
        const dropdown = ensureRegionSwitcher();
        if (!dropdown) return;
        const lang = languageFromPath();
        const labels = REGION_LABELS[lang] || REGION_LABELS.en;
        const trigger = dropdown.querySelector('.region-switcher-trigger');
        const tag = dropdown.querySelector('.region-tag');
        if (tag) tag.textContent = labels[currentRegion];
        if (trigger) trigger.setAttribute('aria-label', lang === 'es'
            ? 'Seleccionar región'
            : lang === 'pt' ? 'Selecionar região' : 'Select region');

        dropdown.querySelectorAll('.region-item').forEach(item => {
            const code = item.getAttribute('data-region');
            const active = code === currentRegion;
            item.classList.toggle('active', active);
            item.replaceChildren();
            if (active) {
                const indicator = document.createElement('span');
                indicator.className = 'region-indicator';
                indicator.setAttribute('aria-hidden', 'true');
                indicator.textContent = '●';
                item.append(indicator, document.createTextNode(' '));
            }
            item.append(document.createTextNode(labels[code] || code));
            if (active) item.setAttribute('aria-current', 'true');
            else item.removeAttribute('aria-current');
        });
    }

    function synchronizePhysicalLanguageUI() {
        if (isNationalDomain) return;
        const lang = languageFromPath();
        document.querySelectorAll('.lang-switcher-dropdown').forEach(dropdown => {
            const label = dropdown.querySelector('.lang-current-label');
            const flag = dropdown.querySelector('.lang-switcher-trigger .flag-icon');
            const trigger = dropdown.querySelector('.lang-switcher-trigger');
            if (label) label.textContent = lang.toUpperCase();
            if (trigger) trigger.setAttribute('aria-label', lang === 'es'
                ? 'Seleccionar idioma'
                : lang === 'pt' ? 'Selecionar idioma' : 'Select language');
            if (flag) {
                flag.src = LANGUAGE_FLAGS[lang];
                flag.alt = flagAlt(lang);
            }
            dropdown.querySelectorAll('[data-lang]').forEach(option => {
                const optionLanguage = option.getAttribute('data-lang');
                const optionFlag = option.querySelector('.flag-icon');
                if (optionFlag && LANGUAGE_FLAGS[optionLanguage]) {
                    optionFlag.src = LANGUAGE_FLAGS[optionLanguage];
                    optionFlag.alt = flagAlt(optionLanguage);
                }
            });
        });
    }

    ensureLanguageSwitcher();
    synchronizeRegionUI();
    synchronizePhysicalLanguageUI();
    document.addEventListener('elysium:languagechange', () => {
        synchronizeRegionUI();
        synchronizePhysicalLanguageUI();
    });

    // Helper to extract canonical page path (e.g. 'services', 'case-pmorais', 'about', 'research/data-driven-sme-intelligence', or '')
    function getCanonicalPagePath() {
        let pathname = window.location.pathname || '/';
        // Strip trailing slash
        if (pathname.length > 1 && pathname.endsWith('/')) {
            pathname = pathname.slice(0, -1);
        }
        // Remove .html if present
        if (pathname.endsWith('.html')) {
            pathname = pathname.slice(0, -5);
        }
        // Remove leading /_national/cr, /cr, /es or /pt prefix if present
        if (pathname.startsWith('/_national/cr/') || pathname === '/_national/cr') {
            pathname = pathname.slice('/_national/cr'.length) || '';
        } else if (pathname.startsWith('/cr/') || pathname === '/cr') {
            pathname = pathname.slice(3) || '';
        } else if (pathname.startsWith('/es/') || pathname === '/es') {
            pathname = pathname.slice(3) || '';
        } else if (pathname.startsWith('/pt/') || pathname === '/pt') {
            pathname = pathname.slice(3) || '';
        }
        // Clean leading slash
        pathname = pathname.replace(/^\//, '');
        if (pathname === 'index') pathname = '';
        if (pathname === 'p') pathname = 'portfolio';
        return pathname;
    }

    // Language switcher dropdowns
    // On national domains (.es, .pt), elysium-i18n.js handles language switching
    // entirely via dynamic DOM translation. main.js must NOT interfere.
    // On .eu (and localhost), main.js navigates between physical /es/ and /pt/ folders.
    const langDropdowns = document.querySelectorAll('.lang-switcher-dropdown');
    langDropdowns.forEach(langDropdown => {
        const trigger = langDropdown.querySelector('.lang-switcher-trigger');
        const menu = langDropdown.querySelector('.lang-switcher-menu');

        if (trigger && menu) {
            // Toggle dropdown open/close — works on ALL domains
            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                document.querySelectorAll('.region-switcher-dropdown').forEach(d => d.classList.remove('is-open'));
                langDropdown.classList.toggle('is-open');
                trigger.setAttribute('aria-expanded', langDropdown.classList.contains('is-open'));
            });

            document.addEventListener('click', () => {
                langDropdown.classList.remove('is-open');
                trigger.setAttribute('aria-expanded', 'false');
            });

            // Navigation logic — ONLY on .eu / localhost
            // On .es/.pt, elysium-i18n.js registers its own click handlers
            // that do in-place DOM translation without any page reload.
            if (!isNationalDomain && !hasInlineLanguage) {
                menu.querySelectorAll('a, button').forEach(link => {
                    link.addEventListener('click', (e) => {
                        const dataLang = link.getAttribute('data-lang');
                        const text = (link.textContent || '').toLowerCase();
                        const targetLang = dataLang || (text.includes('portugu') ? 'pt' : text.includes('español') || text.includes('espanol') ? 'es' : 'en');

                        try {
                            localStorage.setItem('langOverride', 'true');
                            localStorage.setItem('elysium_lang_pref', targetLang);
                            document.cookie = 'elysium_region_override=true; path=/; max-age=31536000; SameSite=Lax';
                        } catch (error) {}

                        let page = getCanonicalPagePath();
                        if (targetLang !== languageFromPath() && [
                            'infraestructura-digital-pymes-costa-rica',
                            'infraestructura-digital-pymes-espana',
                            'infraestrutura-digital-pme-portugal'
                        ].includes(page)) page = '';

                        const targetPath = targetLang === 'es'
                            ? `/es/${page}`
                            : targetLang === 'pt' ? `/pt/${page}` : `/${page}`;
                        const target = new URL(targetPath || '/', window.location.origin);
                        pageParams.forEach((value, key) => {
                            if (!['lang', 'region', 'override', 'national'].includes(key)) {
                                target.searchParams.append(key, value);
                            }
                        });
                        // Solo `.eu` reparte por país en su portada: ahí el inglés
                        // elegido a mano tiene que fijar el override.
                        if (targetLang === 'en' && !page && !isGlobalDomain) {
                            target.searchParams.set('lang', 'en');
                            target.searchParams.set('region', 'EU');
                            target.searchParams.set('override', 'true');
                        }
                        target.hash = window.location.hash;

                        e.preventDefault();
                        window.location.assign(target.pathname + target.search + target.hash);
                    });
                });
            }
        }
    });

    // Region switcher dropdowns
    const regionDropdowns = document.querySelectorAll('.region-switcher-dropdown');
    regionDropdowns.forEach(regionDropdown => {
        const trigger = regionDropdown.querySelector('.region-switcher-trigger');
        const menu = regionDropdown.querySelector('.region-switcher-menu');

        if (trigger && menu) {
            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                // Close language dropdowns if open
                document.querySelectorAll('.lang-switcher-dropdown').forEach(d => d.classList.remove('is-open'));
                regionDropdown.classList.toggle('is-open');
                trigger.setAttribute('aria-expanded', regionDropdown.classList.contains('is-open'));
            });

            document.addEventListener('click', () => {
                regionDropdown.classList.remove('is-open');
                trigger.setAttribute('aria-expanded', 'false');
            });

            // Cada región se abre en SU idioma —el del dominio—, no en el del
            // navegador ni en el que se estaba leyendo: Europa y Global en
            // inglés, España en español, Portugal en portugués. El idioma
            // elegido a mano dentro de una región no cruza a la siguiente.
            const REGION_ORIGINS = {
                EU: 'https://elysiumdr.eu',
                ES: 'https://elysiumdr.es',
                PT: 'https://elysiumdr.pt',
                CR: 'https://elysiumdr.cr',
                GLOBAL: 'https://elysiumdr.com'
            };
            menu.querySelectorAll('a').forEach(link => {
                link.addEventListener('click', (e) => {
                    const dataRegion = link.getAttribute('data-region') || '';
                    if (!REGION_ORIGINS[dataRegion]) return;

                    // La región en la que ya se está no cambia nada.
                    if (dataRegion === currentRegion) {
                        e.preventDefault();
                        regionDropdown.classList.remove('is-open');
                        trigger.setAttribute('aria-expanded', 'false');
                        return;
                    }

                    try {
                        // El Worker de `.eu` deja de repartir por país a quien
                        // ha elegido región a mano.
                        document.cookie = "elysium_region_override=true; path=/; max-age=31536000; SameSite=Lax";
                    } catch (error) {
                        // Storage can be disabled; navigation must still work.
                    }

                    // Una página de idioma en línea no existe en los otros
                    // dominios: el cambio de región lleva a su portada.
                    let page = hasInlineLanguage ? '' : getCanonicalPagePath();
                    if ([
                        'infraestructura-digital-pymes-costa-rica',
                        'infraestructura-digital-pymes-espana',
                        'infraestrutura-digital-pme-portugal'
                    ].includes(page)) page = '';

                    let targetUrl;
                    if (isLocal && dataRegion === 'CR') {
                        targetUrl = `/cr/${page}?region=CR`;
                    } else if (isLocal && (dataRegion === 'ES' || dataRegion === 'PT')) {
                        targetUrl = `/${page}?national=${dataRegion.toLowerCase()}`;
                    } else if (isLocal && dataRegion === 'EU') {
                        targetUrl = `/${page}`;
                    } else {
                        const target = new URL(`/${page}`, REGION_ORIGINS[dataRegion]);
                        if (dataRegion === 'ES' || dataRegion === 'PT' || dataRegion === 'CR') {
                            target.searchParams.set('region', dataRegion);
                        } else if (dataRegion === 'EU') {
                            target.searchParams.set('region', 'EU');
                            target.searchParams.set('override', 'true');
                            target.searchParams.set('lang', 'en');
                        }
                        targetUrl = target.toString();
                    }

                    e.preventDefault();
                    window.location.assign(targetUrl);
                });
            });
        }
    });

    // Mobile Navigation Toggle
    const mobileToggle = document.querySelector('.mobile-toggle');
    const navLinks = document.querySelector('.nav-links');

    if (mobileToggle && navLinks) {
        const currentLang = languageFromPath();
        const closeMobileMenu = () => {
            navLinks.classList.remove('active');
            document.body.classList.remove('mobile-menu-open');
            mobileToggle.textContent = '☰';
            mobileToggle.setAttribute('aria-expanded', 'false');
            mobileToggle.setAttribute('aria-label', currentLang === 'es'
                ? 'Abrir menú de navegación'
                : currentLang === 'pt' ? 'Abrir menu de navegação' : 'Open navigation menu');
            document.body.style.overflow = '';
        };

        mobileToggle.addEventListener('click', () => {
            navLinks.classList.toggle('active');
            document.body.classList.toggle('mobile-menu-open');

            // Toggle icon between hamburger and close
            if (navLinks.classList.contains('active')) {
                mobileToggle.textContent = '✕';
                mobileToggle.setAttribute('aria-expanded', 'true');
                mobileToggle.setAttribute('aria-label', currentLang === 'es'
                    ? 'Cerrar menú de navegación'
                    : currentLang === 'pt' ? 'Fechar menu de navegação' : 'Close navigation menu');
                document.body.style.overflow = 'hidden'; // Prevent scrolling when menu is open
            } else {
                closeMobileMenu();
            }
        });

        // Close menu when clicking a link
        navLinks.addEventListener('click', event => {
            if (event.target.closest('a')) closeMobileMenu();
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && navLinks.classList.contains('active')) {
                closeMobileMenu();
                mobileToggle.focus();
            }
        });
    }

    // Navbar Scroll Effect
    const navbar = document.querySelector('.navbar');

    if (navbar) {
        window.addEventListener('scroll', () => {
            navbar.classList.toggle('scrolled', window.scrollY > 50);
        }, { passive: true });
    }

    // Smooth Scroll for Anchors
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const targetId = this.getAttribute('href');
            // `href="#"` is used by auth view toggles. It is not a valid CSS
            // selector and must be left to the component-specific listener.
            // The href is read again at click time because some links start
            // as "#" and get their real address later (the library's
            // download link did): those must be left to the browser, or the
            // first tap does nothing.
            if (!targetId || targetId === '#' || !targetId.startsWith('#')) return;
            let target = null;
            try {
                target = document.querySelector(targetId);
            } catch (error) {
                return;
            }
            if (!target) return;
            e.preventDefault();
            target.scrollIntoView({
                behavior: 'smooth'
            });
        });
    });

    // Fade-in Animation on Scroll
    const observerOptions = {
        threshold: 0.1,
        rootMargin: "0px 0px -50px 0px"
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.remove('reveal-pending');
                entry.target.classList.add('fade-in');
                observer.unobserve(entry.target); // Only animate once
            }
        });
    }, observerOptions);

    document.querySelectorAll('.animate-on-scroll').forEach(el => {
        // Anything already in the first viewport is immediately visible. This
        // keeps entrance animations out of the Speed Index/LCP window.
        if (el.getBoundingClientRect().top <= window.innerHeight + 50) return;
        el.classList.add('reveal-pending');
        observer.observe(el);
    });
    // Testimonial Carousel
    const testimonialContent = document.querySelector('.testimonial-content');
    if (testimonialContent) {
        // Empty array ready for real testimonials
        const testimonials = [];

        if (testimonials.length > 0) {
            let currentIndex = 0;

            // Re-create DOM elements if they were cleared
            let quoteEl = testimonialContent.querySelector('.testimonial-quote');
            if (!quoteEl) {
                quoteEl = document.createElement('p');
                quoteEl.className = 'testimonial-quote';
                testimonialContent.appendChild(quoteEl);
                quoteEl.textContent = `"${testimonials[0].quote}"`;
            }

            let authorEl = testimonialContent.querySelector('.testimonial-author');
            if (!authorEl) {
                authorEl = document.createElement('h5');
                authorEl.className = 'testimonial-author';
                testimonialContent.appendChild(authorEl);
                authorEl.textContent = testimonials[0].author;
            }

            const indicatorsContainer = document.querySelector('.testimonial-indicators');

            // Create Indicators
            testimonials.forEach((_, index) => {
                const indicator = document.createElement('div');
                indicator.classList.add('indicator');
                if (index === 0) indicator.classList.add('active');
                indicator.addEventListener('click', () => {
                    currentIndex = index;
                    updateTestimonial();
                    resetInterval();
                });
                indicatorsContainer.appendChild(indicator);
            });

            const indicators = indicatorsContainer.querySelectorAll('.indicator');

            function updateTestimonial() {
                // Slide out
                testimonialContent.classList.add('slide-out');

                setTimeout(() => {
                    // Update content
                    quoteEl.textContent = `"${testimonials[currentIndex].quote}"`;
                    authorEl.textContent = testimonials[currentIndex].author;

                    // Update indicators
                    indicators.forEach((ind, i) => {
                        if (i === currentIndex) ind.classList.add('active');
                        else ind.classList.remove('active');
                    });

                    // Slide in
                    testimonialContent.classList.remove('slide-out');
                    testimonialContent.classList.add('slide-in');

                    setTimeout(() => {
                        testimonialContent.classList.remove('slide-in');
                    }, 500); // Cleanup slide-in class

                }, 500); // Wait for slide out transition (0.5s)
            }

            function nextTestimonial() {
                currentIndex = (currentIndex + 1) % testimonials.length;
                updateTestimonial();
            }

            let interval = setInterval(nextTestimonial, 5000);

            function resetInterval() {
                clearInterval(interval);
                interval = setInterval(nextTestimonial, 5000);
            }
        }
    }

    // Interactive Tools Carousel
    const logoContainers = document.querySelectorAll('.logos');

    logoContainers.forEach(container => {
        const slides = container.querySelectorAll('.logos-slide');
        if (slides.length < 2) return;

        let x = 0;
        let animationId = 0;
        let isVisible = false;
        // Measure the full repeat distance, including inline spacing between slides.
        const getSlideWidth = () => slides[1].offsetLeft - slides[0].offsetLeft;
        let slideWidth = getSlideWidth();

        const resizeObserver = new ResizeObserver(() => {
            slideWidth = getSlideWidth();
        });
        resizeObserver.observe(slides[0]);

        function animate() {
            animationId = 0;
            if (!isVisible || document.hidden) return;

            if (slideWidth > 0) x = (x - 1) % slideWidth;

            // Apply transform to both slides
            const transformValue = `translateX(${x}px)`;
            slides.forEach(slide => {
                slide.style.transform = transformValue;
            });

            animationId = requestAnimationFrame(animate);
        }

        const startAnimation = () => {
            if (!animationId && isVisible && !document.hidden) {
                animationId = requestAnimationFrame(animate);
            }
        };

        const carouselObserver = new IntersectionObserver((entries) => {
            isVisible = entries[0].isIntersecting;
            if (isVisible) startAnimation();
            else if (animationId) {
                cancelAnimationFrame(animationId);
                animationId = 0;
            }
        });
        carouselObserver.observe(container);

        document.addEventListener('visibilitychange', startAnimation);
    });
    // --- Parallax & Reveal Implementation ---

    // 1. Header Lambda Parallax
    const parallaxLambdas = document.querySelectorAll('.parallax-lambda');

    // 2. Elegant Reveal Observer
    const revealObserverOptions = {
        threshold: 0.15,
        rootMargin: "0px 0px -50px 0px"
    };

    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
            }
        });
    }, revealObserverOptions);

    document.querySelectorAll('.reveal-item').forEach(el => revealObserver.observe(el));
    document.querySelectorAll('.reveal-step').forEach(el => revealObserver.observe(el));

    // ─── Methodology Timeline: Scroll Progress & Dot Highlight ───────────
    const timelineSection = document.querySelector('.timeline-section');
    const timelineProgress = document.querySelector('.timeline-progress');
    const timelineItems = document.querySelectorAll('.timeline-section .timeline-item');

    if (timelineSection && timelineProgress) {
        let timelineFrame = 0;

        const updateTimeline = () => {
            timelineFrame = 0;
            const rect = timelineSection.getBoundingClientRect();
            // Start progressing when the section is a bit below the top of viewport
            const triggerOffset = window.innerHeight * 0.5;

            // Calculamos cuánto hemos scrolleado dentro de la sección
            const scrollStart = rect.top - triggerOffset;
            const scrollDistance = rect.height; // approximate

            let progress = 0;
            if (scrollStart > 0) {
                progress = 0;
            } else if (-scrollStart > scrollDistance) {
                progress = 100;
            } else {
                progress = (-scrollStart / scrollDistance) * 100;
            }

            // Aceleramos ligeramente el progreso visual para que llegue al 100% a tiempo
            progress = Math.min(100, Math.max(0, progress * 1.1));

            const itemRects = Array.from(timelineItems, item => item.getBoundingClientRect());
            // El margen inferior es el hueco natural entre tarjetas: de ahí sale el
            // recorrido del que disponemos para apagar la que se queda atrás.
            const stepGap = timelineItems.length
                ? parseFloat(getComputedStyle(timelineItems[0]).marginBottom) || 0
                : 0;
            timelineProgress.style.transform = `scaleY(${progress / 100})`;

            // Iluminar puntos de la línea de tiempo y apagar tarjetas anteriores
            timelineItems.forEach((item, index) => {
                const itemRect = itemRects[index];
                if (itemRect.top < window.innerHeight * 0.7) {
                    item.classList.add('is-visible');
                } else {
                    item.classList.remove('is-visible');
                }

                // Apagar la tarjeta antes de que la siguiente la alcance: si las dos se
                // leen a la vez el solapamiento parece un fallo de renderizado.
                if (index < timelineItems.length - 1) {
                    const nextRect = itemRects[index + 1];
                    const distance = nextRect.top - itemRect.top;
                    // A esta distancia las tarjetas ya se tocan: el fundido tiene que
                    // haber terminado antes, no empezar aquí.
                    const overlapAt = itemRect.height + 16;
                    const fadeStart = overlapAt + stepGap * 0.85;
                    const content = item.querySelector('.timeline-content');

                    if (content) {
                        if (fadeStart > overlapAt && distance <= fadeStart && itemRect.top <= window.innerHeight * 0.6) {
                            const t = Math.min(1, Math.max(0, (fadeStart - distance) / (fadeStart - overlapAt)));
                            const fade = t * t * (3 - 2 * t); // suaviza la entrada y la salida

                            content.style.opacity = `${1 - fade}`;
                            content.style.transform = `scale(${1 - (fade * 0.05)})`;
                            content.style.pointerEvents = fade > 0.3 ? 'none' : 'auto';
                            content.style.transition = 'none'; // Instanteo para sincronizar con scroll
                        } else {
                            content.style.opacity = '';
                            content.style.transform = '';
                            content.style.pointerEvents = '';
                            content.style.transition = ''; // Restaura transición CSS
                        }
                    }
                }
            });
        };

        const requestTimelineUpdate = () => {
            if (!timelineFrame) timelineFrame = requestAnimationFrame(updateTimeline);
        };

        window.addEventListener('scroll', requestTimelineUpdate, { passive: true });
        window.addEventListener('resize', requestTimelineUpdate, { passive: true });
        requestTimelineUpdate();
    }

    // 3. Glass Parallax Cards
    const glassCards = document.querySelectorAll('.card-parallax');

    // Handle all scroll-based parallax in one listener for performance
    window.addEventListener('scroll', () => {
        // Disable parallax on mobile for performance and usability
        if (window.innerWidth <= 768) return;

        const scrolled = window.scrollY;

        // Header Parallax logic
        parallaxLambdas.forEach(lambda => {
            const parent = lambda.parentElement;
            const parentRect = parent.getBoundingClientRect();

            // Only transform if the header is visible
            if (parentRect.top < window.innerHeight && parentRect.bottom > 0) {
                const speed = 0.4;
                const yPos = (scrolled * speed);
                lambda.style.transform = `translate(-50%, calc(-50% + ${yPos}px))`;
            }
        });

        // Glass Card Parallax logic
        glassCards.forEach(card => {
            const rect = card.getBoundingClientRect();
            const winHeight = window.innerHeight;

            if (rect.top < winHeight && rect.bottom > 0) {
                // Calculate position relative to viewport (0 = enter, 1 = exit)
                const relativePos = (rect.top + rect.height / 2) / winHeight;
                const movement = (relativePos - 0.5) * 30; // Move +/- 15px
                card.style.setProperty('--parallax-y', `${movement}px`);

                // Direct style update for the pseudo-element via a variable is not possible,
                // so we use a CSS variable that the pseudo-element consumes.
                card.style.setProperty('--glass-y', `${-movement}px`);
            }
        });
    }, { passive: true });

    // Update CSS to use the variables
    const styleSheet = document.createElement("style");
    styleSheet.innerText = `
        .card-parallax::before {
            transform: translateY(var(--glass-y, 0px));
        }
    `;
    document.head.appendChild(styleSheet);
});

// Accordion interaction
document.querySelectorAll('.accordion-header').forEach(header => {
    header.addEventListener('click', () => {
        const accordionItem = header.parentElement;
        const isExpanded = accordionItem.classList.contains('is-expanded');

        if (isExpanded) {
            accordionItem.classList.remove('is-expanded');
            header.setAttribute('aria-expanded', 'false');
        } else {
            accordionItem.classList.add('is-expanded');
            header.setAttribute('aria-expanded', 'true');
        }
    });
});

// Non-critical sensory and system-information features are fetched only when
// they can be used. This keeps audio samples, the custom cursor, and the large
// version modal out of the initial rendering path.
document.addEventListener('DOMContentLoaded', () => {
    function loadScriptOnce(filename) {
        const absoluteSrc = new URL(filename, elysiumScriptBase).href;
        const existing = Array.from(document.scripts).find(script => script.src === absoluteSrc);
        if (existing) return Promise.resolve(existing);

        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = absoluteSrc;
            script.onload = () => resolve(script);
            script.onerror = reject;
            document.body.appendChild(script);
        });
    }

    const loadAudio = () => {
        loadScriptOnce('elysium-audio.js').catch(() => {});
        document.removeEventListener('pointerdown', loadAudio);
        document.removeEventListener('keydown', loadAudio);
    };
    document.addEventListener('pointerdown', loadAudio, { once: true, passive: true });
    document.addEventListener('keydown', loadAudio, { once: true });

    if (window.matchMedia('(pointer: fine)').matches &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        document.addEventListener('pointermove', () => {
            loadScriptOnce('elysium-mouse.js').catch(() => {});
        }, { once: true, passive: true });
    }

    const servicesSection = document.querySelector('.services');
    if (servicesSection) {
        const serviceScriptName = elysiumMainScript && /home\.v\d+\.min\.js$/.test(elysiumMainScript.src)
            ? 'service-modal.v20260730.min.js'
            : 'service-modal.js';
        let servicesLoaded = false;
        const loadServices = () => {
            if (servicesLoaded) return;
            servicesLoaded = true;
            loadScriptOnce(serviceScriptName).catch(() => {
                servicesLoaded = false;
            });
        };

        if ('IntersectionObserver' in window) {
            const servicesObserver = new IntersectionObserver((entries, observer) => {
                if (!entries[0].isIntersecting) return;
                observer.disconnect();
                loadServices();
            }, { rootMargin: '0px 0px -15% 0px' });
            servicesObserver.observe(servicesSection);
        } else {
            loadServices();
        }

        servicesSection.addEventListener('pointerenter', loadServices, { once: true, passive: true });
        servicesSection.addEventListener('focusin', loadServices, { once: true });
    }

    const footer = document.querySelector('footer');
    if (footer) {
        const versionObserver = new IntersectionObserver((entries, observer) => {
            if (!entries[0].isIntersecting) return;
            observer.disconnect();
            loadScriptOnce('version-modal.js').catch(() => {});
        }, { rootMargin: '300px 0px' });
        versionObserver.observe(footer);
    }
});

// Currency Switcher Logic
document.addEventListener('DOMContentLoaded', () => {
    const currencyBtns = document.querySelectorAll('.currency-btn');
    const dynamicPrices = document.querySelectorAll('.dynamic-price');

    if (currencyBtns.length === 0 || dynamicPrices.length === 0) return;

    let exchangeRates = { EUR: 1, USD: 1.05, CRC: 540 }; // Fallback rates
    let currentCurrency = 'EUR';
    let ratesPromise = null;

    // Fetch live rates
    async function fetchRates() {
        if (ratesPromise) return ratesPromise;
        ratesPromise = (async () => {
          try {
            // Using a free, reliable API for public exchange rates (Base EUR)
            const response = await fetch('https://api.exchangerate-api.com/v4/latest/EUR');
            if (!response.ok) throw new Error('Network response was not ok');
            const data = await response.json();

            if (data && data.rates) {
                exchangeRates.USD = data.rates.USD || exchangeRates.USD;
                exchangeRates.CRC = data.rates.CRC || exchangeRates.CRC;
            }
          } catch (error) {
              // Fallback values keep the control usable when the API is offline.
          }
        })();
        return ratesPromise;
    }

    // Format price based on currency
    function formatPrice(basePrice, currency) {
        const rate = exchangeRates[currency] || 1;
        let converted = Math.round(basePrice * rate);

        if (currency === 'EUR') {
            return `${basePrice.toLocaleString('es-ES')} €`;
        } else if (currency === 'USD') {
            return `$${converted.toLocaleString('en-US')}`;
        } else if (currency === 'CRC') {
            const roundedCRC = Math.ceil(converted / 1000) * 1000;
            const formattedCRC = roundedCRC
                .toString()
                .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
            return `₡${formattedCRC}`;
        }
        return `€${basePrice}`;
    }

    // Update all prices on the page
    function updatePrices(targetCurrency) {
        currentCurrency = targetCurrency;
        try {
            localStorage.setItem('preferredCurrency', targetCurrency);
        } catch (error) {
            // Storage can be disabled; prices still work for this visit.
        }
        document.body.dataset.activeCurrency = targetCurrency;

        dynamicPrices.forEach(el => {
            const baseStr = el.getAttribute('data-base-price');
            // Remove any existing separators from the data attribute just in case
            const cleanBaseStr = baseStr.replace(/[^0-9.-]+/g, "");
            const basePrice = parseFloat(cleanBaseStr);

            if (!isNaN(basePrice)) {
                el.innerText = formatPrice(basePrice, targetCurrency);
            }
        });

        // Update active button state across all switchers on the page
        currencyBtns.forEach(btn => {
            if (btn.getAttribute('data-currency') === targetCurrency) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    // Auto-detect location for first-time visitors
    function detectDefaultCurrency() {
        let saved = null;
        try {
            saved = localStorage.getItem('preferredCurrency');
        } catch (error) {
            saved = null;
        }
        if (saved) return saved;

        const path = window.location.pathname || '/';
        const host = (window.location.hostname || '').toLowerCase();
        if (
            host === 'elysiumdr.cr' ||
            host === 'www.elysiumdr.cr' ||
            path === '/cr' ||
            path.startsWith('/cr/') ||
            path.startsWith('/_national/cr/') ||
            new URLSearchParams(window.location.search).get('national') === 'cr'
        ) {
            return 'CRC';
        }

        const locale = Intl.DateTimeFormat().resolvedOptions().locale || navigator.language || '';
        const country = locale.split('-').pop().toUpperCase();
        if (country === 'CR') return 'CRC';

        const europe = ['AD','AL','AT','AX','BA','BE','BG','BY','CH','CY','CZ','DE','DK','EE','ES','FI','FO','FR','GB','GG','GI','GR','HR','HU','IE','IM','IS','IT','JE','LI','LT','LU','LV','MC','MD','ME','MK','MT','NL','NO','PL','PT','RO','RS','SE','SI','SJ','SK','SM','UA','VA'];
        return europe.includes(country) ? 'EUR' : 'USD';
    }

    // Setup event listeners
    currencyBtns.forEach(btn => {
        btn.addEventListener('click', async () => {
            const selectedCurrency = btn.getAttribute('data-currency');
            if (selectedCurrency !== 'EUR') await fetchRates();
            updatePrices(selectedCurrency);
        });
    });

    const defaultCurrency = detectDefaultCurrency();
    updatePrices(defaultCurrency);

    // Dynamic language morphing replaces the visible price text with the
    // physical source document's EUR values. Reapply the live selection after
    // every national-language change so label, active button and amount cannot
    // drift apart.
    document.addEventListener('elysium:languagechange', () => {
        updatePrices(currentCurrency);
    });

    // Refresh non-EUR fallbacks only when pricing actually reaches the
    // viewport. This keeps the exchange-rate API out of the initial chain.
    const pricingSwitcher = document.querySelector('.currency-switcher-container');
    if (defaultCurrency !== 'EUR' && pricingSwitcher) {
        const ratesObserver = new IntersectionObserver((entries, observer) => {
            if (!entries[0].isIntersecting) return;
            observer.disconnect();
            fetchRates().then(() => {
                if (currentCurrency === defaultCurrency) updatePrices(defaultCurrency);
            });
        });
        ratesObserver.observe(pricingSwitcher);
    }
});

// Read More Toggle Logic
document.addEventListener('DOMContentLoaded', () => {
    const readMoreBtns = document.querySelectorAll('.read-more-btn');

    readMoreBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('aria-controls');
            if (!targetId) return;

            const content = document.getElementById(targetId);
            if (!content) return;

            const isExpanded = btn.getAttribute('aria-expanded') === 'true';

            // Toggle Logic
            if (isExpanded) {
                // Collapse
                content.classList.remove('is-expanded');
                btn.setAttribute('aria-expanded', 'false');

                // Switch text based on language via text content check
                if (btn.innerText.includes('Leer más') || btn.innerText.includes('Leer menos')) {
                    btn.innerText = 'Leer más ↓';
                } else if (btn.innerText.includes('Read more') || btn.innerText.includes('Show less')) {
                    btn.innerText = 'Read more ↓';
                } else if (btn.innerText.includes('Ler mais') || btn.innerText.includes('Ler menos')) {
                    btn.innerText = 'Ler mais ↓';
                } else {
                    btn.innerText = 'Read more ↓'; // Fallback
                }
            } else {
                // Expand
                content.classList.add('is-expanded');
                btn.setAttribute('aria-expanded', 'true');

                // Switch text based on language via text content check
                if (btn.innerText.includes('Leer más') || btn.innerText.includes('Leer menos')) {
                    btn.innerText = 'Leer menos ↑';
                } else if (btn.innerText.includes('Read more') || btn.innerText.includes('Show less')) {
                    btn.innerText = 'Show less ↑';
                } else if (btn.innerText.includes('Ler mais') || btn.innerText.includes('Ler menos')) {
                    btn.innerText = 'Ler menos ↑';
                } else {
                    btn.innerText = 'Show less ↑'; // Fallback
                }
            }
        });
    });
});

// Discrete Text Carousel Logic
document.addEventListener('DOMContentLoaded', () => {
    const discreteCarousels = document.querySelectorAll('.discrete-text-carousel');
    discreteCarousels.forEach(carousel => {
        const items = carousel.querySelectorAll('.discrete-item');
        if (items.length <= 1) return;

        let currentIndex = 0;

        function nextItem() {
            const current = items[currentIndex];
            if (!current) return;

            currentIndex = (currentIndex + 1) % items.length;
            const next = items[currentIndex];

            current.classList.remove('active');
            current.classList.add('exit');

            setTimeout(() => {
                current.classList.remove('exit');
            }, 800);

            if (next) next.classList.add('active');
        }

        setInterval(nextItem, 4000);
    });
});

// Portfolio iOS Search & Filter Logic
document.addEventListener('DOMContentLoaded', () => {
    const searchWrapper = document.getElementById('ios-search-wrapper');
    const searchInput = document.getElementById('portfolio-search');
    const searchIcon = document.querySelector('.ios-icon');
    const segmentControl = document.getElementById('ios-segmented-control');
    const segmentSlider = document.getElementById('ios-segment-slider');
    const segments = document.querySelectorAll('.ios-segment');
    const projectCards = document.querySelectorAll('.project-card');

    if (!segmentControl && !searchInput) return;

    let currentFilter = 'all';
    let searchQuery = '';

    // Initialize Slider Position
    function updateSlider(activeSegment) {
        if (!segmentSlider || !activeSegment) return;
        const leftOffset = activeSegment.offsetLeft;
        const width = activeSegment.offsetWidth;
        segmentSlider.style.transform = `translateX(${leftOffset}px)`;
        segmentSlider.style.width = `${width}px`;
    }

    // Set initial position
    const initialActive = document.querySelector('.ios-segment.active');
    if (initialActive) {
        setTimeout(() => updateSlider(initialActive), 100);
    }

    // Filter Logic with stagger
    function filterProjects() {
        let delayCounter = 0;

        projectCards.forEach(card => {
            const category = card.getAttribute('data-category') || '';
            const title = (card.querySelector('h3')?.textContent || '').toLowerCase();
            const desc = (card.querySelector('p')?.textContent || '').toLowerCase();
            const textMatch = title.includes(searchQuery) || desc.includes(searchQuery);
            const categoryMatch = currentFilter === 'all' || category === currentFilter;

            if (textMatch && categoryMatch) {
                card.style.display = 'block';
                setTimeout(() => {
                    card.classList.remove('hidden');
                }, 10 + (delayCounter * 50));
                delayCounter++;
            } else {
                card.classList.add('hidden');
                setTimeout(() => {
                    if (card.classList.contains('hidden')) {
                        card.style.display = 'none';
                    }
                }, 400);
            }
        });
    }

    // Expand search
    if (searchIcon && searchWrapper && searchInput) {
        searchIcon.addEventListener('click', () => {
            searchWrapper.classList.add('expanded');
            searchInput.focus();
        });

        searchInput.addEventListener('blur', () => {
            if (searchInput.value.trim() === '') {
                searchWrapper.classList.remove('expanded');
            }
        });

        searchInput.addEventListener('input', (e) => {
            searchQuery = e.target.value.toLowerCase().trim();
            filterProjects();
        });
    }

    // Segment Clicks
    segments.forEach(segment => {
        segment.addEventListener('click', () => {
            segments.forEach(s => s.classList.remove('active'));
            segment.classList.add('active');

            updateSlider(segment);

            currentFilter = segment.getAttribute('data-filter') || 'all';
            filterProjects();
        });
    });

    // Handle Resize
    window.addEventListener('resize', () => {
        const active = document.querySelector('.ios-segment.active');
        if (active) updateSlider(active);
    });
});

// Keep the CSS loop and adjust its speed without resetting its position.
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.tools-carousel-track').forEach(track => {
        const viewport = track.parentElement;
        const setSpeed = speed => {
            const animation = track.getAnimations().find(item => item.animationName === 'tools-carousel-loop');
            if (!animation) return;
            if (speed < 0 && animation.currentTime !== null) {
                const duration = animation.effect.getComputedTiming().duration;
                if (animation.currentTime < duration) {
                    // Leave room to play backwards while keeping the same visible phase.
                    animation.currentTime += duration * 1000;
                }
            }
            animation.updatePlaybackRate(speed);
        };

        viewport.addEventListener('pointermove', event => {
            if (event.pointerType !== 'mouse') return;
            const bounds = viewport.getBoundingClientRect();
            if (bounds.width === 0) return;
            const position = (event.clientX - bounds.left) / bounds.width;
            const direction = Math.max(-1, Math.min(1, 1 - 2 * position));
            setSpeed(direction * 8);
        });
        viewport.addEventListener('pointerleave', () => setSpeed(1));
    });
});
