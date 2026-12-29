export const BRAND = "VetCantarias – Clínica Veterinária";
export const BRAND_SHORT = "VetCantarias";
export const TAGLINE = "Clínica de Animais de Companhia, Imagiologia & Cirurgia em Santa Apolónia";
export const COMPANY_LEGAL_NAME = "VetCantarias – Clínica Veterinária (Reg. DGAV PT10248CL)";
export const TECHNICAL_DIRECTOR = "Direção Clínica VetCantarias (OMV · DGAV PT10248CL)";
export const DGAV_LICENSE = "PT10248CL";
export const ADDRESS_STREET = "Alameda de Santa Apolónia, n.º 4 A, R/C Dto. (Zona Cantarias)";
export const ADDRESS_POSTAL = "5300-253";
export const ADDRESS_CITY = "Bragança";
export const ADDRESS_REGION = "Cantarias & Santa Apolónia · Bragança";
export const ADDRESS_COUNTRY = "Portugal";
export const FULL_ADDRESS = `${ADDRESS_STREET}, ${ADDRESS_POSTAL} ${ADDRESS_CITY}, ${ADDRESS_COUNTRY}`;

export const GPS_LAT = 41.7978;
export const GPS_LNG = -6.7662;
export const MAP = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Alameda de Santa Apolonia 4A 5300-253 Bragança")}`;
export const MAP_EMBED = `https://maps.google.com/maps?q=${GPS_LAT},${GPS_LNG}&hl=pt&z=16&output=embed`;

export const PHONE = "(+351) 960 433 381";
export const PHONE_RAW = "+351960433381";
export const PHONE_LINES = [
  { label: "Telemóvel Principal & Urgências", display: "+351 960 433 381", raw: "+351960433381" },
  { label: "Telefone Fixo Clínica", display: "+351 273 331 135", raw: "+351273331135" },
];
export const EMAIL = "vetcantarias@gmail.com";
export const WEBSITE = "https://vetcantarias.pt";
export const WHATSAPP = "https://wa.me/351960433381";

export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === "1";
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const url = (path: string) => BASE + path;
export const ORIGIN = STATIC_SITE ? "https://elysiumdr.eu" + BASE : (process.env.NEXT_PUBLIC_ORIGIN || "https://vetcantarias.pt");

export const SEDES = [
  {
    id: "santa-apolonia",
    name: "VetCantarias · Alameda de Santa Apolónia, 4 A (Bragança)",
    phone: "+351 960 433 381 / +351 273 331 135",
    address: "Alameda de Santa Apolónia, n.º 4 A, R/C Dto., 5300-253 Bragança",
    en: "Alameda de Santa Apolónia, 4 A, R/C Dto., 5300-253 Bragança",
    map: MAP,
    hours: "Segunda a Sexta: 09:30–13:00 | 14:30–19:30 · Sábado: 09:30–13:00",
    enHours: "Mon–Fri: 09:30–13:00 | 14:30–19:30 · Sat: 09:30–13:00",
  },
] as const;

