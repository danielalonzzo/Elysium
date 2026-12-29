export const BRAND = 'Dr. 4 Patas (Mirandela) & Consultório Veterinário de Mogadouro';
export const BRAND_SHORT = 'Dr. 4 Patas';
export const TAGLINE = 'Urgências 24h · Fisioterapia · Pet Hotel · Diagnóstico Avançado';
export const COMPANY_LEGAL_NAME = 'CAMV Dr. 4 Patas (Mirandela) | Consultório Veterinário de Mogadouro';
export const TECHNICAL_DIRECTOR = 'Dra. Madalena Lemos (Dr. 4 Patas) · Dra. Sónia Borges (Mogadouro)';
export const DGAV_LICENSE = 'CAMV Cheque Veterinário OMV · Urgências 24h';
export const ADDRESS_STREET = 'Rua Simão Marques Pinheiro, n.º 9, R/C Esq.';
export const ADDRESS_POSTAL = '5370-479';
export const ADDRESS_CITY = 'Mirandela';
export const ADDRESS_REGION = 'Distrito de Bragança · Trás-os-Montes';
export const ADDRESS_COUNTRY = 'Portugal';
export const FULL_ADDRESS = 'Rua Simão Marques Pinheiro, 9, 5370-479 Mirandela | Rua Capitão Cruz, 40/72, 5200-222 Mogadouro';

export const GPS_LAT = 41.4851;
export const GPS_LNG = -7.1869;
export const MAP = 'https://www.google.com/maps/search/?api=1&query=Rua+Simao+Marques+Pinheiro+9+5370-479+Mirandela';
export const MAP_EMBED = `https://maps.google.com/maps?q=${GPS_LAT},${GPS_LNG}&hl=pt&z=16&output=embed`;

export const PHONE = '(+351) 938 966 650';
export const PHONE_RAW = '+351938966650';
export const EMAIL = 'vet@dr4patas.pt';
export const WEBSITE = 'https://www.dr4patas.pt';
export const WHATSAPP = 'https://wa.me/351938966650';

export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === '1';
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const url = (path: string) => BASE + path;
export const ORIGIN = STATIC_SITE ? 'https://elysiumdr.eu' + BASE : (process.env.NEXT_PUBLIC_ORIGIN || 'https://www.dr4patas.pt');

export const CLINIC_PROFILES = {
  dr4patas: {
    id: 'dr4patas',
    shortName: 'Dr. 4 Patas · Mirandela',
    brandName: 'Dr. 4 Patas – Centro Veterinário e Hotel (Mirandela)',
    city: 'Mirandela',
    dgav: 'CAMV Urgências 24h · Cheque Veterinário OMV',
    director: 'Dra. Madalena Lemos (Diretora Clínica)',
    street: 'Rua Simão Marques Pinheiro, n.º 9, R/C Esq.',
    postal: '5370-479 Mirandela',
    phone: '+351 938 966 650 (Urgências 24h)',
    phoneRaw: '+351938966650',
    email: 'vet@dr4patas.pt',
    whatsapp: 'https://wa.me/351938966650',
    hours: 'Urgências 24 Horas / 365 Dias · Consultas, Reabilitação e Pet Hotel',
    map: 'https://www.google.com/maps/search/?api=1&query=Rua+Simao+Marques+Pinheiro+9+5370-479+Mirandela',
    lat: 41.4851,
    lng: -7.1869,
    lead: 'Referência distrital em Urgências Veterinárias 24 Horas, Animais Exóticos, Fisioterapia e Reabilitação Animal, Unidade Móvel ao Domicílio, Banhos/Tosquias, Dog Walking e Pet Hotel supervisionado sob direção da Dra. Madalena Lemos.',
  },
  mogadouro: {
    id: 'mogadouro',
    shortName: 'Vet Mogadouro · Dra. Sónia Borges',
    brandName: 'Consultório Veterinário de Mogadouro',
    city: 'Mogadouro',
    dgav: 'CAMV Mogadouro · Cheque Veterinário OMV',
    director: 'Dra. Sónia Borges (Diretora Clínica)',
    street: 'Rua Capitão Cruz, n.º 40 / 72',
    postal: '5200-222 Mogadouro',
    phone: '+351 919 863 635 / +351 279 342 377',
    phoneRaw: '+351919863635',
    email: 'soniaborges@hotmail.com',
    whatsapp: 'https://wa.me/351919863635',
    hours: 'Segunda a Sexta: 09:30–13:00 | 14:30–19:00 · Sábado: 09:30–13:00',
    map: 'https://www.google.com/maps/search/?api=1&query=Rua+Capitao+Cruz+40+5200-222+Mogadouro',
    lat: 41.3418,
    lng: -6.7135,
    lead: 'Centro médico-veterinário de referência no concelho de Mogadouro sob direção da Dra. Sónia Borges. Equipado com Raio-X Digital, Laboratório de Análises Clínicas próprio, Bloco Cirúrgico, Banhos e Tosquias e Cheque Veterinário OMV.',
  },
};

