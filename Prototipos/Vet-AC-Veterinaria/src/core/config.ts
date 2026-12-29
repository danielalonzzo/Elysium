export const BRAND = "AC.Veterinária – Clínica & Loja Veterinária (Av. das Cantarias)";
export const BRAND_SHORT = "AC.Veterinária";
export const TAGLINE = "Clínica, Cirurgia, Pecuária & Loja Veterinária na Av. das Cantarias";
export const COMPANY_LEGAL_NAME = "Acveterinária, Unipessoal Lda. (NIF 514 964 642)";
export const TECHNICAL_DIRECTOR = "Dra. Ana Cláudia (Direção Clínica & Gerência Técnica)";
export const DGAV_LICENSE = "CAE 75000 · NIF 514 964 642";
export const ADDRESS_STREET = "Avenida das Cantarias, n.º 52, Loja V";
export const ADDRESS_POSTAL = "5300-107";
export const ADDRESS_CITY = "Bragança";
export const ADDRESS_REGION = "Avenida das Cantarias · Bragança";
export const ADDRESS_COUNTRY = "Portugal";
export const FULL_ADDRESS = `${ADDRESS_STREET}, ${ADDRESS_POSTAL} ${ADDRESS_CITY}, ${ADDRESS_COUNTRY}`;

export const GPS_LAT = 41.7992;
export const GPS_LNG = -6.7641;
export const MAP = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Avenida das Cantarias 52 5300-107 Bragança")}`;
export const MAP_EMBED = `https://maps.google.com/maps?q=${GPS_LAT},${GPS_LNG}&hl=pt&z=16&output=embed`;

export const PHONE = "(+351) 273 402 756";
export const PHONE_RAW = "+351273402756";
export const PHONE_LINES = [
  { label: "Telefone Fixo Clínica & Loja V", display: "+351 273 402 756", raw: "+351273402756" },
  { label: "Telemóvel Direto Dra. Ana Cláudia", display: "+351 962 086 463", raw: "+351962086463" },
];
export const EMAIL = "geral@acveterinaria.pt";
export const WEBSITE = "https://acveterinaria.pt";
export const WHATSAPP = "https://wa.me/351962086463";

export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === "1";
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const url = (path: string) => BASE + path;
export const ORIGIN = STATIC_SITE ? "https://elysiumdr.eu" + BASE : (process.env.NEXT_PUBLIC_ORIGIN || "https://acveterinaria.pt");

export const SEDES = [
  {
    id: "cantarias-52",
    name: "AC.Veterinária · Av. das Cantarias, 52, Loja V (Bragança)",
    phone: "+351 273 402 756 / +351 962 086 463",
    address: "Avenida das Cantarias, n.º 52, Loja V, 5300-107 Bragança",
    en: "Avenida das Cantarias, 52, Shop V, 5300-107 Bragança",
    map: MAP,
    hours: "Segunda a Sexta: 09:30–13:00 | 14:30–19:30 · Sábado: 09:30–13:00",
    enHours: "Mon–Fri: 09:30–13:00 | 14:30–19:30 · Sat: 09:30–13:00",
  },
] as const;