export const CRM_PRESET = {
  id: "vetcantarias",
  shortName: "VetCantarias",
  brandName: "VetCantarias – Clínica Veterinária (Bragança)",
  city: "Bragança",
  dgav: "CAMV DGAV PT10248CL",
  director: "Direção Clínica VetCantarias",
  phone: "+351 960 433 381",
  email: "clinica@vetcantarias.pt",
  whatsapp: "https://wa.me/351960433381",
  sedes: [
    {
      id: "santa-apolonia",
      name: "Bragança · Alameda de Santa Apolónia, 4 A (Zona Cantarias)",
      address: "Alameda de Santa Apolónia, n.º 4 A, R/C Dto., 5300-253 Bragança",
      phone: "+351 960 433 381 | +351 273 331 135",
      hours: "Seg–Sex: 09:30–13:00 | 14:30–19:30 · Sáb: 09:30–13:00",
    },
  ],
  services: [
    "Consultas de Rotina & Especialidade (Pequenos Animais)",
    "Medicina Preventiva (Vacinação, Desparasitação & Microchip SIAC)",
    "Diagnóstico por Imagem & Laboratório Clínico",
    "Cirurgia de Pequenos Animais & Esterilização",
    "Nutrição Clínica Especializada (Ponto Associado Purina)",
    "Atendimento de Urgências Clínicas",
  ],
  pets: [
    { id: "p1", owner: "c1", ownerName: "Diogo Filipe Martins", name: "Pixel", species: "Cão", breed: "Bulldog Francês", microchip: "620098100601928", age: "2 anos", weight: "11,8 kg", vaccines: "Em dia (Polivalente + Raiva)", nextVaccine: "2027-06-10", sede: "Alameda de Santa Apolónia · Bragança", plan: "Plano Jovem Adulto + Dieta Purina ProPlan" },
    { id: "p2", owner: "c2", ownerName: "Sara Raquel Lopes (Estudante IPB)", name: "Nori", species: "Gato", breed: "Europeu Comum", microchip: "620098100718293", age: "1 ano", weight: "3,4 kg", vaccines: "Reforço Felino Pendente", nextVaccine: "2026-11-26", sede: "Alameda de Santa Apolónia · Bragança", plan: "Pack Prevenção Felina" },
    { id: "p3", owner: "c3", ownerName: "Família Rodrigues · Cantarias", name: "Kira", species: "Cão", breed: "Border Collie", microchip: "620098100819204", age: "4 anos", weight: "18,2 kg", vaccines: "Em dia (Leishmaniose + Raiva)", nextVaccine: "2027-04-02", sede: "Alameda de Santa Apolónia · Bragança", plan: "Plano Preventivo Anual" },
  ],
  clients: [
    { id: "c1", name: "Diogo Filipe Martins", nif: "256 901 238", email: "diogomartins.bgc@gmail.com", phone: "+351 914 882 901", concelho: "Bragança (Cantarias)", status: "active", plan: "Plano Preventivo + Nutrição Purina", licenseCode: "CANT-2026-301", balanceEur: 0, petsCount: 1 },
    { id: "c2", name: "Sara Raquel Lopes", nif: "269 110 492", email: "saralopes@alunos.ipb.pt", phone: "+351 968 331 029", concelho: "Bragança (Santa Apolónia)", status: "attention", plan: "Pack Prevenção Felina (PWA)", licenseCode: "CANT-2026-344", balanceEur: 34, petsCount: 1 },
    { id: "c3", name: "Rui Pedro Rodrigues", nif: "221 409 883", email: "ruirodrigues.cantarias@sapo.pt", phone: "+351 932 901 448", concelho: "Bragança", status: "active", plan: "Plano Preventivo Anual", licenseCode: "CANT-2026-389", balanceEur: 0, petsCount: 1 },
  ],
  bookings: [
    { id: "b1", day: "2026-11-19", time: "10:00", service: "Consulta Dermatológica + Dieta Clínica Purina", sede: "Bragança · Santa Apolónia", petName: "Pixel", clientName: "Diogo Filipe Martins", doctor: "Equipa VetCantarias", priceEur: 42, status: "confirmed" },
    { id: "b2", day: "2026-11-19", time: "11:30", service: "Vacinação Felina + Desparasitação (Reserva via PWA)", sede: "Bragança · Santa Apolónia", petName: "Nori", clientName: "Sara Raquel Lopes", doctor: "Equipa VetCantarias", priceEur: 34, status: "requested" },
    { id: "b3", day: "2026-11-19", time: "16:30", service: "Diagnóstico por Imagem + Análises Pré-Cirúrgicas", sede: "Bragança · Santa Apolónia", petName: "Kira", clientName: "Rui Pedro Rodrigues", doctor: "Equipa VetCantarias", priceEur: 65, status: "in_progress" },
  ],
  leads: [
    { id: "l1", fullName: "Mariana Costa (Santa Apolónia)", phone: "+351 919 440 218", email: "marianacosta.ipb@gmail.com", petSummary: "Gatinho 4 meses · Primeiras Vacinas + Microchip SIAC", sede: "Bragança · Santa Apolónia", score: 97, stage: "novo", estimatedEur: 75, notes: "Veio através do Facebook da VetCantarias e instalou a PWA no telemóvel." },
  ],
  products: [
    { id: "i1", name: "Purina ProPlan Veterinary Diets HA Hypoallergenic 3kg", sku: "PUR-HA-03", lot: "PR-2610", stock: 3, minimum: 6, expiry: "2027-09-30", category: "Nutrição Clínica Purina", priceEur: 31 },
    { id: "i2", name: "Purina ProPlan Veterinary Diets UR St/Ox Feline 1.5kg", sku: "PUR-UR-01", lot: "PR-2611", stock: 12, minimum: 5, expiry: "2027-11-15", category: "Nutrição Clínica Purina", priceEur: 22 },
  ],
  records: [
    { id: "r1", petId: "p1", petName: "Pixel", kind: "Controlo Dermatológico & Nutrição", doctor: "Direção Clínica VetCantarias", sede: "Alameda de Santa Apolónia · Bragança", note: "Remissão do prurido após 4 semanas com dieta hipoalergénica Purina Veterinary Diets. Mantém protocolo antiparasitário mensal.", created: "2026-11-14T15:30:00Z" },
  ],
  inquiries: [
    { id: "q1", name: "Mariana Costa", phone: "+351 919 440 218", email: "marianacosta.ipb@gmail.com", pet_name: "Mochi (Gato, 4 meses)", topic: "Primeira Consulta & Microchip SIAC", sede: "Bragança · Santa Apolónia", message: "Olá! Vivo junto ao Campus de Santa Apolónia e queria agendar a primeira vacina e microchip do Mochi pelo telemóvel.", created: "2026-11-18T11:10:00Z", unread: true },
  ],
  submissions: [
    { id: "s1", clientId: "c2", clientName: "Sara Raquel Lopes", petName: "Nori", method: "MB WAY", reference: "MBW-81920", amountEur: 34, concept: "Vacinação Felina + Desparasitação", submittedAt: "2026-11-18 13:05", status: "pending" },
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
    badge: "Cantarias · Santa Apolónia",
    text: "Seg–Sex: 09:30–13:00 | 14:30–19:30 · Sáb: 09:30–13:00 · Linha Móvel +351 960 433 381",
    next: "19:30",
  };
}

