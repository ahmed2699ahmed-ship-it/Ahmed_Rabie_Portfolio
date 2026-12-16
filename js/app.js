/**
 * Main Application Entry — Eng. Ahmed Rabie Portfolio & Software Store
 * Royal Sapphire & Clean Daylight Themes | AR (RTL) & EN (LTR) | Firebase Cloud
 */
import { applyLanguage, getCurrentLang } from './i18n.js';
import {
  createOrder,
  createInquiry,
  listProjects,
  buildOrderWhatsAppUrl,
  buildInquiryWhatsAppUrl,
  isValidPhone,
  escapeHtml,
} from './store-service.js';
import { initAdminDashboard } from './admin.js';
import { initHero3DScene, init3DShowcaseTilt, initClickRipples } from './scene-3d.js';

const THEME_KEY = 'ar_portfolio_theme';

/* ---------- Theme Switcher (Royal Sapphire / Clean Daylight) ---------- */
function applyTheme(theme) {
  const safeTheme = theme === 'daylight' ? 'daylight' : 'sapphire';
  localStorage.setItem(THEME_KEY, safeTheme);
  document.documentElement.setAttribute('data-theme', safeTheme);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', safeTheme === 'daylight' ? '#F8FAFC' : '#0B192C');
  }

  const sunIcon = document.getElementById('themeIconSun');
  const moonIcon = document.getElementById('themeIconMoon');
  if (sunIcon && moonIcon) {
    sunIcon.style.display = safeTheme === 'sapphire' ? 'block' : 'none';
    moonIcon.style.display = safeTheme === 'daylight' ? 'block' : 'none';
  }
}

function initThemeAndLanguage() {
  const savedTheme = localStorage.getItem(THEME_KEY) || 'sapphire';
  applyTheme(savedTheme);
  applyLanguage(getCurrentLang());

  document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'sapphire';
    applyTheme(current === 'sapphire' ? 'daylight' : 'sapphire');
  });

  document.getElementById('langToggleBtn')?.addEventListener('click', () => {
    const next = getCurrentLang() === 'ar' ? 'en' : 'ar';
    applyLanguage(next);
    renderDynamicProjects();
  });
}

/* ---------- Modal & Toast Helpers ---------- */
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.remove('open');
  if (!document.querySelector('.modal-backdrop.open')) {
    document.body.style.overflow = '';
  }
}

let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