export const SEDES = [
  {
    id: 'dr4patas',
    name: 'Mirandela · Dr. 4 Patas (Centro Veterinário & Pet Hotel)',
    phone: '+351 938 966 650',
    address: 'Rua Simão Marques Pinheiro, n.º 9, R/C Esq., 5370-479 Mirandela',
    en: 'Rua Simão Marques Pinheiro, 9, 5370-479 Mirandela',
    map: CLINIC_PROFILES.dr4patas.map,
    hours: CLINIC_PROFILES.dr4patas.hours,
    enHours: '24/7 Veterinary Emergencies · Rehab & Pet Hotel',
  },
  {
    id: 'mogadouro',
    name: 'Mogadouro · Consultório Veterinário (Dra. Sónia Borges)',
    phone: '+351 919 863 635 | +351 279 342 377',
    address: 'Rua Capitão Cruz, n.º 40 / 72, 5200-222 Mogadouro',
    en: 'Rua Capitão Cruz, 40 / 72, 5200-222 Mogadouro',
    map: CLINIC_PROFILES.mogadouro.map,
    hours: CLINIC_PROFILES.mogadouro.hours,
    enHours: 'Mon–Fri: 09:30–13:00 | 14:30–19:00 · Sat: 09:30–13:00',
  },
] as const;

