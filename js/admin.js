/**
 * Secure Developer Admin Dashboard Controller
 * Uses Firebase Authentication ONLY (Google Sign-In or Owner Email/Password).
 * Zero hardcoded passwords in frontend source code.
 */
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {
  auth,
  googleProvider,
  isFirebaseConfigured,
  ADMIN_OWNER_EMAIL,
} from './firebase-config.js';
import {
  listOrders,
  updateOrderStatus,
  deleteOrder,
  listInquiries,
  updateInquiryStatus,
  deleteInquiry,
  listProjects,
  createProject,
  updateProject,
  seedMizanProject,
  deleteProject,
  escapeHtml,
  formatDate,
} from './store-service.js';

const AUTO_SEED_KEY = 'ar_mizan_auto_seeded_v1';

export function initAdminDashboard({ openModal, closeModal, showToast, onProjectsChanged }) {
  const signatureBtn = document.getElementById('devSignatureBtn');
  const googleSignInBtn = document.getElementById('adminGoogleBtn');
  const emailLoginForm = document.getElementById('adminEmailForm');
  const authErrorEl = document.getElementById('adminAuthError');
  const authConfigNotice = document.getElementById('adminConfigNotice');
  const signOutBtn = document.getElementById('adminSignOutBtn');
  const refreshBtn = document.getElementById('adminRefreshBtn');
  const addProjectForm = document.getElementById('addProjectForm');
  const seedMizanBtn = document.getElementById('seedMizanBtn');
  const projEditId = document.getElementById('projEditId');
  const projFormHeading = document.getElementById('projFormHeading');
  const projSubmitBtn = document.getElementById('projSubmitBtn');
  const projCancelEditBtn = document.getElementById('projCancelEditBtn');
  const projIsFeatured = document.getElementById('projIsFeatured');
  const projTiersBox = document.getElementById('projTiersBox');
  const adminUserBadge = document.getElementById('adminUserBadge');

  let cachedProjects = [];

  const ordersBody = document.getElementById('adminOrdersBody');
  const inquiriesBody = document.getElementById('adminInquiriesBody');
  const projectsBody = document.getElementById('adminProjectsBody');
  const ordersCountEl = document.getElementById('ordersCount');
  const inquiriesCountEl = document.getElementById('inquiriesCount');
  const projectsCountEl = document.getElementById('projectsCount');

  let currentAdminUser = null;

  function isAuthorizedOwner(user) {
    return Boolean(user && user.email && user.email.toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase());
  }

  function showAuthError(msg) {
    if (!authErrorEl) return;
    authErrorEl.textContent = msg;
    authErrorEl.style.display = 'block';
  }

  function clearAuthError() {
    if (!authErrorEl) return;
    authErrorEl.style.display = 'none';
  }

  // Watch Firebase Auth state
  if (isFirebaseConfigured && auth) {
    onAuthStateChanged(auth, (user) => {
      if (isAuthorizedOwner(user)) {
        currentAdminUser = user;
        if (adminUserBadge) adminUserBadge.textContent = user.email;
      } else {
        currentAdminUser = null;
      }
    });
  }

  // Footer signature opens secure Firebase Auth gate (or dashboard if already signed in as owner)
  signatureBtn?.addEventListener('click', async () => {
    clearAuthError();
    if (isAuthorizedOwner(currentAdminUser)) {
      openModal('adminDashboardModal');
      await refreshAllAdminData();
      return;
    }

    if (authConfigNotice) {
      authConfigNotice.hidden = isFirebaseConfigured;
    }
    openModal('adminGateModal');
  });

  // Google Sign-In
  googleSignInBtn?.addEventListener('click', async () => {
    clearAuthError();
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      showAuthError('يرجى تفعيل مفاتيح Firebase Authentication في js/firebase-config.js أولاً.');
      return;
    }

    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (!isAuthorizedOwner(result.user)) {
        await signOut(auth);
        showAuthError('هذا الحساب غير مُصرّح له بالدخول إلى لوحة تحكم المالك.');
        return;
      }
      currentAdminUser = result.user;
      if (adminUserBadge) adminUserBadge.textContent = result.user.email;
      closeModal('adminGateModal');
      openModal('adminDashboardModal');
      await refreshAllAdminData();
      showToast('تم تسجيل الدخول الآمن بنجاح');
    } catch (err) {
      showAuthError(err?.message || 'تعذر تسجيل الدخول عبر Google.');
    }
  });

  // Email/Password Sign-In via Firebase Auth
  emailLoginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthError();
    if (!isFirebaseConfigured || !auth) {
      showAuthError('يرجى تفعيل مفاتيح Firebase Authentication في js/firebase-config.js أولاً.');
      return;
    }

    const email = document.getElementById('adminEmailInput').value.trim();
    const password = document.getElementById('adminPassInput').value;

    if (!email || !password) {
      showAuthError('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      if (!isAuthorizedOwner(result.user)) {
        await signOut(auth);
        showAuthError('هذا البريد الإلكتروني غير مُصرّح له كمالك للموقع.');
        return;
      }
      currentAdminUser = result.user;
      if (adminUserBadge) adminUserBadge.textContent = result.user.email;
      emailLoginForm.reset();
      closeModal('adminGateModal');
      openModal('adminDashboardModal');
      await refreshAllAdminData();
      showToast('تم تسجيل الدخول الآمن بنجاح');
    } catch {
      showAuthError('بيانات الدخول غير صحيحة أو الحساب غير مفعّل في Firebase Auth.');
    }
  });

  // Sign Out
  signOutBtn?.addEventListener('click', async () => {
    if (auth) await signOut(auth);
    currentAdminUser = null;
    closeModal('adminDashboardModal');
    showToast('تم تسجيل الخروج بأمان');
  });

  // Admin Tabs
  document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.adminTab;
      document.querySelectorAll('[data-admin-tab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      ['orders', 'inquiries', 'projects'].forEach((tab) => {
        const panel = document.getElementById(`adminTab-${tab}`);
        if (panel) panel.hidden = tab !== target;
      });
    });
  });

  refreshBtn?.addEventListener('click', async () => {
    await refreshAllAdminData();
    showToast('تم تحديث البيانات');
  });

  projIsFeatured?.addEventListener('change', () => {
    if (projTiersBox) projTiersBox.hidden = !projIsFeatured.checked;
  });

  function resetProjectForm() {
    addProjectForm?.reset();
    if (projEditId) projEditId.value = '';
    if (projFormHeading) projFormHeading.textContent = 'إضافة مشروع / نظام جديد (Firestore)';
    if (projSubmitBtn) projSubmitBtn.textContent = 'حفظ ونشر المشروع في الموقع';
    if (projCancelEditBtn) projCancelEditBtn.hidden = true;
    if (projTiersBox) projTiersBox.hidden = true;
  }

  projCancelEditBtn?.addEventListener('click', resetProjectForm);

  // One-click MIZAN OS Seed Button
  seedMizanBtn?.addEventListener('click', async () => {
    seedMizanBtn.disabled = true;
    try {
      await seedMizanProject();
      localStorage.setItem(AUTO_SEED_KEY, '1');
      await refreshAllAdminData();
      if (typeof onProjectsChanged === 'function') await onProjectsChanged();
      showToast('تمت إضافة نظام مِيزان (MIZAN OS) إلى Firestore بنجاح ✓');
    } catch {
      showToast('تعذر إضافة نظام مِيزان — تحقق من تسجيل الدخول وصلاحيات Firestore');
    } finally {
      seedMizanBtn.disabled = false;
    }
  });

  // Add or Edit Dynamic Project
  addProjectForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const editId = projEditId?.value?.trim() || '';
      const isFeatured = Boolean(projIsFeatured?.checked);
      const monthly = document.getElementById('projMonthlyPrice')?.value?.trim();
      const annual = document.getElementById('projAnnualPrice')?.value?.trim();
      const lifetime = document.getElementById('projLifetimePrice')?.value?.trim();

      let pricingTiers = [];
      if (isFeatured && (monthly || annual || lifetime)) {
        pricingTiers = [
          {
            name: 'الباقة الشهرية',
            price: monthly || '850',
            unit: 'ج.م / شهرياً',
            note: 'شاملة التحديثات المستمرة والدعم الفني المباشر دون التزام طويل الأجل.',
            popular: false,
            ribbon: '',
          },
          {
            name: 'الباقة السنوية',
            price: annual || '7,500',
            unit: 'ج.م / سنوياً',
            note: 'أفضل قيمة للمطاعم والمتاجر مع إعداد أولي وأولوية في الدعم الفني طوال العام.',
            popular: true,
            ribbon: 'الأكثر طلباً — وفر 26%',
          },
          {
            name: 'ترخيص مدى الحياة لنشاط واحد',
            price: lifetime || '16,500',
            unit: 'ج.م (مرة واحدة)',
            note: 'امتلاك كامل للنظام لنشاطك التجاري بدفعة واحدة بدون أي اشتراكات متكررة.',
            popular: false,
            ribbon: '',
          },
        ];
      }

      const payload = {
        title: document.getElementById('projTitleAr').value.trim(),
        titleAr: document.getElementById('projTitleAr').value.trim(),
        titleEn: document.getElementById('projTitleEn').value.trim(),
        category: document.getElementById('projCategory').value,
        status: document.getElementById('projStatus').value,
        price: document.getElementById('projPrice').value.trim() || (monthly ? `ابتداءً من ${monthly} ج.م / شهرياً` : 'عرض سعر مخصص'),
        demoUrl: document.getElementById('projDemoUrl').value.trim(),
        tags: document.getElementById('projTags').value.split(',').map((s) => s.trim()).filter(Boolean),
        features: document.getElementById('projFeatures').value.split('\n').map((s) => s.trim()).filter(Boolean),
        description: document.getElementById('projDesc').value.trim(),
        isFeatured,
        pricingTiers,
      };

      if (!payload.titleAr || !payload.titleEn || !payload.description) {
        showToast('يرجى ملء اسم المشروع (بالعربية والإنجليزية) والوصف');
        return;
      }

      if (editId) {
        await updateProject(editId, payload);
        showToast('تم حفظ تعديلات المشروع في Firestore ✓');
      } else {
        await createProject(payload);
        showToast('تم نشر المشروع الجديد في الموقع بنجاح ✓');
      }

      resetProjectForm();
      await refreshAllAdminData();
      if (typeof onProjectsChanged === 'function') await onProjectsChanged();
    } catch {
      showToast('تعذر حفظ المشروع — تحقق من صلاحيات Firestore');
    }
  });

  // Delegated actions
  ordersBody?.addEventListener('change', async (e) => {
    const select = e.target.closest('.js-order-status');
    if (!select) return;
    try {
      await updateOrderStatus(select.dataset.id, select.value);
      showToast(`تم تحديث الحالة إلى: ${select.value}`);
    } catch {
      showToast('تعذر تحديث حالة الطلب');
    }
  });

  ordersBody?.addEventListener('click', async (e) => {
    const btn = e.target.closest('.js-delete-order');
    if (!btn) return;
    try {
      await deleteOrder(btn.dataset.id);
      await refreshAllAdminData();
      showToast('تم حذف الطلب');
    } catch {
      showToast('تعذر حذف الطلب');
    }
  });

  inquiriesBody?.addEventListener('change', async (e) => {
    const select = e.target.closest('.js-inquiry-status');
    if (!select) return;
    try {
      await updateInquiryStatus(select.dataset.id, select.value);
      showToast(`تم تحديث حالة الرسالة إلى: ${select.value}`);
    } catch {
      showToast('تعذر تحديث حالة الرسالة');
    }
  });

  inquiriesBody?.addEventListener('click', async (e) => {
    const btn = e.target.closest('.js-delete-inquiry');
    if (!btn) return;
    try {
      await deleteInquiry(btn.dataset.id);
      await refreshAllAdminData();
      showToast('تم حذف الاستفسار');
    } catch {
      showToast('تعذر حذف الاستفسار');
    }
  });

  projectsBody?.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('.js-edit-project');
    if (editBtn) {
      const proj = cachedProjects.find((p) => p.id === editBtn.dataset.id);
      if (!proj) return;
      if (projEditId) projEditId.value = proj.id;
      document.getElementById('projTitleAr').value = proj.titleAr || proj.title || '';
      document.getElementById('projTitleEn').value = proj.titleEn || '';
      document.getElementById('projCategory').value = proj.category || 'نظام سحابي (Cloud SaaS)';
      document.getElementById('projStatus').value = proj.status || 'مكتمل ومنشور';
      document.getElementById('projTags').value = (proj.tags || []).join(', ');
      document.getElementById('projDemoUrl').value = proj.demoUrl || '';
      document.getElementById('projPrice').value = proj.price || '';
      document.getElementById('projDesc').value = proj.description || '';
      document.getElementById('projFeatures').value = (proj.features || []).join('\n');

      const hasTiers = Boolean(proj.isFeatured || (proj.pricingTiers && proj.pricingTiers.length));
      if (projIsFeatured) projIsFeatured.checked = hasTiers;
      if (projTiersBox) projTiersBox.hidden = !hasTiers;
      if (proj.pricingTiers?.length) {
        document.getElementById('projMonthlyPrice').value = proj.pricingTiers[0]?.price || '';
        document.getElementById('projAnnualPrice').value = proj.pricingTiers[1]?.price || '';
        document.getElementById('projLifetimePrice').value = proj.pricingTiers[2]?.price || '';
      }

      if (projFormHeading) projFormHeading.textContent = `تعديل المشروع: ${proj.titleAr || proj.title}`;
      if (projSubmitBtn) projSubmitBtn.textContent = 'حفظ التعديلات في Firestore';
      if (projCancelEditBtn) projCancelEditBtn.hidden = false;
      addProjectForm?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    const toggleBtn = e.target.closest('.js-toggle-project');
    if (toggleBtn) {
      const proj = cachedProjects.find((p) => p.id === toggleBtn.dataset.id);
      if (!proj) return;
      const nextVisible = proj.isVisible === false;
      try {
        await updateProject(proj.id, { isVisible: nextVisible });
        await refreshAllAdminData();
        if (typeof onProjectsChanged === 'function') await onProjectsChanged();
        showToast(nextVisible ? 'تم إظهار المشروع للزوار ✓' : 'تم إخفاء المشروع عن الزوار');
      } catch {
        showToast('تعذر تغيير حالة الظهور');
      }
      return;
    }

    const delBtn = e.target.closest('.js-delete-project');
    if (delBtn) {
      try {
        await deleteProject(delBtn.dataset.id);
        await refreshAllAdminData();
        if (typeof onProjectsChanged === 'function') await onProjectsChanged();
        showToast('تم حذف المشروع نهائياً');
      } catch {
        showToast('تعذر حذف المشروع');
      }
    }
  });

  async function refreshAllAdminData() {
    try {
      const [orders, inquiries, projects] = await Promise.all([
        listOrders(),
        listInquiries(),
        listProjects(),
      ]);

      cachedProjects = projects;
      ordersCountEl.textContent = orders.length;
      inquiriesCountEl.textContent = inquiries.length;
      projectsCountEl.textContent = projects.length;

      renderOrdersTable(orders);
      renderInquiriesTable(inquiries);
      renderProjectsTable(projects);
    } catch {
      showToast('تعذر جلب البيانات من Firestore — تأكد من تسجيل الدخول بحساب المالك');
    }
  }

  function renderOrdersTable(orders) {
    if (!orders.length) {
      ordersBody.innerHTML = `<tr><td colspan="7" class="empty-state">لا توجد طلبات شراء مسجلة حالياً.</td></tr>`;
      return;
    }
    ordersBody.innerHTML = orders
      .map((o) => {
        const status = o.status || 'جديد';
        return `
          <tr>
            <td class="mono" style="color:var(--gold-light); font-weight:700;">${escapeHtml(o.orderId || o.id)}</td>
            <td><strong>${escapeHtml(o.fullName)}</strong><br/><span style="color:var(--text-muted); font-size:0.8rem;">${escapeHtml(o.company)}</span></td>
            <td><strong>${escapeHtml(o.systemName)}</strong><br/><span style="color:var(--accent); font-size:0.8rem;">${escapeHtml(o.planName)} — ${escapeHtml(o.price)}</span></td>
            <td>${escapeHtml(o.paymentMethod)}<br/><span class="mono" style="color:var(--text-muted); font-size:0.8rem;">${escapeHtml(o.whatsapp)}</span></td>
            <td style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(formatDate(o.createdAt || o.createdAtIso))}</td>
            <td>
              <select class="status-select js-order-status" data-id="${escapeHtml(o.id)}" aria-label="حالة الطلب">
                <option value="جديد" ${status === 'جديد' ? 'selected' : ''}>جديد</option>
                <option value="قيد التواصل" ${status === 'قيد التواصل' ? 'selected' : ''}>قيد التواصل</option>
                <option value="تم التفعيل" ${status === 'تم التفعيل' ? 'selected' : ''}>تم التفعيل</option>
              </select>
            </td>
            <td><button type="button" class="btn btn-danger btn-sm js-delete-order" data-id="${escapeHtml(o.id)}">حذف</button></td>
          </tr>
        `;
      })
      .join('');
  }

  function renderInquiriesTable(inquiries) {
    if (!inquiries.length) {
      inquiriesBody.innerHTML = `<tr><td colspan="7" class="empty-state">لا توجد طلبات مشاريع خاصة حالياً.</td></tr>`;
      return;
    }
    inquiriesBody.innerHTML = inquiries
      .map((inq) => {
        const status = inq.status || 'جديد';
        return `
        <tr>
          <td><strong>${escapeHtml(inq.name)}</strong><br/><span class="mono" style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(inq.phone)}</span></td>
          <td>${escapeHtml(inq.projectType)}</td>
          <td style="color:var(--gold-light);">${escapeHtml(inq.budget)}<br/><span style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(inq.timeline || '—')}</span></td>
          <td style="max-width:220px;">${escapeHtml(inq.details)}</td>
          <td style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(formatDate(inq.createdAt || inq.createdAtIso))}</td>
          <td>
            <select class="status-select js-inquiry-status" data-id="${escapeHtml(inq.id)}" aria-label="حالة الطلب">
              <option value="جديد" ${status === 'جديد' ? 'selected' : ''}>جديد</option>
              <option value="قيد التواصل" ${status === 'قيد التواصل' ? 'selected' : ''}>قيد التواصل</option>
              <option value="تم التنفيذ" ${status === 'تم التنفيذ' ? 'selected' : ''}>تم التنفيذ</option>
            </select>
          </td>
          <td><button type="button" class="btn btn-danger btn-sm js-delete-inquiry" data-id="${escapeHtml(inq.id)}">حذف</button></td>
        </tr>
      `;
      })
      .join('');
  }

  function renderProjectsTable(projects) {
    if (!projects.length) {
      projectsBody.innerHTML = `<tr><td colspan="4" class="empty-state">لا توجد مشاريع في Firestore حالياً. اضغط زر "تهيئة نظام مِيزان تلقائياً" أو أضف مشروعاً جديداً أعلاه.</td></tr>`;
      return;
    }
    projectsBody.innerHTML = projects
      .map((p) => {
        const visible = p.isVisible !== false;
        return `
        <tr>
          <td>
            <strong>${escapeHtml(p.titleAr || p.title)}</strong>
            ${p.isFeatured ? '<span class="badge badge-gold" style="margin-inline-start:0.4rem;">رئيسي</span>' : ''}
            <br/>
            <span class="mono" style="font-size:0.76rem; color:var(--text-muted);">${escapeHtml(p.titleEn || '')}</span>
          </td>
          <td>${escapeHtml(p.category || '—')}<br/><span style="font-size:0.78rem; color:var(--accent);">${escapeHtml(p.price || '')}</span></td>
          <td>
            <span class="badge ${visible ? 'badge-emerald' : 'badge-gold'}">${visible ? 'ظاهر للزوار' : 'مخفي'}</span>
          </td>
          <td>
            <div style="display:flex; flex-wrap:wrap; gap:0.4rem;">
              <button type="button" class="btn btn-outline-accent btn-sm js-edit-project" data-id="${escapeHtml(p.id)}">تعديل</button>
              <button type="button" class="btn btn-glass btn-sm js-toggle-project" data-id="${escapeHtml(p.id)}">${visible ? 'إخفاء' : 'إظهار'}</button>
              <button type="button" class="btn btn-danger btn-sm js-delete-project" data-id="${escapeHtml(p.id)}">حذف</button>
            </div>
          </td>
        </tr>
      `;
      })
      .join('');
  }
}
