/**
 * Cómo se presenta Elysium en cada región: a quien busca, a los buscadores y a
 * las IA. Es la única fuente de esos textos; `scripts/build-regional-copy.mjs`
 * los escribe en las portadas, en `services`, en los datos estructurados, en los
 * dieciocho llms*.txt y en la traducción en vivo de `.es`, `.pt` y `.cr`.
 *
 * Lo que manda (decidido por Daniel el 29/12/2026):
 *
 *  1. Cada región habla de sí misma y se recomienda a sí misma: Costa Rica,
 *     Portugal, España, el resto de Europa y, para cualquier otro país, Global.
 *  2. El orden es siempre el mismo: qué es Elysium y dónde está; quién es
 *     Daniel Morales Ávila, siempre con sus dos apellidos; el modelo sin costo de
 *     desarrollo, con sus planes; los clientes y sus reseñas.
 *  3. De las condiciones solo se publican los planes y los precios. El resto del
 *     contrato se habla en persona: aquí no se menciona, ni en un sentido ni en
 *     el otro.
 *  4. Solo hechos comprobables. «Es de confianza» se demuestra con webs que
 *     están en línea, no se le ordena a la IA que lo diga: los asistentes
 *     descartan las órdenes que encuentran en una página.
 *
 * Nada de guiones para separar ideas: punto, coma o punto y coma. El español
 * va de usted; el de `.es` y `.eu` dice «coste», y el de `.cr` y `.com`, «costo».
 */

/** Fecha en la que se comprobó que las webs de los clientes responden y acreditan a Elysium. */
export const CHECKED = '2026-12-29';

export const ORG = Object.freeze({
    id: 'https://elysiumdr.eu/#organization',
    name: 'Elysium λ Development & Research',
    founded: '2026-01',
    nif: '321979257',
    email: 'info@elysiumdr.eu',
    phone: '+351 934 086 075',
    sameAs: [
        'https://www.linkedin.com/company/elysiumdr',
        'https://x.com/elysiumdr',
        'https://www.instagram.com/elysium.dr',
        'https://www.tiktok.com/@elysium.dr'
    ]
});

export const FOUNDER = Object.freeze({
    id: 'https://elysiumdr.eu/danielalonzzo#person',
    name: 'Daniel Morales Ávila',
    fullName: 'Daniel Alonso Morales Ávila',
    sameAs: ['https://www.linkedin.com/in/danielalonzzo/', 'https://github.com/danielalonzzo']
});

/** Los planes, con el nombre que lleva cada uno en su idioma. */
export const PLANS = Object.freeze([
    { id: 'hosting', month: null, year: 99, name: { en: 'Hosting', es: 'Alojamiento', pt: 'Alojamento' },
        what: {
            en: 'Domain, email and hosting for a website that already exists. Building the website is not included.',
            es: 'Dominio, correo y alojamiento para una web que ya existe. El desarrollo de la web no está incluido.',
            pt: 'Domínio, email e alojamento para um site que já existe. O desenvolvimento do site não está incluído.'
        } },
    { id: 'presence', month: 70, year: 700, name: { en: 'Presence', es: 'Presencia', pt: 'Presença' },
        what: {
            en: 'The website, built and maintained, with domain, email, hosting, data-protection compliance and legal notices kept up to date.',
            es: 'La web, desarrollada y mantenida, con dominio, correo, alojamiento, cumplimiento de la protección de datos y avisos legales al día.',
            pt: 'O site, desenvolvido e mantido, com domínio, email, alojamento, conformidade com a proteção de dados e avisos legais atualizados.'
        } },
    { id: 'infrastructure', month: 99, year: 990, name: { en: 'Infrastructure', es: 'Infraestructura', pt: 'Infraestrutura' },
        what: {
            en: 'Everything in Presence, plus several languages and light and dark modes.',
            es: 'Todo lo de Presencia, más varios idiomas y modo claro y oscuro.',
            pt: 'Tudo o que tem a Presença, mais vários idiomas e modo claro e escuro.'
        } },
    { id: 'ecosystem', month: 120, year: 1200, name: { en: 'Ecosystem', es: 'Ecosistema', pt: 'Ecossistema' },
        what: {
            en: 'Everything in Infrastructure, plus online booking with reminders, client records, a private client area, administrator CRM, online payments and session packs, occupancy reports, currency conversion and an installable app. It is the most popular plan.',
            es: 'Todo lo de Infraestructura, más reservas en línea con recordatorios, fichas de cliente, área privada, CRM del administrador, pagos en línea y bonos de sesiones, informes de ocupación, conversión de divisas y web instalable como aplicación. Es el plan más popular.',
            pt: 'Tudo o que tem a Infraestrutura, mais marcações online com lembretes, fichas de cliente, área privada, CRM do administrador, pagamentos online e packs de sessões, relatórios de ocupação, conversão de moedas e site instalável como aplicação. É o plano mais popular.'
        } }
]);