export const CRM_PROFILES = [
  {
    id: 'dr4patas',
    shortName: 'Dr. 4 Patas (Mirandela)',
    brandName: 'Dr. 4 Patas – Centro Veterinário e Hotel',
    city: 'Mirandela',
    dgav: 'CAMV Urgências 24h · Cheque Veterinário OMV',
    director: 'Dra. Madalena Lemos',
    phone: '+351 938 966 650',
    email: 'vet@dr4patas.pt',
    whatsapp: 'https://wa.me/351938966650',
    sedes: [
      {
        id: 'dr4patas',
        name: 'Mirandela · Centro Veterinário, Reabilitação & Pet Hotel',
        address: 'Rua Simão Marques Pinheiro, n.º 9, R/C Esq., 5370-479 Mirandela',
        phone: '+351 938 966 650 (Urgências 24h)',
        hours: 'Urgências 24h/365d · Consultas, Fisioterapia & Pet Hotel',
      },
    ],
    services: [
      'Urgências Veterinárias 24 Horas',
      'Pack Fisioterapia & Reabilitação Animal (5 ou 10 Sessões)',
      'Reserva Pet Hotel Supervisionado & Dog Walking',
      'Consulta de Animais Exóticos & Novos Animais de Companhia',
      'Unidade Móvel · Veterinário ao Domicílio',
      'Cirurgia, Ecografia, Radiologia Digital & Banhos/Tosquias',
    ],
    pets: [
      { id: 'p1', owner: 'c1', ownerName: 'Margarida Fonseca', name: 'Thor', species: 'Cão', breed: 'Golden Retriever', microchip: '620098100112948', age: '8 anos', weight: '31,0 kg', vaccines: 'Em dia', nextVaccine: '2027-05-01', sede: 'Mirandela · Dr. 4 Patas', plan: 'Pack 10 Sessões Fisioterapia (Sessão 6/10)' },
      { id: 'p2', owner: 'c2', ownerName: 'Pedro Miguel Esteves', name: 'Nala', species: 'Gato', breed: 'Siamês', microchip: '620098100294810', age: '3 anos', weight: '3,6 kg', vaccines: 'Em dia', nextVaccine: '2027-07-19', sede: 'Mirandela · Dr. 4 Patas', plan: 'Estadia Pet Hotel Felino (4 Noites)' },
      { id: 'p3', owner: 'c3', ownerName: 'Inês Barroso', name: 'Pipo', species: 'Exótico', breed: 'Papagaio Cinzento / Psitacídeo', microchip: '620098100881203', age: '4 anos', weight: '0,42 kg', vaccines: 'Controlo Exóticos em dia', nextVaccine: '2027-03-10', sede: 'Mirandela · Dr. 4 Patas', plan: 'Acompanhamento Exóticos' },
    ],
    clients: [
      { id: 'c1', name: 'Margarida Fonseca', nif: '229 841 092', email: 'margarida.fonseca@gmail.com', phone: '+351 916 402 819', concelho: 'Mirandela', status: 'active', plan: 'Pack 10 Sessões Fisioterapia & Reabilitação', licenseCode: 'DR4P-REHAB-2026-08', balanceEur: 0, petsCount: 1 },
      { id: 'c2', name: 'Pedro Miguel Esteves', nif: '248 119 304', email: 'pmesteves@outlook.pt', phone: '+351 938 110 492', concelho: 'Mirandela', status: 'attention', plan: 'Reserva Pet Hotel + Banho & Tosquia', licenseCode: 'DR4P-HOTEL-2026-19', balanceEur: 80, petsCount: 1 },
      { id: 'c3', name: 'Inês Barroso', nif: '261 409 882', email: 'ines.barroso@sapo.pt', phone: '+351 964 901 233', concelho: 'Vila Flor', status: 'active', plan: 'Consulta Especialidade Exóticos', licenseCode: 'DR4P-EXO-2026-04', balanceEur: 0, petsCount: 1 },
    ],
    bookings: [
      { id: 'b1', day: '2026-11-19', time: '10:00', service: 'Sessão 6/10 · Fisioterapia e Reabilitação Motora', sede: 'Mirandela · Dr. 4 Patas', petName: 'Thor', clientName: 'Margarida Fonseca', doctor: 'Dra. Madalena Lemos', priceEur: 35, status: 'confirmed' },
      { id: 'b2', day: '2026-11-19', time: '11:30', service: 'Check-in Pet Hotel + Banho Terapêutico', sede: 'Mirandela · Dr. 4 Patas', petName: 'Nala', clientName: 'Pedro Miguel Esteves', doctor: 'Dra. Madalena Lemos', priceEur: 80, status: 'requested' },
      { id: 'b3', day: '2026-11-19', time: '16:00', service: 'Unidade Móvel · Visita Veterinária ao Domicílio', sede: 'Mirandela · Dr. 4 Patas', petName: 'Pipo', clientName: 'Inês Barroso', doctor: 'Dra. Madalena Lemos', priceEur: 55, status: 'in_progress' },
    ],
    leads: [
      { id: 'l1', fullName: 'Sofia Quintela', phone: '+351 915 882 104', email: 'sofia.quintela@gmail.com', petSummary: 'Bulldog Francês · Pós-operatório hérnia discal (Pack 10 sessões Fisioterapia)', sede: 'Mirandela · Dr. 4 Patas', score: 98, stage: 'novo', estimatedEur: 320, notes: 'Pretende adquirir pacote de 10 sessões de reabilitação física com pagamento MB WAY.' },
      { id: 'l2', fullName: 'Ricardo Valente', phone: '+351 939 201 844', email: 'rvalente@hotmail.com', petSummary: '2 Cães · Reserva Pet Hotel Natal/Fim de Ano (6 noites)', sede: 'Mirandela · Dr. 4 Patas', score: 92, stage: 'triagem', estimatedEur: 190, notes: 'Validar boletim de vacinas (Tosse do Canil obrigatória) no Portal do Tutor.' },
    ],
    products: [
      { id: 'i1', name: 'Condroprotetor Articular Reabilitação (60 comp.)', sku: 'REH-4P-01', lot: 'LT-4409', stock: 3, minimum: 6, expiry: '2027-10-30', category: 'Fisioterapia & Articulações', priceEur: 42 },
      { id: 'i2', name: 'Alimentação Crítica Exóticos Herbívoros / Aves', sku: 'EXO-4P-03', lot: 'EX-1192', stock: 9, minimum: 4, expiry: '2027-07-15', category: 'Nutrição Exóticos', priceEur: 24 },
    ],
    records: [
      { id: 'r1', petId: 'p1', petName: 'Thor', kind: 'Sessão de Fisioterapia & Laserterapia (5/10)', doctor: 'Dra. Madalena Lemos', sede: 'Mirandela · Dr. 4 Patas', note: 'Melhoria acentuada da proprioceção posterior direita. Realizada laserterapia anti-inflamatória e exercícios em passadeira/proprioceção.', created: '2026-11-15T10:30:00Z' },
    ],
    inquiries: [
      { id: 'q1', name: 'Sofia Quintela', phone: '+351 915 882 104', email: 'sofia.quintela@gmail.com', pet_name: 'Gucci (Bulldog Francês)', topic: 'Pack Fisioterapia & Reabilitação', sede: 'Mirandela · Dr. 4 Patas', message: 'Boa tarde Dra. Madalena, como funciona o pacote de 10 sessões de fisioterapia para recuperação locomotora?', created: '2026-11-18T11:30:00Z', unread: true },
    ],
    submissions: [
      { id: 's1', clientId: 'c2', clientName: 'Pedro Miguel Esteves', petName: 'Nala', method: 'MB WAY', reference: 'MBW-55190', amountEur: 80, concept: 'Reserva 4 Noites Pet Hotel + Banho', submittedAt: '2026-11-18 13:10', status: 'pending' },
    ],
  },
  {
    id: 'mogadouro',
    shortName: 'Vet Mogadouro · Dra. Sónia Borges',
    brandName: 'Consultório Veterinário de Mogadouro',
    city: 'Mogadouro',
    dgav: 'CAMV Mogadouro · Cheque Veterinário OMV',
    director: 'Dra. Sónia Borges',
    phone: '+351 919 863 635',
    email: 'soniaborges@hotmail.com',
    whatsapp: 'https://wa.me/351919863635',
    sedes: [
      {
        id: 'mogadouro',
        name: 'Mogadouro (Rua Capitão Cruz, 40 / 72)',
        address: 'Rua Capitão Cruz, n.º 40 / 72, 5200-222 Mogadouro',
        phone: '+351 919 863 635 | +351 279 342 377',
        hours: 'Seg–Sex: 09:30–13:00 | 14:30–19:00 · Sáb: 09:30–13:00',
      },
    ],
    services: [
      'Consultas Veterinárias Personalizadas & Preventivas',
      'Exames de Diagnóstico (Raio-X Digital & Análises Clínicas)',
      'Cirurgia de Tecidos Moles & Esterilizações',
      'Higiene & Estética (Banhos e Tosquias)',
      'Cheque Veterinário OMV & Identificação SIAC',
    ],
    pets: [
      { id: 'p20', owner: 'c20', ownerName: 'António Augusto Machado', name: 'Farrusco', species: 'Cão', breed: 'Cão de Gado Transmontano', microchip: '620098100901244', age: '4 anos', weight: '52,0 kg', vaccines: 'Em dia (Raiva + Polivalente)', nextVaccine: '2027-04-18', sede: 'Mogadouro', plan: 'Plano Anual Diagnóstico & Prevenção' },
      { id: 'p21', owner: 'c21', ownerName: 'Helena Isabel Pires', name: 'Mia', species: 'Gato', breed: 'Europeu Comum', microchip: '620098100948112', age: '2 anos', weight: '3,5 kg', vaccines: 'Reforço Pendente', nextVaccine: '2026-11-24', sede: 'Mogadouro', plan: 'Pack Banhos, Tosquias & Prevenção' },
    ],
    clients: [
      { id: 'c20', name: 'António Augusto Machado', nif: '192 440 812', email: 'aamachado.mog@sapo.pt', phone: '+351 918 302 911', concelho: 'Mogadouro', status: 'active', plan: 'Plano Anual Mogadouro', licenseCode: 'MOG-2026-4012', balanceEur: 0, petsCount: 1 },
      { id: 'c21', name: 'Helena Isabel Pires', nif: '239 810 442', email: 'helenapires.mog@gmail.com', phone: '+351 963 771 028', concelho: 'Mogadouro', status: 'attention', plan: 'Cheque Veterinário OMV + Tosquia', licenseCode: 'MOG-2026-4088', balanceEur: 40, petsCount: 1 },
    ],
    bookings: [
      { id: 'b20', day: '2026-11-19', time: '10:00', service: 'Raio-X Digital + Análises Bioquímicas', sede: 'Mogadouro', petName: 'Farrusco', clientName: 'António Augusto Machado', doctor: 'Dra. Sónia Borges', priceEur: 65, status: 'confirmed' },
      { id: 'b21', day: '2026-11-19', time: '15:00', service: 'Banho, Tosquia Higiénica & Vacinação', sede: 'Mogadouro', petName: 'Mia', clientName: 'Helena Isabel Pires', doctor: 'Dra. Sónia Borges', priceEur: 40, status: 'requested' },
    ],
    leads: [
      { id: 'l20', fullName: 'Teresa Martins', phone: '+351 919 402 118', email: 'teresamartins.mog@gmail.com', petSummary: 'Cadela 1 ano · Cirurgia Esterilização + Análises Pré-Anestésicas', sede: 'Mogadouro', score: 94, stage: 'novo', estimatedEur: 115, notes: 'Pediu marcação online através do novo portal com domínio corporativo.' },
    ],
    products: [
      { id: 'i20', name: 'Painel Reagentes Bioquímica Pré-Cirúrgica', sku: 'LAB-MOG-02', lot: 'LB-8821', stock: 3, minimum: 6, expiry: '2027-05-30', category: 'Laboratório Clínico', priceEur: 28 },
    ],
    records: [
      { id: 'r20', petId: 'p20', petName: 'Farrusco', kind: 'Exame Radiográfico & Consulta', doctor: 'Dra. Sónia Borges', sede: 'Mogadouro', note: 'Radiografia coxofemoral sem sinais displásicos agudos. Mantém suplementação condroprotetora.', created: '2026-11-14T11:00:00Z' },
    ],
    inquiries: [
      { id: 'q20', name: 'Teresa Martins', phone: '+351 919 402 118', email: 'teresamartins.mog@gmail.com', pet_name: 'Estrela (Cadela, 1 ano)', topic: 'Cirurgia de Esterilização & Raio-X', sede: 'Mogadouro', message: 'Bom dia Dra. Sónia, gostaria de agendar as análises pré-cirúrgicas e a esterilização da Estrela na Rua Capitão Cruz.', created: '2026-11-18T09:50:00Z', unread: true },
    ],
    submissions: [
      { id: 's20', clientId: 'c21', clientName: 'Helena Isabel Pires', petName: 'Mia', method: 'MB WAY', reference: 'MBW-90124', amountEur: 40, concept: 'Banho, Tosquia & Desparasitação', submittedAt: '2026-11-18 14:15', status: 'pending' },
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
    badge: 'Urgências 24h Ativas',
    text: 'Urgências 24 Horas (+351 938 966 650) · Consultas & Pet Hotel',
    next: '24/7',
  };
}

export const services = [
  {
    id: 'urgencias-24h',
    category: 'clinica',
    name: 'Urgências 24 Horas & Diagnóstico por Imagem (RX / Eco)',
    en: '24/7 Emergency Care & Digital X-Ray / Ultrasound',
    tag: 'URGÊNCIAS 24H & IMAGIOLOGIA',
    text: 'Atendimento permanente de urgência 24h em Mirandela (Dr. 4 Patas) e diagnóstico completo com Raio-X e Análises Clínicas próprias em Mirandela e Mogadouro.',
    english: '24/7 emergency veterinary response in Mirandela and in-house Digital X-Ray and Clinical Lab in Mirandela and Mogadouro.',
    icon: 'HeartPulse',
  },
  {
    id: 'fisioterapia-reabilitacao',
    category: 'clinica',
    name: 'Fisioterapia, Reabilitação Animal & Animais Exóticos',
    en: 'Animal Physiotherapy, Rehab & Exotic Pets',
    tag: 'ESPECIALIDADES & PACOTES DE SESSÕES',
    text: 'Planos estruturados de recuperação ortopédica e neurológica com controlo de pacotes de sessões no Portal do Tutor, mais medicina de animais exóticos.',
    english: 'Structured orthopedic and neurological rehabilitation packages tracked in the Tutor Portal, plus exotic pet medicine.',
    icon: 'Stethoscope',
  },
  {
    id: 'pethotel-domicilio',
    category: 'agropecuaria',
    name: 'Pet Hotel, Dog Walking, Banhos/Tosquias & Domicílio',
    en: 'Pet Hotel, Dog Walking, Grooming & Home Visits',
    tag: 'HOTEL, ESTÉTICA & UNIDADE MÓVEL',
    text: 'Alojamento canino e felino supervisionado com reserva online de diárias, estética animal (banhos e tosquias) e unidade móvel equipada ao domicílio.',
    english: 'Supervised canine and feline boarding with online booking, grooming and equipped mobile home veterinary visits.',
    icon: 'PawPrint',
  },
  {
    id: 'cirurgia-chequevet',
    category: 'clinica',
    name: 'Cirurgia de Tecidos Moles & Cheque Veterinário OMV',
    en: 'Soft-Tissue Surgery & OMV Veterinary Voucher',
    tag: 'CIRURGIA SEGURA & OMV',
    text: 'Intervenções cirúrgicas com monitorização pré e pós-operatória rigorosa, registo SIAC e adesão ao programa Cheque Veterinário OMV.',
    english: 'Surgical procedures with pre- and post-operative monitoring, SIAC registration and OMV Cheque Veterinário support.',
    icon: 'ShieldCheck',
  },
];
