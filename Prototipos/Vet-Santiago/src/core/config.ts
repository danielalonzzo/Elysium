export const BRAND = "VetSantiago – Clínica Veterinária (Dr. Duarte Diz Lopes)";
export const BRAND_SHORT = "VetSantiago";
export const TAGLINE = "Planos de Saúde, Consultório do Gato, Especialidades & Urgências 24h";
export const COMPANY_LEGAL_NAME = "Clínica Veterinária Dr. Duarte Diz Lopes, Lda.";
export const TECHNICAL_DIRECTOR = "Dr. Duarte Diz Lopes · Dra. Filipa Rodrigues · Dra. Alexandra Esteves";
export const DGAV_LICENSE = "CAMV Bragança & PT10068CN (Vinhais)";
export const ADDRESS_STREET = "Largo de São Tiago, n.º 30";
export const ADDRESS_POSTAL = "5300-689";
export const ADDRESS_CITY = "Bragança";
export const ADDRESS_REGION = "Bragança & Vinhais · Trás-os-Montes";
export const ADDRESS_COUNTRY = "Portugal";
export const FULL_ADDRESS = `${ADDRESS_STREET}, ${ADDRESS_POSTAL} ${ADDRESS_CITY} (+ Consultório de Vinhais DGAV PT10068CN)`;

export const GPS_LAT = 41.8085;
export const GPS_LNG = -6.7532;
export const MAP = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Largo de Sao Tiago 30 5300-689 Bragança")}`;
export const MAP_EMBED = `https://maps.google.com/maps?q=${GPS_LAT},${GPS_LNG}&hl=pt&z=16&output=embed`;

export const PHONE = "(+351) 273 333 772";
export const PHONE_RAW = "+351273333772";
export const PHONE_LINES = [
  { label: "Central VetSantiago (Largo de São Tiago)", display: "+351 273 333 772", raw: "+351273333772" },
  { label: "Linha Móvel & Urgências 24h", display: "+351 939 554 407", raw: "+351939554407" },
];
export const EMAIL = "vetsantiago@gmail.com";
export const WEBSITE = "https://www.vetsantiago.com";
export const WHATSAPP = "https://wa.me/351939554407";

export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === "1";
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const url = (path: string) => BASE + path;
export const ORIGIN = STATIC_SITE ? "https://elysiumdr.eu" + BASE : (process.env.NEXT_PUBLIC_ORIGIN || "https://www.vetsantiago.com");

export const SEDES = [
  {
    id: "braganca-santiago",
    name: "Sede Bragança · VetSantiago (Largo de São Tiago, 30)",
    phone: "+351 273 333 772 / +351 939 554 407",
    address: "Largo de São Tiago, n.º 30, 5300-689 Bragança",
    en: "Largo de São Tiago, 30, 5300-689 Bragança",
    map: MAP,
    hours: "Segunda a Sexta: 09:00–12:30 | 14:00–19:00 · Sábado: 09:00–13:00 · Urgências 24h",
    enHours: "Mon–Fri: 09:00–12:30 | 14:00–19:00 · Sat: 09:00–13:00 · 24/7 Emergency",
  },
  {
    id: "vinhais",
    name: "Unidade Vinhais · Consultório Veterinário (DGAV PT10068CN)",
    phone: "+351 273 333 772",
    address: "Concelho de Vinhais (Antena de Cuidados Primários & Derivação Cirúrgica)",
    en: "Vinhais Municipality (Primary Care & Surgical Referral to Bragança)",
    map: "https://www.google.com/maps/search/?api=1&query=Vinhais+Braganca",
    hours: "Atendimento programado e derivação direta ao bloco cirúrgico em Bragança",
    enHours: "Scheduled primary care with direct surgical referral to Bragança",
  },
] as const;

