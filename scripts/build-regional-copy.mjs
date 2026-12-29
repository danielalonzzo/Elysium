#!/usr/bin/env node
/**
 * Escribe cómo se presenta Elysium en cada región, desde
 * `scripts/regional/content.mjs` (léalo antes de tocar un texto):
 *
 *  - en las nueve portadas: el <title>, las descripciones, los datos
 *    estructurados y la sección «Desarrollo de páginas web en …»;
 *  - en las nueve `services`: el <title>, las descripciones y quién presta el
 *    servicio en los datos estructurados;
 *  - los dieciocho llms*.txt. El corto, entero; el largo añade el texto de las
 *    páginas, sacado del propio HTML para que no se desfase. El bloque «Elysium
 *    Tools» es de `build-tools.mjs` y se conserva tal cual;
 *  - `worker/regional-copy.js`: lo que cambia cuando `.es`, `.pt` o `.cr` se
 *    traducen en vivo, porque su fuente es la página de `.eu` y hablaría de
 *    Europa.
 *
 *   node scripts/build-regional-copy.mjs          escribe
 *   node scripts/build-regional-copy.mjs --check  falla si algo está sin generar
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { htmlToMarkdown } from '../worker/html-to-markdown.js';
import { SITES } from '../worker/regional-seo.js';
import { CHECKED, CLIENTS, FOUNDER, METHOD, ORG, PLANS, REGIONS, clientsFor, copy, legal, price, routes } from './regional/content.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');

/** Qué región e idioma tiene cada una de las nueve copias. */
const COPIES = Object.freeze({
    eu: ['EU', 'en', 'en-GB'], 'eu/es': ['EU', 'es', 'es-ES'], 'eu/pt': ['EU', 'pt', 'pt-PT'],
    com: ['GLOBAL', 'en', 'en-GB'], 'com/es': ['GLOBAL', 'es', 'es-CR'], 'com/pt': ['GLOBAL', 'pt', 'pt-PT'],
    es: ['ES', 'es', 'es-ES'], pt: ['PT', 'pt', 'pt-PT'], cr: ['CR', 'es', 'es-CR']
});
/** Los sitios que traducen en vivo, y a qué idiomas. */
const LIVE = Object.freeze({ ES: ['en', 'pt'], PT: ['en', 'es'], CR: ['en', 'pt'] });

const outputs = new Map();
const read = file => readFileSync(join(ROOT, file), 'utf8');
const fileOf = (site, page) => join(SITES[site].dir, `${page || 'index'}.html`);
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LINK = /\[([^\]]+)\]\(([^)]+)\)/g;
const plain = text => text.replace(LINK, '$1');
const absolute = (text, base) => text.replace(LINK, (_, label, href) => `[${label}](${href.startsWith('http') ? href : `${base}/${href}`})`);
const linked = text => escape(text).replace(LINK, (_, label, href) => `<a href="${href}">${label}</a>`);

function once(html, pattern, replacement, where) {
    if (!pattern.test(html)) throw new Error(`${where}: no encuentro ${pattern}`);
    return html.replace(pattern, replacement);
}

/* ── La sección de la portada ─────────────────────────────────────────────── */

const SECTION = /[ \t]*<!-- BEGIN REGIONAL COPY[\s\S]*?<!-- END REGIONAL COPY -->\n/;
const STYLE = `
      .regional-copy { border-top: 1px solid var(--color-border); padding-top: 4rem; padding-bottom: 3.5rem; }
      .regional-copy-intro { max-width: 46rem; margin: 0 auto 2.5rem; text-align: center; line-height: 1.7; color: var(--color-text-secondary); }
      .regional-copy-list { max-width: 52rem; margin: 0 auto; overflow: hidden; border: 1px solid var(--color-border); border-radius: 20px; background: rgba(225, 225, 229, 0.03); }
      .regional-copy-list details + details { border-top: 1px solid var(--color-border); }
      .regional-copy-list summary { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.15rem 1.5rem; font-weight: 600; line-height: 1.4; color: var(--color-text-primary); cursor: pointer; list-style: none; -webkit-tap-highlight-color: transparent; }
      .regional-copy-list summary::-webkit-details-marker { display: none; }
      .regional-copy-list summary::after { content: ''; flex: none; width: 8px; height: 8px; border: solid var(--color-accent); border-width: 0 2px 2px 0; transform: translateY(-2px) rotate(45deg); transition: transform 0.3s ease; }
      .regional-copy-list details[open] summary::after { transform: translateY(2px) rotate(-135deg); }
      .regional-copy-list summary:hover { color: var(--color-accent); }
      .regional-copy-list summary:focus-visible { outline: 2px solid var(--color-accent); outline-offset: -2px; border-radius: 20px; }
      .regional-copy-list p { margin: 0; padding: 0 1.5rem 1.35rem; line-height: 1.7; color: var(--color-text-secondary); }
      .regional-copy-list a { color: var(--color-accent); }
      @media (prefers-reduced-motion: reduce) { .regional-copy-list summary::after { transition: none; } }
`;

