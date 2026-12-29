export const BRAND = 'Centro Veterinário Dr. Nuno Morais & Alfavet';
export const BRAND_SHORT = 'Dr. Nuno Morais';
export const TAGLINE = 'Macedo de Cavaleiros & Alfândega da Fé';
export const COMPANY_LEGAL_NAME = 'Centro Veterinário Dr. Nuno Morais | Alfavet – Dra. Inês Pinto';
export const TECHNICAL_DIRECTOR = 'Dr. Nuno Morais (Macedo) · Dra. Inês Francisca Tomé Pinto (Alfavet)';
export const DGAV_LICENSE = 'CAMV Macedo | PT10118CN (Alfavet)';
export const ADDRESS_STREET = 'Avenida D. Nuno Álvares Pereira, n.º 37';
export const ADDRESS_POSTAL = '5340-202';
export const ADDRESS_CITY = 'Macedo de Cavaleiros';
export const ADDRESS_REGION = 'Terras de Cavaleiros & Serra de Bornes · Bragança';
export const ADDRESS_COUNTRY = 'Portugal';
export const FULL_ADDRESS = 'Av. D. Nuno Álvares Pereira, n.º 37, 5340-202 Macedo de Cavaleiros | Mercado Municipal, Loja 32, 5350-001 Alfândega da Fé';

export const GPS_LAT = 41.5382;
export const GPS_LNG = -6.9611;
export const MAP = 'https://www.google.com/maps/search/?api=1&query=Avenida+D.+Nuno+Alvares+Pereira+37+5340-202+Macedo+de+Cavaleiros';
export const MAP_EMBED = `https://maps.google.com/maps?q=${GPS_LAT},${GPS_LNG}&hl=pt&z=16&output=embed`;

export const PHONE = '(+351) 963 057 504';
export const PHONE_RAW = '+351963057504';
export const EMAIL = 'cvalfandegadafe@gmail.com';
export const WEBSITE = 'https://nunomoraisvet.pt';
export const WHATSAPP = 'https://wa.me/351963057504';

export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === '1';
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const url = (path: string) => BASE + path;
export const ORIGIN = STATIC_SITE ? 'https://elysiumdr.eu' + BASE : (process.env.NEXT_PUBLIC_ORIGIN || 'https://nunomoraisvet.pt');

export const CLINIC_PROFILES = {
  macedo: {
    id: 'macedo',
    shortName: 'Dr. Nuno Morais',
    brandName: 'Centro Veterinário Dr. Nuno Morais',
    city: 'Macedo de Cavaleiros',
    dgav: 'CAMV Macedo de Cavaleiros',
    director: 'Dr. Nuno Morais (Médico Veterinário)',
    street: 'Avenida D. Nuno Álvares Pereira, n.º 37',
    postal: '5340-202 Macedo de Cavaleiros',
    phone: '+351 963 057 504',
    phoneAlt: '+351 939 013 669',
    phoneRaw: '+351963057504',
    email: 'contacto@nunomoraisvet.pt',
    whatsapp: 'https://wa.me/351963057504',
    hours: 'Segunda a Sexta: 09:00–19:00 · Sábado: 09:00–12:00',
    map: 'https://www.google.com/maps/search/?api=1&query=Avenida+D.+Nuno+Alvares+Pereira+37+5340-202+Macedo+de+Cavaleiros',
    lat: 41.5382,
    lng: -6.9611,
    lead: 'Principal centro médico-veterinário privado em Macedo de Cavaleiros, sob direção do Dr. Nuno Morais. Horário alargado de segunda a sábado para animais de companhia, cães de trabalho/caça e dispensação de produtos zoosanitários.',
  },
  alfavet: {
    id: 'alfavet',
    shortName: 'Alfavet · Alfândega da Fé',
    brandName: 'Alfavet – Centro Veterinário de Alfândega da Fé',
    city: 'Alfândega da Fé',
    dgav: 'CAMV DGAV PT10118CN · Rede AMTQT',
    director: 'Dra. Inês Francisca Tomé Pinto (Diretora Clínica)',
    street: 'Mercado Municipal, Loja n.º 32',
    postal: '5350-001 Alfândega da Fé',
    phone: '+351 912 293 339',
    phoneAlt: '+351 912 293 339',
    phoneRaw: '+351912293339',
    email: 'cvalfandegadafe@gmail.com',
    whatsapp: 'https://wa.me/351912293339',
    hours: 'Segunda a Sexta: 09:30–13:00 | 14:30–18:30 · Sábado por marcação',
    map: 'https://www.google.com/maps/search/?api=1&query=Mercado+Municipal+5350-001+Alfandega+da+Fe',
    lat: 41.3442,
    lng: -6.9608,
    lead: 'Único Centro de Atendimento Médico-Veterinário privado acreditado pela DGAV (PT10118CN) no concelho de Alfândega da Fé, sob direção da Dra. Inês Francisca Tomé Pinto. Aderente à Rede de Esterilização da Terra Quente Transmontana (AMTQT).',
  },
};