export const CRM_PRESET = {
  id: "vetsantiago",
  shortName: "VetSantiago",
  brandName: "VetSantiago – Clínica Veterinária Dr. Duarte Diz Lopes, Lda.",
  city: "Bragança & Vinhais",
  dgav: "CAMV Bragança · PT10068CN (Vinhais)",
  director: "Dr. Duarte Diz Lopes (Equipa: 3 Médicas Vet + 2 Enfermeiras)",
  phone: "+351 273 333 772 / +351 939 554 407",
  email: "direcao@vetsantiago.com",
  whatsapp: "https://wa.me/351939554407",
  sedes: [
    {
      id: "braganca-santiago",
      name: "Bragança · Largo de São Tiago, 30 (Clínica & Consultório do Gato)",
      address: "Largo de São Tiago, n.º 30, 5300-689 Bragança",
      phone: "+351 273 333 772 | +351 939 554 407",
      hours: "Seg–Sex: 09:00–12:30 | 14:00–19:00 · Sáb: 09:00–13:00",
    },
    {
      id: "vinhais",
      name: "Vinhais · Consultório Veterinário (DGAV PT10068CN)",
      address: "Vinhais · Rede Dr. Duarte Diz Lopes",
      phone: "+351 273 333 772",
      hours: "Marcação unificada com derivação cirúrgica para Bragança",
    },
  ],
  services: [
    "Consultório do Gato (Espaço Cat-Friendly Exclusivo)",
    "Planos de Saúde VetSantiago (Subscrição Anual / Mensal)",
    "Especialidades: Dermatologia, Cardiologia, Comportamento & Odontologia",
    "Cirurgia Geral & Tecidos Moles, Radiologia e Análises In-House",
    "Higiene e Estética (Banhos e Tosquias — Enfermagem Veterinária)",
    "Visitas ao Domicílio & Urgências Rotativas 24h (VetCall)",
  ],
  pets: [
    { id: "p1", owner: "c1", ownerName: "Teresa Sofia Pires", name: "Duquesa", species: "Gato", breed: "British Shorthair", microchip: "620098100119024", age: "3 anos", weight: "4,3 kg", vaccines: "Em dia (Consultório do Gato)", nextVaccine: "2027-05-14", sede: "Bragança · Consultório do Gato", plan: "Plano de Saúde Felino Premium" },
    { id: "p2", owner: "c2", ownerName: "João Paulo Rodrigues", name: "Santiago", species: "Cão", breed: "Golden Retriever", microchip: "620098100228910", age: "5 anos", weight: "33,0 kg", vaccines: "Em dia (Leishmaniose + Polivalente)", nextVaccine: "2027-04-20", sede: "Bragança · Largo de São Tiago", plan: "Plano de Saúde Canino Adulto" },
    { id: "p3", owner: "c3", ownerName: "António Gomes (Vinhais)", name: "Lobo", species: "Cão", breed: "Castro Laboreiro", microchip: "620098100339104", age: "2 anos", weight: "36,5 kg", vaccines: "Reforço Pendente", nextVaccine: "2026-11-25", sede: "Consultório de Vinhais (PT10068CN)", plan: "Protocolo Vinhais -> Bragança" },
  ],
  clients: [
    { id: "c1", name: "Teresa Sofia Pires", nif: "231 904 882", email: "teresa.pires.bgc@gmail.com", phone: "+351 916 882 301", concelho: "Bragança", status: "active", plan: "Plano de Saúde Felino Premium", licenseCode: "VS-PLAN-2026-901", balanceEur: 0, petsCount: 1 },
    { id: "c2", name: "João Paulo Rodrigues", nif: "218 440 912", email: "jprodrigues.bgc@sapo.pt", phone: "+351 939 102 884", concelho: "Bragança", status: "attention", plan: "Plano de Saúde Canino + Banho/Tosquia", licenseCode: "VS-PLAN-2026-944", balanceEur: 48, petsCount: 1 },
    { id: "c3", name: "António Gomes", nif: "194 002 819", email: "agomes.vinhais@gmail.com", phone: "+351 964 771 209", concelho: "Vinhais", status: "active", plan: "Cliente Consultório de Vinhais", licenseCode: "VS-VIN-2026-112", balanceEur: 0, petsCount: 1 },
  ],
  bookings: [
    { id: "b1", day: "2026-11-19", time: "09:30", service: "Consulta Cat-Friendly (Consultório do Gato) — Dra. Filipa Rodrigues", sede: "Bragança · Largo de São Tiago", petName: "Duquesa", clientName: "Teresa Sofia Pires", doctor: "Dra. Filipa Rodrigues", priceEur: 40, status: "confirmed" },
    { id: "b2", day: "2026-11-19", time: "11:00", service: "Consulta Cardiologia & Ecocardiografia — Dr. Duarte Diz Lopes", sede: "Bragança · Largo de São Tiago", petName: "Santiago", clientName: "João Paulo Rodrigues", doctor: "Dr. Duarte Diz Lopes", priceEur: 65, status: "requested" },
    { id: "b3", day: "2026-11-19", time: "15:00", service: "Banho Terapêutico & Tosquia — Enf.ª Rafaela Torres / Patrícia Fernandes", sede: "Bragança · Largo de São Tiago", petName: "Lobo", clientName: "António Gomes (Vinhais)", doctor: "Dra. Alexandra Esteves", priceEur: 38, status: "in_progress" },
  ],
  leads: [
    { id: "l1", fullName: "Margarida Vaz (Bragança)", phone: "+351 914 990 218", email: "margarida.vaz@ipb.pt", petSummary: "2 Gatos Indoor · Subscrição Plano de Saúde Felino + Consultório do Gato", sede: "Bragança · Largo de São Tiago", score: 98, stage: "novo", estimatedEur: 280, notes: "Pretende aderir aos Planos de Saúde VetSantiago com pagamento recorrente MB WAY." },
  ],
  products: [
    { id: "i1", name: "Feromona Difusor Cat-Friendly (Consultório do Gato)", sku: "CAT-VS-01", lot: "CF-2610", stock: 3, minimum: 6, expiry: "2027-10-30", category: "Bem-Estar Felino", priceEur: 32 },
    { id: "i2", name: "Dieta Controlo de Peso & Saciabilidade Cão 7.5kg", sku: "NUT-VS-04", lot: "WT-9912", stock: 12, minimum: 5, expiry: "2027-09-30", category: "Nutrição & Dietética", priceEur: 49 },
  ],
  records: [
    { id: "r1", petId: "p1", petName: "Duquesa", kind: "Check-up Anual no Consultório do Gato", doctor: "Dr. Duarte Diz Lopes / Dra. Filipa Rodrigues", sede: "Largo de São Tiago · Bragança", note: "Observação sem stress em gabinete exclusivo felino. Tensão arterial e perfil renal dentro da normalidade. Plano de Saúde renovado.", created: "2026-11-15T10:30:00Z" },
  ],
  inquiries: [
    { id: "q1", name: "Margarida Vaz", phone: "+351 914 990 218", email: "margarida.vaz@ipb.pt", pet_name: "Simba & Mia (2 Gatos)", topic: "Adesão Planos de Saúde & Consultório do Gato", sede: "Bragança · Largo de São Tiago", message: "Bom dia Dr. Duarte, gostaria de subscrever o Plano de Saúde para os meus dois gatos e agendar a primeira revisão no Consultório do Gato.", created: "2026-11-18T09:40:00Z", unread: true },
  ],
  submissions: [
    { id: "s1", clientId: "c2", clientName: "João Paulo Rodrigues", petName: "Santiago", method: "MB WAY", reference: "MBW-99401", amountEur: 48, concept: "Mensalidade Plano de Saúde + Banho", submittedAt: "2026-11-18 12:30", status: "pending" },
  ],
};