export const services = [
  {
    id: "consultas-preventiva",
    category: "clinica",
    name: "Clínica de Animais de Companhia & Medicina Preventiva",
    en: "Companion Animal Medicine & Preventive Care",
    tag: "ALAMEDA DE SANTA APOLÓNIA · CANTARIAS",
    text: "Consultas de rotina e especialidade, vacinação personalizada, desparasitação e identificação eletrónica SIAC na zona residencial das Cantarias / Santa Apolónia.",
    english: "Routine and specialty consultations, tailored vaccination, deworming and SIAC microchipping in Santa Apolónia / Cantarias, Bragança.",
    icon: "Stethoscope",
  },
  {
    id: "imagiologia-laboratorio",
    category: "clinica",
    name: "Diagnóstico por Imagem & Laboratório Clínico",
    en: "Diagnostic Imaging & In-House Clinical Lab",
    tag: "DIAGNÓSTICO RÁPIDO & PRECISO",
    text: "Meios complementares de diagnóstico por imagem e análises laboratoriais para deteção precoce e monitorização pré-cirúrgica segura.",
    english: "Diagnostic imaging and in-house laboratory testing for early detection and safe pre-surgical monitoring.",
    icon: "HeartPulse",
  },
  {
    id: "cirurgia-urgencias",
    category: "clinica",
    name: "Cirurgia de Pequenos Animais & Atendimento de Urgências",
    en: "Small Animal Surgery & Emergency Care",
    tag: "REGISTO CAMV DGAV PT10248CL",
    text: "Cirurgia de tecidos moles, esterilizações eletivas e resposta rápida através da linha móvel direta (+351 960 433 381).",
    english: "Soft-tissue surgery, elective neutering and rapid response via our direct mobile line (+351 960 433 381).",
    icon: "ShieldCheck",
  },
  {
    id: "nutricao-purina",
    category: "agropecuaria",
    name: "Nutrição Clínica Especializada & Ponto Associado Purina",
    en: "Specialized Clinical Nutrition & Purina Partner",
    tag: "DIETAS VETERINÁRIAS & BEM-ESTAR",
    text: "Aconselhamento nutricional personalizado, controlo de peso e gamas fisiológicas e terapêuticas Purina com encomenda e reserva na App (PWA).",
    english: "Tailored nutritional counseling, weight management and Purina clinical and physiological diets.",
    icon: "PawPrint",
  },
];