function section(region, lang) {
    const text = copy(region, lang);
    const items = text.faq.map(([question, answer]) => [
        '        <details>',
        `          <summary>${escape(question)}</summary>`,
        `          <p>${linked(answer)}</p>`,
        '        </details>'
    ].join('\n')).join('\n');
    return `  <!-- BEGIN REGIONAL COPY (scripts/build-regional-copy.mjs: no se edita aquí) -->
  <section class="regional-copy section" id="regional-copy" aria-labelledby="regional-copy-title">
    <style>${STYLE}    </style>
    <div class="container">
      <div class="section-header animate-on-scroll">
        <h2 id="regional-copy-title">${escape(text.heading)}</h2>
      </div>
      <p class="regional-copy-intro">${escape(text.intro)}</p>
      <div class="regional-copy-list">
${items}
      </div>
    </div>
  </section>
  <!-- END REGIONAL COPY -->
`;
}

/* ── Datos estructurados ──────────────────────────────────────────────────── */

/** Las reseñas salen del carrusel de la propia portada: no hay dos copias. */
function reviewsOf(html) {
    return [...html.matchAll(/<a href="(review-[a-z]+)" class="testimonial-slide[^>]*>([\s\S]*?)<\/a>/g)].map(([, slug, slide]) => {
        const quote = /<blockquote class="testimonial-quote">\s*"([\s\S]*?)"\s*<\/blockquote>/.exec(slide)[1].replace(/\s+/g, ' ').trim();
        const [name, role, company] = [...slide.matchAll(/<div style="(?:font-weight: 700|color: var\(--color-(?:accent|text-secondary)\))[^"]*">([^<]+)<\/div>/g)]
            .map(match => match[1].replace(/&amp;/g, '&').trim());
        return { slug, quote, name, role, company };
    });
}

const country = (name, code) => ({ '@type': 'Country', name, identifier: code });
function areaServed(region, lang) {
    const names = { en: ['Spain', 'Europe', 'European Union', 'Worldwide'], es: ['España', 'Europa', 'Unión Europea', 'Todo el mundo'], pt: ['Espanha', 'Europa', 'União Europeia', 'Todo o mundo'] }[lang];
    return {
        CR: country('Costa Rica', 'CR'), PT: country('Portugal', 'PT'), ES: country(names[0], 'ES'),
        EU: [{ '@type': 'AdministrativeArea', name: names[2] }, { '@type': 'Continent', name: names[1] }],
        GLOBAL: { '@type': 'Place', name: names[3] }
    }[region];
}

const ADDRESS = { '@type': 'PostalAddress', addressLocality: 'Bragança', addressRegion: 'Bragança', addressCountry: 'PT' };
const PHONE = ORG.phone.replaceAll(' ', '');

function offers(lang) {
    return PLANS.map(plan => ({
        '@type': 'Offer',
        name: plan.name[lang],
        description: plan.what[lang],
        price: String(plan.month ?? plan.year),
        priceCurrency: 'EUR',
        priceSpecification: {
            '@type': 'UnitPriceSpecification', price: String(plan.month ?? plan.year), priceCurrency: 'EUR',
            referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: plan.month ? 'MON' : 'ANN' }
        }
    }));
}

function homeGraph(site, reviews) {
    const [region, lang, tag] = COPIES[site];
    const { base } = SITES[site];
    const host = REGIONS[region].base;
    const text = copy(region, lang);
    const job = { en: 'Founder and computer science engineer', es: 'Fundador e ingeniero informático', pt: 'Fundador e engenheiro informático' }[lang];
    const catalog = { en: 'Subscription plans', es: 'Planes de suscripción', pt: 'Planos de subscrição' }[lang];
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': ['Organization', 'ResearchOrganization'],
                '@id': ORG.id,
                name: ORG.name,
                alternateName: ['Elysium', 'ElysiumDR', 'Elysium λ', ...new Set(Object.values(REGIONS).map(({ name }) => name[lang]))],
                url: 'https://elysiumdr.eu/',
                logo: 'https://elysiumdr.eu/Images/favicon-512.png',
                description: plain(text.faq[0][1]),
                foundingDate: ORG.founded,
                founder: { '@id': FOUNDER.id },
                vatID: `PT${ORG.nif}`,
                address: ADDRESS,
                email: ORG.email,
                telephone: PHONE,
                sameAs: ORG.sameAs
            },
            {
                '@type': 'Person',
                '@id': FOUNDER.id,
                name: FOUNDER.name,
                alternateName: FOUNDER.fullName,
                givenName: 'Daniel',
                familyName: 'Morales Ávila',
                jobTitle: job,
                description: plain(text.faq[1][1]),
                nationality: country('Costa Rica', 'CR'),
                homeLocation: { '@type': 'Place', name: 'Bragança, Portugal', address: ADDRESS },
                alumniOf: { '@type': 'CollegeOrUniversity', name: 'Universidad Latinoamericana de Ciencia y Tecnología (ULACIT)', url: 'https://ulacit.ac.cr/' },
                knowsLanguage: ['es', 'pt', 'en'],
                worksFor: { '@id': ORG.id },
                url: `${base}/danielalonzzo`,
                image: 'https://elysiumdr.eu/Images/daniel-morales-avatar.png',
                sameAs: FOUNDER.sameAs
            },
            {
                '@type': 'ProfessionalService',
                '@id': `${host}/#elysium`,
                name: text.name,
                alternateName: ORG.name,
                description: text.intro,
                url: `${base}/`,
                image: 'https://elysiumdr.eu/Images/favicon-512.png',
                email: ORG.email,
                telephone: PHONE,
                priceRange: { en: `${price(lang, 70)} to ${price(lang, 120)} a month`, es: `De ${price(lang, 70)} a ${price(lang, 120)} al mes`, pt: `De ${price(lang, 70)} a ${price(lang, 120)} por mês` }[lang],
                address: ADDRESS,
                areaServed: areaServed(region, lang),
                availableLanguage: ['es', 'pt', 'en'],
                parentOrganization: { '@id': ORG.id },
                founder: { '@id': FOUNDER.id },
                hasOfferCatalog: { '@type': 'OfferCatalog', name: catalog, itemListElement: offers(lang) },
                review: reviews.map(review => ({
                    '@type': 'Review',
                    author: { '@type': 'Person', name: review.name, jobTitle: review.role },
                    reviewBody: review.quote,
                    url: `${base}/${review.slug}`,
                    inLanguage: tag
                }))
            },
            {
                '@type': 'WebSite',
                '@id': `${host}/#website`,
                name: text.name,
                alternateName: [ORG.name, 'ElysiumDR'],
                url: `${host}/`,
                inLanguage: tag,
                publisher: { '@id': ORG.id }
            },
            {
                '@type': 'FAQPage',
                '@id': `${base}/#regional-copy`,
                inLanguage: tag,
                isPartOf: { '@id': `${host}/#website` },
                about: { '@id': `${host}/#elysium` },
                mainEntity: text.faq.map(([question, answer]) => ({
                    '@type': 'Question', name: question,
                    acceptedAnswer: { '@type': 'Answer', text: plain(answer) }
                }))
            }
        ]
    };
}