export const SEDES = [
  {
    id: 'macedo',
    name: 'Macedo de Cavaleiros · Dr. Nuno Morais',
    phone: '+351 963 057 504 / +351 939 013 669',
    address: 'Avenida D. Nuno Álvares Pereira, n.º 37, 5340-202 Macedo de Cavaleiros',
    en: 'Av. D. Nuno Álvares Pereira, 37, 5340-202 Macedo de Cavaleiros',
    map: CLINIC_PROFILES.macedo.map,
    hours: CLINIC_PROFILES.macedo.hours,
    enHours: 'Mon–Fri: 09:00–19:00 · Sat: 09:00–12:00',
  },
  {
    id: 'alfavet',
    name: 'Alfândega da Fé · Alfavet (Dra. Inês Pinto)',
    phone: '+351 912 293 339',
    address: 'Mercado Municipal, Loja n.º 32, 5350-001 Alfândega da Fé',
    en: 'Mercado Municipal, Shop 32, 5350-001 Alfândega da Fé',
    map: CLINIC_PROFILES.alfavet.map,
    hours: CLINIC_PROFILES.alfavet.hours,
    enHours: 'Mon–Fri: 09:30–13:00 | 14:30–18:30',
  },
] as const;

export const CRM_PROFILES = [
  {
    id: 'macedo',
    shortName: 'Dr. Nuno Morais',
    brandName: 'Centro Veterinário Dr. Nuno Morais (Macedo de Cavaleiros)',
    city: 'Macedo de Cavaleiros',
    dgav: 'CAMV Macedo de Cavaleiros',
    director: 'Dr. Nuno Morais',
    phone: '+351 963 057 504',
    email: 'contacto@nunomoraisvet.pt',
    whatsapp: 'https://wa.me/351963057504',
    sedes: [
      {
        id: 'macedo',
        name: 'Macedo de Cavaleiros (Av. D. Nuno Álvares Pereira, 37)',
        address: 'Avenida D. Nuno Álvares Pereira, n.º 37, 5340-202 Macedo de Cavaleiros',
        phone: '+351 963 057 504 / +351 939 013 669',
        hours: 'Seg–Sex: 09:00–19:00 · Sáb: 09:00–12:00',
      },
    ],
    services: [
      'Consulta de Clínica Médica & Preventiva',
      'Vacinação Antirrábica, Polivalente & Leishmaniose',
      'Identificação Eletrónica SIAC (Microchip)',
      'Pequena Cirurgia & Tratamentos Ambulatórios',
      'Profilaxia para Cães de Trabalho e Caça & Zoosanitários',
    ],
    pets: [
      { id: 'p1', owner: 'c1', ownerName: 'Vítor Hugo Rodrigues', name: 'Azibo', species: 'Cão', breed: 'Braco Alemão', microchip: '620098100310942', age: '3 anos', weight: '27,5 kg', vaccines: 'Em dia (Raiva + Leishmaniose)', nextVaccine: '2027-06-15', sede: 'Macedo de Cavaleiros', plan: 'Plano Cão Ativo / Caça' },
      { id: 'p2', owner: 'c2', ownerName: 'Carla Sofia Afonso', name: 'Kika', species: 'Gato', breed: 'Europeu Comum', microchip: '620098100422180', age: '5 anos', weight: '4,1 kg', vaccines: 'Reforço Anual em dia', nextVaccine: '2027-02-20', sede: 'Macedo de Cavaleiros', plan: 'Plano Preventivo Anual' },
    ],
    clients: [
      { id: 'c1', name: 'Vítor Hugo Rodrigues', nif: '219 402 881', email: 'vhrodrigues.mc@sapo.pt', phone: '+351 965 110 293', concelho: 'Macedo de Cavaleiros', status: 'active', plan: 'Plano Cão Ativo / Zoosanitários', licenseCode: 'NM-2026-3011', balanceEur: 0, petsCount: 2 },
      { id: 'c2', name: 'Carla Sofia Afonso', nif: '241 889 102', email: 'carlasofia.afonso@gmail.com', phone: '+351 934 881 029', concelho: 'Macedo de Cavaleiros', status: 'attention', plan: 'Plano Preventivo Anual', licenseCode: 'NM-2026-3049', balanceEur: 35, petsCount: 1 },
    ],
    bookings: [
      { id: 'b1', day: '2026-11-19', time: '09:30', service: 'Vacinação + Desparasitação Cão de Caça', sede: 'Macedo de Cavaleiros', petName: 'Azibo', clientName: 'Vítor Hugo Rodrigues', doctor: 'Dr. Nuno Morais', priceEur: 48, status: 'confirmed' },
      { id: 'b2', day: '2026-11-19', time: '11:30', service: 'Consulta Médica & Tratamento Ambulatório', sede: 'Macedo de Cavaleiros', petName: 'Kika', clientName: 'Carla Sofia Afonso', doctor: 'Dr. Nuno Morais', priceEur: 35, status: 'requested' },
    ],
    leads: [
      { id: 'l1', fullName: 'Fernando Mesquita', phone: '+351 962 410 992', email: 'fmesquita.macedo@gmail.com', petSummary: 'Matilha 3 Podengos · Vacinação + Desparasitação + SIAC', sede: 'Macedo de Cavaleiros', score: 95, stage: 'novo', estimatedEur: 145, notes: 'Procura pack anual de profilaxia e desparasitantes.' },
    ],
    products: [
      { id: 'i1', name: 'Coleira Ectoparasiticida Longa Duração (8 Meses)', sku: 'ZOO-MC-01', lot: 'LT-9012', stock: 3, minimum: 8, expiry: '2027-09-30', category: 'Produtos Zoosanitários', priceEur: 34 },
      { id: 'i2', name: 'Vacina Raiva + Identificação Eletrónica SIAC', sku: 'VAC-MC-04', lot: 'VR-4412', stock: 16, minimum: 6, expiry: '2027-06-30', category: 'Imunológicos DGAV', priceEur: 30 },
    ],
    records: [
      { id: 'r1', petId: 'p1', petName: 'Azibo', kind: 'Exame Pré-Época & Profilaxia', doctor: 'Dr. Nuno Morais', sede: 'Macedo de Cavaleiros', note: 'Excelente condição corporal. Desparasitação interna e externa reforçada e rastreio de hemoparasitas negativo.', created: '2026-11-12T10:00:00Z' },
    ],
    inquiries: [
      { id: 'q1', name: 'Fernando Mesquita', phone: '+351 962 410 992', email: 'fmesquita.macedo@gmail.com', pet_name: '3 Podengos', topic: 'Vacinação & Microchip SIAC', sede: 'Macedo de Cavaleiros', message: 'Bom dia Dr. Nuno, têm disponibilidade sábado de manhã para vacinar e colocar microchip em dois cachorros?', created: '2026-11-18T08:45:00Z', unread: true },
    ],
    submissions: [
      { id: 's1', clientId: 'c2', clientName: 'Carla Sofia Afonso', petName: 'Kika', method: 'MB WAY', reference: 'MBW-44102', amountEur: 35, concept: 'Consulta Médica Ambulatória', submittedAt: '2026-11-18 11:20', status: 'pending' },
    ],
  },
  {
    id: 'alfavet',
    shortName: 'Alfavet · Dra. Inês Pinto',
    brandName: 'Alfavet – Centro Veterinário de Alfândega da Fé',
    city: 'Alfândega da Fé',
    dgav: 'PT10118CN',
    director: 'Dra. Inês Francisca Tomé Pinto',
    phone: '+351 912 293 339',
    email: 'cvalfandegadafe@gmail.com',
    whatsapp: 'https://wa.me/351912293339',
    sedes: [
      {
        id: 'alfavet',
        name: 'Alfândega da Fé (Mercado Municipal, Loja 32)',
        address: 'Mercado Municipal, Loja n.º 32, 5350-001 Alfândega da Fé',
        phone: '+351 912 293 339',
        hours: 'Seg–Sex: 09:30–13:00 | 14:30–18:30',
      },
    ],
    services: [
      'Consultas de Animais de Companhia',
      'Cirurgia de Esterilização (Protocolo AMTQT / Município)',
      'Vacinação, Desparasitação & Microchip SIAC',
      'Cuidados Primários & Aconselhamento Nutricional',
    ],
    pets: [
      { id: 'p10', owner: 'c10', ownerName: 'Maria de Lurdes Sá', name: 'Boneca', species: 'Cão', breed: 'Cruzado Pequeno Porte', microchip: '620098100661209', age: '2 anos', weight: '6,4 kg', vaccines: 'Em dia', nextVaccine: '2027-04-12', sede: 'Alfândega da Fé', plan: 'Protocolo Esterilização AMTQT' },
      { id: 'p11', owner: 'c11', ownerName: 'Tiago Cordeiro', name: 'Simba', species: 'Gato', breed: 'Europeu Laranja', microchip: '620098100772194', age: '1 ano', weight: '3,9 kg', vaccines: 'Reforço Pendente', nextVaccine: '2026-11-25', sede: 'Alfândega da Fé', plan: 'Plano Preventivo Alfavet' },
    ],
    clients: [
      { id: 'c10', name: 'Maria de Lurdes Sá', nif: '188 302 914', email: 'lurdes.sa.af@sapo.pt', phone: '+351 914 882 310', concelho: 'Alfândega da Fé', status: 'active', plan: 'Protocolo Municipal AMTQT', licenseCode: 'ALFA-2026-1104', balanceEur: 0, petsCount: 1 },
      { id: 'c11', name: 'Tiago Cordeiro', nif: '254 910 388', email: 'tiago.cordeiro@gmail.com', phone: '+351 967 221 094', concelho: 'Alfândega da Fé', status: 'attention', plan: 'Plano Preventivo Alfavet', licenseCode: 'ALFA-2026-1129', balanceEur: 32, petsCount: 1 },
    ],
    bookings: [
      { id: 'b10', day: '2026-11-19', time: '10:00', service: 'Cirurgia de Esterilização (Protocolo AMTQT)', sede: 'Alfândega da Fé', petName: 'Boneca', clientName: 'Maria de Lurdes Sá', doctor: 'Dra. Inês Pinto', priceEur: 75, status: 'confirmed' },
      { id: 'b11', day: '2026-11-19', time: '15:30', service: 'Vacinação Felina + Desparasitação', sede: 'Alfândega da Fé', petName: 'Simba', clientName: 'Tiago Cordeiro', doctor: 'Dra. Inês Pinto', priceEur: 32, status: 'requested' },
    ],
    leads: [
      { id: 'l10', fullName: 'Susana Trindade', phone: '+351 918 772 301', email: 'susanatrindade.af@gmail.com', petSummary: 'Cadela 8 meses · Esterilização Protocolo Município de Alfândega da Fé', sede: 'Alfândega da Fé', score: 97, stage: 'novo', estimatedEur: 80, notes: 'Submeteu pedido online para vaga de esterilização.' },
    ],
    products: [
      { id: 'i10', name: 'Kit Cirúrgico Esterilização + Sutura Absorvível', sku: 'CIR-AF-01', lot: 'AF-2608', stock: 4, minimum: 6, expiry: '2028-01-30', category: 'Material Cirúrgico', priceEur: 22 },
    ],
    records: [
      { id: 'r10', petId: 'p10', petName: 'Boneca', kind: 'Avaliação Pré-Operatória AMTQT', doctor: 'Dra. Inês Francisca Tomé Pinto', sede: 'Alfândega da Fé', note: 'Apta para ovariohisterectomia eletiva. Tutora informada sobre protocolo de jejum.', created: '2026-11-15T11:30:00Z' },
    ],
    inquiries: [
      { id: 'q10', name: 'Susana Trindade', phone: '+351 918 772 301', email: 'susanatrindade.af@gmail.com', pet_name: 'Mel (Cadela, 8 meses)', topic: 'Apoio à Esterilização AMTQT', sede: 'Alfândega da Fé', message: 'Boa tarde Dra. Inês, que documentos devo levar à Loja 32 do Mercado Municipal para inscrever a Mel na campanha de esterilização?', created: '2026-11-18T10:12:00Z', unread: true },
    ],
    submissions: [
      { id: 's10', clientId: 'c11', clientName: 'Tiago Cordeiro', petName: 'Simba', method: 'MB WAY', reference: 'MBW-77319', amountEur: 32, concept: 'Consulta & Vacinação Felina', submittedAt: '2026-11-18 12:05', status: 'pending' },
    ],
  },
];

