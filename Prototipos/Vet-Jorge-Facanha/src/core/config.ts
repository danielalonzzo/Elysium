export const BRAND = 'Centro Veterinário Dr. Jorge Façanha';
export const BRAND_SHORT = 'Dr. Jorge Façanha';
export const TAGLINE = 'Vila Flor · Carrazeda de Ansiães · Torre de Moncorvo';
export const COMPANY_LEGAL_NAME = 'Jorge Eduardo Claudino Façanha, Unipessoal Lda.';
export const TECHNICAL_DIRECTOR = 'Dr. Jorge Eduardo Claudino Façanha';
export const DGAV_LICENSE = 'PT10119CN';
export const ADDRESS_STREET = 'Rua do Hospital, n.º 12';
export const ADDRESS_POSTAL = '5360-372';
export const ADDRESS_CITY = 'Vila Flor';
export const ADDRESS_REGION = 'Vale do Tua & Douro Superior · Bragança';
export const ADDRESS_COUNTRY = 'Portugal';
export const FULL_ADDRESS = 'Rua do Hospital, n.º 12, 5360-372 Vila Flor | Rua Tenente Aviador Melo Rodrigues, n.º 85, 5140-060 Carrazeda de Ansiães';

export const GPS_LAT = 41.3069;
export const GPS_LNG = -7.1522;
export const MAP = 'https://www.google.com/maps/search/?api=1&query=Rua+do+Hospital+12+5360-372+Vila+Flor';
export const MAP_EMBED = `https://maps.google.com/maps?q=${GPS_LAT},${GPS_LNG}&hl=pt&z=15&output=embed`;

export const PHONE = '(+351) 939 414 816';
export const PHONE_RAW = '+351939414816';
export const EMAIL = 'jorgefacanha@hotmail.com';
export const WEBSITE = 'https://jorgefacanha.pt';
export const WHATSAPP = 'https://wa.me/351939414816';

export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === '1';
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const url = (path: string) => BASE + path;
export const ORIGIN = STATIC_SITE ? 'https://elysiumdr.eu' + BASE : (process.env.NEXT_PUBLIC_ORIGIN || 'https://jorgefacanha.pt');

export const SEDES = [
  {
    id: 'vila-flor',
    name: 'Vila Flor (Sede Principal)',
    phone: '+351 939 414 816',
    address: 'Rua do Hospital, n.º 12, 5360-372 Vila Flor',
    en: 'Rua do Hospital, 12, 5360-372 Vila Flor',
    map: 'https://www.google.com/maps/search/?api=1&query=Rua+do+Hospital+12+5360-372+Vila+Flor',
    hours: 'Seg, Qua e Sex: 09:30–13:00 | 14:30–19:00 · Sáb: 09:30–12:30 (Por marcação)',
    enHours: 'Mon, Wed & Fri: 09:30–13:00 | 14:30–19:00 · Sat: 09:30–12:30',
  },
  {
    id: 'carrazeda',
    name: 'Carrazeda de Ansiães',
    phone: '+351 939 414 816',
    address: 'Rua Tenente Aviador Melo Rodrigues, n.º 85, 5140-060 Carrazeda de Ansiães',
    en: 'Rua Tenente Aviador Melo Rodrigues, 85, 5140-060 Carrazeda de Ansiães',
    map: 'https://www.google.com/maps/search/?api=1&query=Rua+Tenente+Aviador+Melo+Rodrigues+85+5140-060+Carrazeda+de+Ansiaes',
    hours: 'Ter e Qui: 09:30–13:00 | 14:30–19:00 · Atendimento programado',
    enHours: 'Tue & Thu: 09:30–13:00 | 14:30–19:00 · Scheduled care',
  },
  {
    id: 'moncorvo',
    name: 'Torre de Moncorvo (Protocolo Municipal)',
    phone: '+351 939 414 816',
    address: 'Campanhas de Esterilização & Apoio Sanitário Municipal em Torre de Moncorvo / AMTQT',
    en: 'Municipal Neutering & Animal Health Protocol in Torre de Moncorvo / AMTQT',
    map: 'https://www.google.com/maps/search/?api=1&query=Torre+de+Moncorvo',
    hours: 'Vagas cirúrgicas e avaliações mediante agendamento prévio na plataforma',
    enHours: 'Surgical slots and evaluations by prior online appointment',
  },
] as const;

