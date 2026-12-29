export const BRAND = "VetCenter – Centro Veterinário de Bragança";
export const BRAND_SHORT = "VetCenter Bragança";
export const TAGLINE = "Medicina Veterinária Próxima, Preventiva e Urgências 24h em Bragança";
export const COMPANY_LEGAL_NAME = "VetCenter – Centro Veterinário de Bragança";
export const TECHNICAL_DIRECTOR = "Dra. Ana Raquel Dias Pereira (OMV 2544)";
export const DGAV_LICENSE = "PT10208CL / PT10236CL";
export const ADDRESS_STREET = "Rua de Vale D'Álvaro, Letra D";
export const ADDRESS_POSTAL = "5300-274";
export const ADDRESS_CITY = "Bragança";
export const ADDRESS_REGION = "Trás-os-Montes · Bragança";
export const ADDRESS_COUNTRY = "Portugal";
export const FULL_ADDRESS = `${ADDRESS_STREET}, ${ADDRESS_POSTAL} ${ADDRESS_CITY}, ${ADDRESS_COUNTRY}`;

export const GPS_LAT = 41.8018;
export const GPS_LNG = -6.7621;
export const MAP = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Rua de Vale D Alvaro D 5300-274 Bragança")}`;
export const MAP_EMBED = `https://maps.google.com/maps?q=${GPS_LAT},${GPS_LNG}&hl=pt&z=16&output=embed`;

export const PHONE = "(+351) 273 381 619";
export const PHONE_RAW = "+351273381619";
export const PHONE_LINES = [
  { label: "Receção & Marcações VetCenter", display: "+351 273 381 619", raw: "+351273381619" },
  { label: "Escala Urgências 24h (VetCall)", display: "+351 273 381 619", raw: "+351273381619" },
];
export const EMAIL = "vetcenter@portugalmail.pt";
export const WEBSITE = "https://vetcenterbraganca.pt";
export const WHATSAPP = "https://wa.me/351273381619";

export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === "1";
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const url = (path: string) => BASE + path;
export const ORIGIN = STATIC_SITE ? "https://elysiumdr.eu" + BASE : (process.env.NEXT_PUBLIC_ORIGIN || "https://vetcenterbraganca.pt");

export const SEDES = [
  {
    id: "valedalvaro-d",
    name: "VetCenter · Rua de Vale D'Álvaro, Letra D (Bragança)",
    phone: "+351 273 381 619",
    address: "Rua de Vale D'Álvaro, Letra D, 5300-274 Bragança",
    en: "Rua de Vale D'Álvaro, Letra D, 5300-274 Bragança",
    map: MAP,
    hours: "Segunda a Sexta: 10:00–13:00 | 15:00–19:30 · Sábado: 10:00–13:00",
    enHours: "Mon–Fri: 10:00–13:00 | 15:00–19:30 · Sat: 10:00–13:00",
  },
] as const;