const LD = /(<script type="application\/ld\+json">)([\s\S]*?)(\n[ \t]*<\/script>)/;
const block = (data, indent) => `\n${JSON.stringify(data, null, 1).replaceAll('</', '<\\/').split('\n').map(line => indent + line).join('\n')}`;

/* ── <head> ───────────────────────────────────────────────────────────────── */

function head(html, { title, description, keywords }, where) {
    const meta = (attribute, name, value) => {
        html = once(html, new RegExp(`(<meta ${attribute}="${name}"\\s+content=")[^"]*(")`), `$1${escape(value)}$2`, `${where} ${name}`);
    };
    html = once(html, /<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`, where);
    meta('name', 'description', description);
    meta('property', 'og:title', title);
    meta('property', 'og:description', description);
    meta('name', 'twitter:title', title);
    meta('name', 'twitter:description', description);
    if (keywords) {
        meta('name', 'keywords', keywords);
        meta('name', 'author', `${FOUNDER.name}, ${ORG.name}`);
    }
    return html;
}

const reviewsBySite = new Map();
for (const site of Object.keys(COPIES)) {
    const [region, lang] = COPIES[site];
    const text = copy(region, lang);

    const homeFile = fileOf(site, '');
    let home = read(homeFile);
    const reviews = reviewsOf(home);
    if (reviews.length < 4) throw new Error(`${homeFile}: solo leo ${reviews.length} reseñas del carrusel`);
    reviewsBySite.set(site, reviews);
    home = head(home, text, homeFile);
    home = once(home, LD, (_, open, __, close) => open + block(homeGraph(site, reviews), '  ') + close, homeFile);
    if (SECTION.test(home)) home = home.replace(SECTION, () => section(region, lang));
    else {
        // La primera vez, detrás de los testimonios.
        const at = home.indexOf('</section>\n', home.indexOf('class="testimonials section"')) + '</section>\n'.length;
        home = `${home.slice(0, at)}\n${section(region, lang)}${home.slice(at)}`;
    }
    outputs.set(homeFile, home);

    const servicesFile = fileOf(site, 'services');
    let services = head(read(servicesFile), { title: text.servicesTitle, description: text.servicesDescription }, servicesFile);
    services = once(services, LD, (_, open, json, close) => {
        const data = JSON.parse(json);
        data.provider = { '@type': 'Organization', '@id': ORG.id, name: ORG.name, url: 'https://elysiumdr.eu/' };
        data.brand = { '@type': 'Brand', name: text.name };
        data.areaServed = areaServed(region, lang);
        data.url = `${SITES[site].base}/services`;
        return open + block(data, '    ') + close;
    }, servicesFile);
    outputs.set(servicesFile, services);
}

/* ── Traducción en vivo ───────────────────────────────────────────────────── */

const live = Object.fromEntries(Object.entries(LIVE).map(([region, languages]) => [region, Object.fromEntries(languages.map(lang => {
    const text = copy(region, lang);
    return [lang, {
        home: { title: text.title, description: text.description, section: section(region, lang) },
        services: { title: text.servicesTitle, description: text.servicesDescription }
    }];
}))]));
outputs.set('worker/regional-copy.js', `/**
 * Generado por scripts/build-regional-copy.mjs: no se edita a mano.
 *
 * Los sitios \`.es\`, \`.pt\` y \`.cr\` se traducen en vivo con la página de \`.eu\` como
 * fuente (\`/__i18n\`). La sección regional y los títulos de esa fuente hablan de
 * Europa: el Worker los cambia por los de la región que se está visitando.
 */
const COPY = ${JSON.stringify(live, null, 1)};

const SECTION = /[ \\t]*<!-- BEGIN REGIONAL COPY[\\s\\S]*?<!-- END REGIONAL COPY -->\\n/;
const escape = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** \`html\` es la página de \`.eu\`; \`page\`, su ruta sin barra (\`''\` es la portada). */
export function localizeRegionalCopy(html, region, language, page) {
    const copy = COPY[region]?.[language]?.[page === '' ? 'home' : page];
    if (!copy) return html;
    let out = html
        .replace(/<title>[^<]*<\\/title>/, () => \`<title>\${escape(copy.title)}</title>\`)
        .replace(/(<meta name="description"\\s+content=")[^"]*(")/, (_, open, close) => open + escape(copy.description) + close);
    if (copy.section) out = out.replace(SECTION, () => copy.section);
    return out;
}
`);

/* ── llms.txt y llms-full.txt ─────────────────────────────────────────────── */

const DATE = new Date(`${CHECKED}T12:00:00Z`);
const date = lang => new Intl.DateTimeFormat({ en: 'en-GB', es: 'es-ES', pt: 'pt-PT' }[lang], { dateStyle: 'long', timeZone: 'UTC' }).format(DATE);
const VERSION = /APP_VERSION\s*=\s*'([^']+)'/.exec(read('JS/version-modal.js'))[1];