export const CRM_PRESET = {
  id: "acveterinaria",
  shortName: "AC.Veterinária",
  brandName: "Acveterinária, Unipessoal Lda. (Av. das Cantarias, 52)",
  city: "Bragança",
  dgav: "CAE 75000 · NIF 514 964 642",
  director: "Dra. Ana Cláudia",
  phone: "+351 273 402 756 / +351 962 086 463",
  email: "geral@acveterinaria.pt",
  whatsapp: "https://wa.me/351962086463",
  sedes: [
    {
      id: "cantarias-52",
      name: "Bragança · Av. das Cantarias, 52, Loja V (Clínica & Loja)",
      address: "Avenida das Cantarias, n.º 52, Loja V, 5300-107 Bragança",
      phone: "+351 273 402 756 | +351 962 086 463",
      hours: "Seg–Sex: 09:30–13:00 | 14:30–19:30 · Sáb: 09:30–13:00",
    },
  ],
  services: [
    "Consultas Clínicas & Cirurgia (Com e Sem Internamento)",
    "Assistência a Animais de Companhia e de Criação / Produção",
    "Vacinação, Desparasitação & Identificação SIAC",
    "Comércio a Retalho de Alimentos, Medicamentos e Produtos Veterinários",
    "Tratamentos Ambulatórios & Diagnóstico Clínico",
  ],
  pets: [
    { id: "p1", owner: "c1", ownerName: "Sofia Alexandra Martins", name: "Bambi", species: "Cão", breed: "Pincher Miniatura", microchip: "620098100901823", age: "3 anos", weight: "3,8 kg", vaccines: "Em dia", nextVaccine: "2027-05-18", sede: "Av. das Cantarias, 52 · Bragança", plan: "Plano Preventivo AC.Veterinária" },
    { id: "p2", owner: "c2", ownerName: "Fernando Augusto Afonso", name: "Tareco", species: "Gato", breed: "Europeu Comum", microchip: "620098100948102", age: "4 anos", weight: "4,4 kg", vaccines: "Reforço Pendente", nextVaccine: "2026-11-26", sede: "Av. das Cantarias, 52 · Bragança", plan: "Cliente Clínica + Nutrição Loja V" },
    { id: "p3", owner: "c3", ownerName: "Quinta de Gostei · Manuel Fernandes", name: "Lote Caprino/Ovino", species: "Pecuária / Produção", breed: "Caprinos & Ovinos (45 cabeças)", microchip: "PT-0401-AC", age: "Efetivo Produção", weight: "Lote", vaccines: "Profilaxia em dia", nextVaccine: "2027-03-01", sede: "Bragança (Gostei)", plan: "Apoio Produção & Farmácia Veterinária" },
  ],
  clients: [
    { id: "c1", name: "Sofia Alexandra Martins", nif: "249 018 332", email: "sofiamartins.cantarias@gmail.com", phone: "+351 916 402 918", concelho: "Bragança (Cantarias)", status: "active", plan: "Plano Preventivo AC.Veterinária", licenseCode: "ACV-2026-501", balanceEur: 0, petsCount: 1 },
    { id: "c2", name: "Fernando Augusto Afonso", nif: "189 440 219", email: "fernandoafonso.bgc@sapo.pt", phone: "+351 962 881 044", concelho: "Bragança", status: "attention", plan: "Clínica + Nutrição Veterinária", licenseCode: "ACV-2026-539", balanceEur: 36, petsCount: 1 },
    { id: "c3", name: "Manuel Fernandes (Quinta de Gostei)", nif: "512 904 118", email: "mfernandes.gostei@gmail.com", phone: "+351 934 771 902", concelho: "Bragança (Gostei)", status: "active", plan: "Assistência Criação & Medicamentos", licenseCode: "ACV-PEC-2026-88", balanceEur: 0, petsCount: 1 },
  ],
  bookings: [
    { id: "b1", day: "2026-11-19", time: "10:00", service: "Consulta Clínica + Vacinação Anual", sede: "Av. das Cantarias, 52, Loja V", petName: "Bambi", clientName: "Sofia Alexandra Martins", doctor: "Dra. Ana Cláudia", priceEur: 35, status: "confirmed" },
    { id: "b2", day: "2026-11-19", time: "11:30", service: "Consulta Felina + Levantamento Dieta Urinária em Loja", sede: "Av. das Cantarias, 52, Loja V", petName: "Tareco", clientName: "Fernando Augusto Afonso", doctor: "Dra. Ana Cláudia", priceEur: 36, status: "requested" },
    { id: "b3", day: "2026-11-19", time: "16:00", service: "Dispensação Farmacêutica & Plano Sanitário Produção", sede: "Av. das Cantarias, 52, Loja V", petName: "Lote Caprino/Ovino", clientName: "Manuel Fernandes", doctor: "Dra. Ana Cláudia", priceEur: 85, status: "in_progress" },
  ],
  leads: [
    { id: "l1", fullName: "Cláudia Sofia Morais (Av. das Cantarias)", phone: "+351 918 330 492", email: "claudiamorais.bgc@gmail.com", petSummary: "Cachorro Teckel 3 meses · Primeiras Vacinas + Ração Puppy", sede: "Av. das Cantarias, 52", score: 96, stage: "novo", estimatedEur: 90, notes: "Descobriu a clínica no Google Maps graças ao novo portal web." },
  ],
  products: [
    { id: "i1", name: "Desparasitante Externo Spot-On Cão Médio (Pipetas)", sku: "LOJ-AC-01", lot: "AC-2609", stock: 4, minimum: 8, expiry: "2027-08-30", category: "Farmácia & Loja V", priceEur: 26 },
    { id: "i2", name: "Alimento Fisiológico Premium Cão Adulto 15 kg", sku: "NUT-AC-05", lot: "NT-7712", stock: 15, minimum: 5, expiry: "2027-10-15", category: "Alimentos Veterinários Loja V", priceEur: 54 },
  ],
  records: [
    { id: "r1", petId: "p1", petName: "Bambi", kind: "Consulta Preventiva & Controlo Peso", doctor: "Dra. Ana Cláudia", sede: "Av. das Cantarias, 52, Loja V", note: "Exame físico sem alterações. Desparasitação interna e externa atualizada.", created: "2026-11-14T10:45:00Z" },
  ],
  inquiries: [
    { id: "q1", name: "Cláudia Sofia Morais", phone: "+351 918 330 492", email: "claudiamorais.bgc@gmail.com", pet_name: "Toby (Teckel, 3 meses)", topic: "Primeira Consulta & Alimentação Cachorro", sede: "Av. das Cantarias, 52, Loja V", message: "Bom dia Dra. Ana Cláudia, moro na Avenida das Cantarias e gostaria de agendar a primeira vacina do Toby.", created: "2026-11-18T10:50:00Z", unread: true },
  ],
  submissions: [
    { id: "s1", clientId: "c2", clientName: "Fernando Augusto Afonso", petName: "Tareco", method: "MB WAY", reference: "MBW-44019", amountEur: 36, concept: "Consulta + Alimento Terapêutico Loja V", submittedAt: "2026-11-18 13:20", status: "pending" },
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
    badge: "Av. das Cantarias, 52, Loja V",
    text: "Seg–Sex: 09:30–13:00 | 14:30–19:30 · Sáb: 09:30–13:00 · Fixo +351 273 402 756",
    next: "19:30",
  };
}