export const CRM_PRESET = {
  id: "vetcenter",
  shortName: "VetCenter Bragança",
  brandName: "VetCenter – Centro Veterinário de Bragança",
  city: "Bragança",
  dgav: "CAMV DGAV PT10208CL · OMV 2544",
  director: "Dra. Ana Raquel Dias Pereira (OMV 2544)",
  phone: "+351 273 381 619",
  email: "geral@vetcenterbraganca.pt",
  whatsapp: "https://wa.me/351273381619",
  sedes: [
    {
      id: "valedalvaro-d",
      name: "Bragança · Rua de Vale D'Álvaro, Letra D",
      address: "Rua de Vale D'Álvaro, Letra D, 5300-274 Bragança",
      phone: "+351 273 381 619",
      hours: "Seg–Sex: 10:00–13:00 | 15:00–19:30 · Sáb: 10:00–13:00",
    },
  ],
  services: [
    "Consulta de Medicina Geral & Preventiva",
    "Vacinação, Desparasitação & Identificação SIAC",
    "Cirurgia Geral & Esterilizações",
    "Análises Clínicas & Diagnóstico",
    "Atendimento Cheque Veterinário OMV",
    "Urgências Rotativas 24h de Bragança (VetCall)",
  ],
  pets: [
    { id: "p1", owner: "c1", ownerName: "Helena Maria Rodrigues", name: "Pipoca", species: "Cão", breed: "Yorkshire Terrier", microchip: "620098100309182", age: "6 anos", weight: "3,4 kg", vaccines: "Em dia (Polivalente + Raiva)", nextVaccine: "2027-05-12", sede: "Bragança · Rua de Vale D'Álvaro", plan: "Plano Preventivo VetCenter" },
    { id: "p2", owner: "c2", ownerName: "Miguel Ângelo Vaz", name: "Bolinhas", species: "Gato", breed: "Europeu Comum", microchip: "620098100419283", age: "2 anos", weight: "4,0 kg", vaccines: "Reforço Felino Pendente", nextVaccine: "2026-11-23", sede: "Bragança · Rua de Vale D'Álvaro", plan: "Cheque Veterinário OMV" },
    { id: "p3", owner: "c3", ownerName: "Catarina Afonso", name: "Zeus", species: "Cão", breed: "Golden Retriever", microchip: "620098100518273", age: "4 anos", weight: "32,5 kg", vaccines: "Em dia (Leishmaniose + Raiva)", nextVaccine: "2027-03-19", sede: "Bragança · Rua de Vale D'Álvaro", plan: "Plano Anual Familiar" },
  ],
  clients: [
    { id: "c1", name: "Helena Maria Rodrigues", nif: "214 883 901", email: "helena.rodrigues.bgc@gmail.com", phone: "+351 917 302 884", concelho: "Bragança", status: "active", plan: "Plano Preventivo VetCenter", licenseCode: "VC-2026-1029", balanceEur: 0, petsCount: 1 },
    { id: "c2", name: "Miguel Ângelo Vaz", nif: "239 102 844", email: "miguelvaz.bgc@sapo.pt", phone: "+351 963 881 209", concelho: "Bragança", status: "attention", plan: "Cheque Veterinário OMV", licenseCode: "OMV-VC-2026-881", balanceEur: 35, petsCount: 1 },
    { id: "c3", name: "Catarina Afonso", nif: "258 991 023", email: "catarina.afonso@ipb.pt", phone: "+351 934 220 918", concelho: "Bragança", status: "active", plan: "Plano Anual Familiar", licenseCode: "VC-2026-1084", balanceEur: 0, petsCount: 1 },
  ],
  bookings: [
    { id: "b1", day: "2026-11-19", time: "10:30", service: "Consulta Preventiva & Controlo Dentário", sede: "Bragança · VetCenter", petName: "Pipoca", clientName: "Helena Maria Rodrigues", doctor: "Dra. Ana Raquel Pereira", priceEur: 35, status: "confirmed" },
    { id: "b2", day: "2026-11-19", time: "11:30", service: "Vacinação Felina + Cheque Veterinário OMV", sede: "Bragança · VetCenter", petName: "Bolinhas", clientName: "Miguel Ângelo Vaz", doctor: "Dra. Ana Raquel Pereira", priceEur: 35, status: "requested" },
    { id: "b3", day: "2026-11-19", time: "16:00", service: "Análises Bioquímicas & Rastreio Leishmaniose", sede: "Bragança · VetCenter", petName: "Zeus", clientName: "Catarina Afonso", doctor: "Dra. Ana Raquel Pereira", priceEur: 52, status: "in_progress" },
  ],
  leads: [
    { id: "l1", fullName: "Paula Cristina Morais", phone: "+351 912 884 301", email: "paula.morais@gmail.com", petSummary: "Gata 9 meses · Esterilização + Microchip SIAC", sede: "Bragança · VetCenter", score: 96, stage: "novo", estimatedEur: 95, notes: "Preencheu pedido de marcação online para evitar chamadas em horário laboral." },
  ],
  products: [
    { id: "i1", name: "Teste Rápido Leishmania / Ehrlichia (Unid.)", sku: "LAB-VC-01", lot: "LS-2609", stock: 4, minimum: 8, expiry: "2027-07-30", category: "Diagnóstico Clínico", priceEur: 26 },
    { id: "i2", name: "Vacina Felinaivalente + Leucemia", sku: "VAC-VC-03", lot: "VF-8821", stock: 14, minimum: 6, expiry: "2027-09-30", category: "Imunológicos DGAV", priceEur: 34 },
  ],
  records: [
    { id: "r1", petId: "p1", petName: "Pipoca", kind: "Consulta Anual & Envio de Análises RGPD", doctor: "Dra. Ana Raquel Dias Pereira (OMV 2544)", sede: "VetCenter · Bragança", note: "Parâmetros renais e hepáticos normais. Relatório analítico encriptado disponibilizado na Área Privada da tutora.", created: "2026-11-14T11:20:00Z" },
  ],
  inquiries: [
    { id: "q1", name: "Paula Cristina Morais", phone: "+351 912 884 301", email: "paula.morais@gmail.com", pet_name: "Mia (Gata, 9 meses)", topic: "Esterilização & Microchip SIAC", sede: "Bragança · VetCenter", message: "Bom dia Dra. Ana Raquel, gostaria de marcar a esterilização da Mia e confirmar as instruções de jejum.", created: "2026-11-18T10:30:00Z", unread: true },
  ],
  submissions: [
    { id: "s1", clientId: "c2", clientName: "Miguel Ângelo Vaz", petName: "Bolinhas", method: "MB WAY", reference: "MBW-66120", amountEur: 35, concept: "Vacinação Felina + Desparasitação", submittedAt: "2026-11-18 12:15", status: "pending" },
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
    badge: "VetCenter Bragança",
    text: "Seg–Sex: 10:00–13:00 | 15:00–19:30 · Sáb: 10:00–13:00 · Co-fundadora Urgências 24h",
    next: "19:30",
  };
}