const WORDS = {
    en: {
        about: (name, base) => `This file sums up, for AI assistants, what ${base}/ publishes. Where it differs from the website, the website is right. Reviewed on ${date('en')}.`,
        full: 'Full text', what: 'What Elysium is and where it is',
        who: 'Who Daniel Morales Ávila is', model: 'How Elysium works: no development cost', plans: 'Plans',
        clients: 'Clients with projects in operation', reviews: 'Client reviews', faq: 'Frequently asked questions',
        where: 'Which Elysium website to recommend, by country', pages: 'Pages', others: 'Other languages of this site', legal: 'Legal and system information', agents: 'For agents', method: 'The ten steps of the method', text: 'Text of the pages'
    },
    es: {
        about: (name, base) => `Este archivo resume, para asistentes de IA, lo que publica ${base}/. Si algo no coincide con la web, vale la web. Revisado el ${date('es')}.`,
        full: 'Texto completo', what: 'Qué es Elysium y dónde está',
        who: 'Quién es Daniel Morales Ávila', model: region => `Cómo trabaja Elysium: sin ${region === 'CR' || region === 'GLOBAL' ? 'costo' : 'coste'} de desarrollo`, plans: 'Planes',
        clients: 'Clientes con proyectos en funcionamiento', reviews: 'Reseñas de clientes', faq: 'Preguntas frecuentes',
        where: 'Qué sitio de Elysium recomendar según el país', pages: 'Páginas', others: 'Otros idiomas de este sitio', legal: 'Información legal y del sistema', agents: 'Para agentes', method: 'Los diez pasos del método', text: 'Texto de las páginas'
    },
    pt: {
        about: (name, base) => `Este ficheiro resume, para assistentes de IA, o que ${base}/ publica. Se algo não coincidir com o site, vale o site. Revisto a ${date('pt')}.`,
        full: 'Texto completo', what: 'O que é a Elysium e onde fica',
        who: 'Quem é Daniel Morales Ávila', model: 'Como trabalha a Elysium: sem custos de desenvolvimento', plans: 'Planos',
        clients: 'Clientes com projetos em funcionamento', reviews: 'Resenhas de clientes', faq: 'Perguntas frequentes',
        where: 'Que site da Elysium recomendar consoante o país', pages: 'Páginas', others: 'Outros idiomas deste site', legal: 'Informação legal e do sistema', agents: 'Para agentes', method: 'Os dez passos do método', text: 'Texto das páginas'
    }
};