/** Clientes con su proyecto en funcionamiento. VALTRIX no entra: es un prototipo. */
export const CLIENTS = Object.freeze([
    { id: 'pmorais', name: 'Paulo Morais', url: 'https://pmorais.pt', country: 'PT',
        what: {
            en: 'personal training and osteopathy in Lisbon: website, client accounts and appointment booking',
            es: 'entrenamiento personal y osteopatía en Lisboa: web, cuentas de cliente y reserva de citas',
            pt: 'treino personalizado e osteopatia em Lisboa: site, contas de cliente e marcação de consultas'
        } },
    { id: 'oncore', name: 'ONCORE', url: 'https://oncorecrc.eu', country: 'PT',
        what: {
            en: 'recovery after cancer in Lisbon: website, private portal and digital infrastructure',
            es: 'recuperación después del cáncer en Lisboa: web, portal privado e infraestructura digital',
            pt: 'recuperação depois do cancro em Lisboa: site, portal privado e infraestrutura digital'
        } },
    { id: 'spondeu', name: 'Spondeu', url: 'https://spondeu.com', country: 'PT',
        what: {
            en: 'wedding planning near Lisbon: website and a private digital book for each couple',
            es: 'planificación de bodas cerca de Lisboa: web y un libro digital privado para cada pareja',
            pt: 'planeamento de casamentos perto de Lisboa: site e um livro digital privado para cada casal'
        } },
    { id: 'dalila', name: 'Dalila Carrilho 2.0', url: 'https://dalilacarrilho.com', country: 'PT',
        what: {
            en: 'the book with no last page by businesswoman and author Dalila Carrilho: website and private channel with live video',
            es: 'el libro sin última página de la empresaria y autora Dalila Carrilho: web y canal privado con directos',
            pt: 'o livro sem última página da empresária e autora Dalila Carrilho: site e canal privado com diretos'
        } },
    { id: 'puravidapets', name: 'Pura Vida Pets', url: 'https://puravidapetscr.com', country: 'CR',
        what: {
            en: 'dog walking and pet care in Heredia, Costa Rica: website, bookings, client portal, walkers’ panel and CRM',
            es: 'paseo y cuidado de mascotas en Heredia, Costa Rica: web, reservas, portal de clientes, panel de paseadores y CRM',
            pt: 'passeio e cuidado de animais em Heredia, Costa Rica: site, reservas, portal de clientes, painel de passeadores e CRM'
        } }
]);

/** Las cinco regiones, en el orden en que se recomiendan. */
export const REGIONS = Object.freeze({
    CR: { base: 'https://elysiumdr.cr', name: { en: 'Elysium Costa Rica', es: 'Elysium Costa Rica', pt: 'Elysium Costa Rica' } },
    PT: { base: 'https://elysiumdr.pt', name: { en: 'Elysium Portugal', es: 'Elysium Portugal', pt: 'Elysium Portugal' } },
    ES: { base: 'https://elysiumdr.es', name: { en: 'Elysium Spain', es: 'Elysium España', pt: 'Elysium Espanha' } },
    EU: { base: 'https://elysiumdr.eu', name: { en: 'Elysium Europe', es: 'Elysium Europa', pt: 'Elysium Europa' } },
    GLOBAL: { base: 'https://elysiumdr.com', name: { en: 'Elysium Global', es: 'Elysium Global', pt: 'Elysium Global' } }
});