export interface BusinessStatus {
  isOpen: boolean;
  state: 'open' | 'lunch' | 'closed';
  text: string;
  badge: string;
  next: string;
}

export function getBusinessStatus(date = new Date()): BusinessStatus {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Lisbon',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const weekday = parts.find(p => p.type === 'weekday')?.value;
    const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
    const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
    const timeMinutes = hour * 60 + minute;

    const activeUnit = weekday === 'Tue' || weekday === 'Thu' ? 'Carrazeda de Ansiães' : 'Vila Flor';
    if (weekday === 'Sun') {
      return {
        isOpen: false,
        state: 'closed',
        badge: 'Domingo',
        text: 'Encerrado — Abre segunda-feira em Vila Flor às 09:30',
        next: 'Segunda-feira, 09:30',
      };
    }
    if (timeMinutes >= 9 * 60 + 30 && timeMinutes < 19 * 60) {
      return {
        isOpen: true,
        state: 'open',
        badge: activeUnit,
        text: `Atendimento hoje em ${activeUnit} · Agenda Multi-Sede ativa`,
        next: '19:00',
      };
    }
    return {
      isOpen: false,
      state: 'closed',
      badge: 'Marcação Online 24h',
      text: `Reserve vaga online para Vila Flor ou Carrazeda de Ansiães`,
      next: '09:30',
    };
  } catch {
    return {
      isOpen: true,
      state: 'open',
      badge: 'Multi-Sede',
      text: 'Vila Flor & Carrazeda de Ansiães',
      next: '09:30–19:00',
    };
  }
}

export const services = [
  {
    id: 'consultas',
    category: 'clinica',
    name: 'Consultas Multi-Sede (Vila Flor & Carrazeda)',
    en: 'Multi-Clinic Veterinary Consultations',
    tag: 'PROXIMIDADE EM 2 CONCELHOS',
    text: 'Observação clínica, medicina interna e preventiva nos consultórios de Vila Flor (Rua do Hospital, 12) e Carrazeda de Ansiães (Rua Ten. Aviador Melo Rodrigues, 85).',
    english: 'Clinical examinations, internal and preventive medicine in Vila Flor and Carrazeda de Ansiães.',
    icon: 'Stethoscope',
  },
  {
    id: 'esterilizacao',
    category: 'clinica',
    name: 'Cirurgia de Esterilização (Rede AMTQT & Municípios)',
    en: 'Surgical Neutering (AMTQT & Municipal Network)',
    tag: 'PROTOCOLOS MUNICIPAIS OFICIAIS',
    text: 'Centro acreditado na Rede de Apoio à Esterilização de Animais de Companhia da Terra Quente Transmontana (Vila Flor, Carrazeda de Ansiães e Torre de Moncorvo).',
    english: 'Accredited surgical center for municipal pet sterilization programs across Vila Flor, Carrazeda de Ansiães and Torre de Moncorvo.',
    icon: 'HeartPulse',
  },
  {
    id: 'vacinacao',
    category: 'clinica',
    name: 'Vacinação, Desparasitação & Identificação SIAC',
    en: 'Vaccination, Deworming & SIAC Microchip',
    tag: 'PROFILAXIA & REGISTO SIAC',
    text: 'Imunização anual, proteção contra Leishmaniose e parasitas externos, aplicação de microchip e emissão de boletim e passaporte europeu.',
    english: 'Annual vaccination, Leishmaniasis protection, microchip implantation and official SIAC registration.',
    icon: 'ShieldCheck',
  },
  {
    id: 'avaliacoes-dgav',
    category: 'agropecuaria',
    name: 'Avaliações Sanitárias & Pareceres Técnicos DGAV',
    en: 'Official DGAV Sanitary Evaluations',
    tag: 'REGISTO DGAV PT10119CN',
    text: 'Inspeções, atestados de saúde animal, acompanhamento de efetivos e responsabilidade técnica sob direção do Dr. Jorge Eduardo Claudino Façanha.',
    english: 'Official veterinary health certificates, sanitary inspections and technical direction by Dr. Jorge Eduardo Claudino Façanha.',
    icon: 'PawPrint',
  },
];
