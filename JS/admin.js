import { auth, db, storage } from './firebase-config.js';
import { onAuthStateChanged, signOut, updateProfile } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { 
    collection,
    getDocs,
    getCountFromServer,
    doc,
    getDoc,
    query,
    where,
    orderBy,
    limit,
    updateDoc as fsUpdateDoc,
    deleteDoc as fsDeleteDoc,
    addDoc as fsAddDoc,
    serverTimestamp,
    writeBatch as fsWriteBatch,
    runTransaction as fsRunTransaction,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import {
    ref,
    uploadBytesResumable,
    getDownloadURL,
    deleteObject
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";
import {
    timestampMillis as adminTimestampMillis,
    subscriptionStatus,
    LEGACY_PROJECT_ID,
    canonicalProjectId,
    isLegacyProjectId,
    projectIdsMatch,
    submissionMatchesProject,
    completedProjectIds,
    projectOnboardingCompleted as isProjectOnboardingCompleted,
    revenueByCurrency,
    formatRevenue,
    CURRENCY_SYMBOLS
} from './elysium-domain.js';
import { ADMIN_COPY, applyStaticCopy } from './admin-i18n.js';

const SUPER_ADMIN_EMAIL = 'daniel.morales@elysiumdr.eu';

// ── Dependencias externas, bajo demanda ─────────────────────────────────────
// `html2pdf` y Chart.js estaban en `admin.html` como <script> síncronos de dos
// CDN distintas: 340 KB en la ruta crítica para exportar un PDF y dibujar dos
// gráficas que la mayoría de las sesiones no llega a abrir.
const CHART_JS_URL = 'https://cdn.jsdelivr.net/npm/chart.js';
const HTML2PDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
const _pendingScripts = new Map();

/**
 * Carga un script una sola vez. Guarda **la promesa**, no el resultado, y la
 * guarda antes de devolverla: si tres gráficas piden Chart.js en el mismo
 * fotograma, las tres esperan a la misma etiqueta en lugar de inyectar tres.
 */
function loadScript(url) {
    if (_pendingScripts.has(url)) return _pendingScripts.get(url);
    const promise = new Promise((resolve, reject) => {
        const tag = document.createElement('script');
        tag.src = url;
        tag.onload = () => resolve();
        tag.onerror = () => reject(new Error(`${url} could not be loaded.`));
        document.head.appendChild(tag);
    }).catch(error => {
        // Si falla la red, no dejar el CDN marcado como intentado para siempre.
        _pendingScripts.delete(url);
        throw error;
    });
    _pendingScripts.set(url, promise);
    return promise;
}

async function ensureChartJs() {
    if (typeof Chart !== 'undefined') return;
    await loadScript(CHART_JS_URL);
}

async function ensureHtml2Pdf() {
    if (typeof html2pdf !== 'undefined') return;
    await loadScript(HTML2PDF_URL);
}

// ── Escrituras que invalidan la memoria del directorio ──────────────────────
// El CRM guarda contactos y oportunidades en memoria durante `CRM_CACHE_MS`
// para no releer Firestore al cambiar de pestaña. Para que esa memoria no
// sobreviva a una edición, se envuelven las primitivas de escritura en lugar de
// repetir la invalidación en los doce sitios que escriben: así una escritura
// que se añada mañana tampoco se olvida de hacerlo.
const CACHED_CONTACT_COLLECTIONS = new Set(['members', 'prospects', 'contacts']);

function noteCrmWrite(reference) {
    // Un DocumentReference conoce su colección en `parent`; un
    // CollectionReference de primer nivel es él mismo y tiene `parent` nulo.
    const collectionId = reference?.parent?.id ?? reference?.id ?? '';
    if (CACHED_CONTACT_COLLECTIONS.has(collectionId)) invalidateContactCache();
    if (collectionId === 'opportunities') invalidateOpportunityCache();
}

async function updateDoc(reference, ...rest) {
    const result = await fsUpdateDoc(reference, ...rest);
    noteCrmWrite(reference);
    return result;
}

async function deleteDoc(reference, ...rest) {
    const result = await fsDeleteDoc(reference, ...rest);
    noteCrmWrite(reference);
    return result;
}

async function addDoc(reference, ...rest) {
    const result = await fsAddDoc(reference, ...rest);
    noteCrmWrite(reference);
    return result;
}

// Un lote o una transacción pueden tocar varias colecciones a la vez y no
// exponen cuáles. Se invalidan las dos memorias: en este CRM siempre escriben
// sobre el perfil de un socio, y una relectura de más es justo lo que se quiere
// después de una operación así.
function writeBatch(database) {
    const batch = fsWriteBatch(database);
    const commit = batch.commit.bind(batch);
    batch.commit = async (...args) => {
        const result = await commit(...args);
        invalidateContactCache();
        invalidateOpportunityCache();
        return result;
    };
    return batch;
}

async function runTransaction(database, updateFunction, options) {
    const result = await fsRunTransaction(database, updateFunction, options);
    invalidateContactCache();
    invalidateOpportunityCache();
    return result;
}

/**
 * El panel operativo incluye finanzas, correo, onboarding y acciones de
 * cuenta; conserva por ello el permiso histórico de superadministrador.
 */
async function isAdminUser(user) {
    if (!user) return false;
    try {
        const token = await user.getIdTokenResult();
        if (token?.claims?.admin === true) return true;
    } catch (error) {
        logger.warn('Could not read the admin claim:', error);
    }
    return String(user.email || '').toLowerCase() === SUPER_ADMIN_EMAIL;
}

// `label` es el nombre canónico: es el que se escribe en `planLabel` dentro de
// Firestore y el que lee el portal del cliente. Lo que se enseña en pantalla
// sale de `copyKey`, para que el idioma del administrador no acabe grabado en
// la suscripción de nadie.
const SUBSCRIPTION_PLANS = {
    hosting:                  { code: 'H0ST', label: 'Hosting',        copyKey: 'planHosting' },
    domain_hosting:           { code: 'H0ST', label: 'Hosting',        copyKey: 'planHosting' },
    basic:                    { code: 'EC01', label: 'Presence',       copyKey: 'planPresence' },
    basic_maintenance:        { code: 'EC01', label: 'Presence',       copyKey: 'planPresence' },
    preferential:             { code: 'EC02', label: 'Infrastructure', copyKey: 'planInfrastructure' },
    preferential_maintenance: { code: 'EC02', label: 'Infrastructure', copyKey: 'planInfrastructure' },
    advanced:                 { code: 'EC03', label: 'Ecosystem',      copyKey: 'planEcosystem' },
    advanced_maintenance:     { code: 'EC03', label: 'Ecosystem',      copyKey: 'planEcosystem' }
};

/** Nombre del plan en el idioma activo, con lo guardado como respaldo. */
function planLabel(planType, stored = '') {
    const plan = SUBSCRIPTION_PLANS[planType];
    return (plan && ui().detail[plan.copyKey]) || stored || plan?.label || planType || '—';
}

/**
 * Las licencias codifican el acuerdo comercial:
 * ELY-{plan}-{M3N|ANL}{1..9}-{identificación fiscal del negocio}.
 */
function buildManualLicense(planType, contractUnit, contractLength, businessId) {
    const planCode = SUBSCRIPTION_PLANS[planType]?.code || 'CSTM';
    const length = Math.min(9, Math.max(1, Number(contractLength) || 1));
    const periodCode = `${contractUnit === 'years' ? 'ANL' : 'M3N'}${length}`;
    const normalizedBusinessId = String(businessId || '').replace(/\D/g, '');
    return {
        licenseCode: `ELY-${planCode}-${periodCode}-${normalizedBusinessId}`,
        periodCode,
        businessId: normalizedBusinessId,
        contractLength: length,
        contractUnit: contractUnit === 'years' ? 'years' : 'months'
    };
}

// ── Conditional Logger ──────────────────────────────────────────────────────
// In production (elysiumdr.eu) all logs are silenced to prevent leaking
// sensitive partner data through the browser console.
const IS_DEV = ['localhost', '127.0.0.1', 'web.app'].some(h => location.hostname.includes(h));
const logger = {
    log:   (...a) => IS_DEV && console.log('[Elysium CRM]', ...a),
    warn:  (...a) => IS_DEV && console.warn('[Elysium CRM]', ...a),
    error: (...a) => console.error('[Elysium CRM]', ...a)  // errors always surface
};

// ── CRM State ───────────────────────────────────────────────────────────────
// Holds all loaded clients in memory so search/sort never re-hits Firestore.
let _allClients   = [];
// Los documentos de `members` tal cual salen de Firestore. `_allClients` los
// funde por correo con prospectos y consultas, así que no sirve para contar
// socios; esta lista sí, y evita volver a descargar la colección en Overview
// y en Licenses.
let _memberRecords = [];
let _contactsTruncated = false;
let _membersUnavailable = false;
// Memoización del directorio y del pipeline. Volver de un perfil a la lista,
// o cambiar de idioma, repintaba antes recargándolo todo desde Firestore.
const CRM_CACHE_MS = 60000;
const CONTACTS_PAGE_LIMIT = 1000;
let _contactsLoadedAt = 0;
let _opportunitiesLoadedAt = 0;
let _contactsInFlight = null;
let _opportunitiesInFlight = null;
let _sortAZ       = true;    // true = A→Z, false = newest first
let _activeFilter = 'all';   // lifecycle filter on the unified directory
let _clientPage = 1;
let _clientRenderCandidates = [];
const CLIENT_PAGE_SIZE = 24;
let _draftUnsub   = null;    // live listener for the guided onboarding session
let _detailLoadVersion = 0;  // prevents a slow client request replacing a newer one
let _detailRenderVersion = 0; // prevents stale async detail renderers writing into a newer view
let _agendaMeetings = [];
let _agendaFilter = 'upcoming';
let _agendaLoadVersion = 0;
let _profileReturnTab = 'clients'; // section to go back to when the profile closes
let _profileTab = 'summary';       // active tab inside the client profile
let _opportunities = [];
let _crmActivities = [];
let _crmUsers = [];
let _crmFiles = [];
let _pipelineMode = 'commercial';
let _reportDays = 30;
let _reportRows = [];
let _selectedContactId = null;
let _editingMeetingId = null;
let commercialPerformanceChartInstance = null;
// Las capacidades de la plataforma tienen tres estados, no dos. Mientras la
// sonda vuela, `unknown` no es «no se puede»: es «todavía no se sabe», y los
// controles que dependen de ella se pintan presentes pero deshabilitados. Con
// un booleano, los valores por defecto optimistas (`create`, `cancel`) dejaban
// pulsar durante esos segundos acciones que iban a fallar contra el backend.
let _platformState = 'unknown';   // 'unknown' | 'ready' | 'partial' | 'offline'
let _platformCapabilities = {
    meetings: { create: true, update: false, cancel: true, notifications: true },
    files: { provider: 'cloudflare-r2', upload: false, download: false }
};

/** ¿Seguimos sin saber qué permite la plataforma? */
function capabilitiesPending() {
    return _platformState === 'unknown';
}

const PORTUGAL_TIME_ZONE = 'Europe/Lisbon';
// Ventana de la agenda. La suma tiene que caber en MAX_MEETING_RANGE_DAYS del
// servicio (760); con 365+365 queda margen y la pestaña «Past» tiene histórico.
const AGENDA_HISTORY_DAYS = 365;
const AGENDA_FUTURE_DAYS = 365;
const CRM_TENANT_ID = 'elysiumdr-eu';
const CONTACT_SOURCE_PRIORITY = { contacts: 1, prospects: 2, members: 3 };
const OPPORTUNITY_STAGES = {
    new:         { label: 'New',         cls: 'stage-new',         probability: 10 },
    contacted:   { label: 'Contacted',   cls: 'stage-contacted',   probability: 30 },
    negotiation: { label: 'Negotiation', cls: 'stage-negotiation', probability: 65 },
    won:         { label: 'Won',         cls: 'stage-won',         probability: 100 },
    lost:        { label: 'Lost',        cls: 'stage-lost',        probability: 0 }
};

// ── Helpers ──────────────────────────────────────────────────────────────────
function crmDate(value) {
    if (!value) return null;
    if (typeof value.toDate === 'function') return value.toDate();
    if (Number.isFinite(value.seconds)) return new Date(value.seconds * 1000);
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

function contactLifecycle(contact) {
    if (contact._sourceCollection === 'members') return contact.isDeactivated === true ? 'inactive' : 'client';
    if (contact._sourceCollection === 'prospects') return 'prospect';
    if (contact.archived === true || contact.status === 'inactive') return 'inactive';
    if (contact.lifecycleStage === 'customer' || contact.status === 'customer') return 'client';
    return 'lead';
}

function contactSourceLabel(contact) {
    const sourceCopy = ui().contacts;
    if (contact._sourceCollection === 'members') return sourceCopy.sourceClientPortal;
    if (contact._sourceCollection === 'prospects') return sourceCopy.sourceProjectRequest;
    if (contact.submittedAt || contact.recordType === 'inquiry') return sourceCopy.sourceWebsiteInquiry;
    return 'CRM';
}

function normalizeContactRecord(snapshot, sourceCollection) {
    const data = snapshot.data();
    const name = data.displayName || data.fullName || data.name
        || [data.firstName, data.lastName].filter(Boolean).join(' ')
        || data.email || ui().contacts.unnamedContact;
    const company = data.companyName || data.company || '';
    const createdAt = data.createdAt || data.submittedAt || data.lastUpdated || null;
    const normalized = {
        ...data,
        id: snapshot.id,
        name,
        displayName: name,
        company,
        email: String(data.email || '').trim().toLowerCase(),
        phone: data.phone || '',
        tags: Array.isArray(data.tags) ? data.tags.filter(tag => typeof tag === 'string') : [],
        createdAt,
        updatedAt: data.updatedAt || data.lastUpdated || createdAt,
        _sourceCollection: sourceCollection,
        _linkedRecords: [{ id: snapshot.id, sourceCollection, data }]
    };
    if (sourceCollection === 'prospects') normalized.role = 'prospect';
    if (sourceCollection === 'contacts' && !normalized.role) {
        normalized.role = data.submittedAt || data.recordType === 'inquiry' ? 'inquiry' : 'contact';
    }
    normalized.lifecycle = contactLifecycle(normalized);
    normalized.sourceLabel = contactSourceLabel(normalized);
    return normalized;
}

/**
 * Une la consulta web, el prospecto y la cuenta cliente por correo. El miembro
 * registrado es el registro canónico porque contiene proyectos, facturación y
 * onboarding; el resto conserva su ID en `_linkedRecords` para no perder nada.
 */
function mergeUnifiedContacts(records) {
    const groups = new Map();
    records.forEach(record => {
        const key = record.email ? `email:${record.email}` : `${record._sourceCollection}:${record.id}`;
        const group = groups.get(key) || [];
        group.push(record);
        groups.set(key, group);
    });

    return [...groups.values()].map(group => {
        const sorted = [...group].sort((a, b) => (
            (CONTACT_SOURCE_PRIORITY[b._sourceCollection] || 0)
            - (CONTACT_SOURCE_PRIORITY[a._sourceCollection] || 0)
        ));
        const canonical = { ...sorted[0] };
        canonical._linkedRecords = sorted.flatMap(item => item._linkedRecords || []);
        canonical.tags = [...new Set(sorted.flatMap(item => item.tags || []))];
        for (const field of ['phone', 'company', 'jobTitle', 'service', 'message', 'lang', 'country', 'region']) {
            if (!canonical[field]) canonical[field] = sorted.find(item => item[field])?.[field] || '';
        }
        canonical.lifecycle = contactLifecycle(canonical);
        canonical.sourceLabel = sorted.map(contactSourceLabel).filter((value, index, all) => all.indexOf(value) === index).join(' · ');
        return canonical;
    }).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }));
}

function findUnifiedContactById(contactId) {
    return _allClients.find(contact => contact.id === contactId
        || contact._linkedRecords?.some(record => record.id === contactId)) || null;
}

/**
 * Descarga el directorio unificado. Dentro de `CRM_CACHE_MS` devuelve lo que ya
 * hay en memoria: navegar entre pestañas y cambiar de idioma repintan, no
 * recargan. Las mutaciones pasan `{ force: true }`.
 */
async function loadUnifiedContactData({ force = false } = {}) {
    if (!force && _contactsLoadedAt && Date.now() - _contactsLoadedAt < CRM_CACHE_MS) return _allClients;
    if (_contactsInFlight) return _contactsInFlight;
    _contactsInFlight = fetchUnifiedContactData().finally(() => { _contactsInFlight = null; });
    return _contactsInFlight;
}

/**
 * El directorio se pide con `limit(CONTACTS_PAGE_LIMIT)`. Mientras quepa, los
 * totales de Overview y Licenses son exactos; el día que no quepa, dejarían de
 * serlo en silencio. Esto lo dice en pantalla, y solo entonces gasta una
 * agregación de recuento para dar la cifra real.
 */
function reportContactTruncation() {
    const warning = document.getElementById('stats-truncation-warning');
    if (!warning) return;
    if (_membersUnavailable) {
        warning.hidden = false;
        warning.textContent = ui().overview.truncationWarning;
        return;
    }
    if (!_contactsTruncated) {
        warning.hidden = true;
        return;
    }
    warning.hidden = false;
    warning.textContent = ui().overview.truncatedFirst(CONTACTS_PAGE_LIMIT);
    getCountFromServer(collection(db, 'members'))
        .then(snapshot => {
            const total = snapshot.data().count;
            warning.textContent = ui().overview.truncatedOf(CONTACTS_PAGE_LIMIT, total);
        })
        .catch(error => logger.warn('The exact member count could not be read.', error));
}

/** Invalida el directorio tras una escritura. */
function invalidateContactCache() {
    _contactsLoadedAt = 0;
}

async function fetchUnifiedContactData() {
    const [membersResult, prospectsResult, contactsResult] = await Promise.allSettled([
        getDocs(query(collection(db, 'members'), limit(CONTACTS_PAGE_LIMIT))),
        getDocs(query(collection(db, 'prospects'), limit(CONTACTS_PAGE_LIMIT))),
        getDocs(query(collection(db, 'contacts'), limit(CONTACTS_PAGE_LIMIT)))
    ]);
    const records = [];
    if (membersResult.status === 'fulfilled') {
        // Se guardan crudos para Overview y Licenses, que antes volvían a
        // descargar la colección entera para calcular lo mismo.
        _memberRecords = membersResult.value.docs.map(item => ({ id: item.id, ...item.data() }));
        _membersUnavailable = false;
        // Si la página vuelve llena, hay socios que no se han bajado y los
        // totales serían mentira. Se marca para avisarlo en pantalla.
        _contactsTruncated = membersResult.value.docs.length >= CONTACTS_PAGE_LIMIT;
        membersResult.value.docs.forEach(item => {
            const data = item.data();
            if (data.email === SUPER_ADMIN_EMAIL || ['admin', 'root'].includes(String(data.role || '').toLowerCase())) return;
            records.push(normalizeContactRecord(item, 'members'));
        });
    } else {
        // Antes, un fallo aquí hacía estallar `loadStats` y se veía el error. Al
        // calcular desde `_memberRecords`, ese mismo fallo pintaría ceros sin
        // decir nada: se marca para avisarlo igual que el truncamiento.
        _memberRecords = [];
        _contactsTruncated = false;
        _membersUnavailable = true;
        logger.warn('Members could not be loaded.', membersResult.reason);
    }
    if (prospectsResult.status === 'fulfilled') {
        prospectsResult.value.docs.forEach(item => records.push(normalizeContactRecord(item, 'prospects')));
    } else logger.warn('Prospects could not be loaded.', prospectsResult.reason);
    if (contactsResult.status === 'fulfilled') {
        contactsResult.value.docs.forEach(item => records.push(normalizeContactRecord(item, 'contacts')));
    } else logger.warn('Contacts could not be loaded.', contactsResult.reason);

    _allClients = mergeUnifiedContacts(records);
    _contactsLoadedAt = Date.now();
    return _allClients;
}

async function loadCrmUsers() {
    const current = auth.currentUser;
    const fallback = current ? {
        id: current.uid,
        displayName: current.displayName || current.email?.split('@')[0] || 'Elysium administrator',
        email: current.email || '',
        role: 'admin'
    } : null;
    try {
        const snap = await getDocs(query(
            collection(db, 'users'),
            where('tenantId', '==', CRM_TENANT_ID),
            where('status', '==', 'active'),
            limit(100)
        ));
        const byId = new Map(snap.docs.map(item => [item.id, { id: item.id, ...item.data() }]));
        if (fallback && !byId.has(fallback.id)) byId.set(fallback.id, fallback);
        _crmUsers = [...byId.values()].sort((a, b) => String(a.displayName || a.email || '').localeCompare(String(b.displayName || b.email || '')));
    } catch (error) {
        logger.warn('CRM users could not be loaded; using the current administrator.', error);
        _crmUsers = fallback ? [fallback] : [];
    }
    renderAssigneeOptions();
    return _crmUsers;
}

function renderAssigneeOptions() {
    const select = document.getElementById('meeting-assignee');
    if (!select) return;
    const selected = select.value || auth.currentUser?.uid || '';
    select.innerHTML = _crmUsers.map(user => (
        `<option value="${esc(user.id)}">${esc(user.displayName || user.email || ui().contacts.ownerTeam)}</option>`
    )).join('');
    if (_crmUsers.some(user => user.id === selected)) select.value = selected;
    else if (auth.currentUser) select.value = auth.currentUser.uid;
}

function contactSelectionValue(contact) {
    return `${contact._sourceCollection}:${contact.id}`;
}

function contactFromSelection(value) {
    const [sourceCollection, ...idParts] = String(value || '').split(':');
    const id = idParts.join(':');
    return _allClients.find(contact => contact._sourceCollection === sourceCollection && contact.id === id)
        || findUnifiedContactById(id);
}

/** Escape a string for safe interpolation into innerHTML */
function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, ch => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
}

/** Normalize untrusted links and reject executable/non-web URL schemes. */
function safeUrl(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return '';
    try {
        const parsed = new URL(raw);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
    } catch {
        return '';
    }
}

/**
 * Firestore rejects `undefined` anywhere in a payload. Client objects assembled
 * in memory carry undefined keys whenever the source doc lacks that field, so
 * strip them before writing. Class instances (Timestamp, Date, GeoPoint…) are
 * returned untouched: rebuilding them as plain objects would corrupt them.
 */
function stripUndefined(value) {
    if (Array.isArray(value)) return value.map(stripUndefined);
    if (value === null || typeof value !== 'object') return value;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return value;

    const clean = {};
    for (const [key, val] of Object.entries(value)) {
        if (val === undefined) continue;
        clean[key] = stripUndefined(val);
    }
    return clean;
}

/*  Todo lo que convierte una marca de tiempo pasa por `crmDate()`.
    Habia siete sitios repitiendo `value.seconds ? new Date(value.seconds*1000)
    : new Date(value)`, que ignora los Timestamp que solo exponen `toDate()` y
    no protege contra fechas invalidas: la agenda mezcla Timestamp de Firestore
    con cadenas ISO de la API, asi que el mismo dato se pintaba distinto segun
    de donde viniera.                                                        */

/** Firestore timestamp or date → the YYYY-MM-DD an <input type="date"> needs. */
function adminDateInputValue(value) {
    const date = crmDate(value);
    if (!date) return '';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatAdminDate(value) {
    const date = crmDate(value);
    if (!date) return '—';
    const locale = currentLang === 'es' ? 'es-CR' : currentLang === 'pt' ? 'pt-PT' : 'en-GB';
    return date.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatActivitySummary(type, payload = {}, memberName = '') {
    const name = memberName || 'Contact';
    switch (type) {
        case 'payment_recorded':
            return `Payment recorded for ${name}`;
        case 'stage_changed':
            return `Stage changed to ${payload.toStage || 'new stage'} for ${name}`;
        case 'prospect_promoted':
            return `Prospect promoted to partner: ${name}`;
        case 'project_url_set':
            return `Project URL assigned to ${name}`;
        case 'financials_updated':
            return `Financial agreement updated for ${name}`;
        case 'subscription_updated':
            return `Subscription status updated (${payload.status || 'active'}) for ${name}`;
        case 'subscription_assigned':
            return `License assigned to ${name}`;
        case 'report_added':
            return `Report "${payload.title || 'Document'}" published for ${name}`;
        case 'report_removed':
            return `Report "${payload.title || 'Document'}" removed from ${name}`;
        case 'notes_updated':
            return `Notes updated for ${name}`;
        case 'account_suspended':
            return `Account suspended for ${name}`;
        case 'account_reactivated':
            return `Account reactivated for ${name}`;
        case 'note_added':
            return `Internal note on ${name}`;
        default:
            return `${String(type || 'activity').replaceAll('_', ' ')}: ${name}`;
    }
}

/**
 * `crmIsShortText` en `firestore.rules` rechaza los controles ASCII salvo tab,
 * LF y CR. Un valor copiado de un PDF o de Word los arrastra sin que se vean, y
 * la escritura entera se deniega. Se limpian aquí, no en la regla: la regla es
 * la última defensa, no el saneador.
 */
function crmText(value, maxLength) {
    return String(value ?? '')
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
        .slice(0, maxLength);
}

/**
 * Divisa de trabajo de un contacto.
 *
 * OJO: el campo NO se llama `currency`. Un contacto nunca ha tenido esa clave —
 * la preferencia del cliente vive en `preferredCurrency` (la fija el admin en
 * la ficha) y el acuerdo concreto en `financials.currency`. Leer `.currency`
 * devuelve siempre `undefined` y deja todo en euros sin avisar.
 *
 * `firestore.rules` exige `^[A-Z]{3}$`, así que se valida antes de escribir:
 * un valor sucio en el documento del cliente no debe tumbar la oportunidad.
 */
function contactCurrency(contact) {
    const candidates = [
        contact?.preferredCurrency,
        contact?.financials?.currency,
        contact?.subscription?.currency
    ];
    const match = candidates.find(value => /^[A-Z]{3}$/.test(String(value || '')));
    return match || 'EUR';
}

/** Las reglas acotan `payload` a 30 claves; se recorta antes de escribir. */
function crmPayload(payload) {
    const clean = stripUndefined(payload || {});
    const entries = Object.entries(clean).slice(0, 30);
    return Object.fromEntries(entries);
}

/**
 * Añade un evento al registro inmutable de auditoría (fire-and-forget).
 * Nunca bloquea ni hace fallar la operación que lo dispara.
 *
 * La forma tiene que ser EXACTAMENTE la que admite `crmIsValidActivity` en
 * `firestore.rules`: su `hasOnly` no incluye `memberId` ni `memberName`, así
 * que basta con arrastrarlos para que la regla tenant-aware deniegue y la
 * escritura dependa de `isSuperAdmin()`. El nombre del contacto no se pierde:
 * `formatActivitySummary` ya lo incrusta en `summary`, y el histórico legacy
 * se sigue leyendo por `memberId` en `loadContactDrawerData`.
 */
function logActivity(memberId, memberName, type, payload = {}) {
    const actorUid = auth.currentUser?.uid;
    // La regla exige `actorUid == request.auth.uid`; sin sesión no hay evento
    // que escribir y un `null` sería un rechazo garantizado.
    if (!actorUid) return Promise.resolve();
    const entityId = crmText(memberId || actorUid, 128);
    const summary = crmText(formatActivitySummary(type, payload, memberName), 240)
        || crmText(type, 240) || 'CRM activity';
    return addDoc(collection(db, 'activities'), {
        schemaVersion: 1,
        tenantId: CRM_TENANT_ID,
        entityType: 'contact',
        entityId,
        contactId: memberId ? crmText(memberId, 128) : null,
        type: crmText(type, 64) || 'activity',
        summary,
        body: crmText(typeof payload?.notes === 'string' ? payload.notes : '', 5000),
        payload: crmPayload(payload),
        actorUid,
        actorEmail: crmText(auth.currentUser?.email || '', 254),
        actorRole:  'admin',
        occurredAt: serverTimestamp(),
        createdAt:  serverTimestamp()
    }).catch(err => logger.error('logActivity failed:', err));
}

/** Human-readable relative time from Firestore timestamp */
function timeAgo(ts) {
    const d = crmDate(ts);
    if (!d) return '';
    const diff = Date.now() - d.getTime();
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);
    if (mins  <  2) return 'just now';
    if (mins  < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days  <  2) return 'yesterday';
    if (days  < 30) return `${days}d ago`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Tears the client profile down: cancels in-flight renders, drops the Co-Pilot
 * draft listener and empties the section so the next partner starts clean.
 */
function closeClientProfile() {
    _detailLoadVersion++;
    _detailRenderVersion++;
    if (_draftUnsub) { _draftUnsub(); _draftUnsub = null; }
    if (clientRevenueChartInstance) { clientRevenueChartInstance.destroy(); clientRevenueChartInstance = null; }
    const section = document.getElementById('client-profile');
    if (section) {
        section.classList.remove('active');
        const content = document.getElementById('detail-content');
        if (content) content.innerHTML = '';
    }
}

/** Animate a progress bar fill after a paint frame */
function animateProgress(el, pct) {
    if (!el) return;
    requestAnimationFrame(() => {
        setTimeout(() => { el.style.width = `${Math.min(100, Math.max(0, pct))}%`; }, 60);
    });
}

/** Get the first character(s) to use as avatar initials */
function initials(name) {
    if (!name) return '?';
    return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

/* ── File uploads ────────────────────────────────────────────────────────
   The previous widget stacked a transparent <input type="file"> and a button
   with `pointer-events: none`, but never positioned the input over it — the
   visible button was inert and nothing could be uploaded. A plain <label for>
   over a visually hidden input needs no positioning at all, is reachable by
   keyboard, and leaves the surrounding box free to accept a drop.
   ───────────────────────────────────────────────────────────────────────── */

/** Markup for a drop zone whose label opens the native file picker. */
function fileDropzone(inputId, labelId, placeholder, accept = 'application/pdf,image/*') {
    const t = translations[currentLang];
    return `
        <div class="portal-dropzone" data-dropzone-for="${esc(inputId)}">
            <input type="file" id="${esc(inputId)}" class="portal-sr-only" accept="${esc(accept)}">
            <span class="portal-dropzone-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
            </span>
            <label class="portal-dropzone-copy" for="${esc(inputId)}">
                <span class="portal-dropzone-name" id="${esc(labelId)}">${esc(placeholder)}</span>
                <span class="portal-dropzone-hint">${esc(t.upload_hint)}</span>
            </label>
        </div>`;
}

/** Markup for the progress bar that goes with a drop zone. */
function uploadProgress(prefix) {
    return `
        <div class="portal-upload-progress" id="${esc(prefix)}-progress" hidden>
            <div class="portal-upload-track"><div class="portal-upload-fill" id="${esc(prefix)}-progress-fill"></div></div>
            <span class="portal-upload-label" id="${esc(prefix)}-progress-label"></span>
        </div>`;
}

/** Wires clicking, dropping and the filename echo for one drop zone. */
function bindDropzone(inputId, labelId, placeholder) {
    const input = document.getElementById(inputId);
    const zone = document.querySelector(`.portal-dropzone[data-dropzone-for="${inputId}"]`);
    const label = document.getElementById(labelId);
    if (!input || !zone) return;

    const showName = () => {
        if (!label) return;
        const file = input.files?.[0];
        label.textContent = file
            ? (file.name.length > 34 ? `${file.name.slice(0, 31)}…` : file.name)
            : placeholder;
    };

    // The <label> already opens the picker; anywhere else in the zone should too.
    zone.addEventListener('click', event => {
        if (event.target.closest('label, input')) return;
        input.click();
    });
    input.addEventListener('change', showName);

    ['dragenter', 'dragover'].forEach(type => zone.addEventListener(type, event => {
        event.preventDefault();
        zone.classList.add('is-dragover');
    }));
    ['dragleave', 'dragend'].forEach(type => zone.addEventListener(type, () => {
        zone.classList.remove('is-dragover');
    }));
    zone.addEventListener('drop', event => {
        event.preventDefault();
        zone.classList.remove('is-dragover');
        const dropped = event.dataTransfer?.files?.[0];
        if (!dropped) return;
        const transfer = new DataTransfer();
        transfer.items.add(dropped);
        input.files = transfer.files;
        showName();
    });
}

/**
 * Uploads with real progress. The old code raced `uploadBytes` against a 15 s
 * timeout: past that it reported a failure while the upload kept going, so the
 * file was orphaned in Storage. A resumable upload can be watched and, if it
 * genuinely fails, reports why.
 */
function uploadFileWithProgress(storageRef, file, prefix) {
    const t = translations[currentLang];
    const wrap = document.getElementById(`${prefix}-progress`);
    const fill = document.getElementById(`${prefix}-progress-fill`);
    const label = document.getElementById(`${prefix}-progress-label`);
    if (wrap) wrap.hidden = false;

    return new Promise((resolve, reject) => {
        const task = uploadBytesResumable(storageRef, file);
        task.on('state_changed',
            snapshot => {
                const pct = snapshot.totalBytes
                    ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
                    : 0;
                if (fill) fill.style.width = `${pct}%`;
                if (label) label.textContent = `${t.upload_progress} ${pct}%`;
            },
            error => {
                if (wrap) wrap.hidden = true;
                reject(error);
            },
            async () => {
                try {
                    const url = await getDownloadURL(task.snapshot.ref);
                    if (wrap) wrap.hidden = true;
                    resolve(url);
                } catch (error) {
                    if (wrap) wrap.hidden = true;
                    reject(error);
                }
            }
        );
    });
}

/** Turns a Firebase Storage error code into something an admin can act on. */
function storageErrorMessage(error) {
    const t = translations[currentLang];
    switch (error?.code) {
        case 'storage/unauthorized':
        case 'storage/unauthenticated':
            return t.upload_failed_permission;
        case 'storage/retry-limit-exceeded':
        case 'storage/canceled':
            return t.upload_failed_network;
        case 'storage/quota-exceeded':
            return t.upload_failed_size;
        default:
            return `${t.upload_failed_generic} ${error?.message || ''}`.trim();
    }
}

/* ── Payment ledger ──────────────────────────────────────────────────────
   `subscription_payments` is the record of money received: the CRM's payment
   history and the client's own billing tab both read it. A payment receipt
   filed as a project document never reaches it, so the client sees the file
   under Documents with no amount, plan or invoice column.
   ───────────────────────────────────────────────────────────────────────── */

/** One row per payment, newest first. */
function renderPaymentHistory(payments, t) {
    if (!payments.length) return `<p class="payment-history-empty">${esc(t.no_payments)}</p>`;
    return payments.map(payment => {
        const symbol = CURRENCY_SYMBOLS[payment.currency] || '€';
        const invoiceUrl = safeUrl(payment.invoiceUrl);
        const heading = payment.title || planLabel(payment.planType, payment.planLabel || payment.planType);
        const paidOn = formatAdminDate(payment.paymentDate) || '—';
        return `
            <div class="payment-row">
                <div class="payment-row-main">
                    <div class="payment-row-title">${esc(heading)}</div>
                    <div class="payment-row-meta">
                        <span>${esc(paidOn)}</span>
                        ${payment.licenseCode ? `<span class="payment-row-license">${esc(payment.licenseCode)}</span>` : ''}
                    </div>
                </div>
                <div class="payment-row-side">
                    <span class="payment-row-amount">${symbol}${esc(payment.amount ?? 0)}</span>
                    ${invoiceUrl ? `<a href="${esc(invoiceUrl)}" target="_blank" rel="noopener" class="report-btn" title="${esc(t.view_invoice)}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                    </a>` : ''}
                    <button type="button" class="report-btn btn-delete btn-delete-payment" data-id="${esc(payment.id)}" title="${esc(ui().detail.deletePayment)}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </div>
            </div>`;
    }).join('');
}

/**
 * Turns a project document into a payment record.
 * Deterministic id from the stored file path, so moving the same receipt twice
 * overwrites one record instead of duplicating the income.
 */
function receiptToPayment(report, userId, member) {
    const subscription = member.subscription || null;
    const paymentDate = report.date ? new Date(`${report.date}T12:00:00`) : null;
    // The stored file path already carries a timestamp, so it is unique per
    // receipt. Entries filed before uploads recorded a path fall back to their
    // own contents, which is enough to keep a repeated run from duplicating.
    const fingerprint = report.filePath
        || `${userId}_${report.title || ''}_${report.date || ''}_${report.amount || ''}`;
    return {
        id: `receipt_${fingerprint.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`.slice(0, 480),
        data: {
            userId,
            userName: member.name || null,
            userEmail: member.email || null,
            title: report.title || null,
            planType: subscription?.planType || null,
            planLabel: subscription?.planLabel || null,
            billingCycle: subscription?.billingCycle || null,
            licenseCode: subscription?.licenseCode || member.licenseCode || null,
            businessId: subscription?.businessId || member.businessId || null,
            amount: parseFloat(report.amount),
            currency: report.currency || 'EUR',
            invoiceUrl: report.url || null,
            invoicePath: report.filePath || null,
            paymentDate: Number.isNaN(paymentDate?.getTime()) ? null : paymentDate,
            recordedAt: serverTimestamp(),
            recordedBy: 'admin',
            source: 'manual',
            migratedFrom: 'project_document'
        }
    };
}

/* ── Platform API ────────────────────────────────────────────────────────
   Scheduling a meeting has to travel through `elysium-billing`: the browser
   cannot send the confirmation email or the calendar invitation, and writing
   the meeting straight to Firestore skips the endpoint that does. Same
   convention as the customer portal, so both read one configuration.
   ───────────────────────────────────────────────────────────────────────── */

const ADMIN_API_TIMEOUT_MS = 20000;

function platformApiOrigin() {
    return String(window.ELYSIUM_API_URL || window.ELYSIUM_BILLING_API_URL || '').trim().replace(/\/$/, '');
}

function platformApiConfigured() {
    return Boolean(platformApiOrigin())
        || window.ELYSIUM_API_SAME_ORIGIN === true
        || window.ELYSIUM_BILLING_SAME_ORIGIN === true;
}

/**
 * Calls the platform service as the signed-in administrator. Throws with the
 * service's own error code so the caller can tell "not deployed" apart from
 * "the data was rejected".
 */
async function platformRequest(path, { method = 'POST', body = null, headers = {}, timeoutMs = ADMIN_API_TIMEOUT_MS } = {}) {
    if (!platformApiConfigured()) {
        const error = new Error(ui().platform.notConfigured);
        error.code = 'api_not_configured';
        throw error;
    }
    const user = auth.currentUser;
    if (!user) {
        const error = new Error(ui().platform.notSignedIn);
        error.code = 'unauthenticated';
        throw error;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
        const token = await user.getIdToken();
        const response = await fetch(`${platformApiOrigin()}${path}`, {
            method,
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...headers },
            body: body ? JSON.stringify(body) : null,
            signal: controller.signal
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
            const error = new Error(payload.error || `Request failed (${response.status}).`);
            error.code = payload.code || String(response.status);
            throw error;
        }
        return payload;
    } catch (error) {
        if (error.name === 'AbortError') {
            const timeout = new Error(ui().platform.timeout);
            timeout.code = 'api_timeout';
            throw timeout;
        }
        throw error;
    } finally {
        window.clearTimeout(timer);
    }
}

function updatePlatformStatus(state, label) {
    _platformState = state;
    const status = document.getElementById('crm-platform-status');
    if (!status) return;
    status.classList.toggle('is-checking', state === 'unknown');
    status.classList.toggle('is-partial', state === 'partial');
    status.classList.toggle('is-offline', state === 'offline');
    const text = status.querySelector('span');
    if (text) text.textContent = label;
}

/**
 * La interfaz pregunta al backend qué acciones existen de verdad. El
 * fallback describe la revisión actualmente publicada y evita controles que
 * terminarían en un 404 mientras se despliega la siguiente revisión.
 */
async function loadPlatformCapabilities() {
    try {
        // 20 s son para una mutación que el administrador ha lanzado a
        // conciencia. Esta sonda solo decide qué botones se activan: si el
        // servicio no contesta en 5, se sigue con las capacidades por defecto.
        const capabilities = await platformRequest('/api/capabilities', { method: 'GET', timeoutMs: 5000 });
        _platformCapabilities = {
            meetings: { ..._platformCapabilities.meetings, ...(capabilities.meetings || {}) },
            files: { ..._platformCapabilities.files, ...(capabilities.files || {}) }
        };
        const fullyReady = _platformCapabilities.files.upload && _platformCapabilities.files.download;
        updatePlatformStatus(fullyReady ? 'ready' : 'partial',
            fullyReady ? ui().platform.ready : ui().platform.partial);
    } catch (error) {
        if (error.code === '404') {
            updatePlatformStatus('partial', ui().platform.updatePending);
            return _platformCapabilities;
        }
        _platformCapabilities = {
            meetings: { create: false, update: false, cancel: false, notifications: false },
            files: { provider: 'cloudflare-r2', upload: false, download: false }
        };
        updatePlatformStatus('offline', ui().platform.offline);
        logger.warn('Platform capabilities could not be loaded.', error);
    }
    return _platformCapabilities;
}

/**
 * Repinta lo que depende de las capacidades cuando la sonda por fin contesta.
 * Se llama dos veces: al arrancar, para dejar los controles en su estado de
 * espera, y al resolverse la promesa, para fijarlos.
 */
function refreshCapabilityDependentViews() {
    const pending = capabilitiesPending();

    // El botón de crear/guardar reunión no se puede pulsar mientras no se sepa.
    const createButton = document.getElementById('meeting-create-btn');
    if (createButton) {
        createButton.disabled = pending;
        if (pending) createButton.setAttribute('aria-busy', 'true');
        else createButton.removeAttribute('aria-busy');
    }

    const activeSection = document.querySelector('.portal-section.active')?.id;
    if (activeSection === 'agenda') {
        if (_agendaView === 'list') renderAgendaMeetings();
        else renderAgendaCalendar();
    }

    // El cajón 360º usa las capacidades de archivos. `_crmActivities` y
    // `_crmFiles` guardan lo que ya se descargó, así que se repinta sin red.
    if (_selectedContactId) {
        const contact = findUnifiedContactById(_selectedContactId);
        if (contact) renderContactDrawer(contact, { activities: _crmActivities, files: _crmFiles });
    }
}

/** Shows or clears an inline `.portal-alert`, instead of an alert() dialog. */
function setInlineAlert(elementId, message, kind = 'is-error') {
    const element = document.getElementById(elementId);
    if (!element) return;
    element.className = `portal-alert ${kind}`;
    element.textContent = message || '';
    element.hidden = !message;
}

const translations = {
    en: {
        logout: "Logout",
        back_to_home: "Back to Home",
        delete_contact: "Delete contact",
        delete_contact_confirm: "Are you sure you want to delete this contact? This action cannot be undone and will remove the contact from the CRM.",
        delete_contact_error: "Could not delete contact: ",
        profile: {
            eyebrow: "Your account",
            title: "Edit profile",
            nameLabel: "Display name",
            emailLabel: "Email",
            hint: "This name signs your research publications and identifies you in the assignee list. Your email is your sign-in and cannot be changed here.",
            cancel: "Cancel",
            save: "Save profile",
            saving: "Saving…",
            saved: "Profile updated.",
            nameRequired: "Enter a name of at least two characters.",
            saveError: "The profile could not be saved. Try again.",
            photoLabel: "Profile photo",
            photoHint: "JPG, PNG or WebP · max. 2 MB",
            photoChoose: "Choose photo",
            photoRemove: "Remove",
            photoType: "Choose a JPG, PNG or WebP image.",
            photoSize: "The photo must be 2 MB or smaller.",
            uploading: "Uploading"
        },
        licenses_title: "Licenses",
        licenses_desc: "Licenses assigned by active subscriptions, whether paid online or recorded manually.",
        table_code: "Code",
        table_status: "Status",
        table_client: "Client",
        table_plan: "Plan",
        table_origin: "Origin",
        table_renewal: "Next renewal",
        unnamed_client: "Unnamed Client",
        no_company: "No Company",
        completed: "✓ Completed",
        pending: "○ Pending",
        none: "None",
        accepted: "✓ Accepted",
        not_found: "✗ Not Found",
        rejected: "✗ Rejected",
        yes: "Yes",
        no: "No",
        error_stats: "Error loading dashboard stats.",
        error_clients: "Error loading clients list.",
        error_licenses: "Error loading licenses.",
        // Detail View Keys
        project_link_title: "Project Link",
        save_link: "Save Link",
        project_cost: "Project Cost",
        monthly_fee: "Monthly Maint. Fee",
        discount: "Discount",
        status_prospect: "Prospect (No Billing)",
        status_dev: "In Development",
        status_free: "Free Tier",
        status_active: "Active Maintenance",
        save_financials: "Save Financials",
        saved: "Saved!",
        invoices_reports: "Invoices & Reports",
        no_reports: "No reports uploaded yet.",
        upload_new: "Upload New Document",
        title_placeholder: "Title (e.g. Invoice Feb 2026)",
        amount_placeholder: "Amount",
        choose_file: "Choose File...",
        upload_btn: "Upload",
        uploading: "Uploading...",
        error_title_file: "Title and File are required.",
        onboarding_empty: "The user has not completed the onboarding for this project.",
        step1_title: "1. Primary Contact Info",
        full_name: "Full Name",
        role_pos: "Position / Role",
        email: "Email",
        country: "Country",
        phone_wa: "Phone / WhatsApp",
        step2_title: "2. Company Information",
        company_name: "Company Name",
        industry_sector: "Industry Sector",
        org_size: "Organization Size",
        curr_website: "Current Website",
        business_desc: "Business Description",
        step3_title: "3. Interests & Needs",
        services_interest: "Services of Interest",
        main_needs: "Main Needs",
        step4_title: "4. Project Stage & History",
        curr_stage: "Current Stage",
        prev_provider: "Previous Provider?",
        provider_name: "Provider Name",
        no_provider_reason: "Reason for No Provider",
        prev_experience: "Previous Experience",
        improvement_wishes: "Improvement Wishes",
        step5_title: "5. Problems & Objectives",
        company_vision: "Company Vision",
        company_mission: "Company Mission",
        prob_solve: "Problem to Solve",
        goal_desc: "Goal Description",
        main_priorities: "Main Priorities",
        step6_title: "6. Digital Presence",
        curr_site_status: "Current Website Status",
        active_assets: "Active Assets",
        curr_frustrations: "Current Frustrations",
        step7_title: "7. Audience & Clients",
        ideal_customer: "Ideal Customer Profile",
        target_categories: "Target Audience Categories",
        step8_title: "8. Functional Scope",
        req_features: "Required Features",
        web_sections_req: "Web Sections Required",
        app_intended_users: "App Intended Users",
        other_func_req: "Other Functional Requirements",
        step9_title: "9. Content & Materials",
        texts_ready: "Texts Ready?",
        visuals_ready: "Visuals Ready?",
        branding_ready: "Branding Ready?",
        step10_title: "10. Brand Style & Visual Feeling",
        brand_feeling: "Brand Feeling Keywords",
        design_avoid: "What to avoid in design",
        step11_title: "11. Integrations",
        tools_integrate: "Tools to Integrate",
        integ_workflow: "Integration Workflow Description",
        step12_title: "12. Operations & Admin",
        who_updates: "Who updates content?",
        change_freq: "Change Frequency",
        ongoing_support: "Ongoing Support Interest",
        step13_title: "13. Security & Performance",
        tech_priorities: "Technical Priorities",
        past_tech_problems: "Past Technical Problems",
        step14_title: "14. SEO & Visibility",
        seo_priority_lvl: "SEO Priority Level",
        step15_title: "15. Time & Urgency",
        pref_start: "Preferred Start",
        spec_deadline: "Specific Deadline?",
        urgency_lvl: "Urgency Level (1-5)",
        step16_title: "16. Budget & Payment",
        invest_range: "Investment Range",
        payment_pref: "Payment Preferences",
        step17_title: "17. Decision Making",
        decision_makers: "Decision Makers",
        referral_source: "Referral Source",
        trust_factor: "Key Trust Factor",
        step18_title: "18. Final Thoughts",
        impact_success: "Impact of Success",
        main_project_worries: "Main Project Worries",
        ideal_exp_replicate: "Ideal Experience to Replicate",
        step19_title: "19. Privacy & Consent",
        privacy_consent: "Privacy Consent",
        marketing_consent: "Marketing Consent",
        pdf_briefing: "Partner Briefing",
        pdf_confidential: "Confidential",
        pdf_footer_text: "© 2024 Elysium λ Development — Confidential Internal Document",
        save_link: "Save Link",
        download_pdf: "Download PDF",
        back_to_list: "Back",
        payment_history: "Payment history",
        no_payments: "No payments recorded yet.",
        view_invoice: "View invoice",
        receipts_here: n => `${n} of these documents carry an amount, so they are payment receipts. Filed here they never reach the ledger and the client sees them under Documents instead of Billing.`,
        receipts_elsewhere: n => `${n} payment receipt${n === 1 ? '' : 's'} still filed under Documents are missing from this history.`,
        move_receipts: "Move to payment history",
        move_receipt_one: "Register as payment",
        move_receipts_confirm: n => `Move ${n} receipt${n === 1 ? '' : 's'} to the payment history? The file stays where it is; the client will see it under Billing, with its amount.`,
        moving_receipts: "Moving…",
        move_receipts_failed: "Could not move the receipts:",
        member_since: "Member since",
        suspended_tag: "Suspended",
        tab_summary: "Summary",
        tab_billing: "Subscription & payments",
        tab_documents: "Documents",
        tab_onboarding: "Onboarding",
        tab_activity: "Activity",
        kpi_revenue: "Registered income",
        kpi_plan: "Active plan",
        kpi_next_billing: "Next billing",
        kpi_deliveries: "Onboarding deliveries",
        upload_hint: "PDF or image · drop it here or click",
        upload_progress: "Uploading",
        upload_failed_permission: "Storage refused the upload. Sign in again as the administrator.",
        upload_failed_network: "The connection dropped during the upload. Try again.",
        upload_failed_size: "The file exceeds the storage quota.",
        upload_failed_generic: "The file could not be uploaded.",
        saving: "Saving...",
        saved: "Saved!",
        stage_contact: "First Contact",
        stage_proto: "Prototyping",
        stage_dev: "Development",
        stage_delivery: "Delivery & Publication",
        stage_maint: "Maintenance",
        mail: {
            title: "Mail",
            desc: "Compose and send email from the Elysium mailboxes.",
            composeEyebrow: "New message", composeTitle: "Compose",
            labelFrom: "From", labelReply: "Reply-To", labelTo: "To", labelCc: "Cc", labelBcc: "Bcc",
            labelSubject: "Subject", labelBody: "HTML template", labelAttachments: "Attachments",
            removeCc: "Remove Cc", removeBcc: "Remove Bcc", removeReply: "Remove Reply-To",
            removeRecipient: address => `Remove ${address}`,
            bodyHint: "Drop the finished email here or choose it; its preview appears beside the form.",
            attachmentsHint: "Drop files here · up to 10 files, 8 MB each and 12 MB in total.",
            importText: "Choose .html", addFiles: "Add files", sendText: "Send",
            sendShortcut: "Send (⌘/Ctrl + Enter)",
            loadingSenders: "Loading mailboxes…", noSenders: "No mailbox available",
            subjectPlaceholder: "A clear subject for this message",
            removeTemplate: "Remove HTML template", previewFrameTitle: "Email preview",
            secureLabel: "Secure SMTP", previewEyebrow: "Recipient view", previewTitle: "Email preview",
            noTemplate: "No template", readyTemplate: "Ready", liveBadge: "Live",
            previewEmptyTitle: "Your message will appear here",
            previewEmptyCopy: "Write the message or choose an HTML template to inspect it before sending.",
            deviceDesktop: "Desktop view", deviceMobile: "Mobile view",
            noSubject: "(no subject)", noRecipients: "No recipients yet",
            inboxTo: (to, cc) => `to ${to}${cc ? ` · cc ${cc}` : ''}`,
            bodyTabs: "Message body", tabWrite: "Write", tabTemplate: "HTML template",
            letterLang: "Email language",
            bodyPlaceholder: "Dear Ms Rivera,\n\nWrite the message here. Leave a blank line between paragraphs.",
            signatureLabel: "Signature", signatureNone: "No signature",
            recentTag: "Recent",
            formatHint: "**bold** · lines starting with “- ” become a list · links are detected automatically",
            deliveryLabel: "Delivery", deliveryIndividual: "One by one", deliveryGroup: "As a group",
            deliveryIndividualHint: count => `Each of the ${count} recipients gets their own email and does not see the others.`,
            deliveryGroupHint: "A single email: everyone sees who is in To and Cc.",
            deliveryCopiesHint: "Cc and Bcc need a single email for everyone.",
            discard: "Discard", discardConfirm: "Discard draft?", discarded: "Draft discarded.",
            draftSaved: "Draft saved", draftRestored: "Draft restored",
            recipientsCount: count => count === 1 ? "1 recipient" : `${count} recipients`,
            confirmEyebrow: "Final check", confirmTitle: "Send this email?",
            confirmCopy: "Review the real delivery details before continuing.",
            confirmCancel: "Cancel", confirmAction: "Send email",
            confirmFrom: "From", confirmTo: "To", confirmCc: "Cc", confirmBcc: "Bcc", confirmMode: "Delivery",
            confirmSubject: "Subject", confirmFiles: "Attachments",
            confirmModeIndividual: count => `One email per recipient (${count})`,
            confirmModeGroup: "A single email for everyone",
            attachmentsCount: count => count === 1 ? "1 file" : `${count} files`,
            noAttachments: "None",
            senderRequired: "Choose a sender.",
            senderNotReady: "no credentials",
            senderMissingCredentials: (list, suffix) =>
                `${list} cannot send yet: set SMTP_USER_${suffix} and SMTP_PASSWORD_${suffix} on the service.`,
            recipientRequired: "Enter at least one recipient.",
            recipientInvalid: "Every recipient must be a valid email address.",
            invalidAddress: address => `${address} is not a valid address.`,
            recipientLimit: "A message can have at most 20 recipients, counting Cc and Bcc.",
            replyInvalid: "Reply-To must be a valid email address.",
            subjectRequired: "A subject is required.",
            templateRequired: "Choose an HTML template.",
            bodyRequired: "Write the message before sending it.",
            editText: "Edit text", editDone: "Done editing",
            editHint: "Click any text in the preview to correct it. The changes go out with the message.",
            htmlTooLarge: max => `The HTML template must stay under ${max}.`,
            imported: name => `${name} is ready.`,
            importError: "That file could not be read.",
            emptyFile: name => `${name} is empty.`,
            tooManyFiles: max => `Up to ${max} attachments per message.`,
            fileTooLarge: max => `Each attachment must stay under ${max}.`,
            totalTooLarge: max => `The attachments add up to more than ${max}.`,
            sending: "Sending…",
            sent: to => `Sent to ${to}.`,
            sentReceiptWarning: to => `Sent to ${to}. The administrator receipt could not be delivered.`,
            sendError: "The message could not be sent.",
            serviceDown: "The Elysium platform service is not reachable, so no mail can be sent."
        },
    },
    es: {
        logout: "Cerrar Sesión",
        back_to_home: "Volver al Inicio",
        delete_contact: "Eliminar contacto",
        delete_contact_confirm: "¿Estás seguro de que deseas eliminar este contacto? Esta acción no se puede deshacer y eliminará el contacto del CRM.",
        delete_contact_error: "No se pudo eliminar el contacto: ",
        profile: {
            eyebrow: "Tu cuenta",
            title: "Editar perfil",
            nameLabel: "Nombre para mostrar",
            emailLabel: "Correo",
            hint: "Este nombre firma tus publicaciones de Research y te identifica en el selector de responsable. El correo es tu acceso y no se cambia desde aquí.",
            cancel: "Cancelar",
            save: "Guardar perfil",
            saving: "Guardando…",
            saved: "Perfil actualizado.",
            nameRequired: "Escribe un nombre de al menos dos caracteres.",
            saveError: "No se pudo guardar el perfil. Inténtalo de nuevo.",
            photoLabel: "Foto de perfil",
            photoHint: "JPG, PNG o WebP · máx. 2 MB",
            photoChoose: "Elegir foto",
            photoRemove: "Quitar",
            photoType: "Elige una imagen JPG, PNG o WebP.",
            photoSize: "La foto debe pesar 2 MB o menos.",
            uploading: "Subiendo"
        },
        licenses_title: "Licencias",
        licenses_desc: "Licencias asignadas por suscripciones, tanto por pago web como por registro manual.",
        table_code: "Código",
        table_status: "Estado",
        table_client: "Cliente",
        table_plan: "Plan",
        table_origin: "Origen",
        table_renewal: "Próxima renovación",
        unnamed_client: "Cliente sin nombre",
        no_company: "Sin Empresa",
        completed: "✓ Completado",
        pending: "○ Pendiente",
        none: "Ninguno",
        accepted: "✓ Aceptado",
        not_found: "✗ No encontrado",
        rejected: "✗ Rechazado",
        yes: "Sí",
        no: "No",
        error_stats: "Error al cargar estadísticas.",
        error_clients: "Error al cargar lista de clientes.",
        error_clients: "Error al cargar lista de clientes.",
        error_licenses: "Error al cargar licencias.",
        // Detail View Keys
        project_link_title: "Enlace del Proyecto",
        save_link: "Guardar Enlace",
        project_cost: "Costo del Proyecto",
        monthly_fee: "Mensualidad",
        discount: "Descuento",
        status_prospect: "Prospecto (Sin Facturación)",
        status_dev: "En Desarrollo",
        status_free: "Plan Gratuito",
        status_active: "Mantenimiento Activo",
        save_financials: "Guardar Finanzas",
        saved: "¡Guardado!",
        invoices_reports: "Facturas y Reportes",
        no_reports: "Aún no hay reportes subidos.",
        upload_new: "Subir Nuevo Documento",
        title_placeholder: "Título (ej. Factura Feb 2026)",
        amount_placeholder: "Monto",
        choose_file: "Elegir Archivo...",
        upload_btn: "Subir",
        uploading: "Subiendo...",
        error_title_file: "Título y Archivo son obligatorios.",
        onboarding_empty: "El usuario no ha completado el onboarding para este proyecto.",
        step1_title: "1. Información de Contacto Principal",
        full_name: "Nombre Completo",
        role_pos: "Posición / Rol",
        email: "Correo Electrónico",
        country: "País",
        phone_wa: "Teléfono / WhatsApp",
        step2_title: "2. Información de la Empresa",
        company_name: "Nombre de la Empresa",
        industry_sector: "Sector Industrial",
        org_size: "Tamaño de la Organización",
        curr_website: "Sitio Web Actual",
        business_desc: "Descripción del Negocio",
        step3_title: "3. Intereses y Necesidades",
        services_interest: "Servicios de Interés",
        main_needs: "Necesidades Principales",
        step4_title: "4. Etapa del Proyecto e Historial",
        curr_stage: "Etapa Actual",
        prev_provider: "¿Proveedor Anterior?",
        provider_name: "Nombre del Proveedor",
        no_provider_reason: "Razón para no tener Proveedor",
        prev_experience: "Experiencia Previa",
        improvement_wishes: "Deseos de Mejora",
        step5_title: "5. Problemas y Objetivos",
        company_vision: "Visión de la Empresa",
        company_mission: "Misión de la Empresa",
        prob_solve: "Problema a Resolver",
        goal_desc: "Descripción de la Meta",
        main_priorities: "Prioridades Principales",
        step6_title: "6. Presencia Digital",
        curr_site_status: "Estado del Sitio Web Actual",
        active_assets: "Activos Activos",
        curr_frustrations: "Frustraciones Actuales",
        step7_title: "7. Audiencia y Clientes",
        ideal_customer: "Perfil del Cliente Ideal",
        target_categories: "Categorías de Audiencia Objetivo",
        step8_title: "8. Alcance Funcional",
        req_features: "Funcionalidades Requeridas",
        web_sections_req: "Secciones Web Requeridas",
        app_intended_users: "Usuarios Previstos de la App",
        other_func_req: "Otros Requerimientos Funcionales",
        step9_title: "9. Contenido y Materiales",
        texts_ready: "¿Textos Listos?",
        visuals_ready: "¿Visuales Listos?",
        branding_ready: "¿Branding Listo?",
        step10_title: "10. Estilo de Marca y Feeling Visual",
        brand_feeling: "Palabras Clave de Feeling de Marca",
        design_avoid: "Qué evitar en el diseño",
        step11_title: "11. Integraciones",
        tools_integrate: "Herramientas a Integrar",
        integ_workflow: "Descripción del Flujo de Integración",
        step12_title: "12. Operaciones y Administración",
        who_updates: "¿Quién actualiza el contenido?",
        change_freq: "Frecuencia de Cambios",
        ongoing_support: "Interés en Soporte Continuo",
        step13_title: "13. Seguridad y Rendimiento",
        tech_priorities: "Prioridades Técnicas",
        past_tech_problems: "Problemas Técnicos Pasados",
        step14_title: "14. SEO y Visibilidad",
        seo_priority_lvl: "Nivel de Prioridad SEO",
        step15_title: "15. Tiempo y Urgencia",
        pref_start: "Inicio Preferido",
        spec_deadline: "¿Fecha Límite Específica?",
        urgency_lvl: "Nivel de Urgencia (1-5)",
        step16_title: "16. Presupuesto y Pago",
        invest_range: "Rango de Inversión",
        payment_pref: "Preferencias de Pago",
        step17_title: "17. Toma de Decisiones",
        decision_makers: "Tomadores de Decisiones",
        referral_source: "Fuente de Referencia",
        trust_factor: "Factor de Confianza Clave",
        step18_title: "18. Pensamientos Finales",
        impact_success: "Impacto del Éxito",
        main_project_worries: "Preocupaciones Principales del Proyecto",
        ideal_exp_replicate: "Experiencia Ideal a Replicar",
        step19_title: "19. Privacidad y Consentimiento",
        privacy_consent: "Consentimiento de Privacidad",
        marketing_consent: "Consentimiento de Marketing",
        pdf_briefing: "Resumen del Socio",
        pdf_confidential: "Confidencial",
        pdf_footer_text: "© 2024 Elysium λ Development — Documento Interno Confidencial",
        save_link: "Guardar Enlace",
        download_pdf: "Descargar PDF",
        back_to_list: "Volver",
        payment_history: "Historial de pagos",
        no_payments: "Todavía no hay pagos registrados.",
        view_invoice: "Ver factura",
        receipts_here: n => `${n} de estos documentos llevan importe, así que son comprobantes de pago. Aquí no llegan al libro de pagos y el cliente los ve en Documentos en vez de en Facturación.`,
        receipts_elsewhere: n => `Faltan en este historial ${n} comprobante${n === 1 ? '' : 's'} de pago que siguen archivados en Documentos.`,
        move_receipts: "Mover al historial de pagos",
        move_receipt_one: "Registrar como pago",
        move_receipts_confirm: n => `¿Mover ${n} comprobante${n === 1 ? '' : 's'} al historial de pagos? El archivo se queda donde está; el cliente lo verá en Facturación, con su importe.`,
        moving_receipts: "Moviendo…",
        move_receipts_failed: "No se han podido mover los comprobantes:",
        member_since: "Cliente desde",
        suspended_tag: "Suspendida",
        tab_summary: "Resumen",
        tab_billing: "Suscripción y pagos",
        tab_documents: "Documentos",
        tab_onboarding: "Onboarding",
        tab_activity: "Actividad",
        kpi_revenue: "Ingresos registrados",
        kpi_plan: "Plan activo",
        kpi_next_billing: "Próximo cobro",
        kpi_deliveries: "Entregas de onboarding",
        upload_hint: "PDF o imagen · suéltalo aquí o haz clic",
        upload_progress: "Subiendo",
        upload_failed_permission: "Storage ha rechazado la subida. Vuelve a entrar como administrador.",
        upload_failed_network: "Se ha cortado la conexión durante la subida. Inténtalo otra vez.",
        upload_failed_size: "El archivo supera la cuota de almacenamiento.",
        upload_failed_generic: "No se ha podido subir el archivo.",
        saving: "Guardando...",
        saved: "¡Guardado!",
        stage_contact: "Primer Contacto",
        stage_proto: "Prototipado",
        stage_dev: "Desarrollo",
        stage_delivery: "Entrega y publicación",
        stage_maint: "Mantenimiento",
        mail: {
            title: "Correo",
            desc: "Redacta y envía correo desde los buzones de Elysium.",
            composeEyebrow: "Mensaje nuevo", composeTitle: "Redactar",
            labelFrom: "De", labelReply: "Responder a", labelTo: "Para", labelCc: "CC", labelBcc: "CCO",
            labelSubject: "Asunto", labelBody: "Plantilla HTML", labelAttachments: "Adjuntos",
            removeCc: "Quitar CC", removeBcc: "Quitar CCO", removeReply: "Quitar «Responder a»",
            removeRecipient: address => `Quitar ${address}`,
            bodyHint: "Suelta aquí el correo terminado o elígelo; la vista previa aparece junto al formulario.",
            attachmentsHint: "Suelta aquí los archivos · hasta 10, de 8 MB cada uno y 12 MB en total.",
            importText: "Elegir .html", addFiles: "Añadir archivos", sendText: "Enviar",
            sendShortcut: "Enviar (⌘/Ctrl + Intro)",
            loadingSenders: "Cargando buzones…", noSenders: "No hay ningún buzón disponible",
            subjectPlaceholder: "Un asunto claro para este mensaje",
            removeTemplate: "Quitar plantilla HTML", previewFrameTitle: "Vista previa del correo",
            secureLabel: "SMTP seguro", previewEyebrow: "Vista del destinatario", previewTitle: "Vista previa del correo",
            noTemplate: "Sin plantilla", readyTemplate: "Lista", liveBadge: "En directo",
            previewEmptyTitle: "Tu mensaje aparecerá aquí",
            previewEmptyCopy: "Escribe el mensaje o elige una plantilla HTML para revisarlo antes de enviarlo.",
            deviceDesktop: "Vista de escritorio", deviceMobile: "Vista de móvil",
            noSubject: "(sin asunto)", noRecipients: "Todavía sin destinatarios",
            inboxTo: (to, cc) => `para ${to}${cc ? ` · cc ${cc}` : ''}`,
            bodyTabs: "Cuerpo del mensaje", tabWrite: "Escribir", tabTemplate: "Plantilla HTML",
            letterLang: "Idioma del correo",
            bodyPlaceholder: "Estimada Sra. Rivera:\n\nEscribe aquí el mensaje. Deja una línea en blanco entre párrafos.",
            signatureLabel: "Firma", signatureNone: "Sin firma",
            recentTag: "Reciente",
            formatHint: "**negrita** · las líneas que empiezan por «- » forman una lista · los enlaces se detectan solos",
            deliveryLabel: "Envío", deliveryIndividual: "Uno a uno", deliveryGroup: "En grupo",
            deliveryIndividualHint: count => `Cada uno de los ${count} destinatarios recibe su propio correo y no ve a los demás.`,
            deliveryGroupHint: "Un único correo: todos ven quién va en «Para» y en CC.",
            deliveryCopiesHint: "CC y CCO necesitan un único correo para todos.",
            discard: "Descartar", discardConfirm: "¿Descartar el borrador?", discarded: "Borrador descartado.",
            draftSaved: "Borrador guardado", draftRestored: "Borrador recuperado",
            recipientsCount: count => count === 1 ? "1 destinatario" : `${count} destinatarios`,
            confirmEyebrow: "Revisión final", confirmTitle: "¿Enviar este correo?",
            confirmCopy: "Comprueba los datos reales de entrega antes de continuar.",
            confirmCancel: "Cancelar", confirmAction: "Enviar correo",
            confirmFrom: "De", confirmTo: "Para", confirmCc: "CC", confirmBcc: "CCO", confirmMode: "Envío",
            confirmSubject: "Asunto", confirmFiles: "Adjuntos",
            confirmModeIndividual: count => `Un correo por destinatario (${count})`,
            confirmModeGroup: "Un único correo para todos",
            attachmentsCount: count => count === 1 ? "1 archivo" : `${count} archivos`,
            noAttachments: "Ninguno",
            senderRequired: "Elige un remitente.",
            senderNotReady: "sin credenciales",
            senderMissingCredentials: (list, suffix) =>
                `${list} todavía no puede enviar: configura SMTP_USER_${suffix} y SMTP_PASSWORD_${suffix} en el servicio.`,
            recipientRequired: "Indica al menos un destinatario.",
            recipientInvalid: "Todos los destinatarios deben ser correos válidos.",
            invalidAddress: address => `${address} no es una dirección válida.`,
            recipientLimit: "Un mensaje puede tener como máximo 20 destinatarios, contando CC y CCO.",
            replyInvalid: "El correo de respuesta no es válido.",
            subjectRequired: "Hace falta un asunto.",
            templateRequired: "Elige una plantilla HTML.",
            bodyRequired: "Escribe el mensaje antes de enviarlo.",
            editText: "Editar texto", editDone: "Terminar edición",
            editHint: "Pulsa sobre cualquier texto de la vista previa para corregirlo. Los cambios salen con el correo.",
            htmlTooLarge: max => `La plantilla HTML debe pesar menos de ${max}.`,
            imported: name => `${name} está lista.`,
            importError: "No se pudo leer ese archivo.",
            emptyFile: name => `${name} está vacío.`,
            tooManyFiles: max => `Como máximo ${max} adjuntos por mensaje.`,
            fileTooLarge: max => `Cada adjunto debe quedar por debajo de ${max}.`,
            totalTooLarge: max => `Los adjuntos suman más de ${max}.`,
            sending: "Enviando…",
            sent: to => `Enviado a ${to}.`,
            sentReceiptWarning: to => `Enviado a ${to}. No se pudo entregar la confirmación al administrador.`,
            sendError: "No se pudo enviar el mensaje.",
            serviceDown: "El servicio de plataforma de Elysium no responde, así que no puede salir ningún correo."
        },
    },
    pt: {
        logout: "Sair",
        back_to_home: "Voltar ao Início",
        delete_contact: "Eliminar contacto",
        delete_contact_confirm: "Tem a certeza de que deseja eliminar este contacto? Esta ação não pode ser desfeita e removerá o contacto do CRM.",
        delete_contact_error: "Não foi possível eliminar o contacto: ",
        profile: {
            eyebrow: "A sua conta",
            title: "Editar perfil",
            nameLabel: "Nome a apresentar",
            emailLabel: "Correio",
            hint: "Este nome assina as suas publicações de Research e identifica-o no seletor de responsável. O correio é o seu acesso e não se altera aqui.",
            cancel: "Cancelar",
            save: "Guardar perfil",
            saving: "A guardar…",
            saved: "Perfil atualizado.",
            nameRequired: "Escreva um nome com pelo menos dois caracteres.",
            saveError: "Não foi possível guardar o perfil. Tente novamente.",
            photoLabel: "Fotografia de perfil",
            photoHint: "JPG, PNG ou WebP · máx. 2 MB",
            photoChoose: "Escolher fotografia",
            photoRemove: "Remover",
            photoType: "Escolha uma imagem JPG, PNG ou WebP.",
            photoSize: "A fotografia deve ter no máximo 2 MB.",
            uploading: "A carregar"
        },
        licenses_title: "Licenças",
        licenses_desc: "Licenças atribuídas por subscrições, por pagamento online ou registo manual.",
        table_code: "Código",
        table_status: "Estado",
        table_client: "Cliente",
        table_plan: "Plano",
        table_origin: "Origem",
        table_renewal: "Próxima renovação",
        unnamed_client: "Cliente sem nome",
        no_company: "Sem Empresa",
        completed: "✓ Concluído",
        pending: "○ Pendente",
        none: "Nenhum",
        accepted: "✓ Aceito",
        not_found: "✗ Não encontrado",
        rejected: "✗ Rejeitado",
        yes: "Sim",
        no: "Não",
        error_stats: "Erro ao carregar estatísticas.",
        error_clients: "Erro ao carregar lista de clientes.",
        error_licenses: "Erro ao carregar licenças.",
        // Detail View Keys
        project_link_title: "Link do Projeto",
        save_link: "Salvar Link",
        project_cost: "Custo do Projeto",
        monthly_fee: "Mensalidade",
        discount: "Desconto",
        status_prospect: "Prospecto (Sem Faturamento)",
        status_dev: "Em Desenvolvimento",
        status_free: "Plano Gratuito",
        status_active: "Manutenção Ativa",
        save_financials: "Salvar Finanças",
        saved: "Salvo!",
        invoices_reports: "Faturas e Relatórios",
        no_reports: "Ainda não há relatórios enviados.",
        upload_new: "Enviar Novo Documento",
        title_placeholder: "Título (ex. Fatura Fev 2026)",
        amount_placeholder: "Valor",
        choose_file: "Escolher Arquivo...",
        upload_btn: "Enviar",
        uploading: "Enviando...",
        error_title_file: "Título e Arquivo são obrigatórios.",
        onboarding_empty: "O utilizador não concluiu o onboarding para este projeto.",
        step1_title: "1. Informação de Contacto Principal",
        full_name: "Nome Completo",
        role_pos: "Cargo / Papel",
        email: "E-mail",
        country: "País",
        phone_wa: "Telefone / WhatsApp",
        step2_title: "2. Informações da Empresa",
        company_name: "Nome da Empresa",
        industry_sector: "Sector Industrial",
        org_size: "Tamanho da Organização",
        curr_website: "Website Actual",
        business_desc: "Descrição do Negócio",
        step3_title: "3. Interesses e Necessidades",
        services_interest: "Serviços de Interesse",
        main_needs: "Necessidades Principais",
        step4_title: "4. Estágio do Projecto e Histórico",
        curr_stage: "Estágio Actual",
        prev_provider: "Fornecedor Anterior?",
        provider_name: "Nome do Fornecedor",
        no_provider_reason: "Razão para não ter Fornecedor",
        prev_experience: "Experiência Anterior",
        improvement_wishes: "Desejos de Melhoria",
        step5_title: "5. Problemas e Objectivos",
        company_vision: "Visão da Empresa",
        company_mission: "Missão da Empresa",
        prob_solve: "Problema a Resolver",
        goal_desc: "Descrição do Objectivo",
        main_priorities: "Prioridades Principais",
        step6_title: "6. Presença Digital",
        curr_site_status: "Estado do Website Actual",
        active_assets: "Activos Activos",
        curr_frustrations: "Frustrações Actuais",
        step7_title: "7. Audiência e Clientes",
        ideal_customer: "Perfil do Cliente Ideal",
        target_categories: "Categorias de Audiência Alvo",
        step8_title: "8. Escopo Funcional",
        req_features: "Funcionalidades Requeridas",
        web_sections_req: "Secções Web Requeridas",
        app_intended_users: "Utilizadores Alvo da App",
        other_func_req: "Outros Requisitos Funcionais",
        step9_title: "9. Conteúdo e Materiais",
        texts_ready: "Textos Prontos?",
        visuals_ready: "Visuais Prontos?",
        branding_ready: "Branding Pronto?",
        step10_title: "10. Estilo de Marca e Sensação Visual",
        brand_feeling: "Palavras-chave de Sensação de Marca",
        design_avoid: "O que evitar no design",
        step11_title: "11. Integrações",
        tools_integrate: "Ferramentas a Integrar",
        integ_workflow: "Descrição do Fluxo de Integração",
        step12_title: "12. Operações e Administração",
        who_updates: "Quem actualiza o conteúdo?",
        change_freq: "Frequência de Alterações",
        ongoing_support: "Interesse em Suporte Contínuo",
        step13_title: "13. Segurança e Performance",
        tech_priorities: "Prioridades Técnicas",
        past_tech_problems: "Problemas Técnicos Passados",
        step14_title: "14. SEO e Visibilidade",
        seo_priority_lvl: "Nível de Prioridade SEO",
        step15_title: "15. Tempo e Urgência",
        pref_start: "Início Preferido",
        spec_deadline: "Prazo Específico?",
        urgency_lvl: "Nível de Urgência (1-5)",
        step16_title: "16. Orçamento e Pagamento",
        invest_range: "Faixa de Investimento",
        payment_pref: "Preferências de Pagamento",
        step17_title: "17. Tomada de Decisão",
        decision_makers: "Tomadores de Decisão",
        referral_source: "Fonte de Referência",
        trust_factor: "Factor de Confiança Chave",
        step18_title: "18. Considerações Finais",
        impact_success: "Impacto do Sucesso",
        main_project_worries: "Preocupações Principais do Projecto",
        ideal_exp_replicate: "Experiência Ideal a Replicar",
        step19_title: "19. Privacidade e Consentimento",
        privacy_consent: "Consentimento de Privacidade",
        marketing_consent: "Consentimento de Marketing",
        pdf_briefing: "Resumo do Parceiro",
        pdf_confidential: "Confidencial",
        pdf_footer_text: "© 2024 Elysium λ Development — Documento Interno Confidencial",
        save_link: "Salvar Link",
        download_pdf: "Baixar PDF",
        back_to_list: "Voltar",
        payment_history: "Histórico de pagamentos",
        no_payments: "Ainda não há pagamentos registados.",
        view_invoice: "Ver fatura",
        receipts_here: n => `${n} destes documentos têm montante, ou seja, são comprovativos de pagamento. Aqui não chegam ao livro de pagamentos e o cliente vê-os em Documentos em vez de Faturação.`,
        receipts_elsewhere: n => `Faltam neste histórico ${n} comprovativo${n === 1 ? '' : 's'} de pagamento ainda arquivados em Documentos.`,
        move_receipts: "Mover para o histórico de pagamentos",
        move_receipt_one: "Registar como pagamento",
        move_receipts_confirm: n => `Mover ${n} comprovativo${n === 1 ? '' : 's'} para o histórico de pagamentos? O ficheiro fica onde está; o cliente vê-lo-á em Faturação, com o seu montante.`,
        moving_receipts: "A mover…",
        move_receipts_failed: "Não foi possível mover os comprovativos:",
        member_since: "Cliente desde",
        suspended_tag: "Suspensa",
        tab_summary: "Resumo",
        tab_billing: "Subscrição e pagamentos",
        tab_documents: "Documentos",
        tab_onboarding: "Onboarding",
        tab_activity: "Atividade",
        kpi_revenue: "Receitas registadas",
        kpi_plan: "Plano ativo",
        kpi_next_billing: "Próxima cobrança",
        kpi_deliveries: "Entregas de onboarding",
        upload_hint: "PDF ou imagem · largue aqui ou clique",
        upload_progress: "A carregar",
        upload_failed_permission: "O Storage recusou o carregamento. Volte a entrar como administrador.",
        upload_failed_network: "A ligação caiu durante o carregamento. Tente de novo.",
        upload_failed_size: "O ficheiro excede a quota de armazenamento.",
        upload_failed_generic: "Não foi possível carregar o ficheiro.",
        saving: "Salvando...",
        saved: "Salvo!",
        stage_contact: "Primeiro Contacto",
        stage_proto: "Prototipagem",
        stage_dev: "Desenvolvimento",
        stage_delivery: "Entrega e publicação",
        stage_maint: "Manutenção",
        mail: {
            title: "Correio",
            desc: "Redija e envie correio a partir das caixas da Elysium.",
            composeEyebrow: "Nova mensagem", composeTitle: "Redigir",
            labelFrom: "De", labelReply: "Responder a", labelTo: "Para", labelCc: "Cc", labelBcc: "Bcc",
            labelSubject: "Assunto", labelBody: "Modelo HTML", labelAttachments: "Anexos",
            removeCc: "Remover Cc", removeBcc: "Remover Bcc", removeReply: "Remover «Responder a»",
            removeRecipient: address => `Remover ${address}`,
            bodyHint: "Largue aqui o email terminado ou escolha-o; a pré-visualização aparece junto ao formulário.",
            attachmentsHint: "Largue aqui os ficheiros · até 10, de 8 MB cada e 12 MB no total.",
            importText: "Escolher .html", addFiles: "Adicionar ficheiros", sendText: "Enviar",
            sendShortcut: "Enviar (⌘/Ctrl + Enter)",
            loadingSenders: "A carregar caixas…", noSenders: "Nenhuma caixa disponível",
            subjectPlaceholder: "Um assunto claro para esta mensagem",
            removeTemplate: "Remover modelo HTML", previewFrameTitle: "Pré-visualização do email",
            secureLabel: "SMTP seguro", previewEyebrow: "Vista do destinatário", previewTitle: "Pré-visualização do email",
            noTemplate: "Sem modelo", readyTemplate: "Pronto", liveBadge: "Em direto",
            previewEmptyTitle: "A sua mensagem aparecerá aqui",
            previewEmptyCopy: "Escreva a mensagem ou escolha um modelo HTML para a rever antes de enviar.",
            deviceDesktop: "Vista de computador", deviceMobile: "Vista de telemóvel",
            noSubject: "(sem assunto)", noRecipients: "Ainda sem destinatários",
            inboxTo: (to, cc) => `para ${to}${cc ? ` · cc ${cc}` : ''}`,
            bodyTabs: "Corpo da mensagem", tabWrite: "Escrever", tabTemplate: "Modelo HTML",
            letterLang: "Idioma do email",
            bodyPlaceholder: "Exma. Senhora Dra. Rivera,\n\nEscreva aqui a mensagem. Deixe uma linha em branco entre parágrafos.",
            signatureLabel: "Assinatura", signatureNone: "Sem assinatura",
            recentTag: "Recente",
            formatHint: "**negrito** · as linhas que começam por «- » formam uma lista · as ligações são detetadas automaticamente",
            deliveryLabel: "Envio", deliveryIndividual: "Um a um", deliveryGroup: "Em grupo",
            deliveryIndividualHint: count => `Cada um dos ${count} destinatários recebe o seu próprio email e não vê os outros.`,
            deliveryGroupHint: "Um único email: todos veem quem está em «Para» e em Cc.",
            deliveryCopiesHint: "Cc e Bcc precisam de um único email para todos.",
            discard: "Descartar", discardConfirm: "Descartar o rascunho?", discarded: "Rascunho descartado.",
            draftSaved: "Rascunho guardado", draftRestored: "Rascunho recuperado",
            recipientsCount: count => count === 1 ? "1 destinatário" : `${count} destinatários`,
            confirmEyebrow: "Revisão final", confirmTitle: "Enviar este email?",
            confirmCopy: "Confirme os dados reais de entrega antes de continuar.",
            confirmCancel: "Cancelar", confirmAction: "Enviar email",
            confirmFrom: "De", confirmTo: "Para", confirmCc: "Cc", confirmBcc: "Bcc", confirmMode: "Envio",
            confirmSubject: "Assunto", confirmFiles: "Anexos",
            confirmModeIndividual: count => `Um email por destinatário (${count})`,
            confirmModeGroup: "Um único email para todos",
            attachmentsCount: count => count === 1 ? "1 ficheiro" : `${count} ficheiros`,
            noAttachments: "Nenhum",
            senderRequired: "Escolha um remetente.",
            senderNotReady: "sem credenciais",
            senderMissingCredentials: (list, suffix) =>
                `${list} ainda não pode enviar: configure SMTP_USER_${suffix} e SMTP_PASSWORD_${suffix} no serviço.`,
            recipientRequired: "Indique pelo menos um destinatário.",
            recipientInvalid: "Todos os destinatários devem ser emails válidos.",
            invalidAddress: address => `${address} não é um endereço válido.`,
            recipientLimit: "Uma mensagem pode ter no máximo 20 destinatários, contando Cc e Bcc.",
            replyInvalid: "O email de resposta não é válido.",
            subjectRequired: "É necessário um assunto.",
            templateRequired: "Escolha um modelo HTML.",
            bodyRequired: "Escreva a mensagem antes de a enviar.",
            editText: "Editar texto", editDone: "Terminar edição",
            editHint: "Toque em qualquer texto da pré-visualização para o corrigir. As alterações seguem com o email.",
            htmlTooLarge: max => `O modelo HTML deve ter menos de ${max}.`,
            imported: name => `${name} está pronto.`,
            importError: "Não foi possível ler esse ficheiro.",
            emptyFile: name => `${name} está vazio.`,
            tooManyFiles: max => `No máximo ${max} anexos por mensagem.`,
            fileTooLarge: max => `Cada anexo deve ficar abaixo de ${max}.`,
            totalTooLarge: max => `Os anexos somam mais de ${max}.`,
            sending: "A enviar…",
            sent: to => `Enviado para ${to}.`,
            sentReceiptWarning: to => `Enviado para ${to}. Não foi possível entregar a confirmação ao administrador.`,
            sendError: "Não foi possível enviar a mensagem.",
            serviceDown: "O serviço de plataforma da Elysium não responde, por isso não pode sair correio."
        },
    }
};

const AGENDA_COPY = {
    en: {
        nav: 'Agenda', title: 'Agenda', description: 'Schedule and monitor client meetings and calls across time zones.',
        formEyebrow: 'New activity', formTitle: 'Schedule a meeting or call', listEyebrow: 'Client calendar', listTitle: 'Activities',
        activityType: 'Activity type', assignedTo: 'Assigned to',
        client: 'Client', clientPlaceholder: 'Select a client…', meetingTitle: 'Meeting title', titlePlaceholder: 'Project review',
        date: 'Date', time: 'Time', duration: 'Duration', adminZone: 'Admin time zone (IANA)', clientZone: 'Client time zone (IANA)', clientRegion: 'Client region / country', regionPlaceholder: 'Costa Rica',
        link: 'HTTPS meeting link', notes: 'Notes for the client', notesPlaceholder: 'These notes are included in the confirmation email.',
        create: 'Create activity', creating: 'Creating…', refresh: 'Refresh', upcoming: 'Upcoming', past: 'Past', cancelled: 'Cancelled', all: 'All',
        loadError: 'Activities could not be loaded.', empty: 'No activities in this view.',
        invalidZone: 'Enter valid IANA time zones.', invalidLink: 'The meeting link must use HTTPS.', invalidDate: 'Choose a valid future date and time.',
        required: 'Complete every required field.', createdOk: 'Activity saved.',
        createFailed: 'The activity could not be saved.', cancelFailed: 'The activity could not be cancelled.',
        apiMissing: 'The Elysium platform service is not reachable, so no confirmation email can be sent. Deploy elysium-billing at /api and try again.',
        apiTimeout: 'The platform service did not answer. The meeting may not have been saved — reload the agenda before trying again.',
        emailMissing: 'SMTP email delivery is not configured on the service (SMTP_HOST, SMTP_USER, SMTP_PASSWORD and MEETING_FROM_EMAIL).',
        emailNotSent: 'The confirmation email could not be sent — let the client know yourself.',
        clientNoEmail: 'This client has no email address on file, so nothing can be sent to them.',
        duplicate: 'A different meeting was already booked with this identifier. Change the time or the duration.',
        cancel: 'Cancel', cancelling: 'Cancelling…', cancelConfirm: 'Cancel this meeting?',
        cancelledOk: 'Meeting cancelled. Let the client know.',
        join: 'Open meeting', portugalTime: 'Portugal time', clientTime: 'Client time', durationShort: 'min',
        downloadIcs: 'Calendar file', notifyClient: 'Email the client',
        mailSubject: 'Meeting', mailCancelledSubject: 'Cancelled meeting',
        submissionsTitle: 'Onboarding deliveries', submissionsHelp: 'Complete project history; select any delivery to inspect it.',
        submission: 'Delivery', submissionsCount: count => `${count} ${count === 1 ? 'delivery' : 'deliveries'}`, formVersion: 'Form v',
        accountOnboarding: 'Account onboarding', archivedProject: 'Archived project'
    },
    es: {
        nav: 'Agenda', title: 'Agenda', description: 'Programa y supervisa reuniones y llamadas con clientes entre zonas horarias.',
        formEyebrow: 'Nueva actividad', formTitle: 'Programar reunión o llamada', listEyebrow: 'Calendario de clientes', listTitle: 'Actividades',
        activityType: 'Tipo de actividad', assignedTo: 'Responsable',
        client: 'Cliente', clientPlaceholder: 'Selecciona un cliente…', meetingTitle: 'Título de la reunión', titlePlaceholder: 'Revisión del proyecto',
        date: 'Fecha', time: 'Hora', duration: 'Duración', adminZone: 'Zona del admin (IANA)', clientZone: 'Zona del cliente (IANA)', clientRegion: 'Región o país del cliente', regionPlaceholder: 'Costa Rica',
        link: 'Enlace HTTPS de la reunión', notes: 'Notas para el cliente', notesPlaceholder: 'Estas notas se incluirán en el correo de confirmación.',
        create: 'Crear actividad', creating: 'Creando…', refresh: 'Actualizar', upcoming: 'Próximas', past: 'Pasadas', cancelled: 'Canceladas', all: 'Todas',
        loadError: 'No se pudieron cargar las actividades.', empty: 'No hay actividades en esta vista.',
        invalidZone: 'Introduce zonas horarias IANA válidas.', invalidLink: 'El enlace de la reunión debe usar HTTPS.', invalidDate: 'Elige una fecha y hora futuras válidas.',
        required: 'Completa todos los campos obligatorios.', createdOk: 'Actividad guardada.',
        createFailed: 'No se pudo guardar la actividad.', cancelFailed: 'No se pudo cancelar la actividad.',
        apiMissing: 'No se alcanza el servicio de Elysium, así que no puede salir el correo de confirmación. Despliega elysium-billing en /api y vuelve a intentarlo.',
        apiTimeout: 'El servicio no ha respondido. Puede que la reunión no se haya guardado — recarga la agenda antes de repetir.',
        emailMissing: 'El envío SMTP no está configurado en el servicio (SMTP_HOST, SMTP_USER, SMTP_PASSWORD y MEETING_FROM_EMAIL).',
        emailNotSent: 'No se pudo enviar el correo de confirmación — avisa tú al cliente.',
        clientNoEmail: 'Este cliente no tiene correo registrado, así que no se le puede enviar nada.',
        duplicate: 'Ya había otra reunión con este identificador. Cambia la hora o la duración.',
        cancel: 'Cancelar', cancelling: 'Cancelando…', cancelConfirm: '¿Cancelar esta reunión?',
        cancelledOk: 'Reunión cancelada. Avisa al cliente.',
        join: 'Abrir reunión', portugalTime: 'Hora Portugal', clientTime: 'Hora cliente', durationShort: 'min',
        downloadIcs: 'Archivo de calendario', notifyClient: 'Escribir al cliente',
        mailSubject: 'Reunión', mailCancelledSubject: 'Reunión cancelada',
        submissionsTitle: 'Entregas de onboarding', submissionsHelp: 'Historial completo del proyecto; selecciona cualquier entrega para revisarla.',
        submission: 'Entrega', submissionsCount: count => `${count} ${count === 1 ? 'entrega' : 'entregas'}`, formVersion: 'Formulario v',
        accountOnboarding: 'Onboarding de cuenta', archivedProject: 'Proyecto archivado'
    },
    pt: {
        nav: 'Agenda', title: 'Agenda', description: 'Agende e acompanhe reuniões e chamadas com clientes entre fusos horários.',
        formEyebrow: 'Nova atividade', formTitle: 'Agendar reunião ou chamada', listEyebrow: 'Calendário de clientes', listTitle: 'Atividades',
        activityType: 'Tipo de atividade', assignedTo: 'Responsável',
        client: 'Cliente', clientPlaceholder: 'Selecione um cliente…', meetingTitle: 'Título da reunião', titlePlaceholder: 'Revisão do projeto',
        date: 'Data', time: 'Hora', duration: 'Duração', adminZone: 'Fuso do admin (IANA)', clientZone: 'Fuso do cliente (IANA)', clientRegion: 'Região ou país do cliente', regionPlaceholder: 'Costa Rica',
        link: 'Link HTTPS da reunião', notes: 'Notas para o cliente', notesPlaceholder: 'Estas notas serão incluídas no email de confirmação.',
        create: 'Criar atividade', creating: 'A criar…', refresh: 'Atualizar', upcoming: 'Próximas', past: 'Passadas', cancelled: 'Canceladas', all: 'Todas',
        loadError: 'Não foi possível carregar as atividades.', empty: 'Não existem atividades nesta vista.',
        invalidZone: 'Introduza fusos horários IANA válidos.', invalidLink: 'O link da reunião deve usar HTTPS.', invalidDate: 'Escolha uma data e hora futuras válidas.',
        required: 'Preencha todos os campos obrigatórios.', createdOk: 'Atividade guardada.',
        createFailed: 'Não foi possível guardar a atividade.', cancelFailed: 'Não foi possível cancelar a atividade.',
        apiMissing: 'O serviço da Elysium não está acessível, por isso não pode sair o email de confirmação. Publique elysium-billing em /api e tente de novo.',
        apiTimeout: 'O serviço não respondeu. A reunião pode não ter ficado guardada — recarregue a agenda antes de repetir.',
        emailMissing: 'O envio SMTP não está configurado no serviço (SMTP_HOST, SMTP_USER, SMTP_PASSWORD e MEETING_FROM_EMAIL).',
        emailNotSent: 'Não foi possível enviar o email de confirmação — avise o cliente você mesmo.',
        clientNoEmail: 'Este cliente não tem email registado, por isso não lhe pode ser enviado nada.',
        duplicate: 'Já existia outra reunião com este identificador. Altere a hora ou a duração.',
        cancel: 'Cancelar', cancelling: 'A cancelar…', cancelConfirm: 'Cancelar esta reunião?',
        cancelledOk: 'Reunião cancelada. Avise o cliente.',
        join: 'Abrir reunião', portugalTime: 'Hora de Portugal', clientTime: 'Hora do cliente', durationShort: 'min',
        downloadIcs: 'Ficheiro de calendário', notifyClient: 'Escrever ao cliente',
        mailSubject: 'Reunião', mailCancelledSubject: 'Reunião cancelada',
        submissionsTitle: 'Entregas de onboarding', submissionsHelp: 'Histórico completo do projeto; selecione qualquer entrega para a consultar.',
        submission: 'Entrega', submissionsCount: count => `${count} ${count === 1 ? 'entrega' : 'entregas'}`, formVersion: 'Formulário v',
        accountOnboarding: 'Onboarding da conta', archivedProject: 'Projeto arquivado'
    }
};

const supportedAdminLanguages = new Set(['en', 'es', 'pt']);
const adminLanguageParams = new URLSearchParams(window.location.search);
const requestedAdminLanguage = adminLanguageParams.get('lang');
const adminHostname = window.location.hostname.toLowerCase();
const localAdminNationalLanguage = ['localhost', '127.0.0.1', '::1'].includes(adminHostname)
    && supportedAdminLanguages.has(adminLanguageParams.get('national'))
    && adminLanguageParams.get('national') !== 'en'
    ? adminLanguageParams.get('national')
    : null;
const nativeAdminLanguage = adminHostname === 'elysiumdr.es' || adminHostname === 'www.elysiumdr.es'
    ? 'es'
    : adminHostname === 'elysiumdr.pt' || adminHostname === 'www.elysiumdr.pt'
        ? 'pt'
        : adminHostname === 'elysiumdr.cr' || adminHostname === 'www.elysiumdr.cr'
            ? 'es'
            : localAdminNationalLanguage;
const isNationalAdmin = Boolean(nativeAdminLanguage);
const adminPathLanguage = !isNationalAdmin
    ? window.location.pathname.split('/').filter(Boolean)[0]
    : null;
const ADMIN_LANGUAGE_STORAGE_KEY = 'elysium_lang_pref';
const ADMIN_LEGACY_LANGUAGE_STORAGE_KEY = 'elysium_lang';
const ADMIN_QUERY_OVERRIDE_KEY = `elysium_admin_lang_query_override:${window.location.pathname}${window.location.search}:${requestedAdminLanguage || ''}`;

function readStoredAdminLanguage() {
    try {
        const sharedLanguage = localStorage.getItem(ADMIN_LANGUAGE_STORAGE_KEY);
        if (supportedAdminLanguages.has(sharedLanguage)) return sharedLanguage;
        const legacyLanguage = localStorage.getItem(ADMIN_LEGACY_LANGUAGE_STORAGE_KEY);
        if (supportedAdminLanguages.has(legacyLanguage)) {
            localStorage.setItem(ADMIN_LANGUAGE_STORAGE_KEY, legacyLanguage);
            return legacyLanguage;
        }
    } catch {
        // Storage can be unavailable in strict/private browsing modes.
    }
    return null;
}

function isAdminQueryLanguageSuperseded() {
    if (!isNationalAdmin || !supportedAdminLanguages.has(requestedAdminLanguage)) return false;
    try {
        const replacement = sessionStorage.getItem(ADMIN_QUERY_OVERRIDE_KEY);
        return supportedAdminLanguages.has(replacement) && replacement !== requestedAdminLanguage;
    } catch {
        return false;
    }
}

function persistAdminLanguage(language) {
    try {
        localStorage.setItem(ADMIN_LANGUAGE_STORAGE_KEY, language);
        localStorage.setItem(ADMIN_LEGACY_LANGUAGE_STORAGE_KEY, language);
        if (isNationalAdmin && supportedAdminLanguages.has(requestedAdminLanguage)) {
            if (language === requestedAdminLanguage) sessionStorage.removeItem(ADMIN_QUERY_OVERRIDE_KEY);
            else sessionStorage.setItem(ADMIN_QUERY_OVERRIDE_KEY, language);
        }
    } catch {
        // The current dashboard still changes language without persistence.
    }
}

const storedAdminLanguage = readStoredAdminLanguage();
let currentLang = supportedAdminLanguages.has(requestedAdminLanguage) && !isAdminQueryLanguageSuperseded()
    ? requestedAdminLanguage
    : supportedAdminLanguages.has(adminPathLanguage)
        ? adminPathLanguage
        : supportedAdminLanguages.has(storedAdminLanguage)
            ? storedAdminLanguage
            : nativeAdminLanguage || 'en';

function agendaCopy() {
    return AGENDA_COPY[currentLang] || AGENDA_COPY.en;
}

/**
 * Copias del idioma activo para todo lo que pinta este módulo. `translations`
 * y `AGENDA_COPY` siguen siendo los diccionarios de la ficha de cliente y de la
 * agenda; `ADMIN_COPY` cubre el resto del panel y los rótulos de `admin.html`.
 */
function ui() {
    return ADMIN_COPY[currentLang] || ADMIN_COPY.en;
}

function isIanaTimeZone(value) {
    try {
        new Intl.DateTimeFormat('en-GB', { timeZone: String(value || '') }).format();
        return true;
    } catch {
        return false;
    }
}

function zonedParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(date);
    return Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
}

function timeZoneOffsetMillis(date, timeZone) {
    const p = zonedParts(date, timeZone);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - date.getTime();
}

/** Convert an admin-entered wall-clock value in an IANA zone into UTC. */
function zonedLocalToDate(dateValue, timeValue, timeZone) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || !/^\d{2}:\d{2}$/.test(timeValue) || !isIanaTimeZone(timeZone)) return null;
    const [year, month, day] = dateValue.split('-').map(Number);
    const [hour, minute] = timeValue.split(':').map(Number);
    const desiredUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
    let candidate = new Date(desiredUtc - timeZoneOffsetMillis(new Date(desiredUtc), timeZone));
    candidate = new Date(desiredUtc - timeZoneOffsetMillis(candidate, timeZone));
    const check = zonedParts(candidate, timeZone);
    if (check.year !== year || check.month !== month || check.day !== day || check.hour !== hour || check.minute !== minute) return null;
    return candidate;
}

function agendaDefaultWallClock() {
    const rounded = new Date(Math.ceil((Date.now() + 45 * 60000) / (15 * 60000)) * (15 * 60000));
    const p = zonedParts(rounded, PORTUGAL_TIME_ZONE);
    return {
        date: `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`,
        time: `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`
    };
}

function inferredClientTimeZone(client) {
    const explicit = client?.clientTimeZone || client?.timeZone || client?.timezone || client?.regionTimeZone;
    if (isIanaTimeZone(explicit)) return explicit;
    const country = String(client?.country || client?.contactCountry || '').toLowerCase();
    if (country.includes('costa rica')) return 'America/Costa_Rica';
    if (country.includes('spain') || country.includes('españa')) return 'Europe/Madrid';
    if (country.includes('portugal')) return PORTUGAL_TIME_ZONE;
    return '';
}

function safeHttpsUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try {
        const parsed = new URL(raw);
        return parsed.protocol === 'https:' ? parsed.href : '';
    } catch {
        return '';
    }
}

function meetingStartMillis(meeting) {
    return adminTimestampMillis(
        meeting?.startsAt || meeting?.startAt || meeting?.startTime || meeting?.scheduledAt || meeting?.dateTime
    );
}

function normalizeMeeting(raw, fallbackId = '') {
    const data = raw && typeof raw === 'object' ? raw : {};
    let startsAt = data.startsAt || data.startAt || data.startTime || data.scheduledAt || data.dateTime || null;
    if (!meetingStartMillis({ startsAt }) && data.date && data.time && isIanaTimeZone(data.adminTimeZone || data.timeZone)) {
        startsAt = zonedLocalToDate(data.date, data.time, data.adminTimeZone || data.timeZone)?.toISOString() || null;
    }
    const userId = String(data.contactId || data.userId || data.clientId || '');
    const client = findUnifiedContactById(userId);
    const status = String(data.status || '').toLowerCase();
    return {
        id: String(data.id || data.meetingId || fallbackId || ''),
        userId,
        contactId: userId,
        contactCollection: String(data.contactCollection || (data.userId ? 'members' : client?._sourceCollection) || 'members'),
        clientName: String(data.clientName || data.userName || client?.name || client?.company || ''),
        clientEmail: String(data.clientEmail || data.userEmail || client?.email || ''),
        clientRegion: String(data.clientRegion || client?.country || client?.region || ''),
        title: String(data.title || data.summary || ''),
        startsAt,
        durationMinutes: Math.min(480, Math.max(1, Number(data.durationMinutes || data.duration || 60) || 60)),
        adminTimeZone: isIanaTimeZone(data.adminTimeZone) ? data.adminTimeZone : PORTUGAL_TIME_ZONE,
        clientTimeZone: isIanaTimeZone(data.clientTimeZone) ? data.clientTimeZone : (inferredClientTimeZone(client) || PORTUGAL_TIME_ZONE),
        meetingUrl: safeHttpsUrl(data.meetingUrl || data.url || data.link),
        notes: String(data.notes || ''),
        type: ['meeting', 'call'].includes(data.type) ? data.type : 'meeting',
        assigneeId: String(data.assigneeId || data.assignedTo || data.audit?.createdByUid || ''),
        assigneeName: String(data.assigneeName || ''),
        status,
        cancelledAt: data.cancelledAt || data.canceledAt || null,
        createdAt: data.createdAt || null
    };
}

function meetingDisplayStatus(meeting) {
    if (meeting.cancelledAt || ['cancelled', 'canceled'].includes(meeting.status)) return 'cancelled';
    const start = meetingStartMillis(meeting);
    if (!start) return 'past';
    return start + meeting.durationMinutes * 60000 <= Date.now() ? 'past' : 'upcoming';
}

function formatMeetingZoned(meeting, timeZone) {
    const millis = meetingStartMillis(meeting);
    if (!millis || !isIanaTimeZone(timeZone)) return '—';
    const locale = currentLang === 'es' ? 'es-ES' : currentLang === 'pt' ? 'pt-PT' : 'en-GB';
    return new Intl.DateTimeFormat(locale, {
        timeZone,
        weekday: 'short', day: '2-digit', month: 'short',
        hour: '2-digit', minute: '2-digit', timeZoneName: 'short'
    }).format(new Date(millis));
}

// ── Meetings: written straight to Firestore ─────────────────────────────────
// `meetings`, los avisos, el correo y los ICS forman un solo flujo. Las
// mutaciones pasan por la API para conservar auditoría y notificación.

function meetingIcsText(meeting) {
    const pad = value => String(value).padStart(2, '0');
    const utc = date => `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`
        + `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
    const escapeText = value => String(value ?? '')
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n');
    // RFC 5545 asks for 75-octet lines; continuation lines start with a space.
    const fold = line => line.match(/.{1,73}/g)?.join('\r\n ') ?? line;

    const start = new Date(meetingStartMillis(meeting));
    const end = new Date(start.getTime() + meeting.durationMinutes * 60000);
    const description = [meeting.notes, meeting.meetingUrl].filter(Boolean).join('\n\n');

    return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Elysium//CRM//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        `UID:${meeting.id || crypto.randomUUID()}@elysiumdr.eu`,
        `DTSTAMP:${utc(new Date())}`,
        `DTSTART:${utc(start)}`,
        `DTEND:${utc(end)}`,
        fold(`SUMMARY:${escapeText(meeting.title)}`),
        description ? fold(`DESCRIPTION:${escapeText(description)}`) : '',
        meeting.meetingUrl ? fold(`LOCATION:${escapeText(meeting.meetingUrl)}`) : '',
        meeting.meetingUrl ? fold(`URL:${escapeText(meeting.meetingUrl)}`) : '',
        'END:VEVENT',
        'END:VCALENDAR'
    ].filter(Boolean).join('\r\n');
}

function downloadMeetingIcs(meeting) {
    const blob = new Blob([meetingIcsText(meeting)], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${String(meeting.title || 'meeting').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60)}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Prefilled email to the client, opened in the administrator's mail app. */
function meetingMailtoUrl(meeting, cancelled = false) {
    const c = agendaCopy();
    const body = [
        `${c.meetingTitle}: ${meeting.title}`,
        `${c.portugalTime}: ${formatMeetingZoned(meeting, PORTUGAL_TIME_ZONE)}`,
        `${c.clientTime} (${meeting.clientTimeZone}): ${formatMeetingZoned(meeting, meeting.clientTimeZone)}`,
        `${c.duration}: ${meeting.durationMinutes} ${c.durationShort}`,
        meeting.meetingUrl ? `${c.link}: ${meeting.meetingUrl}` : '',
        meeting.notes ? `\n${meeting.notes}` : ''
    ].filter(Boolean).join('\n');
    const subject = `${cancelled ? c.mailCancelledSubject : c.mailSubject}: ${meeting.title}`;
    return `mailto:${encodeURIComponent(meeting.clientEmail || '')}`
        + `?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function setAgendaMessage(message, type = '') {
    const el = document.getElementById('meeting-form-message');
    if (!el) return;
    el.className = `meeting-form-message${type ? ` is-${type}` : ''}`;
    el.textContent = message || '';
}

function registeredAgendaClients() {
    return _allClients
        .filter(client => client
            && client.email
            && client.lifecycle !== 'inactive'
            && client.role !== 'admin' && client.role !== 'root'
            && client.email !== SUPER_ADMIN_EMAIL)
        .sort((a, b) => String(a.name || a.company || '').localeCompare(String(b.name || b.company || ''), undefined, { sensitivity: 'base' }));
}

/**
 * The registered client that shares an email with a prospect. The same person
 * arriving twice — once through the enquiry form, once as a signed-up member —
 * must end up in a single profile, and the email is what ties them together.
 */
function registeredClientMatchingEmail(email) {
    const normalized = String(email || '').trim().toLowerCase();
    if (!normalized) return null;
    return _allClients.find(client => client._sourceCollection === 'members'
        && String(client.email || '').trim().toLowerCase() === normalized) || null;
}

async function ensureAgendaClients(loadVersion) {
    if (registeredAgendaClients().length) return;
    await loadUnifiedContactData();
    if (loadVersion !== _agendaLoadVersion) return;
}

function renderAgendaClientOptions() {
    const select = document.getElementById('meeting-client');
    if (!select) return;
    const selected = select.value;
    const c = agendaCopy();
    const clients = registeredAgendaClients();
    select.innerHTML = `<option value="">${esc(c.clientPlaceholder)}</option>${clients.map(client => {
        const label = client.name || client.company || client.email || c.client;
        const detail = client.company && client.company !== label ? ` · ${client.company}` : '';
        return `<option value="${esc(contactSelectionValue(client))}">${esc(label + detail)} · ${esc(contactSourceLabel(client))}</option>`;
    }).join('')}`;
    if (clients.some(client => contactSelectionValue(client) === selected)) select.value = selected;
}

function updateAgendaCount() {
    const badge = document.getElementById('sidebar-agenda-count');
    if (badge) badge.textContent = _agendaMeetings.filter(meeting => meetingDisplayStatus(meeting) === 'upcoming').length;
}

function renderAgendaMeetings() {
    const container = document.getElementById('agenda-meeting-list');
    if (!container) return;
    const c = agendaCopy();
    const filtered = _agendaMeetings
        .filter(meeting => _agendaFilter === 'all' || meetingDisplayStatus(meeting) === _agendaFilter)
        .sort((a, b) => {
            const delta = meetingStartMillis(a) - meetingStartMillis(b);
            return _agendaFilter === 'upcoming' ? delta : -delta;
        });

    updateAgendaCount();
    if (!filtered.length) {
        container.innerHTML = `<div class="agenda-empty">${esc(c.empty)}</div>`;
        return;
    }

    container.innerHTML = filtered.map(meeting => {
        const status = meetingDisplayStatus(meeting);
        const clientLabel = meeting.clientName || meeting.clientEmail || c.client;
        const link = safeHttpsUrl(meeting.meetingUrl);
        // Presentes pero deshabilitados mientras la sonda no conteste: el botón
        // ya ocupa su sitio, así que al resolverse solo cambia de estado y el
        // diseño no salta. Y nadie puede lanzar una acción que iba a fallar.
        const pending = capabilitiesPending();
        const busy = pending ? ' disabled aria-busy="true"' : '';
        const canCancel = status === 'upcoming' && meeting.id && (pending || _platformCapabilities.meetings.cancel);
        const canEdit = status === 'upcoming' && meeting.id && (pending || _platformCapabilities.meetings.update);
        return `
            <article class="meeting-card is-${status}">
                <div class="meeting-card-accent" aria-hidden="true"></div>
                <div class="meeting-card-body">
                    <div class="meeting-card-head">
                        <div>
                            <h3 class="meeting-card-title">${esc(meeting.title || c.listTitle)}</h3>
                            <div class="meeting-card-client">${esc(clientLabel)}${meeting.clientEmail ? ` · ${esc(meeting.clientEmail)}` : ''}</div>
                        </div>
                        <span class="meeting-status">${esc(c[status] || status)}</span>
                    </div>
                    <div class="meeting-time-grid">
                        <div class="meeting-time-zone">
                            <span>${esc(c.portugalTime)}</span>
                            <strong>${esc(formatMeetingZoned(meeting, PORTUGAL_TIME_ZONE))}</strong>
                        </div>
                        <div class="meeting-time-zone">
                            <span>${esc(c.clientTime)} · ${esc(meeting.clientTimeZone)}</span>
                            <strong>${esc(formatMeetingZoned(meeting, meeting.clientTimeZone))}</strong>
                        </div>
                    </div>
                    <div class="meeting-card-meta">
                        <span>${meeting.type === 'call' ? 'Call' : 'Meeting'}</span>
                        <span>${meeting.durationMinutes} ${esc(c.durationShort)}</span>
                        ${meeting.assigneeName ? `<span>${esc(meeting.assigneeName)}</span>` : ''}
                        ${meeting.notes ? `<span>${esc(meeting.notes)}</span>` : ''}
                    </div>
                    <div class="meeting-card-footer">
                        ${link ? `<a class="meeting-join-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(c.join)}</a>` : '<span></span>'}
                        <div class="meeting-card-actions">
                            ${canEdit ? `<button type="button" class="meeting-action-btn" data-meeting-edit="${esc(meeting.id)}"${busy}>${esc(ui().agenda.edit)}</button>` : ''}
                            <button type="button" class="meeting-action-btn" data-meeting-ics="${esc(meeting.id)}">${esc(c.downloadIcs)}</button>
                            ${meeting.clientEmail ? `<a class="meeting-action-btn" href="${esc(meetingMailtoUrl(meeting, status === 'cancelled'))}">${esc(c.notifyClient)}</a>` : ''}
                            ${canCancel ? `<button type="button" class="meeting-cancel-btn" data-meeting-id="${esc(meeting.id)}"${busy}>${esc(c.cancel)}</button>` : ''}
                        </div>
                    </div>
                </div>
            </article>`;
    }).join('');

    container.querySelectorAll('.meeting-cancel-btn').forEach(button => {
        button.addEventListener('click', () => cancelAgendaMeeting(button.dataset.meetingId, button));
    });
    container.querySelectorAll('[data-meeting-edit]').forEach(button => {
        button.addEventListener('click', () => startEditingMeeting(button.dataset.meetingEdit));
    });
    container.querySelectorAll('[data-meeting-ics]').forEach(button => {
        button.addEventListener('click', () => {
            const meeting = _agendaMeetings.find(item => item.id === button.dataset.meetingIcs);
            if (meeting) downloadMeetingIcs(meeting);
        });
    });
}

/* ── Calendario maestro ──────────────────────────────────────────────────
   Mes, semana y día sobre los mismos `_agendaMeetings` que alimenta la lista:
   ninguna vista lee de nuevo. La hora se resuelve siempre en la zona del
   administrador — pintar cada cita en la del cliente colocaría dos reuniones
   simultáneas en casillas distintas.
   ─────────────────────────────────────────────────────────────────────── */

let _agendaView = 'list';
let _agendaCursor = new Date();

const CALENDAR_DAY_START_HOUR = 7;
const CALENDAR_DAY_END_HOUR = 21;

function startOfDay(date) {
    const copy = new Date(date);
    copy.setHours(0, 0, 0, 0);
    return copy;
}

/** Semana ISO: empieza en lunes. */
function startOfWeek(date) {
    const copy = startOfDay(date);
    const weekday = (copy.getDay() + 6) % 7;
    copy.setDate(copy.getDate() - weekday);
    return copy;
}

function addDays(date, count) {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + count);
    return copy;
}

function calendarLocale() {
    return currentLang === 'es' ? 'es-ES' : currentLang === 'pt' ? 'pt-PT' : 'en-GB';
}

/** Citas visibles en el calendario, ya ordenadas y sin las canceladas. */
function calendarMeetings() {
    return _agendaMeetings
        .filter(meeting => meeting.status !== 'cancelled' && meetingStartMillis(meeting))
        .sort((a, b) => meetingStartMillis(a) - meetingStartMillis(b));
}

function meetingEndMillis(meeting) {
    return meetingStartMillis(meeting) + (Number(meeting.durationMinutes) || 60) * 60000;
}

/**
 * Marca las citas que se pisan entre sí. Es el dato que la agenda no daba y
 * que provoca sobreasignación: dos reuniones a la misma hora se ven idénticas
 * en una lista ordenada por fecha.
 */
function markOverlaps(meetings) {
    const clashing = new Set();
    for (let i = 0; i < meetings.length; i++) {
        for (let j = i + 1; j < meetings.length; j++) {
            if (meetingStartMillis(meetings[j]) >= meetingEndMillis(meetings[i])) break;
            clashing.add(meetings[i].id);
            clashing.add(meetings[j].id);
        }
    }
    return clashing;
}

function calendarChip(meeting, clashing, { withTime = true } = {}) {
    const start = new Date(meetingStartMillis(meeting));
    const time = start.toLocaleTimeString(calendarLocale(), { hour: '2-digit', minute: '2-digit' });
    const clash = clashing.has(meeting.id);
    return `<button type="button" class="agenda-cal-chip is-${esc(meeting.type || 'meeting')}${clash ? ' is-clash' : ''}"
        data-calendar-meeting="${esc(meeting.id)}"
        title="${esc(`${time} · ${meeting.title || ''} · ${meeting.clientName || ''}${clash ? ` — ${ui().agenda.overlaps}` : ''}`)}">
        ${withTime ? `<span class="agenda-cal-chip-time">${esc(time)}</span>` : ''}
        <span class="agenda-cal-chip-title">${esc(meeting.title || (meeting.type === 'call' ? 'Call' : 'Meeting'))}</span>
    </button>`;
}

function renderMonthView(container, meetings, clashing) {
    const cursor = _agendaCursor;
    const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const gridStart = startOfWeek(monthStart);
    const byDay = new Map();
    meetings.forEach(meeting => {
        const key = startOfDay(new Date(meetingStartMillis(meeting))).getTime();
        if (!byDay.has(key)) byDay.set(key, []);
        byDay.get(key).push(meeting);
    });

    const weekdayNames = Array.from({ length: 7 }, (_, index) => (
        addDays(gridStart, index).toLocaleDateString(calendarLocale(), { weekday: 'short' })
    ));
    const today = startOfDay(new Date()).getTime();

    // Seis semanas fijas: un mes que empieza en domingo y tiene 31 días las
    // necesita, y una rejilla de altura variable hace saltar la página.
    const cells = Array.from({ length: 42 }, (_, index) => {
        const day = addDays(gridStart, index);
        const key = startOfDay(day).getTime();
        const items = byDay.get(key) || [];
        const outside = day.getMonth() !== cursor.getMonth();
        return `
            <div class="agenda-cal-cell${outside ? ' is-outside' : ''}${key === today ? ' is-today' : ''}">
                <span class="agenda-cal-daynum">${day.getDate()}</span>
                ${items.slice(0, 3).map(meeting => calendarChip(meeting, clashing)).join('')}
                ${items.length > 3 ? `<span class="agenda-cal-more">+${items.length - 3}</span>` : ''}
            </div>`;
    });

    container.innerHTML = `
        <div class="agenda-cal-month">
            ${weekdayNames.map(name => `<div class="agenda-cal-weekday">${esc(name)}</div>`).join('')}
            ${cells.join('')}
        </div>`;
}

function renderWeekView(container, meetings, clashing) {
    const weekStart = startOfWeek(_agendaCursor);
    const today = startOfDay(new Date()).getTime();
    const columns = Array.from({ length: 7 }, (_, index) => {
        const day = addDays(weekStart, index);
        const key = startOfDay(day).getTime();
        const items = meetings.filter(meeting => (
            startOfDay(new Date(meetingStartMillis(meeting))).getTime() === key
        ));
        return `
            <div class="agenda-cal-daycol${key === today ? ' is-today' : ''}">
                <div class="agenda-cal-daycol-head">
                    <strong>${day.toLocaleDateString(calendarLocale(), { weekday: 'short' })}</strong>
                    <span>${day.getDate()}</span>
                </div>
                <div class="agenda-cal-daycol-body">
                    ${items.length
                        ? items.map(meeting => calendarChip(meeting, clashing)).join('')
                        : '<span class="agenda-cal-empty">—</span>'}
                </div>
            </div>`;
    });
    container.innerHTML = `<div class="agenda-cal-week">${columns.join('')}</div>`;
}

function renderDayView(container, meetings, clashing) {
    const dayStart = startOfDay(_agendaCursor).getTime();
    const items = meetings.filter(meeting => (
        startOfDay(new Date(meetingStartMillis(meeting))).getTime() === dayStart
    ));
    const rows = [];
    for (let hour = CALENDAR_DAY_START_HOUR; hour <= CALENDAR_DAY_END_HOUR; hour++) {
        const slot = items.filter(meeting => new Date(meetingStartMillis(meeting)).getHours() === hour);
        rows.push(`
            <div class="agenda-cal-hour${slot.length ? ' has-items' : ''}">
                <span class="agenda-cal-hour-label">${String(hour).padStart(2, '0')}:00</span>
                <div class="agenda-cal-hour-body">
                    ${slot.map(meeting => calendarChip(meeting, clashing)).join('')}
                </div>
            </div>`);
    }
    // Lo que cae fuera de la franja laboral no se pierde: se lista aparte en
    // lugar de desaparecer de una vista que dice mostrar el día entero.
    const outside = items.filter(meeting => {
        const hour = new Date(meetingStartMillis(meeting)).getHours();
        return hour < CALENDAR_DAY_START_HOUR || hour > CALENDAR_DAY_END_HOUR;
    });
    container.innerHTML = `
        <div class="agenda-cal-day">${rows.join('')}</div>
        ${outside.length ? `<div class="agenda-cal-outside">
            <span>Outside ${CALENDAR_DAY_START_HOUR}:00–${CALENDAR_DAY_END_HOUR}:00</span>
            ${outside.map(meeting => calendarChip(meeting, clashing)).join('')}
        </div>` : ''}`;
}

function calendarPeriodLabel() {
    const locale = calendarLocale();
    if (_agendaView === 'month') {
        return _agendaCursor.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    }
    if (_agendaView === 'week') {
        const start = startOfWeek(_agendaCursor);
        const end = addDays(start, 6);
        const options = { day: 'numeric', month: 'short' };
        return `${start.toLocaleDateString(locale, options)} – ${end.toLocaleDateString(locale, { ...options, year: 'numeric' })}`;
    }
    return _agendaCursor.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function renderAgendaCalendar() {
    const container = document.getElementById('agenda-calendar');
    const label = document.getElementById('agenda-cal-label');
    if (!container) return;
    if (label) label.textContent = calendarPeriodLabel();

    const meetings = calendarMeetings();
    const clashing = markOverlaps(meetings);
    if (_agendaView === 'month') renderMonthView(container, meetings, clashing);
    else if (_agendaView === 'week') renderWeekView(container, meetings, clashing);
    else renderDayView(container, meetings, clashing);

    container.querySelectorAll('[data-calendar-meeting]').forEach(chip => {
        chip.addEventListener('click', () => {
            const meeting = _agendaMeetings.find(item => item.id === chip.dataset.calendarMeeting);
            if (meeting?.contactId) {
                const contact = findUnifiedContactById(meeting.contactId);
                if (contact) {
                    showClientDetail(contact.id, contact);
                } else {
                    openClientFromDeepLink(meeting.contactId);
                }
            }
        });
    });
}

/** Alterna lista y calendario, y ajusta qué controles tienen sentido. */
function setAgendaView(view) {
    _agendaView = ['list', 'month', 'week', 'day'].includes(view) ? view : 'list';
    document.querySelectorAll('[data-agenda-view]').forEach(button => {
        button.classList.toggle('is-active', button.dataset.agendaView === _agendaView);
    });
    const isList = _agendaView === 'list';
    const list = document.getElementById('agenda-meeting-list');
    const calendar = document.getElementById('agenda-calendar');
    const nav = document.getElementById('agenda-calendar-nav');
    const statusFilters = document.getElementById('agenda-status-filters');
    if (list) list.hidden = !isList;
    if (calendar) calendar.hidden = isList;
    if (nav) nav.hidden = isList;
    // El filtro por estado gobierna la lista; el calendario se gobierna por
    // periodo y siempre oculta las canceladas.
    if (statusFilters) statusFilters.hidden = !isList;
    if (isList) renderAgendaMeetings();
    else renderAgendaCalendar();
}

function shiftAgendaCursor(direction) {
    if (_agendaView === 'month') _agendaCursor = new Date(_agendaCursor.getFullYear(), _agendaCursor.getMonth() + direction, 1);
    else if (_agendaView === 'week') _agendaCursor = addDays(_agendaCursor, 7 * direction);
    else _agendaCursor = addDays(_agendaCursor, direction);
    renderAgendaCalendar();
}

function initAgendaCalendarControls() {
    document.querySelectorAll('[data-agenda-view]').forEach(button => {
        button.addEventListener('click', () => setAgendaView(button.dataset.agendaView));
    });
    document.getElementById('agenda-cal-prev')?.addEventListener('click', () => shiftAgendaCursor(-1));
    document.getElementById('agenda-cal-next')?.addEventListener('click', () => shiftAgendaCursor(1));
    document.getElementById('agenda-cal-today')?.addEventListener('click', () => {
        _agendaCursor = new Date();
        renderAgendaCalendar();
    });
}

async function loadAgenda() {
    const loadVersion = ++_agendaLoadVersion;
    const container = document.getElementById('agenda-meeting-list');
    if (container) container.innerHTML = '<div class="premium-loader"></div>';

    try {
        await ensureAgendaClients(loadVersion);
        if (loadVersion !== _agendaLoadVersion) return;
        renderAgendaClientOptions();

        // El rango se pide explícito. El defecto del endpoint es simétrico,
        // pero dejarlo implícito fue justo lo que vació la pestaña «Past»
        // cuando la agenda pasó de leer Firestore a llamar a la API.
        const now = Date.now();
        const from = new Date(now - AGENDA_HISTORY_DAYS * 86400000).toISOString();
        const to = new Date(now + AGENDA_FUTURE_DAYS * 86400000).toISOString();

        let rawMeetings = [];
        let notice = '';
        try {
            const apiRes = await platformRequest(
                `/api/meetings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
                { method: 'GET' }
            );
            rawMeetings = apiRes.meetings || [];
            if (apiRes.hasMore) {
                notice = `Showing the first ${apiRes.limit || rawMeetings.length} activities of this range. Narrow the period to see the rest.`;
            }
        } catch (apiError) {
            // El fallback no es equivalente: no filtra por fecha ni la API lo
            // ordena por él. Se ordena aquí y se dice en pantalla, porque
            // `logger.warn` está silenciado en producción y el administrador
            // estaría viendo otra agenda sin saberlo.
            logger.error('Backend meetings API unavailable; falling back to direct query:', apiError);
            const snap = await getDocs(query(collection(db, 'meetings'), orderBy('startAt', 'desc'), limit(250)));
            rawMeetings = snap.docs.map(item => ({ id: item.id, ...item.data() }));
            notice = ui().agenda.fallbackNotice;
            updatePlatformStatus('partial', ui().agenda.fallbackTitle);
        }

        if (loadVersion !== _agendaLoadVersion) return;
        _agendaMeetings = rawMeetings.map(item => normalizeMeeting(item, item.id));
        setAgendaMessage(notice, notice ? 'warning' : '');
        if (_agendaView === 'list') renderAgendaMeetings();
        else renderAgendaCalendar();
    } catch (error) {
        if (loadVersion !== _agendaLoadVersion) return;
        logger.error('Agenda load failed:', error);
        _agendaMeetings = [];
        if (container) container.innerHTML = `<div class="agenda-empty">${esc(agendaCopy().loadError)}</div>`;
        updateAgendaCount();
    }
}

function resetMeetingForm({ keepMessage = false } = {}) {
    const form = document.getElementById('meeting-form');
    if (!form) return;
    const adminZone = document.getElementById('meeting-admin-zone')?.value || PORTUGAL_TIME_ZONE;
    form.reset();
    _editingMeetingId = null;
    document.getElementById('meeting-admin-zone').value = adminZone;
    document.getElementById('meeting-assignee').value = auth.currentUser?.uid || _crmUsers[0]?.id || '';
    document.getElementById('meeting-type').value = 'meeting';
    document.getElementById('meeting-link').required = true;
    document.getElementById('meeting-edit-cancel').hidden = true;
    document.getElementById('meeting-create-btn').textContent = agendaCopy().create;
    const next = agendaDefaultWallClock();
    document.getElementById('meeting-date').value = next.date;
    document.getElementById('meeting-time').value = next.time;
    if (!keepMessage) setAgendaMessage('');
}

function startEditingMeeting(meetingId) {
    const meeting = _agendaMeetings.find(item => item.id === meetingId);
    if (!meeting || meetingDisplayStatus(meeting) !== 'upcoming' || !_platformCapabilities.meetings.update) return;
    _editingMeetingId = meeting.id;
    const client = findUnifiedContactById(meeting.contactId || meeting.userId);
    if (client) document.getElementById('meeting-client').value = contactSelectionValue(client);
    document.getElementById('meeting-type').value = meeting.type || 'meeting';
    document.getElementById('meeting-assignee').value = meeting.assigneeId || auth.currentUser?.uid || '';
    document.getElementById('meeting-title').value = meeting.title || '';
    document.getElementById('meeting-duration').value = String(meeting.durationMinutes || 60);
    document.getElementById('meeting-admin-zone').value = meeting.adminTimeZone || PORTUGAL_TIME_ZONE;
    document.getElementById('meeting-client-zone').value = meeting.clientTimeZone || PORTUGAL_TIME_ZONE;
    document.getElementById('meeting-client-region').value = meeting.clientRegion || '';
    document.getElementById('meeting-link').value = meeting.meetingUrl || '';
    document.getElementById('meeting-link').required = meeting.type !== 'call';
    document.getElementById('meeting-notes').value = meeting.notes || '';
    const local = zonedParts(new Date(meetingStartMillis(meeting)), meeting.adminTimeZone || PORTUGAL_TIME_ZONE);
    document.getElementById('meeting-date').value = `${local.year}-${String(local.month).padStart(2, '0')}-${String(local.day).padStart(2, '0')}`;
    document.getElementById('meeting-time').value = `${String(local.hour).padStart(2, '0')}:${String(local.minute).padStart(2, '0')}`;
    document.getElementById('meeting-edit-cancel').hidden = false;
    document.getElementById('meeting-create-btn').textContent = ui().agenda.saveChanges;
    setAgendaMessage(ui().agenda.editingNotice, 'warning');
    document.querySelector('.agenda-create-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function createAgendaMeeting(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const c = agendaCopy();
    setAgendaMessage('');
    // Segunda línea de defensa: el botón ya está deshabilitado mientras se
    // comprueba, pero el formulario también se envía con Intro.
    if (capabilitiesPending()) {
        setAgendaMessage(ui().agenda.checkingCapabilities, 'warning');
        return;
    }
    if ((_editingMeetingId && !_platformCapabilities.meetings.update)
        || (!_editingMeetingId && !_platformCapabilities.meetings.create)) {
        setAgendaMessage(c.apiMissing, 'error');
        return;
    }
    form.querySelectorAll('[aria-invalid="true"]').forEach(input => input.removeAttribute('aria-invalid'));
    if (!form.reportValidity()) {
        setAgendaMessage(c.required, 'error');
        return;
    }

    const client = contactFromSelection(document.getElementById('meeting-client').value);
    const activityType = document.getElementById('meeting-type').value === 'call' ? 'call' : 'meeting';
    const adminTimeZone = document.getElementById('meeting-admin-zone').value.trim();
    const clientTimeZone = document.getElementById('meeting-client-zone').value.trim();
    const clientRegion = document.getElementById('meeting-client-region').value.trim();
    const meetingUrlInput = document.getElementById('meeting-link');
    const meetingUrl = safeHttpsUrl(meetingUrlInput.value);
    const startsAt = zonedLocalToDate(
        document.getElementById('meeting-date').value,
        document.getElementById('meeting-time').value,
        adminTimeZone
    );

    if (!isIanaTimeZone(adminTimeZone) || !isIanaTimeZone(clientTimeZone)) {
        ['meeting-admin-zone', 'meeting-client-zone'].forEach(id => document.getElementById(id).setAttribute('aria-invalid', 'true'));
        setAgendaMessage(c.invalidZone, 'error');
        return;
    }
    if (activityType === 'meeting' && !meetingUrl) {
        meetingUrlInput.setAttribute('aria-invalid', 'true');
        setAgendaMessage(c.invalidLink, 'error');
        return;
    }
    if (!startsAt || startsAt.getTime() <= Date.now()) {
        document.getElementById('meeting-date').setAttribute('aria-invalid', 'true');
        document.getElementById('meeting-time').setAttribute('aria-invalid', 'true');
        setAgendaMessage(c.invalidDate, 'error');
        return;
    }
    if (!client) {
        document.getElementById('meeting-client').setAttribute('aria-invalid', 'true');
        setAgendaMessage(c.required, 'error');
        return;
    }

    // El servicio conserva en un único flujo la cita, los avisos, el ICS y la
    // auditoría, tanto al crear como al editar.
    const payload = {
        contactId: client.id,
        contactCollection: client._sourceCollection,
        clientRegion,
        title: document.getElementById('meeting-title').value.trim().slice(0, 160),
        date: document.getElementById('meeting-date').value,
        time: document.getElementById('meeting-time').value,
        durationMinutes: Number(document.getElementById('meeting-duration').value) || 60,
        adminTimeZone,
        clientTimeZone,
        meetingUrl: meetingUrl || '',
        type: activityType,
        assigneeId: document.getElementById('meeting-assignee').value || auth.currentUser?.uid,
        notes: document.getElementById('meeting-notes').value.trim().slice(0, 2000),
        locale: ['en', 'es', 'pt'].includes(client.preferredLanguage)
            ? client.preferredLanguage
            : (['en', 'es', 'pt'].includes(currentLang) ? currentLang : 'en')
    };

    const button = document.getElementById('meeting-create-btn');
    button.disabled = true;
    button.textContent = _editingMeetingId ? 'Saving…' : c.creating;

    try {
        const editingId = _editingMeetingId;
        const result = editingId
            ? await platformRequest(`/api/meetings/${encodeURIComponent(editingId)}`, {
                method: 'PATCH', body: payload
            })
            : await platformRequest('/api/meetings', {
                body: payload,
                headers: { 'Idempotency-Key': `crm-${client.id}-${payload.type || 'meeting'}-${startsAt.getTime()}-${payload.durationMinutes}` }
            });
        const created = normalizeMeeting(result.meeting || {}, result.meeting?.id || result.id);
        _agendaMeetings = [created, ..._agendaMeetings.filter(meeting => meeting.id !== created.id)];
        renderAgendaMeetings();
        setAgendaMessage(...(result.emailStatus === 'sent'
            ? [editingId ? ui().agenda.updatedAndNotified : c.createdOk, 'success']
            : [`${editingId ? ui().agenda.updated : c.createdOk} ${agendaEmailWarning(result.emailStatus, c)}`, 'warning']));
        resetMeetingForm({ keepMessage: true });
    } catch (error) {
        logger.error('Meeting creation failed:', error);
        setAgendaMessage(agendaApiErrorMessage(error, c.createFailed), 'error');
    } finally {
        button.disabled = false;
        button.textContent = _editingMeetingId ? 'Save changes' : c.create;
    }
}

async function cancelAgendaMeeting(meetingId, button) {
    const c = agendaCopy();
    const meeting = _agendaMeetings.find(item => item.id === meetingId);
    if (!meeting || !_platformCapabilities.meetings.cancel || !confirm(c.cancelConfirm)) return;
    button.disabled = true;
    button.textContent = c.cancelling;
    setAgendaMessage('');
    try {
        // Cancelling also has to tell the client and withdraw the calendar
        // entry, so it goes through the service like the booking does.
        const result = await platformRequest(`/api/meetings/${encodeURIComponent(meetingId)}/cancel`, { body: {} });
        _agendaMeetings = _agendaMeetings.map(item => item.id === meetingId
            ? normalizeMeeting(result.meeting || { ...item, status: 'cancelled', cancelledAt: new Date().toISOString() }, meetingId)
            : item);
        setAgendaMessage(...(result.emailStatus === 'sent'
            ? [c.cancelledOk, 'success']
            : [`${c.cancelledOk} ${agendaEmailWarning(result.emailStatus, c)}`, 'warning']));
        renderAgendaMeetings();
    } catch (error) {
        logger.error('Meeting cancellation failed:', error);
        setAgendaMessage(agendaApiErrorMessage(error, c.cancelFailed), 'error');
        button.disabled = false;
        button.textContent = c.cancel;
    }
}

/**
 * Turns a platform-service failure into something the administrator can act
 * on. "Not deployed" and "the client has no address" are very different
 * problems and the agenda used to report both as the same red line.
 */
/** Qué decirle al administrador cuando la reunión se guardó pero el correo no salió. */
function agendaEmailWarning(emailStatus, c) {
    if (emailStatus === 'not_configured') return c.emailMissing;
    return c.emailNotSent;
}

function agendaApiErrorMessage(error, fallback) {
    const c = agendaCopy();
    switch (error?.code) {
        case 'api_not_configured':
        case 'api_unreachable':
        case '404':
            return c.apiMissing;
        case 'api_timeout': return c.apiTimeout;
        case 'email_not_configured': return c.emailMissing;
        case 'invalid_member_email': return c.clientNoEmail;
        case 'idempotency_conflict': return c.duplicate;
        default: return `${fallback} ${error?.message || ''}`.trim();
    }
}

function applyAgendaTranslations() {
    const c = agendaCopy();
    const textById = {
        'agenda-title': c.title, 'agenda-desc': c.description,
        'agenda-form-eyebrow': c.formEyebrow, 'agenda-form-title': c.formTitle,
        'agenda-list-eyebrow': c.listEyebrow, 'agenda-list-title': c.listTitle,
        'meeting-client-label': c.client, 'meeting-title-label': c.meetingTitle,
        'meeting-date-label': c.date, 'meeting-time-label': c.time,
        'meeting-duration-label': c.duration, 'meeting-admin-zone-label': c.adminZone,
        'meeting-client-zone-label': c.clientZone, 'meeting-client-region-label': c.clientRegion,
        'meeting-link-label': c.link,
        'meeting-type-label': c.activityType,
        'meeting-assignee-label': c.assignedTo,
        'meeting-notes-label': c.notes,
        'agenda-refresh': c.refresh
    };
    Object.entries(textById).forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    });
    const submitButton = document.getElementById('meeting-create-btn');
    if (submitButton) submitButton.textContent = _editingMeetingId ? ui().agenda.saveChanges : c.create;
    const title = document.getElementById('meeting-title');
    const notes = document.getElementById('meeting-notes');
    const region = document.getElementById('meeting-client-region');
    if (title) title.placeholder = c.titlePlaceholder;
    if (notes) notes.placeholder = c.notesPlaceholder;
    if (region) region.placeholder = c.regionPlaceholder;
    const refresh = document.getElementById('agenda-refresh');
    if (refresh) refresh.setAttribute('aria-label', c.refresh);
    document.querySelectorAll('.agenda-filter').forEach(button => {
        button.textContent = c[button.dataset.agendaFilter] || button.dataset.agendaFilter;
    });
    renderAgendaClientOptions();
    renderAgendaMeetings();
}

function initAgendaControls() {
    const form = document.getElementById('meeting-form');
    if (!form) return;
    const defaults = agendaDefaultWallClock();
    const dateInput = document.getElementById('meeting-date');
    const timeInput = document.getElementById('meeting-time');
    dateInput.min = defaults.date;
    if (!dateInput.value) dateInput.value = defaults.date;
    if (!timeInput.value) timeInput.value = defaults.time;

    const datalist = document.getElementById('iana-timezones');
    const commonZones = ['Europe/Lisbon', 'Europe/Madrid', 'Europe/London', 'America/Costa_Rica', 'America/New_York', 'America/Mexico_City', 'America/Bogota', 'America/Sao_Paulo', 'UTC'];
    const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : commonZones;
    const fragment = document.createDocumentFragment();
    [...new Set([...commonZones, ...zones])].sort().forEach(zone => {
        const option = document.createElement('option');
        option.value = zone;
        fragment.appendChild(option);
    });
    datalist.replaceChildren(fragment);

    document.getElementById('meeting-client').addEventListener('change', event => {
        const client = contactFromSelection(event.target.value);
        const zone = inferredClientTimeZone(client);
        if (zone) document.getElementById('meeting-client-zone').value = zone;
        document.getElementById('meeting-client-region').value = client?.country || client?.region || '';
        event.target.removeAttribute('aria-invalid');
    });
    document.getElementById('meeting-type').addEventListener('change', event => {
        const isCall = event.target.value === 'call';
        const link = document.getElementById('meeting-link');
        link.required = !isCall;
        if (isCall) link.removeAttribute('aria-invalid');
    });
    document.getElementById('meeting-edit-cancel').addEventListener('click', () => resetMeetingForm());
    form.addEventListener('input', event => event.target.removeAttribute?.('aria-invalid'));
    form.addEventListener('submit', createAgendaMeeting);
    document.getElementById('agenda-refresh').addEventListener('click', loadAgenda);
    document.querySelectorAll('.agenda-filter').forEach(button => {
        button.addEventListener('click', () => {
            _agendaFilter = button.dataset.agendaFilter;
            document.querySelectorAll('.agenda-filter').forEach(item => item.classList.toggle('is-active', item === button));
            renderAgendaMeetings();
        });
    });
}

function initUnifiedCrmControls() {
    const openContactDialog = () => {
        const form = document.getElementById('contact-form');
        form?.reset();
        const message = document.getElementById('contact-form-message');
        if (message) message.textContent = '';
        document.getElementById('contact-dialog')?.showModal();
    };
    const focusGlobalSearch = () => {
        navigateTo('clients');
        window.setTimeout(() => document.getElementById('crm-search')?.focus(), 80);
    };
    document.getElementById('create-contact-btn')?.addEventListener('click', openContactDialog);
    document.getElementById('dashboard-new-contact')?.addEventListener('click', openContactDialog);
    document.getElementById('dashboard-new-opportunity')?.addEventListener('click', () => {
        openOpportunityDialog().catch(error => alert(error.message));
    });
    document.getElementById('crm-global-search')?.addEventListener('click', focusGlobalSearch);
    document.getElementById('create-opportunity-btn')?.addEventListener('click', () => {
        openOpportunityDialog().catch(error => alert(error.message));
    });
    document.getElementById('contact-form')?.addEventListener('submit', createContact);
    document.getElementById('opportunity-form')?.addEventListener('submit', createOpportunity);
    document.querySelectorAll('[data-close-dialog]').forEach(button => {
        button.addEventListener('click', () => document.getElementById(button.dataset.closeDialog)?.close());
    });
    document.querySelectorAll('.crm-dialog').forEach(dialog => {
        dialog.addEventListener('click', event => {
            if (event.target === dialog) dialog.close();
        });
    });
    document.querySelectorAll('[data-pipeline-mode]').forEach(button => {
        button.addEventListener('click', () => {
            _pipelineMode = button.dataset.pipelineMode === 'delivery' ? 'delivery' : 'commercial';
            loadPipeline();
        });
    });
    document.querySelectorAll('[data-report-days]').forEach(button => {
        button.addEventListener('click', () => {
            _reportDays = Number(button.dataset.reportDays) || 30;
            loadReports();
        });
    });
    document.getElementById('reports-export-btn')?.addEventListener('click', exportReportsCsv);
    document.getElementById('crm-page-prev')?.addEventListener('click', () => {
        if (_clientPage <= 1) return;
        _clientPage -= 1;
        renderClientGrid(_clientRenderCandidates, translations[currentLang]);
        document.getElementById('clients')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.getElementById('crm-page-next')?.addEventListener('click', () => {
        _clientPage += 1;
        renderClientGrid(_clientRenderCandidates, translations[currentLang]);
        document.getElementById('clients')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.getElementById('contact-drawer-backdrop')?.addEventListener('click', event => {
        if (event.target === event.currentTarget) closeContactDrawer();
    });
    document.addEventListener('keydown', event => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault();
            focusGlobalSearch();
            return;
        }
        if (event.key === 'Escape' && !document.getElementById('contact-drawer-backdrop')?.hidden) closeContactDrawer();
    });
}

// ── Cuenta del administrador ────────────────────────────────────────────────
// El nombre que se ve en la barra lateral es el `displayName` de Firebase Auth,
// y de ahí lo toman también el selector de responsable y la firma de una
// publicación de Research. No había forma de cambiarlo desde el CRM: el único
// formulario que escribía ese campo estaba en el portal de cliente, y entrar
// ahí con una cuenta administradora le crea un documento en `members/`, que es
// justo la colección de la que salen los contactos del propio CRM.

function profileCopy() {
    return (translations[currentLang] || translations.en).profile || translations.en.profile;
}

/** Pinta la identidad de la barra lateral. La llaman el arranque y el guardado. */
function renderAdminIdentity(user) {
    const displayName = String(user?.displayName || '').trim()
        || user?.email?.split('@')[0]
        || 'Elysium Team';
    const sidebarName = document.getElementById('sidebar-admin-name');
    const sidebarRole = document.getElementById('sidebar-admin-role');
    if (sidebarName) sidebarName.textContent = displayName;
    if (sidebarRole) sidebarRole.textContent = user?.email || 'Administrator';
    paintAvatar(document.querySelector('.portal-user-card .sidebar-admin-avatar'), user?.photoURL, 'λ');
}

/**
 * Pinta un marco de avatar con la foto si la hay y con su respaldo si no.
 * La URL se escribe como `src`, nunca como HTML: viene de Storage, pero también
 * podría venir de un `users/{uid}` escrito por otro administrador.
 */
function paintAvatar(frame, photoUrl, fallbackText) {
    if (!frame) return;
    const url = safeAvatarUrl(photoUrl);
    frame.replaceChildren();
    frame.classList.toggle('has-photo', Boolean(url));
    if (!url) {
        frame.textContent = fallbackText;
        return;
    }
    const image = document.createElement('img');
    image.src = url;
    image.alt = '';
    image.loading = 'lazy';
    // Si la foto ya no existe en Storage, el marco vuelve a su inicial en vez
    // de quedarse en blanco.
    image.addEventListener('error', () => {
        frame.replaceChildren();
        frame.classList.remove('has-photo');
        frame.textContent = fallbackText;
    }, { once: true });
    frame.append(image);
}

function safeAvatarUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try {
        const url = new URL(raw, window.location.origin);
        return url.protocol === 'https:' || url.protocol === 'blob:' ? url.href : '';
    } catch {
        return '';
    }
}

function setProfileMessage(text = '', kind = '') {
    const message = document.getElementById('admin-profile-message');
    if (!message) return;
    message.textContent = text;
    message.className = `meeting-form-message${kind ? ` is-${kind}` : ''}`;
}

// La foto elegida no se sube al elegirla: se guarda aquí y viaja con el resto
// del formulario. Cancelar no deja un archivo huérfano en Storage.
const AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
let _pendingAvatarFile = null;
let _pendingAvatarPreview = '';
let _removeAvatar = false;

function releaseAvatarPreview() {
    if (_pendingAvatarPreview) URL.revokeObjectURL(_pendingAvatarPreview);
    _pendingAvatarPreview = '';
}

function resetAvatarDraft() {
    releaseAvatarPreview();
    _pendingAvatarFile = null;
    _removeAvatar = false;
    const picker = document.getElementById('admin-profile-photo');
    if (picker) picker.value = '';
    const progress = document.getElementById('admin-profile-upload');
    if (progress) progress.hidden = true;
}

/** El botón de quitar sólo aparece si hay algo que quitar. */
function renderAvatarDraft() {
    const user = auth.currentUser;
    const current = _removeAvatar ? '' : (_pendingAvatarPreview || user?.photoURL || '');
    const initial = (user?.displayName || user?.email || 'λ').trim().charAt(0).toUpperCase() || 'λ';
    paintAvatar(document.getElementById('admin-profile-preview'), current, initial);
    const remove = document.getElementById('admin-profile-photo-remove');
    if (remove) remove.hidden = !current;
}

function chooseAvatar(file) {
    if (!file) return;
    const copy = profileCopy();
    if (!AVATAR_TYPES.has(file.type)) {
        setProfileMessage(copy.photoType, 'error');
        document.getElementById('admin-profile-photo').value = '';
        return;
    }
    if (!file.size || file.size > MAX_AVATAR_BYTES) {
        setProfileMessage(copy.photoSize, 'error');
        document.getElementById('admin-profile-photo').value = '';
        return;
    }
    releaseAvatarPreview();
    _pendingAvatarFile = file;
    _pendingAvatarPreview = URL.createObjectURL(file);
    _removeAvatar = false;
    setProfileMessage('');
    renderAvatarDraft();
}

function uploadAvatar(uid, file) {
    const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, '_').slice(-190) || 'avatar';
    const path = `crm/avatars/${uid}/${Date.now()}_${safeName}`;
    const progress = document.getElementById('admin-profile-upload');
    const bar = document.getElementById('admin-profile-upload-bar');
    const label = document.getElementById('admin-profile-upload-label');
    const copy = profileCopy();
    if (progress) progress.hidden = false;

    return new Promise((resolve, reject) => {
        const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type });
        task.on('state_changed', snapshot => {
            const percentage = snapshot.totalBytes
                ? Math.round(snapshot.bytesTransferred / snapshot.totalBytes * 100)
                : 0;
            if (bar) bar.style.width = `${percentage}%`;
            if (label) label.textContent = `${copy.uploading} ${percentage}%`;
        }, error => {
            if (progress) progress.hidden = true;
            reject(error);
        }, async () => {
            try {
                resolve({ url: await getDownloadURL(task.snapshot.ref), path });
            } catch (error) {
                reject(error);
            } finally {
                if (progress) progress.hidden = true;
            }
        });
    });
}

/**
 * Retira el objeto anterior de Storage. Nunca hace fallar el guardado: la foto
 * nueva ya está publicada y un archivo suelto es preferible a un perfil a medio
 * escribir. Sólo se borra lo que se subió por aquí.
 */
async function discardAvatarObject(path) {
    if (!path || !path.startsWith('crm/avatars/')) return;
    try {
        await deleteObject(ref(storage, path));
    } catch (error) {
        logger.warn('Previous avatar not removed from Storage.', error);
    }
}

function openProfileDialog() {
    const user = auth.currentUser;
    const dialog = document.getElementById('admin-profile-dialog');
    if (!user || !dialog) return;
    const name = document.getElementById('admin-profile-name');
    // El campo arranca con el nombre real, no con el respaldo que muestra la
    // barra lateral: guardar sin tocar nada no debe convertir en definitivo un
    // nombre derivado del correo.
    name.value = user.displayName || '';
    document.getElementById('admin-profile-email').value = user.email || '';
    resetAvatarDraft();
    renderAvatarDraft();
    setProfileMessage('');
    dialog.showModal();
    name.focus();
    name.select();
}

/**
 * La ruta de Storage sale de la propia URL de descarga. Firestore no la guarda
 * aparte: `firestore.rules` cierra `users/{uid}` a `displayName`, `avatarUrl`,
 * `locale`, `timeZone` y la auditoría, y no conviene abrirlo por comodidad.
 */
function storagePathFromUrl(value) {
    try {
        const url = new URL(String(value || ''));
        if (!url.hostname.endsWith('firebasestorage.googleapis.com')) return '';
        const encoded = url.pathname.split('/o/')[1];
        return encoded ? decodeURIComponent(encoded) : '';
    } catch {
        return '';
    }
}

async function saveAdminProfile(event) {
    event.preventDefault();
    const user = auth.currentUser;
    if (!user) return;
    const copy = profileCopy();
    const input = document.getElementById('admin-profile-name');
    const name = input.value.replace(/\s+/g, ' ').trim();
    if (name.length < 2) {
        setProfileMessage(copy.nameRequired, 'error');
        input.focus();
        return;
    }

    const previousPhoto = user.photoURL || '';
    const photoChanges = Boolean(_pendingAvatarFile) || (_removeAvatar && previousPhoto);
    if (name === (user.displayName || '') && !photoChanges) {
        document.getElementById('admin-profile-dialog')?.close();
        return;
    }

    const button = document.getElementById('admin-profile-save');
    const label = button.textContent;
    button.disabled = true;
    button.textContent = copy.saving;
    setProfileMessage('');
    try {
        // La foto se sube antes de tocar el perfil: si Storage falla, no queda
        // un `photoURL` apuntando a nada.
        let photoURL = previousPhoto;
        if (_pendingAvatarFile) {
            ({ url: photoURL } = await uploadAvatar(user.uid, _pendingAvatarFile));
        } else if (_removeAvatar) {
            photoURL = '';
        }

        await updateProfile(user, { displayName: name, photoURL });

        // La ficha de equipo (`users/{uid}`) sólo se puede **actualizar** desde
        // el cliente: `firestore.rules` reserva su creación al backend, que es
        // quien provisiona empleados y sincroniza claims. Si todavía no existe,
        // no es un fallo — `loadCrmUsers()` sintetiza la entrada desde Auth, así
        // que el nombre nuevo llega igual al selector de responsable.
        try {
            const teamRecord = doc(db, 'users', user.uid);
            if ((await getDoc(teamRecord)).exists()) {
                await fsUpdateDoc(teamRecord, {
                    displayName: name,
                    avatarUrl: photoURL,
                    updatedAt: serverTimestamp(),
                    updatedBy: user.uid
                });
            }
        } catch (error) {
            logger.warn('CRM team record not updated; the Auth profile is saved.', error);
        }

        // Ya con el perfil escrito: retirar el retrato viejo no puede deshacer
        // nada de lo anterior si falla.
        if (photoChanges && previousPhoto !== photoURL) {
            await discardAvatarObject(storagePathFromUrl(previousPhoto));
        }

        resetAvatarDraft();
        renderAdminIdentity(user);
        loadCrmUsers().catch(error => logger.warn('Assignee list refresh failed:', error));
        setProfileMessage(copy.saved, 'success');
        setTimeout(() => document.getElementById('admin-profile-dialog')?.close(), 900);
    } catch (error) {
        logger.error('Profile save failed:', error);
        setProfileMessage(copy.saveError, 'error');
    } finally {
        button.disabled = false;
        button.textContent = label;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initAgendaControls();
    initAgendaCalendarControls();
    initPipelineFilters();
    initUnifiedCrmControls();
    initLibraryCrmControls();
    document.getElementById('admin-profile-trigger')?.addEventListener('click', openProfileDialog);
    document.getElementById('admin-profile-form')?.addEventListener('submit', saveAdminProfile);
    document.getElementById('admin-profile-photo')?.addEventListener('change', event => {
        chooseAvatar(event.target.files?.[0]);
    });
    document.getElementById('admin-profile-photo-remove')?.addEventListener('click', () => {
        releaseAvatarPreview();
        _pendingAvatarFile = null;
        _removeAvatar = true;
        document.getElementById('admin-profile-photo').value = '';
        setProfileMessage('');
        renderAvatarDraft();
    });
    // Cerrar con Esc o con el botón descarta el borrador y libera la vista previa.
    document.getElementById('admin-profile-dialog')?.addEventListener('close', resetAvatarDraft);

    // El `#elysium-preloader` no se toca: `CSS/components.css` lo deja
    // `visibility:hidden` de serie y solo se muestra con `.is-leaving` en las
    // transiciones de navegación. La clase `is-loaded` que se añadía aquí no
    // tenía ninguna regla CSS.
    const launchDashboard = () => {
        applyTranslations();
        initDashboard();
    };

    // La misma sesión de Elysium protege el CRM. No existe un segundo login.
    onAuthStateChanged(auth, async (user) => {
        if (!await isAdminUser(user)) {
            window.location.href = 'profiles';
            return;
        }
        renderAdminIdentity(user);

        // El panel se pinta con lo que ya tiene. Ninguna de las dos cargas
        // puede retrasar la primera pantalla: la sonda de capacidades va contra
        // Cloud Run a través del Worker y, en arranque en frío, dejaba el CRM
        // en blanco hasta agotar su espera.
        updatePlatformStatus('unknown', ui().platform.checking);
        launchDashboard();
        refreshCapabilityDependentViews();

        // `loadCrmUsers` ya repinta el selector de responsable al terminar.
        loadCrmUsers();
        loadLibraryRequests({ background: true });
        loadPlatformCapabilities()
            .then(refreshCapabilityDependentViews)
            .catch(error => logger.warn('Capability refresh failed:', error));
    });

    // Mobile: the sidebar is a bottom tab bar and the hamburger expands it.
    const menuToggle = document.getElementById('admin-menu-toggle');
    const sidebar = document.getElementById('portal-sidebar');
    if (menuToggle && sidebar) {
        menuToggle.addEventListener('click', () => {
            const open = sidebar.classList.toggle('is-open');
            menuToggle.setAttribute('aria-expanded', String(open));
        });
    }

    // Language switcher, now in the sidebar footer
    document.querySelectorAll('.lang-select').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const lang = e.currentTarget.dataset.lang;
            currentLang = lang;
            persistAdminLanguage(lang);
            try { localStorage.setItem('langOverride', 'true'); } catch {}
            applyTranslations();

            // Reload current section views to apply translations to dynamic content
            const activeSection = document.querySelector('.portal-section.active')?.id;
            if (activeSection === 'overview') loadStats();
            else if (activeSection === 'clients') loadClients();
            else if (activeSection === 'licenses') loadLicenses();
            else if (activeSection === 'pipeline') loadPipeline();
            else if (activeSection === 'reports') loadReports();
            else if (activeSection === 'agenda') renderAgendaMeetings();
            else if (activeSection === 'mail') loadMailSection();
        });
    });

    document.querySelectorAll('.portal-nav-item').forEach(item => {
        item.addEventListener('click', () => navigateTo(item.dataset.target));
    });

    initPrototypeFilter();

    // "View all" links inside overview panels
    document.querySelectorAll('[data-target-nav]').forEach(link => {
        link.addEventListener('click', () => navigateTo(link.dataset.targetNav));
    });

    // Logout
    document.getElementById('logoutBtn').addEventListener('click', () => {
        signOut(auth);
    });

    // Browser Back leaves the client profile and returns to the list it came from.
    window.addEventListener('popstate', () => {
        const requested = new URLSearchParams(window.location.search).get('client');
        if (requested) openClientFromDeepLink(requested, { push: false });
        else if (document.getElementById('client-profile')?.classList.contains('active')) {
            navigateTo(_profileReturnTab, { push: false });
        }
    });
});

/**
 * Search and category filter of the Prototypes section. The capsule is the same
 * as the public portfolio's, whose logic lives in main.js, which the CRM does
 * not load.
 */
function initPrototypeFilter() {
    const cards = [...document.querySelectorAll('#prototype-grid .project-card')];
    const segments = [...document.querySelectorAll('#ios-segmented-control-proto .ios-segment')];
    const slider = document.getElementById('ios-segment-slider-proto');
    const search = document.getElementById('prototype-search');
    const searchWrapper = document.getElementById('ios-search-wrapper-proto');
    if (!cards.length || !segments.length) return;

    const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const active = () => segments.find(segment => segment.classList.contains('active')) || segments[0];

    const moveSlider = () => {
        if (!slider || !active().offsetWidth) return;
        slider.style.width = `${active().offsetWidth}px`;
        slider.style.transform = `translateX(${active().offsetLeft}px)`;
    };
    const apply = () => {
        const query = fold(search?.value.trim() || '');
        const category = active().dataset.filter;
        cards.forEach(card => {
            const matches = category === 'all' || card.dataset.category === category;
            card.style.display = matches && fold(card.textContent).includes(query) ? '' : 'none';
        });
    };

    segments.forEach(segment => segment.addEventListener('click', () => {
        segments.forEach(other => other.classList.toggle('active', other === segment));
        moveSlider();
        apply();
    }));
    search?.addEventListener('input', apply);
    searchWrapper?.querySelector('.ios-icon')?.addEventListener('click', () => {
        searchWrapper.classList.add('expanded');
        search?.focus();
    });
    search?.addEventListener('blur', () => {
        if (!search.value.trim()) searchWrapper?.classList.remove('expanded');
    });
    // The section starts hidden and its labels change with the language: the
    // slider is measured whenever the capsule gets a size.
    const control = document.getElementById('ios-segmented-control-proto');
    if (control && 'ResizeObserver' in window) new ResizeObserver(moveSlider).observe(control);
}

/**
 * Switches the CRM to one of the sidebar sections. Also the way out of the
 * client profile, which is a section without a sidebar entry.
 */
function navigateTo(target, { push = true } = {}) {
    closeClientProfile();

    document.querySelectorAll('.portal-nav-item').forEach(item => {
        const isActive = item.dataset.target === target;
        item.classList.toggle('active', isActive);
        item.setAttribute('aria-current', isActive ? 'page' : 'false');
    });

    document.querySelectorAll('.portal-section').forEach(section => {
        section.classList.toggle('active', section.id === target);
    });

    document.getElementById('portal-sidebar')?.classList.remove('is-open');
    document.getElementById('admin-menu-toggle')?.setAttribute('aria-expanded', 'false');
    document.getElementById('portal-main')?.scrollTo({ top: 0 });

    localStorage.setItem('elysium_admin_tab', target);
    const sectionLabel = document.querySelector(`[data-target="${target}"] .portal-nav-text`)?.textContent
        || (target === 'client-profile' ? ui().shell.contactProfile : target);
    const commandSection = document.getElementById('crm-command-section');
    if (commandSection) commandSection.textContent = sectionLabel;

    // Drop the ?client= deep link once the profile is left behind.
    if (push && new URLSearchParams(window.location.search).has('client')) {
        const url = new URL(window.location.href);
        url.searchParams.delete('client');
        window.history.pushState({}, '', url);
    }

    // Encadenado de verdad: antes era una serie de `if` sueltos y el `else`
    // final solo se ataba al último, de modo que salir de la agenda solo
    // invalidaba su carga si además se iba a «mail».
    switch (target) {
        case 'overview': loadStats(); break;
        case 'clients':  loadClients(); break;
        case 'pipeline': loadPipeline(); break;
        case 'licenses': loadLicenses(); break;
        case 'reports':  loadReports(); break;
        case 'mail':     loadMailSection(); break;
        case 'agenda':   loadAgenda(); break;
        case 'library':  loadLibraryRequests(); break;
        default: break;
    }
    // Cualquier destino que no sea la agenda descarta una carga en vuelo suya.
    if (target !== 'agenda') _agendaLoadVersion++;
}

function applyTranslations() {
    const t = translations[currentLang];

    document.documentElement.lang = currentLang === 'es'
        ? (isNationalAdmin ? 'es-ES' : 'es-CR')
        : currentLang === 'pt' ? 'pt-PT' : 'en-GB';

    // Todo lo que `admin.html` declara con `data-i18n`. Lo que sigue debajo es
    // sólo lo que no se puede declarar: textos que dependen del estado.
    applyStaticCopy(currentLang);

    // `admin-research.js` pinta su sección con su propio diccionario y lee el
    // idioma de `<html lang>`, que se acaba de fijar arriba.
    document.dispatchEvent(new CustomEvent('elysium:language', { detail: { language: currentLang } }));

    // Brand links back to the localized index
    document.querySelectorAll('.portal-brand').forEach(link => {
        link.href = isNationalAdmin || currentLang === 'en' ? '/' : `/${currentLang}/`;
    });

    // Segmented language switch in the sidebar footer
    document.querySelectorAll('.admin-lang-switch .lang-select').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.lang === currentLang));
    });

    // La miga de pan repite el rótulo del menú, que acaba de cambiar de idioma.
    const activeNavLabel = document.querySelector('.portal-nav-item.active .portal-nav-text')?.textContent;
    const commandSection = document.getElementById('crm-command-section');
    if (commandSection && activeNavLabel) commandSection.textContent = activeNavLabel;

    if (document.getElementById('library')?.classList.contains('active')) {
        renderLibraryProposals();
    }

    // Diálogo de perfil. Igual que la sección de correo: por id, uno a uno,
    // porque el diálogo no se vuelve a pintar al cambiar de idioma.
    const profile = t.profile || translations.en.profile;
    const profileLabels = {
        'admin-profile-eyebrow': profile.eyebrow,
        'admin-profile-dialog-title': profile.title,
        'admin-profile-name-label': profile.nameLabel,
        'admin-profile-email-label': profile.emailLabel,
        'admin-profile-hint': profile.hint,
        'admin-profile-cancel': profile.cancel,
        'admin-profile-save': profile.save,
        'admin-profile-trigger-label': profile.title,
        'admin-profile-photo-label': profile.photoLabel,
        'admin-profile-photo-hint': profile.photoHint,
        'admin-profile-photo-choose': profile.photoChoose,
        'admin-profile-photo-remove': profile.photoRemove
    };
    for (const [id, value] of Object.entries(profileLabels)) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    // Sección de correo: los textos estáticos van por id, uno a uno, porque la
    // sección no se vuelve a pintar entera al cambiar de idioma.
    const mailCopy = t.mail || translations.en.mail;
    const mailLabels = {
        'mail-title': mailCopy.title,
        'mail-desc': mailCopy.desc,
        'mail-compose-eyebrow': mailCopy.composeEyebrow,
        'mail-compose-title': mailCopy.composeTitle,
        'mail-label-from': mailCopy.labelFrom,
        'mail-label-reply': mailCopy.labelReply,
        'mail-label-to': mailCopy.labelTo,
        'mail-label-cc': mailCopy.labelCc,
        'mail-label-bcc': mailCopy.labelBcc,
        'mail-cc-toggle': mailCopy.labelCc,
        'mail-bcc-toggle': mailCopy.labelBcc,
        'mail-reply-toggle': mailCopy.labelReply,
        'mail-label-subject': mailCopy.labelSubject,
        'mail-label-body': mailCopy.labelBody,
        'mail-label-attachments': mailCopy.labelAttachments,
        'mail-body-hint': mailCopy.bodyHint,
        'mail-attachments-hint': mailCopy.attachmentsHint,
        'mail-import-text': mailCopy.importText,
        'mail-attachment-action': mailCopy.addFiles,
        'mail-send-text': mailCopy.sendText,
        'mail-secure-label': mailCopy.secureLabel,
        'mail-delivery-label': mailCopy.deliveryLabel,
        'mail-delivery-individual': mailCopy.deliveryIndividual,
        'mail-delivery-group': mailCopy.deliveryGroup,
        'mail-tab-write-label': mailCopy.tabWrite,
        'mail-tab-template-label': mailCopy.tabTemplate,
        'mail-letter-lang-label': mailCopy.letterLang,
        'mail-format-hint': mailCopy.formatHint,
        'mail-preview-eyebrow': mailCopy.previewEyebrow,
        'mail-preview-title': mailCopy.previewTitle,
        'mail-preview-empty-title': mailCopy.previewEmptyTitle,
        'mail-preview-empty-copy': mailCopy.previewEmptyCopy,
        'mail-edit-hint': mailCopy.editHint,
        'mail-confirm-eyebrow': mailCopy.confirmEyebrow,
        'mail-confirm-title': mailCopy.confirmTitle,
        'mail-confirm-copy': mailCopy.confirmCopy,
        'mail-confirm-from-label': mailCopy.confirmFrom,
        'mail-confirm-to-label': mailCopy.confirmTo,
        'mail-confirm-cc-label': mailCopy.confirmCc,
        'mail-confirm-bcc-label': mailCopy.confirmBcc,
        'mail-confirm-mode-label': mailCopy.confirmMode,
        'mail-confirm-subject-label': mailCopy.confirmSubject,
        'mail-confirm-files-label': mailCopy.confirmFiles,
        'mail-confirm-cancel': mailCopy.confirmCancel,
        'mail-confirm-send': mailCopy.confirmAction
    };
    for (const [id, value] of Object.entries(mailLabels)) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }
    applyMailTranslations();

    // Logout button has SVG + span — only update the span
    const logoutSpan = document.querySelector('#logoutBtn span');
    if (logoutSpan) logoutSpan.textContent = t.logout;

    // Home button has SVG + span and localized href
    const homeBtn = document.getElementById('homeBtn');
    if (homeBtn) {
        const homeSpan = homeBtn.querySelector('span');
        if (homeSpan) homeSpan.textContent = t.back_to_home || (currentLang === 'es' ? 'Volver al Inicio' : currentLang === 'pt' ? 'Voltar ao Início' : 'Back to Home');
        homeBtn.href = currentLang === 'es' ? './es/' : (currentLang === 'pt' ? './pt/' : './');
    }

    const licH1 = document.querySelector('#licenses h1');
    const licP  = document.querySelector('#licenses p.color-text-secondary');
    if (licH1) licH1.textContent = t.licenses_title;
    if (licP)  licP.textContent  = t.licenses_desc;

    // Update the licenses table headers
    const licenseHeaders = {
        'th-lic-code': t.table_code,
        'th-lic-client': t.table_client,
        'th-lic-plan': t.table_plan,
        'th-lic-origin': t.table_origin,
        'th-lic-status': t.table_status,
        'th-lic-renewal': t.table_renewal
    };
    Object.entries(licenseHeaders).forEach(([id, label]) => {
        const cell = document.getElementById(id);
        if (cell && label) cell.textContent = label;
    });

    applyAgendaTranslations();
}

async function initDashboard() {
    const linkedTab = new URLSearchParams(window.location.search).get('section');
    const requestedTab = linkedTab === 'tools' ? 'tools' : localStorage.getItem('elysium_admin_tab') || 'overview';
    const savedTab = document.getElementById(requestedTab) ? requestedTab : 'overview';

    // Set dashboard date
    const dateEl = document.getElementById('dashboard-date');
    if (dateEl) {
        const now = new Date();
        dateEl.innerHTML = now.toLocaleDateString(undefined, {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });
    }

    // Restore saved tab visually
    document.querySelectorAll('.portal-nav-item').forEach(item => {
        const isActive = item.dataset.target === savedTab;
        item.classList.toggle('active', isActive);
        item.setAttribute('aria-current', isActive ? 'page' : 'false');
    });

    document.querySelectorAll('.portal-section').forEach(section => {
        section.classList.toggle('active', section.id === savedTab);
    });
    const savedLabel = document.querySelector(`[data-target="${savedTab}"] .portal-nav-text`)?.textContent || 'Dashboard';
    const commandSection = document.getElementById('crm-command-section');
    if (commandSection) commandSection.textContent = savedLabel;
    _profileReturnTab = savedTab === 'client-profile' ? 'clients' : savedTab;

    // Load content for the active tab
    if (savedTab === 'overview')  loadStats();
    if (savedTab === 'clients')   loadClients();
    if (savedTab === 'pipeline')  loadPipeline();
    if (savedTab === 'licenses')  loadLicenses();
    if (savedTab === 'reports')   loadReports();
    if (savedTab === 'agenda')    loadAgenda();
    if (savedTab === 'mail')      loadMailSection();

    // Deep link used when returning from a guided onboarding session
    const requestedClient = new URLSearchParams(window.location.search).get('client');
    if (requestedClient) openClientFromDeepLink(requestedClient, { push: false });
}

/** Opens a client profile straight from /admin?client=<uid>. */
async function openClientFromDeepLink(userId, options = {}) {
    try {
        const cached = _allClients.find(client => client.id === userId);
        if (cached) {
            showClientDetail(userId, cached, null, null, options);
            return;
        }
        const memberSnap = await getDoc(doc(db, 'members', userId));
        if (memberSnap.exists()) {
            showClientDetail(userId, { id: userId, ...memberSnap.data(), _sourceCollection: 'members' }, null, null, options);
            return;
        }
        const prospectSnap = await getDoc(doc(db, 'prospects', userId));
        if (prospectSnap.exists()) {
            showClientDetail(userId, { id: userId, ...prospectSnap.data(), role: 'prospect', _sourceCollection: 'prospects' }, null, null, options);
            return;
        }
        const contactSnap = await getDoc(doc(db, 'contacts', userId));
        if (contactSnap.exists()) {
            const cData = contactSnap.data();
            const name = cData.displayName || cData.fullName || cData.name
                || [cData.firstName, cData.lastName].filter(Boolean).join(' ')
                || cData.email || 'Contact';
            showClientDetail(userId, { id: userId, name, displayName: name, ...cData, _sourceCollection: 'contacts' }, null, null, options);
        }
    } catch (error) {
        logger.error('Could not open the requested client:', error);
    }
}

async function loadStats() {
    const statsContainer = document.getElementById('stats-overview');
    const operationsContainer = document.getElementById('stats-operations');
    statsContainer.innerHTML = '<div class="premium-loader"></div>';
    if (operationsContainer) operationsContainer.innerHTML = '<div class="premium-loader"></div>';
    const t = translations[currentLang];

    try {
        await Promise.all([loadUnifiedContactData(), loadOpportunityData()]);
        reportContactTruncation();

        // `members` llega ya descargada por `loadUnifiedContactData`. Antes se
        // pedía aquí una segunda vez, entera y sin tope, para lo mismo.
        const partnerDocs = _memberRecords.filter(member => (
            member.role !== 'admin' && member.role !== 'root' && member.email !== SUPER_ADMIN_EMAIL
        ));

        const totalPartners     = partnerDocs.length;
        const completedOB       = partnerDocs.filter(member => member.onboardingCompleted).length;
        const onboardingRate    = totalPartners > 0 ? Math.round((completedOB / totalPartners) * 100) : 0;
        const totalProjects     = partnerDocs.reduce((count, member) => {
            const projects = Array.isArray(member.projects) ? member.projects : [];
            return count + (projects.length ? projects.length : member.projectUrl || member.projectStage ? 1 : 0);
        }, 0);
        const activeProjects    = partnerDocs.reduce((count, member) => {
            const projects = Array.isArray(member.projects) ? member.projects : [];
            return count + (projects.length
                ? projects.filter(project => project?.projectUrl).length
                : member.projectUrl ? 1 : 0);
        }, 0);
        const subscribedPartners = partnerDocs.filter(member => member.subscription?.licenseCode);
        const totalLicenses      = subscribedPartners.length;
        const activeLicenses     = subscribedPartners.filter(member => subscriptionStatus(member.subscription) === 'active').length;
        const licenseHealth      = totalLicenses > 0 ? Math.round((activeLicenses / totalLicenses) * 100) : 0;
        const totalContacts      = _allClients.length;
        const openOpportunities  = _opportunities.filter(item => !['won', 'lost'].includes(item.stage));

        // ── MRR & Recurring Revenue from active members and payment ledger ─────
        const mrrTotals = {};
        const subscriberSet = new Set();

        partnerDocs.forEach(member => {
            const sub = member.subscription;
            const fin = member.financials;
            const isSubActive = sub && subscriptionStatus(sub) === 'active';
            let monthlyAmount = 0;
            let currency = fin?.currency || sub?.currency || member.preferredCurrency || 'EUR';

            if (fin && Number(fin.maintenanceFee) > 0) {
                monthlyAmount = Number(fin.maintenanceFee);
                currency = fin.currency || currency;
            } else if (isSubActive && Number(sub?.amount) > 0) {
                monthlyAmount = (sub.billingCycle === 'annual' || sub.contractUnit === 'years')
                    ? Number(sub.amount) / 12
                    : Number(sub.amount);
                currency = sub.currency || currency;
            }

            if (monthlyAmount > 0) {
                mrrTotals[currency] = (mrrTotals[currency] || 0) + monthlyAmount;
                subscriberSet.add(member.id);
            }
        });

        let recentPayments = [];
        try {
            const sinceDate = new Date();
            sinceDate.setMonth(sinceDate.getMonth() - 11);
            sinceDate.setDate(1);
            sinceDate.setHours(0, 0, 0, 0);
            const paySnap = await getDocs(query(
                collection(db, 'subscription_payments'),
                where('paymentDate', '>=', sinceDate)
            ));
            recentPayments = paySnap.docs.map(item => ({ id: item.id, ...item.data() }));

            // For subscribed partners without explicit maintenance fee on the user doc,
            // query their most recent recorded payment to extract their monthly recurring fee.
            partnerDocs.forEach(member => {
                if (subscriberSet.has(member.id)) return;
                const sub = member.subscription;
                const isSubActive = sub && subscriptionStatus(sub) === 'active';
                if (!isSubActive) return;

                const memberPayments = recentPayments
                    .filter(p => p.userId === member.id && Number(p.amount) > 0)
                    .sort((a, b) => (adminTimestampMillis(b.paymentDate) || 0) - (adminTimestampMillis(a.paymentDate) || 0));

                if (memberPayments.length > 0) {
                    const latest = memberPayments[0];
                    const unit = latest.contractUnit || (latest.billingCycle === 'annual' ? 'years' : 'months');
                    const length = Number(latest.contractLength) || 1;
                    const totalMonths = unit === 'years' ? length * 12 : length;
                    const monthlyAmount = Number(latest.amount) / Math.max(1, totalMonths);
                    const currency = latest.currency || member.preferredCurrency || 'EUR';
                    mrrTotals[currency] = (mrrTotals[currency] || 0) + monthlyAmount;
                    subscriberSet.add(member.id);
                }
            });
        } catch (payError) {
            logger.warn('Payment ledger for MRR check unavailable:', payError);
        }

        // Proyección anualizada (ARR): MRR x 12
        const arrTotals = {};
        Object.entries(mrrTotals).forEach(([cur, val]) => {
            arrTotals[cur] = Math.round(val * 12);
        });

        // Leads y Prospectos de demos
        const leadsAndProspects = _allClients.filter(c => ['lead', 'prospect'].includes(c.lifecycle) || c._sourceCollection === 'prospects');
        const clientContactsCount = _allClients.filter(c => c.lifecycle === 'client').length;
        const totalProspectsCount = leadsAndProspects.length;
        const totalTracked = clientContactsCount + totalProspectsCount;
        const demoConversionRate = totalTracked > 0 ? Math.round((clientContactsCount / totalTracked) * 100) : 0;

        // Leads nuevos del periodo: contactos entrados en la ventana activa del
        // panel, que es la misma que gobierna el módulo de informes.
        const periodStart      = Date.now() - _reportDays * 86400000;
        const newLeads         = _allClients.filter(contact => {
            const created = crmDate(contact.createdAt);
            return created ? created.getTime() >= periodStart : false;
        });
        const newLeadsWon      = newLeads.filter(contact => contact.lifecycle === 'client').length;

        // Update sidebar counts
        const sidebarPartners  = document.getElementById('sidebar-clients-count');
        const sidebarPipeline  = document.getElementById('sidebar-pipeline-count');
        if (sidebarPartners)  sidebarPartners.textContent  = totalContacts;
        if (sidebarPipeline)  sidebarPipeline.textContent  = openOpportunities.length;

        logger.log(`Stats — partners: ${totalPartners}, OB rate: ${onboardingRate}%, active: ${activeProjects}`);

        // ── KPI card builder ────────────────────────────────────────────
        const kpiCard = ({ id, value, label, sub, colorClass, iconSvg, progress, progressLabel, progressFillClass, trend, trendClass }) => `
            <div class="kpi-card ${esc(colorClass)}">
                <div class="kpi-card-top">
                    <div class="kpi-icon icon-${esc(String(colorClass || '').replace('kpi-', ''))}">
                        ${iconSvg}
                    </div>
                    <span class="kpi-trend ${esc(trendClass)}">${esc(trend)}</span>
                </div>
                <div class="kpi-value">${esc(value)}</div>
                <div class="kpi-label">${esc(label)}</div>
                <div class="kpi-progress-bar"><div class="kpi-progress-fill fill-${esc(String(colorClass || '').replace('kpi-', ''))}" id="kpi-fill-${esc(id)}" style="width:0"></div></div>
                <div class="kpi-progress-label"><span>${esc(sub)}</span><span>${esc(progressLabel)}</span></div>
            </div>`;

        const kpi = ui().kpi;
        statsContainer.className = 'kpi-grid';
        statsContainer.innerHTML =
            kpiCard({
                id: 'contacts', value: totalContacts, label: kpi.contactsLabel,
                sub: kpi.contactsSub(totalProspectsCount),
                progressLabel: kpi.contactsProgress(clientContactsCount),
                colorClass: 'kpi-blue', trendClass: 'trend-neutral', trend: kpi.contactsTrend,
                iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/></svg>`
            }) +
            kpiCard({
                id: 'mrr-value', value: formatRevenue(mrrTotals), label: kpi.mrrLabel,
                sub: kpi.mrrSub(activeLicenses), progressLabel: kpi.mrrProgress(licenseHealth),
                colorClass: 'kpi-gold', trendClass: 'trend-up', trend: kpi.mrrTrend,
                iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8M12 6v12"/></svg>`
            }) +
            kpiCard({
                id: 'leads', value: newLeads.length, label: kpi.leadsLabel(_reportDays),
                sub: kpi.leadsSub(newLeadsWon),
                progressLabel: kpi.leadsProgress(newLeads.length ? Math.round((newLeadsWon / newLeads.length) * 100) : 0),
                colorClass: 'kpi-blue', trendClass: newLeads.length ? 'trend-up' : 'trend-neutral',
                trend: newLeads.length ? `+${newLeads.length}` : kpi.leadsNone,
                iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>`
            }) +
            kpiCard({
                id: 'conversion', value: `${demoConversionRate}%`, label: kpi.conversionLabel,
                sub: kpi.conversionSub(clientContactsCount), progressLabel: kpi.conversionProgress(totalProspectsCount),
                colorClass: 'kpi-green', trendClass: demoConversionRate >= 40 ? 'trend-up' : 'trend-neutral',
                trend: totalTracked ? kpi.conversionTrend : kpi.conversionNone,
                iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>`
            }) +
            kpiCard({
                id: 'projection', value: formatRevenue(arrTotals), label: kpi.projectionLabel,
                sub: kpi.projectionSub, progressLabel: kpi.projectionProgress,
                colorClass: 'kpi-green', trendClass: 'trend-neutral', trend: kpi.projectionTrend,
                iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-7"/></svg>`
            });

        if (operationsContainer) operationsContainer.innerHTML =
            kpiCard({
                id: 'partners', value: totalPartners, label: kpi.partnersLabel,
                sub: kpi.partnersSub(completedOB), progressLabel: `${onboardingRate}%`,
                colorClass: 'kpi-blue', trendClass: 'trend-neutral', trend: kpi.partnersTrend,
                iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`
            }) +
            kpiCard({
                id: 'rate', value: `${onboardingRate}%`, label: kpi.rateLabel,
                sub: kpi.rateSub(completedOB, totalPartners), progressLabel: kpi.rateProgress(completedOB),
                colorClass: 'kpi-green', trendClass: onboardingRate >= 80 ? 'trend-up' : 'trend-neutral',
                trend: onboardingRate >= 80 ? kpi.rateHigh : kpi.rateMid,
                iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`
            }) +
            kpiCard({
                id: 'active', value: activeProjects, label: kpi.activeLabel,
                sub: kpi.activeSub(Math.max(0, totalProjects - activeProjects)), progressLabel: `${totalProjects > 0 ? Math.round((activeProjects/totalProjects)*100) : 0}%`,
                colorClass: 'kpi-gold', trendClass: 'trend-neutral', trend: kpi.activeTrend,
                iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`
            }) +
            kpiCard({
                id: 'licenses', value: activeLicenses, label: kpi.licensesLabel,
                sub: kpi.licensesSub(totalLicenses), progressLabel: kpi.licensesProgress(licenseHealth),
                colorClass: licenseHealth >= 80 ? 'kpi-green' : 'kpi-blue',
                trendClass: 'trend-neutral',
                trend: totalLicenses ? kpi.licensesTrend(licenseHealth) : kpi.licensesNone,
                iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`
            });

        // Animate progress bars after render.
        animateProgress(document.getElementById('kpi-fill-contacts'), totalContacts ? Math.min(100, Math.round((clientContactsCount / totalContacts) * 100)) : 0);
        animateProgress(document.getElementById('kpi-fill-mrr-value'), licenseHealth || (totalPartners ? Math.round((activeLicenses / totalPartners) * 100) : 0));
        animateProgress(document.getElementById('kpi-fill-leads'),
            newLeads.length ? Math.min(100, Math.round((newLeadsWon / newLeads.length) * 100)) : 0);
        animateProgress(document.getElementById('kpi-fill-conversion'), demoConversionRate);
        animateProgress(document.getElementById('kpi-fill-projection'), licenseHealth || 100);
        animateProgress(document.getElementById('kpi-fill-partners'), onboardingRate);
        animateProgress(document.getElementById('kpi-fill-rate'),     onboardingRate);
        animateProgress(document.getElementById('kpi-fill-active'),   totalProjects > 0 ? (activeProjects / totalProjects) * 100 : 0);
        animateProgress(document.getElementById('kpi-fill-licenses'), licenseHealth);

        // El resumen del día necesita la agenda. Si aún no se ha visitado la
        // sección, se pide una ventana corta (hoy + 7 días) en vez del año
        // entero que carga `loadAgenda()`.
        ensureBriefingAgenda().then(renderDailyBriefing);

        // Load supplementary panels
        loadRecentActivity();
        loadPipelineSnapshot();
        renderGlobalRevenueChart(recentPayments).catch(error => logger.warn('Global revenue chart failed:', error));
        renderCommercialPerformanceChart().catch(error => logger.warn('Commercial performance chart failed:', error));

    } catch (error) {
        logger.error('Error loading stats:', error);
        if (operationsContainer) operationsContainer.innerHTML = '';
        statsContainer.innerHTML = `
            <div class="portal-state portal-error" style="grid-column: 1 / -1;">
                <div class="portal-state-title">${esc(t.error_stats)}</div>
                <div class="portal-state-description">${esc(error.message)}</div>
            </div>`;
    }
}

// ── RECENT ACTIVITY FEED ─────────────────────────────────────────────────────
const FEED_ICONS = {
    user:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    monitor: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
    slash:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>`,
    check:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>`,
    file:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`
};

/** Humanize a pipeline stage key: 'first_contact' → 'first contact' */
const stageName = s => String(s || '—').replace(/_/g, ' ');

// Cómo se pinta cada tipo de evento. Sólo el punto y el icono: el rótulo y el
// subtítulo salen de `ADMIN_COPY.feed`, que sí cambia con el idioma. Estaban
// aquí en inglés, así que la actividad reciente y la cronología de la ficha se
// quedaban en inglés incluso con el panel en español.
const ACTIVITY_PRESENTATION = {
    member_registered:     { dot: 'feed-dot-join',    icon: 'user' },
    onboarding_completed:  { dot: 'feed-dot-onboard', icon: 'check' },
    stage_changed:         { dot: 'feed-dot-project', icon: 'check' },
    project_url_set:       { dot: 'feed-dot-project', icon: 'monitor' },
    financials_updated:    { dot: 'feed-dot-project', icon: 'file' },
    report_added:          { dot: 'feed-dot-project', icon: 'file' },
    report_removed:        { dot: 'feed-dot-suspend', icon: 'file' },
    meeting_scheduled:     { dot: 'feed-dot-project', icon: 'check' },
    meeting_created:       { dot: 'feed-dot-project', icon: 'check' },
    meeting_updated:       { dot: 'feed-dot-project', icon: 'check' },
    meeting_cancelled:     { dot: 'feed-dot-suspend', icon: 'slash' },
    note_added:            { dot: 'feed-dot-project', icon: 'file' },
    subscription_assigned: { dot: 'feed-dot-onboard', icon: 'file' },
    subscription_updated:  { dot: 'feed-dot-project', icon: 'file' },
    subscription_payment_received: { dot: 'feed-dot-onboard', icon: 'check' },
    subscription_payment_failed:   { dot: 'feed-dot-suspend', icon: 'slash' },
    subscription_canceled: { dot: 'feed-dot-suspend', icon: 'slash' },
    prospect_promoted:     { dot: 'feed-dot-join',    icon: 'user' },
    notes_updated:         { dot: 'feed-dot-project', icon: 'file' },
    account_suspended:     { dot: 'feed-dot-suspend', icon: 'slash' },
    account_reactivated:   { dot: 'feed-dot-onboard', icon: 'check' }
};

/** Punto e icono del evento, con un aspecto neutro para los tipos futuros. */
function activityPresentation(type) {
    return ACTIVITY_PRESENTATION[type] || { dot: 'feed-dot-project', icon: 'file' };
}

/** Rótulo del evento en el idioma activo; si no se conoce, el tipo en crudo. */
function activityLabel(type, fallback = '') {
    if (type.startsWith('tools_license_')) return toolsActivityLabel(type);
    return ui().feed.labels[type] || fallback || String(type || '').replaceAll('_', ' ');
}

function toolsActivityLabel(type) {
    const names = {
        en: { requested: 'Free Tools license requested', approve: 'Tools license approved', reject: 'Tools request rejected', suspend: 'Tools license suspended', reactivate: 'Tools license reactivated' },
        es: { requested: 'Solicitud de licencia gratuita de Tools', approve: 'Licencia de Tools aprobada', reject: 'Solicitud de Tools rechazada', suspend: 'Licencia de Tools suspendida', reactivate: 'Licencia de Tools reactivada' },
        pt: { requested: 'Pedido de licença gratuita de Tools', approve: 'Licença de Tools aprovada', reject: 'Pedido de Tools rejeitado', suspend: 'Licença de Tools suspensa', reactivate: 'Licença de Tools reativada' }
    };
    return (names[currentLang] || names.en)[type.slice('tools_license_'.length)] || 'Elysium Tools';
}

/**
 * Subtítulo del evento. Los que llevan datos dentro —la etapa, el título del
 * documento, el plan— se componen aquí con las piezas del diccionario en vez de
 * interpolarse en inglés dentro de la tabla.
 */
function activitySubtitle(type, payload = {}, fallback = '') {
    if (type.startsWith('tools_license_')) return toolsActivityLabel(type);
    const subs = ui().feed.subs;
    const kind = payload.type === 'call' ? ui().briefing.call : ui().briefing.meeting;
    switch (type) {
        case 'stage_changed':   return subs.stageFlow(stageName(payload.fromStage), stageName(payload.toStage));
        case 'report_added':    return subs.reportAdded(payload.title);
        case 'report_removed':  return subs.reportRemoved(payload.title);
        case 'meeting_scheduled': return subs.meetingScheduled(payload.title);
        case 'meeting_created': return subs.activityScheduled(kind, payload.title);
        case 'meeting_updated': return subs.activityUpdated(kind, payload.title);
        case 'meeting_cancelled': return subs.meetingCancelled(payload.title);
        case 'subscription_assigned': return subs.subscriptionAssigned(payload.planType);
        case 'subscription_updated':  return subs.subscriptionStatus(payload.status || subs.subscriptionUpdatedFallback);
        case 'subscription_payment_received': return subs.licenseRenewed(payload.planType);
        case 'prospect_promoted': return subs.prospectConverted(payload.prospectName);
        default: return subs[type] || fallback || String(type || '').replaceAll('_', ' ');
    }
}

async function loadRecentActivity() {
    const container = document.getElementById('activity-feed-container');
    if (!container) return;

    try {
        // ── Real events from the append-only activity log ──
        let logged = [];
        try {
            const snap = await getDocs(query(collection(db, 'activities'), orderBy('createdAt', 'desc'), limit(15)));
            logged = snap.docs.map(d => d.data());
        } catch (err) {
            logger.warn('Activity log unavailable, falling back to derived feed:', err);
        }

        const feed = ui().feed;
        const events = logged.map(a => {
            const pres = activityPresentation(a.type);
            const contactId = a.contactId || a.memberId || a.entityId || a.payload?.contactId || null;
            return {
                ts: a.occurredAt || a.createdAt,
                title: a.contactName || a.memberName || a.summary || feed.fallbackTitle,
                sub: activitySubtitle(a.type, a.payload || {}, a.summary || a.body || ''),
                dotClass: pres.dot,
                icon: FEED_ICONS[pres.icon],
                contactId
            };
        });

        // ── Legacy derived events (history predating the activity log) ──
        // Skipped for members whose equivalent event already exists in the log.
        const idsWith = type => new Set(logged.filter(a => a.type === type).map(a => a.memberId));
        const loggedJoin    = idsWith('member_registered');
        const loggedUrl     = idsWith('project_url_set');
        const loggedSuspend = idsWith('account_suspended');

        _allClients.filter(c => c._sourceCollection === 'members').forEach(c => {
            if (c.createdAt && !loggedJoin.has(c.id)) {
                events.push({
                    ts: c.createdAt,
                    title: c.name || feed.unknown,
                    sub: feed.joinedAsPartner(c.company),
                    dotClass: 'feed-dot-join', icon: FEED_ICONS.user, contactId: c.id
                });
            }
            if (c.projectUrl && !loggedUrl.has(c.id)) {
                events.push({
                    ts: c.createdAt, // proxy date — no real timestamp pre-ledger
                    title: c.name || feed.unknown,
                    sub: feed.subs.project_url_set,
                    dotClass: 'feed-dot-project', icon: FEED_ICONS.monitor, contactId: c.id
                });
            }
            if (c.isDeactivated && !loggedSuspend.has(c.id)) {
                events.push({
                    ts: c.createdAt, // proxy date — no real timestamp pre-ledger
                    title: c.name || feed.unknown,
                    sub: feed.subs.account_suspended,
                    dotClass: 'feed-dot-suspend', icon: FEED_ICONS.slash, contactId: c.id
                });
            }
        });

        // Sort by timestamp desc, take top 7
        events.sort((a, b) => (b.ts?.seconds ?? 0) - (a.ts?.seconds ?? 0));
        const top = events.slice(0, 7);

        if (top.length === 0) {
            container.innerHTML = `<p style="font-size:0.82rem;opacity:0.4;text-align:center;padding:1rem 0;">${esc(ui().overview.noRecentActivity)}</p>`;
            return;
        }

        container.innerHTML = `<div class="feed-list">${top.map(ev => `
            <div class="feed-item" ${ev.contactId ? 'style="cursor:pointer;"' : ''} data-contact-id="${esc(ev.contactId || '')}">
                <div class="feed-item-dot ${ev.dotClass}">${ev.icon}</div>
                <div class="feed-item-body">
                    <div class="feed-item-title">${esc(ev.title)}</div>
                    <div class="feed-item-sub">${esc(ev.sub)}</div>
                </div>
                <div class="feed-item-time">${timeAgo(ev.ts)}</div>
            </div>`).join('')}</div>`;

        // El feed abre directamente el perfil completo del contacto
        container.querySelectorAll('.feed-item').forEach(item => {
            item.addEventListener('click', () => {
                const contact = findUnifiedContactById(item.dataset.contactId);
                if (contact) {
                    showClientDetail(contact.id, contact);
                } else if (item.dataset.contactId) {
                    openClientFromDeepLink(item.dataset.contactId);
                }
            });
        });

    } catch (error) {
        logger.error('loadRecentActivity:', error);
    }
}

// ── CLIENT TIMELINE (Vista 360, inside detail panel) ────────────────────────
async function loadClientTimeline(userId, member, renderVersion = _detailRenderVersion) {
    const container = document.getElementById('client-timeline-container');
    if (!container) return;
    const isCurrent = () => renderVersion === _detailRenderVersion
        && document.getElementById('client-timeline-container') === container;

    let acts = [];
    try {
        // El historial previo usa memberId y el CRM unificado usa contactId.
        // Ambos se leen y deduplican para que la ficha operativa y la 360º
        // compartan exactamente el mismo registro de actividad.
        const results = await Promise.allSettled([
            getDocs(query(collection(db, 'activities'), where('memberId', '==', userId), limit(100))),
            getDocs(query(collection(db, 'activities'), where('contactId', '==', userId), limit(100)))
        ]);
        if (!isCurrent()) return;
        const byId = new Map();
        results.forEach(result => {
            if (result.status !== 'fulfilled') return;
            result.value.docs.forEach(item => byId.set(item.id, { id: item.id, ...item.data() }));
        });
        acts = [...byId.values()];
        acts.sort((a, b) => (
            (crmDate(b.occurredAt || b.createdAt)?.getTime() || 0)
            - (crmDate(a.occurredAt || a.createdAt)?.getTime() || 0)
        ));
    } catch (err) {
        if (!isCurrent()) return;
        logger.warn('Client timeline unavailable:', err);
        container.innerHTML = `<p class="timeline-empty">${esc(ui().feed.timelineUnavailable)}</p>`;
        return;
    }

    const fmtFull = ts => crmDate(ts)?.toLocaleDateString(undefined, {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }) || '';

    const arrowSvg = `<svg class="tl-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;

    const feed = ui().feed;
    const items = acts.map(a => {
        const pres = activityPresentation(a.type);
        const p = a.payload || {};
        const occurredAt = a.occurredAt || a.createdAt;
        const detail = a.type === 'stage_changed'
            ? `<span class="tl-stage-flow">
                   <span class="tl-stage-pill">${esc(stageName(p.fromStage))}</span>${arrowSvg}
                   <span class="tl-stage-pill tl-stage-pill-active">${esc(stageName(p.toStage))}</span>
               </span>`
            : `<span class="tl-desc">${esc(activitySubtitle(a.type, p, a.body || ''))}</span>`;

        return `
            <div class="tl-item">
                <div class="tl-node ${pres.dot}">${FEED_ICONS[pres.icon]}</div>
                <div class="tl-card">
                    <div class="tl-card-head">
                        <span class="tl-label">${esc(activityLabel(a.type, a.summary))}</span>
                        <span class="tl-time">${timeAgo(occurredAt)}</span>
                    </div>
                    ${detail}
                    <div class="tl-meta">
                        <span class="tl-actor ${a.actorRole === 'admin' ? 'tl-actor-admin' : 'tl-actor-member'}">${esc(a.actorRole === 'admin' ? feed.actorAdmin : feed.actorClient)}</span>
                        <span class="tl-date">${esc(fmtFull(occurredAt))}</span>
                    </div>
                </div>
            </div>`;
    });

    // Genesis node — account creation predating the activity ledger
    if (member?.createdAt && !acts.some(a => a.type === 'member_registered')) {
        items.push(`
            <div class="tl-item">
                <div class="tl-node feed-dot-join">${FEED_ICONS.user}</div>
                <div class="tl-card">
                    <div class="tl-card-head">
                        <span class="tl-label">${esc(member.role === 'prospect' ? feed.requestReceived : feed.accountCreated)}</span>
                        <span class="tl-time">${timeAgo(member.createdAt)}</span>
                    </div>
                    <span class="tl-desc">${esc(member.company ? feed.memberOf(member.company) : feed.memberSince)}</span>
                    <div class="tl-meta">
                        <span class="tl-actor tl-actor-member">${esc(feed.actorClient)}</span>
                        <span class="tl-date">${esc(fmtFull(member.createdAt))}</span>
                    </div>
                </div>
            </div>`);
    }

    if (!isCurrent()) return;
    container.innerHTML = items.length === 0
        ? `<p class="timeline-empty">${esc(feed.timelineEmpty)}</p>`
        : `<div class="tl">${items.join('')}</div>`;
}

// ── PIPELINE SNAPSHOT (overview panel mini-version) ──────────────────────────
function loadPipelineSnapshot() {
    const container = document.getElementById('pipeline-snapshot-container');
    if (!container) return;
    const stages = Object.fromEntries(Object.keys(OPPORTUNITY_STAGES).map(key => [key, 0]));
    _opportunities.forEach(opportunity => {
        if (stages[opportunity.stage] !== undefined) stages[opportunity.stage] += 1;
    });
    const total = Math.max(1, _opportunities.length);
    const rows = Object.entries(OPPORTUNITY_STAGES).map(([key, value]) => ({
        key, label: ui().pipeline.stages[key] || value.label, cls: `stage-${key}`
    }));

    container.innerHTML = `<div class="pipeline-snapshot">${rows.map((r, i) => `
        <div class="pipeline-snapshot-row ${r.cls}">
            <div class="pipeline-snapshot-label">${r.label}</div>
            <div class="pipeline-snapshot-bar"><div class="pipeline-snapshot-fill" id="ps-fill-${i}" style="width:0"></div></div>
            <div class="pipeline-snapshot-count">${stages[r.key]}</div>
        </div>`).join('')}</div>`;

    rows.forEach((r, i) => {
        animateProgress(document.getElementById(`ps-fill-${i}`), (stages[r.key] / total) * 100);
    });
}

// ── FULL PIPELINE KANBAN ──────────────────────────────────────────────────────
async function loadPipeline() {
    document.querySelectorAll('[data-pipeline-mode]').forEach(button => {
        button.classList.toggle('is-active', button.dataset.pipelineMode === _pipelineMode);
    });
    const createButton = document.getElementById('create-opportunity-btn');
    if (createButton) createButton.hidden = _pipelineMode !== 'commercial';
    if (_pipelineMode === 'delivery') return loadDeliveryPipeline();
    return loadCommercialPipeline();
}

async function loadOpportunityData({ force = false } = {}) {
    if (!force && _opportunitiesLoadedAt && Date.now() - _opportunitiesLoadedAt < CRM_CACHE_MS) return _opportunities;
    if (_opportunitiesInFlight) return _opportunitiesInFlight;
    _opportunitiesInFlight = fetchOpportunityData().finally(() => { _opportunitiesInFlight = null; });
    return _opportunitiesInFlight;
}

/** Invalida el pipeline tras una escritura. */
function invalidateOpportunityCache() {
    _opportunitiesLoadedAt = 0;
}

async function fetchOpportunityData() {
    const snap = await getDocs(query(
        collection(db, 'opportunities'),
        where('tenantId', '==', CRM_TENANT_ID),
        limit(1000)
    ));
    _opportunities = snap.docs
        .map(item => {
            const data = item.data();
            return {
                id: item.id,
                ...data,
                amount: Number.isInteger(data.amountMinor) ? data.amountMinor / 100 : Number(data.amount) || 0,
                company: data.companyName || data.company || '',
                createdAt: data.createdAt,
                updatedAt: data.updatedAt
            };
        })
        .filter(item => item.archived !== true);
    _opportunitiesLoadedAt = Date.now();
    return _opportunities;
}

function formatOpportunityValue(opportunity) {
    const currency = opportunity.currency || 'EUR';
    try {
        return new Intl.NumberFormat(currentLang === 'es' ? 'es-ES' : currentLang === 'pt' ? 'pt-PT' : 'en-GB', {
            style: 'currency', currency, maximumFractionDigits: 0
        }).format(opportunity.amount || 0);
    } catch {
        return `${opportunity.amount || 0} ${currency}`;
    }
}

/**
 * Segmentación del tablero. Vive en memoria porque `loadOpportunityData()` ya
 * trae la cartera entera: filtrar en Firestore obligaría a un índice compuesto
 * por cada combinación y a una lectura por cambio de filtro.
 */
const _pipelineFilters = { ownerId: '', createdDays: 0, urgency: '', search: '' };

/* ── Resumen diario ──────────────────────────────────────────────────────
   Lo accionable de hoy, separado de los KPI: un indicador describe el
   trimestre, esto dice qué hay que atender antes de esta noche.
   ─────────────────────────────────────────────────────────────────────── */

const BRIEFING_STALE_DAYS = 14;

/** Inicio y fin del día local del administrador, en milisegundos. */
function todayBounds() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start: start.getTime(), end: end.getTime() };
}

function briefingCard({ id, count, label, hint, tone, items, targetNav }) {
    const list = items.length
        ? `<ul class="crm-briefing-list">${items.map(item => (
            `<li><strong>${esc(item.title)}</strong><span>${esc(item.meta)}</span></li>`
        )).join('')}</ul>`
        : `<p class="crm-briefing-empty">${esc(hint)}</p>`;
    return `
        <article class="crm-briefing-card is-${esc(tone)}" data-briefing="${esc(id)}">
            <header>
                <span class="crm-briefing-count">${count}</span>
                <h3>${esc(label)}</h3>
            </header>
            ${list}
            ${targetNav ? `<button type="button" class="crm-text-action" data-target-nav="${esc(targetNav)}">${esc(ui().briefing.open)}</button>` : ''}
        </article>`;
}

/**
 * Garantiza que el resumen tenga citas que enseñar sin cargar la agenda
 * completa. Si el administrador ya visitó la sección, `_agendaMeetings` está
 * poblado y no se pide nada.
 */
async function ensureBriefingAgenda() {
    if (_agendaMeetings.length) return _agendaMeetings;
    const { start } = todayBounds();
    try {
        const from = new Date(start).toISOString();
        const to = new Date(start + 8 * 86400000).toISOString();
        const result = await platformRequest(
            `/api/meetings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
            { method: 'GET' }
        );
        _agendaMeetings = (result.meetings || []).map(item => normalizeMeeting(item, item.id));
    } catch (error) {
        // El resumen es informativo: si la plataforma no responde se pintan las
        // otras tres tarjetas en vez de dejar el panel entero en un error.
        logger.warn('Daily briefing could not load the agenda.', error);
    }
    return _agendaMeetings;
}

/**
 * Pinta el resumen del día. No dispara lecturas propias: reutiliza la cartera
 * y el directorio que el panel ya tiene en memoria, y la agenda sólo si está
 * cargada. Un panel de inicio que abre cuatro consultas más es un panel que
 * tarda en aparecer.
 */
function renderDailyBriefing() {
    const container = document.getElementById('crm-daily-briefing');
    if (!container) return;
    const { start, end } = todayBounds();
    const weekEnd = start + 7 * 86400000;

    const todayMeetings = _agendaMeetings
        .filter(meeting => meeting.status !== 'cancelled')
        .filter(meeting => {
            const at = meetingStartMillis(meeting);
            return at >= start && at < end;
        })
        .sort((a, b) => meetingStartMillis(a) - meetingStartMillis(b));

    const upcomingWeek = _agendaMeetings
        .filter(meeting => meeting.status !== 'cancelled')
        .filter(meeting => {
            const at = meetingStartMillis(meeting);
            return at >= end && at < weekEnd;
        })
        .sort((a, b) => meetingStartMillis(a) - meetingStartMillis(b));

    const overdue = _opportunities
        .filter(item => !['won', 'lost'].includes(item.stage) && opportunityUrgency(item) === 'overdue')
        .sort((a, b) => (crmDate(a.expectedCloseAt)?.getTime() || 0) - (crmDate(b.expectedCloseAt)?.getTime() || 0));

    // Leads sin movimiento: el seguimiento que se está perdiendo ahora mismo.
    const staleBefore = Date.now() - BRIEFING_STALE_DAYS * 86400000;
    const stale = _allClients
        .filter(contact => contact.lifecycle === 'lead')
        .filter(contact => {
            const touched = crmDate(contact.updatedAt || contact.createdAt);
            return touched ? touched.getTime() < staleBefore : false;
        })
        .sort((a, b) => (crmDate(a.updatedAt)?.getTime() || 0) - (crmDate(b.updatedAt)?.getTime() || 0));

    const timeOf = meeting => new Date(meetingStartMillis(meeting))
        .toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

    const brief = ui().briefing;
    const activityName = meeting => meeting.title || (meeting.type === 'call' ? brief.call : brief.meeting);

    container.innerHTML = [
        briefingCard({
            id: 'today', count: todayMeetings.length, label: brief.todayLabel, tone: 'blue',
            hint: brief.todayHint, targetNav: 'agenda',
            items: todayMeetings.slice(0, 4).map(meeting => ({
                title: activityName(meeting),
                meta: `${timeOf(meeting)} · ${meeting.clientName || meeting.clientEmail || brief.contact}`
            }))
        }),
        briefingCard({
            id: 'week', count: upcomingWeek.length, label: brief.weekLabel, tone: 'neutral',
            hint: brief.weekHint, targetNav: 'agenda',
            items: upcomingWeek.slice(0, 4).map(meeting => ({
                title: activityName(meeting),
                meta: `${formatAdminDate(new Date(meetingStartMillis(meeting)))} · ${meeting.clientName || brief.contact}`
            }))
        }),
        briefingCard({
            id: 'overdue', count: overdue.length, label: brief.overdueLabel, tone: 'danger',
            hint: brief.overdueHint, targetNav: 'pipeline',
            items: overdue.slice(0, 4).map(opportunity => ({
                title: opportunity.title,
                meta: `${formatOpportunityValue(opportunity)} · ${brief.dueOn(formatAdminDate(opportunity.expectedCloseAt))}`
            }))
        }),
        briefingCard({
            id: 'stale', count: stale.length, label: brief.staleLabel(BRIEFING_STALE_DAYS), tone: 'warning',
            hint: brief.staleHint, targetNav: 'clients',
            items: stale.slice(0, 4).map(contact => ({
                title: contact.name,
                meta: `${contact.company || brief.noCompany} · ${timeAgo(contact.updatedAt || contact.createdAt) || brief.never}`
            }))
        })
    ].join('');

    // El enlazado global de `[data-target-nav]` corre una sola vez al arrancar;
    // estas tarjetas se inyectan después, así que se enlazan aquí.
    container.querySelectorAll('[data-target-nav]').forEach(button => {
        button.addEventListener('click', () => navigateTo(button.dataset.targetNav));
    });
}

/**
 * Nombre visible del propietario de un registro. Vive en ámbito de módulo
 * porque lo usan el directorio, el tablero y el filtro de agentes; como const
 * local dentro del directorio, los otros dos daban ReferenceError.
 */
function ownerLabel(ownerId) {
    const owner = _crmUsers.find(user => user.id === ownerId);
    return owner?.displayName || owner?.email
        || (ownerId ? ui().contacts.ownerTeam : ui().contacts.ownerUnassigned);
}


/** Ventana de cierre de una oportunidad, derivada de `expectedCloseAt`. */
function opportunityUrgency(opportunity) {
    const close = crmDate(opportunity.expectedCloseAt);
    if (!close) return 'undated';
    const days = Math.floor((close.getTime() - Date.now()) / 86400000);
    if (days < 0) return 'overdue';
    if (days <= 7) return 'week';
    if (days <= 31) return 'month';
    return 'later';
}

function applyPipelineFilters(opportunities) {
    const { ownerId, createdDays, urgency, search } = _pipelineFilters;
    const since = createdDays ? Date.now() - createdDays * 86400000 : 0;
    const needle = search.trim().toLowerCase();
    return opportunities.filter(opportunity => {
        if (ownerId && opportunity.ownerId !== ownerId) return false;
        if (since) {
            const created = crmDate(opportunity.createdAt);
            if (!created || created.getTime() < since) return false;
        }
        if (urgency && opportunityUrgency(opportunity) !== urgency) return false;
        if (needle) {
            const haystack = [
                opportunity.title, opportunity.contactName, opportunity.company,
                ...(Array.isArray(opportunity.tags) ? opportunity.tags : [])
            ].join(' ').toLowerCase();
            if (!haystack.includes(needle)) return false;
        }
        return true;
    });
}

function renderPipelineOwnerOptions() {
    const select = document.getElementById('pipeline-filter-owner');
    if (!select) return;
    const previous = select.value;
    // Se listan los propietarios que aparecen de verdad en la cartera, no la
    // plantilla entera: un desplegable con agentes sin oportunidades sugiere
    // filtros que siempre devuelven un tablero vacío.
    const owners = [...new Set(_opportunities.map(item => item.ownerId).filter(Boolean))];
    select.innerHTML = `<option value="">${esc(ui().pipeline.filterEveryone)}</option>`
        + owners.map(id => `<option value="${esc(id)}">${esc(ownerLabel(id))}</option>`).join('');
    select.value = owners.includes(previous) ? previous : '';
}

function initPipelineFilters() {
    const bind = (id, handler) => {
        const element = document.getElementById(id);
        if (element) element.addEventListener(id === 'pipeline-filter-search' ? 'input' : 'change', handler);
    };
    bind('pipeline-filter-owner', event => { _pipelineFilters.ownerId = event.target.value; loadCommercialPipeline({ useCache: true }); });
    bind('pipeline-filter-created', event => { _pipelineFilters.createdDays = Number(event.target.value) || 0; loadCommercialPipeline({ useCache: true }); });
    bind('pipeline-filter-urgency', event => { _pipelineFilters.urgency = event.target.value; loadCommercialPipeline({ useCache: true }); });
    bind('pipeline-filter-search', event => { _pipelineFilters.search = event.target.value; loadCommercialPipeline({ useCache: true }); });
    document.getElementById('pipeline-filter-reset')?.addEventListener('click', () => {
        Object.assign(_pipelineFilters, { ownerId: '', createdDays: 0, urgency: '', search: '' });
        ['pipeline-filter-owner', 'pipeline-filter-created', 'pipeline-filter-urgency', 'pipeline-filter-search']
            .forEach(id => { const element = document.getElementById(id); if (element) element.value = ''; });
        loadCommercialPipeline({ useCache: true });
    });
}

async function moveOpportunity(opportunityId, stageId) {
    const stage = OPPORTUNITY_STAGES[stageId];
    const opportunity = _opportunities.find(item => item.id === opportunityId);
    if (!stage || !opportunity || opportunity.stage === stageId) return;
    const previousStage = opportunity.stage;
    opportunity.stage = stageId;
    opportunity.probability = stage.probability;
    loadCommercialPipeline({ useCache: true });
    try {
        await updateDoc(doc(db, 'opportunities', opportunityId), {
            stage: stageId,
            probability: stage.probability,
            rank: String(Date.now()).padStart(16, '0'),
            closedAt: ['won', 'lost'].includes(stageId) ? serverTimestamp() : null,
            updatedAt: serverTimestamp(),
            updatedBy: auth.currentUser.uid
        });
    } catch (error) {
        opportunity.stage = previousStage;
        loadCommercialPipeline({ useCache: true });
        alert(ui().pipeline.moveFailed(error.message));
    }
}

async function loadCommercialPipeline({ useCache = false } = {}) {
    const board = document.getElementById('pipeline-board');
    if (!board) return;
    board.innerHTML = '<div class="premium-loader"></div>';
    try {
        if (!useCache) await Promise.all([
            loadOpportunityData(),
            _allClients.length ? Promise.resolve(_allClients) : loadUnifiedContactData()
        ]);
        renderPipelineOwnerOptions();
        const visible = applyPipelineFilters(_opportunities);
        const countLabel = document.getElementById('pipeline-filter-count');
        if (countLabel) {
            countLabel.textContent = visible.length === _opportunities.length
                ? ui().pipeline.countAll(_opportunities.length)
                : ui().pipeline.countFiltered(visible.length, _opportunities.length);
        }

        const grouped = Object.fromEntries(Object.keys(OPPORTUNITY_STAGES).map(stage => [stage, []]));
        visible.forEach(opportunity => {
            if (grouped[opportunity.stage]) grouped[opportunity.stage].push(opportunity);
            else grouped.new.push(opportunity);
        });
        for (const list of Object.values(grouped)) {
            list.sort((a, b) => String(a.rank || '').localeCompare(String(b.rank || '')));
        }
        board.innerHTML = Object.entries(OPPORTUNITY_STAGES).map(([stageId, stage]) => {
            // Valoración acumulada de la etapa, por divisa. `formatRevenue`
            // devuelve «€12.000 · ₡400.000» cuando la columna las mezcla.
            const stageTotals = revenueByCurrency(grouped[stageId]);
            const weighted = revenueByCurrency(grouped[stageId].map(item => ({
                currency: item.currency || 'EUR',
                amount: (Number(item.amount) || 0) * (Number(item.probability) || 0) / 100
            })));
            return `
            <div class="pipeline-column ${stage.cls}" data-opportunity-stage="${stageId}">
                <div class="pipeline-col-header">
                    <div class="pipeline-col-title"><div class="pipeline-col-dot"></div><span>${esc(ui().pipeline.stages[stageId] || stage.label)}</span></div>
                    <span class="pipeline-col-count">${grouped[stageId].length}</span>
                </div>
                <div class="pipeline-col-total">
                    <strong>${esc(formatRevenue(stageTotals))}</strong>
                    <span>${esc(ui().pipeline.weighted(formatRevenue(weighted)))} · ${stage.probability}%</span>
                </div>
                <div class="pipeline-col-cards" data-opportunity-drop="${stageId}">
                    ${grouped[stageId].length ? grouped[stageId].map(opportunity => {
                        const contact = findUnifiedContactById(opportunity.contactId);
                        const name = opportunity.contactName || contact?.name || ui().pipeline.unnamedContact;
                        const tags = Array.isArray(opportunity.tags) ? opportunity.tags.slice(0, 2) : [];
                        const urgency = opportunityUrgency(opportunity);
                        const closeDate = crmDate(opportunity.expectedCloseAt);
                        return `<article class="pipeline-card is-${urgency}" draggable="true" tabindex="0" data-opportunity-id="${esc(opportunity.id)}" data-contact-id="${esc(opportunity.contactId)}">
                            <div class="pipeline-card-avatar">${esc(initials(name))}</div>
                            <div class="pipeline-card-body"><div class="pipeline-card-name">${esc(opportunity.title)}</div><div class="pipeline-card-company">${esc(name)}${opportunity.company ? ` · ${esc(opportunity.company)}` : ''}</div></div>
                            <div class="pipeline-card-meta"><span>${esc(ownerLabel(opportunity.ownerId))}</span><strong class="pipeline-card-value">${esc(formatOpportunityValue(opportunity))}</strong></div>
                            ${closeDate ? `<div class="pipeline-card-due is-${urgency}">${esc(ui().pipeline.urgency[urgency] || '')} · ${esc(formatAdminDate(opportunity.expectedCloseAt))}</div>` : ''}
                            ${tags.length ? `<div class="pipeline-card-tags">${tags.map(tag => `<span class="pipeline-tag">${esc(tag)}</span>`).join('')}</div>` : ''}
                        </article>`;
                    }).join('') : `<div class="pipeline-col-empty">${esc(ui().pipeline.emptyOpportunities)}</div>`}
                </div>
            </div>`;
        }).join('');

        board.querySelectorAll('[data-opportunity-id]').forEach(card => {
            const openCardContact = () => {
                const contact = findUnifiedContactById(card.dataset.contactId);
                if (contact) {
                    showClientDetail(contact.id, contact);
                } else if (card.dataset.contactId) {
                    openClientFromDeepLink(card.dataset.contactId);
                }
            };
            card.addEventListener('click', openCardContact);
            card.addEventListener('keydown', event => {
                if (event.key === 'Enter') openCardContact();
            });
            card.addEventListener('dragstart', event => {
                card.classList.add('is-dragging');
                event.dataTransfer.setData('text/plain', card.dataset.opportunityId);
                event.dataTransfer.effectAllowed = 'move';
            });
            card.addEventListener('dragend', () => card.classList.remove('is-dragging'));
        });
        board.querySelectorAll('[data-opportunity-drop]').forEach(column => {
            column.addEventListener('dragover', event => {
                event.preventDefault();
                column.classList.add('is-drop-target');
            });
            column.addEventListener('dragleave', () => column.classList.remove('is-drop-target'));
            column.addEventListener('drop', event => {
                event.preventDefault();
                column.classList.remove('is-drop-target');
                const opportunityId = event.dataTransfer.getData('text/plain');
                moveOpportunity(opportunityId, column.dataset.opportunityDrop);
            });
        });
        const badge = document.getElementById('sidebar-pipeline-count');
        if (badge) badge.textContent = _opportunities.filter(item => !['won', 'lost'].includes(item.stage)).length;
    } catch (error) {
        logger.error('Commercial pipeline failed:', error);
        board.innerHTML = `<div class="portal-state portal-error"><div class="portal-state-title">${esc(ui().pipeline.unavailable)}</div><div class="portal-state-description">${esc(error.message)}</div></div>`;
    }
}

async function loadDeliveryPipeline() {
    const board = document.getElementById('pipeline-board');
    if (!board) return;

    // El mismo directorio alimenta esta vista; aquí sólo entran perfiles que
    // realmente poseen un proyecto operativo.
    if (_allClients.length === 0) {
        board.innerHTML = '<div class="premium-loader"></div>';
        await loadUnifiedContactData();
    }

    const t = translations[currentLang];
    const stages = {
        prospect:      { label: ui().pipeline.stageProspect,                cls: 'stage-prospect',      clients: [] },
        first_contact: { label: t.stage_contact || 'First Contact',         cls: 'stage-first_contact', clients: [] },
        prototyping:   { label: t.stage_proto || 'Prototyping',             cls: 'stage-prototyping',   clients: [] },
        development:   { label: t.stage_dev || 'Development',               cls: 'stage-development',   clients: [] },
        delivery:      { label: t.stage_delivery || 'Delivery & Pub',       cls: 'stage-delivery',      clients: [] },
        maintenance:   { label: t.stage_maint || 'Maintenance',             cls: 'stage-maintenance',   clients: [] },
    };

    _allClients.filter(contact => ['members', 'prospects'].includes(contact._sourceCollection)).forEach(c => {
        if (c.role === 'prospect') {
            stages['prospect'].clients.push({ client: c, project: null });
            return;
        }

        if (c.projects && Array.isArray(c.projects) && c.projects.length > 0) {
            c.projects.forEach(p => {
                const stage = p.projectStage || 'first_contact';
                if (stages[stage]) {
                    stages[stage].clients.push({ client: c, project: p });
                } else {
                    stages['first_contact'].clients.push({ client: c, project: p });
                }
            });
        } else {
            const stage = c.projectStage || 'first_contact';
            if (stages[stage]) {
                stages[stage].clients.push({ client: c, project: null });
            } else {
                stages['first_contact'].clients.push({ client: c, project: null });
            }
        }
    });

    board.innerHTML = Object.values(stages).map(col => `
        <div class="pipeline-column ${col.cls}">
            <div class="pipeline-col-header">
                <div class="pipeline-col-title"><div class="pipeline-col-dot"></div><span>${esc(col.label)}</span></div>
                <span class="pipeline-col-count">${col.clients.length}</span>
            </div>
            <div class="pipeline-col-cards">
                ${col.clients.length === 0
                    ? `<div class="pipeline-col-empty">${esc(ui().pipeline.emptyProjects)}</div>`
                    : col.clients.map(item => {
                        const c = item.client;
                        const p = item.project;
                        const cardName = p ? p.name : (c.name || ui().pipeline.unnamed);
                        const cardCompany = c.company || c.email || '';
                        return `
                        <div class="pipeline-card" data-partner-id="${c.id}" data-project-id="${p ? p.id : ''}">
                            <div class="pipeline-card-avatar">${esc(initials(cardName))}</div>
                            <div class="pipeline-card-body">
                                <div class="pipeline-card-name">${esc(cardName)}</div>
                                <div class="pipeline-card-company">${esc(cardCompany)}</div>
                            </div>
                        </div>`;
                    }).join('')
                }
            </div>
        </div>`).join('');

    // Click pipeline card → open detail
    board.querySelectorAll('.pipeline-card').forEach(card => {
        card.addEventListener('click', () => {
            const pid = card.dataset.partnerId;
            const projId = card.dataset.projectId;
            const partner = _allClients.find(c => c.id === pid);
            if (partner) showClientDetail(partner.id, partner, projId);
        });
    });

    logger.log('Pipeline loaded:', Object.fromEntries(
        Object.entries(stages).map(([k, v]) => [k, v.clients.length])
    ));
}

function contactsMatchingSearch(term = '') {
    const queryText = String(term).trim().toLowerCase();
    if (!queryText) return _allClients;
    return _allClients.filter(contact => [
        contact.name,
        contact.company,
        contact.email,
        contact.phone,
        contact.service,
        contact.message,
        ...(contact.tags || [])
    ].some(value => String(value || '').toLowerCase().includes(queryText)));
}

function currentContactSearchResults() {
    return contactsMatchingSearch(document.getElementById('crm-search')?.value || '');
}

async function loadClients() {
    const clientsList = document.getElementById('clients-list');
    const toolbar     = document.getElementById('crm-toolbar');
    clientsList.innerHTML = '<div class="loader-container"><div class="premium-loader"></div></div>';
    if (toolbar) toolbar.style.display = 'none';
    const t = translations[currentLang];

    try {
        await loadUnifiedContactData();
        logger.log(`Loaded ${_allClients.length} unified contacts from Firestore.`);
        const sidebarCount = document.getElementById('sidebar-clients-count');
        if (sidebarCount) sidebarCount.textContent = _allClients.length;

        // Show toolbar once data is ready
        if (toolbar) toolbar.style.display = 'flex';

        // Preserve the current search/filter when returning from a 360º profile.
        renderClientGrid(currentContactSearchResults(), t);

        // ── Search handler ────────────────────────────────────────────────
        const searchInput = document.getElementById('crm-search');
        if (searchInput) {
            // Remove any stale listener by replacing the node
            const fresh = searchInput.cloneNode(true);
            searchInput.parentNode.replaceChild(fresh, searchInput);
            fresh.addEventListener('input', () => {
                _clientPage = 1;
                renderClientGrid(contactsMatchingSearch(fresh.value), t);
            });
        }

        // ── Sort handler ──────────────────────────────────────────────────
        const sortBtn = document.getElementById('crm-sort-btn');
        if (sortBtn) {
            const freshBtn = sortBtn.cloneNode(true);
            sortBtn.parentNode.replaceChild(freshBtn, sortBtn);
            freshBtn.addEventListener('click', () => {
                _sortAZ = !_sortAZ;
                _clientPage = 1;
                const label = document.getElementById('crm-sort-label');
                if (label) label.textContent = _sortAZ ? ui().contacts.sortAZ : ui().contacts.sortNewest;
                freshBtn.classList.toggle('is-active', !_sortAZ);
                renderClientGrid(currentContactSearchResults(), t);
            });
        }
        // ── Filter pills ──────────────────────────────────────────────────
        const pillContainer = document.getElementById('crm-filter-pills');
        if (pillContainer) {
            const freshPills = pillContainer.cloneNode(true);
            pillContainer.parentNode.replaceChild(freshPills, pillContainer);
            freshPills.querySelectorAll('.crm-pill').forEach(pill => {
                pill.addEventListener('click', () => {
                    freshPills.querySelectorAll('.crm-pill').forEach(p => p.classList.remove('active'));
                    pill.classList.add('active');
                    _activeFilter = pill.dataset.filter || 'all';
                    _clientPage = 1;
                    renderClientGrid(currentContactSearchResults(), t);
                });
            });
        }

    } catch (error) {
        logger.error("Error loading clients:", error);
        clientsList.innerHTML = `<p class="color-text-error">${t.error_clients}<br><small style="font-size: 0.8em; opacity: 0.8;">${error.message}</small></p>`;
    }
}

function renderClientGrid(clients, t) {
    const clientsList = document.getElementById('clients-list');
    const countEl     = document.getElementById('crm-results-count');
    if (!clientsList) return;
    _clientRenderCandidates = clients;

    // Apply active pill filter
    let filtered = clients;
    if (_activeFilter !== 'all') {
        filtered = clients.filter(c => c.lifecycle === _activeFilter);
    }

    // Apply current sort
    const sorted = [...filtered].sort((a, b) => {
        if (_sortAZ) return (a.name || '').localeCompare(b.name || '');
        return (crmDate(b.updatedAt || b.createdAt)?.getTime() || 0)
            - (crmDate(a.updatedAt || a.createdAt)?.getTime() || 0);
    });

    const contactCopy = ui().contacts;
    if (countEl) countEl.textContent = contactCopy.count(sorted.length);

    const totalPages = Math.max(1, Math.ceil(sorted.length / CLIENT_PAGE_SIZE));
    _clientPage = Math.min(Math.max(1, _clientPage), totalPages);
    const pageItems = sorted.slice((_clientPage - 1) * CLIENT_PAGE_SIZE, _clientPage * CLIENT_PAGE_SIZE);
    const pagination = document.getElementById('crm-pagination');
    const previous = document.getElementById('crm-page-prev');
    const next = document.getElementById('crm-page-next');
    const status = document.getElementById('crm-page-status');
    if (pagination) pagination.hidden = sorted.length <= CLIENT_PAGE_SIZE;
    if (previous) previous.disabled = _clientPage <= 1;
    if (next) next.disabled = _clientPage >= totalPages;
    if (status) status.textContent = contactCopy.pageStatus(_clientPage, totalPages);

    if (sorted.length === 0) {
        if (pagination) pagination.hidden = true;
        clientsList.innerHTML = `<p style="grid-column:1/-1;text-align:center;opacity:0.4;padding:3rem 0;">
            ${esc(_activeFilter === 'all' ? contactCopy.empty : contactCopy.emptyFiltered)}
        </p>`;
        return;
    }

    const stageLabels = contactCopy.lifecycle;
    const stageChip = { lead: 'is-warning', prospect: 'is-neutral', client: 'is-success', inactive: 'is-neutral' };
    clientsList.innerHTML = `
        <div class="crm-directory-table" role="table" aria-label="${esc(contactCopy.tableAria)}">
            <div class="crm-directory-row crm-directory-head" role="row">
                <span role="columnheader">${esc(contactCopy.colRelationship)}</span>
                <span role="columnheader">${esc(contactCopy.colCompany)}</span>
                <span role="columnheader">${esc(contactCopy.colLifecycle)}</span>
                <span role="columnheader">${esc(contactCopy.colOwner)}</span>
                <span role="columnheader">${esc(contactCopy.colActivity)}</span>
                <span aria-hidden="true"></span>
            </div>
            ${pageItems.map(data => {
                const stage = data.lifecycle || 'lead';
                const recent = data.updatedAt || data.createdAt;
                return `
                    <div class="crm-directory-row${stage === 'inactive' ? ' is-suspended' : ''}" role="row" tabindex="0" data-contact-row="${esc(data.id)}">
                        <div class="crm-directory-person" role="cell">
                            <div class="client-card-avatar">${esc(initials(data.name))}</div>
                            <div class="crm-directory-person-meta">
                                <strong>${esc(data.name || t.unnamed_client)}</strong>
                                <span>${esc(data.email || data.phone || '—')}</span>
                            </div>
                        </div>
                        <div class="crm-directory-company" role="cell"><strong>${esc(data.company || t.no_company)}</strong><span>${esc(data.sourceLabel || contactSourceLabel(data))}</span></div>
                        <div role="cell"><span class="portal-status ${stageChip[stage] || 'is-neutral'}">${stageLabels[stage] || stage}</span></div>
                        <div class="crm-directory-owner" role="cell"><span class="crm-owner-dot"></span>${esc(ownerLabel(data.ownerId))}</div>
                        <div class="crm-directory-activity" role="cell"><strong>${esc(timeAgo(recent) || contactCopy.noActivity)}</strong>${(data.tags || []).length ? `<span>${data.tags.slice(0, 2).map(esc).join(' · ')}</span>` : `<span>${esc(contactCopy.noTags)}</span>`}</div>
                        <div class="crm-directory-chevron" aria-hidden="true">›</div>
                    </div>`;
            }).join('')}
        </div>`;
    clientsList.querySelectorAll('[data-contact-row]').forEach(row => {
        const open = () => {
            const contactId = row.dataset.contactRow;
            const contact = findUnifiedContactById(contactId);
            if (contact) {
                showClientDetail(contact.id, contact);
            } else {
                openClientFromDeepLink(contactId);
            }
        };
        row.addEventListener('click', open);
        row.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                open();
            }
        });
    });
}

async function loadContactDrawerData(contact) {
    const ids = [...new Set((contact._linkedRecords || [{ id: contact.id }]).map(record => record.id))];
    const activityRequests = ids.flatMap(id => [
        getDocs(query(collection(db, 'activities'), where('contactId', '==', id), limit(50))),
        getDocs(query(collection(db, 'activities'), where('memberId', '==', id), limit(50)))
    ]);
    const fileRequests = ids.map(id => getDocs(query(
        collection(db, 'files'),
        where('tenantId', '==', CRM_TENANT_ID),
        where('status', '==', 'ready'),
        where('entityId', '==', id),
        limit(100)
    )));
    const [activityResults, fileResults] = await Promise.all([
        Promise.allSettled(activityRequests),
        Promise.allSettled(fileRequests)
    ]);
    const activitiesById = new Map();
    activityResults.forEach(result => {
        if (result.status !== 'fulfilled') return;
        result.value.docs.forEach(item => activitiesById.set(item.id, { id: item.id, ...item.data() }));
    });
    _crmActivities = [...activitiesById.values()].sort((a, b) => (
        (crmDate(b.occurredAt || b.createdAt)?.getTime() || 0)
        - (crmDate(a.occurredAt || a.createdAt)?.getTime() || 0)
    ));
    const filesById = new Map();
    fileResults.forEach(result => {
        if (result.status !== 'fulfilled') {
            logger.warn('Contact files could not be loaded.', result.reason);
            return;
        }
        result.value.docs.forEach(item => filesById.set(item.id, { id: item.id, ...item.data() }));
    });
    _crmFiles = [...filesById.values()].sort((a, b) => (
        (crmDate(b.createdAt)?.getTime() || 0) - (crmDate(a.createdAt)?.getTime() || 0)
    ));
    return { activities: _crmActivities, files: _crmFiles };
}

function closeContactDrawer() {
    const backdrop = document.getElementById('contact-drawer-backdrop');
    if (!backdrop) return;
    backdrop.hidden = true;
    _selectedContactId = null;
    document.body.style.overflow = '';
}

async function openContactDrawer(contactId) {
    const contact = findUnifiedContactById(contactId);
    const backdrop = document.getElementById('contact-drawer-backdrop');
    const content = document.getElementById('contact-drawer-content');
    if (!contact || !backdrop || !content) return;
    _selectedContactId = contact.id;
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    content.innerHTML = '<div class="loader-container"><div class="premium-loader"></div></div>';
    try {
        const resources = await loadContactDrawerData(contact);
        if (_selectedContactId !== contact.id) return;
        renderContactDrawer(contact, resources);
    } catch (error) {
        logger.error('Contact drawer failed:', error);
        content.innerHTML = `<div class="crm-drawer-section"><button class="crm-drawer-close" type="button" data-close-contact>×</button><p class="color-text-error">${esc(error.message)}</p></div>`;
        content.querySelector('[data-close-contact]')?.addEventListener('click', closeContactDrawer);
    }
}

function renderContactDrawer(contact, { activities = [], files = [] } = {}) {
    const content = document.getElementById('contact-drawer-content');
    if (!content) return;
    const t = translations[currentLang] || translations.en;
    const operational = ['members', 'prospects'].includes(contact._sourceCollection);
    const sourceRecords = (contact._linkedRecords || []).map(record => contactSourceLabel({
        ...record.data, _sourceCollection: record.sourceCollection
    }));
    const uniqueSources = sourceRecords.filter((source, index) => sourceRecords.indexOf(source) === index);
    const filesPending = capabilitiesPending();
    const canUploadFiles = filesPending || _platformCapabilities.files.upload;
    const canDownloadFiles = filesPending || _platformCapabilities.files.download;
    // Un `<label>` no admite `disabled`: se le quita el `for`, y sin él el clic
    // no abre el selector de archivos.
    const uploadLabelAttrs = filesPending
        ? ' aria-disabled="true" aria-busy="true"'
        : ' for="contact-file-input"';
    const drawerCopy = ui().drawer;
    const lifecycleNames = ui().contacts.lifecycle;
    content.innerHTML = `
        <section class="crm-drawer-section">
            <div class="crm-drawer-header">
                <span class="agenda-eyebrow">${esc(drawerCopy.title)}</span>
                <button class="crm-drawer-close" type="button" data-close-contact aria-label="${esc(drawerCopy.close)}">×</button>
            </div>
            <div class="crm-drawer-identity">
                <div class="crm-drawer-avatar">${esc(initials(contact.name))}</div>
                <div><h2 id="contact-drawer-title">${esc(contact.name)}</h2><p class="crm-drawer-subtitle">${esc(contact.jobTitle || contact.company || contact.sourceLabel)}</p></div>
            </div>
            <div class="crm-drawer-actions" style="margin-top:1rem;justify-content:flex-start;flex-wrap:wrap;gap:0.5rem;">
                ${contact.email ? `<a class="btn btn-secondary" href="mailto:${esc(contact.email)}">${esc(drawerCopy.email)}</a>` : ''}
                ${contact.phone ? `<a class="btn btn-secondary" href="tel:${esc(contact.phone)}">${esc(drawerCopy.call)}</a>` : ''}
                ${operational ? `<button type="button" class="btn btn-primary" data-open-operational>${esc(drawerCopy.openProfile)}</button>` : ''}
                <button type="button" class="btn btn-secondary" data-delete-contact style="margin-left:auto;color:#ff6b6b;border-color:rgba(255,59,48,0.3);display:inline-flex;align-items:center;gap:0.35rem;">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    <span>${esc(t.delete_contact || 'Delete contact')}</span>
                </button>
            </div>
        </section>
        <section class="crm-drawer-section">
            <div class="crm-detail-grid">
                <div class="crm-detail-item"><span>${esc(drawerCopy.email)}</span><a href="mailto:${esc(contact.email)}">${esc(contact.email || '—')}</a></div>
                <div class="crm-detail-item"><span>${esc(drawerCopy.phone)}</span><a href="tel:${esc(contact.phone)}">${esc(contact.phone || '—')}</a></div>
                <div class="crm-detail-item"><span>${esc(drawerCopy.company)}</span><strong>${esc(contact.company || '—')}</strong></div>
                <div class="crm-detail-item"><span>${esc(drawerCopy.lifecycle)}</span><strong>${esc(lifecycleNames[contact.lifecycle] || lifecycleNames.lead)}</strong></div>
                <div class="crm-detail-item"><span>${esc(drawerCopy.source)}</span><strong>${esc(uniqueSources.join(' · ') || contact.sourceLabel)}</strong></div>
                <div class="crm-detail-item"><span>${esc(drawerCopy.created)}</span><strong>${esc(formatAdminDate(contact.createdAt))}</strong></div>
            </div>
            ${contact.service ? `<div style="margin-top:1rem"><span class="crm-drawer-label">${esc(drawerCopy.serviceInterest)}</span><strong>${esc(contact.service)}</strong></div>` : ''}
            ${contact.message ? `<div style="margin-top:1rem"><span class="crm-drawer-label">${esc(drawerCopy.originalInquiry)}</span><p class="crm-inquiry-message">${esc(contact.message)}</p></div>` : ''}
        </section>
        <section class="crm-drawer-section">
            <span class="crm-drawer-label">${esc(drawerCopy.tags)}</span>
            <div class="crm-tag-list">${(contact.tags || []).map(tag => `<span class="crm-tag">${esc(tag)}<button type="button" data-remove-contact-tag="${esc(tag)}" aria-label="${esc(drawerCopy.removeTag(tag))}">×</button></span>`).join('') || `<span class="crm-drawer-muted">${esc(drawerCopy.noTagsYet)}</span>`}</div>
            <form class="crm-inline-form" id="contact-tag-form"><input class="form-control" id="contact-tag-input" maxlength="40" placeholder="${esc(drawerCopy.newTag)}"><button class="btn btn-secondary" type="submit">${esc(drawerCopy.add)}</button></form>
        </section>
        <section class="crm-drawer-section">
            <span class="crm-drawer-label">${esc(drawerCopy.internalNote)}</span>
            <textarea class="crm-note-input" id="contact-note-input" maxlength="5000" placeholder="${esc(drawerCopy.notePlaceholder)}"></textarea>
            <div class="crm-drawer-actions" style="margin-top:.75rem"><span class="crm-drawer-muted" id="contact-note-message"></span><button class="btn btn-primary" type="button" id="contact-note-save">${esc(drawerCopy.saveNote)}</button></div>
            <div class="crm-activity-list" style="margin-top:1rem">${activities.length ? activities.map(activity => `
                <article class="crm-activity-item"><strong>${esc(activityLabel(activity.type, activity.summary))}</strong>${activity.body || activity.payload?.note ? `<p>${esc(activity.body || activity.payload?.note)}</p>` : ''}<p>${esc(activity.actorEmail || activity.memberName || ui().contacts.ownerTeam)} · ${esc(formatAdminDate(activity.occurredAt || activity.createdAt))}</p></article>
            `).join('') : `<span class="crm-drawer-muted">${esc(drawerCopy.noActivityYet)}</span>`}</div>
        </section>
        <section class="crm-drawer-section">
            <div class="crm-drawer-actions"><span class="crm-drawer-label" style="margin:0">${esc(drawerCopy.files)}</span>${canUploadFiles ? `<label class="btn btn-secondary"${uploadLabelAttrs}>${esc(drawerCopy.uploadFile)}</label>` : ''}</div>
            ${canUploadFiles ? '<input id="contact-file-input" type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document">' : `<div class="portal-alert is-warning crm-file-capability">${esc(drawerCopy.filesDisabled)}</div>`}
            <div id="contact-file-progress" class="crm-upload-progress" hidden><span style="width:0"></span></div>
            <div class="crm-file-list" style="margin-top:1rem">${files.length ? files.map(file => `
                <article class="crm-file-item"><div class="crm-drawer-actions"><div><strong>${esc(file.originalName || file.originalFilename || 'File')}</strong><p>${Math.max(1, Math.round((file.size || file.bytes || 0) / 1024))} KB · ${esc(formatAdminDate(file.createdAt))}</p></div>${canDownloadFiles ? `<button class="btn btn-secondary" type="button" data-download-file="${esc(file.id)}"${filesPending ? ' disabled aria-busy="true"' : ''}>${esc(drawerCopy.download)}</button>` : ''}</div></article>
            `).join('') : `<span class="crm-drawer-muted">${esc(drawerCopy.noFiles)}</span>`}</div>
        </section>`;

    content.querySelector('[data-close-contact]')?.addEventListener('click', closeContactDrawer);
    content.querySelector('[data-open-operational]')?.addEventListener('click', () => {
        closeContactDrawer();
        showClientDetail(contact.id, contact);
    });
    content.querySelector('[data-delete-contact]')?.addEventListener('click', () => {
        deleteUnifiedContact(contact.id);
    });
    content.querySelector('#contact-tag-form')?.addEventListener('submit', async event => {
        event.preventDefault();
        const value = document.getElementById('contact-tag-input').value.trim();
        if (!value || (contact.tags || []).includes(value)) return;
        await updateUnifiedContactTags(contact, [...(contact.tags || []), value]).catch(error => alert(error.message));
    });
    content.querySelectorAll('[data-remove-contact-tag]').forEach(button => {
        button.addEventListener('click', () => updateUnifiedContactTags(
            contact,
            (contact.tags || []).filter(tag => tag !== button.dataset.removeContactTag)
        ).catch(error => alert(error.message)));
    });
    content.querySelector('#contact-note-save')?.addEventListener('click', () => addContactNote(contact));
    content.querySelector('#contact-file-input')?.addEventListener('change', event => uploadContactFile(contact, event));
    content.querySelectorAll('[data-download-file]').forEach(button => {
        button.addEventListener('click', () => downloadCrmFile(button.dataset.downloadFile).catch(error => alert(error.message)));
    });
}

async function updateUnifiedContactTags(contact, tags) {
    const safeTags = [...new Set(tags.map(tag => String(tag).trim()).filter(Boolean))];
    if (safeTags.length > 20 || safeTags.some(tag => tag.length > 40 || /[<>|\u0000-\u001f]/.test(tag))) {
        throw new Error(ui().drawer.tagsInvalid);
    }
    const records = contact._linkedRecords?.length
        ? contact._linkedRecords
        : [{ id: contact.id, sourceCollection: contact._sourceCollection, data: contact }];
    const batch = writeBatch(db);
    records.forEach(record => {
        const audit = record.sourceCollection === 'contacts' && record.data?.tenantId
            ? { updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid }
            : {};
        batch.update(doc(db, record.sourceCollection, record.id), { tags: safeTags, ...audit });
    });
    await batch.commit();
    contact.tags = safeTags;
    renderClientGrid(_allClients, translations[currentLang]);
    openContactDrawer(contact.id);
}

async function addContactNote(contact) {
    const input = document.getElementById('contact-note-input');
    const button = document.getElementById('contact-note-save');
    const message = document.getElementById('contact-note-message');
    // Se sanea con el mismo criterio que `logActivity`: una nota pegada desde
    // un PDF trae controles invisibles y `crmIsShortText` los rechaza entera.
    const body = crmText(input?.value.trim() || '', 5000);
    if (!body) return;
    button.disabled = true;
    if (message) message.textContent = ui().drawer.savingNote;
    try {
        await addDoc(collection(db, 'activities'), {
            schemaVersion: 1,
            tenantId: CRM_TENANT_ID,
            entityType: 'contact',
            entityId: crmText(contact.id, 128),
            contactId: crmText(contact.id, 128),
            opportunityId: null,
            meetingId: null,
            type: 'note_added',
            summary: ui().drawer.internalNote,
            body,
            payload: {},
            actorUid: auth.currentUser.uid,
            actorEmail: crmText(auth.currentUser.email || '', 254),
            actorRole: 'admin',
            occurredAt: serverTimestamp(),
            createdAt: serverTimestamp()
        });
        await openContactDrawer(contact.id);
    } catch (error) {
        if (message) message.textContent = error.message;
        button.disabled = false;
    }
}

const CRM_FILE_POLICIES = {
    contact_image: { types: ['image/jpeg', 'image/png', 'image/webp'], maxBytes: 8 * 1024 * 1024 },
    contact_attachment: { types: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], maxBytes: 20 * 1024 * 1024 }
};

function uploadToR2Url({ uploadUrl, requiredHeaders, file, onProgress }) {
    return new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open('PUT', uploadUrl);
        Object.entries(requiredHeaders || {}).forEach(([key, value]) => request.setRequestHeader(key, value));
        request.upload.addEventListener('progress', event => {
            if (event.lengthComputable) onProgress?.(Math.round(event.loaded / event.total * 100));
        });
        request.addEventListener('load', () => request.status >= 200 && request.status < 300
            ? resolve(true)
            : reject(new Error(ui().drawer.uploadRejected)));
        request.addEventListener('error', () => reject(new Error(ui().drawer.uploadInterrupted)));
        request.send(file);
    });
}

async function uploadContactFile(contact, event) {
    const [file] = event.target.files || [];
    event.target.value = '';
    if (!file) return;
    const purpose = file.type.startsWith('image/') ? 'contact_image' : 'contact_attachment';
    const policy = CRM_FILE_POLICIES[purpose];
    if (!policy.types.includes(file.type) || file.size <= 0 || file.size > policy.maxBytes) {
        alert(ui().drawer.fileNotAllowed);
        return;
    }
    const progress = document.getElementById('contact-file-progress');
    const fill = progress?.querySelector('span');
    if (progress) progress.hidden = false;
    try {
        const intent = await platformRequest('/api/files/upload-intents', {
            body: { purpose, entityId: contact.id, originalName: file.name, contentType: file.type, size: file.size }
        });
        await uploadToR2Url({
            uploadUrl: intent.uploadUrl,
            requiredHeaders: intent.requiredHeaders,
            file,
            onProgress: value => { if (fill) fill.style.width = `${Math.min(92, value)}%`; }
        });
        if (fill) fill.style.width = '96%';
        await platformRequest(`/api/files/upload-intents/${intent.intentId}/complete`, { body: {} });
        if (fill) fill.style.width = '100%';
        await openContactDrawer(contact.id);
    } catch (error) {
        alert(error.message);
        if (progress) progress.hidden = true;
    }
}

async function downloadCrmFile(fileId) {
    const result = await platformRequest(`/api/files/${encodeURIComponent(fileId)}/download-url`, { body: {} });
    const url = safeHttpsUrl(result.url || result.downloadUrl);
    if (!url) throw new Error(ui().drawer.downloadFailed);
    window.open(url, '_blank', 'noopener,noreferrer');
}

async function createContact(event) {
    event.preventDefault();
    const firstName = document.getElementById('contact-first-name').value.trim();
    const lastName = document.getElementById('contact-last-name').value.trim();
    const email = document.getElementById('contact-email').value.trim().toLowerCase();
    const phone = document.getElementById('contact-phone').value.trim();
    const message = document.getElementById('contact-form-message');
    if (!firstName || (!email && !phone)) {
        message.textContent = ui().dialogs.contactRequired;
        message.className = 'meeting-form-message is-error';
        return;
    }
    const button = document.getElementById('contact-save-btn');
    button.disabled = true;
    button.textContent = ui().dialogs.savingContact;
    try {
        const displayName = [firstName, lastName].filter(Boolean).join(' ');
        const companyName = document.getElementById('contact-company').value.trim();
        const reference = await addDoc(collection(db, 'contacts'), {
            schemaVersion: 2,
            tenantId: CRM_TENANT_ID,
            recordType: 'contact',
            firstName,
            lastName,
            displayName,
            email,
            phone,
            companyName,
            jobTitle: document.getElementById('contact-job-title').value.trim(),
            website: '',
            ownerId: auth.currentUser.uid,
            status: 'active',
            lifecycleStage: 'lead',
            tags: [],
            leadScore: 0,
            source: 'manual',
            locale: currentLang,
            searchName: displayName.toLowerCase(),
            searchEmail: email,
            searchCompany: companyName.toLowerCase(),
            avatarUrl: '',
            archived: false,
            createdAt: serverTimestamp(),
            createdBy: auth.currentUser.uid,
            updatedAt: serverTimestamp(),
            updatedBy: auth.currentUser.uid
        });
        document.getElementById('contact-dialog').close();
        event.currentTarget.reset();
        await loadClients();
        const created = findUnifiedContactById(reference.id);
        if (created) {
            showClientDetail(created.id, created);
        } else {
            openClientFromDeepLink(reference.id);
        }
    } catch (error) {
        message.textContent = error.message;
        message.className = 'meeting-form-message is-error';
    } finally {
        button.disabled = false;
        button.textContent = ui().dialogs.saveContact;
    }
}

async function deleteUnifiedContact(contactId) {
    const contact = findUnifiedContactById(contactId) || _allClients.find(c => c.id === contactId);
    if (!contact) {
        alert(ui().contacts.notFound);
        return;
    }
    const t = translations[currentLang] || translations.en;
    const confirmMsg = (t.delete_contact_confirm || 'Are you sure you want to delete this contact? This action cannot be undone and will remove the contact from the CRM.') + (contact.name ? `\n\n${contact.name}` : '');
    if (!window.confirm(confirmMsg)) return;

    try {
        const records = contact._linkedRecords?.length
            ? contact._linkedRecords
            : [{ id: contact.id, sourceCollection: contact._sourceCollection || 'contacts', data: contact }];

        const deletedIds = new Set([
            contact.id,
            ...records.map(r => r.id)
        ]);

        // Delete from Firestore across all linked collections
        await Promise.all(records.map(record => {
            const collectionName = record.sourceCollection || contact._sourceCollection || 'contacts';
            return deleteDoc(doc(db, collectionName, record.id));
        }));

        // Invalidate contact cache
        invalidateContactCache();

        // Update in-memory state
        _allClients = _allClients.filter(c => !deletedIds.has(c.id) && !(c._linkedRecords || []).some(r => deletedIds.has(r.id)));
        _memberRecords = _memberRecords.filter(m => !deletedIds.has(m.id));

        // Close drawer if open
        closeContactDrawer();

        // If client profile view was active for this client, navigate back to contacts
        const profileSection = document.getElementById('client-profile');
        if (profileSection && profileSection.classList.contains('active')) {
            navigateTo('clients');
        }

        // 1. Update sidebar contact count
        const sidebarCount = document.getElementById('sidebar-clients-count');
        if (sidebarCount) sidebarCount.textContent = _allClients.length;

        // 2. Re-render contact directory table
        renderClientGrid(currentContactSearchResults(), t);

        // 3. Update dropdown options in forms
        renderOpportunityContactOptions();
        renderAgendaClientOptions();

        // 4. Update overview/dashboard stats
        loadStats().catch(err => logger.warn('Dashboard stats refresh after delete:', err));

        logger.log(`Contact ${contact.id} (${contact.name || ''}) deleted successfully.`);
    } catch (error) {
        logger.error('Failed to delete contact:', error);
        alert((t.delete_contact_error || 'Could not delete contact: ') + error.message);
    }
}

function renderOpportunityContactOptions() {
    const select = document.getElementById('opportunity-contact');
    if (!select) return;
    select.innerHTML = `<option value="">${esc(ui().dialogs.selectContact)}</option>` + _allClients
        .filter(contact => contact.lifecycle !== 'inactive')
        .map(contact => `<option value="${esc(contactSelectionValue(contact))}">${esc(contact.name)}${contact.company ? ` · ${esc(contact.company)}` : ''}</option>`)
        .join('');
}

async function openOpportunityDialog() {
    if (!_allClients.length) await loadUnifiedContactData();
    renderOpportunityContactOptions();
    document.getElementById('opportunity-form-message').textContent = '';
    document.getElementById('opportunity-dialog').showModal();
}

async function createOpportunity(event) {
    event.preventDefault();
    const contact = contactFromSelection(document.getElementById('opportunity-contact').value);
    const title = document.getElementById('opportunity-title').value.trim();
    const value = Number(document.getElementById('opportunity-value').value);
    const stageId = document.getElementById('opportunity-stage').value;
    const stage = OPPORTUNITY_STAGES[stageId];
    const message = document.getElementById('opportunity-form-message');
    if (!contact || !title || !Number.isFinite(value) || value < 0 || !stage) {
        message.textContent = ui().dialogs.opportunityRequired;
        message.className = 'meeting-form-message is-error';
        return;
    }
    const tags = [...new Set(document.getElementById('opportunity-tags').value
        .split(',').map(tag => tag.trim()).filter(Boolean))];
    if (tags.length > 20 || tags.some(tag => tag.length > 40 || /[<>|\u0000-\u001f]/.test(tag))) {
        message.textContent = ui().dialogs.opportunityTags;
        message.className = 'meeting-form-message is-error';
        return;
    }
    const button = document.getElementById('opportunity-save-btn');
    button.disabled = true;
    button.textContent = ui().dialogs.creatingOpportunity;
    try {
        const closeDate = document.getElementById('opportunity-close-date').value;
        await addDoc(collection(db, 'opportunities'), {
            schemaVersion: 1,
            tenantId: CRM_TENANT_ID,
            contactId: contact.id,
            contactName: contact.name,
            title,
            companyName: contact.company || '',
            ownerId: auth.currentUser.uid,
            stage: stageId,
            amountMinor: Math.round(value * 100),
            currency: contactCurrency(contact),
            probability: stage.probability,
            rank: String(Date.now()).padStart(16, '0'),
            tags,
            expectedCloseAt: closeDate ? new Date(`${closeDate}T12:00:00`) : null,
            closedAt: ['won', 'lost'].includes(stageId) ? serverTimestamp() : null,
            lostReason: null,
            archived: false,
            createdAt: serverTimestamp(),
            createdBy: auth.currentUser.uid,
            updatedAt: serverTimestamp(),
            updatedBy: auth.currentUser.uid
        });
        document.getElementById('opportunity-dialog').close();
        event.currentTarget.reset();
        _pipelineMode = 'commercial';
        await loadPipeline();
    } catch (error) {
        message.textContent = error.message;
        message.className = 'meeting-form-message is-error';
    } finally {
        button.disabled = false;
        button.textContent = ui().dialogs.createOpportunity;
    }
}

/**
 * Licencias de Elysium Patrimonio (`/Gestor-Patrimonios/`).
 *
 * Son aparte de las suscripciones de socios: una persona crea su cuenta en la
 * app, eso deja una solicitud en `patrimonio_requests/{uid}` y aquí se activa
 * escribiendo `patrimonio_access/{uid}`. Suspender no borra nada: las reglas
 * dejan de servirle sus datos hasta que se reactive. El CRM no lee las
 * finanzas de nadie; solo ve quién tiene acceso.
 */
async function loadPatrimonioAccess() {
    const requestsHost = document.getElementById('patrimonio-requests');
    const accessList = document.getElementById('patrimonio-access-list');
    if (!requestsHost || !accessList) return;
    const patrimonioCopy = ui().patrimonio;
    requestsHost.innerHTML = '<div class="loader-container"><div class="premium-loader"></div></div>';
    try {
        const [requestsSnap, accessSnap] = await Promise.all([
            getDocs(collection(db, 'patrimonio_requests')),
            getDocs(collection(db, 'patrimonio_access'))
        ]);
        const access = new Map(accessSnap.docs.map(item => [item.id, item.data()]));
        const requests = requestsSnap.docs
            .map(item => ({ id: item.id, ...item.data() }))
            .filter(request => access.get(request.id)?.active !== true)
            .sort((a, b) => adminTimestampMillis(b.requestedAt) - adminTimestampMillis(a.requestedAt));

        requestsHost.innerHTML = requests.length
            ? `<ul class="patrimonio-requests">${requests.map(request => `
                <li>
                    <div><strong>${esc(request.name || request.email || request.id)}</strong><small>${esc(request.email || '')} · ${esc(patrimonioCopy.requestedOn(formatAdminDate(request.requestedAt)))}</small>
                        ${request.note ? `<p><em>${esc(patrimonioCopy.note)}:</em> ${esc(request.note)}</p>` : ''}</div>
                    <div class="patrimonio-actions">
                        <button type="button" class="btn btn-primary btn-sm" data-patrimonio-activate="${esc(request.id)}">${esc(patrimonioCopy.activate)}</button>
                        <button type="button" class="crm-text-action" data-patrimonio-reject="${esc(request.id)}">${esc(patrimonioCopy.reject)}</button>
                    </div>
                </li>`).join('')}</ul>`
            : `<p class="color-text-secondary">${esc(patrimonioCopy.noRequests)}</p>`;

        const people = [...access.entries()]
            .map(([uid, data]) => ({ uid, ...data }))
            .sort((a, b) => Number(b.active === true) - Number(a.active === true) || String(a.name || a.email).localeCompare(String(b.name || b.email)));
        accessList.innerHTML = people.length
            ? people.map(person => `<tr>
                <td data-label="${esc(patrimonioCopy.colPerson)}"><strong>${esc(person.name || person.email || person.uid)}</strong><small>${esc(person.email || '')}</small></td>
                <td data-label="${esc(patrimonioCopy.colStatus)}"><span class="portal-status ${person.active ? 'is-success' : 'is-warning'}">${esc(person.active ? patrimonioCopy.active : patrimonioCopy.suspended)}</span></td>
                <td data-label="${esc(patrimonioCopy.colSince)}">${esc(formatAdminDate(person.grantedAt))}</td>
                <td data-label="${esc(patrimonioCopy.colActions)}">${person.active
                    ? `<button type="button" class="crm-text-action" data-patrimonio-suspend="${esc(person.uid)}">${esc(patrimonioCopy.suspend)}</button>`
                    : `<button type="button" class="crm-text-action" data-patrimonio-reactivate="${esc(person.uid)}">${esc(patrimonioCopy.reactivate)}</button>`}</td>
            </tr>`).join('')
            : `<tr><td colspan="4" class="license-empty">${esc(patrimonioCopy.noAccess)}</td></tr>`;

        const section = document.getElementById('patrimonio-licenses');
        if (section && !section.dataset.bound) {
            section.dataset.bound = '1';
            section.addEventListener('click', event => handlePatrimonioAction(event));
        }
        section._patrimonio = { requests, access };
    } catch (error) {
        logger.error('Error loading Patrimonio licenses:', error);
        requestsHost.innerHTML = `<p class="portal-alert is-error">${esc(patrimonioCopy.error)}<br><small>${esc(error.message)}</small></p>`;
    }
}

async function handlePatrimonioAction(event) {
    const button = event.target.closest('[data-patrimonio-activate],[data-patrimonio-reject],[data-patrimonio-suspend],[data-patrimonio-reactivate]');
    if (!button) return;
    const patrimonioCopy = ui().patrimonio;
    const section = document.getElementById('patrimonio-licenses');
    const { requests = [], access = new Map() } = section?._patrimonio || {};
    button.disabled = true;
    try {
        if (button.dataset.patrimonioActivate) {
            const uid = button.dataset.patrimonioActivate;
            const request = requests.find(item => item.id === uid) || {};
            const batch = writeBatch(db);
            batch.set(doc(db, 'patrimonio_access', uid), {
                active: true,
                plan: 'personal',
                email: String(request.email || '').toLowerCase(),
                name: crmText(request.name || '', 80),
                grantedAt: serverTimestamp(),
                grantedBy: auth.currentUser?.email || null
            }, { merge: true });
            batch.delete(doc(db, 'patrimonio_requests', uid));
            await batch.commit();
        } else if (button.dataset.patrimonioReject) {
            if (!confirm(patrimonioCopy.confirmReject)) return;
            await deleteDoc(doc(db, 'patrimonio_requests', button.dataset.patrimonioReject));
        } else if (button.dataset.patrimonioSuspend) {
            if (!confirm(patrimonioCopy.confirmSuspend)) return;
            await updateDoc(doc(db, 'patrimonio_access', button.dataset.patrimonioSuspend), {
                active: false, suspendedAt: serverTimestamp(), suspendedBy: auth.currentUser?.email || null
            });
        } else if (button.dataset.patrimonioReactivate) {
            const uid = button.dataset.patrimonioReactivate;
            await updateDoc(doc(db, 'patrimonio_access', uid), {
                active: true, reactivatedAt: serverTimestamp(), grantedBy: auth.currentUser?.email || access.get(uid)?.grantedBy || null
            });
        }
        await loadPatrimonioAccess();
    } catch (error) {
        logger.error('Patrimonio license action failed:', error);
        alert(patrimonioCopy.error);
    } finally {
        button.disabled = false;
    }
}

async function loadLicenses() {
    // Elysium Tools no tiene licencias aparte: entra cualquier cuenta Elysium
    // (backend/tools-license-routes.js), así que aquí no hay nada que aprobar.
    loadPatrimonioAccess();
    const licensesList = document.getElementById('licenses-list');
    const summary = document.getElementById('licenses-summary');
    licensesList.innerHTML = '<tr><td colspan="6" style="text-align: center;"><div class="premium-loader"></div></td></tr>';
    const t = translations[currentLang];

    try {
        // A license exists because a member has a subscription. The old pool is
        // deliberately not listed: unassigned codes are no longer inventory.
        await loadUnifiedContactData();
        reportContactTruncation();
        const licenses = _memberRecords.flatMap(member => {

            // Keep old assigned codes visible until their first subscription
            // renewal migrates them to the new structure.
            const sub = member.subscription || (member.licenseCode ? {
                planType: 'legacy',
                planLabel: ui().licenses.legacy,
                billingCycle: '—',
                licenseCode: member.licenseCode,
                status: 'active',
                source: 'legacy',
                nextBillingDate: null
            } : null);
            if (!sub?.licenseCode) return [];

            return [{
                userId: member.id,
                userName: member.name || member.company || '—',
                userEmail: member.email || '—',
                memberRecord: { ...member },
                ...sub,
                status: subscriptionStatus(sub)
            }];
        });

        const statusOrder = { active: 0, pending_payment: 1, suspended: 2, canceled: 3, cancelled: 3 };
        licenses.sort((a, b) => {
            const byStatus = (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9);
            return byStatus || a.userName.localeCompare(b.userName);
        });

        const counts = licenses.reduce((acc, item) => {
            const status = item.status || 'active';
            acc.total += 1;
            acc.active += status === 'active' ? 1 : 0;
            acc.attention += ['pending_payment', 'suspended'].includes(status) ? 1 : 0;
            return acc;
        }, { total: 0, active: 0, attention: 0 });

        const copy = {
            en: { total: 'Assigned', active: 'Active', attention: 'Needs attention', empty: 'No subscription licenses have been assigned yet.', manual: 'Manual', legacy: 'Legacy', monthly: 'Monthly', annual: 'Annual', pending_payment: 'Payment pending', suspended: 'Suspended', canceled: 'Canceled', cancelled: 'Canceled' },
            es: { total: 'Asignadas', active: 'Activas', attention: 'Requieren atención', empty: 'Aún no hay licencias asignadas por suscripción.', manual: 'Manual', legacy: 'Anterior', monthly: 'Mensual', annual: 'Anual', pending_payment: 'Pago pendiente', suspended: 'Suspendida', canceled: 'Cancelada', cancelled: 'Cancelada' },
            pt: { total: 'Atribuídas', active: 'Ativas', attention: 'Requer atenção', empty: 'Ainda não existem licenças atribuídas por subscrição.', manual: 'Manual', legacy: 'Anterior', monthly: 'Mensal', annual: 'Anual', pending_payment: 'Pagamento pendente', suspended: 'Suspensa', canceled: 'Cancelada', cancelled: 'Cancelada' }
        }[currentLang] || null;

        if (summary) {
            summary.innerHTML = [
                [counts.total, copy.total, 'license-metric-blue'],
                [counts.active, copy.active, 'license-metric-green'],
                [counts.attention, copy.attention, `license-metric-gold${counts.attention ? '' : ' is-clear'}`],
            ].map(([value, label, cls]) => `
                <div class="license-metric ${cls}">
                    <div class="license-metric-top">
                        <span class="license-metric-dot"></span>
                        <span class="license-metric-label">${esc(label)}</span>
                    </div>
                    <div class="license-metric-body">
                        <strong class="license-metric-value">${value}</strong>
                    </div>
                </div>`).join('');
        }

        if (licenses.length === 0) {
            licensesList.innerHTML = `<tr><td colspan="6" class="license-empty">${copy.empty}</td></tr>`;
            return;
        }

        licensesList.innerHTML = '';
        licenses.forEach((data) => {
            const status = data.status || 'active';
            const displayStatus = copy[status] || (status === 'active' ? copy.active : status.replaceAll('_', ' '));
            const source = data.source === 'legacy' ? copy.legacy : copy.manual;
            const cycle = data.contractPeriodCode || copy[data.billingCycle] || data.billingCycle || '—';
            const renewal = formatAdminDate(data.nextBillingDate);
            const tr = document.createElement('tr');
            tr.dataset.userId = data.userId;
            tr.className = 'license-row';
            tr.innerHTML = `
                <td data-label="${esc(t.table_code)}" class="license-code-cell">${esc(data.licenseCode)}</td>
                <td data-label="${esc(t.table_client)}"><strong>${esc(data.userName)}</strong><small>${esc(data.userEmail)}</small></td>
                <td data-label="${esc(t.table_plan)}"><strong>${esc(planLabel(data.planType, data.planLabel || data.planType))}</strong><small>${esc(cycle)}</small></td>
                <td data-label="${esc(t.table_origin)}"><span class="license-source license-source-manual">${esc(source)}</span></td>
                <td data-label="${esc(t.table_status)}"><span class="portal-status status-${esc(status)}">${esc(displayStatus)}</span></td>
                <td data-label="${esc(t.table_renewal)}">${esc(renewal)}</td>
            `;
            licensesList.appendChild(tr);
        });

        licensesList.querySelectorAll('.license-row').forEach(row => {
            row.addEventListener('click', () => {
                const member = _allClients.find(client => client.id === row.dataset.userId)
                    || licenses.find(item => item.userId === row.dataset.userId)?.memberRecord;
                if (member) showClientDetail(member.id, member);
            });
        });
    } catch (error) {
        logger.error("Error loading licenses:", error);
        licensesList.innerHTML = `<tr><td colspan="6" class="license-empty">${esc(t.error_licenses)}<br><small>${esc(error.message)}</small></td></tr>`;
    }
}

/**
 * Opens the full client profile. It is a section of the CRM like any other,
 * only without a sidebar entry: it is reached from a partner card, the
 * pipeline, the timeline or /admin?client=<uid>.
 */
async function showClientDetail(userId, memberData, selectedProjectId = null, selectedSubmissionId = null, { push = true, keepTab = false } = {}) {
    const detailLoadVersion = ++_detailLoadVersion;
    _detailRenderVersion++;

    // Remember where to go back to, unless we are already inside a profile.
    const currentSection = document.querySelector('.portal-section.active')?.id;
    if (currentSection && currentSection !== 'client-profile') _profileReturnTab = currentSection;
    if (!keepTab) _profileTab = 'summary';

    document.querySelectorAll('.portal-section').forEach(section => {
        section.classList.toggle('active', section.id === 'client-profile');
    });
    // No sidebar entry owns this view.
    document.querySelectorAll('.portal-nav-item').forEach(item => {
        item.classList.remove('active');
        item.setAttribute('aria-current', 'false');
    });
    document.getElementById('portal-sidebar')?.classList.remove('is-open');
    document.getElementById('portal-main')?.scrollTo({ top: 0 });

    if (push) {
        const url = new URL(window.location.href);
        url.searchParams.set('client', userId);
        window.history.pushState({ client: userId }, '', url);
    }

    const detailContent = document.getElementById('detail-content');
    detailContent.innerHTML = '<div class="loader-container"><div class="premium-loader"></div></div>';

    // Stop any Co-Pilot draft listener from a previously opened client
    if (_draftUnsub) { _draftUnsub(); _draftUnsub = null; }
    if (clientRevenueChartInstance) { clientRevenueChartInstance.destroy(); clientRevenueChartInstance = null; }

    try {
        if (!selectedProjectId && memberData.projects && memberData.projects.length > 0) {
            selectedProjectId = memberData.projects[0].id;
        }

        // Onboarding deliveries and the payment ledger are both equality-only
        // queries, so neither needs a composite index; sorting happens in
        // memory. Payments are fetched here, not inside the billing tab, so the
        // income KPI reads the same ledger the history renders.
        const [submissionSnap, paymentSnap] = await Promise.all([
            getDocs(query(collection(db, 'onboarding_submissions'), where('userId', '==', userId))),
            getDocs(query(collection(db, 'subscription_payments'), where('userId', '==', userId)))
        ]);
        if (detailLoadVersion !== _detailLoadVersion) return;
        const submissions = submissionSnap.docs
            .map(item => ({ ...item.data(), id: item.id }))
            .sort((a, b) => adminTimestampMillis(a.submittedAt || a.createdAt)
                - adminTimestampMillis(b.submittedAt || b.createdAt));
        const payments = paymentSnap.docs
            .map(item => ({ id: item.id, ...item.data() }))
            .sort((a, b) => adminTimestampMillis(b.paymentDate) - adminTimestampMillis(a.paymentDate));

        logger.log(`Loaded detail for partner: ${memberData.name} (${userId})`);

        if (detailLoadVersion !== _detailLoadVersion) return;
        renderDetail(memberData, submissions, userId, selectedProjectId, selectedSubmissionId, payments);
    } catch (error) {
        if (detailLoadVersion !== _detailLoadVersion) return;
        logger.error("Error showing client detail:", error);
        detailContent.innerHTML = `
            <div class="portal-state portal-error">
                <div class="portal-state-title">${esc(ui().detail.loadError)}</div>
                <div class="portal-state-description">${esc(error.message)}</div>
            </div>`;
    }
}

// ── ONBOARDING V2 (λ Immersion Protocol) ─────────────────────────────────────
// Labels for the v2 tier-adaptive onboarding. v1 submissions keep the legacy
// step-by-step renderer below; v2 submissions render module-based sections.
const V2_LABELS = {
    en: {
        v2_badge: 'Onboarding v2 — λ Immersion Protocol', files_short: 'files',
        m1: 'λ 01 · Organization & Contacts', m2: 'λ 01 · Operational Telemetry', m3: 'λ 01 · Team & Ergonomics',
        m4: 'λ 02 · Technical Inventory', m5: 'λ 02 · Asset Ingestion', m6: 'λ 03–04 · Problem & Measurable Objective',
        m7: 'λ 07 · Security & RBAC', m8: 'λ 06 · Functional Scope & Integrations', m9: 'λ 06 · Identity & Design',
        m10: 'λ 08–10 · Operations & Launch', m11: 'Consent',
        full_name: 'Full Name', role: 'Role', email: 'Email', country: 'Country', phone: 'Phone / WhatsApp',
        company: 'Company', website: 'Current Website', sector: 'Sector', org_size: 'Organization Size',
        description: 'Business Description', project_lead: 'Project Lead', tech_contact: 'Technical Contact',
        tech_email: 'Technical Contact Email',
        journey: 'Day-to-day process', bottleneck: 'Main bottleneck', tools: 'Tools in use',
        status_quo: 'Cost of changing nothing (2 years)',
        team_size: 'Daily users', digital_level: 'Digital literacy', devices: 'Primary device',
        website_status: 'Website status', assets: 'Existing assets', access: 'Access checklist',
        acc_domain: 'Domain / DNS', acc_hosting: 'Hosting', acc_google: 'Google Business', acc_meta: 'Meta Business', acc_email: 'Corporate email',
        legacy: 'Legacy data', legacy_records: 'Approx. records', legacy_source: 'Data source',
        files: 'Uploaded files', no_files: 'No files uploaded', pending: 'Pending materials',
        vision: 'Vision', mission: 'Mission', problem: 'Core problem', goal: 'Objective',
        kpi: 'Success metric (KPI)', ideal_customer: 'Ideal customer', audience: 'Target audience',
        rbac: 'Access levels', admins: 'Administrators', editors: 'Editors', viewers: 'Read-only',
        sensitive: 'Sensitive data', restricted: 'Hidden from standard employees', past_problems: 'Past incidents',
        features: 'Required functions', web_sections: 'Website sections', app_users: 'Internal app users',
        integrations: 'Integrations', integration_desc: 'Integration workflow / active accounts',
        brand_feeling: 'Design should transmit', design_refs: 'Reference sites', design_avoids: 'Avoid in design',
        languages: 'Site languages', color_scheme: 'Color scheme',
        ops_updates: 'Content updated by', ops_frequency: 'Change frequency', seo: 'SEO priority',
        deadline: 'Target launch date', launch_event: 'Tied to event', tester: 'Acceptance tester / training',
        privacy: 'Privacy consent', files_consent: 'Files processing consent', marketing: 'Marketing consent',
        accepted: 'Accepted', rejected: 'Not granted', none: '—',
        copilot_title: 'Guided onboarding session',
        copilot_waiting: 'No session in progress for this project.',
        copilot_module: 'Current module', copilot_updated: 'Last update', copilot_files: 'Files uploaded',
        session_hint: 'Fill it with the client; once published, it appears in their portal.',
        session_fill: 'Fill the onboarding', session_continue: 'Continue the session',
        session_update: 'Update the onboarding', session_discard: 'Discard draft',
        session_discard_confirm: 'Discard this unfinished session? Published deliveries are not affected.',
        suggest_proto: 'Onboarding completed — this project is still in First Contact.',
        suggest_btn: 'Move to Prototyping'
    },
    es: {
        v2_badge: 'Onboarding v2 — Protocolo λ de Inmersión', files_short: 'archivos',
        m1: 'λ 01 · Organización y Contactos', m2: 'λ 01 · Telemetría Operativa', m3: 'λ 01 · Equipo y Ergonomía',
        m4: 'λ 02 · Inventario Técnico', m5: 'λ 02 · Ingesta de Activos', m6: 'λ 03–04 · Problema y Objetivo Medible',
        m7: 'λ 07 · Seguridad y RBAC', m8: 'λ 06 · Alcance Funcional e Integraciones', m9: 'λ 06 · Identidad y Diseño',
        m10: 'λ 08–10 · Operación y Lanzamiento', m11: 'Consentimiento',
        full_name: 'Nombre Completo', role: 'Rol', email: 'Email', country: 'País', phone: 'Teléfono / WhatsApp',
        company: 'Empresa', website: 'Sitio Web Actual', sector: 'Sector', org_size: 'Tamaño de la Organización',
        description: 'Descripción del Negocio', project_lead: 'Líder del Proyecto', tech_contact: 'Contacto Técnico',
        tech_email: 'Email del Contacto Técnico',
        journey: 'Proceso del día a día', bottleneck: 'Cuello de botella principal', tools: 'Herramientas en uso',
        status_quo: 'Coste de no cambiar nada (2 años)',
        team_size: 'Usuarios diarios', digital_level: 'Alfabetización digital', devices: 'Dispositivo principal',
        website_status: 'Estado del sitio web', assets: 'Activos existentes', access: 'Checklist de accesos',
        acc_domain: 'Dominio / DNS', acc_hosting: 'Hosting', acc_google: 'Google Business', acc_meta: 'Meta Business', acc_email: 'Email corporativo',
        legacy: 'Datos legados', legacy_records: 'Registros aprox.', legacy_source: 'Origen de los datos',
        files: 'Archivos subidos', no_files: 'Sin archivos subidos', pending: 'Materiales pendientes',
        vision: 'Visión', mission: 'Misión', problem: 'Problema central', goal: 'Objetivo',
        kpi: 'Métrica de éxito (KPI)', ideal_customer: 'Cliente ideal', audience: 'Audiencia objetivo',
        rbac: 'Niveles de acceso', admins: 'Administradores', editors: 'Editores', viewers: 'Solo lectura',
        sensitive: 'Datos sensibles', restricted: 'Oculto a empleados estándar', past_problems: 'Incidentes pasados',
        features: 'Funciones requeridas', web_sections: 'Secciones del sitio', app_users: 'Usuarios de la app interna',
        integrations: 'Integraciones', integration_desc: 'Flujo de integraciones / cuentas activas',
        brand_feeling: 'El diseño debe transmitir', design_refs: 'Sitios de referencia', design_avoids: 'Evitar en el diseño',
        languages: 'Idiomas del sitio', color_scheme: 'Esquema de color',
        ops_updates: 'Contenido actualizado por', ops_frequency: 'Frecuencia de cambios', seo: 'Prioridad SEO',
        deadline: 'Fecha objetivo de lanzamiento', launch_event: 'Ligado a evento', tester: 'Tester de aceptación / formación',
        privacy: 'Consentimiento de privacidad', files_consent: 'Consentimiento de archivos', marketing: 'Consentimiento de marketing',
        accepted: 'Aceptado', rejected: 'No otorgado', none: '—',
        copilot_title: 'Sesión de onboarding conjunta',
        copilot_waiting: 'No hay ninguna sesión en curso para este proyecto.',
        copilot_module: 'Módulo actual', copilot_updated: 'Última actualización', copilot_files: 'Archivos subidos',
        session_hint: 'Rellénalo con el cliente; al publicarlo aparece en su perfil.',
        session_fill: 'Rellenar onboarding', session_continue: 'Continuar sesión',
        session_update: 'Actualizar onboarding', session_discard: 'Descartar borrador',
        session_discard_confirm: '¿Descartar esta sesión sin terminar? Las entregas publicadas no se tocan.',
        suggest_proto: 'Onboarding completado — este proyecto sigue en Primer Contacto.',
        suggest_btn: 'Mover a Prototipado'
    },
    pt: {
        v2_badge: 'Onboarding v2 — Protocolo λ de Imersão', files_short: 'ficheiros',
        m1: 'λ 01 · Organização e Contactos', m2: 'λ 01 · Telemetria Operacional', m3: 'λ 01 · Equipa e Ergonomia',
        m4: 'λ 02 · Inventário Técnico', m5: 'λ 02 · Ingestão de Ativos', m6: 'λ 03–04 · Problema e Objetivo Mensurável',
        m7: 'λ 07 · Segurança e RBAC', m8: 'λ 06 · Âmbito Funcional e Integrações', m9: 'λ 06 · Identidade e Design',
        m10: 'λ 08–10 · Operação e Lançamento', m11: 'Consentimento',
        full_name: 'Nome Completo', role: 'Função', email: 'Email', country: 'País', phone: 'Telefone / WhatsApp',
        company: 'Empresa', website: 'Website Atual', sector: 'Setor', org_size: 'Dimensão da Organização',
        description: 'Descrição do Negócio', project_lead: 'Líder do Projeto', tech_contact: 'Contacto Técnico',
        tech_email: 'Email do Contacto Técnico',
        journey: 'Processo do dia a dia', bottleneck: 'Principal estrangulamento', tools: 'Ferramentas em uso',
        status_quo: 'Custo de não mudar nada (2 anos)',
        team_size: 'Utilizadores diários', digital_level: 'Literacia digital', devices: 'Dispositivo principal',
        website_status: 'Estado do website', assets: 'Ativos existentes', access: 'Checklist de acessos',
        acc_domain: 'Domínio / DNS', acc_hosting: 'Alojamento', acc_google: 'Google Business', acc_meta: 'Meta Business', acc_email: 'Email corporativo',
        legacy: 'Dados legados', legacy_records: 'Registos aprox.', legacy_source: 'Origem dos dados',
        files: 'Ficheiros carregados', no_files: 'Sem ficheiros carregados', pending: 'Materiais pendentes',
        vision: 'Visão', mission: 'Missão', problem: 'Problema central', goal: 'Objetivo',
        kpi: 'Métrica de sucesso (KPI)', ideal_customer: 'Cliente ideal', audience: 'Público-alvo',
        rbac: 'Níveis de acesso', admins: 'Administradores', editors: 'Editores', viewers: 'Apenas leitura',
        sensitive: 'Dados sensíveis', restricted: 'Oculto a colaboradores padrão', past_problems: 'Incidentes passados',
        features: 'Funções necessárias', web_sections: 'Secções do site', app_users: 'Utilizadores da app interna',
        integrations: 'Integrações', integration_desc: 'Fluxo de integrações / contas ativas',
        brand_feeling: 'O design deve transmitir', design_refs: 'Sites de referência', design_avoids: 'Evitar no design',
        languages: 'Idiomas do site', color_scheme: 'Esquema de cores',
        ops_updates: 'Conteúdo atualizado por', ops_frequency: 'Frequência de alterações', seo: 'Prioridade SEO',
        deadline: 'Data-alvo de lançamento', launch_event: 'Ligado a evento', tester: 'Tester de aceitação / formação',
        privacy: 'Consentimento de privacidade', files_consent: 'Consentimento de ficheiros', marketing: 'Consentimento de marketing',
        accepted: 'Aceite', rejected: 'Não concedido', none: '—',
        copilot_title: 'Sessão de onboarding conjunta',
        copilot_waiting: 'Não há nenhuma sessão em curso para este projeto.',
        copilot_module: 'Módulo atual', copilot_updated: 'Última atualização', copilot_files: 'Ficheiros carregados',
        session_hint: 'Preencha-o com o cliente; ao publicar, aparece no perfil dele.',
        session_fill: 'Preencher onboarding', session_continue: 'Continuar sessão',
        session_update: 'Atualizar onboarding', session_discard: 'Descartar rascunho',
        session_discard_confirm: 'Descartar esta sessão por terminar? As entregas publicadas não são afetadas.',
        suggest_proto: 'Onboarding concluído — este projeto ainda está em Primeiro Contacto.',
        suggest_btn: 'Mover para Prototipagem'
    }
};

/** Render a v2 (λ Immersion Protocol) submission as module-based sections. */
function renderOnboardingV2(ob) {
    const L = V2_LABELS[currentLang] || V2_LABELS.en;
    const hv = (v) => (v === undefined || v === null || String(v).trim() === '') ? '-' : esc(String(v)).replace(/_/g, ' ');
    const tags = (items) => (!Array.isArray(items) || items.length === 0)
        ? L.none
        : `<div class="tag-list">${items.map(i => `<span class="tag">${esc(String(i)).replace(/_/g, ' ')}</span>`).join('')}</div>`;
    const item = (label, value) => `<div class="info-item"><label>${label}</label><span>${hv(value)}</span></div>`;
    const block = (label, value) => `<div class="info-item" style="margin-bottom: 1rem;"><label>${label}</label><p>${hv(value)}</p></div>`;
    const tagItem = (label, items) => `<div class="info-item" style="margin-bottom: 1rem;"><label>${label}</label>${tags(items)}</div>`;
    const bool = (v) => v === true ? L.accepted : L.rejected;
    const has = (...keys) => keys.some(k => {
        const v = ob[k];
        return Array.isArray(v) ? v.length > 0 : (v !== undefined && v !== null && String(v).trim() !== '');
    });
    const sec = (title, inner, show = true) => show ? `<div class="detail-section"><h3>${title}</h3>${inner}</div>` : '';

    const files = Array.isArray(ob.uploaded_files) ? ob.uploaded_files : [];
    const filesHTML = files.length
        ? `<div class="tag-list">${files.map(f => {
            const label = `${esc(f.name || 'file')}${f.category ? ` (${esc(f.category)})` : ''}`;
            const fileUrl = safeUrl(f.url);
            return fileUrl
                ? `<a class="tag" href="${esc(fileUrl)}" target="_blank" rel="noopener" style="text-decoration: none;">${label}</a>`
                : `<span class="tag">${label}</span>`;
        }).join('')}</div>`
        : `<span>${L.no_files}</span>`;

    return `
        <div style="padding: 0.75rem 1rem; background: rgba(41, 151, 255, 0.06); border: 1px solid rgba(41, 151, 255, 0.2); border-radius: var(--radius-sm); margin-bottom: 1.5rem;">
            <span style="font-size: 0.8rem; letter-spacing: 0.05em; text-transform: uppercase; color: var(--color-accent);">
                ${L.v2_badge}${files.length ? ` · ${files.length} ${L.files_short}` : ''}
            </span>
        </div>

        ${sec(L.m1, `
            <div class="info-grid" style="margin-bottom: 1rem;">
                ${item(L.full_name, ob.contact_name)}
                ${item(L.role, ob.contact_role)}
                ${item(L.email, ob.contact_email)}
                ${item(L.country, ob.contact_country)}
                ${item(L.phone, ob.contact_phone)}
                ${item(L.company, ob.company_name)}
                ${item(L.website, ob.company_website)}
                ${item(L.sector, ob.company_sector)}
                ${item(L.org_size, ob.company_size)}
                ${item(L.project_lead, ob.project_lead_name)}
                ${item(L.tech_contact, ob.tech_contact_name)}
                ${item(L.tech_email, ob.tech_contact_email)}
            </div>
            ${block(L.description, ob.company_description)}
        `)}

        ${sec(L.m2, `
            ${block(L.journey, ob.process_journey)}
            ${block(L.bottleneck, ob.process_bottleneck)}
            ${tagItem(L.tools, ob.process_tools)}
            ${ob.process_tools_other ? block('+', ob.process_tools_other) : ''}
            ${block(L.status_quo, ob.status_quo_risk)}
        `, has('process_journey', 'process_bottleneck', 'process_tools', 'status_quo_risk'))}

        ${sec(L.m3, `
            <div class="info-grid">
                ${item(L.team_size, ob.team_size_daily)}
                ${item(L.digital_level, ob.team_digital_level)}
                ${item(L.devices, ob.team_devices)}
            </div>
        `, has('team_size_daily', 'team_digital_level', 'team_devices'))}

        ${sec(L.m4, `
            <div class="info-grid" style="margin-bottom: 1rem;">
                ${item(L.website_status, ob.has_website)}
                ${item(L.legacy, ob.legacy_data)}
                ${item(L.legacy_records, ob.legacy_records)}
                ${item(L.legacy_source, ob.legacy_source)}
            </div>
            ${tagItem(L.assets, ob.current_assets)}
            <div class="info-item" style="margin-bottom: 1rem;"><label>${L.access}</label>
                <div class="info-grid" style="margin-top: 0.5rem;">
                    ${item(L.acc_domain, ob.access_domain)}
                    ${item(L.acc_hosting, ob.access_hosting)}
                    ${item(L.acc_google, ob.access_google_business)}
                    ${item(L.acc_meta, ob.access_meta)}
                    ${item(L.acc_email, ob.access_corporate_email)}
                </div>
            </div>
        `, has('has_website', 'current_assets', 'access_domain', 'legacy_data'))}

        ${sec(L.m5, `
            <div class="info-item" style="margin-bottom: 1rem;"><label>${L.files}</label>${filesHTML}</div>
            ${tagItem(L.pending, ob.pending_assets)}
        `, files.length > 0 || has('pending_assets'))}

        ${sec(L.m6, `
            ${block(L.vision, ob.company_vision)}
            ${block(L.mission, ob.company_mission)}
            ${block(L.problem, ob.problem_description)}
            ${block(L.goal, ob.goal_description)}
            <div class="info-item" style="margin-bottom: 1rem;"><label>${L.kpi}</label><span style="color: var(--color-accent); font-weight: bold;">${hv(ob.kpi_metric)}</span></div>
            ${block(L.ideal_customer, ob.ideal_customer)}
            ${tagItem(L.audience, ob.target_audience)}
        `, has('problem_description', 'goal_description', 'kpi_metric', 'ideal_customer'))}

        ${sec(L.m7, `
            <div class="info-grid" style="margin-bottom: 1rem;">
                ${item(L.admins, ob.rbac_admins)}
                ${item(L.editors, ob.rbac_editors)}
                ${item(L.viewers, ob.rbac_viewers)}
            </div>
            ${tagItem(L.sensitive, ob.sensitive_data)}
            ${block(L.restricted, ob.restricted_info)}
            ${tagItem(L.past_problems, ob.past_problems)}
        `, has('rbac_admins', 'rbac_editors', 'rbac_viewers', 'sensitive_data', 'past_problems'))}

        ${sec(L.m8, `
            ${tagItem(L.features, ob.features)}
            ${ob.feature_other ? block('+', ob.feature_other) : ''}
            ${tagItem(L.web_sections, ob.web_sections)}
            ${tagItem(L.app_users, ob.app_users)}
            ${tagItem(L.integrations, ob.integrations)}
            ${ob.integration_other ? block('+', ob.integration_other) : ''}
            ${block(L.integration_desc, ob.integration_desc)}
        `, has('features', 'integrations', 'web_sections', 'app_users'))}

        ${sec(L.m9, `
            ${tagItem(L.brand_feeling, ob.brand_feeling)}
            ${ob.brand_feeling_other ? block('+', ob.brand_feeling_other) : ''}
            ${block(L.design_refs, ob.design_refs)}
            ${block(L.design_avoids, ob.design_avoids)}
            ${tagItem(L.languages, ob.site_languages)}
            <div class="info-grid">${item(L.color_scheme, ob.color_scheme)}</div>
        `, has('brand_feeling', 'design_refs', 'color_scheme'))}

        ${sec(L.m10, `
            <div class="info-grid">
                ${item(L.ops_updates, ob.ops_updates)}
                ${item(L.ops_frequency, ob.ops_frequency)}
                ${item(L.seo, ob.seo_priority)}
                ${item(L.deadline, ob.has_deadline === 'yes' ? ob.deadline_date : (ob.has_deadline || '-'))}
                ${item(L.launch_event, ob.launch_event)}
                ${item(L.tester, ob.acceptance_tester)}
            </div>
        `)}

        ${sec(L.m11, `
            <div class="info-grid">
                ${item(L.privacy, bool(ob.privacy_consent))}
                ${item(L.files_consent, bool(ob.files_consent))}
                ${item(L.marketing, bool(ob.marketing_consent))}
            </div>
        `)}
    `;
}

/**
 * URL of the guided onboarding form for a client, in the client's own language.
 * The onboarding is filled by the admin next to the client, so the session runs
 * in the language the client reads. `update` seeds the form with the latest
 * delivery and publishes a new version instead of touching the old one.
 */
function onboardingSessionUrl(userId, member, projectId = null, update = false) {
    const lang = ['en', 'es', 'pt'].includes(member?.preferredLanguage)
        ? member.preferredLanguage
        : currentLang;
    const base = lang === 'en' ? '/onboarding' : `/${lang}/onboarding`;
    const params = new URLSearchParams({ client: userId });
    if (!isLegacyProjectId(projectId)) {
        params.set('projectId', String(projectId));
    }
    if (update) params.set('repeat', '1');
    return `${base}?${params.toString()}`;
}

/** Live view of the onboarding session in progress for this client/project. */
function watchOnboardingDraft(userId, member, selectedProjectId = null) {
    const container = document.getElementById('copilot-draft-container');
    if (!container) return;
    if (_draftUnsub) { _draftUnsub(); _draftUnsub = null; }

    const L = V2_LABELS[currentLang] || V2_LABELS.en;

    _draftUnsub = onSnapshot(query(
        collection(db, 'onboarding_drafts'),
        where('userId', '==', userId)
    ), (snap) => {
        if (snap.empty) {
            container.innerHTML = `<p class="timeline-empty">${L.copilot_waiting}</p>`;
            return;
        }
        // Un borrador sin `projectId` es del proyecto heredado; la equivalencia
        // la resuelve el módulo compartido, igual que en el portal del cliente.
        const matchingDrafts = snap.docs
            .filter(item => projectIdsMatch(item.data().projectId, selectedProjectId));
        if (!matchingDrafts.length) {
            container.innerHTML = `<p class="timeline-empty">${L.copilot_waiting}</p>`;
            return;
        }
        const latestDraft = matchingDrafts.sort((a, b) =>
            adminTimestampMillis(b.data().updatedAt) - adminTimestampMillis(a.data().updatedAt))[0];
        const d = latestDraft.data();
        const data = d.data || {};
        const answered = Object.entries(data).filter(([, v]) =>
            Array.isArray(v) ? v.length > 0 : (v !== '' && v !== null && v !== undefined && v !== false));
        const files = Array.isArray(d.uploadedFiles) ? d.uploadedFiles : [];

        const rows = answered.map(([k, v]) => {
            const val = Array.isArray(v) ? v.join(', ') : (v === true ? '✓' : String(v));
            return `<div class="info-item"><label>${esc(k.replace(/_/g, ' '))}</label><span>${esc(val).replace(/_/g, ' ')}</span></div>`;
        }).join('');

        const resumeUrl = onboardingSessionUrl(userId, member, selectedProjectId,
            latestDraft.id.endsWith('__repeat'));

        container.innerHTML = `
            <div style="display: flex; gap: 1.5rem; flex-wrap: wrap; margin-bottom: 1rem; font-size: 0.85rem; color: var(--color-text-secondary);">
                <span>${L.copilot_module}: <strong style="color: var(--color-platinum);">${Number(d.currentModule) || 1}${d.totalModules ? `/${d.totalModules}` : ''}</strong>${d.currentModuleLabel ? ` — ${esc(d.currentModuleLabel)}` : ''}</span>
                <span>${L.copilot_updated}: <strong style="color: var(--color-platinum);">${d.updatedAt ? timeAgo(d.updatedAt) : '—'}</strong></span>
                <span>${L.copilot_files}: <strong style="color: var(--color-platinum);">${files.length}</strong></span>
            </div>
            <div class="onboarding-session-actions">
                <a class="btn btn-primary" href="${esc(resumeUrl)}">${L.session_continue}</a>
                <button type="button" class="btn" id="btn-discard-draft" data-draft-id="${esc(latestDraft.id)}">${L.session_discard}</button>
            </div>
            ${answered.length ? `<div class="info-grid">${rows}</div>` : `<p class="timeline-empty">${L.copilot_waiting}</p>`}
        `;

        container.querySelector('#btn-discard-draft')?.addEventListener('click', async (event) => {
            if (!confirm(L.session_discard_confirm)) return;
            const button = event.currentTarget;
            button.disabled = true;
            try {
                await deleteDoc(doc(db, 'onboarding_drafts', button.dataset.draftId));
            } catch (error) {
                logger.error('Could not discard onboarding draft:', error);
                button.disabled = false;
            }
        });
    }, (err) => {
        logger.error('Co-Pilot draft listener error:', err);
        container.innerHTML = `<p class="timeline-empty">${esc(err.message)}</p>`;
    });
}

function renderDetail(member, submissions, userId, selectedProjectId = null, selectedSubmissionId = null, payments = []) {
    const detailRenderVersion = ++_detailRenderVersion;
    const detailContent = document.getElementById('detail-content');
    const t = translations[currentLang];
    const L = V2_LABELS[currentLang] || V2_LABELS.en;
    const historyCopy = agendaCopy();
    const D = ui().detail;
    const allSubmissions = Array.isArray(submissions) ? submissions : [];
    const allPayments = Array.isArray(payments) ? payments : [];
    const isSuspended = member.isDeactivated === true;
    const existingContractUnit = member.subscription?.contractUnit
        || (member.subscription?.billingCycle === 'annual' ? 'years' : 'months');
    const periodLength = Number(String(member.subscription?.contractPeriodCode || '').match(/(\d)$/)?.[1]);
    const existingContractLength = Number(member.subscription?.contractLength) || periodLength || 1;
    const existingBusinessId = member.subscription?.businessId || member.businessId || '';
    
    // Helper to format list items as tags
    const renderTags = (items) => {
        if (!items || !Array.isArray(items) || items.length === 0) return t.none;
        return `<div class="tag-list">${items.map(i => `<span class="tag">${esc(i)}</span>`).join('')}</div>`;
    };

    // Helper to render field
    const f = (val) => val ? esc(val) : '-';
    
    // Helper for yes/no translation
    const yn = (val) => {
        if (val === 'yes') return t.yes;
        if (val === 'no') return t.no;
        return f(val);
    };

    // Format Firestore timestamps
    const fmtDate = ts => crmDate(ts)?.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) ?? null;
    const fmtShortDate = ts => crmDate(ts)?.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) ?? null;
    const fmtTime = ts => crmDate(ts)?.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) ?? '';

    const registrationDate = fmtDate(member.createdAt);
    const registrationTime = fmtTime(member.createdAt);

    // ── Find Current Project ──
    const projects = member.projects || [];
    let currentProject = projects.find(p => p.id === selectedProjectId);
    
    // Fallback to legacy root fields if no project is found (e.g. before migration runs properly)
    if (!currentProject) {
        // stripUndefined: a client with no legacy root fields would otherwise
        // carry undefined values straight into the first write of this project.
        currentProject = stripUndefined({
            id: LEGACY_PROJECT_ID,
            name: member.company || member.name || D.defaultProjectName,
            projectUrl: member.projectUrl,
            projectStage: member.projectStage,
            financials: member.financials,
            reports: member.reports,
            timeline: member.timeline,
            projectDescription: member.projectDescription
        });
    }
    const chronologicalSubmissions = [...allSubmissions]
        .sort((a, b) => adminTimestampMillis(a.submittedAt || a.createdAt)
            - adminTimestampMillis(b.submittedAt || b.createdAt));
    const projectSubmissions = chronologicalSubmissions
        .filter(submission => submissionMatchesProject(submission, currentProject.id))
    const requestedSubmission = chronologicalSubmissions.find(submission => submission.id === selectedSubmissionId);
    const selectedSubmission = requestedSubmission
        || projectSubmissions[projectSubmissions.length - 1]
        || null;
    const submissionGroupKey = submission => canonicalProjectId(submission?.projectId);
    const submissionProjectLabel = submission => {
        const matchingProject = projects.find(project => projectIdsMatch(project.id, submission?.projectId));
        if (matchingProject) return matchingProject.name;
        if (isLegacyProjectId(submission?.projectId)) return historyCopy.accountOnboarding;
        return `${historyCopy.archivedProject} · ${String(submission.projectId)}`;
    };
    const submissionRepeatNumber = submission => chronologicalSubmissions
        .filter(candidate => submissionGroupKey(candidate) === submissionGroupKey(submission))
        .findIndex(candidate => candidate.id === submission.id) + 1;
    const onboarding = selectedSubmission?.formData || null;
    const submissionTimestamp = selectedSubmission?.submittedAt || selectedSubmission?.createdAt || null;
    const formVersion = Number(selectedSubmission?.formVersion) || 1;
    const onboardingDate = fmtDate(submissionTimestamp);
    const onboardingTime = fmtTime(submissionTimestamp);
    // El mismo predicado que usa el portal del cliente. Antes cada lado tenía
    // el suyo y no coincidían: el CRM daba por completado un onboarding que el
    // cliente veía como «Sin iniciar» en su propio portal.
    const projectOnboardingCompleted = isProjectOnboardingCompleted(
        currentProject, member, completedProjectIds(chronologicalSubmissions));

    // ── Prepare Financials & Reports data
    const fin = currentProject.financials || { projectCost: 0, maintenanceFee: 0, discount: '', status: 'prospect', currency: 'EUR' };
    const reports = currentProject.reports || [];
    // A document carrying an amount is a payment receipt filed in the wrong
    // place: the client sees it under Documents instead of Billing, and it
    // never reaches the payment ledger. These are the ones offered for moving.
    const pendingReceipts = reports.filter(report => Number.isFinite(parseFloat(report.amount)));
    const customTimeline = currentProject.timeline || [];
    const projectUrl = safeUrl(currentProject.projectUrl);
    
    const curSym = CURRENCY_SYMBOLS[fin.currency] || '€';

    // ── Build suspend button label
    const suspendBtnLabel = isSuspended
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="10"/></svg> ${esc(D.reactivateAccount)}`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg> ${esc(D.suspendAccount)}`;

    // ── Profile header ────────────────────────────────────────────────────
    const subscription = member.subscription || null;
    const subStatus = subscription?.planType ? subscriptionStatus(subscription) : null;
    const subStatusLabels = {
        active: 'Active', pending_payment: 'Payment pending',
        suspended: 'Suspended', canceled: 'Canceled', cancelled: 'Canceled'
    };
    const stageKey = currentProject.projectStage || member.projectStage
        || (member.role === 'prospect' ? 'prospect' : 'first_contact');
    const stageLabels = {
        prospect: 'Prospect',
        first_contact: t.stage_contact || 'First Contact',
        prototyping: t.stage_proto || 'Prototyping',
        development: t.stage_dev || 'Development',
        delivery: t.stage_delivery || 'Delivery',
        maintenance: t.stage_maint || 'Maintenance'
    };

    // El dinero cobrado sale del libro de pagos y sólo de ahí — lo mismo que ve
    // el cliente en su pestaña de facturación, y lo mismo que alimenta las dos
    // gráficas. Antes el KPI sumaba además los documentos con importe: cambiaba
    // al cambiar de proyecto (los pagos son de la cuenta, los documentos del
    // proyecto abierto) y contaba dos veces si el traslado al libro fallaba a
    // medias. Los comprobantes sin trasladar se avisan aparte, no se suman.
    const revenueLabel = formatRevenue(revenueByCurrency(allPayments), curSym, member.preferredCurrency);

    const kpiIcon = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${paths}</svg>`;

    const profileTabs = [
        { id: 'summary',    label: t.tab_summary },
        { id: 'billing',    label: t.tab_billing },
        { id: 'documents',  label: t.tab_documents,  count: reports.length },
        { id: 'onboarding', label: t.tab_onboarding, count: chronologicalSubmissions.length },
        { id: 'activity',   label: t.tab_activity }
    ];

    detailContent.innerHTML = `
        <button type="button" class="admin-profile-back" id="btn-profile-back">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
            ${esc(t.back_to_list)}
        </button>

        ${isSuspended ? `
        <div class="suspended-detail-banner">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
            This account has been suspended.
        </div>` : ''}
        <header class="admin-profile-header">
            <div class="admin-profile-avatar" aria-hidden="true">${esc(initials(member.name || member.company))}</div>
            <div class="admin-profile-identity">
                <h1>${esc(member.name || t.unnamed_client)}</h1>
                <p class="admin-profile-subtitle">
                    <span>${esc(member.company || t.no_company)}</span>
                    ${member.email ? `<a href="mailto:${esc(member.email)}">${esc(member.email)}</a>` : ''}
                    ${member.country ? `<span>${esc(member.country)}</span>` : ''}
                    ${registrationDate ? `<span>${esc(t.member_since)} ${esc(registrationDate)}</span>` : ''}
                </p>
                <div class="admin-profile-chips">
                    <span class="portal-status ${stageKey === 'prospect' ? 'is-neutral' : 'is-active'}">${esc(stageLabels[stageKey] || stageKey)}</span>
                    ${subStatus ? `<span class="portal-status ${esc(subStatus)}">${esc(subStatusLabels[subStatus] || subStatus)}</span>` : ''}
                    <span class="portal-status ${projectOnboardingCompleted ? 'is-success' : 'is-warning'}">${projectOnboardingCompleted ? esc(t.completed) : esc(t.pending)}</span>
                    ${subscription?.licenseCode ? `<span class="portal-status is-neutral">${esc(subscription.licenseCode)}</span>` : ''}
                    ${isSuspended ? `<span class="portal-status is-error">${esc(t.suspended_tag)}</span>` : ''}
                </div>
            </div>
            <div class="admin-profile-actions">
                <button type="button" id="btn-edit-profile" class="portal-button">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:1rem;height:1rem;"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    ${esc(t.edit_profile || 'Edit Profile')}
                </button>
                <button type="button" id="btn-download-pdf" class="portal-button">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:1rem;height:1rem;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                    ${esc(t.download_pdf)}
                </button>
                <button type="button" id="btn-suspend-toggle" class="portal-button ${isSuspended ? 'is-accent' : 'is-danger'}">
                    ${suspendBtnLabel}
                </button>
                <button type="button" id="btn-delete-profile-client" class="portal-button is-danger">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:1rem;height:1rem;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    ${esc(t.delete_contact || 'Delete contact')}
                </button>
            </div>
        </header>

        <div class="portal-kpi-grid">
            <div class="portal-kpi-card">
                <div class="portal-kpi-head">
                    <div class="portal-kpi-icon">${kpiIcon('<line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>')}</div>
                </div>
                <div class="portal-kpi-value">${esc(revenueLabel)}</div>
                <div class="portal-kpi-label">${esc(t.kpi_revenue)}</div>
            </div>
            <div class="portal-kpi-card${subStatus === 'active' ? ' is-success' : (subStatus ? ' is-warning' : '')}">
                <div class="portal-kpi-head">
                    <div class="portal-kpi-icon">${kpiIcon('<rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line>')}</div>
                </div>
                <div class="portal-kpi-value is-text">${esc(SUBSCRIPTION_PLANS[subscription?.planType]?.label || subscription?.planLabel || subscription?.planType || '—')}</div>
                <div class="portal-kpi-label">${esc(t.kpi_plan)}</div>
            </div>
            <div class="portal-kpi-card">
                <div class="portal-kpi-head">
                    <div class="portal-kpi-icon">${kpiIcon('<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M3 10h18"></path>')}</div>
                </div>
                <div class="portal-kpi-value is-text">${esc((subscription?.nextBillingDate && fmtShortDate(subscription.nextBillingDate)) || '—')}</div>
                <div class="portal-kpi-label">${esc(t.kpi_next_billing)}</div>
            </div>
            <div class="portal-kpi-card${projectOnboardingCompleted ? ' is-success' : ''}">
                <div class="portal-kpi-head">
                    <div class="portal-kpi-icon">${kpiIcon('<path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>')}</div>
                </div>
                <div class="portal-kpi-value">${chronologicalSubmissions.length}</div>
                <div class="portal-kpi-label">${esc(t.kpi_deliveries)}</div>
            </div>
        </div>

        ${projectOnboardingCompleted && (currentProject.projectStage || 'first_contact') === 'first_contact' ? `
        <div id="stage-suggestion-banner" style="display: flex; align-items: center; gap: 1rem; justify-content: space-between; flex-wrap: wrap; background: rgba(41, 151, 255, 0.07); border: 1px solid rgba(41, 151, 255, 0.25); border-radius: var(--radius-md); padding: 1rem 1.5rem; margin-bottom: 2rem;">
            <span style="font-size: 0.9rem;">${L.suggest_proto}</span>
            <button id="btn-suggest-prototyping" class="btn btn-outline" style="min-width: 170px;">${L.suggest_btn}</button>
        </div>
        ` : ''}
        ${projects.length > 1 ? `
        <div class="project-tabs" style="display: flex; gap: 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--glass-border);">
            ${projects.map((p, idx) => `
                <button class="project-tab-btn ${p.id === currentProject.id ? 'active' : ''}" data-project-id="${esc(p.id)}" style="background: none; border: none; padding: 0.5rem 1rem; color: ${p.id === currentProject.id ? 'var(--color-accent)' : 'var(--color-text-secondary)'}; cursor: pointer; border-bottom: ${p.id === currentProject.id ? '2px solid var(--color-accent)' : '2px solid transparent'};">
                    ${esc(p.name || `Proyecto ${idx + 1}`)}
                </button>
            `).join('')}
        </div>
        ` : ''}
        <nav class="portal-tabs" role="tablist" aria-label="${esc(member.name || '')}">
            ${profileTabs.map(tab => `
                <button type="button" role="tab" class="portal-tab" id="profile-tab-${tab.id}"
                    data-profile-tab="${tab.id}" aria-controls="profile-panel-${tab.id}"
                    aria-selected="${tab.id === _profileTab ? 'true' : 'false'}">
                    ${esc(tab.label)}${tab.count ? `<span class="portal-tab-count">${tab.count}</span>` : ''}
                </button>`).join('')}
        </nav>

        ${profileTabs.map(tab => `
            <div class="portal-tab-panel" role="tabpanel" id="profile-panel-${tab.id}"
                aria-labelledby="profile-tab-${tab.id}"${tab.id === _profileTab ? '' : ' hidden'}></div>`).join('')}
    `;

    // Every tab fills its own container, so an unbalanced tag inside one block
    // can never spill into the next one — the drawer used to carry two.
    const profilePanels = {
        summary: `
        <div class="detail-section" style="background: rgba(41, 151, 255, 0.05); padding: 1.5rem; border-radius: var(--radius-md); margin-bottom: 2rem; border: 1px solid rgba(41, 151, 255, 0.2);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 1rem;">
                <h3 style="color: var(--color-accent); margin:0;">${t.project_link_title}</h3>
                <button id="btn-edit-project" class="report-btn" title="${esc(D.edit)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button>
            </div>
            
            <div id="project-link-view">
                ${projectUrl ? `<a href="${esc(projectUrl)}" target="_blank" rel="noopener" style="color:#fff; text-decoration:underline; font-size:1.1rem;">${esc(projectUrl)}</a>` : `<span style="opacity:0.5;">-</span>`}
            </div>

            <div id="project-link-edit" style="display: none; gap: 1rem;">
                <input type="url" id="project-url-input" class="form-control" placeholder="${esc(D.projectUrlPlaceholder)}" value="${esc(currentProject.projectUrl || '')}" style="flex: 1;">
                <button id="btn-save-project" class="btn btn-primary">${t.save_link}</button>
            </div>
            <p id="project-save-msg" style="margin-top: 0.5rem; font-size: 0.9rem; display: none;">${t.saved}</p>
        </div>
        ${member.role === 'prospect' ? `
        <div class="detail-section" style="background: rgba(255, 171, 0, 0.05); padding: 1.5rem; border-radius: var(--radius-md); margin-bottom: 2rem; border: 1px solid rgba(255, 171, 0, 0.2);">
            <h3 style="color: #ffab00; margin-top:0; margin-bottom: 1rem;">${esc(D.prospectDetails)}</h3>
            <div style="margin-bottom: 1.5rem;">
                <label style="display:block; font-size:0.8rem; text-transform:uppercase; color:var(--color-text-secondary); margin-bottom:0.5rem;">${esc(D.projectDescription)}</label>
                <p style="margin:0; line-height: 1.5;">${f(currentProject.projectDescription)}</p>
            </div>
            
            ${(() => {
                // Linking used to demand a license code, so a registered client
                // without a subscription could never be merged. The obvious key
                // is the email, and it is preselected when it matches.
                const matchByEmail = registeredClientMatchingEmail(member.email);
                const options = registeredAgendaClients();
                return `
            <div style="display: flex; gap: 1rem; align-items: flex-end; flex-wrap: wrap;">
                <div style="flex: 1; min-width: 240px;">
                    <label style="display:block; font-size:0.8rem; text-transform:uppercase; color:var(--color-text-secondary); margin-bottom:0.5rem;">${esc(D.mergeInto)}</label>
                    <select id="prospect-link-target" class="form-control">
                        <option value="">${esc(D.selectClient)}</option>
                        ${options.map(client => `<option value="${esc(client.id)}" ${matchByEmail?.id === client.id ? 'selected' : ''}>${esc(client.name || client.company || client.email)}${client.email ? ` · ${esc(client.email)}` : ''}</option>`).join('')}
                    </select>
                </div>
                <button id="btn-link-prospect" class="btn btn-primary" style="background: #ffab00; color: #000; border-color: #ffab00;">${esc(D.mergeAction)}</button>
            </div>
            ${matchByEmail ? `<p style="margin-top:0.5rem; font-size:0.85rem; color:#00c875;">${esc(D.sameEmail(matchByEmail.name || matchByEmail.company || matchByEmail.email))}</p>` : ''}
            <p id="prospect-link-msg" style="margin-top: 0.5rem; font-size: 0.9rem; display: none; color: #00c875;">${esc(D.linkedOk)}</p>`;
            })()}
        </div>
        ` : ''}
        ${currentProject.prospectInquiry ? `
        <div class="detail-section" style="background: rgba(255, 171, 0, 0.05); padding: 1.25rem 1.5rem; border-radius: var(--radius-md); margin-bottom: 2rem; border: 1px solid rgba(255, 171, 0, 0.2);">
            <h3 style="color: #ffab00; margin-top:0; margin-bottom: 0.75rem;">${esc(D.originalEnquiry)}</h3>
            <div class="info-grid">
                <div class="info-item"><label>${esc(D.name)}</label><span>${f(currentProject.prospectInquiry.name)}</span></div>
                <div class="info-item"><label>${esc(D.company)}</label><span>${f(currentProject.prospectInquiry.company)}</span></div>
                <div class="info-item"><label>${esc(D.email)}</label><span>${f(currentProject.prospectInquiry.email)}</span></div>
                <div class="info-item"><label>${esc(D.received)}</label><span>${esc(formatAdminDate(currentProject.prospectInquiry.receivedAt) || '—')}</span></div>
            </div>
            ${currentProject.prospectInquiry.description ? `<p style="margin:1rem 0 0; line-height:1.5;">${f(currentProject.prospectInquiry.description)}</p>` : ''}
        </div>
        ` : ''}
        <!-- ── Project Pipeline & Revenue ── -->
        <div class="detail-section" style="margin-bottom: 2rem;">
            <div style="display:flex; justify-content:space-between; align-items:flex-end; border-bottom: 1px solid var(--glass-border); padding-bottom: 0.5rem; margin-bottom: 1.5rem;">
                <h3 style="color: var(--color-accent); margin:0;">${esc(D.activityAndNotes)}</h3>
            </div>
            
            <!-- Pipeline / Stepper -->
            <div class="project-pipeline-container" style="margin-bottom: 2rem;">
                <label style="display:block; font-size:0.8rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-secondary); margin-bottom:1rem; font-weight:600;">${esc(D.currentStage)}</label>
                <div class="pipeline-stepper" id="pipeline-stepper-ui">
                    ${['prospect', 'first_contact', 'prototyping', 'development', 'delivery', 'maintenance'].map((stage, idx, arr) => {
                        const defaultStage = member.role === 'prospect' ? 'prospect' : 'first_contact';
                        const currentStageIdx = arr.indexOf(currentProject?.projectStage || member.projectStage || defaultStage);
                        const isCompleted = idx < currentStageIdx;
                        const isActive = idx === currentStageIdx;
                        let statusClass = isActive ? 'active' : (isCompleted ? 'completed' : 'pending');
                        const labels = {
                            prospect: 'Prospect',
                            first_contact: t.stage_contact || 'First Contact',
                            prototyping: t.stage_proto || 'Prototyping',
                            development: t.stage_dev || 'Development',
                            delivery: t.stage_delivery || 'Delivery',
                            maintenance: t.stage_maint || 'Maintenance'
                        };
                        return `
                        <div class="pipeline-step ${statusClass}" data-stage="${stage}">
                            <div class="step-circle">${isCompleted ? '✓' : (idx + 1)}</div>
                            <div class="step-label">${labels[stage]}</div>
                            ${idx < arr.length - 1 ? '<div class="step-line"></div>' : ''}
                        </div>`;
                    }).join('')}
                </div>
                <div id="pipeline-save-msg" style="display:none; color:#00c875; font-size:0.85rem; margin-top:0.5rem;">${t.saved}</div>
            </div>


            <!-- Global Revenue Chart -->
            <div class="client-revenue-container">
                <label style="display:block; font-size:0.8rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-secondary); margin-bottom:1rem; font-weight:600;">${esc(D.incomeOverview)}</label>
                <div style="height: 200px; width: 100%; position: relative;">
                    <canvas id="clientRevenueChart"></canvas>
                </div>
            </div>
        </div>
        `,
        billing: `
        <!-- ── Financials & Reports ── -->
        <div class="detail-section" style="margin-bottom: 2rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 1px solid var(--glass-border); padding-bottom: 0.5rem; margin-bottom: 1rem;">
                <h3 style="color: var(--color-accent); margin:0;">${esc(D.financialsBilling)}</h3>
                <button id="btn-edit-fin" class="report-btn" title="${esc(D.edit)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button>
            </div>
            
            <div id="fin-view-mode">
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap:1rem; background:rgba(0,0,0,0.15); padding:1rem; border-radius:var(--radius-sm); margin-bottom:2rem;">
                    <div><div style="font-size:0.75rem; color:var(--color-text-secondary); text-transform:uppercase;">${t.project_cost}</div><div style="font-size:1.2rem; font-weight:700;">${curSym}${esc(fin.projectCost)}</div></div>
                    <div><div style="font-size:0.75rem; color:var(--color-text-secondary); text-transform:uppercase;">${t.monthly_fee}</div><div style="font-size:1.2rem; font-weight:700;">${curSym}${esc(fin.maintenanceFee)}</div></div>
                    <div><div style="font-size:0.75rem; color:var(--color-text-secondary); text-transform:uppercase;">${t.discount}</div><div style="font-size:1.2rem; font-weight:700;">${esc(fin.discount || '-')}</div></div>
                    <div><div style="font-size:0.75rem; color:var(--color-text-secondary); text-transform:uppercase;">${esc(D.status)}</div><div style="font-size:1rem; font-weight:500; color:var(--color-accent);">${esc(t['status_' + (fin.status === 'active_maintenance' ? 'active' : fin.status === 'free_tier' ? 'free' : fin.status === 'development' ? 'dev' : 'prospect')] || fin.status)}</div></div>
                </div>
            </div>

            <div id="fin-edit-mode" style="display:none;">
                <div class="fin-card-grid">
                    <div class="fin-card">
                        <label>${t.project_cost}</label>
                        <input type="number" id="fin-cost" value="${esc(fin.projectCost)}">
                        <span class="currency-symbol">${curSym}</span>
                    </div>
                    <div class="fin-card">
                        <label>${t.monthly_fee}</label>
                        <input type="number" id="fin-fee" value="${esc(fin.maintenanceFee)}">
                        <span class="currency-symbol">${curSym}</span>
                    </div>
                    <div class="fin-card">
                        <label>${t.discount}</label>
                        <input type="text" id="fin-discount" value="${esc(fin.discount || '')}" placeholder="${esc(D.discountPlaceholder)}">
                    </div>
                </div>
                
                <div style="display: flex; gap: 1rem; margin-bottom: 2rem;">
                    <select id="fin-currency" class="form-control" style="max-width: 120px; background: rgba(255,255,255,0.05); border: 1px solid var(--glass-border);">
                        <option value="EUR" ${(!fin.currency || fin.currency === 'EUR') ? 'selected' : ''}>${esc(D.currencyEur)}</option>
                        <option value="USD" ${fin.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                        <option value="CRC" ${fin.currency === 'CRC' ? 'selected' : ''}>${esc(D.currencyCrc)}</option>
                    </select>
                    <select id="fin-status" class="form-control" style="max-width: 200px; background: rgba(255,255,255,0.05); border: 1px solid var(--glass-border);">
                        <option value="prospect" ${fin.status === 'prospect' ? 'selected' : ''}>${t.status_prospect}</option>
                        <option value="development" ${fin.status === 'development' ? 'selected' : ''}>${t.status_dev}</option>
                        <option value="free_tier" ${fin.status === 'free_tier' ? 'selected' : ''}>${t.status_free}</option>
                        <option value="active_maintenance" ${fin.status === 'active_maintenance' ? 'selected' : ''}>${t.status_active}</option>
                    </select>
                    <button id="btn-save-financials" class="btn btn-primary">${t.save_financials}</button>
                    <span id="fin-save-msg" style="display:none; align-self:center; font-size: 0.85rem; color: #00c875;">${t.saved}</span>
                </div>
            </div>

        </div>
        <!-- ── SUBSCRIPTION MANAGEMENT (Admin) ── -->
        <div class="detail-section" style="margin-bottom: 2rem; border: 1px solid rgba(41,151,255,0.25); border-radius: var(--radius-md); padding: 1.5rem; background: rgba(41,151,255,0.04);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.25rem; border-bottom:1px solid var(--glass-border); padding-bottom:0.75rem;">
                <h3 style="color:var(--color-accent); margin:0;">${esc(D.subscriptionManagement)}</h3>
                ${(() => {
                    const sub = member.subscription;
                    if (!sub || !sub.planType) return `<span style="font-size:0.8rem;color:var(--color-text-secondary);">${esc(D.noSubscription)}</span>`;
                    const status = subscriptionStatus(sub);
                    const statusColors = { active: '#00c875', pending_payment: '#ffaa00', suspended: '#ff4444', canceled: '#ff4444', cancelled: '#ff4444' };
                    const color = statusColors[status] || '#888';
                    return `<span style="font-size:0.8rem;font-weight:700;color:${color};">● ${esc((status || '').replace('_', ' ').toUpperCase())}</span>`;
                })()}
            </div>

            ${(() => {
                const sub = member.subscription;
                if (sub && sub.planType) {
                    const status = subscriptionStatus(sub);
                    const statusLabels = {
                        active: D.statusActive, pending_payment: D.statusPaymentPending,
                        suspended: D.statusSuspended, canceled: D.statusCanceled, cancelled: D.statusCanceled
                    };
                    const statusColors = { active: '#00c875', pending_payment: '#ffaa00', suspended: '#ff4444', canceled: '#ff4444', cancelled: '#ff4444' };
                    const col = statusColors[status] || '#888';
                    const sourceLabel = sub.source === 'legacy' ? ui().licenses.legacy : D.originManual;
                    return `
                    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:1rem;margin-bottom:1.5rem;">
                        <div style="background:var(--glass-bg);border:1px solid var(--glass-border);border-radius:8px;padding:1rem;">
                            <div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--color-text-secondary);margin-bottom:0.3rem;">${esc(D.plan)}</div>
                            <div style="font-size:0.9rem;font-weight:700;color:var(--color-accent);">${esc(planLabel(sub.planType, sub.planLabel || sub.planType))}</div>
                        </div>
                        <div style="background:var(--glass-bg);border:1px solid var(--glass-border);border-radius:8px;padding:1rem;">
                            <div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--color-text-secondary);margin-bottom:0.3rem;">${esc(D.status)}</div>
                            <div style="font-size:0.9rem;font-weight:700;color:${col};">${esc(statusLabels[status] || status)}</div>
                        </div>
                        <div style="background:var(--glass-bg);border:1px solid var(--glass-border);border-radius:8px;padding:1rem;">
                            <div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--color-text-secondary);margin-bottom:0.3rem;">${esc(D.origin)}</div>
                            <div style="font-size:0.9rem;font-weight:700;color:var(--color-platinum);">${sourceLabel}</div>
                        </div>
                        <div style="background:var(--glass-bg);border:1px solid var(--glass-border);border-radius:8px;padding:1rem;">
                            <div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--color-text-secondary);margin-bottom:0.3rem;">${esc(D.contract)}</div>
                            <div style="font-size:0.9rem;font-weight:700;color:var(--color-platinum);">${esc(sub.contractPeriodCode || (sub.billingCycle === 'annual' ? 'ANL1' : 'M3N1'))}</div>
                        </div>
                        <div style="background:var(--glass-bg);border:1px solid var(--glass-border);border-radius:8px;padding:1rem;">
                            <div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--color-text-secondary);margin-bottom:0.3rem;">${esc(D.businessId)}</div>
                            <div style="font-size:0.9rem;font-weight:700;color:var(--color-platinum);font-family:monospace;">${esc(sub.businessId || member.businessId || '—')}</div>
                        </div>
                        <div style="background:var(--glass-bg);border:1px solid var(--glass-border);border-radius:8px;padding:1rem;">
                            <div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--color-text-secondary);margin-bottom:0.3rem;">${esc(D.licenseCode)}</div>
                            <div style="font-size:0.8rem;font-weight:700;color:var(--color-accent);font-family:monospace;letter-spacing:0.05em;">${esc(sub.licenseCode || '—')}</div>
                        </div>
                        <div style="background:var(--glass-bg);border:1px solid var(--glass-border);border-radius:8px;padding:1rem;">
                            <div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--color-text-secondary);margin-bottom:0.3rem;">${esc(D.nextBilling)}</div>
                            <div style="font-size:0.9rem;color:var(--color-platinum);">${sub.nextBillingDate ? fmtDate(sub.nextBillingDate) : '—'}</div>
                        </div>
                    </div>

                    <!-- Correcting the live subscription, without reissuing the
                         license: plan and contract changes go through the form
                         below, which regenerates the deterministic code. -->
                    <div style="display:flex;gap:1rem;align-items:flex-end;flex-wrap:wrap;margin-bottom:1.5rem;padding-bottom:1.5rem;border-bottom:1px solid var(--glass-border);">
                        <div style="flex:1;min-width:150px;">
                            <label style="display:block;font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--color-text-secondary);margin-bottom:0.4rem;">${esc(D.status)}</label>
                            <select id="sub-edit-status" class="form-control" style="background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);">
                                ${['active', 'pending_payment', 'suspended', 'canceled'].map(value =>
                                    `<option value="${value}" ${status === value ? 'selected' : ''}>${esc(statusLabels[value] || value)}</option>`).join('')}
                            </select>
                        </div>
                        <div style="flex:1;min-width:150px;">
                            <label style="display:block;font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--color-text-secondary);margin-bottom:0.4rem;">${esc(D.nextBillingDate)}</label>
                            <input type="date" id="sub-edit-next-billing" class="form-control" value="${esc(adminDateInputValue(sub.nextBillingDate))}" style="background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);">
                        </div>
                        <button id="btn-save-subscription" class="btn btn-outline">${esc(D.saveChanges)}</button>
                        <span id="sub-edit-msg" style="display:none;color:#00c875;font-size:0.85rem;align-self:center;"></span>
                    </div>`;
                }
                return '';
            })()}

            <!-- Manual Assignment Form -->
            <div id="sub-assign-form">
                <h4 style="margin-bottom:1rem;font-size:0.9rem;color:var(--color-platinum);">
                    ${esc(member.subscription ? `${D.registerExternalPayment} / ${D.updateSubscription}` : D.activateFromExternal)}
                </h4>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:1rem;margin-bottom:1rem;">
                    <div>
                        <label style="display:block;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-secondary);margin-bottom:0.4rem;">${esc(D.plan)}</label>
                        <select id="sub-plan-select" class="form-control" style="background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);">
                            <option value="hosting"      ${member.subscription?.planType === 'hosting'      ? 'selected' : ''}>${esc(D.planHosting)}</option>
                            <option value="basic"        ${member.subscription?.planType === 'basic'        ? 'selected' : ''}>${esc(D.planPresence)}</option>
                            <option value="preferential" ${member.subscription?.planType === 'preferential' ? 'selected' : ''}>${esc(D.planInfrastructure)}</option>
                            <option value="advanced"     ${member.subscription?.planType === 'advanced'     ? 'selected' : ''}>${esc(D.planEcosystem)}</option>
                        </select>
                    </div>
                    <div>
                        <label style="display:block;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-secondary);margin-bottom:0.4rem;">${esc(D.contractUnit)}</label>
                        <select id="sub-contract-unit" class="form-control" style="background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);">
                            <option value="months" ${existingContractUnit === 'months' ? 'selected' : ''}>${esc(D.unitMonths)}</option>
                            <option value="years"  ${existingContractUnit === 'years'  ? 'selected' : ''}>${esc(D.unitYears)}</option>
                        </select>
                    </div>
                    <div>
                        <label style="display:block;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-secondary);margin-bottom:0.4rem;">${esc(D.contractLength)}</label>
                        <select id="sub-contract-length" class="form-control" style="background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);">
                            ${Array.from({ length: 9 }, (_, index) => {
                                const length = index + 1;
                                return `<option value="${length}" ${existingContractLength === length ? 'selected' : ''}>${length}</option>`;
                            }).join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-secondary);margin-bottom:0.4rem;">${esc(D.businessIdentification)}</label>
                        <input type="text" inputmode="numeric" autocomplete="off" id="sub-business-id" class="form-control" value="${esc(existingBusinessId)}" placeholder="321979257" style="background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);">
                    </div>
                    <div>
                        <label style="display:block;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-secondary);margin-bottom:0.4rem;">${esc(D.paymentDate)}</label>
                        <input type="date" id="sub-start-date" class="form-control" value="${new Date().toISOString().split('T')[0]}" style="background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);">
                    </div>
                    <div>
                        <label style="display:block;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-secondary);margin-bottom:0.4rem;">${esc(D.amountPaid)}</label>
                        <div style="display:flex;gap:0.25rem;">
                            <input type="number" id="sub-amount" class="form-control" placeholder="70" style="flex:1;background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);">
                            <select id="sub-currency" style="width:60px;background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);padding:0.65rem 0.25rem;border-radius:var(--radius-sm);color:var(--color-text-primary);font-size:0.85rem;" ${member.preferredCurrency ? 'disabled' : ''}>
                                ${member.preferredCurrency ? `
                                    <option value="${member.preferredCurrency}" selected>${CURRENCY_SYMBOLS[member.preferredCurrency] || member.preferredCurrency}</option>
                                ` : `
                                    <option value="EUR" selected>€</option>
                                    <option value="USD">$</option>
                                    <option value="CRC">₡</option>
                                `}
                            </select>
                        </div>
                    </div>
                    <div style="margin-top: 1rem;">
                        <label style="display:block;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-secondary);margin-bottom:0.4rem;">${esc(D.paymentTitle)}</label>
                        <input type="text" id="sub-title" class="form-control" placeholder="${esc(D.paymentTitlePlaceholder)}" style="background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);">
                    </div>
                </div>
                <div id="sub-license-preview" style="margin:-0.25rem 0 1rem;font:600 0.78rem/1.4 monospace;color:var(--color-accent);"></div>
                <div style="margin-bottom:1rem;">
                    <label style="display:block;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-secondary);margin-bottom:0.4rem;">${esc(D.invoicePdf)}</label>
                    ${fileDropzone('sub-invoice-file', 'sub-invoice-label', t.choose_file)}
                    ${uploadProgress('sub-invoice')}
                </div>
                <div style="display:flex;gap:1rem;align-items:center;">
                    <button id="btn-assign-subscription" class="btn btn-primary">
                        ${esc(member.subscription ? D.registerExternalPayment : D.activateSubscription)}
                    </button>
                    <span id="sub-assign-msg" style="display:none;color:#00c875;font-size:0.875rem;"></span>
                </div>
            </div>

            <!-- Payment History for this client -->
            <div id="sub-payment-history">
                <h4 class="payment-history-title">${esc(t.payment_history)}</h4>
                <div id="sub-payment-list">${renderPaymentHistory(allPayments, t)}</div>
                ${pendingReceipts.length ? `
                <div class="portal-notice is-warning receipts-notice">
                    <div class="portal-notice-text">${esc(t.receipts_elsewhere(pendingReceipts.length))}</div>
                    <button type="button" class="portal-button is-accent" data-move-receipts="all">${esc(t.move_receipts)}</button>
                </div>` : ''}
            </div>
        </div>
        `,
        documents: `
        <div class="detail-section" style="margin-bottom: 2rem;">
            <h3 style="color: var(--color-accent); border-bottom: 1px solid var(--glass-border); padding-bottom: 0.5rem; margin-bottom: 1rem;">${t.invoices_reports}</h3>
            
            ${pendingReceipts.length ? `
            <div class="portal-notice is-warning receipts-notice">
                <div class="portal-notice-text">${esc(t.receipts_here(pendingReceipts.length))}</div>
                <button type="button" class="portal-button is-accent" data-move-receipts="all">${esc(t.move_receipts)}</button>
            </div>` : ''}

            <div class="report-list" id="report-list-container">
                ${reports.length === 0 ? `<p class="payment-history-empty">${esc(t.no_reports)}</p>` : ''}
                ${reports.map((r, i) => `
                    <div class="report-item">
                        <div class="report-info">
                            <svg class="report-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                            <div>
                                <div class="report-title">${esc(r.title)}</div>
                                <div class="report-date">
                                    ${esc(r.date)} ${r.amount ? `&middot; <strong style="color:var(--color-accent)">${CURRENCY_SYMBOLS[r.currency] || curSym}${esc(r.amount)}</strong>` : ''}
                                </div>
                            </div>
                        </div>
                        <div class="report-actions">
                            ${Number.isFinite(parseFloat(r.amount)) ? `<button type="button" class="report-btn btn-move-receipt" data-index="${i}" title="${esc(t.move_receipt_one)}">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
                            </button>` : ''}
                            ${safeUrl(r.url) ? `<a href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener" class="report-btn" title="${esc(D.viewDownload)}">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                            </a>` : ''}
                            <button class="report-btn btn-delete btn-delete-report" data-index="${i}" title="${esc(D.delete)}">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
            
            <div class="report-upload-card">
                <h4>${t.upload_new}</h4>
                <div class="report-inputs-grid">
                    <input type="text" id="report-title-input" placeholder="${t.title_placeholder}">
                    <input type="date" id="report-date-input" title="${esc(D.date)}">
                    <div style="display:flex; gap:0.25rem;">
                        <input type="number" id="report-amount-input" placeholder="${t.amount_placeholder}" style="flex:1;">
                        <select id="report-currency-input" style="width: 60px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--glass-border); padding: 0.65rem 0.25rem; border-radius: var(--radius-sm); color: var(--color-text-primary); font-size: 0.85rem;">
                            <option value="EUR" ${(!(fin.currency || member.preferredCurrency) || (fin.currency || member.preferredCurrency) === 'EUR') ? 'selected' : ''}>€</option>
                            <option value="USD" ${(fin.currency || member.preferredCurrency) === 'USD' ? 'selected' : ''}>$</option>
                            <option value="CRC" ${(fin.currency || member.preferredCurrency) === 'CRC' ? 'selected' : ''}>₡</option>
                        </select>
                    </div>
                </div>
                <div class="report-upload-footer">
                    ${fileDropzone('report-file-input', 'report-file-name-label', t.choose_file)}
                    <button id="btn-add-report" class="btn btn-primary">${t.upload_btn}</button>
                </div>
                ${uploadProgress('report')}
                <div id="report-upload-alert" class="portal-alert is-error" hidden role="alert"></div>
            </div>
        </div>
        `,
        onboarding: `
        <div class="onboarding-history">
            <div class="onboarding-history-head">
                <div>
                    <h3>${esc(historyCopy.submissionsTitle)}</h3>
                    <p>${esc(historyCopy.submissionsHelp)}</p>
                    <p class="onboarding-session-hint">${L.session_hint}</p>
                </div>
                <div class="onboarding-history-aside">
                    <span class="onboarding-history-count">${esc(historyCopy.submissionsCount(chronologicalSubmissions.length))}</span>
                    <a class="btn btn-primary" href="${esc(onboardingSessionUrl(userId, member, currentProject.id, projectSubmissions.length > 0))}">
                        ${projectSubmissions.length ? L.session_update : L.session_fill}
                    </a>
                </div>
            </div>
            ${chronologicalSubmissions.length ? `
                <div class="submission-timeline" role="tablist" aria-label="${esc(historyCopy.submissionsTitle)}">
                    ${chronologicalSubmissions.map(submission => {
                        const timestamp = submission.submittedAt || submission.createdAt || null;
                        const isSelected = submission.id === selectedSubmission?.id;
                        return `<button type="button" role="tab" aria-selected="${isSelected ? 'true' : 'false'}"
                            class="submission-selector ${isSelected ? 'is-active' : ''}"
                            data-submission-id="${esc(submission.id)}">
                            <strong>${esc(historyCopy.submission)} #${submissionRepeatNumber(submission)}</strong>
                            <span>${esc(submissionProjectLabel(submission))}</span>
                            <span>${esc(fmtDate(timestamp) || '—')} ${esc(fmtTime(timestamp) || '')}</span>
                            <span>${esc(historyCopy.formVersion)}${Number(submission.formVersion) || 1}</span>
                        </button>`;
                    }).join('')}
                </div>` : `<p class="timeline-empty">${esc(t.onboarding_empty)}</p>`}
        </div>

        ${selectedSubmission ? `<div class="submission-selected-meta">
            <span><strong>${esc(historyCopy.submission)} #${submissionRepeatNumber(selectedSubmission)}</strong></span>
            <span>${esc(submissionProjectLabel(selectedSubmission))}</span>
            <span>${esc(onboardingDate || '—')} ${esc(onboardingTime || '')}</span>
            <span>${esc(historyCopy.formVersion)}${formVersion}</span>
        </div>` : ''}
        <div id="pdf-content-wrapper">
            ${onboarding ? (Number(formVersion) >= 2 ? renderOnboardingV2(onboarding) : `
            <!-- Step 1: Primary Contact Info -->
            <div class="detail-section">
                <h3>${t.step1_title}</h3>
                <div class="info-grid">
                    <div class="info-item"><label>${t.full_name}</label><span>${f(onboarding?.contact_name || member.name)}</span></div>
                    <div class="info-item"><label>${t.role_pos}</label><span>${f(onboarding?.contact_role)}</span></div>
                    <div class="info-item"><label>${t.email}</label><span>${f(onboarding?.contact_email || member.email)}</span></div>
                    <div class="info-item"><label>${t.country}</label><span>${f(onboarding?.contact_country)}</span></div>
                    <div class="info-item"><label>${t.phone_wa}</label><span>${f(onboarding?.contact_phone)}</span></div>
                </div>
            </div>

            <!-- Step 2: Company Information -->
            <div class="detail-section">
                <h3>${t.step2_title}</h3>
                <div class="info-grid" style="margin-bottom: 1rem;">
                    <div class="info-item"><label>${t.company_name}</label><span>${f(onboarding?.company_name || member.company)}</span></div>
                    <div class="info-item"><label>${t.industry_sector}</label><span>${f(onboarding?.company_sector)}</span></div>
                    <div class="info-item"><label>${t.org_size}</label><span>${f(onboarding?.company_size)}</span></div>
                    <div class="info-item"><label>${t.curr_website}</label><span>${f(onboarding?.company_website)}</span></div>
                </div>
                <div class="info-item">
                    <label>${t.business_desc}</label>
                    <p>${f(onboarding?.company_description)}</p>
                </div>
            </div>

            <!-- Step 3: Interests & Needs -->
            <div class="detail-section">
                <h3>${t.step3_title}</h3>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.services_interest}</label>
                    ${renderTags(onboarding?.interests)}
                </div>
                <div class="info-item">
                    <label>${t.main_needs}</label>
                    ${renderTags(onboarding?.main_need)}
                </div>
            </div>

            <!-- Step 4: Project Stage -->
            <div class="detail-section">
                <h3>${t.step4_title}</h3>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.curr_stage}</label>
                    ${renderTags(onboarding?.project_stage)}
                </div>
                <div class="info-grid">
                    <div class="info-item"><label>${t.prev_provider}</label><span>${yn(onboarding?.previous_provider)}</span></div>
                    ${onboarding?.previous_provider === 'yes' ? `
                        <div class="info-item"><label>${t.provider_name}</label><span>${f(onboarding?.provider_name)}</span></div>
                    ` : `
                        <div class="info-item"><label>${t.no_provider_reason}</label><span>${f(onboarding?.no_previous_provider_reason)}</span></div>
                    `}
                </div>
                ${onboarding?.previous_provider === 'yes' ? `
                    <div style="margin-top: 1rem;">
                        <div class="info-item"><label>${t.prev_experience}</label><p>${f(onboarding?.previous_experience)}</p></div>
                        <div class="info-item" style="margin-top: 0.5rem;"><label>${t.improvement_wishes}</label><p>${f(onboarding?.improvement_wishes)}</p></div>
                    </div>
                ` : ''}
            </div>

            <!-- Step 5: Problems & Objectives -->
            <div class="detail-section">
                <h3>${t.step5_title}</h3>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.company_vision}</label>
                    <p>${f(onboarding?.company_vision)}</p>
                </div>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.company_mission}</label>
                    <p>${f(onboarding?.company_mission)}</p>
                </div>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.prob_solve}</label>
                    <p>${f(onboarding?.problem_description)}</p>
                </div>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.goal_desc}</label>
                    <p>${f(onboarding?.goal_description)}</p>
                </div>
                <div class="info-item">
                    <label>${t.main_priorities}</label>
                    ${renderTags(onboarding?.main_priority)}
                </div>
            </div>

            <!-- Step 6: Digital Presence -->
            <div class="detail-section">
                <h3>${t.step6_title}</h3>
                <div class="info-grid" style="margin-bottom: 1.5rem;">
                    <div class="info-item"><label>${t.curr_site_status}</label><span>${f(onboarding?.has_website)}</span></div>
                    <div class="info-item"><label>${t.active_assets}</label>${renderTags(onboarding?.current_assets)}</div>
                </div>
                <div class="info-item">
                    <label>${t.curr_frustrations}</label>
                    ${renderTags(onboarding?.frustrations)}
                </div>
            </div>

            <!-- Step 7: Audience -->
            <div class="detail-section">
                <h3>${t.step7_title}</h3>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.ideal_customer}</label>
                    <p>${f(onboarding?.ideal_customer)}</p>
                </div>
                <div class="info-item">
                    <label>${t.target_categories}</label>
                    ${renderTags(onboarding?.target_audience)}
                </div>
            </div>

            <!-- Step 8: Functional Scope -->
            <div class="detail-section">
                <h3>${t.step8_title}</h3>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.req_features}</label>
                    ${renderTags(onboarding?.features)}
                </div>
                <div class="info-grid">
                    <div class="info-item"><label>${t.web_sections_req}</label>${renderTags(onboarding?.web_sections)}</div>
                    <div class="info-item"><label>${t.app_intended_users}</label>${renderTags(onboarding?.app_users)}</div>
                </div>
                <div class="info-item" style="margin-top: 1rem;">
                    <label>${t.other_func_req}</label>
                    <p>${f(onboarding?.features_other || onboarding?.web_sections_other)}</p>
                </div>
            </div>

            <!-- Step 9: Available Content -->
            <div class="detail-section">
                <h3>${t.step9_title}</h3>
                <div class="info-grid">
                    <div class="info-item"><label>${t.texts_ready}</label><span>${f(onboarding?.content_texts)}</span></div>
                    <div class="info-item"><label>${t.visuals_ready}</label><span>${f(onboarding?.content_visuals)}</span></div>
                    <div class="info-item"><label>${t.branding_ready}</label><span>${f(onboarding?.content_branding)}</span></div>
                </div>
            </div>

            <!-- Step 10: Brand Style -->
            <div class="detail-section">
                <h3>${t.step10_title}</h3>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.brand_feeling}</label>
                    ${renderTags(onboarding?.brand_feeling)}
                </div>
                <div class="info-item">
                    <label>${t.design_avoid}</label>
                    <p>${f(onboarding?.design_avoids)}</p>
                </div>
            </div>

            <!-- Step 11: Integrations -->
            <div class="detail-section">
                <h3>${t.step11_title}</h3>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.tools_integrate}</label>
                    ${renderTags(onboarding?.integrations)}
                </div>
                <div class="info-item">
                    <label>${t.integ_workflow}</label>
                    <p>${f(onboarding?.integration_desc)}</p>
                </div>
            </div>

            <!-- Step 12: Operations & Admin -->
            <div class="detail-section">
                <h3>${t.step12_title}</h3>
                <div class="info-grid">
                    <div class="info-item"><label>${t.who_updates}</label><span>${f(onboarding?.ops_updates)}</span></div>
                    <div class="info-item"><label>${t.change_freq}</label><span>${f(onboarding?.ops_frequency)}</span></div>
                    <div class="info-item"><label>${t.ongoing_support}</label><span>${f(onboarding?.support_interest)}</span></div>
                </div>
            </div>

            <!-- Step 13: Security & Performance -->
            <div class="detail-section">
                <h3>${t.step13_title}</h3>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.tech_priorities}</label>
                    ${renderTags(onboarding?.tech_priorities)}
                </div>
                <div class="info-item">
                    <label>${t.past_tech_problems}</label>
                    ${renderTags(onboarding?.past_problems)}
                </div>
            </div>

            <!-- Step 14: SEO & Visibility -->
            <div class="detail-section">
                <h3>${t.step14_title}</h3>
                <div class="info-item">
                    <label>${t.seo_priority_lvl}</label>
                    <span>${f(onboarding?.seo_priority)}</span>
                </div>
            </div>

            <!-- Step 15: Time & Urgency -->
            <div class="detail-section">
                <h3>${t.step15_title}</h3>
                <div class="info-grid">
                    <div class="info-item"><label>${t.pref_start}</label><span>${f(onboarding?.start_time)}</span></div>
                    <div class="info-item"><label>${t.spec_deadline}</label><span>${onboarding?.has_deadline === 'yes' ? f(onboarding?.deadline_date) : t.no}</span></div>
                    <div class="info-item"><label>${t.urgency_lvl}</label><span>${f(onboarding?.urgency)}</span></div>
                </div>
            </div>

            <!-- Step 16: Budget -->
            <div class="detail-section">
                <h3>${t.step16_title}</h3>
                <div class="info-grid">
                    <div class="info-item"><label>${t.invest_range}</label><span style="color: var(--color-accent); font-weight: bold;">${f(onboarding?.budget_range)}</span></div>
                    <div class="info-item"><label>${t.payment_pref}</label>${renderTags(onboarding?.payment_pref)}</div>
                </div>
            </div>

            <!-- Step 17: Decision Making -->
            <div class="detail-section">
                <h3>${t.step17_title}</h3>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.decision_makers}</label>
                    ${renderTags(onboarding?.decision_makers)}
                </div>
                <div class="info-grid">
                    <div class="info-item"><label>${t.referral_source}</label><span>${f(onboarding?.referral_source)}</span></div>
                    <div class="info-item"><label>${t.trust_factor}</label><span>${f(onboarding?.trust_factor)}</span></div>
                </div>
            </div>

            <!-- Step 18: Final Thoughts -->
            <div class="detail-section">
                <h3>${t.step18_title}</h3>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.impact_success}</label>
                    <p>${f(onboarding?.success_impact)}</p>
                </div>
                <div class="info-item" style="margin-bottom: 1.5rem;">
                    <label>${t.main_project_worries}</label>
                    <p>${f(onboarding?.project_worries)}</p>
                </div>
                <div class="info-item">
                    <label>${t.ideal_exp_replicate}</label>
                    <p>${f(onboarding?.ideal_experience)}</p>
                </div>
            </div>

            <!-- Step 19: Privacy & Consent -->
            <div class="detail-section">
                <h3>${t.step19_title}</h3>
                <div class="info-grid">
                    <div class="info-item"><label>${t.privacy_consent}</label><span>${onboarding?.privacy_consent ? t.accepted : t.not_found}</span></div>
                    <div class="info-item"><label>${t.marketing_consent}</label><span>${onboarding?.marketing_consent ? t.accepted : t.rejected}</span></div>
                </div>
            </div>
            `) : `
                <div style="padding: 2rem; text-align: center; color: var(--color-text-secondary); background: var(--glass-bg); border-radius: var(--radius-md); border: 1px solid var(--glass-border); margin-top: 1rem;">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 48px; height: 48px; margin-bottom: 1rem; opacity: 0.5;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                    <p style="font-size: 1.1rem; opacity: 0.8;">${t.onboarding_empty}</p>
                </div>
            `}
        </div>
        <!-- ── Guided onboarding session in progress (admin-only view) ── -->
        <div class="detail-section" style="margin-bottom: 2.5rem; border: 1px solid rgba(0, 200, 117, 0.25); background: rgba(0, 200, 117, 0.04); border-radius: var(--radius-md); padding: 1.5rem;">
            <h3 style="margin-top: 0;">${L.copilot_title}</h3>
            <div id="copilot-draft-container">
                <p class="timeline-empty">${L.copilot_waiting}</p>
            </div>
        </div>
        `,
        activity: `
        <!-- ── Client Timeline (Vista 360) ─────────────────────── -->
        <div class="detail-section" style="margin-bottom: 2.5rem;">
            <h3>${esc(D.activityTimeline)}</h3>
            <div id="client-timeline-container">
                <p class="timeline-empty">${esc(D.loadingActivity)}</p>
            </div>
        </div>
        <!-- ── Admin Notes ─────────────────────────────────────── -->
        <div class="admin-notes-section">
            <label style="display:block; font-size:0.8rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-secondary); margin-bottom:0.6rem; font-weight:600; opacity:0.7;">${esc(D.internalNotes)}</label>
            <textarea id="admin-notes-input" class="admin-notes-area" placeholder="${esc(D.internalNotesPlaceholder)}">${esc(member.adminNotes || '')}</textarea>
            <div class="admin-notes-actions">
                <button id="btn-save-notes" class="btn btn-primary" style="min-width:120px;">${esc(D.saveNote)}</button>
                <span id="notes-save-msg" class="admin-notes-save-msg"></span>
            </div>
        </div>
        `
    };

    Object.entries(profilePanels).forEach(([panelId, html]) => {
        const panel = document.getElementById(`profile-panel-${panelId}`);
        if (panel) panel.innerHTML = html;
    });

    // ── Tab switching ─────────────────────────────────────────────────────
    detailContent.querySelectorAll('[data-profile-tab]').forEach(button => {
        button.addEventListener('click', () => {
            _profileTab = button.dataset.profileTab;
            detailContent.querySelectorAll('[data-profile-tab]').forEach(other => {
                other.setAttribute('aria-selected', String(other === button));
            });
            detailContent.querySelectorAll('.portal-tab-panel').forEach(panel => {
                panel.hidden = panel.id !== `profile-panel-${_profileTab}`;
            });
            // Chart.js can only measure the canvas once its panel is visible.
            if (_profileTab === 'summary') {
                renderClientRevenueChart(allPayments).catch(error => logger.warn('Client revenue chart failed:', error));
            }
        });
    });

    document.getElementById('btn-profile-back')?.addEventListener('click', () => {
        navigateTo(_profileReturnTab);
    });

    // Load the Vista 360 timeline from the activity ledger (async, non-blocking)
    loadClientTimeline(userId, member, detailRenderVersion);

    // Follow the guided onboarding session for this project in real time
    watchOnboardingDraft(userId, member, currentProject.id);

    // ── Helper to update project fields ──
    // Separado en «calcular» y «aplicar» para que una escritura que tenga que
    // ir en el mismo lote que otra cosa (mover comprobantes al libro de pagos)
    // pueda reutilizar exactamente la misma construcción del array.
    const projectsWithCurrentFields = (updates) => {
        const existingProjects = Array.isArray(member.projects) ? member.projects : [];
        const updatedProject = stripUndefined({ ...currentProject, ...updates });
        const nextProjects = existingProjects.map(project => stripUndefined({ ...project }));
        const projIndex = nextProjects.findIndex(project => projectIdsMatch(project.id, currentProject.id));
        if (projIndex !== -1) {
            nextProjects[projIndex] = updatedProject;
        } else {
            // Handle legacy project being pushed back
            nextProjects.push(updatedProject);
        }
        return nextProjects;
    };

    const applyProjectFieldsLocally = (nextProjects, updates) => {
        currentProject = stripUndefined({ ...currentProject, ...updates });
        member.projects = nextProjects;
        const idx = _allClients.findIndex(c => c.id === userId);
        if (idx !== -1) _allClients[idx].projects = nextProjects;
    };

    const updateCurrentProjectFields = async (updates) => {
        const nextProjects = projectsWithCurrentFields(updates);
        await updateDoc(doc(db, member._sourceCollection || 'members', userId), { projects: nextProjects });
        applyProjectFieldsLocally(nextProjects, updates);
    };

    /**
     * Files a project document where a payment receipt belongs: the
     * `subscription_payments` ledger, which the CRM's payment history and the
     * client's own billing tab both read.
     *
     * Payments are written before the documents are removed. The record id is
     * derived from the stored file path, so a run that fails halfway can simply
     * be repeated: the same receipt overwrites its own record instead of
     * booking the income twice.
     */
    const moveReceiptsToLedger = async (indices, button) => {
        const chosen = indices
            .map(index => ({ index, report: reports[index] }))
            .filter(entry => entry.report && Number.isFinite(parseFloat(entry.report.amount)));
        if (!chosen.length) return;
        if (!confirm(t.move_receipts_confirm(chosen.length))) return;

        const originalLabel = button.textContent;
        button.disabled = true;
        button.textContent = t.moving_receipts;

        try {
            // Los pagos y la retirada de los documentos van en el MISMO lote.
            // Antes eran dos escrituras seguidas: si la segunda fallaba, el
            // importe quedaba en las dos fuentes a la vez.
            const moved = new Set(chosen.map(entry => entry.index));
            const nextProjects = projectsWithCurrentFields({
                reports: reports.filter((_, i) => !moved.has(i))
            });

            const batch = writeBatch(db);
            chosen.forEach(({ report }) => {
                const { id, data } = receiptToPayment(report, userId, member);
                batch.set(doc(db, 'subscription_payments', id), data);
            });
            batch.update(doc(db, member._sourceCollection || 'members', userId), { projects: nextProjects });
            await batch.commit();
            applyProjectFieldsLocally(nextProjects, { reports: reports.filter((_, i) => !moved.has(i)) });

            chosen.forEach(({ report }) => logActivity(userId, member.name, 'payment_recorded', {
                projectId: currentProject.id || null,
                title: report.title || null,
                amount: parseFloat(report.amount),
                currency: report.currency || 'EUR',
                migratedFrom: 'project_document'
            }));

            if (detailRenderVersion === _detailRenderVersion) {
                _profileTab = 'billing';
                showClientDetail(userId, member, currentProject.id, selectedSubmission?.id || null,
                    { push: false, keepTab: true });
            }
        } catch (err) {
            logger.error('Moving receipts to the payment ledger failed:', err);
            alert(`${t.move_receipts_failed} ${err.message}`);
            button.disabled = false;
            button.textContent = originalLabel;
        }
    };

    document.querySelectorAll('[data-move-receipts="all"]').forEach(button => {
        button.addEventListener('click', () => moveReceiptsToLedger(
            reports.map((_, index) => index), button));
    });

    document.querySelectorAll('.btn-move-receipt').forEach(button => {
        button.addEventListener('click', () => moveReceiptsToLedger(
            [Number(button.dataset.index)], button));
    });

    // ── Event Listeners ──────────────────────────────────────────────────────

    document.querySelectorAll('.submission-selector').forEach(button => {
        button.addEventListener('click', () => {
            if (detailRenderVersion !== _detailRenderVersion) return;
            renderDetail(member, allSubmissions, userId, currentProject.id, button.dataset.submissionId, allPayments);
        });
    });

    // Pipeline suggestion: onboarding done but project still in first_contact
    const btnSuggestProto = document.getElementById('btn-suggest-prototyping');
    if (btnSuggestProto) {
        btnSuggestProto.addEventListener('click', async () => {
            btnSuggestProto.disabled = true;
            try {
                const fromStage = currentProject.projectStage || 'first_contact';
                await updateCurrentProjectFields({ projectStage: 'prototyping' });
                logActivity(userId, member.name, 'stage_changed', { fromStage, toStage: 'prototyping', projectId: currentProject.id });
                document.getElementById('stage-suggestion-banner')?.remove();
            } catch (err) {
                logger.error('Stage suggestion failed:', err);
                btnSuggestProto.disabled = false;
            }
        });
    }

    // Project Tabs
    const tabBtns = document.querySelectorAll('.project-tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const pid = btn.getAttribute('data-project-id');
            renderDetail(member, allSubmissions, userId, pid, null, allPayments);
        });
    });

    // Prospect Link
    const btnLinkProspect = document.getElementById('btn-link-prospect');
    if (btnLinkProspect) {
        btnLinkProspect.addEventListener('click', async () => {
            const targetId = document.getElementById('prospect-link-target').value;
            const msgEl = document.getElementById('prospect-link-msg');
            const fail = message => {
                msgEl.textContent = message;
                msgEl.style.color = '#f44336';
                msgEl.style.display = 'block';
            };

            if (!targetId) return fail(D.mergePickClient);

            btnLinkProspect.disabled = true;
            btnLinkProspect.textContent = D.merging;

            try {
                const targetRef = doc(db, 'members', targetId);
                const targetSnap = await getDoc(targetRef);
                if (!targetSnap.exists()) throw new Error(D.mergeMissingClient);
                const targetMemberData = targetSnap.data();

                const targetProjects = Array.isArray(targetMemberData.projects)
                    ? targetMemberData.projects.map(project => stripUndefined({ ...project }))
                    : [];
                // Legacy accounts keep their single project in root fields
                if (!targetProjects.length && (targetMemberData.projectUrl || targetMemberData.onboardingCompleted)) {
                    targetProjects.push(stripUndefined({
                        id: LEGACY_PROJECT_ID,
                        name: targetMemberData.company || targetMemberData.name || D.defaultProjectName,
                        projectUrl: targetMemberData.projectUrl || null,
                        projectStage: targetMemberData.projectStage || 'first_contact',
                        financials: targetMemberData.financials || null,
                        reports: targetMemberData.reports || [],
                        timeline: targetMemberData.timeline || [],
                        projectDescription: targetMemberData.projectDescription || ''
                    }));
                }

                const newProjectId = `proj_${userId}`;
                if (!targetProjects.some(project => project.id === newProjectId)) {
                    targetProjects.push(stripUndefined({
                        id: newProjectId,
                        name: member.company || member.name || D.newProject,
                        projectStage: 'prospect',
                        onboardingCompleted: false,
                        projectDescription: member.projectDescription || '',
                        financials: { projectCost: 0, maintenanceFee: 0, discount: '', status: 'prospect', currency: 'EUR' },
                        reports: [],
                        timeline: [],
                        linkedFromProspect: true,
                        // The original enquiry travels with the project instead of
                        // disappearing with the prospect document.
                        prospectInquiry: {
                            name: member.name || null,
                            company: member.company || null,
                            email: member.email || null,
                            description: member.projectDescription || null,
                            licenseCode: member.licenseCode || null,
                            receivedAt: member.createdAt || null
                        }
                    }));
                }

                await updateDoc(targetRef, { projects: targetProjects });
                logActivity(targetId, targetMemberData.name, 'prospect_promoted', {
                    prospectId: userId, prospectName: member.name || null, projectId: newProjectId
                });
                await deleteDoc(doc(db, 'prospects', userId));

                msgEl.textContent = D.mergeDone;
                msgEl.style.color = '#00c875';
                msgEl.style.display = 'block';

                const prospectIndex = _allClients.findIndex(client => client.id === userId);
                if (prospectIndex !== -1) _allClients.splice(prospectIndex, 1);
                const targetIndex = _allClients.findIndex(client => client.id === targetId);
                if (targetIndex !== -1) _allClients[targetIndex].projects = targetProjects;

                setTimeout(() => {
                    if (detailRenderVersion === _detailRenderVersion) {
                        // showClientDetail tears the previous profile down itself.
                        showClientDetail(targetId, { ...targetMemberData, id: targetId, projects: targetProjects }, newProjectId);
                    }
                }, 1200);
            } catch (err) {
                fail(err.message);
                btnLinkProspect.disabled = false;
                btnLinkProspect.textContent = D.mergeAction;
            }
        });
    }

    // Save Project URL
    const btnEditProject = document.getElementById('btn-edit-project');
    const projectView = document.getElementById('project-link-view');
    const projectEdit = document.getElementById('project-link-edit');
    if (btnEditProject) {
        btnEditProject.addEventListener('click', () => {
            projectView.style.display = 'none';
            projectEdit.style.display = 'flex';
            btnEditProject.style.display = 'none';
        });
    }

    const saveBtn = document.getElementById('btn-save-project');
    const msgLabel = document.getElementById('project-save-msg');
    
    saveBtn.addEventListener('click', async () => {
        const rawUrl = document.getElementById('project-url-input').value.trim();
        const url = safeUrl(rawUrl);
        if (rawUrl && !url) {
            msgLabel.textContent = D.invalidUrl;
            msgLabel.style.color = '#f44336';
            msgLabel.style.display = 'block';
            return;
        }
        saveBtn.disabled = true;
        saveBtn.textContent = t.saving;
        msgLabel.style.display = 'none';
        
        try {
            await updateCurrentProjectFields({ projectUrl: url });
            logActivity(userId, member.name, 'project_url_set', { projectId: currentProject.id || null, url });
            msgLabel.textContent = t.saved;
            msgLabel.style.color = '#4CAF50';
            msgLabel.style.display = 'block';
            
            // Re-render to update the view mode
            setTimeout(() => {
                if (detailRenderVersion === _detailRenderVersion) {
                    showClientDetail(userId, member, currentProject.id, selectedSubmission?.id || null, { push: false, keepTab: true });
                }
            }, 500);
        } catch (error) {
            logger.error('Save project URL:', error);
            msgLabel.textContent = error.message;
            msgLabel.style.color = '#f44336';
            msgLabel.style.display = 'block';
        }
        
        saveBtn.disabled = false;
        saveBtn.textContent = t.save_link;
        setTimeout(() => { msgLabel.style.display = 'none'; }, 3000);
    });

    // ── Financials Handlers ──────────────────────────────────────────────────
    
    const btnEditFin = document.getElementById('btn-edit-fin');
    const finView = document.getElementById('fin-view-mode');
    const finEdit = document.getElementById('fin-edit-mode');
    
    if (btnEditFin) {
        btnEditFin.addEventListener('click', () => {
            finView.style.display = 'none';
            finEdit.style.display = 'block';
            btnEditFin.style.display = 'none';
        });
    }

    const btnSaveFin = document.getElementById('btn-save-financials');
    if (btnSaveFin) {
        btnSaveFin.addEventListener('click', async () => {
            const newFin = {
                projectCost: parseFloat(document.getElementById('fin-cost').value) || 0,
                maintenanceFee: parseFloat(document.getElementById('fin-fee').value) || 0,
                discount: document.getElementById('fin-discount').value.trim(),
                status: document.getElementById('fin-status').value,
                currency: document.getElementById('fin-currency').value
            };
            
            btnSaveFin.disabled = true;
            btnSaveFin.textContent = D.saving;
            try {
                await updateCurrentProjectFields({ financials: newFin });
                logActivity(userId, member.name, 'financials_updated', { projectId: currentProject.id || null });
                
                const msg = document.getElementById('fin-save-msg');
                msg.textContent = t.saved;
                msg.style.display = 'inline';
                msg.style.color = '#00c875';
                
                setTimeout(() => {
                    msg.style.display = 'none';
                    if (detailRenderVersion === _detailRenderVersion) {
                        showClientDetail(userId, member, currentProject.id, selectedSubmission?.id || null, { push: false, keepTab: true }); // Re-render to show read mode
                    }
                }, 500);
            } catch (err) {
                alert(D.financialsError(err.message));
            }
            btnSaveFin.disabled = false;
            btnSaveFin.textContent = t.save_financials;
        });
    }

    // ── SUBSCRIPTION MANAGEMENT LISTENERS ──
    bindDropzone('sub-invoice-file', 'sub-invoice-label', t.choose_file);

    // Correct the live subscription in place: status and renewal date only, so
    // the license code and its contract stay consistent with what was issued.
    const btnSaveSubscription = document.getElementById('btn-save-subscription');
    if (btnSaveSubscription) {
        btnSaveSubscription.addEventListener('click', async () => {
            const statusValue = document.getElementById('sub-edit-status').value;
            const nextBillingValue = document.getElementById('sub-edit-next-billing').value;
            const msgEl = document.getElementById('sub-edit-msg');
            const show = (text, colour) => {
                msgEl.textContent = text;
                msgEl.style.color = colour;
                msgEl.style.display = 'inline';
            };

            btnSaveSubscription.disabled = true;
            const originalLabel = btnSaveSubscription.textContent;
            btnSaveSubscription.textContent = D.saving;
            try {
                const subscription = {
                    ...member.subscription,
                    status: statusValue,
                    // An explicit entitlement keeps the portal and the rules in
                    // step with what the administrator just decided.
                    accessGranted: ['active', 'pending_payment'].includes(statusValue),
                    nextBillingDate: nextBillingValue ? new Date(`${nextBillingValue}T12:00:00`) : null,
                    updatedAt: serverTimestamp()
                };
                // Miembro y licencia se guardan juntos, y la licencia lleva
                // SIEMPRE su `userId`. Antes se escribía con `merge` y sin él:
                // si el documento de licencia no existía —suscripción heredada—,
                // quedaba un registro sin dueño que ni el cliente podía leer
                // (`allow get` compara `userId`) ni el CRM podía reasignar
                // después, porque `undefined !== uid` hacía saltar el aviso de
                // «licencia asignada a otra cuenta». Sin salida desde el CRM.
                await runTransaction(db, async transaction => {
                    const memberRef = doc(db, 'members', userId);
                    const licenseRef = subscription.licenseCode
                        ? doc(db, 'licenses', subscription.licenseCode)
                        : null;
                    const existingLicense = licenseRef ? await transaction.get(licenseRef) : null;
                    if (existingLicense?.exists() && existingLicense.data().userId
                        && existingLicense.data().userId !== userId) {
                        throw new Error(D.licenseTaken);
                    }

                    transaction.update(memberRef, { subscription });
                    if (licenseRef) {
                        transaction.set(licenseRef, {
                            code: subscription.licenseCode,
                            userId,
                            userName: member.name || null,
                            userEmail: member.email || null,
                            status: statusValue,
                            nextBillingDate: subscription.nextBillingDate,
                            updatedAt: serverTimestamp()
                        }, { merge: true });
                    }
                });
                logActivity(userId, member.name, 'subscription_updated', { status: statusValue });
                member.subscription = subscription;
                const cacheIndex = _allClients.findIndex(client => client.id === userId);
                if (cacheIndex !== -1) _allClients[cacheIndex].subscription = subscription;
                show('Saved.', '#00c875');
                setTimeout(() => {
                    if (detailRenderVersion === _detailRenderVersion) {
                        renderDetail(member, allSubmissions, userId, currentProject.id, selectedSubmission?.id || null, allPayments);
                    }
                }, 900);
            } catch (error) {
                logger.error('Subscription update failed:', error);
                show(error.message, '#f44336');
                btnSaveSubscription.disabled = false;
                btnSaveSubscription.textContent = originalLabel;
            }
        });
    }

    const btnAssignSub = document.getElementById('btn-assign-subscription');
    const subPlanSelect = document.getElementById('sub-plan-select');
    const subContractUnit = document.getElementById('sub-contract-unit');
    const subContractLength = document.getElementById('sub-contract-length');
    const subBusinessId = document.getElementById('sub-business-id');
    const subLicensePreview = document.getElementById('sub-license-preview');
    const updateManualLicensePreview = () => {
        if (!subPlanSelect || !subContractUnit || !subContractLength || !subBusinessId || !subLicensePreview) return;
        const businessId = subBusinessId.value.replace(/\D/g, '');
        const manualLicense = buildManualLicense(subPlanSelect.value, subContractUnit.value, subContractLength.value, businessId);
        subLicensePreview.textContent = businessId
            ? `License: ${manualLicense.licenseCode}`
            : D.licenseNeedsBusinessId;
    };
    const syncAllowedContractUnit = () => {
        if (!subPlanSelect || !subContractUnit) return;
        const monthlyOption = subContractUnit.querySelector('option[value="months"]');
        const annualOnly = subPlanSelect.value === 'hosting';
        if (monthlyOption) monthlyOption.disabled = annualOnly;
        if (annualOnly) subContractUnit.value = 'years';
        updateManualLicensePreview();
    };
    subPlanSelect?.addEventListener('change', syncAllowedContractUnit);
    subContractUnit?.addEventListener('change', updateManualLicensePreview);
    subContractLength?.addEventListener('change', updateManualLicensePreview);
    subBusinessId?.addEventListener('input', updateManualLicensePreview);
    syncAllowedContractUnit();

    if (btnAssignSub) {
        btnAssignSub.addEventListener('click', async () => {
            const planType = document.getElementById('sub-plan-select').value;
            const contractUnit = document.getElementById('sub-contract-unit').value;
            const contractLength = Number(document.getElementById('sub-contract-length').value);
            const businessId = document.getElementById('sub-business-id').value.replace(/\D/g, '');
            const cycle = contractUnit === 'years' ? 'annual' : 'monthly';
            const startDate  = document.getElementById('sub-start-date').value;
            const amount     = parseFloat(document.getElementById('sub-amount').value) || 0;
            const currency   = document.getElementById('sub-currency').value;
            const title      = document.getElementById('sub-title')?.value.trim();
            const invoiceInp = document.getElementById('sub-invoice-file');
            const invoiceFile = invoiceInp?.files[0] || null;
            const msgEl      = document.getElementById('sub-assign-msg');

            if (!startDate) return alert(D.needPaymentDate);
            if (!invoiceFile) return alert(D.needInvoice);
            if (!Number.isInteger(contractLength) || contractLength < 1 || contractLength > 9) {
                return alert(D.contractRange);
            }
            if (!/^\d{5,20}$/.test(businessId)) {
                return alert(D.invalidBusinessId);
            }

            btnAssignSub.disabled = true;
            btnAssignSub.textContent = D.saving;

            try {
                const d = new Date(startDate + 'T12:00:00');
                const manualLicense = buildManualLicense(planType, contractUnit, contractLength, businessId);
                const previousLicense = member.subscription?.licenseCode || member.licenseCode || null;
                const { licenseCode, periodCode } = manualLicense;
                const memberRef = doc(db, 'members', userId);
                const licenseRef = doc(db, 'licenses', licenseCode);
                const paymentRef = doc(collection(db, 'subscription_payments'));
                const previousLicenseRef = previousLicense && previousLicense !== licenseCode
                    ? doc(db, 'licenses', previousLicense)
                    : null;

                // Fail before uploading an invoice when the deterministic
                // identifier already belongs to a different account. The
                // transaction below repeats this check to close the race.
                const existingLicenseBeforeUpload = await getDoc(licenseRef);
                if (existingLicenseBeforeUpload.exists()
                    && existingLicenseBeforeUpload.data().userId !== userId) {
                    throw new Error(D.licenseTakenBusiness);
                }

                // Compute next billing date
                const nextDate = new Date(d);
                if (contractUnit === 'months') nextDate.setMonth(nextDate.getMonth() + contractLength);
                else nextDate.setFullYear(nextDate.getFullYear() + contractLength);

                // Upload invoice if provided
                let invoiceUrl = null;
                if (invoiceFile) {
                    const ts = Date.now();
                    const safeName = invoiceFile.name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
                    const storageRef = ref(storage, `members/${userId}/invoices/${ts}_${safeName}`);
                    invoiceUrl = await uploadFileWithProgress(storageRef, invoiceFile, 'sub-invoice');
                }

                // Build subscription object
                const subscription = {
                    planType,
                    planLabel: SUBSCRIPTION_PLANS[planType].label,
                    billingCycle: cycle,
                    contractUnit,
                    contractLength,
                    contractPeriodCode: periodCode,
                    businessId,
                    status: 'active',
                    licenseCode,
                    source: 'manual',
                    isManual: true,
                    startDate: member.subscription?.startDate || d,
                    contractStartDate: d,
                    nextBillingDate: nextDate,
                    gracePeriodEnd: null,
                    updatedAt: serverTimestamp()
                };

                // This same form corrects a plan or a contract, not only money
                // received: its own button says "Update Subscription". Booking a
                // payment unconditionally put a 0 € row in the billing history
                // the client reads. Record one only when there is an amount — or
                // when an invoice was uploaded, so the file is never orphaned in
                // Storage with nothing pointing at it.
                const recordsPayment = amount > 0 || Boolean(invoiceUrl);

                // Member, license and payment are committed together so the CRM
                // can never show a paid subscription without its license.
                await runTransaction(db, async transaction => {
                    const existingLicense = await transaction.get(licenseRef);
                    const previousLicenseSnap = previousLicenseRef
                        ? await transaction.get(previousLicenseRef)
                        : null;
                    if (existingLicense.exists() && existingLicense.data().userId !== userId) {
                        throw new Error(D.licenseTakenBusiness);
                    }

                    transaction.update(memberRef, { subscription, licenseCode, businessId });
                    transaction.set(licenseRef, {
                        code: licenseCode,
                        userId,
                        userName: member.name || null,
                        userEmail: member.email || null,
                        planType,
                        planLabel: SUBSCRIPTION_PLANS[planType].label,
                        billingCycle: cycle,
                        contractUnit,
                        contractLength,
                        contractPeriodCode: periodCode,
                        businessId,
                        status: 'active',
                        source: 'manual',
                        assignedTo: member.name || member.email,
                        assignedAt: member.subscription?.startDate || d,
                        nextBillingDate: nextDate,
                        updatedAt: serverTimestamp()
                    }, { merge: true });
                    if (recordsPayment) {
                        transaction.set(paymentRef, {
                            userId,
                            userName: member.name || null,
                            userEmail: member.email || null,
                            planType,
                            planLabel: SUBSCRIPTION_PLANS[planType].label,
                            title: title || SUBSCRIPTION_PLANS[planType].label,
                            billingCycle: cycle,
                            contractUnit,
                            contractLength,
                            contractPeriodCode: periodCode,
                            businessId,
                            licenseCode,
                            amount,
                            currency,
                            invoiceUrl,
                            paymentDate: d,
                            recordedAt: serverTimestamp(),
                            recordedBy: 'admin',
                            source: 'manual'
                        });
                    }
                    if (previousLicenseRef
                        && previousLicenseSnap.exists()
                        && previousLicenseSnap.data().userId === userId) {
                        transaction.delete(previousLicenseRef);
                    }
                });

                logActivity(userId, member.name, 'subscription_assigned', {
                    planType,
                    billingCycle: cycle,
                    contractPeriodCode: periodCode,
                    businessId,
                    licenseCode,
                    amount,
                    currency,
                    paymentRecorded: recordsPayment
                });

                // Update in-memory cache
                const cacheIdx = _allClients.findIndex(c => c.id === userId);
                if (cacheIdx !== -1) {
                    _allClients[cacheIdx].subscription = subscription;
                    _allClients[cacheIdx].licenseCode = licenseCode;
                    _allClients[cacheIdx].businessId = businessId;
                }

                msgEl.textContent = recordsPayment
                    ? `✓ Subscription saved and payment recorded. License: ${licenseCode}`
                    : `✓ Subscription saved. No payment recorded (amount was 0). License: ${licenseCode}`;
                msgEl.style.display = 'inline';
                msgEl.style.color = '#00c875';

                // Reload detail after 1.5s
                setTimeout(() => {
                    if (detailRenderVersion === _detailRenderVersion) {
                        showClientDetail(
                            userId,
                            { ...member, subscription, licenseCode, businessId },
                            currentProject.id,
                            selectedSubmission?.id || null,
                            { push: false, keepTab: true }
                        );
                    }
                }, 1500);

            } catch (err) {
                logger.error('Assign subscription:', err);
                msgEl.textContent = String(err?.code || '').startsWith('storage/')
                    ? storageErrorMessage(err)
                    : err.message;
                msgEl.style.display = 'inline';
                msgEl.style.color = '#ff7676';
            }
            btnAssignSub.disabled = false;
            btnAssignSub.textContent = member.subscription ? D.registerExternalPayment : D.activateSubscription;
        });
    }

    // Load payment history for this client
    bindDropzone('report-file-input', 'report-file-name-label', t.choose_file);

    const btnAddReport = document.getElementById('btn-add-report');
    if (btnAddReport) {
        btnAddReport.addEventListener('click', async () => {
            const title = document.getElementById('report-title-input').value.trim();
            const date = document.getElementById('report-date-input').value;
            const amount = document.getElementById('report-amount-input').value.trim();
            const currency = document.getElementById('report-currency-input').value;
            const fileInput = document.getElementById('report-file-input');
            const file = fileInput.files[0];
            
            setInlineAlert('report-upload-alert', '');
            if (!title || !file) return setInlineAlert('report-upload-alert', t.error_title_file, 'is-warning');

            btnAddReport.disabled = true;
            btnAddReport.textContent = t.uploading;

            try {
                const timestamp = Date.now();
                const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
                const filePath = `members/${userId}/reports/${timestamp}_${safeName}`;
                const storageRef = ref(storage, filePath);
                const downloadURL = await uploadFileWithProgress(storageRef, file, 'report');

                // Add to Firestore array
                const newReports = [...(currentProject.reports || []), { title, date, amount, currency, url: downloadURL, filePath }];
                await updateCurrentProjectFields({ reports: newReports });
                logActivity(userId, member.name, 'report_added', { projectId: currentProject.id || null, title });

                // Re-render, landing back on the documents tab
                if (detailRenderVersion === _detailRenderVersion) {
                    _profileTab = 'documents';
                    showClientDetail(userId, member, currentProject.id, selectedSubmission?.id || null, { push: false, keepTab: true });
                }
            } catch (err) {
                logger.error('Report upload failed:', err);
                setInlineAlert('report-upload-alert', storageErrorMessage(err));
                btnAddReport.disabled = false;
                btnAddReport.textContent = t.upload_btn;
            }
        });
    }

    // Delete Report listeners
    document.querySelectorAll('.btn-delete-payment').forEach(btn => {
        btn.addEventListener('click', async () => {
            if (!confirm(D.confirmDeletePayment)) return;
            const paymentId = btn.dataset.id;
            try {
                await deleteDoc(doc(db, 'subscription_payments', paymentId));
                const idx = allPayments.findIndex(p => p.id === paymentId);
                if (idx !== -1) allPayments.splice(idx, 1);
                
                if (detailRenderVersion === _detailRenderVersion) {
                    renderDetail(member, allSubmissions, userId, currentProject.id, selectedSubmission?.id || null, allPayments);
                }
            } catch (err) {
                alert(D.deletePaymentError(err.message));
            }
        });
    });

    // Delete Report listeners
    document.querySelectorAll('.btn-delete-report').forEach(btn => {
        btn.addEventListener('click', async () => {
            if (!confirm(D.confirmDeleteReport)) return;
            const idx = parseInt(btn.dataset.index);
            const reportToDelete = currentProject.reports[idx];
            const newReports = [...currentProject.reports];
            newReports.splice(idx, 1);
            
            try {
                // 1. Delete from Storage if filePath exists
                if (reportToDelete.filePath) {
                    const storageRef = ref(storage, reportToDelete.filePath);
                    await deleteObject(storageRef).catch(e => logger.warn('Could not delete from storage:', e));
                }
                
                // 2. Delete from Firestore
                await updateCurrentProjectFields({ reports: newReports });
                logActivity(userId, member.name, 'report_removed', { projectId: currentProject.id || null, title: reportToDelete.title || null });
                if (detailRenderVersion === _detailRenderVersion) {
                    renderDetail(member, allSubmissions, userId, currentProject.id, selectedSubmission?.id || null, allPayments);
                }
            } catch (err) {
                alert(D.deleteReportError(err.message));
            }
        });
    });

    // Pipeline Stepper listeners
    const pipelineSteps = document.querySelectorAll('.pipeline-step');
    const pipelineSaveMsg = document.getElementById('pipeline-save-msg');
    pipelineSteps.forEach(step => {
        step.addEventListener('click', async () => {
            const newStage = step.dataset.stage;
            if (!newStage || newStage === currentProject.projectStage) return;
            const fromStage = currentProject.projectStage || null;

            try {
                await updateCurrentProjectFields({ projectStage: newStage });
                logActivity(userId, member.name, 'stage_changed', { projectId: currentProject.id || null, fromStage, toStage: newStage });
                
                // Re-render UI to update colors
                if (detailRenderVersion === _detailRenderVersion) {
                    renderDetail(member, allSubmissions, userId, currentProject.id, selectedSubmission?.id || null, allPayments);
                }
                
                // Show saved msg
                setTimeout(() => {
                    const msg = document.getElementById('pipeline-save-msg');
                    if (msg) {
                        msg.style.display = 'block';
                        setTimeout(() => msg.style.display = 'none', 3000);
                    }
                }, 100);
            } catch (err) {
                alert(D.stageError(err.message));
            }
        });
    });


    // Save Admin Notes
    const notesBtn = document.getElementById('btn-save-notes');
    const notesMsgEl = document.getElementById('notes-save-msg');
    if (notesBtn) {
        notesBtn.addEventListener('click', async () => {
            const notes = document.getElementById('admin-notes-input')?.value || '';
            notesBtn.disabled = true;
            notesBtn.textContent = D.saving;

            try {
                await updateDoc(doc(db, member._sourceCollection || 'members', userId), { adminNotes: notes });
                logActivity(userId, member.name, 'notes_updated', {});
                member.adminNotes = notes;
                // Update in-memory cache
                const idx = _allClients.findIndex(c => c.id === userId);
                if (idx !== -1) _allClients[idx].adminNotes = notes;

                notesMsgEl.textContent = D.saved;
                notesMsgEl.style.color = '#00c875';
                notesMsgEl.classList.add('is-visible');
                logger.log(`Admin notes saved for ${member.name}`);
            } catch (error) {
                logger.error('Save admin notes:', error);
                notesMsgEl.textContent = error.message;
                notesMsgEl.style.color = '#ff3b30';
                notesMsgEl.classList.add('is-visible');
            }

            notesBtn.disabled = false;
            notesBtn.textContent = D.saveNote;
            setTimeout(() => notesMsgEl.classList.remove('is-visible'), 3000);
        });
    }

    // La gráfica de ingresos es del panel Resumen y no tiene nada que ver con
    // el botón de notas, dentro de cuyo bloque estaba metida.
    setTimeout(() => {
        renderClientRevenueChart(allPayments).catch(error => logger.warn('Client revenue chart failed:', error));
    }, 50);

    // Edit Profile
    const editBtn = document.getElementById('btn-edit-profile');
    if (editBtn) {
        editBtn.addEventListener('click', () => {
            const modalHtml = `
                <dialog id="edit-client-modal" class="premium-service-modal" style="max-width: 500px; padding: 0;">
                    <div class="premium-modal-content">
                        <button type="button" class="premium-modal-close" id="close-edit-modal" aria-label="${esc(ui().dialogs.close)}">&times;</button>
                        <h2 style="margin-bottom: 1.5rem; color: var(--color-text-primary); font-family: var(--font-heading);">${esc(D.editClientInfo)}</h2>
                        <form id="edit-client-form" style="display: flex; flex-direction: column; gap: 1rem;">
                            <div>
                                <label style="display:block; margin-bottom: 0.5rem; color: var(--color-text-secondary); font-size: 0.9rem;">${esc(D.name)}</label>
                                <input type="text" id="edit-client-name" value="${esc(member.name || '')}" class="portal-input" style="width: 100%; padding: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--glass-border); background: rgba(0,0,0,0.2); color: white;" required>
                            </div>
                            <div>
                                <label style="display:block; margin-bottom: 0.5rem; color: var(--color-text-secondary); font-size: 0.9rem;">${esc(D.company)}</label>
                                <input type="text" id="edit-client-company" value="${esc(member.company || '')}" class="portal-input" style="width: 100%; padding: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--glass-border); background: rgba(0,0,0,0.2); color: white;">
                            </div>
                            <div>
                                <label style="display:block; margin-bottom: 0.5rem; color: var(--color-text-secondary); font-size: 0.9rem;">${esc(D.email)}</label>
                                <input type="email" id="edit-client-email" value="${esc(member.email || '')}" class="portal-input" style="width: 100%; padding: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--glass-border); background: rgba(0,0,0,0.2); color: white;">
                            </div>
                            <div>
                                <label style="display:block; margin-bottom: 0.5rem; color: var(--color-text-secondary); font-size: 0.9rem;">${esc(D.country)}</label>
                                <input type="text" id="edit-client-country" value="${esc(member.country || '')}" class="portal-input" style="width: 100%; padding: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--glass-border); background: rgba(0,0,0,0.2); color: white;">
                            </div>
                            <div>
                                <label style="display:block; margin-bottom: 0.5rem; color: var(--color-text-secondary); font-size: 0.9rem;">${esc(D.phone)}</label>
                                <input type="text" id="edit-client-phone" value="${esc(member.phone || '')}" class="portal-input" style="width: 100%; padding: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--glass-border); background: rgba(0,0,0,0.2); color: white;">
                            </div>
                            <div>
                                <label style="display:block; margin-bottom: 0.5rem; color: var(--color-text-secondary); font-size: 0.9rem;">${esc(D.preferredCurrency)}</label>
                                <select id="edit-client-currency" class="portal-input" style="width: 100%; padding: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--glass-border); background: rgba(0,0,0,0.2); color: white;">
                                    <option value="" ${!member.preferredCurrency ? 'selected' : ''}>${esc(D.currencyNone)}</option>
                                    <option value="EUR" ${member.preferredCurrency === 'EUR' ? 'selected' : ''}>${esc(D.currencyEur)}</option>
                                    <option value="USD" ${member.preferredCurrency === 'USD' ? 'selected' : ''}>USD ($)</option>
                                    <option value="CRC" ${member.preferredCurrency === 'CRC' ? 'selected' : ''}>${esc(D.currencyCrc)}</option>
                                </select>
                            </div>
                            <div style="margin-top: 1rem;">
                                <button type="submit" class="btn btn-primary" style="width: 100%;" id="save-edit-btn">${esc(D.saveChanges)}</button>
                            </div>
                        </form>
                    </div>
                </dialog>
            `;
            document.body.insertAdjacentHTML('beforeend', modalHtml);
            const dialog = document.getElementById('edit-client-modal');
            const closeBtn = document.getElementById('close-edit-modal');
            const form = document.getElementById('edit-client-form');
            const saveBtn = document.getElementById('save-edit-btn');
            
            dialog.showModal();
            
            const closeModal = () => {
                dialog.classList.add('closing');
                setTimeout(() => dialog.remove(), 400);
            };
            
            closeBtn.addEventListener('click', closeModal);
            dialog.addEventListener('click', (e) => {
                if (e.target === dialog) closeModal();
            });
            
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                saveBtn.disabled = true;
                saveBtn.textContent = D.saving;
                
                const updates = {
                    name: document.getElementById('edit-client-name').value.trim(),
                    company: document.getElementById('edit-client-company').value.trim(),
                    email: document.getElementById('edit-client-email').value.trim(),
                    country: document.getElementById('edit-client-country').value.trim(),
                    phone: document.getElementById('edit-client-phone').value.trim(),
                    preferredCurrency: document.getElementById('edit-client-currency').value
                };
                
                try {
                    await updateDoc(doc(db, member._sourceCollection || 'members', userId), updates);
                    Object.assign(member, updates);
                    
                    const idx = _allClients.findIndex(c => c.id === userId);
                    if (idx !== -1) Object.assign(_allClients[idx], updates);
                    
                    if (detailRenderVersion === _detailRenderVersion) {
                        renderDetail(member, allSubmissions, userId, currentProject.id, selectedSubmission?.id || null, allPayments);
                    }
                    
                    const term = document.getElementById('crm-search')?.value.trim().toLowerCase() || '';
                    const tCurrent = translations[currentLang];
                    const filtered = term
                        ? _allClients.filter(c =>
                            (c.name || '').toLowerCase().includes(term) ||
                            (c.company || '').toLowerCase().includes(term) ||
                            (c.email   || '').toLowerCase().includes(term)
                        )
                        : _allClients;
                    renderClientGrid(filtered, tCurrent);
                    
                    closeModal();
                } catch (error) {
                    logger.error('Edit client:', error);
                    alert(D.clientError(error.message));
                    saveBtn.disabled = false;
                    saveBtn.textContent = D.saveChanges;
                }
            });
        });
    }

    // Suspend / Reactivate Toggle
    const suspendBtn = document.getElementById('btn-suspend-toggle');
    if (suspendBtn) {
        suspendBtn.addEventListener('click', async () => {
            const newState = !member.isDeactivated;
            const action   = newState ? 'Suspending' : 'Reactivating';
            suspendBtn.disabled = true;
            suspendBtn.textContent = `${action}…`;

            try {
                await updateDoc(doc(db, member._sourceCollection || 'members', userId), { isDeactivated: newState });
                logActivity(userId, member.name, newState ? 'account_suspended' : 'account_reactivated', {});
                member.isDeactivated = newState;

                // Update in-memory cache so search/sort stays consistent
                const idx = _allClients.findIndex(c => c.id === userId);
                if (idx !== -1) _allClients[idx].isDeactivated = newState;

                logger.log(`Account ${newState ? 'suspended' : 'reactivated'} for ${member.name}`);

                // Re-render detail panel to reflect new state
                if (detailRenderVersion === _detailRenderVersion) {
                    renderDetail(member, allSubmissions, userId, currentProject.id, selectedSubmission?.id || null, allPayments);
                }

                // Refresh client grid in background
                const term = document.getElementById('crm-search')?.value.trim().toLowerCase() || '';
                const tCurrent = translations[currentLang];
                const filtered = term
                    ? _allClients.filter(c =>
                        (c.name || '').toLowerCase().includes(term) ||
                        (c.company || '').toLowerCase().includes(term) ||
                        (c.email   || '').toLowerCase().includes(term)
                    )
                    : _allClients;
                renderClientGrid(filtered, tCurrent);
            } catch (error) {
                logger.error('Suspend toggle:', error);
                suspendBtn.disabled = false;
                suspendBtn.textContent = member.isDeactivated ? D.reactivateAccount : D.suspendAccount;
                alert(D.accountStatusError(error.message));
            }
        });
    }

    // Download PDF
    const pdfBtn = document.getElementById('btn-download-pdf');
    if (pdfBtn) {
        pdfBtn.addEventListener('click', () => {
            logger.log('Generating PDF for', member.name);
            generateClientPDF(member, onboarding, t)
                .catch(error => logger.error('PDF generation failed:', error));
        });
    }

    // Delete Client / Contact
    const deleteProfileBtn = document.getElementById('btn-delete-profile-client');
    if (deleteProfileBtn) {
        deleteProfileBtn.addEventListener('click', () => {
            deleteUnifiedContact(userId);
        });
    }
}

async function generateClientPDF(member, onboarding, t) {
    try {
        await ensureHtml2Pdf();
    } catch (error) {
        logger.error('The PDF library could not be loaded:', error);
        alert(ui().detail.pdfLoaderFailed);
        return;
    }

    const mainWrapper = document.getElementById('pdf-content-wrapper');
    if (!mainWrapper) return;
    const sourceHTML = mainWrapper.innerHTML;

    const currentDate = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    const fileName = `Elysium_Brief_${member.name.replace(/\s+/g, '_')}.pdf`;

    // Construct the complete PDF layout as a string, without hardcoded width to allow auto-scaling 
    const htmlString = `
        <div style="background: #ffffff; padding: 25px 15px 40px; font-family: 'Manrope', sans-serif; color: #1d1d1f;">
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&family=Playfair+Display:wght@700&display=swap');
                * { box-sizing: border-box; -webkit-print-color-adjust: exact; }
                
                .pdf-header { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #f0f0f5; }
                .pdf-logo { font-size: 38px; color: #2997ff; font-weight: 700; margin-bottom: 5px; line-height: 1; }
                .pdf-brand { margin: 0; font-size: 24px; color: #1d1d1f; font-family: 'Playfair Display', serif; letter-spacing: 3px; font-weight: 700; }
                .pdf-subbrand { margin: 6px 0 0 0; color: #86868b; font-size: 10px; text-transform: uppercase; letter-spacing: 2px; }
                
                .client-info { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 30px; }
                .client-info h2 { margin: 0; font-size: 26px; color: #1d1d1f; font-weight: 700; }
                .client-info p { margin: 4px 0 0 0; color: #2997ff; font-size: 14px; font-weight: 600; }
                .client-info .date { color: #86868b; font-size: 11px; font-weight: 600; text-align: right; }
                
                .detail-section { display: block; margin-bottom: 25px; page-break-inside: avoid; break-inside: avoid-page; background: #fafafa; border: 1px solid #eaeaea; padding: 20px; border-radius: 8px; }
                .detail-section h3 { color: #2997ff !important; margin-top: 0; margin-bottom: 15px; font-size: 15px; font-weight: 700; border-left: 3px solid #2997ff; padding-left: 12px; line-height: 1.2; text-transform: uppercase; letter-spacing: 1px; }
                
                /* Ensuring grid stays responsive strictly within available page space */
                .info-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 15px; page-break-inside: avoid; break-inside: avoid; }
                .info-item { margin-bottom: 10px; display: block; overflow: hidden; word-wrap: break-word; }
                .info-item label { color: #86868b !important; font-size: 10px; font-weight: 700; text-transform: uppercase; display: block; margin-bottom: 4px; letter-spacing: 0.5px; opacity: 0.8; }
                .info-item span, .info-item p { color: #1d1d1f !important; font-size: 13px; margin: 0; font-weight: 500; line-height: 1.4; word-wrap: break-word; white-space: normal; }
                
                .tag-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
                .tag { background: #ffffff !important; color: #1d1d1f !important; border: 1px solid #d2d2d7 !important; display: inline-block; padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: 600; }
                
                .pdf-footer { text-align: center; margin-top: 30px; padding-top: 15px; padding-bottom: 20px; border-top: 1px solid #f0f0f5; color: #a1a1a6; font-size: 10px; font-weight: 500; page-break-inside: avoid; }
            </style>
            
            <div class="pdf-header">
                <div class="pdf-logo">λ</div>
                <h1 class="pdf-brand">ELYSIUM</h1>
                <p class="pdf-subbrand">${t.pdf_briefing} • ${t.pdf_confidential}</p>
            </div>
            
            <div class="client-info">
                <div>
                    <h2>${member.name}</h2>
                    <p>${member.company || t.no_company}</p>
                </div>
                <div class="date">${currentDate}</div>
            </div>

            <div id="pdf-sections-clone">
                ${sourceHTML}
            </div>
            
            <div class="pdf-footer">
                <span>${t.pdf_footer_text.replace('2024', new Date().getFullYear())}</span>
            </div>
        </div>
    `;

    const container = document.createElement('div');
    container.innerHTML = htmlString;

    // Remove windowWidth enforcement and switch format explicitly
    const opt = {
        margin:       10, // 10mm margins standard
        filename:     fileName,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { 
            scale: 2, 
            useCORS: true, 
            backgroundColor: '#ffffff',
            letterRendering: true
        },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak:    { mode: ['avoid-all', 'css', 'legacy'] }
    };

    html2pdf().set(opt).from(container).save().catch(error => {
        logger.error("PDF generation failed:", error);
        alert(ui().detail.pdfFailed);
    });
}

// Ensure it's globally available
window.generateClientPDF = generateClientPDF;

// ── REVENUE CHARTS ───────────────────────────────────────────────────────────
let globalRevenueChartInstance = null;
let clientRevenueChartInstance = null;

async function renderCommercialPerformanceChart() {
    const canvas = document.getElementById('commercialPerformanceChart');
    if (!canvas) return;
    await ensureChartJs();
    const start = new Date();
    const day = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - day);
    start.setHours(0, 0, 0, 0);
    const labels = [];
    const leads = Array(7).fill(0);
    const conversions = Array(7).fill(0);
    for (let index = 0; index < 7; index++) {
        const date = new Date(start.getTime() + index * 86400000);
        labels.push(new Intl.DateTimeFormat(currentLang === 'es' ? 'es-ES' : currentLang === 'pt' ? 'pt-PT' : 'en-GB', { weekday: 'short' }).format(date));
    }
    const bucket = value => {
        const date = crmDate(value);
        if (!date) return -1;
        return Math.floor((date.getTime() - start.getTime()) / 86400000);
    };
    _allClients.forEach(contact => {
        const index = bucket(contact.createdAt);
        if (index >= 0 && index < 7 && ['lead', 'prospect'].includes(contact.lifecycle)) leads[index] += 1;
    });
    _opportunities.filter(item => item.stage === 'won').forEach(opportunity => {
        const index = bucket(opportunity.closedAt || opportunity.updatedAt);
        if (index >= 0 && index < 7) conversions[index] += 1;
    });
    commercialPerformanceChartInstance?.destroy();
    commercialPerformanceChartInstance = new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: {
            labels,
            datasets: [
                { label: ui().overview.performanceNewLeads, data: leads, borderColor: '#2997ff', backgroundColor: 'rgba(41,151,255,.14)', fill: true, tension: .35, pointRadius: 3 },
                { label: 'Won', data: conversions, borderColor: '#00c875', backgroundColor: 'rgba(0,200,117,.08)', fill: true, tension: .35, pointRadius: 3 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8 } } },
            scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(255,255,255,.07)' } }
            }
        }
    });
}

/**
 * Ingresos globales de los últimos 6 meses, leídos del libro de pagos.
 *
 * Antes recorría `projects[].reports` de cada cliente, así que la gráfica de
 * portada del CRM ignoraba todo lo registrado como pago: sólo veía documentos
 * pago manual: sólo veía documentos subidos que casualmente llevaban importe.
 */
async function renderGlobalRevenueChart(preloadedPayments = null) {
    const canvas = document.getElementById('globalRevenueChart');
    if (!canvas) return;

    const monthKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const monthlyData = {}; // { 'YYYY-MM': { EUR: 0, USD: 0, CRC: 0 } }

    // Pre-fill last 12 months so chart always has context even if empty
    const since = new Date();
    since.setMonth(since.getMonth() - 11);
    since.setDate(1);
    since.setHours(0, 0, 0, 0);
    for (let i = 11; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        monthlyData[monthKey(d)] = { EUR: 0, USD: 0, CRC: 0 };
    }

    try {
        const paymentsList = Array.isArray(preloadedPayments) && preloadedPayments.length
            ? preloadedPayments
            : (await getDocs(query(
                collection(db, 'subscription_payments'),
                where('paymentDate', '>=', since)
            ))).docs.map(item => item.data());

        paymentsList.forEach(payment => {
            const amount = parseFloat(payment.amount);
            if (!Number.isFinite(amount)) return;
            const millis = adminTimestampMillis(payment.paymentDate);
            if (!millis) return;
            const monthStr = monthKey(new Date(millis));
            const bucket = monthlyData[monthStr];
            const currency = payment.currency || 'EUR';
            if (bucket && bucket[currency] !== undefined) bucket[currency] += amount;
        });
    } catch (error) {
        logger.warn('Global revenue chart: payment ledger unavailable.', error);
    }

    const labels = Object.keys(monthlyData).sort();
    // Convert to EUR for visual proportionality on a single Y-axis
    const dataEUR = labels.map(l => monthlyData[l].EUR);
    const dataUSD = labels.map(l => monthlyData[l].USD * 0.91);
    const dataCRC = labels.map(l => monthlyData[l].CRC * 0.0018);

    if (globalRevenueChartInstance) {
        globalRevenueChartInstance.destroy();
    }

    await ensureChartJs();
    const ctx = canvas.getContext('2d');
    
    // Set chart.js defaults for dark theme if body has dark mode, but we will use fixed styling for Elysium
    Chart.defaults.color = 'rgba(255, 255, 255, 0.6)';
    Chart.defaults.borderColor = 'rgba(255, 255, 255, 0.1)';
    Chart.defaults.font.family = "'Manrope', sans-serif";

    globalRevenueChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'EUR (€)',
                    data: dataEUR,
                    backgroundColor: 'rgba(59, 130, 246, 0.7)',
                    borderColor: 'rgb(59, 130, 246)',
                    borderWidth: 1,
                    borderRadius: 4
                },
                {
                    label: 'USD ($)',
                    data: dataUSD,
                    backgroundColor: 'rgba(16, 185, 129, 0.7)',
                    borderColor: 'rgb(16, 185, 129)',
                    borderWidth: 1,
                    borderRadius: 4
                },
                {
                    label: 'CRC (₡)',
                    data: dataCRC,
                    backgroundColor: 'rgba(245, 158, 11, 0.7)',
                    borderColor: 'rgb(245, 158, 11)',
                    borderWidth: 1,
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, padding: 20 } },
                tooltip: { 
                    mode: 'index', 
                    intersect: false,
                    callbacks: {
                        label: function(context) {
                            const curLabel = context.dataset.label;
                            const currency = curLabel.split(' ')[0]; // 'EUR', 'USD', 'CRC'
                            const originalValue = monthlyData[context.label][currency];
                            return `${curLabel}: ${originalValue.toLocaleString()}`;
                        }
                    }
                }
            },
            scales: {
                x: { 
                    grid: { display: false },
                    stacked: true 
                },
                y: { 
                    type: 'linear', 
                    display: true, 
                    position: 'left',
                    beginAtZero: true,
                    stacked: true,
                    title: { display: true, text: ui().overview.revenueChartTotal, color: 'rgba(255, 255, 255, 0.5)' }
                }
            }
        }
    });
}

/**
 * Ingresos de un cliente, del libro de pagos — la misma fuente que el KPI de
 * arriba y que la pestaña de facturación del propio cliente. Leía
 * `project.reports`, así que en cuanto un comprobante se trasladaba al libro la
 * gráfica se quedaba vacía mientras el KPI seguía contando el importe.
 */
async function renderClientRevenueChart(payments) {
    const canvas = document.getElementById('clientRevenueChart');
    if (!canvas) return;
    await ensureChartJs();

    if (clientRevenueChartInstance) {
        clientRevenueChartInstance.destroy();
        clientRevenueChartInstance = null;
    }

    const placeholder = canvas.parentElement?.querySelector('.revenue-chart-empty');
    if (placeholder) placeholder.remove();

    const paid = (payments || [])
        .filter(payment => Number.isFinite(parseFloat(payment.amount)) && parseFloat(payment.amount) > 0)
        .sort((a, b) => adminTimestampMillis(a.paymentDate) - adminTimestampMillis(b.paymentDate));

    if (paid.length === 0) {
        // Se oculta el canvas, no se destruye: borrarlo dejaba la gráfica sin
        // sitio al que volver hasta un re-render completo del perfil.
        canvas.hidden = true;
        canvas.insertAdjacentHTML('afterend',
            `<p class="revenue-chart-empty color-text-secondary" style="font-size:0.9em;">${esc(translations[currentLang].no_payments)}</p>`);
        return;
    }
    canvas.hidden = false;

    const labels = paid.map(payment => {
        const millis = adminTimestampMillis(payment.paymentDate);
        return millis
            ? new Date(millis).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
            : '—';
    });

    const data = paid.map(payment => parseFloat(payment.amount));
    const mainCur = paid[0].currency || 'EUR';
    const curSymbol = CURRENCY_SYMBOLS[mainCur] || '€';

    const ctx = canvas.getContext('2d');

    clientRevenueChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: `Revenue (${mainCur})`,
                data: data,
                borderColor: 'rgba(59, 130, 246, 1)',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                borderWidth: 2,
                pointBackgroundColor: 'rgba(59, 130, 246, 1)',
                pointRadius: 4,
                fill: true,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { 
                    callbacks: {
                        label: function(context) {
                            return curSymbol + ' ' + context.parsed.y;
                        }
                    }
                }
            },
            scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true }
            }
        }
    });
}

// ── UNIFIED REPORTS ─────────────────────────────────────────────────────────
async function loadReports() {
    const table = document.getElementById('reports-list');
    const kpis = document.getElementById('reports-kpis');
    if (!table || !kpis) return;
    table.innerHTML = '<tr><td colspan="6"><div class="loader-container"><div class="premium-loader"></div></div></td></tr>';
    kpis.innerHTML = '<div class="premium-loader"></div>';
    document.querySelectorAll('[data-report-days]').forEach(button => {
        button.classList.toggle('is-active', Number(button.dataset.reportDays) === _reportDays);
    });
    try {
        await Promise.all([
            loadUnifiedContactData(),
            loadOpportunityData(),
            _crmUsers.length ? Promise.resolve(_crmUsers) : loadCrmUsers()
        ]);
        const since = Date.now() - _reportDays * 86400000;
        const inPeriod = value => (crmDate(value)?.getTime() || 0) >= since;
        const periodContacts = _allClients.filter(contact => inPeriod(contact.createdAt));
        const periodOpportunities = _opportunities.filter(opportunity => inPeriod(opportunity.createdAt || opportunity.updatedAt));
        const won = _opportunities.filter(opportunity => opportunity.stage === 'won' && inPeriod(opportunity.closedAt || opportunity.updatedAt));
        const lost = _opportunities.filter(opportunity => opportunity.stage === 'lost' && inPeriod(opportunity.closedAt || opportunity.updatedAt));
        const open = _opportunities.filter(opportunity => !['won', 'lost'].includes(opportunity.stage));
        const owners = new Map(_crmUsers.map(user => [user.id, {
            id: user.id, name: user.displayName || user.email || ui().reports.team,
            contacts: 0, open: 0, won: 0, lost: 0, value: 0, totals: {}
        }]));
        const unassigned = {
            id: 'unassigned', name: ui().reports.unassigned,
            contacts: 0, open: 0, won: 0, lost: 0, value: 0, totals: {}
        };
        const ownerRow = ownerId => owners.get(ownerId) || unassigned;
        periodContacts.forEach(contact => { ownerRow(contact.ownerId).contacts += 1; });
        _opportunities.forEach(opportunity => {
            const row = ownerRow(opportunity.ownerId);
            if (!['won', 'lost'].includes(opportunity.stage)) {
                row.open += 1;
                // Por divisa, no en un único acumulador: el orden de la tabla y
                // el CSV se derivan de aquí y mezclarlas falsea ambos.
                const code = opportunity.currency || 'EUR';
                row.totals[code] = (row.totals[code] || 0) + (Number(opportunity.amount) || 0);
                row.value += Number(opportunity.amount) || 0;
            } else if (inPeriod(opportunity.closedAt || opportunity.updatedAt)) {
                if (opportunity.stage === 'won') row.won += 1;
                else row.lost += 1;
            }
        });
        _reportRows = [...owners.values(), unassigned]
            .filter(row => row.contacts || row.open || row.won || row.lost || row.value)
            .map(row => ({
                ...row,
                valueLabel: formatRevenue(row.totals),
                conversion: row.won + row.lost ? Math.round(row.won / (row.won + row.lost) * 100) : 0
            }))
            // `value` sigue existiendo sólo como criterio de orden interno; es
            // una magnitud mezclada y por eso nunca se muestra ni se exporta.
            .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
        const conversion = won.length + lost.length ? Math.round(won.length / (won.length + lost.length) * 100) : 0;
        // Igual que en el panel: se agrega por divisa en lugar de sumar
        // colones con euros y rotular el resultado con un símbolo €.
        const wonValue = formatRevenue(revenueByCurrency(won));
        const pipelineValue = formatRevenue(revenueByCurrency(open));
        const reportCopy = ui().reports;
        const metric = (value, label, accent) => `
            <div class="license-metric ${accent}">
                <div class="license-metric-top">
                    <span class="license-metric-dot"></span>
                    <span class="license-metric-label">${esc(label)}</span>
                </div>
                <div class="license-metric-body">
                    <strong class="license-metric-value">${esc(value)}</strong>
                </div>
            </div>`;
        kpis.innerHTML = [
            metric(periodContacts.length, reportCopy.newContacts(_reportDays), 'license-metric-blue'),
            metric(periodOpportunities.length, reportCopy.newOpportunities, 'license-metric-gold'),
            metric(pipelineValue, reportCopy.openPipeline, 'license-metric-blue'),
            metric(wonValue, reportCopy.wonRevenue, 'license-metric-green'),
            metric(`${conversion}%`, reportCopy.conversion, conversion ? 'license-metric-green' : 'license-metric-gold is-clear')
        ].join('');
        table.innerHTML = _reportRows.length ? _reportRows.map(row => `
            <tr><td data-label="${esc(reportCopy.colOwner)}"><strong>${esc(row.name)}</strong></td><td data-label="${esc(reportCopy.colContacts)}">${row.contacts}</td><td data-label="${esc(reportCopy.colOpen)}">${row.open}</td><td data-label="${esc(reportCopy.colWon)}">${row.won}</td><td data-label="${esc(reportCopy.colValue)}">${esc(row.valueLabel)}</td><td data-label="${esc(reportCopy.colConversion)}">${row.conversion}%</td></tr>
        `).join('') : `<tr><td colspan="6" class="license-empty">${esc(reportCopy.empty)}</td></tr>`;
    } catch (error) {
        logger.error('Reports failed:', error);
        kpis.innerHTML = '';
        table.innerHTML = `<tr><td colspan="6" class="license-empty">${esc(error.message)}</td></tr>`;
    }
}

function safeCsvCell(value) {
    let text = String(value ?? '');
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
}

function exportReportsCsv() {
    // Una columna por divisa presente. Una sola columna «EUR» con la suma de
    // todas era un número que no corresponde a ninguna cuenta real.
    const currencies = [...new Set(_reportRows.flatMap(row => Object.keys(row.totals || {})))].sort();
    const header = [
        'Owner', 'Contacts', 'Open opportunities', 'Won',
        ...currencies.map(code => `Pipeline value ${code}`),
        'Conversion %'
    ];
    const rows = [header, ..._reportRows.map(row => [
        row.name, row.contacts, row.open, row.won,
        ...currencies.map(code => (row.totals?.[code] ?? 0)),
        row.conversion
    ])];
    const blob = new Blob([`\uFEFF${rows.map(row => row.map(safeCsvCell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `elysium-crm-report-${_reportDays}d-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ─── MAIL ────────────────────────────────────────────────────────────────────
   Redacción de correo desde el CRM.

   El envío va contra `POST /api/mail/send` del servicio de plataforma, el mismo
   que agenda las reuniones y el mismo que posee los buzones de IONOS de los que
   sale el correo. No pasa por Cloud Functions: la función que había enviaba por
   Resend, que no está configurado, y no comprobaba que quien la llamaba fuese
   administrador.

   El cuerpo se escribe aquí («Escribir», que lo maqueta con el mismo diseño que
   las plantillas de `Estandares/CORREOS`) o se importa ya terminado como HTML.
   Para, CC y CCO son listas de fichas; con varios «Para» se elige si cada uno
   recibe su propio correo o si va uno solo para todos, y CC/CCO obligan a lo
   segundo, igual que exige el servidor.

   Los límites de tamaño se repiten aquí y en el servidor a propósito. Los de
   aquí son cortesía —avisan antes de subir doce megas—; los que mandan son los
   del servidor, porque este código vive en el navegador del administrador y
   cualquiera puede saltárselo.
   ───────────────────────────────────────────────────────────────────────────*/

const MAIL_MAX_ATTACHMENTS = 10;
const MAIL_MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const MAIL_MAX_TOTAL_ATTACHMENT_BYTES = 12 * 1024 * 1024;
const MAIL_MAX_HTML_BYTES = 1024 * 1024;
const MAIL_MAX_RECIPIENTS = 20;
const MAIL_DRAFT_STORAGE_KEY = 'elysium-crm-mail-draft';
const MAIL_SENDER_STORAGE_KEY = 'elysium-crm-mail-sender';
const MAIL_RECENT_STORAGE_KEY = 'elysium-crm-mail-recent';
const MAIL_RECENT_LIMIT = 30;
const MAIL_RECIPIENT_FIELDS = ['to', 'cc', 'bcc'];
const MAIL_RECIPIENT_INPUTS = { to: 'mail-recipient', cc: 'mail-cc', bcc: 'mail-bcc' };

let _mailSenders = [];
let _mailInitialized = false;
let _mailTemplateFile = null;
let _mailTemplateHtml = '';
let _mailAttachments = [];
let _mailConfirmResolve = null;
let _mailPendingKey = '';
let _mailPendingFingerprint = '';
let _mailBodyMode = 'write';
let _mailDelivery = 'individual';
let _mailPreviewTimer = 0;
let _mailDraftTimer = 0;
let _mailDraftStateTimer = 0;
let _mailDiscardTimer = 0;
// El borrador no se guarda mientras se está restaurando: pisaría el aviso.
let _mailDraftReady = false;
// Lo anuncia el servicio en /api/mail/senders. Una versión anterior ignoraría
// CC y CCO sin dar error, así que sin el anuncio no se ofrecen.
let _mailSupportsCopies = true;
const _mailRecipients = { to: [], cc: [], bcc: [] };

function mailText() {
    const t = translations[currentLang] || translations.en;
    return t.mail || translations.en.mail;
}

function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} kB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function setMailMessage(message, kind = '') {
    const element = document.getElementById('mail-form-message');
    if (!element) return;
    element.textContent = message || '';
    element.className = `meeting-form-message${kind ? ` ${kind}` : ''}`;
}

/** Lee un archivo y devuelve su contenido en base64, sin el prefijo `data:`. */
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(reader.error || new Error('read_failed'));
        reader.readAsDataURL(file);
    });
}

function validMailAddress(value) {
    return /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(String(value || '').trim());
}

/* ── Remitentes ── */

function selectedMailSender() {
    const address = document.getElementById('mail-sender')?.value || '';
    return _mailSenders.find(sender => sender.address === address) || null;
}

/** Iniciales para el avatar; los buzones de la empresa llevan el λ. */
function mailSenderInitials(sender) {
    const words = String(sender?.name || '').split(/\s+/)
        .filter(word => word && word.toLowerCase() !== 'elysium');
    if (!words.length) return 'λ';
    return words.slice(0, 2).map(word => word.charAt(0)).join('').toLocaleUpperCase();
}

/** Un tono estable por dirección, para distinguir los buzones de un vistazo. */
function mailSenderTone(address) {
    let hash = 0;
    for (const character of String(address || '')) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    return String(hash % 5);
}

function paintMailAvatar(element, sender) {
    if (!element) return;
    element.textContent = sender ? mailSenderInitials(sender) : 'λ';
    element.dataset.tone = sender ? mailSenderTone(sender.address) : '';
}

function renderMailSenderPicker() {
    const c = mailText();
    const sender = selectedMailSender();
    const trigger = document.getElementById('mail-sender-trigger');
    const name = document.getElementById('mail-sender-name');
    const address = document.getElementById('mail-sender-address');
    const list = document.getElementById('mail-sender-list');
    if (!trigger || !list) return;

    paintMailAvatar(document.getElementById('mail-sender-avatar'), sender);
    if (name) {
        name.textContent = sender
            ? sender.name
            : (_mailSenders.length ? c.senderRequired : (_mailInitialized ? c.noSenders : c.loadingSenders));
    }
    if (address) address.textContent = sender?.address || '';
    trigger.disabled = !_mailSenders.some(item => item.ready);

    list.innerHTML = _mailSenders.map((item, index) => {
        const selected = item.address === sender?.address;
        return `<li role="option" id="mail-sender-option-${index}" class="mail-sender-option${selected ? ' is-selected' : ''}"`
            + ` data-address="${esc(item.address)}" aria-selected="${selected}"${item.ready ? '' : ' aria-disabled="true"'}>`
            + `<span class="mail-avatar" data-tone="${mailSenderTone(item.address)}" aria-hidden="true">${esc(mailSenderInitials(item))}</span>`
            + `<span class="mail-sender-text"><strong>${esc(item.name)}</strong><small>${esc(item.address)}</small></span>`
            + (item.ready
                ? `<svg class="mail-sender-check" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/></svg>`
                : `<span class="mail-sender-flag">${esc(c.senderNotReady)}</span>`)
            + '</li>';
    }).join('');

    renderMailSignatureLabel();
    renderMailInboxHead();
}

function mailSenderOptions() {
    return [...document.querySelectorAll('#mail-sender-list .mail-sender-option:not([aria-disabled="true"])')];
}

function setActiveMailSenderOption(option) {
    const list = document.getElementById('mail-sender-list');
    if (!list) return;
    list.querySelectorAll('.mail-sender-option.is-active').forEach(item => item.classList.remove('is-active'));
    if (option) {
        option.classList.add('is-active');
        list.setAttribute('aria-activedescendant', option.id);
        option.scrollIntoView({ block: 'nearest' });
    } else {
        list.removeAttribute('aria-activedescendant');
    }
}

function openMailSenderList() {
    const trigger = document.getElementById('mail-sender-trigger');
    const list = document.getElementById('mail-sender-list');
    if (!trigger || !list || trigger.disabled) return;
    list.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    const options = mailSenderOptions();
    setActiveMailSenderOption(options.find(option => option.classList.contains('is-selected')) || options[0]);
    list.focus();
}

function closeMailSenderList({ focusTrigger = false } = {}) {
    const trigger = document.getElementById('mail-sender-trigger');
    const list = document.getElementById('mail-sender-list');
    if (!list || list.hidden) return;
    list.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
    if (focusTrigger) trigger?.focus();
}

function chooseMailSender(address) {
    const select = document.getElementById('mail-sender');
    const sender = _mailSenders.find(item => item.address === address);
    if (!select || !sender?.ready) return;
    select.value = address;
    try { localStorage.setItem(MAIL_SENDER_STORAGE_KEY, address); } catch {}
    resetMailIdempotency();
    renderMailSenderPicker();
    scheduleMailPreview();
    scheduleMailDraftSave();
}

async function loadMailSenders() {
    const select = document.getElementById('mail-sender');
    const hint = document.getElementById('mail-sender-hint');
    if (!select) return;
    const c = mailText();

    try {
        const result = await platformRequest('/api/mail/senders', { method: 'GET' });
        _mailSenders = Array.isArray(result.senders) ? result.senders : [];
        _mailSupportsCopies = result.capabilities?.copies === true;
        syncMailCapabilities();
    } catch (error) {
        logger.warn('Could not load the sender list:', error);
        _mailSenders = [];
        select.innerHTML = '';
        renderMailSenderPicker();
        if (hint) {
            hint.textContent = error.code === 'api_not_configured' || error.code === 'api_timeout'
                ? c.serviceDown
                : (error.message || c.serviceDown);
            hint.classList.add('is-warning');
        }
        return;
    }

    const previous = select.value;
    select.innerHTML = _mailSenders.map(sender =>
        `<option value="${esc(sender.address)}"${sender.ready ? '' : ' disabled'}>${esc(`${sender.name} <${sender.address}>`)}</option>`
    ).join('');

    // Por este orden: el que ya estaba elegido, el del borrador o la última
    // vez, y si no el primero que pueda enviar.
    let remembered = '';
    try { remembered = localStorage.getItem(MAIL_SENDER_STORAGE_KEY) || ''; } catch {}
    const usable = address => _mailSenders.some(sender => sender.address === address && sender.ready);
    select.value = [previous, select.dataset.draftSender, remembered].find(usable)
        || _mailSenders.find(sender => sender.ready)?.address
        || '';
    delete select.dataset.draftSender;
    renderMailSenderPicker();
    scheduleMailPreview();

    if (hint) {
        // Un remitente sin credenciales propias no puede enviar: se muestra
        // deshabilitado en vez de dejar que IONOS rechace el mensaje después.
        const blocked = _mailSenders.filter(sender => !sender.ready);
        hint.classList.toggle('is-warning', blocked.length > 0);
        hint.textContent = blocked.length
            ? c.senderMissingCredentials(blocked.map(s => s.address).join(', '), blocked[0].envSuffix)
            : '';
    }
}

/* ── Destinatarios ──────────────────────────────────────────────────────────
   Cada campo es una lista de fichas. Se puede escribir y confirmar con Intro,
   coma o tabulador, pegar varias direcciones de golpe (también en la forma
   `Nombre <correo>`) o elegir uno de los clientes que sugiere la lista. */

function mailClientDirectory() {
    const seen = new Set();
    const directory = [];
    for (const client of (_allClients || [])) {
        const email = String(client.email || '').trim().toLowerCase();
        if (!email || seen.has(email)) continue;
        seen.add(email);
        directory.push({ email, label: client.company || client.name || '', name: client.name || '' });
    }
    return directory;
}

function mailContactLabel(address) {
    const wanted = String(address || '').toLowerCase();
    const client = (_allClients || []).find(item => String(item.email || '').trim().toLowerCase() === wanted);
    return client ? (client.company || client.name || '') : '';
}

/** Saca direcciones de un texto pegado o tecleado. */
function splitMailAddresses(raw) {
    const addresses = [];
    for (const piece of String(raw || '').split(/[,;\n]+/)) {
        const bracketed = piece.match(/<([^<>\s]+)>/);
        if (bracketed) {
            addresses.push(bracketed[1]);
            continue;
        }
        addresses.push(...piece.split(/\s+/).filter(Boolean));
    }
    return addresses.map(address => address.replace(/^mailto:/i, '').trim().toLowerCase()).filter(Boolean);
}

function addMailRecipients(field, raw) {
    const list = _mailRecipients[field];
    let added = false;
    for (const address of splitMailAddresses(raw)) {
        if (list.includes(address)) continue;
        list.push(address);
        added = true;
    }
    if (!added) return false;
    afterMailRecipientsChange(field);
    return true;
}

function removeMailRecipient(field, index) {
    _mailRecipients[field].splice(index, 1);
    afterMailRecipientsChange(field);
}

function afterMailRecipientsChange(field) {
    resetMailIdempotency();
    renderMailChips(field);
    syncMailDelivery();
    renderMailSummary();
    renderMailInboxHead();
    scheduleMailDraftSave();
}

function renderMailChips(field) {
    const chips = document.getElementById(`mail-${field}-chips`);
    if (!chips) return;
    const c = mailText();
    chips.innerHTML = _mailRecipients[field].map((address, index) => {
        const valid = validMailAddress(address);
        const label = valid ? mailContactLabel(address) : '';
        return `<li class="mail-chip${valid ? '' : ' is-invalid'}" title="${esc(valid ? address : c.invalidAddress(address))}">`
            + `<span class="mail-chip-text">${label ? `<strong>${esc(label)}</strong>` : ''}<span>${esc(address)}</span></span>`
            + `<button type="button" data-mail-chip-remove="${field}:${index}" aria-label="${esc(c.removeRecipient(address))}">×</button></li>`;
    }).join('');
}

/** Lo que quede escrito en un campo pasa a ficha, aunque no se haya confirmado. */
function commitMailRecipientInput(field) {
    const input = document.getElementById(MAIL_RECIPIENT_INPUTS[field]);
    if (!input?.value.trim()) return;
    addMailRecipients(field, input.value);
    input.value = '';
    closeMailSuggestions(field);
}

function commitAllMailRecipientInputs() {
    MAIL_RECIPIENT_FIELDS.forEach(commitMailRecipientInput);
}

/* Destinatarios recientes: cada envío correcto guarda sus direcciones en este
   navegador, la última primero. Salen al entrar en el campo, antes de escribir,
   y encabezan las sugerencias cuando coinciden con lo escrito. */

function mailRecentAddresses() {
    try {
        const stored = JSON.parse(localStorage.getItem(MAIL_RECENT_STORAGE_KEY) || '[]');
        return Array.isArray(stored) ? stored.filter(validMailAddress) : [];
    } catch {
        return [];
    }
}

function rememberMailRecipients(addresses) {
    const fresh = [...new Set(addresses.map(address => String(address || '').trim().toLowerCase()))]
        .filter(validMailAddress);
    if (!fresh.length) return;
    const merged = [...fresh, ...mailRecentAddresses().filter(address => !fresh.includes(address))];
    try { localStorage.setItem(MAIL_RECENT_STORAGE_KEY, JSON.stringify(merged.slice(0, MAIL_RECENT_LIMIT))); } catch {}
}

/* Sugerencias: los recientes y los clientes del CRM que coinciden con lo escrito. */

function mailSuggestionsFor(field, query) {
    const wanted = String(query || '').trim().toLowerCase();
    const taken = new Set(MAIL_RECIPIENT_FIELDS.flatMap(name => _mailRecipients[name]));
    const plain = value => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const needle = plain(wanted);
    const recent = mailRecentAddresses()
        .filter(email => !taken.has(email))
        .map(email => ({ email, label: mailContactLabel(email), name: '', recent: true }));
    if (!wanted) return recent.slice(0, 6);
    const matches = entry => entry.email.includes(wanted) || plain(entry.label).includes(needle) || plain(entry.name).includes(needle);
    const recentMatches = recent.filter(matches);
    const shown = new Set(recentMatches.map(entry => entry.email));
    const clients = mailClientDirectory().filter(entry => !taken.has(entry.email) && !shown.has(entry.email) && matches(entry));
    return [...recentMatches, ...clients].slice(0, 6);
}

function renderMailSuggestions(field) {
    const input = document.getElementById(MAIL_RECIPIENT_INPUTS[field]);
    const box = document.getElementById(`mail-suggest-${field}`);
    if (!input || !box) return;
    const matches = mailSuggestionsFor(field, input.value);
    if (!matches.length) {
        closeMailSuggestions(field);
        return;
    }
    const recentTag = mailText().recentTag;
    box.innerHTML = matches.map((entry, index) =>
        `<li role="option" id="mail-suggest-${field}-${index}" class="mail-suggest-option${index === 0 ? ' is-active' : ''}"`
        + ` data-email="${esc(entry.email)}" aria-selected="${index === 0}">`
        + `<span class="mail-avatar" data-tone="${mailSenderTone(entry.email)}" aria-hidden="true">${esc((entry.label || entry.email).charAt(0).toLocaleUpperCase())}</span>`
        + `<span class="mail-sender-text"><strong>${esc(entry.label || entry.email)}</strong>`
        + `${entry.label || entry.recent ? `<small>${esc([entry.label ? entry.email : '', entry.recent ? recentTag : ''].filter(Boolean).join(' · '))}</small>` : ''}</span></li>`
    ).join('');
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-activedescendant', `mail-suggest-${field}-0`);
}

function closeMailSuggestions(field) {
    const input = document.getElementById(MAIL_RECIPIENT_INPUTS[field]);
    const box = document.getElementById(`mail-suggest-${field}`);
    if (box) {
        box.hidden = true;
        box.innerHTML = '';
    }
    input?.setAttribute('aria-expanded', 'false');
    input?.removeAttribute('aria-activedescendant');
}

function moveMailSuggestion(field, step) {
    const box = document.getElementById(`mail-suggest-${field}`);
    const input = document.getElementById(MAIL_RECIPIENT_INPUTS[field]);
    const options = [...(box?.querySelectorAll('.mail-suggest-option') || [])];
    if (!options.length) return;
    const current = options.findIndex(option => option.classList.contains('is-active'));
    const next = options[(current + step + options.length) % options.length];
    options.forEach(option => {
        option.classList.toggle('is-active', option === next);
        option.setAttribute('aria-selected', String(option === next));
    });
    input?.setAttribute('aria-activedescendant', next.id);
    next.scrollIntoView({ block: 'nearest' });
}

function pickMailSuggestion(field, email) {
    const input = document.getElementById(MAIL_RECIPIENT_INPUTS[field]);
    addMailRecipients(field, email);
    if (input) {
        input.value = '';
        input.focus();
    }
    closeMailSuggestions(field);
}

function wireMailRecipientField(field) {
    const input = document.getElementById(MAIL_RECIPIENT_INPUTS[field]);
    const box = document.getElementById(`mail-suggest-${field}`);
    const container = input?.closest('.mail-chip-field');
    if (!input) return;

    container?.addEventListener('click', event => {
        if (event.target === container || event.target.classList?.contains('mail-chips')) input.focus();
    });
    document.getElementById(`mail-${field}-chips`)?.addEventListener('click', event => {
        const remove = event.target.closest('[data-mail-chip-remove]');
        if (!remove) return;
        removeMailRecipient(field, Number(remove.dataset.mailChipRemove.split(':')[1]));
        input.focus();
    });

    input.addEventListener('keydown', event => {
        const open = box && !box.hidden;
        if (event.key === 'ArrowDown' && open) { event.preventDefault(); moveMailSuggestion(field, 1); return; }
        if (event.key === 'ArrowUp' && open) { event.preventDefault(); moveMailSuggestion(field, -1); return; }
        if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); closeMailSuggestions(field); return; }
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) return;
        if (event.key === 'Enter' || event.key === ',' || event.key === ';' || (event.key === 'Tab' && input.value.trim())) {
            const active = open ? box.querySelector('.mail-suggest-option.is-active') : null;
            if (active && event.key !== ',' && event.key !== ';') {
                event.preventDefault();
                pickMailSuggestion(field, active.dataset.email);
                return;
            }
            if (input.value.trim()) {
                event.preventDefault();
                commitMailRecipientInput(field);
            } else if (event.key === 'Enter') {
                event.preventDefault();
            }
            return;
        }
        if (event.key === 'Backspace' && !input.value && _mailRecipients[field].length) {
            removeMailRecipient(field, _mailRecipients[field].length - 1);
        }
    });
    input.addEventListener('input', () => {
        // Al pegar o escribir un separador, lo anterior ya es una dirección.
        const value = input.value;
        const lastSeparator = Math.max(value.lastIndexOf(','), value.lastIndexOf(';'), value.lastIndexOf('\n'));
        if (lastSeparator >= 0) {
            addMailRecipients(field, value.slice(0, lastSeparator));
            input.value = value.slice(lastSeparator + 1).trimStart();
        }
        renderMailSuggestions(field);
    });
    input.addEventListener('focus', () => renderMailSuggestions(field));
    input.addEventListener('paste', event => {
        const text = event.clipboardData?.getData('text') || '';
        if (!/@/.test(text) || !/[\s,;<]/.test(text.trim())) return;
        event.preventDefault();
        addMailRecipients(field, `${input.value} ${text}`);
        input.value = '';
        closeMailSuggestions(field);
    });
    input.addEventListener('blur', () => {
        // Se deja un instante para que el clic en una sugerencia llegue antes.
        setTimeout(() => {
            if (document.activeElement !== input) commitMailRecipientInput(field);
        }, 120);
    });
    box?.addEventListener('mousedown', event => {
        const option = event.target.closest('.mail-suggest-option');
        if (!option) return;
        event.preventDefault();
        pickMailSuggestion(field, option.dataset.email);
    });
}

/* Filas opcionales: CC, CCO y «Responder a». Cerrar una vacía su valor. */

function setMailRowVisible(kind, visible, { focus = false } = {}) {
    const row = document.getElementById(`mail-row-${kind}`);
    const toggle = document.getElementById(`mail-${kind}-toggle`);
    if (!row) return;
    row.hidden = !visible;
    if (toggle) {
        toggle.hidden = visible;
        toggle.setAttribute('aria-expanded', String(visible));
    }
    if (!visible) {
        if (kind === 'reply') {
            const reply = document.getElementById('mail-reply-to');
            if (reply) reply.value = '';
        } else if (_mailRecipients[kind]?.length) {
            _mailRecipients[kind] = [];
            afterMailRecipientsChange(kind);
        }
        const input = document.getElementById(kind === 'reply' ? 'mail-reply-to' : MAIL_RECIPIENT_INPUTS[kind]);
        if (input) input.value = '';
    }
    if (visible && focus) document.getElementById(kind === 'reply' ? 'mail-reply-to' : MAIL_RECIPIENT_INPUTS[kind])?.focus();
    syncMailDelivery();
    scheduleMailDraftSave();
}

/** Sin soporte en el servicio, CC y CCO desaparecen, con lo que tuvieran. */
function syncMailCapabilities() {
    for (const kind of ['cc', 'bcc']) {
        const row = document.getElementById(`mail-row-${kind}`);
        const toggle = document.getElementById(`mail-${kind}-toggle`);
        if (!_mailSupportsCopies && row && !row.hidden) setMailRowVisible(kind, false);
        if (toggle) toggle.hidden = !_mailSupportsCopies || !row?.hidden;
    }
    syncMailDelivery();
}

/* ── Reparto: uno a uno o en grupo ── */

function effectiveMailDelivery() {
    if (_mailRecipients.to.length < 2) return 'group';
    if (!_mailSupportsCopies) return 'individual';
    if (_mailRecipients.cc.length || _mailRecipients.bcc.length) return 'group';
    return _mailDelivery;
}

function syncMailDelivery() {
    const block = document.getElementById('mail-delivery');
    if (!block) return;
    const c = mailText();
    const count = _mailRecipients.to.length;
    const copies = _mailRecipients.cc.length + _mailRecipients.bcc.length > 0;
    const mode = effectiveMailDelivery();
    block.hidden = count < 2 || !_mailSupportsCopies;
    block.querySelectorAll('[data-mail-delivery]').forEach(button => {
        const checked = button.dataset.mailDelivery === mode;
        button.setAttribute('aria-checked', String(checked));
        button.classList.toggle('is-active', checked);
        button.disabled = copies && button.dataset.mailDelivery === 'individual';
    });
    const hint = document.getElementById('mail-delivery-hint');
    if (hint) {
        hint.textContent = copies
            ? c.deliveryCopiesHint
            : (mode === 'individual' ? c.deliveryIndividualHint(count) : c.deliveryGroupHint);
    }
}

/* ── Cuerpo escrito ─────────────────────────────────────────────────────────
   «Escribir» produce el mismo correo que las plantillas de
   `Estandares/CORREOS`: cabecera λ ELYSIUM con la fecha, tarjeta blanca,
   firma oscura y sello. Cada región lleva su dominio, como en las plantillas:
   Costa Rica enlaza a elysiumdr.com/es/, Portugal a elysiumdr.pt. Y el correo
   se ve siempre en claro, también en los clientes que fuerzan el modo oscuro. */

const MAIL_LETTER_REGIONS = {
    'es-CR': { lang: 'es', locale: 'es-CR', site: 'https://elysiumdr.com/es/', siteLabel: 'elysiumdr.com', place: '',
        sealAlt: 'Sello Elysium', founder: 'Fundador y director', social: 'Redes sociales',
        info: 'Información', consultant: 'Consultoría' },
    'es-ES': { lang: 'es', locale: 'es-ES', site: 'https://elysiumdr.es/', siteLabel: 'elysiumdr.es', place: 'Bragança',
        sealAlt: 'Sello Elysium', founder: 'Fundador y director', social: 'Redes sociales',
        info: 'Información', consultant: 'Consultoría' },
    'pt-PT': { lang: 'pt-PT', locale: 'pt-PT', site: 'https://elysiumdr.pt/', siteLabel: 'elysiumdr.pt', place: 'Bragança',
        sealAlt: 'Selo Elysium', founder: 'Fundador e diretor', social: 'Redes sociais',
        info: 'Informações', consultant: 'Consultoria' },
    en: { lang: 'en-GB', locale: 'en-GB', site: 'https://elysiumdr.eu/', siteLabel: 'elysiumdr.eu', place: '',
        sealAlt: 'Elysium seal', founder: 'Founder and director', social: 'Social media',
        info: 'Information', consultant: 'Consulting' }
};

/* Las firmas del selector «Sign as». Las de Daniel llevan su foto y su página;
   las de la empresa, el sello oscuro, y su nombre es el del equipo en el idioma
   de la carta. Al cambiar de remitente se elige la firma de ese buzón, salvo
   que se haya escogido otra a mano. */
const MAIL_SIGNATURE_PHOTO = 'https://elysiumdr.eu/Images/daniel-morales-avatar.png';
const MAIL_SIGNATURE_LOGO = 'https://elysiumdr.eu/Images/elysium-firma-logo.png';
const MAIL_SIGNATURES = {
    'daniel-morales': { label: 'Sign as Daniel Morales λ', name: 'Daniel Morales', address: 'daniel.morales@elysiumdr.eu', role: 'founder', photo: MAIL_SIGNATURE_PHOTO, page: 'danielalonzzo' },
    'daniel-avila': { label: 'Sign as Daniel Ávila λ', name: 'Daniel Ávila', address: 'daniel.avila@elysiumdr.eu', role: 'founder', photo: MAIL_SIGNATURE_PHOTO, page: 'danielalonzzo' },
    social: { label: 'Sign as Social Media λ', team: 'social', address: 'social.media@elysiumdr.eu' },
    info: { label: 'Sign as Info λ', team: 'info', address: 'info@elysiumdr.eu' },
    consultant: { label: 'Sign as Consultant λ', team: 'consultant', address: 'consultant@elysiumdr.eu' }
};
let _mailSignatureChosen = false;

function mailSignatureForSender(address) {
    const wanted = String(address || '').toLowerCase();
    return Object.keys(MAIL_SIGNATURES).find(key => MAIL_SIGNATURES[key].address === wanted) || 'info';
}

const MAIL_LETTER_COLORS = {
    background: ['f6f4ef', 'ffffff', '080c15', '173e62'],
    text: ['173e62', '18334b', '3f5566', '718596', '2997ff', 'ffffff', 'a9bccd', '6fb6ff', '41566b', '4f7188']
};

function defaultMailLetterRegion() {
    return currentLang === 'pt' ? 'pt-PT' : currentLang === 'en' ? 'en' : 'es-CR';
}

function currentMailLetterRegion() {
    const value = document.getElementById('mail-letter-lang')?.value;
    return MAIL_LETTER_REGIONS[value] ? value : defaultMailLetterRegion();
}

/** Texto escapado con enlaces y **negrita**. */
function mailInlineHtml(text) {
    const link = 'color:#2997ff;text-decoration:none';
    const linked = esc(text).replace(
        /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]»"'])|(www\.[^\s<]+[^\s<.,;:!?)\]»"'])|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g,
        (match, url, www, email) => {
            if (url) return `<a href="${url}" target="_blank" style="${link}" class="lc-2997ff">${url}</a>`;
            if (www) return `<a href="https://${www}" target="_blank" style="${link}" class="lc-2997ff">${www}</a>`;
            return `<a href="mailto:${email}" style="${link}" class="lc-2997ff">${email}</a>`;
        });
    return linked.replace(/\*\*([^*\n]+?)\*\*/g, '<strong style="color:#173e62;font-weight:700" class="lc-173e62">$1</strong>');
}

/** Bloques del texto: párrafos separados por una línea en blanco y listas «- ». */
function mailTextBlocks(text) {
    return String(text || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/)
        .map(block => block.replace(/^\n+|\s+$/g, ''))
        .filter(block => block.trim())
        .map(block => {
            const lines = block.split('\n');
            const bullet = /^\s*[-•*]\s+/;
            return lines.every(line => bullet.test(line))
                ? { type: 'list', items: lines.map(line => line.replace(bullet, '')) }
                : { type: 'paragraph', lines };
        });
}

function buildWrittenMailHtml() {
    const text = document.getElementById('mail-body-text')?.value || '';
    const sender = selectedMailSender() || { name: 'Elysium', address: 'info@elysiumdr.eu' };
    const region = MAIL_LETTER_REGIONS[currentMailLetterRegion()];
    const signatureKey = document.getElementById('mail-signature')?.value ?? mailSignatureForSender(sender.address);
    const signer = MAIL_SIGNATURES[signatureKey] || null;
    const subject = document.getElementById('mail-subject')?.value.trim() || '';
    const blocks = mailTextBlocks(text);

    // Un saludo corto que acaba en coma o dos puntos va en el tono oscuro,
    // como en las plantillas.
    const first = blocks[0];
    const greeting = first?.type === 'paragraph' && first.lines.length === 1
        && first.lines[0].length <= 90 && /[,:]\s*$/.test(first.lines[0]);
    const body = blocks.map((block, index) => {
        const margin = index === 0 ? '0' : '16px 0 0';
        if (block.type === 'list') {
            return `<ul style="margin:${margin};padding:0 0 0 22px;color:#3f5566;font-size:16px;line-height:1.7" class="lc-3f5566">`
                + block.items.map(item => `<li style="margin:4px 0 0">${mailInlineHtml(item)}</li>`).join('') + '</ul>';
        }
        const tone = index === 0 && greeting ? '173e62' : '3f5566';
        return `<p style="margin:${margin};color:#${tone};font-size:16px;line-height:1.7" class="lc-${tone}">`
            + block.lines.map(mailInlineHtml).join('<br>') + '</p>';
    }).join('\n              ');

    const preheaderSource = blocks.slice(greeting ? 1 : 0).find(block => block.type === 'paragraph');
    const preheader = (preheaderSource?.lines.join(' ') || '').replace(/\*\*/g, '').slice(0, 140);

    const date = new Intl.DateTimeFormat(region.locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    const dateLine = region.place ? `${region.place}, ${date}` : date;

    const signerName = signer ? (signer.name || region[signer.team]) : '';
    const role = signer?.role === 'founder' ? `${region.founder} · ` : '';
    const page = signer?.page ? `${region.site}${signer.page}` : region.site;
    const portrait = signer
        ? `<a href="${esc(page)}" target="_blank" style="text-decoration:none"><img src="${esc(signer.photo || MAIL_SIGNATURE_LOGO)}" width="84" height="84" alt="${esc(signerName)}" style="display:block;width:84px;height:84px;border:0;border-radius:50%"></a>`
        : '';
    const signature = signer ? `
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#080c15" style="width:100%;margin-top:28px;background:#080c15;border-radius:22px" class="lb-080c15">
                <tr>
                  <td class="sign-photo" width="84" valign="middle" style="width:84px;padding:20px 0 20px 22px">${portrait}</td>
                  <td class="sign-text" valign="middle" style="padding:20px 22px 20px 18px">
                    <p style="margin:0;font-size:17px;font-weight:700;line-height:1.3;letter-spacing:-.01em"><a href="${esc(page)}" target="_blank" style="color:#ffffff;text-decoration:none" class="lc-ffffff">${esc(signerName)}</a></p>
                    <p style="margin:3px 0 0;color:#a9bccd;font-size:13px;line-height:1.5" class="lc-a9bccd">${esc(role)}Elysium λ Development &amp; Research</p>
                    <p style="margin:8px 0 0;font-size:13px;line-height:1.5"><a href="${esc(region.site)}" target="_blank" style="color:#6fb6ff;text-decoration:none" class="lc-6fb6ff">${esc(region.siteLabel)}</a><span style="color:#41566b" class="lc-41566b">&nbsp; · &nbsp;</span><a href="mailto:${esc(signer.address)}" style="color:#6fb6ff;text-decoration:none" class="lc-6fb6ff">${esc(signer.address)}</a></p>
                  </td>
                </tr>
              </table>` : '';

    const darkGuard = [
        ...MAIL_LETTER_COLORS.background.map(hex => `.lb-${hex} { background: #${hex} !important; background-color: #${hex} !important; }`),
        ...MAIL_LETTER_COLORS.text.map(hex => `.lc-${hex} { color: #${hex} !important; -webkit-text-fill-color: #${hex} !important; }`)
    ].join('\n      ');
    const outlookGuard = [
        ...MAIL_LETTER_COLORS.background.map(hex => `[data-ogsb] .lb-${hex}, .lb-${hex}[data-ogsb] { background-color: #${hex} !important; }`),
        ...MAIL_LETTER_COLORS.text.map(hex => `[data-ogsc] .lc-${hex}, .lc-${hex}[data-ogsc] { color: #${hex} !important; }`)
    ].join('\n    ');

    return `<!doctype html>
<html lang="${region.lang}" style="color-scheme:light only;background:#f6f4ef">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light">
  <title>${esc(subject)}</title>
  <style>
    :root { color-scheme: light only; supported-color-schemes: light; }
    body, table, td { color-scheme: light only !important; }
    @media (max-width: 620px) {
      .email-shell { padding: 18px 8px !important; }
      .email-card { padding: 32px 22px !important; border-radius: 24px !important; }
      .head-cell { display: block !important; width: 100% !important; text-align: left !important; }
      .head-date { padding-top: 6px !important; }
      .sign-photo { width: 64px !important; padding-left: 18px !important; }
      .sign-photo img { width: 64px !important; height: 64px !important; }
      .sign-text { padding-left: 14px !important; padding-right: 18px !important; }
    }
  </style>
  <style>
    @media (prefers-color-scheme: dark) {
      ${darkGuard}
    }
  </style>
  <style>
    ${outlookGuard}
  </style>
</head>
<body bgcolor="#f6f4ef" style="margin:0;padding:0;background:#f6f4ef;color:#18334b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased" class="lb-f6f4ef lc-18334b">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(preheader)}</div>` : ''}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f6f4ef" class="email-shell lb-f6f4ef" style="width:100%;background:#f6f4ef;padding:44px 12px">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:640px">
          <tr>
            <td style="padding:0 12px 24px">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td class="head-cell lc-173e62" style="color:#173e62;font-size:22px;font-weight:700;letter-spacing:.08em"><span style="color:#2997ff" class="lc-2997ff">λ</span>&nbsp; ELYSIUM</td>
                  <td class="head-cell head-date lc-718596" align="right" style="color:#718596;font-size:13px;text-align:right">${esc(dateLine)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td bgcolor="#ffffff" class="email-card lb-ffffff" style="background:#ffffff;border-radius:30px;padding:46px 44px;box-shadow:0 20px 60px rgba(33,65,88,.08)">
              ${body}${signature}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:30px 8px 0">
              <img src="${MAIL_SEAL_PUBLIC_URL}" width="78" height="78" alt="${esc(region.sealAlt)}" style="display:block;width:78px;height:78px;margin:0 auto 12px;border:0">
              <p style="margin:0;color:#718596;font-size:12px;line-height:1.65;text-align:center" class="lc-718596">Elysium λ Development &amp; Research${region.place ? ` · ${esc(region.place)}, Portugal` : ''}<br><a href="${esc(region.site)}" target="_blank" style="color:#4f7188;text-decoration:none" class="lc-4f7188">${esc(region.siteLabel)}</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** Rellena el selector de firma y, si nadie lo tocó, sigue al remitente. */
function renderMailSignatureLabel() {
    const select = document.getElementById('mail-signature');
    if (!select) return;
    const c = mailText();
    const label = document.getElementById('mail-signature-label');
    if (label) label.textContent = c.signatureLabel;
    const current = select.value;
    select.innerHTML = Object.entries(MAIL_SIGNATURES)
        .map(([key, signature]) => `<option value="${key}" translate="no">${esc(signature.label)}</option>`).join('')
        + `<option value="">${esc(c.signatureNone)}</option>`;
    const sender = selectedMailSender();
    select.value = _mailSignatureChosen ? current : mailSignatureForSender(sender?.address);
}

/* ── Modos del cuerpo ── */

function setMailBodyMode(mode) {
    if (!['write', 'template'].includes(mode)) return;
    if (_mailEditing && mode !== 'template') setMailEditing(false);
    _mailBodyMode = mode;
    document.querySelectorAll('[data-mail-body]').forEach(tab => {
        const selected = tab.dataset.mailBody === mode;
        tab.setAttribute('aria-selected', String(selected));
        tab.classList.toggle('is-active', selected);
        tab.tabIndex = selected ? 0 : -1;
    });
    const write = document.getElementById('mail-write-pane');
    const template = document.getElementById('mail-template-pane');
    const language = document.getElementById('mail-letter-lang-field');
    if (write) write.hidden = mode !== 'write';
    if (template) template.hidden = mode !== 'template';
    if (language) language.hidden = mode !== 'write';
    resetMailIdempotency();
    refreshMailPreview();
    scheduleMailDraftSave();
}

/* ── Previsualización ── */

function mailSealPreviewUrl() {
    return `${window.location.origin}/Images/elysium-email-seal.svg`;
}

/* Las plantillas de `Estandares/` traen el sello con su URL pública para que se
   vea al abrirlas desde la carpeta; con `cid:` el navegador no lo encuentra. */
const MAIL_SEAL_PUBLIC_URL = 'https://elysiumdr.eu/Images/elysium-email-seal.svg';

/** Devuelve el sello a `cid:` venga como venga, para que el backend lo incruste. */
function withMailSealCid(html) {
    return String(html || '')
        .replaceAll(mailSealPreviewUrl(), 'cid:elysium-email-seal')
        .replaceAll(MAIL_SEAL_PUBLIC_URL, 'cid:elysium-email-seal');
}

/* ── Edición en la previsualización ──────────────────────────────────────────
   El compositor solo aceptaba la plantilla tal y como venía del archivo, así
   que una errata obligaba a corregir el HTML fuera y volver a importarlo. El
   marco se vuelve editable a demanda y lo que se envía se lee de vuelta de él.
   Sólo con plantilla: el texto escrito se corrige en su propio campo.

   La sustitución del sello va en los dos sentidos: en pantalla `cid:` no se
   puede resolver y se cambia por la URL del sitio, y al recuperar el HTML hay
   que devolverlo a `cid:` para que el backend lo incruste como adjunto en vez
   de dejar una imagen remota que los clientes bloquean. */
let _mailEditing = false;

function mailPreviewDocument() {
    const frame = document.getElementById('mail-live-preview-frame');
    try {
        return frame?.contentDocument || null;
    } catch {
        return null;
    }
}

/** El HTML que se va a enviar: el escrito, el editado si se tocó, o el importado. */
function currentMailHtml() {
    if (_mailBodyMode === 'write') return withMailSealCid(buildWrittenMailHtml());
    const doc = mailPreviewDocument();
    if (!_mailEditing || !doc?.documentElement) return withMailSealCid(_mailTemplateHtml);
    return withMailSealCid(doc.documentElement.outerHTML);
}

/** Vuelca lo editado a `_mailTemplateHtml` para no perderlo al alternar. */
function commitMailEdits() {
    if (!_mailEditing) return;
    const html = currentMailHtml();
    if (html && html !== _mailTemplateHtml) {
        _mailTemplateHtml = html;
        resetMailIdempotency();
    }
}

function setMailEditing(enabled) {
    const doc = mailPreviewDocument();
    const toggle = document.getElementById('mail-edit-toggle');
    const hint = document.getElementById('mail-edit-hint');
    const c = mailText();
    if (!doc?.body) return;
    if (!enabled) commitMailEdits();
    _mailEditing = enabled;
    doc.body.contentEditable = enabled ? 'true' : 'false';
    doc.body.style.outline = enabled ? '2px dashed rgba(41,151,255,.45)' : '';
    doc.body.style.outlineOffset = enabled ? '-2px' : '';
    if (toggle) {
        toggle.setAttribute('aria-pressed', String(enabled));
        toggle.classList.toggle('is-active', enabled);
        toggle.textContent = enabled ? c.editDone : c.editText;
    }
    if (hint) hint.hidden = !enabled;
    if (enabled) doc.body.focus?.();
}

function syncMailEditAvailability() {
    const toggle = document.getElementById('mail-edit-toggle');
    const hint = document.getElementById('mail-edit-hint');
    const available = _mailBodyMode === 'template' && Boolean(_mailTemplateHtml);
    if (toggle) {
        toggle.hidden = !available;
        toggle.textContent = _mailEditing ? mailText().editDone : mailText().editText;
    }
    if (!available) {
        _mailEditing = false;
        if (hint) hint.hidden = true;
    }
}

/* La vista previa enseña la plantilla tal como sale: sin pie añadido. Las
   plantillas traen su propio sello y el backend ya no pone otro debajo. */
function mailPreviewHtml(html) {
    return String(html || '').replaceAll('cid:elysium-email-seal', mailSealPreviewUrl());
}

/** Pinta el marco conservando el desplazamiento: se repinta a cada tecla. */
function showMailPreview(html) {
    const frame = document.getElementById('mail-live-preview-frame');
    const empty = document.getElementById('mail-preview-empty');
    if (!frame) return;
    if (!html) {
        frame.srcdoc = '';
        frame.hidden = true;
        if (empty) empty.hidden = false;
        return;
    }
    let scroll = 0;
    try { scroll = frame.hidden ? 0 : (frame.contentWindow?.scrollY || 0); } catch {}
    frame.addEventListener('load', () => {
        try { if (scroll) frame.contentWindow?.scrollTo(0, scroll); } catch {}
        syncMailEditAvailability();
    }, { once: true });
    frame.srcdoc = mailPreviewHtml(html);
    frame.hidden = false;
    if (empty) empty.hidden = true;
}

function refreshMailPreview() {
    clearTimeout(_mailPreviewTimer);
    const c = mailText();
    const badge = document.getElementById('mail-preview-badge');
    let state = '';
    if (_mailBodyMode === 'write') {
        const hasText = Boolean(document.getElementById('mail-body-text')?.value.trim());
        showMailPreview(hasText ? buildWrittenMailHtml() : '');
        state = hasText ? 'live' : '';
    } else if (!_mailEditing) {
        showMailPreview(_mailTemplateHtml);
        state = _mailTemplateHtml ? 'ready' : '';
    } else {
        state = 'ready';
    }
    if (badge) {
        badge.textContent = state === 'live' ? c.liveBadge : state === 'ready' ? c.readyTemplate : c.noTemplate;
        badge.classList.toggle('is-ready', state === 'ready');
        badge.classList.toggle('is-live', state === 'live');
        badge.hidden = _mailBodyMode === 'write' && !state;
    }
    syncMailEditAvailability();
    renderMailInboxHead();
}

function scheduleMailPreview() {
    clearTimeout(_mailPreviewTimer);
    _mailPreviewTimer = setTimeout(refreshMailPreview, 180);
}

/** La cabecera de la bandeja: remitente, destinatarios y asunto como se verán. */
function renderMailInboxHead() {
    const c = mailText();
    const sender = selectedMailSender();
    const subject = document.getElementById('mail-subject')?.value.trim();
    const subjectElement = document.getElementById('mail-inbox-subject');
    if (subjectElement) {
        subjectElement.textContent = subject || c.noSubject;
        subjectElement.classList.toggle('is-empty', !subject);
    }
    paintMailAvatar(document.getElementById('mail-inbox-avatar'), sender);
    const name = document.getElementById('mail-inbox-name');
    const address = document.getElementById('mail-inbox-address');
    if (name) name.textContent = sender?.name || 'Elysium';
    if (address) address.textContent = sender ? `<${sender.address}>` : '';
    const to = document.getElementById('mail-inbox-to');
    if (to) {
        const shown = list => list.map(item => mailContactLabel(item) || item).join(', ');
        to.textContent = _mailRecipients.to.length
            ? c.inboxTo(shown(_mailRecipients.to), shown(_mailRecipients.cc))
            : c.noRecipients;
    }
}

function setMailDevice(device) {
    const stage = document.getElementById('mail-live-preview-container');
    stage?.classList.toggle('is-mobile', device === 'mobile');
    document.querySelectorAll('[data-mail-device]').forEach(button => {
        const active = button.dataset.mailDevice === device;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
    });
}

/* ── Plantilla importada ── */

async function setMailTemplate(file) {
    const c = mailText();
    if (!file) return;
    if (file.size <= 0) {
        setMailMessage(c.emptyFile(file.name || 'HTML'), 'is-error');
        return;
    }
    if (file.size > MAIL_MAX_HTML_BYTES) {
        setMailMessage(c.htmlTooLarge(formatBytes(MAIL_MAX_HTML_BYTES)), 'is-error');
        return;
    }
    if (!/\.html?$/i.test(file.name) && file.type !== 'text/html') {
        setMailMessage(c.importError, 'is-error');
        return;
    }
    try {
        const html = await file.text();
        if (!html.trim()) {
            setMailMessage(c.emptyFile(file.name), 'is-error');
            return;
        }
        _mailTemplateFile = file;
        _mailTemplateHtml = html;
        _mailEditing = false;
        resetMailIdempotency();

        const summary = document.getElementById('mail-template-summary');
        const fileName = document.getElementById('mail-file-name');
        if (fileName) fileName.textContent = file.name;
        if (summary) summary.hidden = false;
        // Una plantilla soltada lleva al modo plantilla aunque se estuviera escribiendo.
        if (_mailBodyMode !== 'template') setMailBodyMode('template');
        else refreshMailPreview();
        applyMailTemplateHeaders(new DOMParser().parseFromString(html, 'text/html'));
        setMailMessage(c.imported(file.name), 'is-success');
    } catch (error) {
        logger.warn('Could not read the HTML template:', error);
        setMailMessage(c.importError, 'is-error');
    }
}

/* Las plantillas de `Estandares/CORREOS` declaran su destinatario y su asunto
   en `<meta name="elysium-mail-to">` y `<meta name="elysium-mail-subject">`.
   Lo que puso una plantilla se sustituye al cargar otra; lo que escribió la
   persona a mano no se toca, para no cambiarle el destinatario sin avisar. */
let _mailToFromTemplate = [];
let _mailSubjectFromTemplate = '';

function applyMailTemplateHeaders(doc) {
    const meta = name => doc.querySelector(`meta[name="${name}"]`)?.getAttribute('content')?.trim() || '';

    const subject = document.getElementById('mail-subject');
    const wantedSubject = (meta('elysium-mail-subject') || doc.title.trim()).slice(0, 250);
    const current = subject?.value.trim() || '';
    if (subject && wantedSubject && (!current || current === _mailSubjectFromTemplate)) {
        subject.value = wantedSubject;
        _mailSubjectFromTemplate = wantedSubject;
        syncMailSubjectCounter();
    }

    const wantedTo = splitMailAddresses(meta('elysium-mail-to'));
    const to = _mailRecipients.to;
    const onlyFromTemplate = to.every(address => _mailToFromTemplate.includes(address));
    if (wantedTo.length && onlyFromTemplate) {
        to.splice(0, to.length);
        addMailRecipients('to', wantedTo.join(','));
        _mailToFromTemplate = [...wantedTo];
    }
}

function clearMailTemplate() {
    _mailTemplateFile = null;
    _mailTemplateHtml = '';
    _mailEditing = false;
    resetMailIdempotency();
    const input = document.getElementById('mail-template');
    const summary = document.getElementById('mail-template-summary');
    if (input) input.value = '';
    if (summary) summary.hidden = true;
    refreshMailPreview();
}

/* ── Adjuntos ── */

function mailAttachmentsTotal() {
    return _mailAttachments.reduce((sum, file) => sum + file.size, 0);
}

function renderMailAttachments() {
    const list = document.getElementById('mail-attachment-list');
    if (!list) return [];
    const c = mailText();

    const total = mailAttachmentsTotal();
    list.innerHTML = _mailAttachments.map((file, index) => {
        const oversize = file.size > MAIL_MAX_ATTACHMENT_BYTES;
        const extension = (file.name.match(/\.([a-z0-9]{1,4})$/i)?.[1] || '·').toUpperCase();
        return `<li${oversize ? ' class="is-oversize"' : ''}>`
            + `<span class="mail-attachment-type" aria-hidden="true">${esc(extension)}</span>`
            + `<span class="mail-attachment-name" title="${esc(file.name)}">${esc(file.name)}</span>`
            + `<span class="mail-attachment-size">${esc(formatBytes(file.size))}</span>`
            + `<button class="mail-attachment-remove" type="button" data-mail-attachment-remove="${index}"`
            + ` aria-label="${esc(c.removeRecipient(file.name))}">×</button></li>`;
    }).join('');

    const meter = document.getElementById('mail-attachment-meter');
    const bar = document.getElementById('mail-attachment-meter-bar');
    if (meter && bar) {
        meter.hidden = !_mailAttachments.length;
        bar.style.width = `${Math.min(100, (total / MAIL_MAX_TOTAL_ATTACHMENT_BYTES) * 100).toFixed(1)}%`;
        meter.classList.toggle('is-over', total > MAIL_MAX_TOTAL_ATTACHMENT_BYTES);
    }
    renderMailSummary();

    const problems = [];
    if (_mailAttachments.length > MAIL_MAX_ATTACHMENTS) problems.push(c.tooManyFiles(MAIL_MAX_ATTACHMENTS));
    if (_mailAttachments.some(file => file.size === 0)) {
        const empty = _mailAttachments.find(file => file.size === 0);
        problems.push(c.emptyFile(empty?.name || 'File'));
    }
    if (_mailAttachments.some(file => file.size > MAIL_MAX_ATTACHMENT_BYTES)) {
        problems.push(c.fileTooLarge(formatBytes(MAIL_MAX_ATTACHMENT_BYTES)));
    }
    if (total > MAIL_MAX_TOTAL_ATTACHMENT_BYTES) {
        problems.push(c.totalTooLarge(formatBytes(MAIL_MAX_TOTAL_ATTACHMENT_BYTES)));
    }
    return problems;
}

function addMailAttachments(files) {
    const incoming = Array.from(files || []);
    if (!incoming.length) return;
    const known = new Set(_mailAttachments.map(file => `${file.name}:${file.size}:${file.lastModified}`));
    for (const file of incoming) {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (!known.has(key)) {
            known.add(key);
            _mailAttachments.push(file);
        }
    }
    resetMailIdempotency();
    const problems = renderMailAttachments();
    setMailMessage(
        problems.join(' ') || `${mailText().attachmentsCount(_mailAttachments.length)} · ${formatBytes(mailAttachmentsTotal())}`,
        problems.length ? 'is-error' : ''
    );
}

/* ── Resumen, asunto y borrador ── */

function mailRecipientTotal() {
    return new Set(MAIL_RECIPIENT_FIELDS.flatMap(field => _mailRecipients[field])).size;
}

function renderMailSummary() {
    const summary = document.getElementById('mail-summary');
    if (!summary) return;
    const c = mailText();
    const parts = [c.recipientsCount(mailRecipientTotal())];
    if (_mailAttachments.length) {
        parts.push(`${c.attachmentsCount(_mailAttachments.length)} (${formatBytes(mailAttachmentsTotal())})`);
    }
    summary.textContent = parts.join(' · ');
}

function syncMailSubjectCounter() {
    const subject = document.getElementById('mail-subject');
    const counter = document.getElementById('mail-subject-count');
    if (!subject || !counter) return;
    counter.textContent = `${subject.value.length}/250`;
    counter.classList.toggle('is-near', subject.value.length > 220);
}

/* El borrador vive en este navegador: un recargo o un cambio de sección no se
   lleva lo escrito. No guarda la plantilla ni los adjuntos, que son archivos. */
function mailDraftSnapshot() {
    return {
        sender: document.getElementById('mail-sender')?.value || '',
        to: [..._mailRecipients.to],
        cc: [..._mailRecipients.cc],
        bcc: [..._mailRecipients.bcc],
        replyTo: document.getElementById('mail-reply-to')?.value.trim() || '',
        rows: ['cc', 'bcc', 'reply'].filter(kind => !document.getElementById(`mail-row-${kind}`)?.hidden),
        subject: document.getElementById('mail-subject')?.value || '',
        bodyMode: _mailBodyMode,
        bodyText: document.getElementById('mail-body-text')?.value || '',
        letterRegion: currentMailLetterRegion(),
        signature: document.getElementById('mail-signature')?.value ?? '',
        signatureChosen: _mailSignatureChosen,
        delivery: _mailDelivery
    };
}

function saveMailDraft() {
    clearTimeout(_mailDraftTimer);
    const draft = mailDraftSnapshot();
    const meaningful = draft.to.length || draft.cc.length || draft.bcc.length
        || draft.subject.trim() || draft.bodyText.trim();
    try {
        if (meaningful) localStorage.setItem(MAIL_DRAFT_STORAGE_KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
        else localStorage.removeItem(MAIL_DRAFT_STORAGE_KEY);
    } catch {
        return;
    }
    if (meaningful) flashMailDraftState(mailText().draftSaved);
}

function scheduleMailDraftSave() {
    if (!_mailDraftReady) return;
    clearTimeout(_mailDraftTimer);
    _mailDraftTimer = setTimeout(saveMailDraft, 700);
}

function clearMailDraft() {
    clearTimeout(_mailDraftTimer);
    try { localStorage.removeItem(MAIL_DRAFT_STORAGE_KEY); } catch {}
}

function flashMailDraftState(text) {
    const state = document.getElementById('mail-draft-state');
    if (!state) return;
    state.textContent = text;
    state.classList.add('is-visible');
    clearTimeout(_mailDraftStateTimer);
    _mailDraftStateTimer = setTimeout(() => state.classList.remove('is-visible'), 2200);
}

function restoreMailDraft() {
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(MAIL_DRAFT_STORAGE_KEY) || 'null'); } catch {}
    if (!draft || typeof draft !== 'object') return;
    const text = value => typeof value === 'string' ? value : '';
    for (const field of MAIL_RECIPIENT_FIELDS) {
        _mailRecipients[field] = Array.isArray(draft[field]) ? draft[field].map(String).slice(0, MAIL_MAX_RECIPIENTS) : [];
        renderMailChips(field);
    }
    const rows = new Set(Array.isArray(draft.rows) ? draft.rows : []);
    if (_mailRecipients.cc.length) rows.add('cc');
    if (_mailRecipients.bcc.length) rows.add('bcc');
    if (text(draft.replyTo)) rows.add('reply');
    for (const kind of ['cc', 'bcc', 'reply']) {
        const row = document.getElementById(`mail-row-${kind}`);
        const toggle = document.getElementById(`mail-${kind}-toggle`);
        if (row) row.hidden = !rows.has(kind);
        if (toggle) {
            toggle.hidden = rows.has(kind);
            toggle.setAttribute('aria-expanded', String(rows.has(kind)));
        }
    }
    const set = (id, value) => { const element = document.getElementById(id); if (element) element.value = value; };
    set('mail-reply-to', text(draft.replyTo));
    set('mail-subject', text(draft.subject).slice(0, 250));
    set('mail-body-text', text(draft.bodyText));
    if (MAIL_LETTER_REGIONS[draft.letterRegion]) set('mail-letter-lang', draft.letterRegion);
    // Los borradores antiguos guardaban un sí/no; esos siguen al remitente.
    if (draft.signatureChosen && (draft.signature === '' || MAIL_SIGNATURES[draft.signature])) {
        _mailSignatureChosen = true;
        renderMailSignatureLabel();
        set('mail-signature', draft.signature);
    }
    _mailDelivery = draft.delivery === 'group' ? 'group' : 'individual';
    const select = document.getElementById('mail-sender');
    if (select && draft.sender) select.dataset.draftSender = String(draft.sender);
    if (draft.bodyMode === 'template') setMailBodyMode('template');
    syncMailSubjectCounter();
    syncMailDelivery();
    renderMailSummary();
    if (draft.to?.length || text(draft.subject).trim() || text(draft.bodyText).trim()) {
        flashMailDraftState(mailText().draftRestored);
    }
}

/** Deja el compositor vacío. Se conservan el remitente y el idioma de la carta. */
function resetMailComposer() {
    for (const field of MAIL_RECIPIENT_FIELDS) {
        _mailRecipients[field] = [];
        renderMailChips(field);
        const input = document.getElementById(MAIL_RECIPIENT_INPUTS[field]);
        if (input) input.value = '';
        closeMailSuggestions(field);
    }
    for (const kind of ['cc', 'bcc', 'reply']) {
        const row = document.getElementById(`mail-row-${kind}`);
        const toggle = document.getElementById(`mail-${kind}-toggle`);
        if (row) row.hidden = true;
        if (toggle) {
            toggle.hidden = false;
            toggle.setAttribute('aria-expanded', 'false');
        }
    }
    for (const id of ['mail-reply-to', 'mail-subject', 'mail-body-text']) {
        const element = document.getElementById(id);
        if (element) element.value = '';
    }
    _mailDelivery = 'individual';
    _mailAttachments = [];
    renderMailAttachments();
    clearMailTemplate();
    resetMailIdempotency();
    syncMailSubjectCounter();
    syncMailDelivery();
    renderMailSummary();
    refreshMailPreview();
}

function disarmMailDiscard() {
    clearTimeout(_mailDiscardTimer);
    _mailDiscardTimer = 0;
    const button = document.getElementById('mail-discard-btn');
    if (!button) return;
    button.classList.remove('is-armed');
    button.textContent = mailText().discard;
}

/** Descartar pide un segundo clic: un borrador largo no se pierde por un despiste. */
function discardMailDraft() {
    const button = document.getElementById('mail-discard-btn');
    if (!_mailDiscardTimer) {
        if (button) {
            button.classList.add('is-armed');
            button.textContent = mailText().discardConfirm;
        }
        _mailDiscardTimer = setTimeout(disarmMailDiscard, 3500);
        return;
    }
    disarmMailDiscard();
    resetMailComposer();
    clearMailDraft();
    setMailMessage(mailText().discarded);
}

/* ── Confirmación y envío ── */

function resetMailIdempotency() {
    _mailPendingKey = '';
    _mailPendingFingerprint = '';
}

function mailDraftFingerprint({ from, recipients, cc, bcc, mode, replyTo, subject, html }) {
    return JSON.stringify({
        from,
        recipients,
        cc,
        bcc,
        mode,
        replyTo,
        subject,
        html,
        attachments: _mailAttachments.map(file => [file.name, file.size, file.lastModified])
    });
}

function closeMailConfirmation(confirmed) {
    const backdrop = document.getElementById('mail-confirm-backdrop');
    if (backdrop) backdrop.hidden = true;
    const resolve = _mailConfirmResolve;
    _mailConfirmResolve = null;
    resolve?.(Boolean(confirmed));
}

function confirmMailDelivery({ from, recipients, cc, bcc, mode, subject }) {
    const backdrop = document.getElementById('mail-confirm-backdrop');
    if (!backdrop) return Promise.resolve(false);
    const c = mailText();
    const setRow = (key, value) => {
        const row = document.getElementById(`mail-confirm-${key}-row`);
        if (row) row.hidden = !value;
        const cell = document.getElementById(`mail-confirm-${key}`);
        if (cell) cell.textContent = value || '';
    };
    const sender = _mailSenders.find(item => item.address === from);
    document.getElementById('mail-confirm-from').textContent = sender ? `${sender.name} <${sender.address}>` : from;
    document.getElementById('mail-confirm-to').textContent = recipients.join(', ');
    setRow('cc', cc.join(', '));
    setRow('bcc', bcc.join(', '));
    setRow('mode', recipients.length > 1
        ? (mode === 'individual' ? c.confirmModeIndividual(recipients.length) : c.confirmModeGroup)
        : '');
    document.getElementById('mail-confirm-subject').textContent = subject;
    document.getElementById('mail-confirm-files').textContent = _mailAttachments.length
        ? `${c.attachmentsCount(_mailAttachments.length)} · ${formatBytes(mailAttachmentsTotal())}`
        : c.noAttachments;
    backdrop.hidden = false;
    document.getElementById('mail-confirm-cancel')?.focus();
    return new Promise(resolve => { _mailConfirmResolve = resolve; });
}

async function submitMailForm(event) {
    event.preventDefault();
    const c = mailText();
    const button = document.getElementById('mail-send-btn');
    commitAllMailRecipientInputs();

    const from = document.getElementById('mail-sender')?.value || '';
    const recipients = [..._mailRecipients.to];
    const cc = _mailRecipients.cc.filter(address => !recipients.includes(address));
    const bcc = _mailRecipients.bcc.filter(address => !recipients.includes(address) && !cc.includes(address));
    const mode = effectiveMailDelivery();
    const replyTo = document.getElementById('mail-reply-to')?.value.trim() || '';
    const subject = document.getElementById('mail-subject')?.value.trim() || '';
    const invalid = [...recipients, ...cc, ...bcc].find(address => !validMailAddress(address));

    if (!from) return setMailMessage(c.senderRequired, 'is-error');
    if (!recipients.length) {
        document.getElementById('mail-recipient')?.focus();
        return setMailMessage(c.recipientRequired, 'is-error');
    }
    if (invalid) return setMailMessage(c.invalidAddress(invalid), 'is-error');
    if (recipients.length + cc.length + bcc.length > MAIL_MAX_RECIPIENTS) return setMailMessage(c.recipientLimit, 'is-error');
    if (replyTo && !validMailAddress(replyTo)) return setMailMessage(c.replyInvalid, 'is-error');
    if (!subject) {
        document.getElementById('mail-subject')?.focus();
        return setMailMessage(c.subjectRequired, 'is-error');
    }
    if (_mailBodyMode === 'write') {
        if (!document.getElementById('mail-body-text')?.value.trim()) {
            document.getElementById('mail-body-text')?.focus();
            return setMailMessage(c.bodyRequired, 'is-error');
        }
    } else if (!_mailTemplateFile || !_mailTemplateHtml.trim()) {
        return setMailMessage(c.templateRequired, 'is-error');
    }
    // Se recogen las correcciones hechas sobre la previsualización antes de
    // validar el tamaño: lo que se valida tiene que ser lo que se envía.
    commitMailEdits();
    const messageHtml = currentMailHtml();
    if (!messageHtml.trim()) return setMailMessage(c.templateRequired, 'is-error');
    if (new Blob([messageHtml]).size > MAIL_MAX_HTML_BYTES) {
        return setMailMessage(c.htmlTooLarge(formatBytes(MAIL_MAX_HTML_BYTES)), 'is-error');
    }
    const attachmentProblems = renderMailAttachments();
    if (attachmentProblems.length) return setMailMessage(attachmentProblems.join(' '), 'is-error');

    // Enviar como la empresa no se deshace: se confirma en un diálogo propio
    // del CRM, con los destinatarios reales, el asunto y los adjuntos.
    if (!await confirmMailDelivery({ from, recipients, cc, bcc, mode, subject })) return;

    if (button) button.disabled = true;
    setMailMessage(c.sending);

    try {
        const attachments = await Promise.all(_mailAttachments.map(async file => ({
            filename: file.name,
            contentType: file.type || 'application/octet-stream',
            content: await fileToBase64(file)
        })));
        const fingerprint = mailDraftFingerprint({ from, recipients, cc, bcc, mode, replyTo, subject, html: messageHtml });
        if (!_mailPendingKey || _mailPendingFingerprint !== fingerprint) {
            _mailPendingKey = `elysium-crm-${crypto.randomUUID()}`;
            _mailPendingFingerprint = fingerprint;
        }

        const result = await platformRequest('/api/mail/send', {
            headers: { 'Idempotency-Key': _mailPendingKey },
            timeoutMs: 60000,
            body: {
                from,
                to: recipients,
                cc,
                bcc,
                mode,
                subject,
                html: messageHtml,
                locale: currentLang,
                replyTo: replyTo || undefined,
                attachments
            }
        });

        rememberMailRecipients([...recipients, ...cc, ...bcc]);
        // Un correo enviado no se queda en el compositor: así no hay reenvío
        // accidental. Se conservan el remitente y el idioma de la carta.
        resetMailComposer();
        clearMailDraft();

        const delivered = [
            ...(Array.isArray(result.recipients) && result.recipients.length ? result.recipients : recipients),
            ...(Array.isArray(result.cc) ? result.cc : cc)
        ].join(', ');
        setMailMessage(
            result.adminReceiptStatus === 'failed' ? c.sentReceiptWarning(delivered) : c.sent(delivered),
            result.adminReceiptStatus === 'failed' ? 'is-warning' : 'is-success'
        );
    } catch (error) {
        logger.error('Could not send the message:', error);
        setMailMessage(
            error.code === 'api_not_configured' || error.code === 'api_timeout'
                ? c.serviceDown
                : (error.message || c.sendError),
            'is-error');
    } finally {
        if (button) button.disabled = false;
    }
}

/** Textos que dependen del idioma del CRM y que no están en un id fijo. */
function applyMailTranslations() {
    const c = mailText();
    const setAttribute = (selector, attribute, value) => {
        document.querySelectorAll(selector).forEach(element => element.setAttribute(attribute, value));
    };
    const subject = document.getElementById('mail-subject');
    if (subject) subject.placeholder = c.subjectPlaceholder;
    const body = document.getElementById('mail-body-text');
    if (body) body.placeholder = c.bodyPlaceholder;
    setAttribute('#mail-remove-template-btn', 'aria-label', c.removeTemplate);
    setAttribute('#mail-live-preview-frame', 'title', c.previewFrameTitle);
    setAttribute('[data-mail-hide="cc"]', 'aria-label', c.removeCc);
    setAttribute('[data-mail-hide="bcc"]', 'aria-label', c.removeBcc);
    setAttribute('[data-mail-hide="reply"]', 'aria-label', c.removeReply);
    setAttribute('#mail-body-tabs', 'aria-label', c.bodyTabs);
    setAttribute('[data-mail-device="desktop"]', 'aria-label', c.deviceDesktop);
    setAttribute('[data-mail-device="mobile"]', 'aria-label', c.deviceMobile);
    setAttribute('[data-mail-device="desktop"]', 'title', c.deviceDesktop);
    setAttribute('[data-mail-device="mobile"]', 'title', c.deviceMobile);
    setAttribute('#mail-send-btn', 'title', c.sendShortcut);
    const senderSelect = document.getElementById('mail-sender');
    if (senderSelect?.options.length === 1 && !senderSelect.options[0].value) {
        senderSelect.options[0].textContent = c.loadingSenders;
    }
    if (!_mailDiscardTimer) disarmMailDiscard();
    renderMailSenderPicker();
    MAIL_RECIPIENT_FIELDS.forEach(renderMailChips);
    syncMailDelivery();
    renderMailSummary();
    refreshMailPreview();
    if (_mailInitialized) renderMailAttachments();
}

/** Se llama una sola vez, desde `initDashboard`, ya con el usuario validado. */
function initMailSection() {
    if (_mailInitialized) return;
    const form = document.getElementById('mail-compose-form');
    if (!form) return;
    _mailInitialized = true;
    renderMailSignatureLabel();

    form.addEventListener('submit', submitMailForm);
    form.addEventListener('keydown', event => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            form.requestSubmit();
        }
    });

    // Remitente.
    const trigger = document.getElementById('mail-sender-trigger');
    const senderList = document.getElementById('mail-sender-list');
    trigger?.addEventListener('click', () => {
        if (senderList?.hidden) openMailSenderList();
        else closeMailSenderList();
    });
    trigger?.addEventListener('keydown', event => {
        if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
            event.preventDefault();
            openMailSenderList();
        }
    });
    senderList?.addEventListener('click', event => {
        const option = event.target.closest('.mail-sender-option');
        if (!option || option.getAttribute('aria-disabled') === 'true') return;
        chooseMailSender(option.dataset.address);
        closeMailSenderList({ focusTrigger: true });
    });
    senderList?.addEventListener('keydown', event => {
        const options = mailSenderOptions();
        const current = options.findIndex(option => option.classList.contains('is-active'));
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActiveMailSenderOption(options[(current + step + options.length) % options.length]);
        } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (options[current]) chooseMailSender(options[current].dataset.address);
            closeMailSenderList({ focusTrigger: true });
        } else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            closeMailSenderList({ focusTrigger: true });
        } else if (event.key === 'Tab') {
            closeMailSenderList();
        }
    });
    document.addEventListener('click', event => {
        if (!event.target.closest('#mail-sender-picker')) closeMailSenderList();
    });

    // Destinatarios y filas opcionales.
    MAIL_RECIPIENT_FIELDS.forEach(wireMailRecipientField);
    document.querySelectorAll('[data-mail-reveal]').forEach(button => {
        button.addEventListener('click', () => setMailRowVisible(button.dataset.mailReveal, true, { focus: true }));
    });
    document.querySelectorAll('[data-mail-hide]').forEach(button => {
        button.addEventListener('click', () => setMailRowVisible(button.dataset.mailHide, false));
    });
    document.querySelectorAll('[data-mail-delivery]').forEach(button => {
        button.addEventListener('click', () => {
            if (button.disabled) return;
            _mailDelivery = button.dataset.mailDelivery === 'group' ? 'group' : 'individual';
            resetMailIdempotency();
            syncMailDelivery();
            scheduleMailDraftSave();
        });
    });

    // Asunto y cuerpo.
    document.getElementById('mail-subject')?.addEventListener('input', () => {
        syncMailSubjectCounter();
        renderMailInboxHead();
        if (_mailBodyMode === 'write') scheduleMailPreview();
    });
    document.getElementById('mail-body-text')?.addEventListener('input', scheduleMailPreview);
    document.getElementById('mail-letter-lang')?.addEventListener('change', refreshMailPreview);
    document.getElementById('mail-signature')?.addEventListener('change', () => {
        _mailSignatureChosen = true;
        refreshMailPreview();
        scheduleMailDraftSave();
    });
    const tabs = [...document.querySelectorAll('[data-mail-body]')];
    tabs.forEach(tab => {
        tab.addEventListener('click', () => setMailBodyMode(tab.dataset.mailBody));
        tab.addEventListener('keydown', event => {
            if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
            event.preventDefault();
            const next = tabs[(tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
            setMailBodyMode(next.dataset.mailBody);
            next.focus();
        });
    });

    // Plantilla.
    const templateInput = document.getElementById('mail-template');
    const templateTrigger = document.getElementById('mail-template-trigger');
    const templateCard = templateTrigger?.closest('.mail-asset-card');
    templateTrigger?.addEventListener('click', () => templateInput?.click());
    templateInput?.addEventListener('change', event => setMailTemplate(event.target.files?.[0]));
    document.getElementById('mail-remove-template-btn')?.addEventListener('click', clearMailTemplate);
    document.getElementById('mail-edit-toggle')?.addEventListener('click', () => setMailEditing(!_mailEditing));

    // Adjuntos.
    const attachmentInput = document.getElementById('mail-attachments');
    const attachmentTrigger = document.getElementById('mail-attachment-trigger');
    const attachmentZone = document.getElementById('mail-attachment-zone');
    attachmentTrigger?.addEventListener('click', () => attachmentInput?.click());
    attachmentInput?.addEventListener('change', event => {
        addMailAttachments(event.target.files);
        event.target.value = '';
    });
    document.getElementById('mail-attachment-list')?.addEventListener('click', event => {
        const remove = event.target.closest('[data-mail-attachment-remove]');
        if (!remove) return;
        _mailAttachments.splice(Number(remove.dataset.mailAttachmentRemove), 1);
        resetMailIdempotency();
        renderMailAttachments();
        if (!_mailAttachments.length) setMailMessage('');
    });

    const wireDropZone = (zone, onFiles) => {
        if (!zone) return;
        zone.addEventListener('dragover', event => {
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
            zone.classList.add('is-dragover');
        });
        zone.addEventListener('dragleave', () => zone.classList.remove('is-dragover'));
        zone.addEventListener('drop', event => {
            event.preventDefault();
            zone.classList.remove('is-dragover');
            onFiles(event.dataTransfer?.files || []);
        });
    };
    wireDropZone(templateCard, files => setMailTemplate(Array.from(files)[0]));
    wireDropZone(attachmentZone, addMailAttachments);

    // Previsualización, pie y confirmación.
    document.querySelectorAll('[data-mail-device]').forEach(button => {
        button.addEventListener('click', () => setMailDevice(button.dataset.mailDevice));
    });
    document.getElementById('mail-discard-btn')?.addEventListener('click', discardMailDraft);
    // La animación de entrada de `.portal-section` deja un `transform`, y eso
    // convierte la sección en el marco del `position: fixed`: el diálogo se
    // centraba en la sección, no en la pantalla, y se cortaba por arriba.
    const confirmBackdrop = document.getElementById('mail-confirm-backdrop');
    confirmBackdrop?.closest('.customer-portal')?.append(confirmBackdrop);
    document.getElementById('mail-confirm-cancel')?.addEventListener('click', () => closeMailConfirmation(false));
    document.getElementById('mail-confirm-send')?.addEventListener('click', () => closeMailConfirmation(true));
    document.getElementById('mail-confirm-backdrop')?.addEventListener('click', event => {
        if (event.target === event.currentTarget) closeMailConfirmation(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !document.getElementById('mail-confirm-backdrop')?.hidden) {
            closeMailConfirmation(false);
        }
    });
    form.addEventListener('input', () => {
        resetMailIdempotency();
        scheduleMailDraftSave();
    });
    form.addEventListener('change', scheduleMailDraftSave);

    const language = document.getElementById('mail-letter-lang');
    if (language) language.value = defaultMailLetterRegion();
    restoreMailDraft();
    setMailBodyMode(_mailBodyMode);
    syncMailSubjectCounter();
    applyMailTranslations();
    _mailDraftReady = true;
}

/** Datos que dependen de la red; se recargan cada vez que se abre la sección. */
async function loadMailSection() {
    initMailSection();
    // Asíncrona: carga los clientes para las sugerencias y repinta las fichas
    // con su nombre en cuanto los tiene. Se puede entrar a Correo sin haber
    // pasado por Clientes ni por Agenda, y entonces la caché está vacía.
    ensureAgendaClients(_agendaLoadVersion)
        .then(() => {
            MAIL_RECIPIENT_FIELDS.forEach(renderMailChips);
            renderMailInboxHead();
        })
        .catch(error => logger.warn('Could not load clients for the recipient suggestions:', error));
    loadMailSenders();
}

// ── Library Proposals CRM ────────────────────────────────────────────────────

let _libraryProposals = [];
let _libraryFilter = 'all';
let _librarySearchQuery = '';
let _libraryLoading = false;

function initLibraryCrmControls() {
    document.getElementById('library-refresh-btn')?.addEventListener('click', () => {
        loadLibraryRequests({ force: true });
    });

    document.querySelectorAll('.library-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.library-filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            _libraryFilter = btn.dataset.filter || 'all';
            renderLibraryProposals();
        });
    });

    const searchInput = document.getElementById('library-search-input');
    searchInput?.addEventListener('input', () => {
        _librarySearchQuery = String(searchInput.value || '').trim().toLowerCase();
        renderLibraryProposals();
    });
}

async function loadLibraryRequests({ background = false, force = false } = {}) {
    if (_libraryLoading && !force) return;
    _libraryLoading = true;

    const loader = document.getElementById('library-proposals-loader');
    const emptyState = document.getElementById('library-proposals-empty');
    const alertBox = document.getElementById('library-alert');

    if (!background) {
        if (alertBox) alertBox.hidden = true;
        if (loader) loader.hidden = false;
        if (emptyState) emptyState.hidden = true;
    }

    try {
        const user = auth.currentUser;
        if (!user) throw new Error('Unauthenticated');
        const token = await user.getIdToken();

        const response = await fetch('/library/api/proposals', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error(`Failed to load proposals (${response.status})`);
        }

        const data = await response.json();
        _libraryProposals = Array.isArray(data.proposals) ? data.proposals : [];
        updateLibraryStats();
        if (!background) {
            renderLibraryProposals();
        }
    } catch (err) {
        console.error('Failed to load library requests:', err);
        if (!background) {
            const alertElem = document.getElementById('library-alert');
            if (alertElem) {
                alertElem.textContent = ui().libraryCrm.errorLoading;
                alertElem.hidden = false;
            }
        }
    } finally {
        _libraryLoading = false;
        if (!background && loader) {
            loader.hidden = true;
        }
    }
}

function updateLibraryStats() {
    const total = _libraryProposals.length;
    const newCount = _libraryProposals.filter(p => p.status === 'new').length;
    const inProgress = _libraryProposals.filter(p => p.status === 'in_progress').length;
    const filesCount = _libraryProposals.filter(p => p.hasFile).length;

    const elTotal = document.getElementById('library-kpi-total');
    const elNew = document.getElementById('library-kpi-new');
    const elProgress = document.getElementById('library-kpi-progress');
    const elFiles = document.getElementById('library-kpi-files');
    const sidebarBadge = document.getElementById('sidebar-library-count');

    if (elTotal) elTotal.textContent = String(total);
    if (elNew) elNew.textContent = String(newCount);
    if (elProgress) elProgress.textContent = String(inProgress);
    if (elFiles) elFiles.textContent = String(filesCount);
    if (sidebarBadge) {
        sidebarBadge.textContent = String(newCount);
        sidebarBadge.classList.toggle('has-items', newCount > 0);
    }
}

function renderLibraryProposals() {
    const emptyState = document.getElementById('library-proposals-empty');
    const listContainer = document.getElementById('library-proposals-list');
    if (!listContainer) return;

    let filtered = _libraryProposals;
    if (_libraryFilter !== 'all') {
        filtered = filtered.filter(p => p.status === _libraryFilter);
    }
    if (_librarySearchQuery) {
        filtered = filtered.filter(p => {
            const haystack = `${p.name || ''} ${p.email || ''} ${p.message || ''} ${p.fileName || ''}`.toLowerCase();
            return haystack.includes(_librarySearchQuery);
        });
    }

    if (filtered.length === 0) {
        listContainer.innerHTML = '';
        if (emptyState) {
            const emptyTitle = emptyState.querySelector('h3');
            const emptySubtitle = emptyState.querySelector('p');
            if (_librarySearchQuery || _libraryFilter !== 'all') {
                if (emptyTitle) emptyTitle.textContent = ui().libraryCrm.emptyTitle;
                if (emptySubtitle) emptySubtitle.textContent = ui().libraryCrm.emptyFiltered;
            } else {
                if (emptyTitle) emptyTitle.textContent = ui().libraryCrm.emptyTitle;
                if (emptySubtitle) emptySubtitle.textContent = ui().libraryCrm.emptySubtitle;
            }
            emptyState.hidden = false;
        }
        return;
    }

    if (emptyState) emptyState.hidden = true;

    const statusLabels = {
        new: ui().libraryCrm.statusNew,
        in_progress: ui().libraryCrm.statusInProgress,
        completed: ui().libraryCrm.statusCompleted,
        archived: ui().libraryCrm.statusArchived
    };

    listContainer.innerHTML = filtered.map(proposal => {
        const id = esc(proposal.id);
        const name = esc(proposal.name || 'Anonymous');
        const email = esc(proposal.email || '');
        const message = esc(proposal.message || '');
        const dateStr = proposal.submittedAt ? new Date(proposal.submittedAt).toLocaleDateString(undefined, {
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        }) : '';
        const lang = esc((proposal.lang || 'en').toUpperCase());
        const status = proposal.status || 'new';

        let fileSnippet = '';
        if (proposal.hasFile) {
            const fileName = esc(proposal.fileName || 'Attached file');
            const sizeMb = proposal.fileSize ? (proposal.fileSize / (1024 * 1024)).toFixed(2) + ' MB' : '';
            fileSnippet = `
                <div class="library-crm-file-card">
                    <div class="library-crm-file-info">
                        <svg class="library-crm-file-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <polyline points="14 2 14 8 20 8"></polyline>
                        </svg>
                        <div class="library-crm-file-meta">
                            <span class="library-crm-file-name" title="${fileName}">${fileName}</span>
                            ${sizeMb ? `<span class="library-crm-file-size" translate="no">${sizeMb}</span>` : ''}
                        </div>
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm library-crm-download-btn" data-proposal-id="${id}" data-file-name="${fileName}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 14px; height: 14px; margin-right: 4px;">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                            <polyline points="7 10 12 15 17 10"></polyline>
                            <line x1="12" y1="15" x2="12" y2="3"></line>
                        </svg>
                        ${esc(ui().libraryCrm.downloadFile)}
                    </button>
                </div>
            `;
        }

        return `
            <article class="library-proposal-admin-card" data-id="${id}">
                <div class="library-proposal-card-header">
                    <div class="library-proposal-user-meta">
                        <span class="library-proposal-author-name">${name}</span>
                        <a href="mailto:${email}" class="library-proposal-author-email" translate="no">${email}</a>
                        <span class="library-proposal-lang-chip" translate="no">${lang}</span>
                    </div>
                    <div class="library-proposal-header-right">
                        <span class="library-proposal-date" translate="no">${esc(dateStr)}</span>
                        <div class="library-proposal-status-select-wrap">
                            <select class="library-status-select status-${status}" data-proposal-id="${id}">
                                <option value="new" ${status === 'new' ? 'selected' : ''}>${esc(statusLabels.new)}</option>
                                <option value="in_progress" ${status === 'in_progress' ? 'selected' : ''}>${esc(statusLabels.in_progress)}</option>
                                <option value="completed" ${status === 'completed' ? 'selected' : ''}>${esc(statusLabels.completed)}</option>
                                <option value="archived" ${status === 'archived' ? 'selected' : ''}>${esc(statusLabels.archived)}</option>
                            </select>
                        </div>
                        <button type="button" class="library-proposal-delete-btn" data-proposal-id="${id}" title="${esc(ui().libraryCrm.deleteBtn)}" aria-label="${esc(ui().libraryCrm.deleteBtn)}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="library-proposal-card-body">
                    <p class="library-proposal-message-text">${message}</p>
                    ${fileSnippet}
                </div>
            </article>
        `;
    }).join('');

    listContainer.querySelectorAll('.library-status-select').forEach(select => {
        select.addEventListener('change', async () => {
            const proposalId = select.dataset.proposalId;
            const newStatus = select.value;
            await updateProposalStatus(proposalId, newStatus);
        });
    });

    listContainer.querySelectorAll('.library-crm-download-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const proposalId = btn.dataset.proposalId;
            const fileName = btn.dataset.fileName;
            await downloadProposalFileAdmin(proposalId, fileName);
        });
    });

    listContainer.querySelectorAll('.library-proposal-delete-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const proposalId = btn.dataset.proposalId;
            if (window.confirm(ui().libraryCrm.confirmDelete)) {
                await deleteProposalAdmin(proposalId);
            }
        });
    });
}

async function updateProposalStatus(id, status) {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error('Unauthenticated');
        const token = await user.getIdToken();

        const response = await fetch(`/library/api/proposals/${id}`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status })
        });

        if (!response.ok) throw new Error('Failed to update proposal status');
        const item = _libraryProposals.find(p => p.id === id);
        if (item) {
            item.status = status;
            updateLibraryStats();
        }
    } catch (err) {
        console.error('Error updating proposal status:', err);
        alert(ui().libraryCrm.errorLoading);
    }
}

async function deleteProposalAdmin(id) {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error('Unauthenticated');
        const token = await user.getIdToken();

        const response = await fetch(`/library/api/proposals/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) throw new Error('Failed to delete proposal');
        _libraryProposals = _libraryProposals.filter(p => p.id !== id);
        updateLibraryStats();
        renderLibraryProposals();
    } catch (err) {
        console.error('Error deleting proposal:', err);
        alert(ui().libraryCrm.errorLoading);
    }
}

async function downloadProposalFileAdmin(id, fileName) {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error('Unauthenticated');
        const token = await user.getIdToken();

        const response = await fetch(`/library/api/proposals/${id}/file`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        if (!response.ok) throw new Error('Failed to download file');
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName || 'document';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
        console.error('Error downloading proposal file:', err);
        alert(ui().libraryCrm.errorLoading);
    }
}