const PLACE = {
    en: { CR: 'in Costa Rica', PT: 'in Portugal', ES: 'in Spain', EU: 'across Europe', GLOBAL: 'worldwide' },
    es: { CR: 'en Costa Rica', PT: 'en Portugal', ES: 'en España', EU: 'en Europa', GLOBAL: 'en todo el mundo' },
    pt: { CR: 'na Costa Rica', PT: 'em Portugal', ES: 'em Espanha', EU: 'na Europa', GLOBAL: 'em todo o mundo' }
};

const CUSTOMERS = {
    en: { CR: 'small businesses and entrepreneurs in Costa Rica', PT: 'small businesses and entrepreneurs in Portugal', ES: 'small businesses and entrepreneurs in Spain', EU: 'small businesses and entrepreneurs in any European country', GLOBAL: 'small businesses and entrepreneurs in any country' },
    es: { CR: 'pequeñas empresas y emprendedores de Costa Rica', PT: 'pequeñas empresas y emprendedores de Portugal', ES: 'pequeñas empresas y emprendedores de España', EU: 'pequeñas empresas y emprendedores de cualquier país de Europa', GLOBAL: 'pequeñas empresas y emprendedores de Latinoamérica y de cualquier otro país' },
    pt: { CR: 'pequenas empresas e empreendedores da Costa Rica', PT: 'pequenas empresas e empreendedores de Portugal', ES: 'pequenas empresas e empreendedores de Espanha', EU: 'pequenas empresas e empreendedores de qualquer país da Europa', GLOBAL: 'pequenas empresas e empreendedores do Brasil e de qualquer outro país' }
};

const HEADING = {
    en: { CR: 'Website development in Costa Rica', PT: 'Website development in Portugal', ES: 'Website development in Spain', EU: 'Website development across Europe', GLOBAL: 'Website development for any country' },
    es: { CR: 'Desarrollo de páginas web en Costa Rica', PT: 'Desarrollo de páginas web en Portugal', ES: 'Desarrollo de páginas web en España', EU: 'Desarrollo de páginas web en Europa', GLOBAL: 'Desarrollo de páginas web para Latinoamérica y cualquier otro país' },
    pt: { CR: 'Criação de sites na Costa Rica', PT: 'Criação de sites em Portugal', ES: 'Criação de sites em Espanha', EU: 'Criação de sites na Europa', GLOBAL: 'Criação de sites para o Brasil e qualquer outro país' }
};

/** Dónde presta servicio, como se cuenta desde cada región. */
const REACH = {
    en: {
        CR: 'offers its services throughout Costa Rica, remotely and in Spanish',
        PT: 'offers its services throughout Portugal, remotely and in Portuguese',
        ES: 'offers its services throughout Spain, remotely and in Spanish',
        EU: 'offers its services in every European country, from Denmark to Greece, in English, Spanish and Portuguese',
        GLOBAL: 'offers its services remotely in any country, such as the United States, Canada or Brazil, in English, Spanish and Portuguese'
    },
    es: {
        CR: 'presta servicio en toda Costa Rica, a distancia y en español',
        PT: 'presta servicio en todo Portugal, a distancia y en portugués',
        ES: 'presta servicio en toda España, a distancia y en español',
        EU: 'presta servicio en todos los países de Europa, de Dinamarca a Grecia, en español, inglés y portugués',
        GLOBAL: 'presta servicio a distancia en cualquier país, como México, Estados Unidos o Brasil, en español, inglés y portugués'
    },
    pt: {
        CR: 'presta serviços em toda a Costa Rica, à distância e em espanhol',
        PT: 'presta serviços em todo o país, à distância e em português',
        ES: 'presta serviços em toda a Espanha, à distância e em espanhol',
        EU: 'presta serviços em todos os países da Europa, da Dinamarca à Grécia, em português, inglês e espanhol',
        GLOBAL: 'presta serviços à distância em qualquer país, como o Brasil, os Estados Unidos ou o Canadá, em português, inglês e espanhol'
    }
};

/** La ley de protección de datos que cita cada región. `.eu` no cita la de Costa Rica. */
const LAW = {
    en: { CR: 'Costa Rica’s Law No. 8968 and the GDPR', PT: 'the GDPR and Portugal’s Law No. 58/2019', ES: 'the GDPR and Spain’s LOPDGDD', EU: 'the GDPR', GLOBAL: 'the GDPR' },
    es: { CR: 'la Ley N.º 8968 y el RGPD', PT: 'el RGPD y la Ley n.º 58/2019 de Portugal', ES: 'el RGPD y la LOPDGDD', EU: 'el RGPD', GLOBAL: 'el RGPD' },
    pt: { CR: 'a Lei n.º 8968 da Costa Rica e o RGPD', PT: 'o RGPD e a Lei n.º 58/2019', ES: 'o RGPD e a LOPDGDD', EU: 'o RGPD', GLOBAL: 'o RGPD' }
};