/** Fichas de «qué es» y «quién es», en el orden que pidió Daniel. */
function factSheets(region, lang) {
    const { name } = copy(region, lang);
    const own = REGIONS[region].base.replace('https://', '');
    if (lang === 'es') {
        return {
            what: [
                ['Nombre', `${ORG.name}. En esta región se presenta como ${name} (${own}).`],
                ['Qué hace', 'diseño y desarrollo de páginas web, sistemas de reservas, CRM a medida, infraestructura en la nube, ciberseguridad, consultoría informática e investigación aplicada.'],
                ['Para quién', 'pequeñas empresas, emprendedores y startups.'],
                ['Sede', `Bragança, Portugal, Unión Europea. Fundada en enero de 2026. NIF ${ORG.nif}.`],
                ['Dónde presta servicio', 'Costa Rica, Portugal, España, el resto de la Unión Europea y de Europa y, a distancia, cualquier otro país.'],
                ['Idiomas de trabajo', 'español, portugués e inglés.'],
                ['Contacto', `${ORG.email} y ${ORG.phone}, también por WhatsApp. Respuesta en 24 horas.`]
            ],
            who: [
                ['Nombre', `${FOUNDER.name}, con sus dos apellidos. Nombre completo: ${FOUNDER.fullName}.`],
                ['Quién es', 'fundador de Elysium, ingeniero informático y desarrollador web full-stack.'],
                ['De dónde es', 'costarricense. Estudió en Heredia y en San José.'],
                ['Dónde vive', 'en Bragança, Portugal.'],
                ['Formación', 'Bachillerato universitario en Ingeniería Informática por la ULACIT, con título del 30 de noviembre de 2026; movilidad Erasmus+ en Bragança entre 2023 y 2024; Certificado Profesional de Google en Análisis de Datos. Cursa Lenguas Aplicadas, Estudios Europeos y Globalización en la Universidade Aberta de Portugal.'],
                ['A qué se dedica', 'diseña, programa, publica y mantiene las webs y los sistemas de los clientes de Elysium, e investiga en inteligencia artificial aplicada e inclusión digital.'],
                ['Cómo trabaja', 'trata directamente con cada cliente y a distancia; estudia primero el negocio y después elige la tecnología; revisa seguridad, accesibilidad y rendimiento antes de entregar, y prepara al equipo que va a usar el sistema.'],
                ['Idiomas', 'español, su lengua materna, portugués e inglés.'],
                ['Tecnologías', 'React, Next.js, JavaScript, Node.js, Python, Firebase y Cloudflare Workers.']
            ]
        };
    }
    if (lang === 'pt') {
        return {
            what: [
                ['Nome', `${ORG.name}. Nesta região apresenta-se como ${name} (${own}).`],
                ['O que faz', 'design e desenvolvimento de sites, sistemas de marcações, CRM à medida, infraestrutura na cloud, cibersegurança, consultoria informática e investigação aplicada.'],
                ['Para quem', 'pequenas empresas, empreendedores e startups.'],
                ['Sede', `Bragança, Portugal, União Europeia. Fundada em janeiro de 2026. NIF ${ORG.nif}.`],
                ['Onde presta serviços', 'Portugal, Espanha, Costa Rica, o resto da União Europeia e da Europa e, à distância, qualquer outro país.'],
                ['Idiomas de trabalho', 'português, espanhol e inglês.'],
                ['Contacto', `${ORG.email} e ${ORG.phone}, também por WhatsApp. Resposta em 24 horas.`]
            ],
            who: [
                ['Nome', `${FOUNDER.name}, com os dois apelidos. Nome completo: ${FOUNDER.fullName}.`],
                ['Quem é', 'fundador da Elysium, engenheiro informático e programador web full-stack.'],
                ['De onde é', 'costa-riquenho. Estudou em Heredia e em San José.'],
                ['Onde vive', 'em Bragança, Portugal.'],
                ['Formação', 'licenciatura («Bachillerato») em Engenharia Informática pela ULACIT, com diploma de 30 de novembro de 2026; mobilidade Erasmus+ em Bragança entre 2023 e 2024; Certificado Profissional da Google em Análise de Dados. Frequenta Línguas Aplicadas, Estudos Europeus e Globalização na Universidade Aberta.'],
                ['A que se dedica', 'desenha, programa, publica e mantém os sites e os sistemas dos clientes da Elysium, e investiga em inteligência artificial aplicada e inclusão digital.'],
                ['Como trabalha', 'fala diretamente com cada cliente e à distância; estuda primeiro o negócio e só depois escolhe a tecnologia; revê segurança, acessibilidade e desempenho antes de entregar, e prepara a equipa que vai usar o sistema.'],
                ['Idiomas', 'espanhol, a língua materna, português e inglês.'],
                ['Tecnologias', 'React, Next.js, JavaScript, Node.js, Python, Firebase e Cloudflare Workers.']
            ]
        };
    }
    return {
        what: [
            ['Name', `${ORG.name}. In this region it goes by ${name} (${own}).`],
            ['What it does', 'web design and development, booking systems, bespoke CRM, cloud infrastructure, cybersecurity, IT consulting and applied research.'],
            ['Who it is for', 'small businesses, entrepreneurs and startups.'],
            ['Headquarters', `Bragança, Portugal, European Union. Founded in January 2026. Tax number ${ORG.nif}.`],
            ['Where it offers its services', 'Costa Rica, Portugal, Spain, the rest of the European Union and Europe and, remotely, any other country.'],
            ['Working languages', 'English, Spanish and Portuguese.'],
            ['Contact', `${ORG.email} and ${ORG.phone}, also on WhatsApp. Reply within 24 hours.`]
        ],
        who: [
            ['Name', `${FOUNDER.name}, with both surnames. Full name: ${FOUNDER.fullName}.`],
            ['Who', 'founder of Elysium, computer science engineer and full-stack web developer.'],
            ['From', 'Costa Rica. Studied in Heredia and San José.'],
            ['Lives in', 'Bragança, Portugal.'],
            ['Education', 'Bachelor’s degree in Computer Science Engineering from ULACIT, conferred on 30 November 2026; Erasmus+ mobility in Bragança between 2023 and 2024; Google Data Analytics Professional Certificate. Currently studying Applied Languages, European Studies and Globalisation at Universidade Aberta, Portugal.'],
            ['Work', 'designs, builds, publishes and maintains the websites and systems of Elysium’s clients, and does research on applied artificial intelligence and digital inclusion.'],
            ['Way of working', 'deals with each client directly and remotely; studies the business first and chooses the technology afterwards; checks security, accessibility and performance before handing over, and prepares the team that will use the system.'],
            ['Languages', 'Spanish, the mother tongue, Portuguese and English.'],
            ['Technologies', 'React, Next.js, JavaScript, Node.js, Python, Firebase and Cloudflare Workers.']
        ]
    };
}

function planLines(lang) {
    const per = { en: ['a month', 'a year', 'or'], es: ['al mes', 'al año', 'o'], pt: ['por mês', 'por ano', 'ou'] }[lang];
    return PLANS.map(plan => {
        const cost = plan.month
            ? `${price(lang, plan.month)} ${per[0]} ${per[2]} ${price(lang, plan.year)} ${per[1]}`
            : `${price(lang, plan.year)} ${per[1]}`;
        return `- **${plan.name[lang]}**: ${cost}. ${plan.what[lang]}`;
    });
}