export interface BusinessStatus {
  isOpen: boolean;
  state: "open" | "lunch" | "closed";
  text: string;
  badge: string;
  next: string;
}

export function getBusinessStatus(): BusinessStatus {
  return {
    isOpen: true,
    state: "open",
    badge: "Largo de São Tiago · Bragança",
    text: "Seg–Sex: 09:00–12:30 | 14:00–19:00 · Sáb: 09:00–13:00 · Urgências 24h (+351 939 554 407)",
    next: "19:00",
  };
}

export const services = [
  {
    id: "planos-saude-catfriendly",
    category: "clinica",
    name: "Planos de Saúde VetSantiago & Consultório do Gato (Cat-Friendly)",
    en: "VetSantiago Health Plans & Exclusive Cat-Friendly Practice",
    tag: "DIFERENCIAÇÃO POR ESPÉCIE & FIDELIZAÇÃO",
    text: "Planos de Saúde preventivos geridos na Área Privada do Tutor e 'Consultório do Gato' exclusivo para reduzir o stress felino no Largo de São Tiago, 30.",
    english: "Preventive Health Plans managed in the Tutor Portal and an exclusive Cat-Friendly consultation room in Bragança.",
    icon: "PawPrint",
  },
  {
    id: "especialidades-cirurgia",
    category: "clinica",
    name: "Especialidades (Dermatologia, Cardiologia, Comportamento) & Cirurgia",
    en: "Veterinary Specialties & Soft-Tissue Surgery",
    tag: "EQUIPA MULTIDISCIPLINAR (3 MÉDICAS + 2 ENFERMEIRAS)",
    text: "Corpo clínico liderado pelo Dr. Duarte Diz Lopes, Dra. Filipa Rodrigues e Dra. Alexandra Esteves, com análises clínicas in-house, radiologia e odontologia.",
    english: "Multidisciplinary team led by Dr. Duarte Diz Lopes, Dr. Filipa Rodrigues and Dr. Alexandra Esteves with in-house lab and X-ray.",
    icon: "Stethoscope",
  },
  {
    id: "estetica-domicilio-vinhais",
    category: "clinica",
    name: "Banhos/Tosquias, Visitas ao Domicílio & Consultório de Vinhais",
    en: "Grooming, Home Visits & Vinhais Practice",
    tag: "BRAGANÇA & VINHAIS (DGAV PT10068CN)",
    text: "Serviço de estética acompanhado pelas enfermeiras veterinárias Rafaela Torres e Patrícia Fernandes, deslocações ao domicílio e antena clínica em Vinhais.",
    english: "Veterinary nurse-supervised grooming, home visits and peripheral primary care clinic in Vinhais (DGAV PT10068CN).",
    icon: "HeartPulse",
  },
  {
    id: "urgencias-24h-omv",
    category: "clinica",
    name: "Urgências 24h (+351 939 554 407) & Rede Rotativa VetCall",
    en: "24/7 Emergency Line & VetCall Rotational Network",
    tag: "PRÉMIO DE HONRA OMV 2024",
    text: "Clínica co-fundadora em 2012 do Serviço de Urgência Rotativo Médico-Veterinário de Bragança e aderente ao Cheque Veterinário OMV.",
    english: "2012 co-founder of Bragança’s OMV Honor Award-winning 24/7 Rotational Emergency Service.",
    icon: "ShieldCheck",
  },
];