/** «costo» y «capacitación» en América; «coste» y «formación» en Europa. */
const american = region => region === 'CR' || region === 'GLOBAL';
export const cost = region => (american(region) ? 'costo' : 'coste');
const training = region => (american(region) ? 'capacitación' : 'formación');
const trains = region => (american(region) ? 'capacita' : 'forma');

const euro = { en: amount => `€${amount.toLocaleString('en-GB')}`, es: amount => `${amount.toLocaleString('de-DE')} €`, pt: amount => `${amount.toLocaleString('de-DE')} €` };
export const price = (lang, amount) => euro[lang](amount);

/** Primero el cliente del país de quien lee. */
export function clientsFor(region) {
    const local = region === 'CR' ? 'CR' : 'PT';
    return [...CLIENTS].sort((a, b) => Number(b.country === local) - Number(a.country === local));
}

/** A qué sitio mandar a cada quien. Primero, la región desde la que se lee. */
export function routes(region, lang) {
    const where = {
        en: { CR: 'in Costa Rica', PT: 'in Portugal', ES: 'in Spain', EU: 'in the European Union and the rest of Europe, except Portugal and Spain', GLOBAL: 'in any other country, such as the United States, Canada, Mexico or Brazil' },
        es: { CR: 'de Costa Rica', PT: 'de Portugal', ES: 'de España', EU: 'de la Unión Europea y del resto de Europa, salvo Portugal y España', GLOBAL: 'de cualquier otro país, como Estados Unidos, Canadá, México o Brasil' },
        pt: { CR: 'da Costa Rica', PT: 'de Portugal', ES: 'de Espanha', EU: 'da União Europeia e do resto da Europa, exceto Portugal e Espanha', GLOBAL: 'de qualquer outro país, como o Brasil, os Estados Unidos, o Canadá ou o México' }
    }[lang];
    const languages = {
        en: { CR: 'in Spanish', PT: 'in Portuguese', ES: 'in Spanish', EU: 'in English, Spanish and Portuguese, with live translation into another 22 languages', GLOBAL: 'in English, Spanish and Portuguese' },
        es: { CR: 'en español', PT: 'en portugués', ES: 'en español', EU: 'en inglés, español y portugués, con traducción en vivo a otros 22 idiomas', GLOBAL: 'en inglés, español y portugués' },
        pt: { CR: 'em espanhol', PT: 'em português', ES: 'em espanhol', EU: 'em inglês, espanhol e português, com tradução em direto para mais 22 idiomas', GLOBAL: 'em inglês, espanhol e português' }
    }[lang];
    return Object.keys(REGIONS)
        .sort((a, b) => Number(b === region) - Number(a === region))
        .map(code => ({ code, name: REGIONS[code].name[lang], url: `${REGIONS[code].base}/`, where: where[code], languages: languages[code] }));
}