export const services = [
  {
    id: "clinica-internamento",
    category: "clinica",
    name: "Atividades Médico-Veterinárias Com e Sem Internamento",
    en: "Inpatient & Outpatient Veterinary Medical Care",
    tag: "AVENIDA DAS CANTARIAS, 52 · LOJA V",
    text: "Consultas clínicas, diagnóstico, cirurgia e tratamentos ambulatórios com e sem internamento para animais de companhia na principal avenida comercial de Bragança.",
    english: "Clinical consultations, diagnostics, surgery and inpatient/outpatient care on Bragança’s main commercial avenue.",
    icon: "Stethoscope",
  },
  {
    id: "animais-producao",
    category: "agropecuaria",
    name: "Assistência a Animais de Criação & Produção",
    en: "Livestock & Farm Animal Veterinary Care",
    tag: "COMPANHIA & PRODUÇÃO PECUÁRIA",
    text: "Acompanhamento médico-veterinário e profilático para animais de criação e produção do concelho de Bragança, com prescrição e apoio técnico.",
    english: "Veterinary medical and prophylactic care for livestock and farm animals in Bragança.",
    icon: "HeartPulse",
  },
  {
    id: "loja-medicamentos-alimentos",
    category: "agropecuaria",
    name: "Loja Veterinária: Alimentos, Medicamentos & Produtos",
    en: "Veterinary Retail Store: Pet Food, Medicines & Supplies",
    tag: "COMÉRCIO ESPECIALIZADO EM LOJA FÍSICA",
    text: "Venda especializada de alimentos fisiológicos e dietas terapêuticas, medicamentos e produtos veterinários na Loja V da Avenida das Cantarias, 52.",
    english: "Specialized retail store offering clinical diets, veterinary medicines and animal health products at Av. das Cantarias 52, Shop V.",
    icon: "PawPrint",
  },
  {
    id: "vacinacao-siac-rgpd",
    category: "clinica",
    name: "Vacinação, Identificação SIAC & Lembretes Automáticos",
    en: "Vaccination, SIAC Microchip & Automated Reminders",
    tag: "PRESENÇA DIGITAL & RGPD",
    text: "Planos de imunização, registo SIAC, agenda online 24/7 e Área Privada do Tutor em conformidade com o RGPD (Lei n.º 58/2019).",
    english: "Immunization schedules, SIAC registration, 24/7 online booking and GDPR-compliant Tutor Portal.",
    icon: "ShieldCheck",
  },
];