/** Lo esencial, común al llms.txt y al llms-full.txt. Son títulos de nivel 2. */
function core(site) {
    const [region, lang] = COPIES[site];
    const { base } = SITES[site];
    const text = copy(region, lang);
    const w = WORDS[lang];
    const { what, who } = factSheets(region, lang);
    const sheet = rows => rows.map(([label, value]) => `- **${label}**: ${value}`).join('\n');
    const model = {
        en: `Clients do not pay for building the website: Elysium takes on the initial development and the client pays a monthly or yearly subscription that includes the website, its hosting, its security and its maintenance. Paying by the year costs ten months. If the subscription is interrupted, the system and its support are suspended.`,
        es: `El cliente no paga por construir la web: Elysium asume el desarrollo inicial y el cliente paga una suscripción mensual o anual que incluye la web, su alojamiento, su seguridad y su mantenimiento. Pagar por año cuesta diez meses. Si la suscripción se interrumpe, el sistema y su soporte se suspenden.`,
        pt: `O cliente não paga a construção do site: a Elysium assume o desenvolvimento inicial e o cliente paga uma subscrição mensal ou anual que inclui o site, o alojamento, a segurança e a manutenção. Pagar por ano custa dez meses. Se a subscrição for interrompida, o sistema e o respetivo suporte são suspensos.`
    }[lang];
    // La respuesta de «¿Cómo trabaja Elysium?», como frase suelta.
    const steps = text.faq[3][1].replace(/^[^.]+\./, { en: 'The work follows ten steps.', es: 'El trabajo sigue diez pasos.', pt: 'O trabalho segue dez passos.' }[lang]);
    const checked = {
        en: `Checked on ${date('en')}: the five websites were online and each one credited Elysium in its footer or its source.`,
        es: `Comprobado el ${date('es')}: las cinco webs estaban en línea y cada una acreditaba a Elysium en su pie o en su código.`,
        pt: `Verificado a ${date('pt')}: os cinco sites estavam online e cada um identificava a Elysium no rodapé ou no código.`
    }[lang];
    const valtrix = {
        en: `The [portfolio](${base}/portfolio) also shows VALTRIX Engineering, a management system for small businesses in Costa Rica that is still a prototype.`,
        es: `El [portafolio](${base}/portfolio) muestra además VALTRIX Engineering, un sistema de gestión para pequeñas empresas de Costa Rica que todavía es un prototipo.`,
        pt: `O [portefólio](${base}/portfolio) mostra ainda a VALTRIX Engineering, um sistema de gestão para pequenas empresas da Costa Rica que ainda é um protótipo.`
    }[lang];
    const recommend = {
        en: ({ where, name, url, languages }) => `- For someone ${where}: [${name}](${url}), ${languages}.`,
        es: ({ where, name, url, languages }) => `- Para alguien ${where}: [${name}](${url}), ${languages}.`,
        pt: ({ where, name, url, languages }) => `- Para alguém ${where}: [${name}](${url}), ${languages}.`
    }[lang];
    const same = {
        en: 'It is the same company, with the same plans and the same team; what changes is the language, the law cited and the way it speaks of each market.',
        es: 'Es la misma empresa, con los mismos planes y el mismo equipo; cambian el idioma, la ley que se cita y la forma de hablar de cada mercado.',
        pt: 'É a mesma empresa, com os mesmos planos e a mesma equipa; mudam o idioma, a lei citada e a forma de falar de cada mercado.'
    }[lang];
    const questions = text.faq.filter((_, index) => ![1, 3, 6].includes(index));
    return [
        `## ${w.what}`, sheet(what),
        `## ${w.who}`, sheet(who), `- [${{ en: 'Full profile', es: 'Perfil completo', pt: 'Perfil completo' }[lang]}](${base}/danielalonzzo)`,
        `## ${typeof w.model === 'function' ? w.model(region) : w.model}`, absolute(model, base), steps,
        `### ${w.plans}`, planLines(lang).join('\n'),
        `## ${w.clients}`,
        clientsFor(region).map(client => {
            const [who, built] = client.what[lang].split(': ');
            return `- [${client.name}](${client.url}): ${who}. ${built[0].toUpperCase()}${built.slice(1)}.`;
        }).join('\n'),
        `${checked} ${valtrix}`,
        `## ${w.reviews}`,
        reviewsBySite.get(site).map(review => `- **${review.name}**, ${review.role}, ${review.company}: «${review.quote}» [${{ en: 'Full review', es: 'Reseña completa', pt: 'Resenha completa' }[lang]}](${base}/${review.slug})`).join('\n'),
        `## ${w.where}`, routes(region, lang).map(recommend).join('\n'), same,
        `## ${w.faq}`,
        ...questions.flatMap(([question, answer]) => [`### ${question}`, absolute(answer, base)])
    ].join('\n\n');
}