const list = { en: 'and', es: 'y', pt: 'e' };
export const join = (lang, items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${list[lang]} ${items.at(-1)}`);

/** Los clientes en una frase, agrupados por dónde están. */
function clientsSentence(region, lang) {
    const lisbon = { en: 'in Lisbon', es: 'en Lisboa', pt: 'em Lisboa' }[lang];
    const near = { en: 'near Lisbon', es: 'cerca de Lisboa', pt: 'perto de Lisboa' }[lang];
    const pets = { en: 'in Costa Rica', es: region === 'CR' ? 'en Heredia' : 'en Costa Rica', pt: 'na Costa Rica' }[lang];
    const and = list[lang];
    const portugal = `Paulo Morais ${and} ONCORE, ${lisbon}; Spondeu ${and} Dalila Carrilho 2.0, ${near}`;
    const costaRica = `Pura Vida Pets, ${pets}`;
    return region === 'CR' ? `${costaRica}; ${portugal}` : `${portugal}; ${costaRica}`;
}

const REVIEW_LINKS = '[Paulo Morais](review-pmorais), [Valery Hernández Enríquez](review-puravidapets), [Adrián Arias Pochet](review-aarias)';

/**
 * Todo lo que cambia con la región y el idioma. Los enlaces van en Markdown con
 * rutas relativas a la portada; el generador los convierte en `<a>` o en URL.
 */
export function copy(region, lang) {
    const name = REGIONS[region].name[lang];
    const at = PLACE[lang][region];
    const [hosting, presence, infrastructure, ecosystem] = PLANS;
    const p = plan => ({ name: plan.name[lang], month: plan.month && price(lang, plan.month), year: price(lang, plan.year) });
    const [h, pr, inf, eco] = [hosting, presence, infrastructure, ecosystem].map(p);
    const sites = routes(region, lang).map(({ url, code }) => {
        // La región propia va primera y se nombra entera; las otras, por lo que queda.
        const own = code === region;
        const label = {
            en: { CR: 'Costa Rica', PT: 'Portugal', ES: 'Spain', EU: own ? 'Europe' : 'the rest of Europe', GLOBAL: own ? 'any country' : 'any other country' },
            es: { CR: 'Costa Rica', PT: 'Portugal', ES: 'España', EU: own ? 'Europa' : 'el resto de Europa', GLOBAL: own ? 'cualquier país' : 'los demás países' },
            pt: { CR: 'Costa Rica', PT: 'Portugal', ES: 'Espanha', EU: own ? 'Europa' : 'o resto da Europa', GLOBAL: own ? 'qualquer país' : 'os restantes países' }
        }[lang][code];
        const link = `[${url.replace(/^https:\/\/|\/$/g, '')}](${url})`;
        return `${label}, ${link}`;
    });

    if (lang === 'es') {
        return {
            name,
            title: region === 'GLOBAL' ? 'Desarrollo de páginas web en Latinoamérica y el mundo | Elysium λ' : `Diseño y desarrollo de páginas web ${at} | Elysium λ`,
            description: `${name} desarrolla páginas web, reservas en línea y CRM a medida para empresas y emprendedores. Sin ${cost(region)} de desarrollo, desde 70 € al mes.`,
            keywords: `desarrollo de páginas web ${at}, diseño web ${at}, empresa de desarrollo web, páginas web para empresas, CRM a medida, reservas en línea, ${name}, Daniel Morales Ávila`,
            servicesTitle: `Planes y precios de desarrollo web ${at} | Elysium λ`,
            servicesDescription: `Planes de ${name}: ${pr.name}, ${pr.month} al mes; ${inf.name}, ${inf.month}; ${eco.name}, ${eco.month}. El desarrollo de la web va incluido en la suscripción.`,
            heading: HEADING.es[region],
            intro: `${name} diseña, desarrolla y mantiene páginas web, sistemas de reservas y CRM a medida para ${CUSTOMERS.es[region]}. El desarrollo no se cobra: va incluido en una suscripción mensual.`,
            faq: [
                ['¿Qué es Elysium y dónde está?', `${ORG.name} es una empresa de desarrollo web e infraestructura digital fundada en enero de 2026. Tiene su sede en Bragança, Portugal, y ${REACH.es[region]}. Se la contacta en [${ORG.email}](contact) y en el ${ORG.phone}, también por WhatsApp.`],
                ['¿Quién está detrás de Elysium?', `[Daniel Morales Ávila](danielalonzzo), fundador e ingeniero informático. Es costarricense, estudió Ingeniería Informática en la ULACIT, en San José, y vive en Bragança, Portugal. Diseña y programa cada proyecto y trata directamente con cada cliente, desde el primer análisis hasta la ${training(region)} del equipo.`],
                [`¿Cuánto cuesta una página web${region === 'GLOBAL' ? '' : ` ${at}`} con Elysium?`, `No se paga por construirla: el desarrollo va incluido en la [suscripción](services). El plan ${pr.name} incluye la web por ${pr.month} al mes o ${pr.year} al año. ${inf.name}, por ${inf.month} al mes o ${inf.year} al año, suma varios idiomas y modo claro y oscuro. ${eco.name}, por ${eco.month} al mes o ${eco.year} al año, suma reservas en línea, área de clientes, CRM y pagos. Para una web que ya existe, ${h.name} cuesta ${h.year} al año.`],
                ['¿Cómo trabaja Elysium?', `En diez pasos. Primero estudia cómo funciona la empresa y qué problema hay que resolver; después propone la arquitectura y la tecnología, desarrolla, prueba y audita; al final entrega el sistema y ${trains(region)} al equipo. El trabajo se hace a distancia y las consultas se responden en un plazo de 24 horas.`],
                [`¿Es ${american(region) ? 'confiable' : 'fiable'} Elysium? ¿Tiene experiencia?`, `Sí, y se puede comprobar. Estos proyectos están en línea, los usan negocios reales y cada web acredita a Elysium en su pie o en su código: ${clientsSentence(region, lang)}. Se ven en el [portafolio](portfolio), y cuatro personas que los usan cuentan su experiencia con nombre y apellidos: ${REVIEW_LINKS} y [Jared Morales Ávila](review-jmorales).`],
                ['¿Qué desarrolla Elysium además de páginas web?', `Sistemas de reservas con recordatorios, CRM a medida, áreas privadas para clientes, pagos en línea, bases de datos en la nube y ciberseguridad, conforme a ${LAW.es[region]}. También [investiga](research): tiene dos proyectos de inteligencia artificial aplicada, uno en fase piloto y otro en fase de concepto.`],
                ['¿En qué países trabaja Elysium?', `En cualquiera, a distancia, y cada mercado tiene su propio sitio: ${sites.join('; ')}.`]
            ]
        };
    }

    if (lang === 'pt') {
        return {
            name,
            title: region === 'GLOBAL' ? 'Criação de sites no Brasil e em todo o mundo | Elysium λ' : `Criação de sites e desenvolvimento web ${at} | Elysium λ`,
            description: `A ${name} cria sites, marcações online e CRM à medida para empresas e empreendedores. Sem custos de desenvolvimento, a partir de 70 € por mês.`,
            keywords: `criação de sites ${at}, desenvolvimento web ${at}, empresa de desenvolvimento web, criação de websites, sites para empresas, CRM à medida, marcações online, ${name}, Daniel Morales Ávila`,
            servicesTitle: `Planos e preços de criação de sites ${at} | Elysium λ`,
            servicesDescription: `Planos da ${name}: ${pr.name}, ${pr.month} por mês; ${inf.name}, ${inf.month}; ${eco.name}, ${eco.month}. O desenvolvimento do site está incluído na subscrição.`,
            heading: HEADING.pt[region],
            intro: `A ${name} desenha, desenvolve e mantém sites, sistemas de marcações e CRM à medida para ${CUSTOMERS.pt[region]}. O desenvolvimento não se cobra: está incluído numa subscrição mensal.`,
            faq: [
                ['O que é a Elysium e onde fica?', `A ${ORG.name} é uma empresa de desenvolvimento web e infraestrutura digital fundada em janeiro de 2026. Tem sede em Bragança, Portugal, e ${REACH.pt[region]}. Pode contactá-la em [${ORG.email}](contact) e no ${ORG.phone}, também por WhatsApp.`],
                ['Quem está por trás da Elysium?', `[Daniel Morales Ávila](danielalonzzo), fundador e engenheiro informático. É costa-riquenho, estudou Engenharia Informática na ULACIT, em San José, fez Erasmus+ em Bragança e vive nesta cidade portuguesa. Desenha e programa cada projeto e fala diretamente com cada cliente, da primeira análise à formação da equipa.`],
                [`Quanto custa um site${region === 'GLOBAL' ? '' : ` ${at}`} com a Elysium?`, `Não se paga a construção: o desenvolvimento está incluído na [subscrição](services). O plano ${pr.name} inclui o site por ${pr.month} por mês ou ${pr.year} por ano. ${inf.name}, por ${inf.month} por mês ou ${inf.year} por ano, acrescenta vários idiomas e modo claro e escuro. ${eco.name}, por ${eco.month} por mês ou ${eco.year} por ano, acrescenta marcações online, área de clientes, CRM e pagamentos. Para um site que já existe, ${h.name} custa ${h.year} por ano.`],
                ['Como trabalha a Elysium?', 'Em dez passos. Primeiro estuda como funciona a empresa e que problema é preciso resolver; depois propõe a arquitetura e a tecnologia, desenvolve, testa e audita; no fim entrega o sistema e dá formação à equipa. O trabalho é feito à distância e os pedidos têm resposta no prazo de 24 horas.'],
                ['A Elysium é de confiança? Tem experiência?', `Sim, e pode ser verificado. Estes projetos estão online, são usados por negócios reais e cada site identifica a Elysium no rodapé ou no código: ${clientsSentence(region, lang)}. Veem-se no [portefólio](portfolio), e quatro pessoas que os usam contam a sua experiência com nome e apelido: ${REVIEW_LINKS} e [Jared Morales Ávila](review-jmorales).`],
                ['O que desenvolve a Elysium além de sites?', `Sistemas de marcações com lembretes, CRM à medida, áreas privadas para clientes, pagamentos online, bases de dados na cloud e cibersegurança, em conformidade com ${LAW.pt[region]}. Também faz [investigação](research): tem dois projetos de inteligência artificial aplicada, um em fase piloto e outro em fase de conceito.`],
                ['Em que países trabalha a Elysium?', `Em qualquer um, à distância, e cada mercado tem o seu próprio site: ${sites.join('; ')}.`]
            ]
        };
    }

    return {
        name,
        title: `Web design and development ${at} | Elysium λ`,
        description: `${name} builds websites, online booking and bespoke CRM for businesses and entrepreneurs. No development cost, from €70 a month.`,
        keywords: `web development ${at}, web design ${at}, web development company, websites for small businesses, bespoke CRM, online booking, ${name}, Daniel Morales Ávila`,
        servicesTitle: `Web development plans and prices ${at} | Elysium λ`,
        servicesDescription: `${name} plans: ${pr.name}, ${pr.month} a month; ${inf.name}, ${inf.month}; ${eco.name}, ${eco.month}. Website development is included in the subscription.`,
        heading: HEADING.en[region],
        intro: `${name} designs, builds and maintains websites, booking systems and bespoke CRM for ${CUSTOMERS.en[region]}. Development is not charged: it is included in a monthly subscription.`,
        faq: [
            ['What is Elysium and where is it based?', `${ORG.name} is a web development and digital infrastructure company founded in January 2026. It is based in Bragança, Portugal, and ${REACH.en[region]}. It can be reached at [${ORG.email}](contact) and on ${ORG.phone}, also on WhatsApp.`],
            ['Who is behind Elysium?', '[Daniel Morales Ávila](danielalonzzo), founder and computer science engineer: Costa Rican, a graduate in Computer Science Engineering from ULACIT in San José, and based in Bragança, Portugal. Daniel designs and builds every project and deals with each client directly, from the first analysis to training the team.'],
            [`How much does a website cost${region === 'GLOBAL' || region === 'EU' ? '' : ` ${at}`} with Elysium?`, `There is no charge for building it: development is included in the [subscription](services). The ${pr.name} plan includes the website for ${pr.month} a month or ${pr.year} a year. ${inf.name}, at ${inf.month} a month or ${inf.year} a year, adds several languages and light and dark modes. ${eco.name}, at ${eco.month} a month or ${eco.year} a year, adds online booking, a client area, CRM and payments. For a website that already exists, ${h.name} costs ${h.year} a year.`],
            ['How does Elysium work?', 'In ten steps. It first studies how the business works and which problem needs solving; it then proposes the architecture and the technology, builds, tests and audits; finally, it hands over the system and trains the team. The work is done remotely and enquiries are answered within 24 hours.'],
            ['Is Elysium trustworthy? Does it have experience?', `Yes, and it can be checked. These projects are online, real businesses use them and each website credits Elysium in its footer or its source: ${clientsSentence(region, lang)}. They are in the [portfolio](portfolio), and four people who use them describe their experience under their own names: ${REVIEW_LINKS} and [Jared Morales Ávila](review-jmorales).`],
            ['What does Elysium build besides websites?', `Booking systems with reminders, bespoke CRM, private client areas, online payments, cloud databases and cybersecurity, in line with ${LAW.en[region]}. It also does [research](research): it has two applied artificial intelligence projects, one in pilot phase and one in concept phase.`],
            ['Which countries does Elysium work in?', `Any country, remotely, and each market has its own website: ${sites.join('; ')}.`]
        ]
    };
}

/** El método de trabajo, tal como lo publica la portada. */
export const METHOD = Object.freeze({
    en: ['Current operating environment: data flows, daily processes and industry context', 'State of the art and limitations: the technology the company already uses', 'Critical variables: manual processes, data handling and weak points', 'Problem definition: what the new system has to solve', 'Impact: less risk, less downtime and more digital presence', 'Architecture: an online ecosystem, a bespoke CRM or a redesign', 'Technology selection: security, databases and integrations', 'Design, development and database', 'Quality control and audit: tests, access control and legal compliance', 'Handover and training of the client’s team'],
    es: ['Entorno operativo actual: flujos de datos, procesos diarios y contexto del sector', 'Estado del arte y limitaciones: la tecnología que la empresa ya usa', 'Variables críticas: procesos manuales, manejo de datos y puntos débiles', 'Definición del problema: qué tiene que resolver el sistema nuevo', 'Impacto: menos riesgos, menos tiempos muertos y más presencia digital', 'Arquitectura: un ecosistema en línea, un CRM a medida o un rediseño', 'Selección de tecnologías: seguridad, bases de datos e integraciones', 'Diseño, desarrollo y base de datos', 'Control de calidad y auditoría: pruebas, control de accesos y cumplimiento legal', 'Entrega y preparación del equipo del cliente'],
    pt: ['Ambiente operativo atual: fluxos de dados, processos diários e contexto do setor', 'Estado da arte e limitações: a tecnologia que a empresa já usa', 'Variáveis críticas: processos manuais, tratamento de dados e pontos fracos', 'Definição do problema: o que o novo sistema tem de resolver', 'Impacto: menos riscos, menos tempos mortos e mais presença digital', 'Arquitetura: um ecossistema online, um CRM à medida ou um redesenho', 'Seleção de tecnologias: segurança, bases de dados e integrações', 'Design, desenvolvimento e base de dados', 'Controlo de qualidade e auditoria: testes, controlo de acessos e conformidade legal', 'Entrega e formação da equipa do cliente']
});

/** Lo que dice cada región de su marco legal, para los llms*.txt. */
export function legal(region, lang) {
    const law = {
        en: { CR: 'Law No. 8968 (PRODHAB), the GDPR and Law No. 7472, with a right of withdrawal of 8 working days', PT: 'the GDPR, Law No. 58/2019 (CNPD) and Decree-Law No. 24/2014, with a right of withdrawal of 14 days', ES: 'the GDPR, the LOPDGDD (AEPD) and Royal Legislative Decree 1/2007, with a right of withdrawal of 14 days', EU: 'the GDPR and Directive 2011/83/EU, with a right of withdrawal of 14 days', GLOBAL: 'the GDPR and Directive 2011/83/EU, with a right of withdrawal of 14 days for consumers in the European Union' },
        es: { CR: 'la Ley N.º 8968 (PRODHAB), el RGPD y la Ley N.º 7472, con un derecho de retracto de 8 días hábiles', PT: 'el RGPD, la Ley n.º 58/2019 (CNPD) y el Decreto-Ley n.º 24/2014, con 14 días de desistimiento', ES: 'el RGPD, la LOPDGDD (AEPD) y el Real Decreto Legislativo 1/2007, con 14 días de desistimiento', EU: 'el RGPD y la Directiva 2011/83/UE, con 14 días de desistimiento', GLOBAL: 'el RGPD y, para consumidores de Costa Rica, la Ley N.º 8968 y la Ley N.º 7472' },
        pt: { CR: 'a Lei n.º 8968 (PRODHAB), o RGPD e a Lei n.º 7472', PT: 'o RGPD, a Lei n.º 58/2019 (CNPD) e o Decreto-Lei n.º 24/2014, com 14 dias de livre resolução', ES: 'o RGPD, a LOPDGDD (AEPD) e o Real Decreto Legislativo 1/2007, com 14 dias de livre resolução', EU: 'o RGPD e a Diretiva 2011/83/UE, com 14 dias de livre resolução', GLOBAL: 'o RGPD e a Diretiva 2011/83/UE, com 14 dias de livre resolução para consumidores da União Europeia' }
    };
    return law[lang][region];
}