export interface BusinessStatus {
  isOpen: boolean;
  state: 'open' | 'lunch' | 'closed';
  text: string;
  badge: string;
  next: string;
}

export function getBusinessStatus(): BusinessStatus {
  return {
    isOpen: true,
    state: 'open',
    badge: 'Horário Alargado',
    text: 'Seg–Sex: 09:00–19:00 · Sáb: 09:00–12:00',
    next: '19:00',
  };
}

export const services = [
  {
    id: 'consultas',
    category: 'clinica',
    name: 'Consultas de Clínica Médica & Preventiva',
    en: 'General & Preventive Veterinary Care',
    tag: 'MACEDO DE CAVALEIROS & ALFÂNDEGA DA FÉ',
    text: 'Atendimento médico-veterinário próximo e rigoroso para cães e gatos, com diagnóstico precoce e planos de saúde ajustados a cada fase de vida.',
    english: 'Close, thorough veterinary care for dogs and cats with early diagnosis and life-stage health plans.',
    icon: 'Stethoscope',
  },
  {
    id: 'vacinacao-siac',
    category: 'clinica',
    name: 'Vacinação, Desparasitação & Microchip SIAC',
    en: 'Vaccination, Deworming & SIAC Microchip',
    tag: 'IMUNIZAÇÃO & IDENTIFICAÇÃO',
    text: 'Vacinação antirrábica e polivalente, prevenção de Leishmaniose, desparasitação interna/externa e registo eletrónico SIAC.',
    english: 'Rabies and polyvalent vaccination, Leishmaniasis prophylaxis, deworming and SIAC microchip registration.',
    icon: 'ShieldCheck',
  },
  {
    id: 'cirurgia-amtqt',
    category: 'clinica',
    name: 'Pequena Cirurgia & Esterilizações (Protocolo AMTQT)',
    en: 'Minor Surgery & Municipal Neutering Protocols',
    tag: 'CIRURGIA & PROTOCOLOS OFICIAIS',
    text: 'Intervenções cirúrgicas, suturas, tratamentos ambulatórios em Macedo de Cavaleiros e protocolo oficial de esterilização AMTQT na Alfavet (DGAV PT10118CN).',
    english: 'Outpatient surgical care in Macedo de Cavaleiros and accredited AMTQT neutering procedures at Alfavet (DGAV PT10118CN).',
    icon: 'HeartPulse',
  },
  {
    id: 'zoosanitarios',
    category: 'agropecuaria',
    name: 'Cães de Trabalho/Caça & Produtos Zoosanitários',
    en: 'Working/Hunting Dogs & Zoosanitary Products',
    tag: 'SANIDADE & PROFILAXIA DE CAMPO',
    text: 'Programas sanitários para cães de caça e guarda, nutrição de alta energia e dispensação de produtos zoosanitários autorizados.',
    english: 'Health programs for working and hunting dogs, high-energy clinical nutrition and authorized zoosanitary supplies.',
    icon: 'ShoppingBag',
  },
];