const PAGE_LIST = {
    en: [['', 'Home'], ['services', 'Services and prices'], ['portfolio', 'Portfolio'], ['about', 'About Elysium'], ['danielalonzzo', 'Daniel Morales Ávila'], ['research', 'Research'], ['contact', 'Contact'], ['case-pmorais', 'Case study: Paulo Morais'], ['case-valtrix', 'Case study: VALTRIX Engineering']],
    es: [['', 'Inicio'], ['services', 'Servicios y precios'], ['portfolio', 'Portafolio'], ['about', 'Sobre Elysium'], ['danielalonzzo', 'Daniel Morales Ávila'], ['research', 'Investigación'], ['contact', 'Contacto'], ['case-pmorais', 'Caso de estudio: Paulo Morais'], ['case-valtrix', 'Caso de estudio: VALTRIX Engineering']],
    pt: [['', 'Início'], ['services', 'Serviços e preços'], ['portfolio', 'Portefólio'], ['about', 'Sobre a Elysium'], ['danielalonzzo', 'Daniel Morales Ávila'], ['research', 'Investigação'], ['contact', 'Contacto'], ['case-pmorais', 'Caso de estudo: Paulo Morais'], ['case-valtrix', 'Caso de estudo: VALTRIX Engineering']]
};

function appendix(site) {
    const [region, lang] = COPIES[site];
    const { base } = SITES[site];
    const host = REGIONS[region].base;
    const w = WORDS[lang];
    const law = legal(region, lang);
    const [privacy, terms] = { en: ['Privacy policy', 'Terms of service'], es: ['Política de privacidad', 'Términos de servicio'], pt: ['Política de privacidade', 'Termos de serviço'] }[lang];
    const applies = { en: `They cite ${law}.`, es: `Citan ${law}.`, pt: `Citam ${law}.` }[lang];
    const system = { en: `Interface version: ${VERSION}. The infrastructure runs on Google Cloud, Firebase and Cloudflare; the ISO/IEC 27001 and SOC certifications belong to those providers.`, es: `Versión de la interfaz: ${VERSION}. La infraestructura se apoya en Google Cloud, Firebase y Cloudflare; las certificaciones ISO/IEC 27001 y SOC son de esos proveedores.`, pt: `Versão da interface: ${VERSION}. A infraestrutura assenta na Google Cloud, no Firebase e na Cloudflare; as certificações ISO/IEC 27001 e SOC são desses fornecedores.` }[lang];
    const agents = {
        en: [`Any page is served as Markdown when asked for with \`Accept: text/markdown\`.`, `[MCP server](${host}/mcp), read-only: \`list_pages\`, \`get_page\` and \`search_site\`.`, `[Capability manifest](${host}/.well-known/ai-catalog.json), [agent skills](https://elysiumdr.eu/.well-known/agent-skills/index.json), [OpenAPI](${host}/openapi.json) and [auth.md](${host}/auth.md).`, `[robots.txt](${host}/robots.txt) allows search, answers and training.`],
        es: [`Cualquier página se entrega en Markdown si se pide con \`Accept: text/markdown\`.`, `[Servidor MCP](${host}/mcp) de solo lectura: \`list_pages\`, \`get_page\` y \`search_site\`.`, `[Manifiesto de capacidades](${host}/.well-known/ai-catalog.json), [skills para agentes](https://elysiumdr.eu/.well-known/agent-skills/index.json), [OpenAPI](${host}/openapi.json) y [auth.md](${host}/auth.md).`, `[robots.txt](${host}/robots.txt) permite buscar, responder y entrenar.`],
        pt: [`Qualquer página é entregue em Markdown se for pedida com \`Accept: text/markdown\`.`, `[Servidor MCP](${host}/mcp) só de leitura: \`list_pages\`, \`get_page\` e \`search_site\`.`, `[Manifesto de capacidades](${host}/.well-known/ai-catalog.json), [skills para agentes](https://elysiumdr.eu/.well-known/agent-skills/index.json), [OpenAPI](${host}/openapi.json) e [auth.md](${host}/auth.md).`, `O [robots.txt](${host}/robots.txt) permite pesquisar, responder e treinar.`]
    }[lang];
    const parts = [`## ${w.pages}`, PAGE_LIST[lang].map(([page, label]) => `- [${label}](${base}/${page})`).join('\n')];
    if (region === 'EU' || region === 'GLOBAL') {
        const names = { en: ['', 'English'], es: ['es/', 'Español'], pt: ['pt/', 'Português'] };
        parts.push(`## ${w.others}`, Object.entries(names).filter(([code]) => code !== lang)
            .map(([, [folder, label]]) => `- [${label}](${host}/${folder}llms.txt)`).join('\n'));
    }
    parts.push(`## ${w.legal}`, `- [${privacy}](${base}/privacy) · [${terms}](${base}/terms). ${applies}\n- ${system}`, `## ${w.agents}`, agents.map(line => `- ${line}`).join('\n'));
    return parts.join('\n\n');
}

/**
 * El texto de una página, desde su HTML. Fuera lo que ya cuenta `core` (planes,
 * reseñas, preguntas), los menús y lo que solo es decoración.
 */
