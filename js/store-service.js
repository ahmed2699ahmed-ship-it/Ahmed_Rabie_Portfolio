/**
 * Store & Firestore Data Service
 * Clean input validation, XSS escaping, Cloud Firestore persistence, and WhatsApp links.
 */
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  orderBy,
  query,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';
import { db, isFirebaseConfigured } from './firebase-config.js';

export const WHATSAPP_NUMBER = '201221589814';
export const OWNER_EMAIL = 'ahmed2699ahmed@gmail.com';

const LOCAL_KEYS = {
  orders: 'ar_portfolio_orders_v2',
  inquiries: 'ar_portfolio_inquiries_v2',
  projects: 'ar_portfolio_projects_v2',
};

/* ---------- Sanitization & Validation ---------- */
export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeText(value = '', maxLen = 500) {
  return String(value).replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export function isValidPhone(phone = '') {
  const cleaned = String(phone).replace(/[\s\-()+]/g, '');
  return /^[0-9]{8,18}$/.test(cleaned);
}

export function isSafeHttpUrl(url = '') {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function generateOrderId() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${year}-${rand}`;
}

export function formatDate(isoOrTimestamp, lang = 'ar') {
  let date;
  if (!isoOrTimestamp) {
    date = new Date();
  } else if (typeof isoOrTimestamp?.toDate === 'function') {
    date = isoOrTimestamp.toDate();
  } else {
    date = new Date(isoOrTimestamp);
  }
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function buildOrderWhatsAppUrl(order) {
  const msg = [
    'السلام عليكم م. أحمد ربيع 👋',
    'أرغب في تأكيد وتفعيل طلبي:',
    '',
    `🔖 رقم الطلب: ${order.orderId}`,
    `💻 النظام: ${order.systemName}`,
    `📦 الباقة: ${order.planName}`,
    `💰 السعر: ${order.price}`,
    `👤 الاسم: ${order.fullName}`,
    `🏢 النشاط/الشركة: ${order.company}`,
    `📱 رقم الواتساب: ${order.whatsapp}`,
    `💳 طريقة الدفع: ${order.paymentMethod}`,
  ].join('\n');
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
}

export function buildInquiryWhatsAppUrl(inquiry) {
  const msg = [
    'السلام عليكم م. أحمد ربيع 👋',
    'لدي طلب تطوير مشروع خاص:',
    '',
    `👤 الاسم / الشركة: ${inquiry.name}`,
    `📱 رقم التواصل: ${inquiry.phone}`,
    `🛠️ نوع المشروع: ${inquiry.projectType}`,
    `💰 الميزانية: ${inquiry.budget}`,
    `⏱️ المدة المتوقعة: ${inquiry.timeline}`,
    `📝 التفاصيل: ${inquiry.details}`,
  ].join('\n');
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
}

/* ---------- Storage Helpers ---------- */
function readLocal(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocal(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch (err) {
    console.warn('LocalStorage write warning:', err);
  }
}

export function getStorageMode() {
  return isFirebaseConfigured && db ? 'firestore' : 'local';
}

/* ---------- Orders API ---------- */
export async function createOrder(payload) {
  const record = {
    orderId: generateOrderId(),
    systemName: sanitizeText(payload.systemName, 140),
    planName: sanitizeText(payload.planName, 140),
    price: sanitizeText(payload.price, 80),
    fullName: sanitizeText(payload.fullName, 120),
    company: sanitizeText(payload.company, 140),
    whatsapp: sanitizeText(payload.whatsapp, 25),
    paymentMethod: sanitizeText(payload.paymentMethod, 60),
    status: 'جديد',
    createdAtIso: new Date().toISOString(),
  };

  if (getStorageMode() === 'firestore') {
    try {
      const ref = await addDoc(collection(db, 'orders'), {
        ...record,
        createdAt: serverTimestamp(),
      });
      return { id: ref.id, ...record };
    } catch (err) {
      console.warn('[Firestore] Order save fallback:', err);
    }
  }

  const localId = `loc_${Date.now()}`;
  const list = readLocal(LOCAL_KEYS.orders);
  list.unshift({ id: localId, ...record });
  writeLocal(LOCAL_KEYS.orders, list);
  return { id: localId, ...record };
}

export async function listOrders() {
  if (getStorageMode() === 'firestore') {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  return readLocal(LOCAL_KEYS.orders);
}

export async function updateOrderStatus(docId, newStatus) {
  const safeStatus = sanitizeText(newStatus, 40);
  if (getStorageMode() === 'firestore' && !docId.startsWith('loc_')) {
    await updateDoc(doc(db, 'orders', docId), { status: safeStatus });
    return true;
  }
  const list = readLocal(LOCAL_KEYS.orders).map((item) =>
    item.id === docId ? { ...item, status: safeStatus } : item
  );
  writeLocal(LOCAL_KEYS.orders, list);
  return true;
}

export async function deleteOrder(docId) {
  if (getStorageMode() === 'firestore' && !docId.startsWith('loc_')) {
    await deleteDoc(doc(db, 'orders', docId));
    return true;
  }
  const list = readLocal(LOCAL_KEYS.orders).filter((item) => item.id !== docId);
  writeLocal(LOCAL_KEYS.orders, list);
  return true;
}

/* ---------- Custom Inquiries API ---------- */
export async function createInquiry(payload) {
  const record = {
    name: sanitizeText(payload.name, 120),
    phone: sanitizeText(payload.phone, 25),
    projectType: sanitizeText(payload.projectType, 120),
    budget: sanitizeText(payload.budget, 80),
    timeline: sanitizeText(payload.timeline, 80),
    details: sanitizeText(payload.details, 2000),
    status: 'جديد',
    createdAtIso: new Date().toISOString(),
  };

  if (getStorageMode() === 'firestore') {
    try {
      const ref = await addDoc(collection(db, 'inquiries'), {
        ...record,
        createdAt: serverTimestamp(),
      });
      return { id: ref.id, ...record };
    } catch (err) {
      console.warn('[Firestore] Inquiry save fallback:', err);
    }
  }

  const localId = `inq_${Date.now()}`;
  const list = readLocal(LOCAL_KEYS.inquiries);
  list.unshift({ id: localId, ...record });
  writeLocal(LOCAL_KEYS.inquiries, list);
  return { id: localId, ...record };
}

export async function listInquiries() {
  if (getStorageMode() === 'firestore') {
    const q = query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  return readLocal(LOCAL_KEYS.inquiries);
}

export async function updateInquiryStatus(docId, newStatus) {
  const safeStatus = sanitizeText(newStatus, 40);
  if (getStorageMode() === 'firestore' && !docId.startsWith('inq_')) {
    await updateDoc(doc(db, 'inquiries', docId), { status: safeStatus });
    return true;
  }
  const list = readLocal(LOCAL_KEYS.inquiries).map((item) =>
    item.id === docId ? { ...item, status: safeStatus } : item
  );
  writeLocal(LOCAL_KEYS.inquiries, list);
  return true;
}

export async function deleteInquiry(docId) {
  if (getStorageMode() === 'firestore' && !docId.startsWith('inq_')) {
    await deleteDoc(doc(db, 'inquiries', docId));
    return true;
  }
  const list = readLocal(LOCAL_KEYS.inquiries).filter((item) => item.id !== docId);
  writeLocal(LOCAL_KEYS.inquiries, list);
  return true;
}

export const DEFAULT_MIZAN_PROJECT = {
  title: 'نظام مِيزان (MIZAN OS) — الإدارة السحابية للمخازن والمطاعم والفواتير',
  titleAr: 'نظام مِيزان (MIZAN OS) — الإدارة السحابية للمخازن والمطاعم والفواتير',
  titleEn: 'MIZAN OS — Cloud Inventory, Restaurant & Invoicing Hub',
  category: 'نظام سحابي (Cloud SaaS)',
  status: 'مكتمل ومنشور',
  isFeatured: true,
  isVisible: true,
  demoUrl: 'https://mizan-os-system.web.app',
  demoLabelAr: 'جرّب النظام مجاناً (7 أيام)',
  demoLabelEn: 'Try Free for 7 Days',
  problemSolvedAr: 'يقضي على تشتت الدفاتر، أخطاء الفواتير، عجز المخزون المفاجئ، وصعوبة متابعة الموظفين والأرباح اليومية، عبر لوحة تحكم سحابية واحدة سريعة ومنظمة.',
  problemSolvedEn: 'Eliminates scattered spreadsheets, billing errors, sudden stock shortages, and unclear daily profit tracking with one fast, unified cloud dashboard.',
  description: 'منصة سحابية متكاملة مصممة لأصحاب المطاعم والكافيهات والمتاجر للتحكم اللحظي في المبيعات، المخزون، الموظفين، والأرباح من أي جهاز.',
  descriptionEn: 'An all-in-one cloud management platform built for restaurants, cafés, and retail businesses to control sales, stock, staff permissions, and net profits in real time.',
  tags: ['Cloud SaaS', 'Firebase', 'Cloud Firestore', 'POS', 'Barcode'],
  features: [
    'مزامنة سحابية لحظية عبر Cloud Firestore من أي جهاز',
    'تعدد الموظفين والصلاحيات الذكية بكود الشركة',
    'دعم قارئ الباركود السريع ونقاط البيع POS',
    'طباعة إيصالات وفواتير حرارية احترافية',
    'تقارير دقيقة للأرباح الصافية والنواقص والهالك',
    'حماية سحابية متقدمة وعزل كامل لبيانات كل شركة',
  ],
  price: 'ابتداءً من 850 ج.م / شهرياً',
  pricingTiers: [
    {
      name: 'الباقة الشهرية',
      price: '850',
      unit: 'ج.م / شهرياً',
      note: 'شاملة التحديثات المستمرة والدعم الفني المباشر دون التزام طويل الأجل.',
      popular: false,
      ribbon: '',
    },
    {
      name: 'الباقة السنوية',
      price: '7,500',
      unit: 'ج.م / سنوياً',
      note: 'أفضل قيمة للمطاعم والمتاجر مع إعداد أولي وأولوية في الدعم الفني طوال العام.',
      popular: true,
      ribbon: 'الأكثر طلباً — وفر 26%',
    },
    {
      name: 'ترخيص مدى الحياة لنشاط واحد',
      price: '16,500',
      unit: 'ج.م (مرة واحدة)',
      note: 'امتلاك كامل للنظام لنشاطك التجاري بدفعة واحدة بدون أي اشتراكات متكررة.',
      popular: false,
      ribbon: '',
    },
  ],
};

/* ---------- Dynamic Store Projects API ---------- */
export async function listProjects() {
  if (getStorageMode() === 'firestore') {
    try {
      const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (err) {
      console.warn('[Firestore] Projects fetch warning:', err);
      return [];
    }
  }
  return readLocal(LOCAL_KEYS.projects);
}

export async function createProject(payload) {
  const demoUrl = sanitizeText(payload.demoUrl, 300);
  const titleAr = sanitizeText(payload.titleAr || payload.title, 160);
  const titleEn = sanitizeText(payload.titleEn || titleAr, 160);
  const tags = Array.isArray(payload.tags)
    ? payload.tags.map((s) => sanitizeText(s, 40)).filter(Boolean)
    : String(payload.tags || '').split(',').map((s) => sanitizeText(s, 40)).filter(Boolean);
  const features = Array.isArray(payload.features)
    ? payload.features.map((s) => sanitizeText(s, 140)).filter(Boolean)
    : String(payload.features || '').split('\n').map((s) => sanitizeText(s, 140)).filter(Boolean);

  const record = {
    title: titleAr,
    titleAr,
    titleEn,
    category: sanitizeText(payload.category, 80) || 'نظام سحابي (Cloud SaaS)',
    status: sanitizeText(payload.status, 60) || 'مكتمل ومنشور',
    isFeatured: Boolean(payload.isFeatured),
    isVisible: payload.isVisible !== false,
    price: sanitizeText(payload.price, 80) || 'عرض سعر مخصص',
    demoUrl: isSafeHttpUrl(demoUrl) ? demoUrl : '',
    demoLabelAr: sanitizeText(payload.demoLabelAr, 80) || 'معاينة حية للنظام',
    demoLabelEn: sanitizeText(payload.demoLabelEn, 80) || 'Live Preview',
    problemSolvedAr: sanitizeText(payload.problemSolvedAr, 600),
    problemSolvedEn: sanitizeText(payload.problemSolvedEn, 600),
    tags,
    features,
    pricingTiers: Array.isArray(payload.pricingTiers) ? payload.pricingTiers : [],
    description: sanitizeText(payload.description, 1000),
    descriptionEn: sanitizeText(payload.descriptionEn, 1000),
    createdAtIso: new Date().toISOString(),
  };

  if (getStorageMode() === 'firestore') {
    const ref = await addDoc(collection(db, 'projects'), {
      ...record,
      createdAt: serverTimestamp(),
    });
    return { id: ref.id, ...record };
  }

  const localId = `proj_${Date.now()}`;
  const list = readLocal(LOCAL_KEYS.projects);
  list.unshift({ id: localId, ...record });
  writeLocal(LOCAL_KEYS.projects, list);
  return { id: localId, ...record };
}

export async function updateProject(docId, updates) {
  const clean = { ...updates };
  if (typeof clean.demoUrl === 'string' && !isSafeHttpUrl(clean.demoUrl)) {
    clean.demoUrl = '';
  }

  if (getStorageMode() === 'firestore' && !docId.startsWith('proj_')) {
    await updateDoc(doc(db, 'projects', docId), clean);
    return true;
  }

  const list = readLocal(LOCAL_KEYS.projects).map((item) =>
    item.id === docId ? { ...item, ...clean } : item
  );
  writeLocal(LOCAL_KEYS.projects, list);
  return true;
}

export async function seedMizanProject() {
  return createProject(DEFAULT_MIZAN_PROJECT);
}

export async function deleteProject(docId) {
  if (getStorageMode() === 'firestore' && !docId.startsWith('proj_')) {
    await deleteDoc(doc(db, 'projects', docId));
    return true;
  }
  const list = readLocal(LOCAL_KEYS.projects).filter((item) => item.id !== docId);
  writeLocal(LOCAL_KEYS.projects, list);
  return true;
}