/* ---------- Navigation & Mobile Slide-In Drawer ---------- */
function initNavigation() {
  const navbar = document.getElementById('navbar');
  const menuToggle = document.getElementById('menuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const drawerBackdrop = document.getElementById('mobileDrawerBackdrop');
  const drawerCloseBtn = document.getElementById('drawerCloseBtn');

  window.addEventListener(
    'scroll',
    () => navbar?.classList.toggle('scrolled', window.scrollY > 20),
    { passive: true }
  );

  function setDrawerOpen(open) {
    mobileDrawer?.classList.toggle('open', open);
    drawerBackdrop?.classList.toggle('open', open);
    menuToggle?.setAttribute('aria-expanded', String(open));
    mobileDrawer?.setAttribute('aria-hidden', String(!open));
    if (open) {
      document.body.style.overflow = 'hidden';
    } else if (!document.querySelector('.modal-backdrop.open')) {
      document.body.style.overflow = '';
    }
  }

  menuToggle?.addEventListener('click', () => {
    setDrawerOpen(!mobileDrawer?.classList.contains('open'));
  });
  drawerCloseBtn?.addEventListener('click', () => setDrawerOpen(false));
  drawerBackdrop?.addEventListener('click', () => setDrawerOpen(false));
  mobileDrawer?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setDrawerOpen(false)));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileDrawer?.classList.contains('open')) setDrawerOpen(false);
  });

  // Active nav highlight
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-links a');
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.id;
        navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${id}`));
      });
    },
    { rootMargin: '-35% 0px -55% 0px' }
  );
  sections.forEach((s) => observer.observe(s));
}

/* ---------- 3D Interactive Flip Cards + Direct Service Pre-Fill ---------- */
function initFlipCards() {
  const cards = document.querySelectorAll('.flip-card');
  cards.forEach((card) => {
    const toggleFlip = () => {
      const flipped = card.classList.toggle('flipped');
      card.setAttribute('aria-pressed', String(flipped));
    };

    card.addEventListener('click', (e) => {
      if (e.target.closest('.js-request-service')) return;
      toggleFlip();
    });

    card.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) {
        e.preventDefault();
        toggleFlip();
      }
    });
  });

  // "اطلب هذه الخدمة الآن" -> Scroll to #contact & pre-select service automatically
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.js-request-service');
    if (!btn) return;
    e.stopPropagation();

    const serviceValue = btn.dataset.service || '';
    const selectEl = document.getElementById('inqType');
    const contactSection = document.getElementById('contact');
    const contactCard = contactSection?.querySelector('.contact-wrapper');
    const nameInput = document.getElementById('inqName');

    if (selectEl && serviceValue) {
      selectEl.value = serviceValue;
    }

    contactSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (contactCard) {
      contactCard.classList.remove('form-highlight-pulse');
      void contactCard.offsetWidth;
      contactCard.classList.add('form-highlight-pulse');
    }
    setTimeout(() => nameInput?.focus(), 550);
    showToast(`تم تحديد الخدمة تلقائياً: ${serviceValue}`);
  });
}

/* ---------- Interactive Work Process Steps ---------- */
function initProcessSteps() {
  const steps = document.querySelectorAll('.process-step[data-step]');
  const fill = document.getElementById('processProgressFill');
  if (!steps.length) return;

  const activate = (stepEl) => {
    const num = Number(stepEl.dataset.step) || 1;
    steps.forEach((s) => s.classList.toggle('active-step', s === stepEl));
    if (fill) fill.style.width = `${num * 25}%`;
  };

  steps.forEach((stepEl) => {
    stepEl.addEventListener('click', () => activate(stepEl));
    stepEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate(stepEl);
      }
    });
  });
}

/* ---------- FAQ Interactive Accordion ---------- */
function initFaqAccordion() {
  const items = document.querySelectorAll('.faq-item');
  items.forEach((item) => {
    const trigger = item.querySelector('.faq-trigger');
    trigger?.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      items.forEach((other) => {
        other.classList.remove('open');
        other.querySelector('.faq-trigger')?.setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        item.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });
}

/* ---------- Scroll Reveal ---------- */
function initScrollReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('visible'));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );
  els.forEach((el) => observer.observe(el));
}

/* ---------- Silent Dynamic Additional Projects from Firestore ---------- */
async function renderDynamicProjects() {
  const storeGrid = document.getElementById('storeGrid');
  if (!storeGrid) return;

  try {
    const isEn = getCurrentLang() === 'en';
    const allProjects = await listProjects();
    const visibleProjects = allProjects.filter((p) => p.isVisible !== false);

    if (!visibleProjects.length) {
      storeGrid.innerHTML = '';
      return;
    }

    storeGrid.innerHTML = visibleProjects
      .map((p) => {
        const displayTitle = isEn ? (p.titleEn || p.titleAr || p.title) : (p.titleAr || p.title);
        const displayDesc = isEn ? (p.descriptionEn || p.description) : p.description;
        const tagsHtml = (p.tags || []).map((tag) => `<span class="skill-pill">${escapeHtml(tag)}</span>`).join('');
        const demoHtml = p.demoUrl
          ? `<a href="${escapeHtml(p.demoUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-accent">${isEn ? 'Live Preview' : 'معاينة حية'}</a>`
          : '';

        return `
          <article class="glass-card hover-lift store-card">
            <div>
              <div class="badge-row">
                <span class="badge badge-accent">${escapeHtml(p.category || 'نظام سحابي')}</span>
                <span class="badge badge-emerald">${escapeHtml(p.status || 'مكتمل ومنشور')}</span>
                ${p.price ? `<span class="badge badge-gold">${escapeHtml(p.price)}</span>` : ''}
              </div>
              <h3 class="store-card-title">${escapeHtml(displayTitle)}</h3>
              <p class="store-card-desc">${escapeHtml(displayDesc)}</p>
              ${tagsHtml ? `<div class="skill-pills">${tagsHtml}</div>` : ''}
            </div>
            <div class="store-card-actions">
              ${demoHtml}
              <button type="button" class="btn btn-primary js-order-btn"
                data-system="${escapeHtml(displayTitle)}"
                data-plan="${escapeHtml(p.category || 'باقة النظام')}"
                data-price="${escapeHtml(p.price || 'عرض سعر مخصص')}">${isEn ? 'Request System' : 'اطلب النظام الآن'}</button>
            </div>
          </article>
        `;
      })
      .join('');
  } catch {
    // Silent fail: MIZAN OS static card remains immediately usable
    storeGrid.innerHTML = '';
  }
}

/* ---------- Smart Checkout Modal ---------- */
function initSmartCheckout() {
  const formWrap = document.getElementById('checkoutFormWrap');
  const successWrap = document.getElementById('checkoutSuccessWrap');
  const checkoutForm = document.getElementById('checkoutForm');
  const submitBtn = document.getElementById('checkoutSubmitBtn');
  const coSystemName = document.getElementById('coSystemName');
  const coPlanName = document.getElementById('coPlanName');
  const coPlanPrice = document.getElementById('coPlanPrice');
  const orderCodeDisplay = document.getElementById('orderCodeDisplay');
  const orderWhatsappLink = document.getElementById('orderWhatsappLink');

  let selection = { systemName: '', planName: '', price: '' };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.js-order-btn');
    if (!btn) return;
    selection = {
      systemName: btn.dataset.system || 'نظام مِيزان (MIZAN OS)',
      planName: btn.dataset.plan || '',
      price: btn.dataset.price || '',
    };
    coSystemName.textContent = selection.systemName;
    coPlanName.textContent = selection.planName;
    coPlanPrice.textContent = selection.price;
    checkoutForm.reset();
    formWrap.hidden = false;
    successWrap.hidden = true;
    openModal('checkoutModal');
  });

  checkoutForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('coFullName').value.trim();
    const company = document.getElementById('coCompany').value.trim();
    const whatsapp = document.getElementById('coWhatsapp').value.trim();
    const paymentMethod =
      checkoutForm.querySelector('input[name="paymentMethod"]:checked')?.value || 'تحويل InstaPay';

    if (!fullName || !company || !isValidPhone(whatsapp)) {
      showToast(getCurrentLang() === 'en' ? 'Please enter valid name, business, and WhatsApp number.' : 'يرجى إدخال الاسم واسم النشاط ورقم واتساب صحيح.');
      return;
    }

    submitBtn.disabled = true;
    try {
      const saved = await createOrder({ ...selection, fullName, company, whatsapp, paymentMethod });
      orderCodeDisplay.textContent = saved.orderId;
      orderWhatsappLink.href = buildOrderWhatsAppUrl(saved);
      formWrap.hidden = true;
      successWrap.hidden = false;
      showToast(`✓ ${saved.orderId}`);
    } catch {
      showToast('حدث خطأ أثناء تسجيل الطلب، حاول مرة أخرى.');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

/* ---------- Smart Contact & Project Inquiry Form ---------- */
function initInquiryForm() {
  const form = document.getElementById('inquiryForm');
  const submitBtn = document.getElementById('inquirySubmitBtn');
  const feedback = document.getElementById('inquiryFeedback');

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: document.getElementById('inqName').value.trim(),
      phone: document.getElementById('inqPhone').value.trim(),
      projectType: document.getElementById('inqType').value,
      budget: document.getElementById('inqBudget').value,
      timeline: document.getElementById('inqTimeline').value,
      details: document.getElementById('inqDetails').value.trim(),
    };

    if (!payload.name || !isValidPhone(payload.phone) || !payload.projectType || !payload.budget || !payload.timeline || payload.details.length < 5) {
      showToast(getCurrentLang() === 'en' ? 'Please complete all required fields with a valid phone number.' : 'يرجى استكمال جميع الحقول ورقم تواصل صحيح.');
      return;
    }

    submitBtn.disabled = true;
    try {
      const saved = await createInquiry(payload);
      const waUrl = buildInquiryWhatsAppUrl(saved);
      const isEn = getCurrentLang() === 'en';
      feedback.innerHTML = `
        <strong>${isEn ? 'Project inquiry saved!' : 'تم حفظ طلب مشروعك بنجاح!'}</strong>
        <div style="margin-top:0.65rem;">
          <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">
            ${isEn ? 'Send Details on WhatsApp Now' : 'إرسال التفاصيل عبر واتساب الآن'}
          </a>
        </div>
      `;
      feedback.classList.add('show');
      form.reset();
      showToast(isEn ? 'Inquiry submitted successfully' : 'تم إرسال الطلب بنجاح ✓');
    } catch {
      showToast('تعذر إرسال الطلب، حاول مرة أخرى.');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

/* ---------- Global Modal Closers, Photo Lightbox & Service Worker ---------- */
function initModalClosers() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('.js-open-photo-lightbox')) {
      openModal('photoLightboxModal');
    }
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.open').forEach((m) => closeModal(m.id));
    }
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  initThemeAndLanguage();
  initNavigation();
  initHero3DScene();
  init3DShowcaseTilt();
  initClickRipples();
  initFlipCards();
  initProcessSteps();
  initFaqAccordion();
  initScrollReveal();
  initModalClosers();
  initSmartCheckout();
  initInquiryForm();
  initAdminDashboard({
    openModal,
    closeModal,
    showToast,
    onProjectsChanged: renderDynamicProjects,
  });
  await renderDynamicProjects();
  registerServiceWorker();
});