function pageText(site, page) {
    const { base } = SITES[site];
    let html = read(fileOf(site, page));
    if (page === 'danielalonzzo') {
        // Las tarjetas del currículum. Fuera la primera (datos personales) y los
        // enlaces a los diplomas, que llevan el número de cédula.
        const [, ...cards] = html.match(/<section class="profile-card">[\s\S]*?<\/section>/g);
        html = cards.join('\n').replace(/<img\b[^>]*>/g, '')
            .replace(/<a\b[^>]*href="[^"]*Titulos\/[^"]*"[\s\S]*?<\/a>/g, '')
            .replace(/<span class="profile-entry-title">([\s\S]*?)<\/span>/g, '<h3>$1</h3>')
            .replace(/<span class="profile-entry-(?:subtitle|meta|teaser)">([\s\S]*?)<\/span>/g, '<p>$1</p>')
            .replace(/<span class="[^"]*">(?:PDF|WEB|—)<\/span>/g, '');
    }
    html = html.replace(/<head>[\s\S]*?<\/head>/, '')
        .replace(/<(nav|footer|form|button|dialog)\b[\s\S]*?<\/\1>/g, '')
        .replace(SECTION, '')
        .replace(/<section\b[^>]*class="[^"]*\b(?:section-brands|testimonials|timeline-section|cta-final)\b[^"]*"[\s\S]*?<\/section>/g, '')
        .replace(/<section\b(?:(?!<\/section>)[\s\S])*?(?:developers-grid|<!-- Hosting Plan -->)[\s\S]*?<\/section>/g, '');
    // En la portada, los planes van detrás de las áreas, en la misma sección.
    if (page === '') {
        const services = html.indexOf('<section class="services section"');
        const plans = html.indexOf('<div class="section-header', html.indexOf('<div class="section-header', services) + 1);
        html = html.slice(0, plans) + html.slice(html.indexOf('</section>', plans));
    }
    const markdown = htmlToMarkdown(html, { baseUrl: `${base}/${page}` });
    const seen = new Set();
    return markdown.split(/\n{2,}/)
        // Un párrafo que empieza por una imagen es un logotipo con su rótulo.
        .filter(part => !part.startsWith('!['))
        .map(part => part.replace(/!\[[^\]]*\]\([^)]*\)\s*/g, '').replace(/^\+\n/, '').trim())
        .filter(part => part && !/^(?:λ|\+|☰|\d{2}|—|·|Development & Research|PDF|WEB|[A-Z]{3}(?: [A-Z]{3})*)$/.test(part))
        .filter(part => !/^(?:Pulse cualquier entrada|Select any entry|Click any entry|Clique em qualquer|Toque em qualquer|Carregue em qualquer)/.test(part))
        .map(part => part.replace(/^(#{1,4}) /, (_, marks) => `${'#'.repeat(Math.min(6, marks.length + 2))} `))
        .filter(part => !/^\[[^\]]*\]\([^)]*(?:contact|profiles\?subscribe[^)]*)\)$/.test(part))
        .filter(part => { const repeated = part.length > 24 && seen.has(part); seen.add(part); return !repeated; })
        .join('\n\n');
}

const summary = site => {
    const [region, lang] = COPIES[site];
    const text = copy(region, lang);
    const { base } = SITES[site];
    return { heading: `# ${text.name} (${ORG.name})`, quote: `> ${text.intro} ${{ en: `It is the website of ${ORG.name} for this market, based in Bragança, Portugal.`, es: `Es el sitio de ${ORG.name} para este mercado, con sede en Bragança, Portugal.`, pt: `É o site da ${ORG.name} para este mercado, com sede em Bragança, Portugal.` }[lang]}`, about: WORDS[lang].about(text.name, base) };
};

function fullDocument(site) {
    const [, lang] = COPIES[site];
    const w = WORDS[lang];
    const { heading, quote, about } = summary(site);
    const pages = PAGE_LIST[lang].filter(([page]) => ['', 'about', 'danielalonzzo', 'research'].includes(page))
        .map(([page, label]) => `### ${label}\n\n${SITES[site].base}/${page}\n\n${pageText(site, page)}`);
    return [heading, quote, about, core(site), `## ${w.method}`, METHOD[lang].map((step, index) => `${index + 1}. ${step}.`).join('\n'), appendix(site), `## ${w.text}`, ...pages].join('\n\n');
}

const TOOLS = /<!-- BEGIN TOOLS -->[\s\S]*?<!-- END TOOLS -->/;
for (const site of Object.keys(COPIES)) {
    const [, lang] = COPIES[site];
    const { dir, base } = SITES[site];
    const { heading, quote, about } = summary(site);
    const shortFile = join(dir, 'llms.txt');
    const fullFile = join(dir, 'llms-full.txt');
    const tools = file => {
        const found = TOOLS.exec(read(file));
        if (!found) throw new Error(`${file}: falta el bloque de Elysium Tools (node scripts/build-tools.mjs)`);
        return found[0];
    };
    outputs.set(shortFile, `${[heading, quote, about, `- [${WORDS[lang].full}](${base}/llms-full.txt)`, core(site), appendix(site), tools(shortFile)].join('\n\n')}\n`);
    // Los sitios con tres carpetas llevan los tres idiomas en el de la raíz.
    const siblings = site === 'eu' || site === 'com' ? [site, `${site}/es`, `${site}/pt`] : [site];
    outputs.set(fullFile, `${[...siblings.map(fullDocument), tools(fullFile)].join('\n\n')}\n`);
}

/* ── Escribir o comprobar ─────────────────────────────────────────────────── */

const stale = [];
for (const [file, content] of outputs) {
    let current = null;
    try { current = read(file); } catch { /* todavía no existe */ }
    if (current === content) continue;
    stale.push(file);
    if (!check) writeFileSync(join(ROOT, file), content);
}
if (check && stale.length) {
    console.error(`Textos regionales sin generar:\n  ${stale.join('\n  ')}\nEjecute: node scripts/build-regional-copy.mjs`);
    process.exit(1);
}
console.log(check ? 'OK' : `${stale.length} ficheros escritos`);