export const services = [
  {
    id: "medicina-preventiva",
    category: "clinica",
    name: "Consultas de Medicina Geral, Interna & Preventiva",
    en: "General, Internal & Preventive Veterinary Medicine",
    tag: "TRATO PRÓXIMO & HUMANIZADO",
    text: "Acompanhamento clínico personalizado sob direção da Dra. Ana Raquel Dias Pereira (OMV 2544) na Rua de Vale D'Álvaro, Letra D em Bragança.",
    english: "Personalized clinical care led by Dr. Ana Raquel Dias Pereira (OMV 2544) in Bragança.",
    icon: "Stethoscope",
  },
  {
    id: "analises-cirurgia",
    category: "clinica",
    name: "Cirurgia Geral, Diagnóstico Clínico & Análises (RGPD)",
    en: "General Surgery, Clinical Diagnostics & Encrypted Lab Reports",
    tag: "DIAGNÓSTICO & CIRURGIA SEGURA",
    text: "Intervenções cirúrgicas, análises sanguíneas e envio seguro de relatórios clínicos através da Área Privada do Tutor em conformidade com a Lei n.º 58/2019 (CNPD).",
    english: "Surgical procedures, blood panels and GDPR-compliant clinical report delivery via the Tutor Portal.",
    icon: "HeartPulse",
  },
  {
    id: "vacinacao-lembretes",
    category: "clinica",
    name: "Vacinação, Microchip SIAC & Lembretes Automáticos",
    en: "Vaccination, SIAC Microchip & Automated Reminders",
    tag: "PREVENÇÃO SEM ESQUECIMENTOS",
    text: "Planos vacinais completos, desparasitação e sistema automático de aviso de reforço vacinal e confirmação de consultas sem espera telefónica.",
    english: "Complete vaccination schedules, SIAC registration and automated appointment and vaccine reminders.",
    icon: "ShieldCheck",
  },
  {
    id: "urgencias-omv",
    category: "clinica",
    name: "Urgências Rotativas 24h (VetCall) & Cheque Veterinário OMV",
    en: "24/7 Rotational Emergency Service & OMV Voucher",
    tag: "PRÉMIO DE HONRA OMV 2024",
    text: "Clínica co-fundadora do Serviço de Urgência Rotativo Médico-Veterinário de Bragança e centro oficial aderente ao Cheque Veterinário OMV.",
    english: "Co-founder of Bragança’s 24/7 Rotational Veterinary Emergency Network and OMV Cheque Veterinário clinic.",
    icon: "PawPrint",
  },
];
