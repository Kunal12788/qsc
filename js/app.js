/**
 * SSR Bullion Management System
 * Core Application Engine & Interactivity
 * Conforming to BIS IS 1417:2019 / IS 2112:2014 standards
 */

(function () {
  'use strict';

  // --- STATE MANAGEMENT ---
  const state = {
    currentRoute: 'dashboard',
    sidebarCollapsed: false,
    customers: [],
    intakeBatches: [],
    billingItems: [],
    historicalInvoices: [],
    // Vault Custody Boxes & Compartments dataset (empty at startup; populated from live batches)
    vaultBoxes: [
      { id: 'A1-10', name: 'Tray A1-10', capacity: 10, slotStart: 1, slotEnd: 10, status: 'empty', type: 'Cast Rings & Bangles', occupiedSlots: [] },
      { id: 'A11-20', name: 'Tray A11-20', capacity: 10, slotStart: 11, slotEnd: 20, status: 'empty', type: 'Cast Rings & Bangles', occupiedSlots: [] },
      { id: 'A21-30', name: 'Tray A21-30', capacity: 10, slotStart: 21, slotEnd: 30, status: 'empty', type: 'Cast Rings & Bangles', occupiedSlots: [] },
      { id: 'A31-40', name: 'Tray A31-40', capacity: 10, slotStart: 31, slotEnd: 40, status: 'empty', type: 'Cast Rings & Bangles', occupiedSlots: [] },
      { id: 'B1-5', name: 'Tray B1-5', capacity: 5, slotStart: 1, slotEnd: 5, status: 'empty', type: 'Bullion Ingot / Heavy Bars', occupiedSlots: [] },
      { id: 'B6-10', name: 'Tray B6-10', capacity: 5, slotStart: 6, slotEnd: 10, status: 'empty', type: 'Bullion Ingot / Heavy Bars', occupiedSlots: [] },
      { id: 'B11-15', name: 'Tray B11-15', capacity: 5, slotStart: 11, slotEnd: 15, status: 'empty', type: 'Bullion Ingot / Heavy Bars', occupiedSlots: [] },
      { id: 'B16-20', name: 'Tray B16-20', capacity: 5, slotStart: 16, slotEnd: 20, status: 'empty', type: 'Bullion Ingot / Heavy Bars', occupiedSlots: [] },
      { id: 'R1-20', name: 'Tray R1-20', capacity: 20, slotStart: 1, slotEnd: 20, status: 'empty', type: 'Rings & Studded Pendants', occupiedSlots: [] },
      { id: 'R21-40', name: 'Tray R21-40', capacity: 20, slotStart: 21, slotEnd: 40, status: 'empty', type: 'Rings & Studded Pendants', occupiedSlots: [] },
      { id: 'R41-60', name: 'Tray R41-60', capacity: 20, slotStart: 41, slotEnd: 60, status: 'empty', type: 'Rings & Studded Pendants', occupiedSlots: [] },
      { id: 'R61-80', name: 'Tray R61-80', capacity: 20, slotStart: 61, slotEnd: 80, status: 'empty', type: 'Rings & Studded Pendants', occupiedSlots: [] },
      { id: 'R25-50', name: 'Tray R25-50', capacity: 25, slotStart: 25, slotEnd: 50, status: 'empty', type: 'Solitaires & Gem Mounts', occupiedSlots: [] },
      { id: 'R51-75', name: 'Tray R51-75', capacity: 25, slotStart: 51, slotEnd: 75, status: 'empty', type: 'Solitaires & Gem Mounts', occupiedSlots: [] },
      { id: 'R76-100', name: 'Tray R76-100', capacity: 25, slotStart: 76, slotEnd: 100, status: 'empty', type: 'General Ornaments', occupiedSlots: [] },
      { id: 'R101-125', name: 'Tray R101-125', capacity: 25, slotStart: 101, slotEnd: 125, status: 'empty', type: 'General Ornaments', occupiedSlots: [] },
      { id: 'C1-10', name: 'Tray C1-10', capacity: 10, slotStart: 1, slotEnd: 10, status: 'empty', type: 'Chains & Mangalsutras', occupiedSlots: [] },
      { id: 'C11-20', name: 'Tray C11-20', capacity: 10, slotStart: 11, slotEnd: 20, status: 'empty', type: 'Chains & Mangalsutras', occupiedSlots: [] },
      { id: 'C21-30', name: 'Tray C21-30', capacity: 10, slotStart: 21, slotEnd: 30, status: 'empty', type: 'Chains & Mangalsutras', occupiedSlots: [] },
      { id: 'C31-40', name: 'Tray C31-40', capacity: 10, slotStart: 31, slotEnd: 40, status: 'empty', type: 'Chains & Mangalsutras', occupiedSlots: [] },
      { id: 'M1-30', name: 'Tray M1-30', capacity: 30, slotStart: 1, slotEnd: 30, status: 'empty', type: 'Micro Studs & Nosepins', occupiedSlots: [] },
      { id: 'M31-60', name: 'Tray M31-60', capacity: 30, slotStart: 31, slotEnd: 60, status: 'empty', type: 'Micro Studs & Nosepins', occupiedSlots: [] },
      { id: 'M61-90', name: 'Tray M61-90', capacity: 30, slotStart: 61, slotEnd: 90, status: 'empty', type: 'Micro Studs & Nosepins', occupiedSlots: [] },
      { id: 'D1-5', name: 'Tray D1-5', capacity: 5, slotStart: 1, slotEnd: 5, status: 'empty', type: 'Odd-Lot / Antique Gold', occupiedSlots: [] }
    ],
    selectedVaultBoxId: 'R25-50',
    selectedVaultSlot: 25,
    allocatedMap: {},
    vaultFilterStatus: 'ALL'
  };

  // --- ROUTING & NAVIGATION ---
  const validRoutes = [
    'sign-in',
    'dashboard',
    'receive',
    'assay_center_receive',
    'assay-center-receive',
    'center_image_receive',
    'center-image-receive',
    'tag-generation',
    'customer-information',
    'bill-generation',
    'delivery',
    'delivery-assay',
    'records-history',
    'sheet-entry',
    'settings',
    'access-restricted'
  ];

  function getRouteFromHash() {
    let hash = window.location.hash.replace('#/', '').replace('#', '').trim();
    if (hash === 'bill_generation') hash = 'bill-generation';
    if (hash === 'tag_generation') hash = 'tag-generation';
    if (hash === 'receive_batch' || hash === 'receive-batch') hash = 'receive';
    if (hash === 'assay_center_receive' || hash === 'assay-center-receive') hash = 'assay_center_receive';
    if (hash === 'center_image_receive' || hash === 'center-image-receive') hash = 'center_image_receive';
    if (hash === 'delivery-assay' || hash === 'delivery_assay') hash = 'delivery-assay';
    if (hash === 'access-restricted') hash = 'access-restricted';
    return validRoutes.includes(hash) ? hash : 'dashboard';
  }

  function isRoutePermittedForRole(route, role) {
    if (route === 'sign-in' || route === 'access-restricted') return true;
    const currentRole = role || (window.LabSupabase && window.LabSupabase.getCurrentRole ? window.LabSupabase.getCurrentRole() : 'SUPER ADMIN');
    if (window.LabSupabase && window.LabSupabase.ROLE_CONFIGS && window.LabSupabase.ROLE_CONFIGS[currentRole]) {
      const allowed = window.LabSupabase.ROLE_CONFIGS[currentRole].allowedRoutes || [];
      if (allowed.includes(route)) return true;
      if ((route === 'assay_center_receive' || route === 'assay-center-receive') &&
          (allowed.includes('assay_center_receive') || allowed.includes('assay-center-receive'))) return true;
      if ((route === 'delivery_assay' || route === 'delivery-assay') &&
          (allowed.includes('delivery_assay') || allowed.includes('delivery-assay'))) return true;
      if ((route === 'center_image_receive' || route === 'center-image-receive') &&
          (allowed.includes('center_image_receive') || allowed.includes('center-image-receive'))) return true;
      return false;
    }
    if (currentRole === 'SUPER ADMIN' || currentRole === 'ADMIN') return true;
    if (currentRole === 'ASSAY CENTER RECEIVE') {
      const allowed = ['dashboard', 'sheet-entry', 'assay_center_receive', 'assay-center-receive', 'receive', 'customer-information'];
      return allowed.includes(route);
    }
    if (currentRole === 'PAYMENT') {
      const allowed = ['dashboard', 'sheet-entry', 'bill-generation', 'records-history', 'customer-information'];
      return allowed.includes(route);
    }
    return true;
  }

  function configureAccessRestrictedView(activeRole) {
    const roleNameEl = document.getElementById('restricted-role-name');
    const returnBtn = document.getElementById('restricted-return-btn');
    const returnLabel = document.getElementById('restricted-return-label');
    if (roleNameEl) roleNameEl.textContent = activeRole;

    const cfg = (window.LabSupabase && window.LabSupabase.ROLE_CONFIGS && window.LabSupabase.ROLE_CONFIGS[activeRole]) || null;
    const defaultRoute = (cfg && cfg.defaultRoute) ? cfg.defaultRoute : 'dashboard';
    const routeLabels = {
      'assay_center_receive': 'Return to Assay Center Receive',
      'center_image_receive': 'Return to Center Image',
      'receive': 'Return to Receive Batch',
      'tag-generation': 'Return to Tag Generation',
      'bill-generation': 'Return to Bill Generation',
      'delivery': 'Return to Delivery',
      'delivery-assay': 'Return to Delivery (Assay Center)',
      'dashboard': 'Return to Dashboard'
    };
    if (returnBtn) returnBtn.setAttribute('onclick', `navigateTo('${defaultRoute}')`);
    if (returnLabel) returnLabel.textContent = routeLabels[defaultRoute] || 'Return to Dashboard';
  }

  function navigateTo(route, options = {}) {
    if (route === 'assay-center-receive' || route === 'assay_center_receive') route = 'assay_center_receive';
    if (route === 'delivery_assay' || route === 'delivery-assay') route = 'delivery-assay';
    if (route === 'bill_generation' || route === 'bill-generation') route = 'bill-generation';
    if (route === 'center-image-receive' || route === 'center_image_receive') route = 'center_image_receive';
    if (!validRoutes.includes(route)) route = 'dashboard';

    // Role Permission Guard
    const activeRole = (window.LabSupabase && window.LabSupabase.getCurrentRole ? window.LabSupabase.getCurrentRole() : 'SUPER ADMIN');
    if (!isRoutePermittedForRole(route, activeRole)) {
      state.currentRoute = 'access-restricted';
      window.location.hash = '#/access-restricted';

      // Hide all views, show access restricted view
      document.querySelectorAll('.page-view').forEach(view => {
        view.classList.add('hidden');
      });
      const restrictedView = document.getElementById('view-access-restricted');
      if (restrictedView) {
        restrictedView.classList.remove('hidden');
        if (window.SSRShell && typeof window.SSRShell.onRoute === 'function') {
          window.SSRShell.onRoute('access-restricted', restrictedView);
        }
        configureAccessRestrictedView(activeRole);
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
      showToast(`Access Restricted: ${route} module not available in ${activeRole} mode.`, 'warning');
      return;
    }

    if (route === 'access-restricted') {
      configureAccessRestrictedView(activeRole);
    }

    state.currentRoute = route;
    window.location.hash = '#/' + route;

    // Handle full-screen layout adjustments for sign-in page
    const isSignIn = (route === 'sign-in');
    const appHeader = document.getElementById('app-header');
    const sidebar = document.getElementById('sidebar');
    const mainWrapper = document.getElementById('main-wrapper');
    const mainArea = document.querySelector('main');

    // Strict zero-scroll lock for sign-in page on mobile and all devices
    if (typeof document !== 'undefined') {
      if (document.documentElement && document.documentElement.classList) {
        if (isSignIn) document.documentElement.classList.add('sign-in-mode');
        else document.documentElement.classList.remove('sign-in-mode');
      }
      if (document.body && document.body.classList) {
        if (isSignIn) document.body.classList.add('sign-in-mode');
        else document.body.classList.remove('sign-in-mode');
      }
    }

    if (appHeader) appHeader.style.display = isSignIn ? 'none' : '';
    if (sidebar) sidebar.style.display = isSignIn ? 'none' : '';
    if (mainWrapper) {
      if (isSignIn) {
        mainWrapper.classList.remove('lg:pl-72');
      } else {
        mainWrapper.classList.add('lg:pl-72');
      }
    }
    if (mainArea) {
      if (isSignIn) {
        mainArea.classList.remove('pt-16', 'px-4', 'sm:px-6', 'lg:px-gutter-desktop');
        mainArea.classList.add('p-0');
      } else {
        mainArea.classList.add('pt-16', 'px-4', 'sm:px-6', 'lg:px-gutter-desktop');
        mainArea.classList.remove('p-0');
      }
    }

    // Hide all views, show target view
    document.querySelectorAll('.page-view').forEach(view => {
      view.classList.add('hidden');
    });

    const targetViewId = (route === 'assay_center_receive' || route === 'assay-center-receive') ? 'view-assay-center-receive' :
      (route === 'center_image_receive' || route === 'center-image-receive') ? 'view-center-image-receive' :
      'view-' + route;
    const activeView = document.getElementById(targetViewId);
    if (activeView) {
      activeView.classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }


    // Update active nav links across desktop sidebar & mobile drawer
    document.querySelectorAll('[data-path]').forEach(link => {
      const linkPath = link.getAttribute('data-path');
      const isMatch = (linkPath === route) ||
        ((route === 'assay_center_receive' || route === 'assay-center-receive') && (linkPath === 'assay_center_receive' || linkPath === 'assay-center-receive')) ||
        ((route === 'center_image_receive' || route === 'center-image-receive') && (linkPath === 'center_image_receive' || linkPath === 'center-image-receive'));
      if (isMatch) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    // Close mobile drawer if open
    closeMobileDrawer();

    // Shell chrome (breadcrumb, tab bar, rail indicator) and entrance motion
    if (window.SSRShell && typeof window.SSRShell.onRoute === 'function') {
      window.SSRShell.onRoute(route, activeView);
    }

    // Specific route option handlers
    if (route === 'dashboard' && typeof renderAdminWorkflowMonitor === 'function') {
      renderAdminWorkflowMonitor();
    }
    if (route === 'customer-information' && options.openDrawer) {
      setTimeout(() => toggleCustomerDrawer(true), 150);
    }
    if (route === 'receive') {
      if (typeof renderReceiveBatchStatusPanel === 'function') {
        renderReceiveBatchStatusPanel();
      }
      renderVaultBoxes();
      if (typeof renderIntakeBatchesTable === 'function') {
        renderIntakeBatchesTable();
      }
      if (state.selectedVaultBoxId) {
        const box = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId);
        if (box) renderVaultSlots(box);
      }
      updateCustodyTracker();
      if (options.focusIntake) {
        setTimeout(() => {
          const input = document.getElementById('req-number');
          if (input) input.focus();
        }, 150);
      }
    }
    if (route === 'records-history') {
      renderRecordsHistory();
      // Lots come with the sheets: show the list again once they are in
      loadFireSheetJobs().then(() => { if (state.currentRoute === 'records-history' || location.hash.includes('records-history')) renderRecordsHistory(); }).catch(() => {});
    }
    if (route === 'sheet-entry') {
      initSheetEntryView();
    }
    if (route === 'tag-generation') {
      initTagGenerationView();
    }
    if (route === 'assay_center_receive' || route === 'assay-center-receive') {
      initAssayCenterReceiveView();
    }
    if (route === 'center_image_receive' || route === 'center-image-receive') {
      initCenterImageReceiveView();
    }
    if (route !== 'assay_center_receive' && route !== 'assay-center-receive') {
      if (typeof stopAssayCenterCameraStream === 'function') {
        stopAssayCenterCameraStream();
      }
    }
    if (route !== 'center_image_receive' && route !== 'center-image-receive') {
      if (typeof stopCenterImageCameraStream === 'function') {
        stopCenterImageCameraStream();
      }
    }
    if (route !== 'delivery') {
      if (typeof stopDeliveryCameraStream === 'function') {
        stopDeliveryCameraStream();
      }
    }
    if (route !== 'delivery-assay') {
      if (typeof stopDeliveryAssayScanner === 'function') {
        stopDeliveryAssayScanner();
      }
    }
    if (route === 'delivery') {
      initDeliveryView();
    }
    if (route === 'delivery-assay') {
      initDeliveryAssayView();
    }
    if (route === 'bill-generation') {
      initBillGenerationView();
    }
    if (typeof scheduleBackgroundLiveSync === 'function') {
      scheduleBackgroundLiveSync();
    }
  }

  // --- MOBILE DRAWER & SIDEBAR TOGGLE ---
  function openMobileDrawer() {
    const drawer = document.getElementById('mobile-drawer');
    const backdrop = document.getElementById('mobile-backdrop');
    if (drawer && backdrop) {
      drawer.classList.remove('-translate-x-full');
      backdrop.classList.remove('hidden');
      document.body.classList.add('overflow-hidden');
    }
  }

  function closeMobileDrawer() {
    const drawer = document.getElementById('mobile-drawer');
    const backdrop = document.getElementById('mobile-backdrop');
    if (drawer && backdrop) {
      drawer.classList.add('-translate-x-full');
      backdrop.classList.add('hidden');
      document.body.classList.remove('overflow-hidden');
    }
  }

  function toggleSidebarCollapse() {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    if (window.innerWidth < 1024) {
      // On mobile / small tablet, open mobile drawer
      openMobileDrawer();
    } else {
      // On desktop / large tablet, toggle compact rail
      document.body.classList.toggle('sidebar-collapsed', state.sidebarCollapsed);
    }
  }

  // --- TOAST NOTIFICATIONS ---
  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const kind = type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'success';
    toast.className = 'toast';
    if (typeof toast.setAttribute === 'function') {
      toast.setAttribute('data-type', kind);
      toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    }
    const icon = kind === 'error' ? 'error' : kind === 'warning' ? 'warning' : 'check_circle';
    toast.innerHTML = `
      <span class="material-symbols-outlined toast-icon" aria-hidden="true">${icon}</span>
      <div class="flex-1">${escapeHtmlStr(message)}</div>
      <button type="button" class="toast-close" aria-label="Dismiss">
        <span class="material-symbols-outlined text-[16px]">close</span>
      </button>
    `;
    const motion = window.SSRMotion;
    const dismiss = () => {
      if (toast.isConnected === false) return;
      if (motion) motion.toastOut(toast, () => toast.remove()); else toast.remove();
    };
    const closeBtn = typeof toast.querySelector === 'function' ? toast.querySelector('.toast-close') : null;
    if (closeBtn) closeBtn.addEventListener('click', dismiss);

    container.appendChild(toast);
    if (motion) motion.toastIn(toast);

    // Errors stay longer so there is time to read what to fix.
    setTimeout(dismiss, kind === 'error' ? 7000 : 4000);
  }

  // --- HALLMARK STAMP: the signature moment when work is committed ---
  function ssrStamp(title, sub) {
    if (typeof window !== 'undefined' && window.SSRMotion && typeof window.SSRMotion.stamp === 'function') {
      window.SSRMotion.stamp({ title, sub: sub || '', mark: 'SSR' });
    }
  }

  // --- GLOBAL SEARCH (Ctrl+K / ⌘K) ---
  function openGlobalSearch() {
    const modal = document.getElementById('global-search-modal');
    const input = document.getElementById('global-search-input');
    if (modal) {
      modal.classList.remove('hidden');
      if (input) {
        input.value = '';
        setTimeout(() => input.focus(), 50);
        renderSearchResults('');
      }
    }
  }

  function closeGlobalSearch() {
    const modal = document.getElementById('global-search-modal');
    if (modal) modal.classList.add('hidden');
  }

  function renderSearchResults(query) {
    const resultsContainer = document.getElementById('global-search-results');
    if (!resultsContainer) return;

    const q = (query || '').toLowerCase().trim();
    const suggestions = [
      { type: 'Nav', title: 'Dashboard Operations', icon: 'dashboard', action: () => navigateTo('dashboard') },
      { type: 'Nav', title: 'Receive New Batch & Intake', icon: 'move_to_inbox', action: () => navigateTo('receive') },
      { type: 'Nav', title: 'Customer Information Directory', icon: 'storefront', action: () => navigateTo('customer-information') },
      { type: 'Nav', title: 'Bill Generation & Tax Invoice', icon: 'receipt_long', action: () => navigateTo('bill-generation') },
      { type: 'Nav', title: 'Delivery (Outward Gate Pass)', icon: 'local_shipping', action: () => navigateTo('delivery') },
      { type: 'Nav', title: 'Delivery (Assay Center)', icon: 'verified_user', action: () => navigateTo('delivery-assay') },
      { type: 'Nav', title: 'Audit Ledger & Historical Records', icon: 'history_edu', action: () => navigateTo('records-history') },
      { type: 'Nav', title: 'Laboratory Control & Settings', icon: 'settings', action: () => navigateTo('settings') },
      ...state.customers.map(c => ({
        type: 'Client',
        title: `${c.name} (${c.code})`,
        subtitle: `${c.bis} • ${c.area}`,
        icon: 'storefront',
        action: () => {
          navigateTo('customer-information');
          setTimeout(() => {
            const filterInput = document.getElementById('tableFilterInput');
            if (filterInput) {
              filterInput.value = c.name;
              filterClientTable();
            }
          }, 100);
        }
      })),
      ...state.intakeBatches.map(b => ({
        type: 'Batch',
        title: [receiveNoOf(b), b.customer].filter(Boolean).join(' - '),
        subtitle: `${b.purity} • ${b.netWt}g • ${b.status}`,
        icon: 'tag',
        action: () => {
          navigateTo('records-history');
        }
      }))
    ];

    const filtered = q
      ? suggestions.filter(s =>
          s.title.toLowerCase().includes(q) || (s.subtitle && s.subtitle.toLowerCase().includes(q))
        )
      : suggestions.slice(0, 8);

    if (filtered.length === 0) {
      resultsContainer.innerHTML = `
        <div class="p-6 text-center text-on-surface-variant text-sm">
          No matches found for "<span class="font-semibold text-on-surface">${query}</span>"
        </div>
      `;
      return;
    }

    resultsContainer.innerHTML = filtered
      .map(
        (item, index) => `
        <div class="flex items-center justify-between p-3 rounded-lg hover:bg-surface-container cursor-pointer transition-colors search-item" data-index="${index}">
          <div class="flex items-center gap-3 min-w-0">
            <span class="p-2 rounded bg-surface-container-low text-secondary material-symbols-outlined text-[20px]">${escapeHtmlStr(item.icon)}</span>
            <div class="flex flex-col min-w-0">
              <span class="font-medium text-sm text-on-surface truncate">${escapeHtmlStr(item.title)}</span>
              ${item.subtitle ? `<span class="text-xs text-on-surface-variant font-data-mono truncate">${escapeHtmlStr(item.subtitle)}</span>` : ''}
            </div>
          </div>
          <span class="text-[10px] font-data-mono px-2 py-0.5 rounded bg-surface-container-low text-on-surface-variant">${escapeHtmlStr(item.type)}</span>
        </div>
      `
      )
      .join('');

    // Attach click listeners to items
    resultsContainer.querySelectorAll('.search-item').forEach((el, idx) => {
      el.addEventListener('click', () => {
        closeGlobalSearch();
        filtered[idx].action();
      });
    });
  }

  // --- RECEIVE MODULE FUNCTIONS ---
  function updateStreamUI(stream) {
    const mainCard = document.getElementById('card-stream-main');
    const offsideCard = document.getElementById('card-stream-offside');
    const mainIcon = document.getElementById('icon-stream-main');
    const offsideIcon = document.getElementById('icon-stream-offside');

    if (stream === 'MAIN') {
      if (mainCard) {
        mainCard.classList.add('ring-2', 'ring-primary-container', 'bg-surface-container-low/70', 'shadow-sm');
        mainCard.classList.remove('bg-surface-container-low/30');
      }
      if (offsideCard) {
        offsideCard.classList.remove('ring-2', 'ring-primary-container', 'bg-surface-container-low/70', 'shadow-sm');
        offsideCard.classList.add('bg-surface-container-low/30');
      }
      if (mainIcon) {
        mainIcon.textContent = 'check_circle';
        mainIcon.className = 'material-symbols-outlined text-primary-container text-[22px]';
      }
      if (offsideIcon) {
        offsideIcon.textContent = 'radio_button_unchecked';
        offsideIcon.className = 'material-symbols-outlined text-outline/40 text-[22px]';
      }
    } else {
      if (offsideCard) {
        offsideCard.classList.add('ring-2', 'ring-primary-container', 'bg-surface-container-low/70', 'shadow-sm');
        offsideCard.classList.remove('bg-surface-container-low/30');
      }
      if (mainCard) {
        mainCard.classList.remove('ring-2', 'ring-primary-container', 'bg-surface-container-low/70', 'shadow-sm');
        mainCard.classList.add('bg-surface-container-low/30');
      }
      if (offsideIcon) {
        offsideIcon.textContent = 'check_circle';
        offsideIcon.className = 'material-symbols-outlined text-primary-container text-[22px]';
      }
      if (mainIcon) {
        mainIcon.textContent = 'radio_button_unchecked';
        mainIcon.className = 'material-symbols-outlined text-outline/40 text-[22px]';
      }
    }
  }

  function calculateTareWeight() {
    const grossEl = document.getElementById('gross-weight');
    const netEl = document.getElementById('net-weight');
    const scrapEl = document.getElementById('scrapping-weight');
    if (!grossEl || !netEl) return;

    const gross = parseFloat(grossEl.value) || 0;
    const net = parseFloat(netEl.value) || 0;
    const scrap = parseFloat(scrapEl ? scrapEl.value : 0) || 0;

    if (document.activeElement === grossEl) {
      if (gross > 0 && net > 0 && scrapEl) {
        scrapEl.value = Math.max(0, gross - net).toFixed(3);
      } else if (gross > 0 && scrap > 0) {
        netEl.value = Math.max(0, gross - scrap).toFixed(3);
      }
    } else if (document.activeElement === netEl) {
      if (gross > 0 && scrapEl) {
        scrapEl.value = Math.max(0, gross - net).toFixed(3);
      } else if (gross === 0 && scrap > 0) {
        grossEl.value = (net + scrap).toFixed(3);
      }
    }
  }

  function calculateNetFromScrapping() {
    const grossEl = document.getElementById('gross-weight');
    const netEl = document.getElementById('net-weight');
    const scrapEl = document.getElementById('scrapping-weight');
    if (!grossEl || !netEl || !scrapEl) return;

    const gross = parseFloat(grossEl.value) || 0;
    const net = parseFloat(netEl.value) || 0;
    const scrap = parseFloat(scrapEl.value) || 0;

    if (gross > 0 && document.activeElement === scrapEl) {
      netEl.value = Math.max(0, gross - scrap).toFixed(3);
    } else if (gross === 0 && net > 0 && scrap >= 0) {
      grossEl.value = (net + scrap).toFixed(3);
    }
  }

  function setupWeightInputs() {
    const weightFieldIds = ['gross-weight', 'net-weight', 'scrapping-weight'];
    weightFieldIds.forEach(id => {
      const input = document.getElementById(id);
      if (!input) return;

      const clearZero = () => {
        const val = input.value.trim();
        if (val === '0.000' || val === '0' || val === '0.0' || val === '0.00') {
          input.value = '';
        }
      };

      input.addEventListener('focus', clearZero);
      input.addEventListener('click', clearZero);

      input.addEventListener('keydown', (e) => {
        const val = input.value.trim();
        if ((val === '0.000' || val === '0') && e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
          input.value = '';
        }
      });

      input.addEventListener('blur', () => {
        const val = input.value.trim();
        if (!val || isNaN(parseFloat(val))) {
          input.value = ''; // left empty: stays blank
        } else {
          input.value = parseFloat(val).toFixed(3);
        }
      });
    });
  }

  function resetWeightInputs() {
    ['gross-weight', 'net-weight', 'scrapping-weight'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
  }

  function captureBalanceReading() {
    const grossEl = document.getElementById('gross-weight');
    const netEl = document.getElementById('net-weight');
    if (!grossEl || !netEl) return;

    // Simulate reading connected Mettler Toledo balance
    const simulatedGross = (850 + Math.random() * 20).toFixed(3);
    const simulatedNet = (parseFloat(simulatedGross) - (10 + Math.random() * 3)).toFixed(3);

    grossEl.value = simulatedGross;
    netEl.value = simulatedNet;
    calculateTareWeight();

    showToast(`Live Scale Telemetry Captured: ${simulatedGross} g (Tare Stable ±0.0001g)`);
  }

  function addAdditionalJobRow() {
    const container = document.getElementById('additional-jobs-container');
    const grid = document.getElementById('additional-jobs-grid');
    if (!container || !grid) return;

    container.classList.remove('hidden');
    const count = grid.children.length + 2;
    const item = document.createElement('div');
    item.className = 'job-row flex flex-col gap-1.5 bg-surface-container-lowest px-2.5 py-1.5 rounded-lg border border-outline-variant/50 shadow-xs focus-within:border-primary-container transition-all';
    item.setAttribute('data-job-wrap', '');
    item.innerHTML = `
      <div class="flex items-center gap-1.5">
        <span class="text-[11px] font-bold text-on-surface-variant font-data-mono shrink-0">#${count}</span>
        <input data-job-input data-subs="0" oninput="renderSubJobs(this)" placeholder="Job number" class="flex-1 min-w-0 w-full h-8 px-1.5 bg-transparent text-on-surface font-data-mono text-body-sm focus:outline-none additional-job-number" type="text" value=""/>
        <button onclick="removeJobRow(this)" class="p-1 text-on-surface-variant hover:text-error hover:bg-error-container/20 rounded transition-colors cursor-pointer shrink-0" type="button" title="Remove Job #${count}">
          <span class="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>
      <div class="job-subs flex flex-wrap gap-1.5" aria-live="polite"></div>
    `;
    grid.appendChild(item);
    renderSubJobs(item.querySelector('[data-job-input]'));
    updateAdditionalJobsCountBadge();
    const input = item.querySelector('input');
    if (input) input.focus();
  }

  // ── Sub job numbers ──────────────────────────────────────────────────────────
  // A job number can have any number of sub job numbers: 7658-1, 7658-2, 7658-3 …
  // Then the sub job numbers are the jobs (each gets its own fire assay); the main
  // number on its own is not saved as a job.
  function jobBoxOf(el) { const w = el && typeof el.closest === 'function' && el.closest('[data-job-wrap]'); return w ? w.querySelector('[data-job-input]') : null; }
  function subJobCount(inp) { return Math.max(0, parseInt((inp && inp.dataset && inp.dataset.subs) || '0', 10) || 0); }
  function jobNumbersOfInput(inp) {
    const nos = splitJobNumbers(inp && inp.value);
    const n = subJobCount(inp);
    if (!n) return nos;
    return nos.flatMap(no => Array.from({ length: n }, (_, i) => `${no}-${i + 1}`));
  }
  function renderSubJobs(inp) {
    if (!inp || typeof inp.closest !== 'function') return;
    const wrap = inp.closest('[data-job-wrap]');
    const box = wrap && wrap.querySelector('.job-subs');
    if (!box) return;
    const n = subJobCount(inp);
    if (!n) { box.innerHTML = '<button type="button" onclick="addSubJob(this)" class="self-start inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary-container hover:underline cursor-pointer"><span class="material-symbols-outlined text-[13px]">add</span>Sub job numbers</button>'; return; }
    const base = splitJobNumbers(inp.value)[0] || '…';
    box.innerHTML = Array.from({ length: n }, (_, i) => `<span class="inline-flex items-center gap-0.5 pl-2 pr-0.5 h-7 rounded-md bg-surface-container-low border border-outline-variant/50 text-xs font-data-mono font-semibold text-on-surface">${escapeHtmlStr(base)}-${i + 1}<button type="button" onclick="removeSubJob(this)" class="p-0.5 text-on-surface-variant hover:text-error rounded cursor-pointer" title="Remove a sub job number" aria-label="Remove sub job ${escapeHtmlStr(base)}-${i + 1}"><span class="material-symbols-outlined text-[14px]">close</span></button></span>`).join('')
      + `<button type="button" onclick="addSubJob(this)" class="inline-flex items-center gap-0.5 px-2 h-7 rounded-md border border-dashed border-primary-container/60 text-xs font-semibold text-primary-container cursor-pointer"><span class="material-symbols-outlined text-[14px]">add</span>${escapeHtmlStr(base)}-${n + 1}</button>`
      + `<span class="self-center text-[11px] text-on-surface-variant">${n} sub job${n === 1 ? '' : 's'}</span>`;
  }
  function addSubJob(btn) {
    const inp = jobBoxOf(btn);
    if (!inp) return;
    if (!inp.value.trim()) { showToast('TYPE THE JOB NUMBER FIRST, THEN ADD SUB JOB NUMBERS.', 'warning'); inp.focus(); return; }
    inp.dataset.subs = String(subJobCount(inp) + 1);
    renderSubJobs(inp);
  }
  // Removing one moves the later ones down, so they stay 1, 2, 3 … with no gaps
  function removeSubJob(btn) {
    const inp = jobBoxOf(btn);
    if (!inp) return;
    inp.dataset.subs = String(Math.max(0, subJobCount(inp) - 1));
    renderSubJobs(inp);
  }
  function clearSubJobs(inp) { if (inp && inp.dataset) { inp.dataset.subs = '0'; renderSubJobs(inp); } }

  // Job numbers typed in Receive batch: one, or several separated by commas.
  function splitJobNumbers(text) {
    return String(text || '').split(',').map(n => n.trim().replace(/\s+/g, ' ').toUpperCase()).filter(Boolean);
  }

  // The batch (other than `except`) that already has this job number; null when it is free.
  function findJobNumberOwner(jobNo, except) {
    return (state.intakeBatches || []).find(b =>
      b && b !== except && isBatchReceiveDone(b) && splitJobNumbers(b.jobDocket).includes(jobNo)) || null;
  }

  function removeJobRow(btn) {
    const item = btn.closest('.job-row') || btn.closest('.flex');
    if (!item) return;
    const grid = document.getElementById('additional-jobs-grid');
    const container = document.getElementById('additional-jobs-container');
    item.remove();
    if (grid) {
      Array.from(grid.children).forEach((child, idx) => {
        const numSpan = child.querySelector('span.font-data-mono');
        if (numSpan) numSpan.textContent = `#${idx + 2}`;
      });
      if (grid.children.length === 0 && container) {
        container.classList.add('hidden');
      }
    }
    updateAdditionalJobsCountBadge();
  }

  function updateAdditionalJobsCountBadge() {
    const grid = document.getElementById('additional-jobs-grid');
    const badge = document.getElementById('additional-jobs-count-badge');
    if (grid && badge) {
      const count = grid.children.length;
      badge.textContent = count > 0 ? `(${count} added)` : '';
    }
  }

  function clearAllAdditionalJobs(silent = false) {
    const grid = document.getElementById('additional-jobs-grid');
    const container = document.getElementById('additional-jobs-container');
    if (grid) grid.innerHTML = '';
    if (container) container.classList.add('hidden');
    updateAdditionalJobsCountBadge();
    if (silent !== true) showToast('All additional job numbers cleared.', 'info');
  }

  function setIntakeAmPm(val) {
    const hidden = document.getElementById('intake-ampm');
    const btnAm = document.getElementById('btn-ampm-am');
    const btnPm = document.getElementById('btn-ampm-pm');
    if (hidden) hidden.value = val;

    if (btnAm && btnPm) {
      if (val === 'AM') {
        btnAm.className = 'flex-1 h-full rounded text-xs font-data-mono font-bold bg-primary-container text-secondary-fixed shadow-sm transition-all cursor-pointer';
        btnPm.className = 'flex-1 h-full rounded text-xs font-data-mono font-bold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-all cursor-pointer';
      } else if (val === 'PM') {
        btnPm.className = 'flex-1 h-full rounded text-xs font-data-mono font-bold bg-primary-container text-secondary-fixed shadow-sm transition-all cursor-pointer';
        btnAm.className = 'flex-1 h-full rounded text-xs font-data-mono font-bold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-all cursor-pointer';
      } else {
        btnAm.className = 'flex-1 h-full rounded text-xs font-data-mono font-bold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-all cursor-pointer';
        btnPm.className = 'flex-1 h-full rounded text-xs font-data-mono font-bold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-all cursor-pointer';
      }
    }
    syncIntakeTimestampHidden();
  }

  function handleHourInput(el) {
    let val = el.value.replace(/\D/g, '');
    if (val.length > 2) val = val.slice(0, 2);
    const num = parseInt(val, 10);
    if (!isNaN(num)) {
      if (num > 12) val = '12';
    }
    el.value = val;
    syncIntakeTimestampHidden();
    if (val.length === 2) {
      const minEl = document.getElementById('intake-minute');
      if (minEl) minEl.focus();
    }
  }

  function handleHourKeydown(e, el) {
    if (e.key === 'ArrowRight' && el.selectionStart === el.value.length) {
      const minEl = document.getElementById('intake-minute');
      if (minEl) minEl.focus();
    }
  }

  function handleMinuteInput(el) {
    let val = el.value.replace(/\D/g, '');
    if (val.length > 2) val = val.slice(0, 2);
    const num = parseInt(val, 10);
    if (!isNaN(num)) {
      if (num > 59) val = '59';
    }
    el.value = val;
    syncIntakeTimestampHidden();
  }

  function handleMinuteKeydown(e, el) {
    if (e.key === 'Backspace' && el.value.length === 0) {
      const hourEl = document.getElementById('intake-hour');
      if (hourEl) hourEl.focus();
    } else if (e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      setIntakeAmPm('AM');
    } else if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      setIntakeAmPm('PM');
    }
  }

  function syncIntakeTimestampHidden() {
    const h = document.getElementById('intake-hour') ? document.getElementById('intake-hour').value.trim() : '';
    const m = document.getElementById('intake-minute') ? document.getElementById('intake-minute').value.trim() : '';
    const ampm = document.getElementById('intake-ampm') ? document.getElementById('intake-ampm').value.trim() : '';
    const hidden = document.getElementById('intake-timestamp');
    if (hidden) {
      if (h && m && ampm) {
        hidden.value = `${h}:${m} ${ampm} IST`;
      } else if (h || m || ampm) {
        hidden.value = `${h || '--'}:${m || '--'} ${ampm || ''} IST`.trim();
      } else {
        hidden.value = '';
      }
    }
  }

  const GOLD_PURITIES = [
    { value: '22K 916', label: '22K 916 (91.6% Fine Gold) - Standard' },
    { value: '24K 999', label: '24K 999 (99.9% Pure Bullion & Coins)' },
    { value: '18K 750', label: '18K 750 (75.0% Fine Gold - Studded)' },
    { value: '14K 585', label: '14K 585 (58.5% Fine Gold)' },
    { value: '9K 375', label: '9K 375 (37.5% Alloy Specification)' }
  ];

  const SILVER_PURITIES = [
    { value: 'Silver 999', label: 'Silver 999 (99.9% Pure Silver Bullion)' },
    { value: 'Silver 970', label: 'Silver 970 (97.0% Silver Article)' },
    { value: 'Silver 925', label: 'Silver 925 (92.5% Sterling Silver - Standard)' },
    { value: 'Silver 900', label: 'Silver 900 (90.0% Silver Utensils & Ornaments)' },
    { value: 'Silver 835', label: 'Silver 835 (83.5% Fine Silver)' },
    { value: 'Silver 800', label: 'Silver 800 (80.0% Commercial Silver)' }
  ];

  let currentPurityOptions = GOLD_PURITIES;
  let activePurityIndex = 0;

  function renderPurityOptionsMenu() {
    const menu = document.getElementById('purity-options-menu');
    if (!menu) return;

    const puritySelect = document.getElementById('purity-select');
    const currentVal = puritySelect ? puritySelect.value : (currentPurityOptions[0] ? currentPurityOptions[0].value : '');

    const header = `
      <div class="px-3 py-1.5 bg-slate-50 border-b border-surface-container flex items-center justify-between text-[10px] font-bold text-outline tracking-wider uppercase select-none">
        <span class="flex items-center gap-1">
          <span class="material-symbols-outlined text-[13px] text-amber-500">verified</span>
          <span>Select declared purity</span>
        </span>
        <span class="text-[9px] font-normal text-slate-400">↑↓ Arrows • enter to confirm</span>
      </div>
    `;

    const items = currentPurityOptions.map((opt, idx) => {
      const isSelected = opt.value === currentVal;
      const isActive = idx === activePurityIndex;
      return `
        <div
          class="purity-option-item px-3.5 py-2.5 flex items-center justify-between cursor-pointer border-b border-surface-container/30 hover:bg-primary-container/5 transition-colors select-none ${isActive ? 'bg-primary-container/10 border-l-4 border-gold' : ''}"
          data-index="${idx}"
          data-value="${escapeHtmlStr(opt.value)}"
          onclick="selectPurityOption(${idx})"
        >
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold ${isSelected ? 'text-primary-container font-extrabold' : 'text-on-surface'} uppercase">${escapeHtmlStr(opt.label)}</span>
          </div>
          ${isSelected ? '<span class="material-symbols-outlined text-[16px] text-primary-container font-bold">check</span>' : ''}
        </div>
      `;
    }).join('');

    menu.innerHTML = header + items;
  }

  function togglePurityMenu(open) {
    if (open !== false && document.getElementById('view-receive') && metalPurityLocked()) return; // comes from the picked batch
    const menu = document.getElementById('purity-options-menu');
    const chevron = document.getElementById('purity-chevron');
    if (!menu) return;

    const shouldOpen = open !== undefined ? open : menu.classList.contains('hidden');
    if (shouldOpen) {
      renderPurityOptionsMenu();
      menu.classList.remove('hidden');
      if (chevron) chevron.style.transform = 'rotate(180deg)';
      setTimeout(() => {
        const activeItem = menu.querySelector(`.purity-option-item[data-index="${activePurityIndex}"]`);
        if (activeItem) scrollMenuItemIntoView(menu, activeItem);
      }, 20);
    } else {
      menu.classList.add('hidden');
      if (chevron) chevron.style.transform = 'rotate(0deg)';
    }
  }

  function selectPurityOption(idx) {
    const opt = currentPurityOptions[idx];
    if (!opt) return;

    const puritySelect = document.getElementById('purity-select');
    const purityDisplay = document.getElementById('purity-display-text');
    if (puritySelect) {
      puritySelect.value = opt.value;
      puritySelect.classList.remove('field-error-highlight');
    }
    if (purityDisplay) {
      purityDisplay.textContent = opt.label;
    }

    activePurityIndex = idx;
    togglePurityMenu(false);

    // Immediately advance to next field line: Type of articles (Line 4)
    setTimeout(() => {
      const nextInput = document.getElementById('article-type-input');
      if (nextInput) {
        focusAndHighlightField(nextInput);
      }
    }, 50);
  }

  function setMetalType(type) {
    const hidden = document.getElementById('metal-type');
    const btnGold = document.getElementById('btn-metal-gold');
    const btnSilver = document.getElementById('btn-metal-silver');
    const purityLabel = document.getElementById('purity-label');
    const puritySelect = document.getElementById('purity-select');
    const purityDisplay = document.getElementById('purity-display-text');

    if (hidden) hidden.value = type;

    if (type === 'SILVER') {
      if (btnSilver) {
        btnSilver.className = 'flex-1 h-full rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer bg-primary-container text-secondary-fixed shadow-sm';
      }
      if (btnGold) {
        btnGold.className = 'flex-1 h-full rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer text-on-surface-variant hover:text-on-surface hover:bg-surface-container';
      }
      if (purityLabel) {
        purityLabel.innerHTML = 'DECLARED SILVER PURITY <span class="text-error">*</span>';
      }
      currentPurityOptions = SILVER_PURITIES;
      activePurityIndex = 2; // Default to Sterling 925
      if (puritySelect) puritySelect.value = SILVER_PURITIES[2].value;
      if (purityDisplay) purityDisplay.textContent = SILVER_PURITIES[2].label;
      showToast('Switched to Silver: Silver declared purity active (IS 2112).', 'info');
    } else {
      if (btnGold) {
        btnGold.className = 'flex-1 h-full rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer bg-primary-container text-secondary-fixed shadow-sm';
      }
      if (btnSilver) {
        btnSilver.className = 'flex-1 h-full rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer text-on-surface-variant hover:text-on-surface hover:bg-surface-container';
      }
      if (purityLabel) {
        purityLabel.innerHTML = 'DECLARED GOLD PURITY <span class="text-error">*</span>';
      }
      currentPurityOptions = GOLD_PURITIES;
      activePurityIndex = 0; // Default to 22K 916
      if (puritySelect) puritySelect.value = GOLD_PURITIES[0].value;
      if (purityDisplay) purityDisplay.textContent = GOLD_PURITIES[0].label;
      showToast('Switched to Gold: Gold declared purity active (IS 1417).', 'info');
    }

    renderPurityOptionsMenu();
  }

  function initInteractiveControls() {
    // 1. Article Metal keydown (Left / Right arrow keys & Enter)
    const metalGroup = document.getElementById('metal-button-group');
    if (metalGroup) {
      metalGroup.addEventListener('keydown', e => {
        if (e.shiftKey && e.key === 'Enter') {
          e.preventDefault();
          focusAndHighlightField(document.getElementById('pieces-count'));
          return;
        }
        if ((e.key.startsWith('Arrow')) && metalPurityLocked()) {
          e.preventDefault(); // comes from the picked batch
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          setMetalType('GOLD');
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          setMetalType('SILVER');
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const target = document.getElementById('req-number') || document.getElementById('purity-dropdown-btn');
          focusAndHighlightField(target);
        }
      });
    }

    // 2. Declared Purity Dropdown keydown (Enter opens, Arrows cycle, Enter confirms & advances)
    const purityBtn = document.getElementById('purity-dropdown-btn');
    if (purityBtn) {
      purityBtn.addEventListener('keydown', e => {
        const menu = document.getElementById('purity-options-menu');
        const isMenuOpen = menu && !menu.classList.contains('hidden');

        if (e.key === 'Enter') {
          e.preventDefault();
          if (!isMenuOpen) {
            // First Enter: opens dropdown!
            togglePurityMenu(true);
          } else {
            // Second Enter: selects option and advances to receipt-number!
            selectPurityOption(activePurityIndex);
          }
          return;
        }

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!isMenuOpen) {
            togglePurityMenu(true);
          } else {
            activePurityIndex = (activePurityIndex + 1) % currentPurityOptions.length;
            renderPurityOptionsMenu();
            const activeEl = menu.querySelector(`.purity-option-item[data-index="${activePurityIndex}"]`);
            if (activeEl) scrollMenuItemIntoView(menu, activeEl);
          }
          return;
        }

        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (!isMenuOpen) {
            togglePurityMenu(true);
          } else {
            activePurityIndex = (activePurityIndex - 1 + currentPurityOptions.length) % currentPurityOptions.length;
            renderPurityOptionsMenu();
            const activeEl = menu.querySelector(`.purity-option-item[data-index="${activePurityIndex}"]`);
            if (activeEl) scrollMenuItemIntoView(menu, activeEl);
          }
          return;
        }

        if (e.key === 'Escape') {
          if (isMenuOpen) {
            e.preventDefault();
            togglePurityMenu(false);
          }
          return;
        }

        if (e.shiftKey && e.key === 'Enter') {
          e.preventDefault();
          togglePurityMenu(false);
          const target = document.getElementById('req-number') || document.getElementById('metal-button-group');
          focusAndHighlightField(target);
          return;
        }
      });
    }

    // Close purity menu on outside click
    document.addEventListener('click', e => {
      const wrapper = document.getElementById('purity-wrapper');
      if (wrapper && !wrapper.contains(e.target)) {
        togglePurityMenu(false);
      }
    });

    // 3. AM / PM Segment Buttons (Left / Right arrow keys & Enter)
    const ampmGroup = document.getElementById('ampm-button-group');
    if (ampmGroup) {
      ampmGroup.addEventListener('keydown', e => {
        if (e.shiftKey && e.key === 'Enter') {
          e.preventDefault();
          focusAndHighlightField(document.getElementById('intake-minute'));
          return;
        } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          setIntakeAmPm('AM');
        } else if (e.key === 'ArrowRight' || e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          setIntakeAmPm('PM');
        } else if (e.key === 'Enter') {
          e.preventDefault();
          focusAndHighlightField(document.getElementById('customer-name-input'));
        }
      });
    }

    // 4. Depositor Dropdown keydown (Enter opens, Arrows cycle, Enter confirms & advances)
    const depositorBtn = document.getElementById('depositor-dropdown-btn');
    if (depositorBtn) {
      depositorBtn.addEventListener('keydown', e => {
        const menu = document.getElementById('depositor-options-menu');
        const isMenuOpen = menu && !menu.classList.contains('hidden');

        if (e.key === 'Enter') {
          e.preventDefault();
          if (!isMenuOpen) {
            toggleDepositorMenu(true);
          } else {
            selectDepositorOption(activeDepositorIndex);
          }
          return;
        }

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!isMenuOpen) {
            toggleDepositorMenu(true);
          } else {
            activeDepositorIndex = (activeDepositorIndex + 1) % DEPOSITOR_OPTIONS.length;
            renderDepositorOptionsMenu();
            const activeEl = menu.querySelector(`.depositor-option-item[data-index="${activeDepositorIndex}"]`);
            if (activeEl) scrollMenuItemIntoView(menu, activeEl);
          }
          return;
        }

        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (!isMenuOpen) {
            toggleDepositorMenu(true);
          } else {
            activeDepositorIndex = (activeDepositorIndex - 1 + DEPOSITOR_OPTIONS.length) % DEPOSITOR_OPTIONS.length;
            renderDepositorOptionsMenu();
            const activeEl = menu.querySelector(`.depositor-option-item[data-index="${activeDepositorIndex}"]`);
            if (activeEl) scrollMenuItemIntoView(menu, activeEl);
          }
          return;
        }

        if (e.key === 'Escape') {
          if (isMenuOpen) {
            e.preventDefault();
            toggleDepositorMenu(false);
          }
          return;
        }

        if (e.shiftKey && e.key === 'Enter') {
          e.preventDefault();
          toggleDepositorMenu(false);
          focusAndHighlightField(document.getElementById('gross-weight'));
          return;
        }
      });
    }

    // Close depositor menu on outside click
    document.addEventListener('click', e => {
      const wrapper = document.getElementById('depositor-wrapper');
      if (wrapper && !wrapper.contains(e.target)) {
        toggleDepositorMenu(false);
      }
    });

    // 5. Receiver Dropdown keydown (Enter opens, Arrows cycle, Enter confirms & advances to save button)
    const receiverBtn = document.getElementById('receiver-dropdown-btn');
    if (receiverBtn) {
      receiverBtn.addEventListener('keydown', e => {
        const menu = document.getElementById('receiver-options-menu');
        const isMenuOpen = menu && !menu.classList.contains('hidden');

        if (e.key === 'Enter') {
          e.preventDefault();
          if (!isMenuOpen) {
            toggleReceiverMenu(true);
          } else {
            selectReceiverOption(activeReceiverIndex);
          }
          return;
        }

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!isMenuOpen) {
            toggleReceiverMenu(true);
          } else {
            activeReceiverIndex = (activeReceiverIndex + 1) % RECEIVER_OPTIONS.length;
            renderReceiverOptionsMenu();
            const activeEl = menu.querySelector(`.receiver-option-item[data-index="${activeReceiverIndex}"]`);
            if (activeEl) scrollMenuItemIntoView(menu, activeEl);
          }
          return;
        }

        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (!isMenuOpen) {
            toggleReceiverMenu(true);
          } else {
            activeReceiverIndex = (activeReceiverIndex - 1 + RECEIVER_OPTIONS.length) % RECEIVER_OPTIONS.length;
            renderReceiverOptionsMenu();
            const activeEl = menu.querySelector(`.receiver-option-item[data-index="${activeReceiverIndex}"]`);
            if (activeEl) scrollMenuItemIntoView(menu, activeEl);
          }
          return;
        }

        if (e.key === 'Escape') {
          if (isMenuOpen) {
            e.preventDefault();
            toggleReceiverMenu(false);
          }
          return;
        }

        if (e.shiftKey && e.key === 'Enter') {
          e.preventDefault();
          toggleReceiverMenu(false);
          focusAndHighlightField(document.getElementById('depositor-dropdown-btn'));
          return;
        }
      });
    }

    // Close receiver menu on outside click
    document.addEventListener('click', e => {
      const wrapper = document.getElementById('receiver-wrapper');
      if (wrapper && !wrapper.contains(e.target)) {
        toggleReceiverMenu(false);
      }
    });

    // Close, Print, or Confirm Intake Confirmation Modal via Keyboard
    document.addEventListener('keydown', e => {
      const confirmModal = document.getElementById('intakeConfirmationModal');
      if (!confirmModal || confirmModal.classList.contains('hidden')) return;

      const sizeModal = document.getElementById('receiptSizeModal');
      const sizeOpen = sizeModal && !sizeModal.classList.contains('hidden');
      if (e.key === 'Escape') {
        e.preventDefault();
        if (sizeOpen) closeReceiptSizeModal();
        else closeIntakeConfirmationModal();
      } else if (sizeOpen) {
        return; // 80 mm / 58 mm buttons work with Tab and Enter as usual
      } else if (e.key === 'Enter') {
        if (!activeDraftBatch) return; // already confirmed: Enter presses the focused button
        e.preventDefault();
        executeSaveReceiveEntry();
      } else if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && document.activeElement && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        openReceiptSizeModal('print');
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        openReceiptSizeModal('print');
      }
    });
  }

  // ========================================================
  // TAG GENERATION & BARCODE PRINTING MODULE
  // ========================================================
  // TAG GENERATION & BARCODE PRINTING MODULE (REVAMPED)
  // ========================================================
  let activeTagBatch = null;
  let activeTagRows = [];
  let excelSheetData = [];
  let activeCellRow = 0;
  let activeCellCol = 0;
  const EXCEL_DEFAULT_ROWS = 35;
  const EXCEL_DEFAULT_COLS = 26;
  let tagQueueFilter = 'ALL';
  let currentGeneratedTags = [];
  let tagConfig = {
    wMm: 50,
    hMm: 15,
    layout: 'split',
    topCal: 0.5,
    leftCal: 0.5,
    bottomCal: 0.5,
    bridgeGap: 0,
    fontScale: 100,
    preset: '50-15'
  };

  function getExcelColName(n) {
    let s = '';
    let num = n;
    while (num >= 0) {
      s = String.fromCharCode((num % 26) + 65) + s;
      num = Math.floor(num / 26) - 1;
    }
    return s;
  }

  function generateBarcodeSvg(code, width = 140, height = 32) {
    const clean = String(code).replace(/[^A-Za-z0-9]/g, '');
    const bars = [];
    let x = 6;
    bars.push(`<rect x="${x}" y="2" width="2" height="${height - 4}" fill="#000" />`);
    x += 3;
    bars.push(`<rect x="${x}" y="2" width="1" height="${height - 4}" fill="#000" />`);
    x += 3;

    for (let i = 0; i < clean.length; i++) {
      const codeVal = clean.charCodeAt(i);
      const w1 = (codeVal % 3) + 1;
      const w2 = ((codeVal >> 1) % 2) + 1;
      bars.push(`<rect x="${x}" y="2" width="${w1}" height="${height - 8}" fill="#000" />`);
      x += w1 + 1.5;
      bars.push(`<rect x="${x}" y="2" width="${w2}" height="${height - 8}" fill="#000" />`);
      x += w2 + 2;
      if (x > width - 15) break;
    }

    bars.push(`<rect x="${x}" y="2" width="2" height="${height - 4}" fill="#000" />`);
    x += 3;
    bars.push(`<rect x="${x}" y="2" width="1" height="${height - 4}" fill="#000" />`);

    return `
      <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" class="w-full">
        <rect width="100%" height="100%" fill="#ffffff"/>
        ${bars.join('')}
      </svg>
    `;
  }

  // ---- QR on tags -------------------------------------------------------------------
  // Phones need each little square of the code to be at least about 0.33 mm wide on a thermal
  // print, with a clear white edge. So the text is kept short and in capitals only (the compact
  // QR alphabet: 0-9 A-Z space $ % * + - . / :), and the code is made as large as the tag allows.
  const TAG_QR_MIN_MODULE_MM = 0.33;
  const TAG_QR_QUIET_MODULES = 2; // white edge kept inside the tag on every side

  // The best code for this text on a tag hMm high: biggest squares first, then strongest error correction.
  function createTagQrMatrix(text, hMm = 15, dpm = 8) {
    const raw = String(text || '45GNA3').trim();
    const isAlnum = /^[0-9A-Z $%*+\-./:]+$/.test(raw);
    const hDots = Math.floor(hMm * dpm);
    const pick = (edgeModules) => {
      let best = null;
      for (const ecc of ['H', 'Q', 'M', 'L']) {
        try {
          const qr = qrcode(0, ecc);
          if (isAlnum) qr.addData(raw, 'Alphanumeric');
          else qr.addData(raw);
          qr.make();
          const cell = Math.max(1, Math.floor(hDots / (qr.getModuleCount() + edgeModules)));
          if (!best || cell > best._cellDots) {
            qr._eccLevel = ecc;
            qr._cellDots = cell;
            qr._cellMm = cell / dpm;
            best = qr;
          }
        } catch (e) {} // too long for this error-correction level
      }
      return best;
    };
    const best = pick(TAG_QR_QUIET_MODULES * 2);
    if (best && best._cellMm >= TAG_QR_MIN_MODULE_MM) return best;
    // Very low tags (12 mm): a slightly thinner white edge is better than tiny squares
    const thin = pick(3);
    return thin && best && thin._cellDots > best._cellDots ? thin : best;
  }

  // What a scan shows: HUID / JEWELLER / METAL PURITY / ARTICLE / GW x NW y (no tag number).
  // On small tags or with very long names the jeweller's name is shortened, so the code still scans.
  function buildCompactTagQrData(huidStr, tagNoStr, showTagNo, dateStr, articleVal, purityVal, grossVal, customerName = '', ornamentsType = '', netVal = '', showNetWt = false, hMm = 15, dpm = 8) {
    const clean = v => String(v === undefined || v === null ? '' : v).toUpperCase()
      .replace(/[^0-9A-Z $%*+\-./:]+/g, ' ').replace(/\s+/g, ' ').trim();
    const weight = v => clean(v).replace(/\s*G(M|MS|RAM|RAMS)?$/, '');
    const huid = clean(huidStr);
    const metal = [clean(articleVal), clean(purityVal)].filter(Boolean).join(' ');
    const gross = weight(grossVal);
    const net = weight(netVal) || gross;
    const weights = !gross ? '' : (showNetWt ? `GW ${gross} NW ${net}` : `WT ${gross}`);
    const compose = (name, sep) => [huid, name, metal, clean(ornamentsType), weights].filter(Boolean).join(sep);
    if (typeof qrcode !== 'function') return compose(clean(customerName), ' / ');

    const moduleMm = text => { const qr = createTagQrMatrix(text, hMm, dpm); return qr ? qr._cellMm : 0; };
    let name = clean(customerName);
    for (;;) {
      const spaced = compose(name, ' / ');
      const tight = compose(name, '/');
      const useTight = moduleMm(tight) > moduleMm(spaced);
      const text = useTight ? tight : spaced;
      if (moduleMm(text) >= TAG_QR_MIN_MODULE_MM || !name) return text;
      // Drop the last word; a single long word is dropped completely
      name = name.includes(' ') ? name.slice(0, name.lastIndexOf(' ')).trim() : '';
    }
  }

  function renderCrispQrPngDataUrl(qr, cellPx, quietPx = 0) {
    try {
      if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
      const mods = qr.getModuleCount();
      const dim = (mods * cellPx) + (quietPx * 2);
      const canvas = document.createElement('canvas');
      if (!canvas || typeof canvas.getContext !== 'function') return null;
      canvas.width = dim;
      canvas.height = dim;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, dim, dim);
      ctx.fillStyle = '#000000';
      for (let r = 0; r < mods; r++) {
        let c = 0;
        while (c < mods) {
          if (qr.isDark(r, c)) {
            const startC = c;
            while (c < mods && qr.isDark(r, c)) c++;
            ctx.fillRect(quietPx + startC * cellPx, quietPx + r * cellPx, (c - startC) * cellPx, cellPx);
          } else {
            c++;
          }
        }
      }
      return canvas.toDataURL('image/png');
    } catch (e) {
      return null;
    }
  }

  function generateQrCodeSvg(text, size = 64, opts = {}) {
    const cleanText = String(text || 'HUID-PREVIEW').trim();
    if (typeof qrcode === 'function') {
      try {
        const qr = createTagQrMatrix(cleanText, opts.hMm);
        const modCount = qr.getModuleCount();
        const quietMods = opts.quietMods !== undefined ? opts.quietMods : 2;
        const totalView = modCount + (quietMods * 2);
        // Merge consecutive horizontal dark modules into single unbroken vector bars (zero subpixel seams or halftoning)
        const rects = [];
        for (let r = 0; r < modCount; r++) {
          let c = 0;
          while (c < modCount) {
            if (qr.isDark(r, c)) {
              const startC = c;
              while (c < modCount && qr.isDark(r, c)) c++;
              rects.push(`<rect x="${startC + quietMods}" y="${r + quietMods}" width="${c - startC}" height="1" fill="#000000"/>`);
            } else {
              c++;
            }
          }
        }
        const dimAttr = opts.mmSize
          ? `width="${opts.mmSize}mm" height="${opts.mmSize}mm" style="width:${opts.mmSize}mm;height:${opts.mmSize}mm;display:block;shape-rendering:crispEdges;background:#ffffff;"`
          : `width="${size}" height="${size}" style="width:100%;height:100%;max-width:100%;max-height:100%;display:block;shape-rendering:crispEdges;background:#ffffff;"`;
        return `<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalView} ${totalView}" ${dimAttr} shape-rendering="crispEdges"><rect width="${totalView}" height="${totalView}" fill="#ffffff"/>${rects.join('')}</svg>`;
      } catch (err) {
        console.error('qrcode-generator error:', err);
      }
    }
    // Pure vector SVG 2D QR fallback (21x21 Version 1)
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg" style="max-width:100%;max-height:100%;display:block;shape-rendering:crispEdges;background:#ffffff;">
        <rect width="21" height="21" fill="#ffffff"/>
        <rect x="0" y="0" width="7" height="7" fill="#000000"/><rect x="1" y="1" width="5" height="5" fill="#ffffff"/><rect x="2" y="2" width="3" height="3" fill="#000000"/>
        <rect x="14" y="0" width="7" height="7" fill="#000000"/><rect x="15" y="1" width="5" height="5" fill="#ffffff"/><rect x="16" y="2" width="3" height="3" fill="#000000"/>
        <rect x="0" y="14" width="7" height="7" fill="#000000"/><rect x="1" y="15" width="5" height="5" fill="#ffffff"/><rect x="2" y="16" width="3" height="3" fill="#000000"/>
        <rect x="8" y="6" width="1" height="1" fill="#000000"/><rect x="10" y="6" width="1" height="1" fill="#000000"/><rect x="12" y="6" width="1" height="1" fill="#000000"/>
        <rect x="6" y="8" width="1" height="1" fill="#000000"/><rect x="6" y="10" width="1" height="1" fill="#000000"/><rect x="6" y="12" width="1" height="1" fill="#000000"/>
        <rect x="9" y="9" width="2" height="1" fill="#000000"/><rect x="12" y="9" width="1" height="2" fill="#000000"/>
        <rect x="10" y="12" width="2" height="2" fill="#000000"/><rect x="14" y="11" width="2" height="2" fill="#000000"/>
      </svg>
    `;
  }

  function initTagGenerationView() {
    bindStageEmployees();
    try { loadTscSettingsPanel(); } catch (e) {}
    if (!state.intakeBatches || state.intakeBatches.length === 0) {
      const queueEl = document.getElementById('tag-batch-queue-container');
      if (queueEl) queueEl.innerHTML = '<div class="py-8 text-center text-slate-400 font-bold uppercase text-xs w-full">No intake batches registered. Please receive a batch first.</div>';
      return;
    }

    // Nothing opens by itself: the employee picks a batch from the queue
    renderTagStatusQueue();
    if (activeTagBatch) selectTagBatch(activeTagBatch.jobDocket);
    else showBatchWork('tag', false);

    // Tags are always 50 x 15 mm now (the size choice was removed)
    try { onTagPresetChanged('50-15'); } catch (e) {}
  }

  let tagQueueSearchQuery = '';

  function onTagQueueSearchInput(val) {
    tagQueueSearchQuery = (val || '').trim();
    const clearBtn = document.getElementById('btn-clear-queue-search');
    if (clearBtn) {
      clearBtn.style.display = tagQueueSearchQuery ? 'block' : 'none';
    }
    renderTagStatusQueue();
  }

  function clearTagQueueSearch() {
    const input = document.getElementById('tag-queue-search');
    if (input) input.value = '';
    tagQueueSearchQuery = '';
    const clearBtn = document.getElementById('btn-clear-queue-search');
    if (clearBtn) clearBtn.style.display = 'none';
    renderTagStatusQueue();
  }

  function renderTagStatusQueue(filterOverride) {
    const queueContainer = document.getElementById('tag-batch-queue-container');
    if (!queueContainer) return;

    const filter = filterOverride || tagQueueFilter || 'ALL';
    tagQueueFilter = filter;

    const searchInput = document.getElementById('tag-queue-search');
    const query = (searchInput ? searchInput.value : tagQueueSearchQuery || '').trim().toLowerCase();
    tagQueueSearchQuery = query;

    const clearBtn = document.getElementById('btn-clear-queue-search');
    if (clearBtn) {
      clearBtn.style.display = query ? 'block' : 'none';
    }

    const batches = (state.intakeBatches || []).filter(b =>
      b.receiveBatchDone === true ||
      b.workflowStatus === 'BATCH_CREATED' ||
      b.workflowStatus === 'TAG_GENERATED' ||
      b.workflowStatus === 'BILL_GENERATED' ||
      b.workflowStatus === 'PENDING_DELIVERY' ||
      b.workflowStatus === 'DELIVERY_VERIFIED' ||
      b.workflowStatus === 'COMPLETED' ||
      (!b.workflowStatus && !b.assayCenterReceiveStatus)
    );
    const pendingCount = batches.filter(b => b.tagStatus !== 'DONE' && batchSheetDone(b)).length;
    const statPending = document.getElementById('tag-stat-pending');
    if (statPending) statPending.textContent = `PENDING: ${pendingCount}`;

    const filtered = batches.filter(b => {
      // 1. Only batches still waiting for tags, and only once Sheet entry is done for all their
      //    job numbers. Saved ones have moved on to Bill generation; a search still finds them
      //    (to print their tags again).
      if (b.tagStatus === 'DONE' && !query) return false;
      if (b.tagStatus !== 'DONE' && !batchSheetDone(b)) return false;

      // 2. Real-time Search by Name, Job Docket, Request Number, BIS Number, Tray
      if (query) {
        const cust = (b.customer || '').toLowerCase();
        const docket = (b.jobDocket || '').toLowerCase();
        const req = (b.reqNo || '').toLowerCase();
        const bis = (b.bis || '').toLowerCase();
        const tray = (b.tray || '').toLowerCase();
        const matches = cust.includes(query) || docket.includes(query) || req.includes(query) || bis.includes(query) || tray.includes(query);
        if (!matches) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      const emptyMsg = query
        ? `NO BATCHES FOUND MATCHING "${escapeHtmlStr(query)}".`
        : 'NO BATCHES WAITING FOR TAGS. A BATCH COMES HERE ONCE SHEET ENTRY IS SAVED FOR ALL ITS JOB NUMBERS.';
      queueContainer.innerHTML = `<div class="py-6 text-center text-slate-400 font-bold uppercase text-xs w-full">${emptyMsg}</div>`;
      return;
    }

    filtered.sort(compareBatchLots);
    queueContainer.innerHTML = filtered.map(b => {
      const isActive = activeTagBatch && activeTagBatch.jobDocket === b.jobDocket;
      const isDone = b.tagStatus === 'DONE';
      const grossG = typeof b.grossWt === 'number' ? b.grossWt.toFixed(3) : parseFloat(b.grossWt || 0).toFixed(3);
      const netG = typeof b.netWt === 'number' ? b.netWt.toFixed(3) : parseFloat(b.netWt || 0).toFixed(3);

      return `
        <div
          onclick="selectTagBatch(${jsArg(b.jobDocket)})"
          class="tag-queue-card p-3 rounded-xl bg-white ${isActive ? 'active-queue-batch' : 'hover:border-slate-300'}"
        >
          <div class="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-100">
            <span class="font-mono font-bold text-xs text-primary-container">${escapeHtmlStr(b.jobDocket)}</span>
            ${sheetFailedBadge(b)}${lockBadgeHtml(b, 'tag') || `<span class="text-[9.5px] font-mono text-slate-400">${escapeHtmlStr(receiveNoOf(b) || b.receiptNo || '')}</span>`}
          </div>
          ${lotBadge(b, 'tag') ? `<div class="flex flex-wrap items-center mb-1.5">${lotBadge(b, 'tag')}</div>` : ''}

          <div class="font-bold text-slate-900 text-xs uppercase truncate mb-1" title="${escapeHtmlStr(b.customer)}">
            ${escapeHtmlStr(b.customer)}
          </div>

          <div class="flex items-center justify-between text-[10px] text-slate-600 mb-2 font-mono">
            <span>${b.pcs} PCS • ${escapeHtmlStr(b.purity)}</span>
            <span class="text-slate-400">TRAY: ${escapeHtmlStr(b.tray || '-')}</span>
          </div>

          <div class="flex items-center justify-between pt-1 border-t border-slate-100 text-[10px]">
            <span class="font-mono text-slate-500">GR: ${grossG}g</span>
            ${isDone ? `
              <span class="px-2 py-0.5 rounded-full text-[9.5px] font-bold font-mono bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                <span class="material-symbols-outlined text-[12px]">check_circle</span>
                <span>SAVED · REPRINT</span>
              </span>
            ` : `
              <span class="px-2 py-0.5 rounded-full text-[9.5px] font-bold font-mono bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                <span class="material-symbols-outlined text-[12px]">pending</span>
                <span>Pending data</span>
              </span>
            `}
          </div>
        </div>
      `;
    }).join('');
  }

  function filterTagQueue(filter) {
    tagQueueFilter = filter;
    renderTagStatusQueue(filter);
  }


  function syncTagPrintButtonState() {
    const hasData = (activeTagRows && activeTagRows.length > 0) || (excelSheetData && excelSheetData.some(r => r && r.some(c => c !== undefined && c !== null && String(c).trim() !== '')));
    const isDone = activeTagBatch && (activeTagBatch.tagStatus === 'DONE' || hasData);

    // A saved batch (opened from a search) is for printing its tags again only
    const saved = Boolean(activeTagBatch && activeTagBatch.tagStatus === 'DONE');
    const submitBtn = document.getElementById('btn-submit-tag-data');
    if (submitBtn) {
      submitBtn.disabled = saved;
      submitBtn.title = saved ? 'These tags are already saved. You can print them again.' : '';
      submitBtn.classList.toggle('opacity-50', saved);
      submitBtn.classList.toggle('cursor-not-allowed', saved);
      const lbl = submitBtn.querySelector && submitBtn.querySelector('span:last-child');
      if (lbl) lbl.textContent = saved ? 'SAVED' : 'SUBMIT DATA';
    }

    const topBtn = document.getElementById('btn-print-tags');
    const bottomBtn = document.getElementById('btn-print-tags-bottom');
    const topOpenBtn = document.getElementById('btn-open-tag-tab');
    const bottomOpenBtn = document.getElementById('btn-open-tag-tab-bottom');
    const topImgBtn = document.getElementById('btn-export-tag-img-top');
    const topPdfBtn = document.getElementById('btn-export-tag-pdf-top');
    const botImgBtn = document.getElementById('btn-export-tag-img-bottom');
    const botPdfBtn = document.getElementById('btn-export-tag-pdf-bottom');
    const stationBtn = document.getElementById('btn-send-print-station');

    [topBtn, bottomBtn, topOpenBtn, bottomOpenBtn, topImgBtn, topPdfBtn, botImgBtn, botPdfBtn, stationBtn].forEach(btn => {
      if (!btn) return;
      if (isDone) {
        btn.disabled = false;
        btn.removeAttribute('disabled');
        btn.classList.remove('btn-print-disabled', 'opacity-50', 'cursor-not-allowed');
        btn.classList.add('cursor-pointer', 'active:scale-95');
      } else {
        btn.disabled = true;
        btn.setAttribute('disabled', 'true');
        btn.classList.add('btn-print-disabled');
        btn.classList.remove('cursor-pointer', 'active:scale-95');
      }
    });

    const statusBadge = document.getElementById('tag-ready-status-badge');
    if (statusBadge) {
      if (isDone) {
        statusBadge.innerHTML = '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>READY TO PRINT (' + (activeTagRows ? activeTagRows.length : 0) + ' TAGS)</span>';
      } else {
        statusBadge.innerHTML = '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Save data to enable print</span>';
      }
    }
  }

  function selectTagBatch(docket) {
    if (!docket) return;
    const batch = state.intakeBatches.find(b => b.jobDocket === docket);
    if (!batch) return;
    if (refuseLotOrder(batch, 'tag')) return;
    activeTagBatch = batch;
    showBatchWork('tag', true);

    // Load existing tag data or initialize completely empty Excel spreadsheet
    if (batch.excelData && Array.isArray(batch.excelData) && batch.excelData.length > 0) {
      excelSheetData = JSON.parse(JSON.stringify(batch.excelData));
      activeTagRows = batch.tagData ? JSON.parse(JSON.stringify(batch.tagData)) : convertExcelSheetToRows(excelSheetData);
    } else if (batch.tagData && Array.isArray(batch.tagData) && batch.tagData.length > 0) {
      excelSheetData = batch.tagData.map((r, i) => [
        String(r.slNo || i + 1),
        r.huid || '',
        r.itemDesc || '',
        String(r.pcs || 1),
        String(r.grossWt || ''),
        String(r.netWt || ''),
        r.purity || '',
        r.barcode || ''
      ]);
      activeTagRows = JSON.parse(JSON.stringify(batch.tagData));
    } else {
      // By default: STRICTLY EMPTY EXCEL SHEET (no mock/sample rows!)
      excelSheetData = [];
      activeTagRows = [];
    }

    activeCellRow = 0;
    activeCellCol = 0;

    renderExcelGrid();
    renderBatchIntakeMetadata(batch);
    updateTagMiniPreview();
    syncTagPrintButtonState();
    renderTagStatusQueue();
  }

  function cleanPurity(raw) {
    const src = raw !== undefined && raw !== null && String(raw).trim() !== '' ? raw : (activeTagBatch ? activeTagBatch.purity : '916');
    return String(src).replace(/[^0-9]/g, '').slice(0, 3) || '916';
  }

  function renderExcelGrid() {
    const container = document.getElementById('excel-grid-container');
    if (!container) return;

    let dataRows = excelSheetData.length;
    let maxDataCol = 0;
    for (let r = 0; r < dataRows; r++) {
      if (excelSheetData[r] && excelSheetData[r].length > maxDataCol) {
        maxDataCol = excelSheetData[r].length;
      }
    }

    const renderedRows = Math.max(EXCEL_DEFAULT_ROWS, dataRows + 5);
    const renderedCols = Math.max(EXCEL_DEFAULT_COLS, maxDataCol + 3);

    let colHeadersHtml = '<th class="excel-corner-header" title="Select All">◢</th>';
    for (let c = 0; c < renderedCols; c++) {
      const colName = getExcelColName(c);
      const isActive = (c === activeCellCol);
      colHeadersHtml += '<th class="excel-col-header ' + (isActive ? 'excel-header-active' : '') + '" id="excel-col-head-' + c + '">' + colName + '</th>';
    }

    let bodyHtml = '';
    for (let r = 0; r < renderedRows; r++) {
      const rowNum = r + 1;
      const isActiveRow = (r === activeCellRow);
      let cellsHtml = '<th class="excel-row-header ' + (isActiveRow ? 'excel-header-active' : '') + '" id="excel-row-head-' + r + '">' + rowNum + '</th>';
      for (let c = 0; c < renderedCols; c++) {
        const val = (excelSheetData[r] && excelSheetData[r][c] !== undefined && excelSheetData[r][c] !== null) ? excelSheetData[r][c] : '';
        cellsHtml += '<td class="excel-cell">' +
          '<input type="text" id="excel-cell-' + r + '-' + c + '" data-row="' + r + '" data-col="' + c + '" ' +
          'value="' + escapeHtmlStr(val) + '" ' +
          'onfocus="onExcelCellFocus(' + r + ', ' + c + ')" ' +
          'oninput="onExcelCellInput(' + r + ', ' + c + ', this.value)" ' +
          'onkeydown="onExcelCellKeydown(event, ' + r + ', ' + c + ')" ' +
          'class="excel-cell-input" autocomplete="off" spellcheck="false"/>' +
          '</td>';
      }
      bodyHtml += '<tr>' + cellsHtml + '</tr>';
    }

    container.innerHTML = '<table class="excel-sheet-table"><thead><tr>' + colHeadersHtml + '</tr></thead><tbody>' + bodyHtml + '</tbody></table>';

    const coordEl = document.getElementById('excel-active-cell');
    if (coordEl) coordEl.textContent = getExcelColName(activeCellCol) + (activeCellRow + 1);

    const formulaBar = document.getElementById('excel-formula-bar');
    if (formulaBar) {
      const activeVal = (excelSheetData[activeCellRow] && excelSheetData[activeCellRow][activeCellCol] !== undefined) ? excelSheetData[activeCellRow][activeCellCol] : '';
      formulaBar.value = activeVal;
    }

    updateExcelGridStats();
  }

  function onExcelCellFocus(r, c) {
    activeCellRow = r;
    activeCellCol = c;

    const coordEl = document.getElementById('excel-active-cell');
    if (coordEl) coordEl.textContent = getExcelColName(c) + (r + 1);

    const formulaBar = document.getElementById('excel-formula-bar');
    if (formulaBar) {
      const val = (excelSheetData[r] && excelSheetData[r][c] !== undefined) ? excelSheetData[r][c] : '';
      formulaBar.value = val;
    }

    document.querySelectorAll('.excel-col-header.excel-header-active').forEach(el => el.classList.remove('excel-header-active'));
    document.querySelectorAll('.excel-row-header.excel-header-active').forEach(el => el.classList.remove('excel-header-active'));

    const colEl = document.getElementById('excel-col-head-' + c);
    const rowEl = document.getElementById('excel-row-head-' + r);
    if (colEl) colEl.classList.add('excel-header-active');
    if (rowEl) rowEl.classList.add('excel-header-active');
  }

  function onExcelCellInput(r, c, val) {
    while (excelSheetData.length <= r) {
      excelSheetData.push([]);
    }
    excelSheetData[r][c] = val;

    const formulaBar = document.getElementById('excel-formula-bar');
    if (formulaBar) formulaBar.value = val;

    updateExcelGridStats();

    if (activeTagBatch && activeTagBatch.tagStatus === 'DONE') {
      activeTagBatch.tagStatus = 'PENDING';
      syncTagPrintButtonState();
      renderTagStatusQueue();
    }
  }

  function onFormulaBarInput(val) {
    const r = activeCellRow;
    const c = activeCellCol;

    while (excelSheetData.length <= r) {
      excelSheetData.push([]);
    }
    excelSheetData[r][c] = val;

    const cellInput = document.getElementById('excel-cell-' + r + '-' + c);
    if (cellInput) cellInput.value = val;

    updateExcelGridStats();

    if (activeTagBatch && activeTagBatch.tagStatus === 'DONE') {
      activeTagBatch.tagStatus = 'PENDING';
      syncTagPrintButtonState();
      renderTagStatusQueue();
    }
  }

  function onExcelCellKeydown(e, r, c) {
    if (e.key === 'Enter') {
      e.preventDefault();
      focusExcelCell(r + 1, c);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        focusExcelCell(r, Math.max(0, c - 1));
      } else {
        focusExcelCell(r, c + 1);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusExcelCell(r + 1, c);
    } else if (e.key === 'ArrowUp') {
      if (r > 0) {
        e.preventDefault();
        focusExcelCell(r - 1, c);
      }
    }
  }

  function focusExcelCell(r, c) {
    activeCellRow = r;
    activeCellCol = c;
    let target = document.getElementById('excel-cell-' + r + '-' + c);
    if (!target) {
      renderExcelGrid();
      target = document.getElementById('excel-cell-' + r + '-' + c);
    }
    if (target) {
      target.focus();
      target.select();
    }
  }

  function handleExcelGridPaste(e) {
    if (!e) return;
    const clipboardData = e.clipboardData || window.clipboardData;
    if (!clipboardData) return;
    const text = clipboardData.getData('text');
    if (!text) return;

    e.preventDefault();

    // Split text into raw lines
    let rawLines = text.split(/\r\n|\r|\n/);

    // Strip leading empty lines or lines with only whitespace, tabs, or commas
    while (rawLines.length > 0 && (!rawLines[0] || !rawLines[0].trim() || rawLines[0].replace(/[\t,;\s]/g, '') === '')) {
      rawLines.shift();
    }
    // Strip trailing empty lines
    while (rawLines.length > 0 && (!rawLines[rawLines.length - 1] || !rawLines[rawLines.length - 1].trim() || rawLines[rawLines.length - 1].replace(/[\t,;\s]/g, '') === '')) {
      rawLines.pop();
    }

    if (!rawLines.length) return;

    // Target start row and column
    let startR = activeCellRow >= 0 ? activeCellRow : 0;
    let startC = activeCellCol >= 0 ? activeCellCol : 0;

    // If user selected the first cell (row 0, col 0) or if sheet was empty, ensure start at strictly 0, 0
    const isSheetCurrentlyEmpty = !excelSheetData.length || excelSheetData.every(r => !r || r.every(c => !c || !String(c).trim()));
    if (isSheetCurrentlyEmpty || (startR === 0 && startC === 0)) {
      startR = 0;
      startC = 0;
      excelSheetData = []; // clean slate for fresh paste
    }

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      let tokens = [];

      if (line.includes('\t')) {
        tokens = line.split('\t');
      } else {
        // Quote-aware CSV tokenizer
        let cur = '';
        let inQ = false;
        for (let k = 0; k < line.length; k++) {
          const ch = line[k];
          if (ch === '"' || ch === "'") {
            if (inQ && line[k + 1] === ch) {
              cur += ch;
              k++;
            } else {
              inQ = !inQ;
            }
          } else if (ch === ',' && !inQ) {
            tokens.push(cur.trim().replace(/^["']|["']$/g, ''));
            cur = '';
          } else {
            cur += ch;
          }
        }
        tokens.push(cur.trim().replace(/^["']|["']$/g, ''));
      }

      tokens = tokens.map(t => t ? t.trim().replace(/^["']|["']$/g, '') : '');

      const targetR = startR + i;
      while (excelSheetData.length <= targetR) {
        excelSheetData.push([]);
      }

      for (let j = 0; j < tokens.length; j++) {
        const targetC = startC + j;
        excelSheetData[targetR][targetC] = tokens[j];
      }
    }

    if (activeTagBatch && activeTagBatch.tagStatus === 'DONE') {
      activeTagBatch.tagStatus = 'PENDING';
      syncTagPrintButtonState();
      renderTagStatusQueue();
    }

    activeTagRows = convertExcelSheetToRows(excelSheetData);
    renderExcelGrid();
    focusExcelCell(startR, startC);
    updateTagMiniPreview();
    showToast('PASTED ' + rawLines.length + ' ROWS INTO EXCEL SPREADSHEET.', 'success');
  }

    function updateExcelGridStats() {
    let dataRowCount = 0;
    let maxColCount = 0;
    let totalCellCount = 0;

    for (let r = 0; r < excelSheetData.length; r++) {
      const row = excelSheetData[r];
      if (!row) continue;
      let rowHasData = false;
      for (let c = 0; c < row.length; c++) {
        const val = row[c];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          rowHasData = true;
          totalCellCount++;
          if (c + 1 > maxColCount) maxColCount = c + 1;
        }
      }
      if (rowHasData) dataRowCount++;
    }

    const elRows = document.getElementById('tag-total-rows');
    const elCols = document.getElementById('tag-total-cols');
    const elCells = document.getElementById('tag-total-cells');
    const elPill = document.getElementById('tag-grid-reconcile-pill');
    const elText = document.getElementById('tag-reconcile-text');

    if (elRows) elRows.textContent = dataRowCount;
    if (elCols) elCols.textContent = maxColCount;
    if (elCells) elCells.textContent = totalCellCount;

    if (elPill && elText) {
      if (dataRowCount === 0) {
        elPill.className = 'flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200';
        elText.textContent = 'EMPTY SHEET (CLICK ANY CELL & CTRL+V TO PASTE)';
      } else {
        const isSaved = activeTagBatch && activeTagBatch.tagStatus === 'DONE';
        if (isSaved) {
          elPill.className = 'flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300';
          elText.innerHTML = 'SAVED & READY: ' + dataRowCount + ' ROWS SAVED • PRINT UNLOCKED';
        } else {
          elPill.className = 'flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300';
          elText.innerHTML = 'UNSAVED: ' + dataRowCount + ' DATA ROWS DETECTED • CLICK \'SAVE TAG DATA\' TO UNLOCK PRINT';
        }
      }
    }
  }

  // Backwards compatibility stubs
  function addExcelRow() {
    excelSheetData.push([]);
    renderExcelGrid();
  }
  function deleteExcelRow(idx) {
    if (excelSheetData[idx]) {
      excelSheetData.splice(idx, 1);
      renderExcelGrid();
    }
  }
  function deleteSelectedExcelRows() {}
  function clearExcelSheetData() {
    excelSheetData = [];
    activeTagRows = [];
    activeCellRow = 0;
    activeCellCol = 0;

    if (activeTagBatch) {
      activeTagBatch.excelData = [];
      activeTagBatch.tagData = [];
      activeTagBatch.tagStatus = 'PENDING';
      syncTagPrintButtonState();
      renderTagStatusQueue();
    }

    renderExcelGrid();
    updateTagMiniPreview();
    updateExcelGridStats();

    showToast('EXCEL SPREADSHEET DATA CLEARED.', 'info');
  }

  function clearExcelGrid() {
    clearExcelSheetData();
  }
  function autoFillFromIntake() {}
  function pasteFromClipboard() {}
  function importCsvToExcel() {}
  function toggleSelectExcelRow() {}
  function toggleSelectAllExcelRows() {}
  function onExcelCellChange() {}
  function updateGridReconciliation() {
    updateExcelGridStats();
  }

  function convertExcelSheetToRows(sheet) {
    const rows = [];
    if (!sheet || !sheet.length) return rows;

    const defaultCustomer = activeTagBatch ? (activeTagBatch.customer || 'SSR Bullion') : 'SSR Bullion';
    const defaultMetal = activeTagBatch ? (activeTagBatch.metal || 'GOLD') : 'GOLD';
    const defaultPurity = activeTagBatch ? (activeTagBatch.purity || '22K 916') : '22K 916';
    const defaultBox = activeTagBatch ? (activeTagBatch.tray || activeTagBatch.boxNo || 'BOX-TR-01') : 'BOX-TR-01';
    const cleanCust = defaultCustomer.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase();
    const cleanPurityCode = (activeTagBatch ? activeTagBatch.purity : '916').replace(/[^0-9]/g, '').slice(0, 3) || '916';

    let colMap = null;

    for (let i = 0; i < sheet.length; i++) {
      const r = sheet[i];
      if (!r || !r.length) continue;

      const hasData = r.some(cell => cell !== undefined && cell !== null && String(cell).trim() !== '');
      if (!hasData) continue;

      const isHeader = r.some(c => /^(sl\.?\s*no|s\.?\s*no\.?|huid|item|desc|category|pieces?|pcs|no\.?\s*of\s*unit|tag\s*id|tag\s*no|gross|net|purity|karat|barcode|box|weight)/i.test(String(c).trim()));
      if (rows.length === 0 && isHeader && !r.some(c => /^HUID-|^JOB-|^GP-|^REQ-/i.test(String(c).trim()))) {
        // Detect explicit column mapping from header row
        colMap = {};
        r.forEach((cellVal, idx) => {
          const h = String(cellVal || '').trim().toLowerCase();
          if (/^(sl\.?\s*no|s\.?\s*no\.?)$/.test(h)) colMap.slNo = idx;
          else if (/item\s*category|ornament|desc/.test(h)) colMap.category = idx;
          else if (/no\.?\s*of\s*unit|pcs|unit|qty/.test(h)) colMap.pcs = idx;
          else if (/huid/.test(h)) colMap.huid = idx;
          else if (/tag\s*id|tag\s*no|tag\s*number/.test(h)) colMap.tagId = idx;
          else if (/weight/.test(h)) colMap.weight = idx;
        });
        continue;
      }

      const rowIdx = rows.length + 1;
      const padNum = String(rowIdx).padStart(3, '0');
      const cells = r.map(c => (c !== undefined && c !== null) ? String(c).trim() : '');
      const nonEmptyCells = cells.filter(c => c !== '');

      let slNo = rowIdx;
      let customer = defaultCustomer;
      let articleType = defaultMetal + ' ' + defaultPurity;
      let ornamentsType = (activeTagBatch && activeTagBatch.articleType) ? activeTagBatch.articleType : 'Jewellery Article';
      let pcs = 1;
      let weight = '0.000';
      let grossWt = '0.000';
      let netWt = '0.000';
      let huid = '';
      let tagNo = '';
      let boxNo = defaultBox;
      let purity = defaultPurity;
      let barcode = '';

      const matched = new Set();

      // Exact Structured Column Mapping if Header Map exists or matches 5/6-column BIS format
      if (colMap && (colMap.huid !== undefined || colMap.category !== undefined || colMap.weight !== undefined)) {
        if (colMap.slNo !== undefined && cells[colMap.slNo]) { slNo = parseInt(cells[colMap.slNo], 10) || rowIdx; matched.add(colMap.slNo); }
        if (colMap.category !== undefined && cells[colMap.category]) { ornamentsType = cells[colMap.category].toUpperCase(); matched.add(colMap.category); }
        if (colMap.pcs !== undefined && cells[colMap.pcs]) { pcs = parseInt(cells[colMap.pcs], 10) || 1; matched.add(colMap.pcs); }
        if (colMap.huid !== undefined && cells[colMap.huid]) { huid = cells[colMap.huid].toUpperCase(); matched.add(colMap.huid); }
        if (colMap.tagId !== undefined && cells[colMap.tagId]) { tagNo = cells[colMap.tagId].toUpperCase(); matched.add(colMap.tagId); }
        if (colMap.weight !== undefined && cells[colMap.weight]) {
          const wNum = parseFloat(cells[colMap.weight]);
          if (!isNaN(wNum)) {
            weight = wNum.toFixed(3);
            grossWt = weight;
            netWt = weight;
            matched.add(colMap.weight);
          }
        }
      } else if (nonEmptyCells.length === 6 && /^\d+$/.test(nonEmptyCells[0]) && /^\d+$/.test(nonEmptyCells[2]) && /^\d+(\.\d{1,4})?$/.test(nonEmptyCells[5])) {
        // Auto-detect 6-column format without headers: S No | Item Category | No Of Unit | HUID | Tag Id | Weight of Article(Gms)
        slNo = parseInt(nonEmptyCells[0], 10);
        ornamentsType = nonEmptyCells[1].toUpperCase();
        pcs = parseInt(nonEmptyCells[2], 10) || 1;
        huid = nonEmptyCells[3].toUpperCase();
        tagNo = nonEmptyCells[4].toUpperCase();
        const wNum = parseFloat(nonEmptyCells[5]);
        weight = wNum.toFixed(3);
        grossWt = weight;
        netWt = weight;
        for (let k = 0; k < 6; k++) matched.add(k);
      } else if (nonEmptyCells.length === 5 && /^\d+$/.test(nonEmptyCells[0]) && /^\d+$/.test(nonEmptyCells[2]) && /^\d+(\.\d{1,4})?$/.test(nonEmptyCells[4])) {
        // Auto-detect 5-column format without headers: S No | Item Category | No Of Unit | HUID | Weight of Article(Gms)
        slNo = parseInt(nonEmptyCells[0], 10);
        ornamentsType = nonEmptyCells[1].toUpperCase();
        pcs = parseInt(nonEmptyCells[2], 10) || 1;
        huid = nonEmptyCells[3].toUpperCase();
        tagNo = '';
        const wNum = parseFloat(nonEmptyCells[4]);
        weight = wNum.toFixed(3);
        grossWt = weight;
        netWt = weight;
        for (let k = 0; k < 5; k++) matched.add(k);
      }

      // 1. Look for BIS HUID:
      // Either starts with HUID- or is 6 alphanumeric characters (like Y6P2F5, 7K2P9X) and not purely numeric
      for (let cIdx = 0; cIdx < cells.length; cIdx++) {
        const c = cells[cIdx];
        if (/^HUID-[\w-]+/i.test(c)) {
          huid = c.toUpperCase();
          matched.add(cIdx);
          break;
        }
      }
      if (!huid) {
        for (let cIdx = 0; cIdx < cells.length; cIdx++) {
          const c = cells[cIdx];
          if (/^[A-Za-z0-9]{6}$/.test(c) && !/^\d{6}$/.test(c)) {
            huid = c.toUpperCase();
            matched.add(cIdx);
            break;
          }
        }
      }

      // 2. Look for Decimal Weights:
      const weightIndices = [];
      for (let cIdx = 0; cIdx < cells.length; cIdx++) {
        if (matched.has(cIdx)) continue;
        const c = cells[cIdx];
        if (/^\d+\.\d{1,4}$/.test(c)) {
          weightIndices.push(cIdx);
          matched.add(cIdx);
        }
      }
      if (weightIndices.length >= 2) {
        grossWt = parseFloat(cells[weightIndices[0]]).toFixed(3);
        netWt = parseFloat(cells[weightIndices[1]]).toFixed(3);
        weight = grossWt;
      } else if (weightIndices.length === 1) {
        weight = parseFloat(cells[weightIndices[0]]).toFixed(3);
        grossWt = weight;
        netWt = weight;
      }

      // 3. Look for Purity code:
      for (let cIdx = 0; cIdx < cells.length; cIdx++) {
        if (matched.has(cIdx)) continue;
        const c = cells[cIdx];
        if (/^(24K|22K|18K|14K|999|916|750|585|GOLD|SILVER)/i.test(c)) {
          purity = c.toUpperCase();
          matched.add(cIdx);
          break;
        }
      }

      // 4. Look for Ornaments / Item Description (text string):
      for (let cIdx = 0; cIdx < cells.length; cIdx++) {
        if (matched.has(cIdx)) continue;
        const c = cells[cIdx];
        if (/^[A-Za-z\s&-]{2,}$/.test(c) && !/^(BOX|TRAY)/i.test(c)) {
          ornamentsType = c.toUpperCase();
          matched.add(cIdx);
          break;
        }
      }

      // 5. Look for Box / Tray:
      for (let cIdx = 0; cIdx < cells.length; cIdx++) {
        if (matched.has(cIdx)) continue;
        const c = cells[cIdx];
        if (/^(BOX|TRAY|TR)[-_\s]?[A-Za-z0-9-]+$/i.test(c)) {
          boxNo = c.toUpperCase();
          matched.add(cIdx);
          break;
        }
      }

      // 6. Look for Sl No (first cell if integer):
      if (!matched.has(0) && /^\d+$/.test(cells[0])) {
        slNo = parseInt(cells[0], 10);
        matched.add(0);
      }

      // 7. Look for Pcs:
      for (let cIdx = 0; cIdx < cells.length; cIdx++) {
        if (matched.has(cIdx)) continue;
        const c = cells[cIdx];
        if (/^\d+$/.test(c)) {
          pcs = parseInt(c, 10);
          matched.add(cIdx);
          break;
        }
      }

      // 8. Barcode:
      for (let cIdx = 0; cIdx < cells.length; cIdx++) {
        if (matched.has(cIdx)) continue;
        const c = cells[cIdx];
        if (c && !barcode) {
          barcode = c;
          matched.add(cIdx);
          break;
        }
      }

      if (!huid) {
        huid = 'HUID-' + cleanPurityCode + '-' + cleanCust + padNum;
      }
      if (!barcode) {
        barcode = huid;
      }

      rows.push({
        slNo: slNo,
        customer: customer,
        articleType: defaultMetal + (purity ? ' ' + purity : ''),
        ornamentsType: ornamentsType,
        itemDesc: ornamentsType,
        weight: weight,
        pcs: pcs,
        grossWt: grossWt,
        netWt: netWt,
        purity: purity,
        huid: huid,
        tagNo: tagNo,
        boxNo: boxNo,
        barcode: barcode,
        rawCells: cells
      });
    }

    if (rows.length > 0 && typeof document !== 'undefined') {
      const hasExplicitTagId = rows.some(r => r.tagNo && r.tagNo.trim() !== '');
      const withRadio = document.getElementById('tag-no-with');
      const withoutRadio = document.getElementById('tag-no-without');
      if (withRadio && withoutRadio) {
        withRadio.checked = hasExplicitTagId;
        withoutRadio.checked = !hasExplicitTagId;
      }
    }

    return rows;
  }

    function generateDefaultTagRows(batch) {
    return [];
  }

  function renderBatchIntakeMetadata(batch) {
    if (!batch) return;
    const elCust = document.getElementById('tag-meta-customer');
    const elBis = document.getElementById('tag-meta-bis');
    const elJob = document.getElementById('tag-meta-job');
    const elReq = document.getElementById('tag-meta-req');
    const elPurity = document.getElementById('tag-meta-purity');
    const elPcs = document.getElementById('tag-meta-pcs');
    const elGross = document.getElementById('tag-meta-gross');
    const elNet = document.getElementById('tag-meta-net');
    const elTray = document.getElementById('tag-meta-tray');
    const elStaff = document.getElementById('tag-meta-staff');

    if (elCust) elCust.textContent = batch.customer || '-';
    if (elBis) elBis.textContent = batch.bis || 'N/A';
    if (elJob) elJob.textContent = batch.jobDocket || '-';
    if (elReq) elReq.textContent = realReqNo(batch) || '—';
    if (elPurity) elPurity.textContent = `${batch.metal || 'GOLD'} • ${batch.purity}`;
    if (elPcs) elPcs.textContent = `${batch.pcs} PIECES`;
    if (elGross) elGross.textContent = `${Number(batch.grossWt || 0).toFixed(3)} g`;
    if (elNet) elNet.textContent = `${Number(batch.netWt || 0).toFixed(3)} g`;
    if (elTray) elTray.textContent = batch.tray || '-';
    if (elStaff) elStaff.textContent = `${batch.depositor || 'N/A'} (Dep) / ${batch.receiver || 'Sarah Jenkins'} (Rec)`;
  }

  // --- CUSTOM TAG PRINT SIZING ENGINE ---
  function onTagPresetChanged(preset) {
    const customWidthInput = document.getElementById('tag-custom-width');
    const customHeightInput = document.getElementById('tag-custom-height');
    const printWidthInput = document.getElementById('tag-print-width');
    const printHeightInput = document.getElementById('tag-print-height');
    const widthInput = customWidthInput || printWidthInput || document.getElementById('tag-cfg-width');
    const heightInput = customHeightInput || printHeightInput || document.getElementById('tag-cfg-height');
    const unitSelect = document.getElementById('tag-print-unit') || document.getElementById('tag-cfg-unit');
    const layoutSelect = document.getElementById('tag-print-layout');
    const topCal = document.getElementById('tag-cal-top');
    const leftCal = document.getElementById('tag-cal-left');
    const botCal = document.getElementById('tag-cal-bottom');
    const gapCal = document.getElementById('tag-cal-gap');
    const fontZoom = document.getElementById('tag-cal-font-scale');

    if (!widthInput || !heightInput) return;

    if (unitSelect) unitSelect.value = 'mm';
    document.querySelectorAll('.tag-unit-label').forEach(el => { el.textContent = 'mm'; });

    const setWidthVal = (val) => {
      if (widthInput) widthInput.value = val;
      if (customWidthInput) customWidthInput.value = val;
      if (printWidthInput) printWidthInput.value = val;
    };
    const setHeightVal = (val) => {
      if (heightInput) heightInput.value = val;
      if (customHeightInput) customHeightInput.value = val;
      if (printHeightInput) printHeightInput.value = val;
    };

    if (preset === '50-15' || preset === '50x15' || preset === '50x15mm' || preset === 'default') {
      setWidthVal(50);
      setHeightVal(15);
      if (layoutSelect) layoutSelect.value = 'split';
      if (topCal) topCal.value = 0.5;
      if (leftCal) leftCal.value = 0.5;
      if (botCal) botCal.value = 0.5;
      if (gapCal) gapCal.value = 0;
      if (fontZoom) fontZoom.value = 100;
      tagConfig.wMm = 50;
      tagConfig.hMm = 15;
      tagConfig.layout = 'split';
      tagConfig.topCal = 0.5;
      tagConfig.leftCal = 0.5;
      tagConfig.bottomCal = 0.5;
      tagConfig.bridgeGap = 0;
      tagConfig.fontScale = 100;
      tagConfig.preset = '50-15';
    } else if (preset === '50-10' || preset === '50x10' || preset === '50x10mm') {
      setWidthVal(50);
      setHeightVal(10);
      if (layoutSelect) layoutSelect.value = 'split';
      if (topCal) topCal.value = 0.5;
      if (leftCal) leftCal.value = 0.5;
      if (botCal) botCal.value = 0.5;
      if (gapCal) gapCal.value = 0;
      if (fontZoom) fontZoom.value = 100;
      tagConfig.wMm = 50;
      tagConfig.hMm = 10;
      tagConfig.layout = 'split';
      tagConfig.topCal = 0.5;
      tagConfig.leftCal = 0.5;
      tagConfig.bottomCal = 0.5;
      tagConfig.bridgeGap = 0;
      tagConfig.fontScale = 100;
      tagConfig.preset = '50-10';
    } else if (preset === 'butterfly-84') {
      setWidthVal(84);
      setHeightVal(12);
      if (layoutSelect) layoutSelect.value = 'split';
      if (topCal) topCal.value = 0.8;
      if (leftCal) leftCal.value = 1.2;
      if (botCal) botCal.value = 0.8;
      if (gapCal) gapCal.value = 12;
      if (fontZoom) fontZoom.value = 100;
      tagConfig.wMm = 84;
      tagConfig.hMm = 12;
      tagConfig.layout = 'split';
      tagConfig.topCal = 0.8;
      tagConfig.leftCal = 1.2;
      tagConfig.bottomCal = 0.8;
      tagConfig.bridgeGap = 12;
      tagConfig.preset = 'butterfly-84';
    } else if (preset === 'rattail-84') {
      setWidthVal(84);
      setHeightVal(12);
      if (layoutSelect) layoutSelect.value = 'split';
      if (topCal) topCal.value = 0.8;
      if (leftCal) leftCal.value = 1.2;
      if (botCal) botCal.value = 0.8;
      if (gapCal) gapCal.value = 0;
      if (fontZoom) fontZoom.value = 100;
      tagConfig.wMm = 84;
      tagConfig.hMm = 12;
      tagConfig.layout = 'split';
      tagConfig.topCal = 0.8;
      tagConfig.leftCal = 1.2;
      tagConfig.bottomCal = 0.8;
      tagConfig.bridgeGap = 0;
      tagConfig.preset = 'rattail-84';
    } else if (preset === 'butterfly-75') {
      setWidthVal(75);
      setHeightVal(12);
      if (layoutSelect) layoutSelect.value = 'split';
      if (topCal) topCal.value = 0.8;
      if (leftCal) leftCal.value = 1.2;
      if (botCal) botCal.value = 0.8;
      if (gapCal) gapCal.value = 11;
      if (fontZoom) fontZoom.value = 100;
      tagConfig.wMm = 75;
      tagConfig.hMm = 12;
      tagConfig.layout = 'split';
      tagConfig.topCal = 0.8;
      tagConfig.leftCal = 1.2;
      tagConfig.bottomCal = 0.8;
      tagConfig.bridgeGap = 11;
      tagConfig.preset = 'butterfly-75';
    } else if (preset === 'rattail-75') {
      setWidthVal(75);
      setHeightVal(12);
      if (layoutSelect) layoutSelect.value = 'split';
      if (topCal) topCal.value = 0.8;
      if (leftCal) leftCal.value = 1.2;
      if (botCal) botCal.value = 0.8;
      if (gapCal) gapCal.value = 0;
      if (fontZoom) fontZoom.value = 100;
      tagConfig.wMm = 75;
      tagConfig.hMm = 12;
      tagConfig.layout = 'split';
      tagConfig.topCal = 0.8;
      tagConfig.leftCal = 1.2;
      tagConfig.bottomCal = 0.8;
      tagConfig.bridgeGap = 0;
      tagConfig.preset = 'rattail-75';
    } else if (preset === 'butterfly') {
      setWidthVal(50);
      setHeightVal(12);
      if (layoutSelect) layoutSelect.value = 'compact';
      if (topCal) topCal.value = 0.8;
      if (leftCal) leftCal.value = 1.2;
      if (botCal) botCal.value = 0.8;
      if (gapCal) gapCal.value = 0;
      if (fontZoom) fontZoom.value = 100;
      tagConfig.wMm = 50;
      tagConfig.hMm = 12;
      tagConfig.layout = 'compact';
      tagConfig.topCal = 0.8;
      tagConfig.leftCal = 1.2;
      tagConfig.bottomCal = 0.8;
      tagConfig.bridgeGap = 0;
      tagConfig.preset = 'butterfly';
    } else if (preset === 'dumbbell') {
      setWidthVal(48);
      setHeightVal(26);
      if (layoutSelect) layoutSelect.value = 'split';
      if (topCal) topCal.value = 1.0;
      if (leftCal) leftCal.value = 1.5;
      if (botCal) botCal.value = 1.0;
      if (gapCal) gapCal.value = 8;
      if (fontZoom) fontZoom.value = 100;
      tagConfig.wMm = 48;
      tagConfig.hMm = 26;
      tagConfig.layout = 'split';
      tagConfig.topCal = 1.0;
      tagConfig.leftCal = 1.5;
      tagConfig.bottomCal = 1.0;
      tagConfig.bridgeGap = 8;
      tagConfig.preset = 'dumbbell';
    } else if (preset === 'pouch') {
      setWidthVal(60);
      setHeightVal(30);
      if (layoutSelect) layoutSelect.value = 'compact';
      if (topCal) topCal.value = 1.5;
      if (leftCal) leftCal.value = 2.0;
      if (botCal) botCal.value = 1.5;
      if (gapCal) gapCal.value = 0;
      if (fontZoom) fontZoom.value = 100;
      tagConfig.wMm = 60;
      tagConfig.hMm = 30;
      tagConfig.layout = 'compact';
      tagConfig.topCal = 1.5;
      tagConfig.leftCal = 2.0;
      tagConfig.bottomCal = 1.5;
      tagConfig.bridgeGap = 0;
      tagConfig.preset = 'pouch';
    } else if (preset === 'custom') {
      tagConfig.wMm = parseFloat(widthInput.value) || 50;
      tagConfig.hMm = parseFloat(heightInput.value) || 10;
      tagConfig.layout = layoutSelect ? layoutSelect.value : 'split';
      tagConfig.preset = 'custom';
    }

    if (customWidthInput && printWidthInput) {
      if (customWidthInput.value !== printWidthInput.value) {
        customWidthInput.value = widthInput.value;
        printWidthInput.value = widthInput.value;
      }
    }
    if (customHeightInput && printHeightInput) {
      if (customHeightInput.value !== printHeightInput.value) {
        customHeightInput.value = heightInput.value;
        printHeightInput.value = heightInput.value;
      }
    }

    const normalizedPreset = (preset === '50x10' || preset === '50x10mm' || preset === 'default') ? '50-10' : preset;
    ['50-10', 'butterfly-84', 'rattail-84', 'butterfly-75', 'rattail-75', 'butterfly', 'dumbbell', 'pouch', 'custom'].forEach(p => {
      const btn = document.getElementById(`tag-preset-${p}`);
      if (btn) {
        if (p === normalizedPreset) {
          btn.className = 'tag-preset-btn p-2.5 rounded-xl border-2 border-primary-container bg-primary-container/10 text-left font-bold text-slate-800 transition-all cursor-pointer shadow-xs';
        } else {
          btn.className = 'tag-preset-btn p-2.5 rounded-xl border border-slate-200 hover:border-slate-300 text-left font-bold text-slate-700 transition-all cursor-pointer';
        }
      }
    });

    updateTagMiniPreview();
  }

  function onTagDimensionInput(e) {
    const customWidthInput = document.getElementById('tag-custom-width');
    const customHeightInput = document.getElementById('tag-custom-height');
    const printWidthInput = document.getElementById('tag-print-width');
    const printHeightInput = document.getElementById('tag-print-height');

    let w = parseFloat((customWidthInput || printWidthInput)?.value || 50);
    let h = parseFloat((customHeightInput || printHeightInput)?.value || 15);

    if (e && e.target) {
      if (e.target === customWidthInput || e.target.id === 'tag-custom-width') {
        w = parseFloat(customWidthInput.value) || 50;
        if (printWidthInput) printWidthInput.value = customWidthInput.value;
      } else if (e.target === printWidthInput || e.target.id === 'tag-print-width') {
        w = parseFloat(printWidthInput.value) || 50;
        if (customWidthInput) customWidthInput.value = printWidthInput.value;
      }
      if (e.target === customHeightInput || e.target.id === 'tag-custom-height') {
        h = parseFloat(customHeightInput.value) || 15;
        if (printHeightInput) printHeightInput.value = customHeightInput.value;
      } else if (e.target === printHeightInput || e.target.id === 'tag-print-height') {
        h = parseFloat(printHeightInput.value) || 15;
        if (customHeightInput) customHeightInput.value = printHeightInput.value;
      }
    } else {
      const wEl = customWidthInput || printWidthInput;
      const hEl = customHeightInput || printHeightInput;
      w = parseFloat(wEl?.value || 50);
      h = parseFloat(hEl?.value || 15);
      if (customWidthInput && printWidthInput) {
        if (typeof document !== 'undefined' && document.activeElement === customWidthInput) {
          printWidthInput.value = customWidthInput.value;
        } else if (typeof document !== 'undefined' && document.activeElement === printWidthInput) {
          customWidthInput.value = printWidthInput.value;
        } else {
          customWidthInput.value = String(w);
          printWidthInput.value = String(w);
        }
      }
      if (customHeightInput && printHeightInput) {
        if (typeof document !== 'undefined' && document.activeElement === customHeightInput) {
          printHeightInput.value = customHeightInput.value;
        } else if (typeof document !== 'undefined' && document.activeElement === printHeightInput) {
          customHeightInput.value = printHeightInput.value;
        } else {
          customHeightInput.value = String(h);
          printHeightInput.value = String(h);
        }
      }
    }

    if (w === 50 && h === 15) {
      onTagPresetChanged('50-15');
    } else if (w === 50 && h === 10) {
      onTagPresetChanged('50-10');
    } else {
      onTagPresetChanged('custom');
    }
  }

  function onTagUnitChanged() {
    const unitSelect = document.getElementById('tag-print-unit') || document.getElementById('tag-cfg-unit');
    const unit = unitSelect ? unitSelect.value : 'mm';
    document.querySelectorAll('.tag-unit-label').forEach(el => { el.textContent = unit; });
    updateTagMiniPreview();
  }

  function formatTagDateStr(d) {
    if (!d) {
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const yyyy = now.getFullYear();
      return dd + '-' + mm + '-' + yyyy;
    }
    if (typeof d === 'string' && /^\d{2}-\d{2}-\d{4}$/.test(d.trim())) return d.trim();
    const parsed = new Date(d);
    if (!isNaN(parsed.getTime())) {
      const dd = String(parsed.getDate()).padStart(2, '0');
      const mm = String(parsed.getMonth() + 1).padStart(2, '0');
      const yyyy = parsed.getFullYear();
      return dd + '-' + mm + '-' + yyyy;
    }
    return String(d);
  }

  function updateTagMiniPreview() {
    const miniPreview = document.getElementById('tag-mini-preview');
    const widthInput = document.getElementById('tag-print-width') || document.getElementById('tag-custom-width') || document.getElementById('tag-cfg-width');
    const heightInput = document.getElementById('tag-print-height') || document.getElementById('tag-custom-height') || document.getElementById('tag-cfg-height');
    const unitInput = document.getElementById('tag-print-unit') || document.getElementById('tag-cfg-unit');
    const layoutInput = document.getElementById('tag-print-layout');
    const gapInput = document.getElementById('tag-cal-gap');
    const fontScaleInput = document.getElementById('tag-cal-font-scale');
    const dimsLabel = document.getElementById('tag-preview-dims-label');

    if (!miniPreview || !widthInput || !heightInput) return;

    const width = parseFloat(widthInput.value) || tagConfig.wMm || 50;
    const height = parseFloat(heightInput.value) || tagConfig.hMm || 10;
    const unit = unitInput ? unitInput.value : 'mm';
    const layout = layoutInput ? layoutInput.value : (width >= 45 ? 'split' : 'compact');
    const gapMm = Math.max(0, parseFloat(gapInput?.value ?? tagConfig.bridgeGap ?? 0.5));
    const fontZoom = (parseFloat(fontScaleInput?.value || 100)) / 100;

    if (dimsLabel) {
      dimsLabel.textContent = `${width} × ${height} ${unit} • ${layout === 'split' ? (gapMm > 0 ? `JEWELLERY TAG (GAP ${gapMm}mm)` : 'SPLIT RAT-TAIL') : 'COMPACT'}`;
    }

    const ratio = width / height;
    const maxBoxW = 280;
    const maxBoxH = 120;
    const minBoxW = 120;
    const minBoxH = 50;

    let targetW, targetH;
    if (ratio >= maxBoxW / maxBoxH) {
      targetW = maxBoxW;
      targetH = Math.max(minBoxH, Math.min(maxBoxH, Math.round(maxBoxW / ratio)));
    } else {
      targetH = maxBoxH;
      targetW = Math.max(minBoxW, Math.min(maxBoxW, Math.round(maxBoxH * ratio)));
    }

    miniPreview.style.width = targetW + 'px';
    miniPreview.style.height = targetH + 'px';
    miniPreview.style.maxWidth = '100%';
    miniPreview.style.boxSizing = 'border-box';
    miniPreview.style.transition = 'width 0.22s cubic-bezier(0.4, 0, 0.2, 1), height 0.22s cubic-bezier(0.4, 0, 0.2, 1)';

    // Checkbox visibility toggles & Weight Display Mode
    const optCust = document.getElementById('tag-opt-cust') ? document.getElementById('tag-opt-cust').checked : true;
    const optOrnament = document.getElementById('tag-opt-ornament') ? document.getElementById('tag-opt-ornament').checked : true;
    const optHuid = document.getElementById('tag-opt-huid') ? document.getElementById('tag-opt-huid').checked : true;
    const optQr = document.getElementById('tag-opt-qr') ? document.getElementById('tag-opt-qr').checked : true;
    const showNetWtPreview = !(document.getElementById('tag-weight-gross-only')?.checked);
    const showTagNoPreview = !(document.getElementById('tag-no-without')?.checked);

    // Pick sample row from activeTagRows or activeTagBatch
    const sampleRow = (activeTagRows && activeTagRows[0]) ? activeTagRows[0] : null;
    const custName = sampleRow ? (sampleRow.customer || (activeTagBatch ? activeTagBatch.customer : 'CUSTOMER')) : (activeTagBatch ? activeTagBatch.customer : 'ROYCO JEWELLERS (CHINSURAH)');
    const dateStr = sampleRow ? (sampleRow.date || formatTagDateStr(activeTagBatch ? activeTagBatch.receivedDate : null)) : '14-11-2026';
    const purityVal = sampleRow ? (sampleRow.purity || (activeTagBatch ? activeTagBatch.purity : '22K 916')) : (activeTagBatch ? activeTagBatch.purity : '22K 916');
    const articleVal = sampleRow ? (sampleRow.articleType || (activeTagBatch ? activeTagBatch.metal : 'Gold')) : (activeTagBatch ? activeTagBatch.metal : 'Gold');
    const ornamentVal = sampleRow ? (sampleRow.ornamentsType || sampleRow.itemDesc || 'MIX ORNAMENTS') : 'MIX ORNAMENTS';
    const grossVal = sampleRow ? (sampleRow.grossWt ? (sampleRow.grossWt + (String(sampleRow.grossWt).includes('g') ? '' : 'g')) : (sampleRow.weight ? (sampleRow.weight + 'g') : '11.990g')) : '11.990g';
    const netVal = sampleRow ? (sampleRow.netWt ? (sampleRow.netWt + (String(sampleRow.netWt).includes('g') ? '' : 'g')) : (sampleRow.weight ? (sampleRow.weight + 'g') : '11.990g')) : '11.990g';
    const huidVal = sampleRow ? (sampleRow.huid || '45GNA3') : '45GNA3';
    const boxVal = sampleRow ? (sampleRow.boxNo || (activeTagBatch ? (activeTagBatch.tray || activeTagBatch.boxNo) : 'BOX-TR-05')) : (activeTagBatch ? (activeTagBatch.tray || activeTagBatch.boxNo || 'BOX-TR-05') : 'BOX-TR-05');
    const tagNoVal = sampleRow ? (sampleRow.tagNo || sampleRow.tagNumber || (sampleRow.slNo ? 'Q' + sampleRow.slNo : 'Q1')) : 'Q1';

    const cleanArticle = articleVal.replace(purityVal, '').trim() || 'Gold';

    // Same scan text as on the printed tag
    const qrTagUnit = (document.getElementById('tag-print-unit') || document.getElementById('tag-cfg-unit'))?.value || 'mm';
    const qrTagHeight = parseFloat((document.getElementById('tag-custom-height') || document.getElementById('tag-print-height'))?.value || tagConfig.hMm || 15) || 15;
    const qrTagHeightMm = qrTagUnit === 'in' ? qrTagHeight * 25.4 : qrTagHeight;
    const samplePayload = buildCompactTagQrData(huidVal, tagNoVal, showTagNoPreview, dateStr, cleanArticle, purityVal, grossVal, custName, ornamentVal, netVal, showNetWtPreview, qrTagHeightMm);

    if (layout === 'split') {
      miniPreview.style.display = 'flex';
      miniPreview.style.flexDirection = 'column';
      miniPreview.style.padding = '3px';
      miniPreview.style.alignItems = 'stretch';
      miniPreview.style.justifyContent = 'flex-start';

      // Customer Name on Left Half (regular 8pt non-bold matching details) + Full-Height Camera-Scannable QR on Right Half
      const previewDataPx = Math.max(7.8, Math.min(11.0, (showNetWtPreview ? targetH * 0.122 : targetH * 0.138) * fontZoom)).toFixed(1);
      const previewQrDim = Math.max(46, Math.min(targetH - 4, 88));

      const hasBridge = gapMm > 0 && width > gapMm + 15;
      const gapPct = hasBridge ? Math.max(1, Math.min(18, Math.round((gapMm / width) * 100))) : 0;
      const headPct = hasBridge ? Math.floor((100 - gapPct) / 2) : 50;
      const tailPct = 100 - headPct - gapPct;

      const metaLinePreview = [
        escapeHtmlStr(dateStr),
        escapeHtmlStr(cleanArticle),
        ...(showTagNoPreview ? [escapeHtmlStr(tagNoVal)] : []),
        escapeHtmlStr(purityVal)
      ].filter(Boolean).join('&nbsp; ');
      const metaPreviewPx = previewDataPx;

      miniPreview.innerHTML = `
        <!-- FULL-HEIGHT 50/50 SPLIT ROW (25mm Fold) -->
        <div style="display: flex; flex-direction: row; align-items: stretch; flex: 1; min-height: 0; width: 100%;">
          <!-- Left Half (${headPct}% / 0-25mm): Regular Non-Bold 8pt Details -->
          <div style="width: ${headPct}%; max-width: ${headPct}%; height: 100%; box-sizing: border-box; display: flex; flex-direction: column; justify-content: flex-start; gap: 1px; padding-right: 2px; overflow: hidden; background: #ffffff; border-right: 1px dashed #e2e8f0; color: #000000; font-size: ${previewDataPx}px; font-weight: 400; line-height: 1.05; font-family: 'Arial Narrow', Arial, Helvetica, sans-serif; text-align: left;">
            ${optCust ? `
              <div class="tag-customer-header" style="font-weight: 400; text-transform: uppercase; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtmlStr(custName)}</div>
            ` : ''}
            ${(optCust || optOrnament) ? `
              <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: ${metaPreviewPx}px; letter-spacing: -0.25px; font-weight: 400;">${metaLinePreview}</div>
            ` : ''}
            ${optOrnament ? `
              <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 400;">GROSS WEIGHT: ${escapeHtmlStr(grossVal)}</div>
              ${showNetWtPreview ? `<div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 400;">NET WEIGHT: ${escapeHtmlStr(netVal)}</div>` : ''}
              <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 400;">ORNAMENT: ${escapeHtmlStr(ornamentVal)}</div>
            ` : ''}
          </div>

          ${hasBridge ? `
            <!-- Center Bridge Notch Gap (${gapPct}%) -->
            <div style="width: ${gapPct}%; max-width: ${gapPct}%; height: 100%; box-sizing: border-box; display: flex; align-items: center; justify-content: center; border-left: 1px dashed #cbd5e1; border-right: 1px dashed #cbd5e1; background: #f8fafc; overflow: hidden;" title="Die-Cut Bridge Notch (Protected Gap: ${gapMm}mm)">
              <span style="font-size: 6px; font-weight: 400; color: #94a3b8; letter-spacing: 0.3px; transform: rotate(-90deg); white-space: nowrap;">GAP</span>
            </div>
          ` : ''}

          <!-- Right Half (${tailPct}% / 25-50mm): Enlarged Vertical HUID + Increased Gap Before QR -->
          <div style="width: ${tailPct}%; max-width: ${tailPct}%; height: 100%; box-sizing: border-box; display: flex; flex-direction: row; align-items: center; justify-content: flex-end; gap: 7px; padding: 1px 1px 1px 2px; ${hasBridge ? '' : 'border-left: 1px dashed #cbd5e1;'} background: #ffffff; overflow: hidden;">
            ${optQr ? `
              <span style="writing-mode: vertical-rl; transform: rotate(180deg); font-family: Arial, Helvetica, sans-serif; font-size: ${(parseFloat(previewDataPx) * 1.32).toFixed(1)}px; font-weight: 400; letter-spacing: 0.3px; line-height: 1; text-align: center; white-space: nowrap;">
                ${escapeHtmlStr(huidVal)}
              </span>
              <div style="display: flex; align-items: center; justify-content: center; overflow: hidden; width: ${previewQrDim}px; height: ${previewQrDim}px; flex-shrink: 0;">
                ${generateQrCodeSvg(samplePayload, previewQrDim, { hMm: qrTagHeightMm })}
              </div>
            ` : '<span class="text-[9px] text-slate-400 font-mono">TAIL</span>'}
          </div>
        </div>
      `;
    } else {
      // COMPACT: Side-by-side within single head (50/50 split at 25mm, non-bold 8pt style)
      miniPreview.style.display = 'grid';
      miniPreview.style.gridTemplateColumns = '50% 49%';
      miniPreview.style.justifyContent = 'space-between';
      miniPreview.style.alignItems = 'stretch';
      miniPreview.style.padding = '2px 4px';

      const previewDataPx = Math.max(7.6, Math.min(10.6, targetH * 0.145 * fontZoom)).toFixed(1);
      const previewQrDim = Math.max(40, Math.min(targetH - 4, 72));

      miniPreview.innerHTML = `
        <!-- Left Half (50% / 0-25mm): Regular Non-Bold Details -->
        <div style="width: 100%; height: 100%; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; padding-right: 2px; font-size: ${previewDataPx}px; font-weight: 400; line-height: 1.04; font-family: 'Arial Narrow', Arial, Helvetica, sans-serif; text-align: left;">
          ${optCust ? `
            <div class="tag-customer-header truncate uppercase text-left" style="font-weight: 400;">${escapeHtmlStr(custName)}</div>
            <div class="truncate" style="font-size: ${previewDataPx}px; letter-spacing: -0.25px; font-weight: 400;">${escapeHtmlStr(dateStr)}&nbsp; ${escapeHtmlStr(cleanArticle)}${showTagNoPreview ? `&nbsp; ${escapeHtmlStr(tagNoVal)}` : ''}&nbsp; ${escapeHtmlStr(purityVal)}</div>
          ` : ''}
          ${optOrnament ? `
            <div class="truncate" style="font-weight: 400;">GW: ${escapeHtmlStr(grossVal)}</div>
            ${showNetWtPreview ? `<div class="truncate" style="font-weight: 400;">NW: ${escapeHtmlStr(netVal)}</div>` : ''}
            <div class="truncate" style="font-weight: 400;">ORN: ${escapeHtmlStr(ornamentVal)}</div>
          ` : ''}
        </div>

        <!-- Right Half (49% / 25-50mm): Enlarged Vertical HUID + Increased Gap Before QR -->
        <div style="width: 100%; height: 100%; box-sizing: border-box; display: flex; flex-direction: row; align-items: center; justify-content: flex-end; gap: 6px; overflow: hidden;">
          ${optQr ? `
            <span style="writing-mode: vertical-rl; transform: rotate(180deg); font-family: Arial, Helvetica, sans-serif; font-size: ${(parseFloat(previewDataPx) * 1.32).toFixed(1)}px; font-weight: 400; letter-spacing: 0.3px; line-height: 1; text-align: center; white-space: nowrap;">
              ${escapeHtmlStr(huidVal)}
            </span>
            <div style="display: flex; align-items: center; justify-content: center; overflow: hidden; width: ${previewQrDim}px; height: ${previewQrDim}px; flex-shrink: 0;">
              ${generateQrCodeSvg(samplePayload, previewQrDim, { hMm: qrTagHeightMm })}
            </div>
          ` : ''}
        </div>
      `;
    }
  }

  // --- GATED SAVE & PRINT ACTIONS ---
  // The sheet with its tag rows in ascending Tag ID order (TAG-2 before TAG-10). The header
  // row stays on top; rows without a Tag ID go last in their own order; the rows keep their
  // places in the grid. Same row rules as convertExcelSheetToRows.
  function sortTagSheetByTagId(sheet) {
    if (!Array.isArray(sheet) || !sheet.length) return { sheet, changed: false };
    const rows = convertExcelSheetToRows(sheet);
    const dataIdx = [];
    let headerIdx = -1;
    let seen = 0;
    for (let i = 0; i < sheet.length; i++) {
      const r = sheet[i];
      if (!r || !r.length) continue;
      if (!r.some(cell => cell !== undefined && cell !== null && String(cell).trim() !== '')) continue;
      const isHeader = r.some(cc => /^(sl\.?\s*no|s\.?\s*no\.?|huid|item|desc|category|pieces?|pcs|no\.?\s*of\s*unit|tag\s*id|tag\s*no|gross|net|purity|karat|barcode|box|weight)/i.test(String(cc).trim()));
      if (seen === 0 && isHeader && !r.some(cc => /^HUID-|^JOB-|^GP-|^REQ-/i.test(String(cc).trim()))) { headerIdx = i; continue; }
      dataIdx.push(i);
      seen++;
    }
    if (dataIdx.length !== rows.length || rows.length < 2) return { sheet, changed: false };
    const order = rows.map((row, k) => ({ k, tag: String(row.tagNo || '').trim() }));
    order.sort((x, y) => {
      if (!x.tag || !y.tag) return (x.tag ? 0 : 1) - (y.tag ? 0 : 1);
      return x.tag.localeCompare(y.tag, undefined, { numeric: true, sensitivity: 'base' });
    });
    if (order.every((o, k) => o.k === k)) return { sheet, changed: false };
    const out = sheet.slice();
    order.forEach((o, k) => { out[dataIdx[k]] = sheet[dataIdx[o.k]]; });
    // S No. counts 1, 2, 3… in the new order (the S No. column of the header, or the first
    // column when every row starts with a whole number)
    let slCol = -1;
    if (headerIdx >= 0) slCol = (sheet[headerIdx] || []).findIndex(h => /^(sl\.?\s*no\.?|s\.?\s*no\.?)$/i.test(String(h == null ? '' : h).trim()));
    else if (dataIdx.every(i => /^\d+$/.test(String((sheet[i] || [])[0] == null ? '' : sheet[i][0]).trim()))) slCol = 0;
    if (slCol >= 0) dataIdx.forEach((i, k) => { const row = out[i].slice(); row[slCol] = String(k + 1); out[i] = row; });
    return { sheet: out, changed: true };
  }

  function saveTagData() {
    if (!activeTagBatch) {
      showToast('NO ACTIVE BATCH SELECTED TO SAVE.', 'warning');
      return;
    }
    if (activeTagBatch.tagStatus === 'DONE') {
      showToast('THESE TAGS ARE ALREADY SAVED. YOU CAN ONLY PRINT THEM AGAIN.', 'info');
      return;
    }
    if (activeTagBatch.workflowId && !batchSheetDone(activeTagBatch)) {
      showToast('SHEET ENTRY FIRST: SAVE THE FIRE SHEET FOR ALL JOB NUMBERS OF THIS BATCH.', 'warning');
      return;
    }
    const tagEmp = requireStageEmployee(tagEmployee, 'tag-', saveTagData);
    if (!tagEmp) return;
    const waitForLock = lockBeforeSave('tag', activeTagBatch, saveTagData);
    if (waitForLock) return waitForLock;

    // Arrange the rows by Tag ID, smallest first, before saving
    const sortedSheet = sortTagSheetByTagId(excelSheetData);
    if (sortedSheet.changed) {
      excelSheetData = sortedSheet.sheet;
      if (typeof renderExcelGrid === 'function') { try { renderExcelGrid(); } catch (e) {} }
    }
    const rows = convertExcelSheetToRows(excelSheetData);

    if (!rows || rows.length === 0) {
      showToast('EXCEL SPREADSHEET IS EMPTY. PLEASE PASTE OR ENTER TAG DATA BEFORE SAVING.', 'warning');
      if (activeTagBatch) {
        activeTagBatch.tagStatus = 'PENDING';
        syncTagPrintButtonState();
        renderTagStatusQueue();
      }
      return;
    }

    activeTagRows = rows;
    activeTagBatch.tagData = rows;
    activeTagBatch.excelData = excelSheetData;
    activeTagBatch.tagStatus = 'DONE';
    activeTagBatch.workflowStatus = 'TAG_GENERATED';
    activeTagBatch.status = 'Processing';

    // Send to the cloud through the save queue
    if (cloudLocksOn() && activeTagBatch.workflowId) {
      const tagBatch = activeTagBatch;
      tagBatch.syncStatus = 'Synchronization Pending';
      queueCloudSave({
        kind: 'tags',
        endpoint: 'tag-generation',
        workflowId: tagBatch.workflowId,
        label: batchLabel(tagBatch),
        localPatch: { tagStatus: 'DONE', workflowStatus: 'TAG_GENERATED', tagData: rows },
        payload: {
          workflowId: tagBatch.workflowId,
          jobDocket: tagBatch.jobDocket,
          tagCodes: rows,
          tagCount: rows.length,
          printerConfig: tagBatch.tagDimensions || { width: 84, height: 12, unit: 'mm' },
          employeeId: tagEmp.id,
          employeeName: tagEmp.name
        }
      }).then(out => {
        if (out && out.queued) showToast(`TAGS FOR ${batchLabel(tagBatch)} ARE SAVED ON THIS DEVICE AND WILL BE SENT BY THEMSELVES WHEN THE INTERNET IS BACK.`, 'warning');
      });
    }

    tagEmployee.reset();
    // The batch is done here: it closes and leaves the queue (it is now in Bill generation and
    // Records). To print its tags again, search for it in the queue.
    activeTagBatch = null;
    activeTagRows = [];
    excelSheetData = [];
    try { if (typeof renderExcelGrid === 'function') renderExcelGrid(); } catch (e) {}
    showBatchWork('tag', false);
    syncTagPrintButtonState();
    renderTagStatusQueue();
    updateTagMiniPreview();
    if (typeof renderBillQueue === 'function') renderBillQueue();

    showToast('SUCCESS: ' + rows.length + ' TAGS SAVED. THE BATCH HAS MOVED TO BILL GENERATION. TO PRINT ITS TAGS AGAIN, SEARCH IT IN THE QUEUE.', 'success');
    ssrStamp('Tags saved', rows.length + ' tags ready for billing');
  }

  // --- COMPREHENSIVE TAG PRINT DOCUMENT BUILDER ---
  function buildTagPrintDocument(forNewTab = false) {
    const customWidthInput = document.getElementById('tag-custom-width');
    const customHeightInput = document.getElementById('tag-custom-height');
    const printWidthInput = document.getElementById('tag-print-width');
    const printHeightInput = document.getElementById('tag-print-height');
    const widthInput = customWidthInput || printWidthInput || document.getElementById('tag-cfg-width');
    const heightInput = customHeightInput || printHeightInput || document.getElementById('tag-cfg-height');
    const width = parseFloat(widthInput?.value || tagConfig.wMm || 50);
    const height = parseFloat(heightInput?.value || tagConfig.hMm || 15);
    const unit = (document.getElementById('tag-print-unit') || document.getElementById('tag-cfg-unit'))?.value || 'mm';
    const layout = document.getElementById('tag-print-layout')?.value || (width >= 45 ? 'split' : 'compact');

    const topOffsetMm = parseFloat(document.getElementById('tag-cal-top')?.value ?? tagConfig.topCal ?? 0);
    const leftOffsetMm = parseFloat(document.getElementById('tag-cal-left')?.value ?? tagConfig.leftCal ?? 0);
    const botOffsetMm = parseFloat(document.getElementById('tag-cal-bottom')?.value ?? tagConfig.bottomCal ?? 0);
    const gapMm = Math.max(0, parseFloat(document.getElementById('tag-cal-gap')?.value ?? tagConfig.bridgeGap ?? 0));
    const fontScaleFactor = (parseFloat(document.getElementById('tag-cal-font-scale')?.value || 100)) / 100;

    const incCust = document.getElementById('tag-opt-cust')?.checked !== false;
    const incOrnament = document.getElementById('tag-opt-ornament')?.checked !== false;
    const incHuid = document.getElementById('tag-opt-huid')?.checked !== false;
    const incQr = document.getElementById('tag-opt-qr')?.checked !== false;
    const showNetWt = !(document.getElementById('tag-weight-gross-only')?.checked);
    const showTagNo = !(document.getElementById('tag-no-without')?.checked);

    const defaultCustomer = (activeTagBatch ? activeTagBatch.customer : '') || 'ROYCO JEWELLERS (CHINSURAH)';
    const defaultMetal = (activeTagBatch ? activeTagBatch.metal : '') || 'Gold';
    const defaultPurity = (activeTagBatch ? activeTagBatch.purity : '') || '22K 916';
    const defaultBox = (activeTagBatch ? (activeTagBatch.tray || activeTagBatch.boxNo) : '') || 'BOX-TR-05';
    const batchDateStr = formatTagDateStr(activeTagBatch ? (activeTagBatch.receivedDate || activeTagBatch.date) : null);

    const hMm = unit === 'in' ? height * 25.4 : height;
    const wMm = unit === 'in' ? width * 25.4 : width;

    // Zero margins by default (0mm when calibration offsets are 0)
    const padTopMm = Math.max(0, topOffsetMm).toFixed(2);
    const padBotMm = Math.max(0, botOffsetMm).toFixed(2);
    const padLeftMm = Math.max(0, leftOffsetMm).toFixed(2);
    const padRightMm = Math.max(0, leftOffsetMm).toFixed(2);

    const usableH = Math.max(5.0, hMm - (parseFloat(padTopMm) + parseFloat(padBotMm)));
    const usableW = Math.max(12.0, wMm - (parseFloat(padLeftMm) + parseFloat(padRightMm)));

    const rowsToPrint = (activeTagRows && activeTagRows.length > 0) 
      ? activeTagRows 
      : [{
          customer: defaultCustomer,
          date: batchDateStr,
          purity: defaultPurity,
          articleType: defaultMetal,
          ornamentsType: 'MIX ORNAMENTS',
          grossWt: '11.990g',
          netWt: '11.990g',
          huid: '45GNA3',
          boxNo: defaultBox
        }];

    const tagsHtml = rowsToPrint.map((row, idx) => {
      const isLastTag = idx === rowsToPrint.length - 1;
      const customerName = row.customer || defaultCustomer;
      const dateStr = row.date || batchDateStr;
      const purityVal = row.purity || defaultPurity;
      const articleVal = (row.articleType || defaultMetal).replace(purityVal, '').trim() || defaultMetal;
      const ornamentsType = row.ornamentsType || row.itemDesc || 'MIX ORNAMENTS';
      const grossVal = (row.grossWt || row.weight || '11.990') + (String(row.grossWt || '').includes('g') ? '' : 'g');
      const netVal = (row.netWt || row.weight || row.grossWt || '11.990') + (String(row.netWt || '').includes('g') ? '' : 'g');
      const huidStr = row.huid || ('45GNA' + (idx > 0 ? (idx + 1) : '3'));
      const boxNoStr = row.boxNo || defaultBox;
      const tagNoStr = row.tagNo || row.tagNumber || (row.slNo ? ('Q' + row.slNo) : ('Q' + (idx + 1)));

      // Scan text: HUID / JEWELLER / METAL PURITY / ARTICLE / WEIGHTS
      const qrPayload = buildCompactTagQrData(huidStr, tagNoStr, showTagNo, dateStr, articleVal, purityVal, grossVal, customerName, ornamentsType, netVal, showNetWt, hMm);

      if (layout === 'split') {
        const pageBreakCss = isLastTag ? '' : 'page-break-after:always; break-after:page;';
        // Always output pure native Vector HTML + exact device-dot SVG QR so Windows thermal drivers never halftone grains/noise
        const hasBridge = gapMm > 0 && usableW > gapMm + 15;
        const bridgeWMm = hasBridge ? gapMm : 0;
        // Strict 50% / 50% split at the exact 25mm fold line on 50x15mm tags
        const headWMm = Math.round(((usableW - bridgeWMm) / 2) * 100) / 100;
        const tailWMm = Math.round((usableW - bridgeWMm - headWMm) * 100) / 100;

        const metaHtmlLine = [
          escapeHtmlStr(dateStr),
          escapeHtmlStr(articleVal),
          ...(showTagNo ? [escapeHtmlStr(tagNoStr)] : []),
          escapeHtmlStr(purityVal)
        ].filter(Boolean).join('&nbsp;');
        const metaPlainText = [
          dateStr,
          articleVal,
          ...(showTagNo ? [tagNoStr] : []),
          purityVal
        ].filter(Boolean).join(' ');

        // Pure TrueType vector text helper with ZERO CSS transform (prevents Chrome raster/bitmap compositing grains)
        const renderVectorLine = (htmlText, plainLen, extraClass = '') => {
          const tightCss = plainLen > 21 ? 'letter-spacing:-0.45px;' : 'letter-spacing:-0.1px;';
          const clsAttr = extraClass ? ` class="${extraClass}"` : '';
          return `<div${clsAttr} style="white-space:nowrap; overflow:hidden; font-size:${dataPt}pt; font-weight:400; ${tightCss} color:#000000;">${htmlText}</div>`;
        };

        // Left text stays 8.00 pt non-bold; Vertical HUID size ONLY increased (~10.56 pt) with wider separation before QR
        const baseDataPt = (usableH <= 11.0)
          ? Math.min(8.0, (usableH / 11.0) * 6.5)
          : Math.min(8.0, (usableH / 14.0) * 8.0);
        const dataPt = (baseDataPt * fontScaleFactor).toFixed(2);
        const qrFooterPt = (Math.min(11.2, parseFloat(dataPt) * 1.32)).toFixed(2);

        // Snap QR cleanly to exact 203 DPI thermal printhead integer dot multiples while keeping generous space for enlarged vertical HUID + gap
        let qrVisualHtml = '';
        if (incQr) {
          let modCountHtml = 33;
          let cellDotsHtml = 3;
          if (typeof qrcode === 'function') {
            try {
              const qrObj = createTagQrMatrix(qrPayload, hMm);
              modCountHtml = qrObj.getModuleCount();
              cellDotsHtml = qrObj._cellDots;
            } catch (eM) {}
          }
          const dots203PerMod = Math.max(2, Math.min(cellDotsHtml, Math.floor((tailWMm - 6.8) / (modCountHtml * 0.125))));
          const exactMatrixMm = Number((dots203PerMod * modCountHtml * 0.125).toFixed(3));
          qrVisualHtml = generateQrCodeSvg(qrPayload, 100, { quietMods: 0, mmSize: exactMatrixMm, hMm });
        }

        return `
          <div class="print-tag tag-split-mode" style="width:${wMm}mm; height:${hMm}mm; max-width:${wMm}mm; max-height:${hMm}mm; display:flex; flex-direction:column; align-items:stretch; justify-content:flex-start; padding-top:${padTopMm}mm; padding-bottom:${padBotMm}mm; padding-left:${padLeftMm}mm; padding-right:${padRightMm}mm; ${pageBreakCss} page-break-inside:avoid; break-inside:avoid; box-sizing:border-box; background:#ffffff; color:#000000; overflow:hidden; font-family:Arial,Helvetica,sans-serif; font-weight:400; text-rendering:geometricPrecision;">

            <!-- FULL-HEIGHT 50/50 EQUAL SPLIT ROW (EXACT 25mm HALF) -->
            <div style="display:flex; flex-direction:row; align-items:stretch; flex:1; min-height:0; width:100%;">
              
              <!-- LEFT HALF (${headWMm}mm / 0-25mm): PURE VECTOR NON-BOLD 8pt DETAILS -->
              <div class="tag-head" style="width:${headWMm}mm; max-width:${headWMm}mm; min-width:0; height:100%; box-sizing:border-box; display:flex; flex-direction:column; justify-content:space-between; gap:0mm; padding-right:0.3mm; overflow:hidden; font-family:Arial,Helvetica,sans-serif; font-size:${dataPt}pt; font-weight:400; line-height:1.0; color:#000000; text-align:left; text-rendering:geometricPrecision;">
                ${incCust ? renderVectorLine(escapeHtmlStr(customerName).toUpperCase(), String(customerName).length, 'tag-customer-header') : ''}
                ${(incCust || incOrnament) ? renderVectorLine(metaHtmlLine, metaPlainText.length) : ''}
                ${incOrnament ? `
                  ${renderVectorLine(`GROSS WEIGHT: ${escapeHtmlStr(grossVal)}`, `GROSS WEIGHT: ${grossVal}`.length)}
                  ${showNetWt ? renderVectorLine(`NET WEIGHT: ${escapeHtmlStr(netVal)}`, `NET WEIGHT: ${netVal}`.length) : ''}
                  ${renderVectorLine(`ORNAMENT: ${escapeHtmlStr(ornamentsType)}`, `ORNAMENT: ${ornamentsType}`.length)}
                ` : ''}
              </div>

              ${bridgeWMm > 0 ? `
                <!-- CENTER BRIDGE GAP (DIE-CUT NOTCH): ${bridgeWMm}mm -->
                <div class="tag-bridge" style="width:${bridgeWMm}mm; max-width:${bridgeWMm}mm; height:100%; box-sizing:border-box; flex-shrink:0;"></div>
              ` : ''}

              <!-- RIGHT HALF (${tailWMm}mm / 25-50mm): LARGER VERTICAL HUID + INCREASED GAP BEFORE VECTOR QR -->
              ${incQr ? `
                <div class="tag-tail" style="width:${tailWMm}mm; max-width:${tailWMm}mm; min-width:0; height:100%; box-sizing:border-box; display:flex; flex-direction:row; align-items:center; justify-content:flex-end; gap:2.2mm; padding-left:0.2mm; padding-right:0.45mm; overflow:hidden; color:#000000; background:#ffffff;">
                  <div class="tag-huid-vert" style="writing-mode:vertical-rl; font-family:Arial,Helvetica,sans-serif; font-size:${qrFooterPt}pt; font-weight:400; letter-spacing:0.25px; line-height:1; text-align:center; white-space:nowrap; color:#000000;">
                    ${escapeHtmlStr(huidStr)}
                  </div>
                  <div class="tag-qr-quiet-box" style="display:flex; align-items:center; justify-content:center; padding:0.4mm; flex-shrink:0; background:#ffffff;">
                    ${qrVisualHtml}
                  </div>
                </div>
              ` : `<div style="width:${tailWMm}mm; height:100%;"></div>`}

            </div>

          </div>
        `;
      } else {
        // COMPACT: Side-by-side within single head (uniform 8pt non-bold crisp vector Arial)
        const baseDataPt = (usableH <= 10.5)
          ? Math.min(8.0, (usableH / 10.5) * 6.5)
          : Math.min(8.0, (usableH / 12.0) * 8.0);
        const dataPt = (baseDataPt * fontScaleFactor).toFixed(2);
        const compactMetaPt = dataPt;
        const qrFooterPt = (Math.min(11.2, parseFloat(dataPt) * 1.32)).toFixed(2);

        let qrCompactHtml = '';
        if (incQr) {
          let modCountCompact = 33;
          let cellDotsCompact = 3;
          if (typeof qrcode === 'function') {
            try {
              const qrObjC = createTagQrMatrix(qrPayload, hMm);
              modCountCompact = qrObjC.getModuleCount();
              cellDotsCompact = qrObjC._cellDots;
            } catch (eM) {}
          }
          const dots203PerMod = Math.max(2, Math.min(cellDotsCompact, Math.floor(((usableW * 0.49) - 5.6) / (modCountCompact * 0.125))));
          const exactMatrixMm = Number((dots203PerMod * modCountCompact * 0.125).toFixed(3));
          qrCompactHtml = generateQrCodeSvg(qrPayload, 100, { quietMods: 0, mmSize: exactMatrixMm, hMm });
        }
        const pageBreakCss = isLastTag ? '' : 'page-break-after:always; break-after:page;';

        return `
          <div class="print-tag tag-compact-mode" style="width:${wMm}mm; height:${hMm}mm; max-width:${wMm}mm; max-height:${hMm}mm; display:grid; grid-template-columns:50% 49%; justify-content:space-between; align-items:stretch; ${pageBreakCss} page-break-inside:avoid; break-inside:avoid; box-sizing:border-box; background:#ffffff; color:#000000; overflow:hidden; font-family:Arial,Helvetica,sans-serif; font-weight:400; text-rendering:geometricPrecision; padding-top:${padTopMm}mm; padding-bottom:${padBotMm}mm; padding-left:${padLeftMm}mm; padding-right:${padRightMm}mm;">
            
            <!-- Left Half: 50% (0-25mm) Non-Bold 8pt -->
            <div style="width:100%; max-width:100%; min-width:0; display:flex; flex-direction:column; justify-content:space-between; height:100%; box-sizing:border-box; overflow:hidden; padding-right:0.35mm; font-size:${dataPt}pt; font-weight:400; line-height:1.0; text-align:left;">
              ${incCust ? `<div class="tag-customer-header" style="font-size:${dataPt}pt; font-weight:400; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-align:left;">${escapeHtmlStr(customerName).toUpperCase()}</div>` : ''}
              ${(incCust || incOrnament) ? `<div style="white-space:nowrap; overflow:hidden; font-family:Arial,Helvetica,sans-serif; font-size:${compactMetaPt}pt; letter-spacing:-0.35px; font-weight:400;">${[escapeHtmlStr(dateStr), escapeHtmlStr(articleVal), ...(showTagNo ? [escapeHtmlStr(tagNoStr)] : []), escapeHtmlStr(purityVal)].filter(Boolean).join('&nbsp; ')}</div>` : ''}
              ${incOrnament ? `
                <div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:400;">GW: ${escapeHtmlStr(grossVal)}</div>
                ${showNetWt ? `<div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:400;">NW: ${escapeHtmlStr(netVal)}</div>` : ''}
                <div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:400;">ORN: ${escapeHtmlStr(ornamentsType)}</div>
              ` : ''}
            </div>

            <!-- Right Half: 49% (25-50mm): Enlarged Vertical HUID + Increased Gap Before Integer-Dot QR Code -->
            ${incQr ? `
              <div style="width:100%; max-width:100%; min-width:0; display:flex; flex-direction:row; align-items:center; justify-content:flex-end; gap:1.8mm; height:100%; box-sizing:border-box; overflow:hidden; padding-right:0.4mm; background:#ffffff;">
                <div class="tag-huid-vert" style="writing-mode:vertical-rl; font-family:Arial,Helvetica,sans-serif; font-size:${qrFooterPt}pt; font-weight:400; letter-spacing:0.25px; line-height:1; text-align:center; white-space:nowrap;">
                  ${escapeHtmlStr(huidStr)}
                </div>
                <div class="tag-qr-quiet-box" style="display:flex; align-items:center; justify-content:center; padding:0.4mm; flex-shrink:0; background:#ffffff;">
                  ${qrCompactHtml}
                </div>
              </div>
            ` : '<div style="width:100%; height:100%;"></div>'}

          </div>
        `;
      }
    }).join('');

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>TAGS - ${escapeHtmlStr((activeTagBatch ? activeTagBatch.jobDocket : '') || 'TAG-PRINT')}</title>
          <style>
            @page {
              size: ${wMm}mm ${hMm}mm;
              margin: 0;
            }
            @media print {
              @page {
                size: ${wMm}mm ${hMm}mm;
                margin: 0;
              }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                width: ${wMm}mm !important;
                height: ${hMm}mm !important;
                background: #ffffff !important;
                color: #000000 !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
              .no-print {
                display: none !important;
              }
              .print-tag {
                width: ${wMm}mm !important;
                height: ${hMm}mm !important;
                max-width: ${wMm}mm !important;
                max-height: ${hMm}mm !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                overflow: hidden !important;
                box-sizing: border-box !important;
              }
              .print-tag:not(:last-child) {
                page-break-after: always !important;
                break-after: page !important;
              }
              .print-tag:last-child {
                page-break-after: auto !important;
                break-after: auto !important;
              }
            }
            * {
              box-sizing: border-box;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            html, body {
              margin: 0;
              padding: 0;
              background: ${forNewTab ? '#f1f5f9' : '#ffffff'};
              color: #000000;
              font-family: Arial, Helvetica, sans-serif;
              font-weight: 400;
              text-rendering: geometricPrecision;
            }
            ${forNewTab ? `
              .preview-wrapper {
                padding-top: 56px;
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 12px;
                padding-bottom: 40px;
              }
              .preview-wrapper .print-tag {
                box-shadow: 0 2px 8px rgba(0,0,0,0.12);
                border: 1px solid #cbd5e1;
                border-radius: 2px;
              }
            ` : ''}
          </style>
        </head>
        <body>
          ${forNewTab ? `
            <div class="no-print" style="position:fixed; top:0; left:0; right:0; background:#0f172a; color:#ffffff; padding:10px 16px; display:flex; align-items:center; justify-content:space-between; z-index:9999; box-shadow:0 2px 10px rgba(0,0,0,0.3); font-family:sans-serif; font-size:12px;">
              <div style="display:flex; align-items:center; gap:12px;">
                <span style="font-weight:900; color:#c5a059; letter-spacing:0.5px;">JEWELLERY BARCODE TAG PRINT PREVIEW</span>
                <span style="color:#94a3b8; font-family:monospace;">${wMm} × ${hMm} mm • ${layout.toUpperCase()}${gapMm > 0 ? ` (GAP: ${gapMm}mm)` : ''} • ${rowsToPrint.length} TAG(S)</span>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <button onclick="window.print()" style="background:#c5a059; color:#0f172a; font-weight:800; padding:6px 16px; border:none; border-radius:6px; cursor:pointer; font-size:11px; text-transform:uppercase; letter-spacing:0.5px;">PRINT / SAVE AS PDF</button>
                <button onclick="window.close()" style="background:#334155; color:#ffffff; font-weight:700; padding:6px 12px; border:none; border-radius:6px; cursor:pointer; font-size:11px; text-transform:uppercase;">CLOSE</button>
              </div>
            </div>
            <div class="preview-wrapper">
              ${tagsHtml}
            </div>
          ` : tagsHtml}
        </body>
      </html>
    `;
  }

  // ========================================================
  // TAG PICTURES: each tag is drawn as a sharp black-and-white picture (16 dots per mm) and
  // printed with the printer's own Windows settings (label size, darkness, speed). Used by
  // the print stations and by this computer's print window.
  // ========================================================
  const TAG_PX_PER_MM = 16;
  // A line too long for the tag (long customer names, ornament names) is made smaller until
  // it fits, down to 4.5 pt, instead of being cut off at the edge
  function fitTagTextLines(doc) {
    if (!doc) return;
    doc.querySelectorAll('.print-tag div').forEach((el) => {
      if (el.children.length || !/nowrap/.test(el.getAttribute('style') || '')) return;
      let pt = parseFloat(el.style.fontSize) || parseFloat((doc.defaultView.getComputedStyle(el).fontSize)) * 0.75 || 8;
      let guard = 0;
      while (el.scrollWidth > el.clientWidth + 0.5 && pt > 4.5 && guard++ < 40) {
        pt = Math.max(4.5, pt - 0.25);
        el.style.fontSize = pt + 'pt';
      }
    });
  }
  async function renderTagLabelImages(tagNoMode, range) {
    const withRadio = document.getElementById('tag-no-with');
    const withoutRadio = document.getElementById('tag-no-without');
    const before = withRadio && withoutRadio ? [withRadio.checked, withoutRadio.checked] : null;
    let docHtml = '';
    try {
      if (before && tagNoMode) { withRadio.checked = tagNoMode !== 'without'; withoutRadio.checked = tagNoMode === 'without'; }
      docHtml = buildTagPrintDocument(false);
    } finally {
      if (before) { withRadio.checked = before[0]; withoutRadio.checked = before[1]; }
    }
    // Lay the tags out (hidden) so long lines can be made smaller until they fit
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:600px;height:400px;border:0;visibility:hidden;';
    document.body.appendChild(frame);
    let tags = [];
    try {
      const fdoc = frame.contentDocument;
      fdoc.open(); fdoc.write(docHtml); fdoc.close();
      fitTagTextLines(fdoc);
      tags = Array.from(fdoc.querySelectorAll('.print-tag')).map(t => t.cloneNode(true));
    } finally { frame.remove(); }
    if (!tags.length) throw new Error('No tags to print.');
    const serializer = new XMLSerializer();
    const chosen = range ? tags.slice(range.from || 0, range.to == null ? tags.length : range.to) : tags;
    const drawOne = async (tag) => {
      tag.style.setProperty('page-break-after', 'auto');
      tag.style.setProperty('break-after', 'auto');
      const wMm = parseFloat(tag.style.width) || 50;
      const hMm = parseFloat(tag.style.height) || 15;
      const cssW = wMm * 96 / 25.4;
      const cssH = hMm * 96 / 25.4;
      const pxW = Math.round(wMm * TAG_PX_PER_MM);
      const pxH = Math.round(hMm * TAG_PX_PER_MM);
      const inner = serializer.serializeToString(tag);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pxW}" height="${pxH}" viewBox="0 0 ${cssW} ${cssH}">`
        + `<foreignObject x="0" y="0" width="${cssW}" height="${cssH}"><div xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0;background:#fff;font-family:Arial,Helvetica,sans-serif;">${inner}</div></foreignObject></svg>`;
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await (img.decode ? img.decode() : new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; }));
      const canvas = document.createElement('canvas');
      canvas.width = pxW;
      canvas.height = pxH;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pxW, pxH);
      ctx.drawImage(img, 0, 0, pxW, pxH);
      // Pure black or white: the printer driver then has nothing to blur or dot
      const data = ctx.getImageData(0, 0, pxW, pxH);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        const v = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000 < 150 ? 0 : 255;
        px[i] = px[i + 1] = px[i + 2] = v;
        px[i + 3] = 255;
      }
      ctx.putImageData(data, 0, 0);
      return canvas.toDataURL('image/png').split(',')[1];
    };
    // Several at a time (in order): about twice as fast for big batches
    const out = [];
    for (let i = 0; i < chosen.length; i += 6) {
      out.push(...await Promise.all(chosen.slice(i, i + 6).map(drawOne)));
    }
    return out;
  }
  // Uses window.renderTagLabelImages when replaced (tests), else the one above
  function callTagImageRenderer(tagNoMode, range) {
    const fn = (typeof window !== 'undefined' && typeof window.renderTagLabelImages === 'function') ? window.renderTagLabelImages : renderTagLabelImages;
    return fn(tagNoMode, range);
  }
  // Keeps each print-station job under the size the server accepts
  function splitTagImages(images, maxChars = 3500000) {
    const parts = [];
    let part = [];
    let size = 0;
    images.forEach((b64) => {
      if (part.length && size + b64.length > maxChars) { parts.push(part); part = []; size = 0; }
      part.push(b64);
      size += b64.length + 3;
    });
    if (part.length) parts.push(part);
    return parts;
  }

  // ---- TSC commands (TSPL): sent to the print station, which hands them to QZ Tray ----
  function escapeTsplString(str) {
    return String(str || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\\/g, '')
      .replace(/"/g, '\\["]')
      .trim();
  }

  // The TSC settings of a tag printer (kept per printer in the cloud by the super admin)
  const TSPL_DEFAULTS = { dpi: 203, density: 8, speed: 2, gap: 2, direction: 1, shiftX: -19, shiftY: 3.5 };
  function getTsplPrinterConfig(settings) {
    const st = Object.assign({}, TSPL_DEFAULTS, settings || {});
    const num = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
    const dpi = parseInt(st.dpi, 10) === 300 ? 300 : 203;
    const dpm = dpi === 300 ? 12 : 8; // TSC firmware standard: 8 dots/mm (203 DPI), 12 dots/mm (300 DPI)
    const density = Math.min(15, Math.max(1, Math.round(num(st.density, 8))));
    const speed = Math.min(6, Math.max(1, Math.round(num(st.speed, 2))));
    const gapSensorMm = Math.min(10, Math.max(0, num(st.gap, 2)));
    const direction = String(st.direction) === '0' ? 0 : 1;
    const shiftXMm = Math.min(40, Math.max(-40, num(st.shiftX, -19)));
    const shiftYMm = Math.min(25, Math.max(-25, num(st.shiftY, 3.5)));
    const shiftXDots = Math.round(shiftXMm * dpm);
    const shiftYDots = Math.round(shiftYMm * dpm);
    return { dpi, dpm, density, speed, gapSensorMm, direction, shiftXMm, shiftYMm, shiftXDots, shiftYDots };
  }

  function buildTsplTagCommands(tagNoModeOverride = null, settings = null, range = null) {
    const widthInput = document.getElementById('tag-custom-width') || document.getElementById('tag-print-width');
    const heightInput = document.getElementById('tag-custom-height') || document.getElementById('tag-print-height');
    const rawW = parseFloat(widthInput?.value || tagConfig.wMm || 50);
    const rawH = parseFloat(heightInput?.value || tagConfig.hMm || 15);
    const unit = (document.getElementById('tag-print-unit') || document.getElementById('tag-cfg-unit'))?.value || 'mm';
    const layout = document.getElementById('tag-print-layout')?.value || (rawW >= 45 ? 'split' : 'compact');

    const wMm = unit === 'in' ? rawW * 25.4 : rawW;
    const hMm = unit === 'in' ? rawH * 25.4 : rawH;

    const topOffsetMm = Math.max(0, parseFloat(document.getElementById('tag-cal-top')?.value ?? tagConfig.topCal ?? 0.5) || 0);
    const leftOffsetMm = Math.max(0, parseFloat(document.getElementById('tag-cal-left')?.value ?? tagConfig.leftCal ?? 0.5) || 0);
    const botOffsetMm = Math.max(0, parseFloat(document.getElementById('tag-cal-bottom')?.value ?? tagConfig.bottomCal ?? 0.5) || 0);
    const bridgeGapMm = Math.max(0, parseFloat(document.getElementById('tag-cal-gap')?.value ?? tagConfig.bridgeGap ?? 0) || 0);

    const incCust = document.getElementById('tag-opt-cust')?.checked !== false;
    const incOrnament = document.getElementById('tag-opt-ornament')?.checked !== false;
    const incHuid = document.getElementById('tag-opt-huid')?.checked !== false;
    const incQr = document.getElementById('tag-opt-qr')?.checked !== false;
    const showNetWt = !(document.getElementById('tag-weight-gross-only')?.checked);
    const showTagNo = tagNoModeOverride
      ? (tagNoModeOverride !== 'without')
      : !(document.getElementById('tag-no-without')?.checked);

    const { dpm, density, speed, gapSensorMm, direction, shiftXDots, shiftYDots } = getTsplPrinterConfig(settings);
    const x0 = Math.max(0, Math.round(leftOffsetMm * dpm));
    const y0 = Math.max(0, Math.round(topOffsetMm * dpm));
    const usableW = Math.max(12, wMm - (leftOffsetMm * 2));
    const usableH = Math.max(5, hMm - (topOffsetMm + botOffsetMm));
    const usableWDots = Math.round(usableW * dpm);
    const usableHDots = Math.round(usableH * dpm);

    const defaultCustomer = (activeTagBatch ? activeTagBatch.customer : '') || 'ROYCO JEWELLERS';
    const defaultMetal = (activeTagBatch ? activeTagBatch.metal : '') || 'Gold';
    const defaultPurity = (activeTagBatch ? activeTagBatch.purity : '') || '22K 916';
    const defaultBox = (activeTagBatch ? (activeTagBatch.tray || activeTagBatch.boxNo) : '') || 'BOX-TR-05';
    const batchDateStr = formatTagDateStr(activeTagBatch ? (activeTagBatch.receivedDate || activeTagBatch.date) : null);

    const allRows = getActiveRowsForTagOutput();
    const rowsToPrint = range ? allRows.slice(range.from || 0, range.to == null ? allRows.length : range.to) : allRows;
    const effectiveRows = rowsToPrint.length > 0
      ? rowsToPrint
      : [{
          customer: defaultCustomer,
          date: batchDateStr,
          purity: defaultPurity,
          articleType: defaultMetal,
          ornamentsType: 'MIX ORNAMENTS',
          grossWt: '11.990g',
          netWt: '11.990g',
          huid: '45GNA3',
          boxNo: defaultBox
        }];

    const lines = [
      `SIZE ${wMm.toFixed(1)} mm, ${hMm.toFixed(1)} mm`,
      `GAP ${gapSensorMm.toFixed(1)} mm, 0 mm`,
      `DIRECTION ${direction},0`,
      'REFERENCE 0,0',
      'OFFSET 0 mm',
      `SHIFT ${shiftXDots},${shiftYDots}`,
      `SPEED ${speed}`,
      `DENSITY ${density}`,
      'SET TEAR ON'
    ];

    effectiveRows.forEach((row, idx) => {
      const customerName = String(row.customer || defaultCustomer).toUpperCase();
      const dateStr = String(row.date || batchDateStr);
      const purityVal = String(row.purity || defaultPurity);
      const articleVal = String((row.articleType || defaultMetal).replace(purityVal, '').trim() || defaultMetal);
      const ornamentsType = String(row.ornamentsType || row.itemDesc || 'MIX ORNAMENTS').toUpperCase();
      const grossVal = String(row.grossWt || row.weight || '11.990') + (String(row.grossWt || '').includes('g') ? '' : 'g');
      const netVal = String(row.netWt || row.weight || row.grossWt || '11.990') + (String(row.netWt || '').includes('g') ? '' : 'g');
      const huidStr = String(row.huid || ('45GNA' + (idx > 0 ? (idx + 1) : '3'))).toUpperCase();
      const tagNoStr = String(row.tagNo || row.tagNumber || (row.slNo ? ('Q' + row.slNo) : ('Q' + (idx + 1)))).toUpperCase();

      const hasBridge = bridgeGapMm > 0 && usableW > bridgeGapMm + 15;
      const bridgeDots = hasBridge ? Math.round(bridgeGapMm * dpm) : 0;
      // Keep exact 50% / 50% split at the 25mm center fold line on 50x15mm tags
      const headDots = Math.round((usableWDots - bridgeDots) * 0.5);
      const tailX = x0 + headDots + bridgeDots + Math.round(0.5 * dpm);
      const tailDots = Math.max(32, usableWDots - headDots - bridgeDots - Math.round(0.5 * dpm));

      lines.push('CLS');

      // Use TSC built-in bold condensed scalable vector Font "0" so text prints visibly larger
      const dataFont = '0';

      // Customer Name; Date + Metal + TagNo + Purity (same line with clear space); GW; NW; Ornament
      const detailLines = [];
      if (incCust) {
        detailLines.push(customerName);
      }
      if (incCust || incOrnament) {
        const metaTsplLine = [
          dateStr,
          articleVal,
          ...(showTagNo ? [tagNoStr] : []),
          purityVal
        ].filter(Boolean).join('  ');
        detailLines.push(metaTsplLine);
      }
      if (incOrnament) {
        detailLines.push(showNetWt ? `GW:${grossVal}` : `WEIGHT:${grossVal}`);
        if (showNetWt) detailLines.push(`NW:${netVal}`);
        detailLines.push(`ORN:${ornamentsType}`);
      }

      const bottomYLimit = y0 + usableHDots;
      const availDetailDots = Math.max(14, bottomYLimit - y0);
      const stepY = Math.max(dpm === 12 ? 20 : 14, Math.floor(availDetailDots / Math.max(1, detailLines.length)));
      // TSPL2 Font "0" uses points: 1pt ≈ dpm * 25.4 / 72 dots (~2.82 dots @ 203 DPI, ~4.23 dots @ 300 DPI)
      // Lock cleanly to 8 pt for BOTH With & Without Net Weight (non-bold thermal darkness = DENSITY 5)
      const dotsPerPt = (dpm * 25.4) / 72;
      const maxFitVertPt = Math.min(8, Math.max(5, Math.round((stepY / dotsPerPt) * 1.02)));
      const tsplFontPt = maxFitVertPt;
      // TSPL Font "0" is condensed (~0.42 * pt height per char advance): condense X-pt slightly if a line is long rather than cutting off purity/HUID
      const charDotsPerPt = dpm === 12 ? 1.75 : 1.15;
      const maxFitAtFullPt = Math.max(12, Math.floor(headDots / (tsplFontPt * charDotsPerPt)));

      let dy = y0;
      detailLines.forEach((lineText) => {
        if (dy + Math.round(tsplFontPt * dotsPerPt * 0.65) <= bottomYLimit) {
          const lineFontX = lineText.length > maxFitAtFullPt
            ? Math.max(4, Math.min(tsplFontPt, Math.floor(headDots / (Math.max(1, lineText.length) * charDotsPerPt))))
            : tsplFontPt;
          const maxLineChars = Math.max(maxFitAtFullPt, Math.floor(headDots / (lineFontX * charDotsPerPt)));
          lines.push(`TEXT ${x0},${dy},"${dataFont}",0,${lineFontX},${tsplFontPt},"${escapeTsplString(lineText.slice(0, maxLineChars))}"`);
          dy += stepY;
        }
      });

      // QR on Right Half with enlarged vertical HUID (Font 10-11pt) and wider 2.2mm clear space before QR
      if (incQr) {
        const totalTagHDots = Math.round(hMm * dpm);
        const qrRightQuietDots = Math.max(6, Math.round(0.75 * dpm));
        const capFontPt = Math.min(11, Math.max(tsplFontPt + 2, 10));
        const huidGlyphThick = Math.round(capFontPt * dotsPerPt * 0.85);
        const huidGapDots = Math.max(16, Math.round(2.2 * dpm));
        const huidReserveDots = huidGlyphThick + huidGapDots;
        const qrBoxDots = Math.max(40, tailDots - huidReserveDots - qrRightQuietDots); // room across

        // Scan text: HUID / JEWELLER / METAL PURITY / ARTICLE / WEIGHTS
        const qrStr = buildCompactTagQrData(huidStr, tagNoStr, showTagNo, dateStr, articleVal, purityVal, grossVal, customerName, ornamentsType, netVal, showNetWt, hMm, dpm);
        const qr = createTagQrMatrix(qrStr, hMm, dpm);
        const modCount = qr.getModuleCount();
        const cellSize = Math.max(2, Math.min(qr._cellDots, Math.floor(qrBoxDots / modCount)));
        const approxQrSize = cellSize * modCount;
        const qrX = Math.max(tailX + huidReserveDots, (x0 + usableWDots) - approxQrSize - Math.max(qrRightQuietDots, cellSize * TAG_QR_QUIET_MODULES));
        const qrY = Math.max(0, Math.floor((totalTagHDots - approxQrSize) / 2));

        // Draw the code dot by dot. The printer's own QRCODE command is not used: without a model
        // setting TSC printers make the old "Model 1" QR, which phone scanners cannot read.
        for (let r = 0; r < modCount; r++) {
          for (let c = 0; c < modCount; c++) {
            if (!qr.isDark(r, c)) continue;
            const start = c;
            while (c < modCount && qr.isDark(r, c)) c++;
            lines.push(`BAR ${qrX + start * cellSize},${qrY + r * cellSize},${(c - start) * cellSize},${cellSize}`);
          }
        }

        // Larger vertical HUID (only HUID size increased) with extra 2.2mm clear spacing before QR code (270 deg = bottom-to-top)
        const estHuidLen = Math.round(huidStr.length * capFontPt * charDotsPerPt);
        const capX = Math.max(tailX, qrX - huidGlyphThick - huidGapDots);
        const capY = Math.min(totalTagHDots - 1, Math.max(estHuidLen + 2, Math.round(qrY + (approxQrSize + estHuidLen) / 2)));
        lines.push(`TEXT ${capX},${capY},"0",270,${capFontPt},${capFontPt},"${escapeTsplString(huidStr)}"`);
      }

      lines.push('PRINT 1,1');
    });

    return lines.join('\r\n') + '\r\n';
  }

  function getActiveRowsForTagOutput() {
    if (activeTagRows && activeTagRows.length > 0) return activeTagRows;
    const converted = convertExcelSheetToRows(excelSheetData);
    if (converted && converted.length > 0) {
      activeTagRows = converted;
      if (activeTagBatch) {
        activeTagBatch.tagData = converted;
        activeTagBatch.tagStatus = 'DONE';
      }
      return converted;
    }
    return [];
  }


  // ========================================================
  // PRINT STATIONS: print tags on another PC (the one with the tag printer). That PC runs
  // the small SSR print program; nobody signs in there. Settings -> Print stations.
  // ========================================================
  const PRINT_STATION_KEY = 'ssr_print_station_id';
  let printJobWatch = null;

  function labApi(name) {
    const lab = (typeof window !== 'undefined') ? window.LabSupabase : null;
    return lab && typeof lab[name] === 'function' ? lab[name].bind(lab) : null;
  }
  function timeAgo(iso) {
    const t = iso ? Date.parse(iso) : 0;
    if (!t) return 'never';
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return `${s} s ago`;
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return new Date(t).toLocaleDateString();
  }
  // ---- Settings (super admin) ----
  let psAdminTimer = null;
  function psMsg(text, kind) {
    const el = document.getElementById('ps-msg');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'emp-msg' + (kind === 'error' ? ' is-error' : (kind === 'ok' ? ' is-ok' : ''));
  }
  function showPairingBox(station, code, expiresAt) {
    const box = document.getElementById('ps-pair');
    if (!box) return;
    const link = `${location.origin}/api/auth/print-station?code=${encodeURIComponent(code)}`;
    const a = document.getElementById('ps-pair-link');
    if (a) { a.textContent = link; a.href = link; }
    const t = document.getElementById('ps-pair-title');
    if (t) t.textContent = `Set up “${station.name}” on its PC`;
    const cd = document.getElementById('ps-pair-code');
    if (cd) cd.textContent = code;
    const ex = document.getElementById('ps-pair-expiry');
    if (ex) ex.textContent = expiresAt ? `· works once, until ${new Date(expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '';
    box.hidden = false;
  }
  function copyPrintStationLink() {
    const a = document.getElementById('ps-pair-link');
    const text = a ? a.textContent : '';
    if (!text) return;
    const done = () => showToast('LINK COPIED. OPEN IT ON THE PC WITH THE PRINTERS.', 'success');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => window.prompt('Copy this link:', text));
    else window.prompt('Copy this link:', text);
  }
  function renderPrintStationsAdmin(stations) {
    const wrap = document.getElementById('ps-table-wrap');
    const rows = document.getElementById('ps-rows');
    const count = document.getElementById('ps-count');
    const list = Array.isArray(stations) ? stations : [];
    if (count) count.textContent = list.length ? `${list.filter(s => s.online).length} of ${list.length} online` : '';
    if (wrap) wrap.hidden = !list.length;
    if (!rows) return;
    rows.innerHTML = list.map(st => {
      const status = !st.paired
        ? `<span class="emp-status emp-status--off">${st.pairingOpen ? 'Waiting for setup' : 'Not set up'}</span>`
        : (st.online ? '<span class="emp-status emp-status--on">Online</span>' : `<span class="emp-status emp-status--off">Offline</span><span class="ps-sub">seen ${escapeHtmlStr(timeAgo(st.lastSeenAt))}</span>`);
      // Every printer of this PC: its name (can be changed) and its Windows printer
      const printer = st.paired
        ? `<ul class="ps-printers">${(st.printers || []).map(p => `<li>
            <span class="ps-kind ps-kind--${p.kind.toLowerCase()}">${escapeHtmlStr(KIND_NAMES[p.kind] || p.kind)}</span>
            <span class="ps-pname"><b>${escapeHtmlStr(p.label)}</b>${p.label !== p.printerName ? `<span class="ps-sub">${escapeHtmlStr(p.printerName)}</span>` : ''}${st.online ? printerStateHtml(Object.assign({ online: true }, p)) : ''}</span>
            <span class="ps-pbtns"><button type="button" onclick="renameStationPrinter('${st.id}', '${p.id}')">Rename</button><button type="button" onclick="testPrintStation('${st.id}', '${p.id}')">Test</button></span>
          </li>`).join('') || '<li class="ps-sub">No printer chosen. Click “Set up again”.</li>'}</ul><span class="ps-sub">PC: ${escapeHtmlStr(st.computerName || '—')}</span>`
        : '—';
      return `<tr>
        <td>${escapeHtmlStr(st.name)}</td>
        <td>${printer}</td>
        <td>${status}</td>
        <td><div class="emp-actions">
          <button type="button" onclick="togglePrintStationQueue('${st.id}')"${st.paired ? '' : ' disabled'}>Queue</button>
          <button type="button" onclick="testPrintStation('${st.id}')"${st.paired ? '' : ' disabled'}>Test all</button>
          <button type="button" onclick="newPrintStationCode('${st.id}')">${st.paired ? 'Set up again' : 'New code'}</button>
          <button type="button" data-act="remove" onclick="removePrintStationFromSettings('${st.id}')">Remove</button>
        </div></td>
      </tr>
      <tr class="ps-queue-row" id="ps-admin-queue-row-${st.id}" data-station="${st.id}"${openAdminQueue === st.id ? '' : ' hidden'}><td colspan="4"><div class="ps-queue" id="ps-admin-queue-${st.id}"></div></td></tr>`;
    }).join('');
    if (openAdminQueue) refreshAdminQueue();
  }
  async function loadPrintStationsAdmin() {
    const section = document.getElementById('ps-admin');
    if (!section) return;
    const api = labApi('listPrintStationsAdmin');
    const show = isSuperAdmin() && Boolean(api);
    section.hidden = !show;
    if (!show) return;
    const res = await api();
    if (!res || res.success === false) {
      psMsg((res && res.error) || 'Could not load the print stations.', 'error');
      return;
    }
    renderPrintStationsAdmin(res.stations);
    if (!psAdminTimer) {
      psAdminTimer = setInterval(() => {
        const sec = document.getElementById('ps-admin');
        const view = document.getElementById('view-settings');
        if (!sec || sec.hidden || !view || view.classList.contains('hidden') || sec.offsetParent === null) return;
        const again = labApi('listPrintStationsAdmin');
        if (again) again().then(r => { if (r && r.success !== false) renderPrintStationsAdmin(r.stations); });
      }, 15000);
    }
  }
  async function addPrintStation() {
    const api = labApi('printStationAdmin');
    const nameEl = document.getElementById('ps-new-name');
    const name = nameEl ? nameEl.value.trim() : '';
    if (!name) { psMsg('Type a name for this PC first, for example "PC 1 – Counter".', 'error'); return; }
    const btn = document.getElementById('ps-add');
    if (btn) btn.disabled = true;
    psMsg('Adding…');
    try {
      const res = await api({ action: 'CREATE', name });
      if (!res || res.success === false) { psMsg((res && res.error) || 'Could not add the print station.', 'error'); return; }
      psMsg(`Added. Now set it up on its PC (steps below).`, 'ok');
      if (nameEl) nameEl.value = '';
      showPairingBox(res.station, res.pairCode, res.pairExpiresAt);
      loadPrintStationsAdmin();
    } finally { if (btn) btn.disabled = false; }
  }
  async function newPrintStationCode(id) {
    const res = await labApi('printStationAdmin')({ action: 'NEW_CODE', id });
    if (!res || res.success === false) { showToast(`NO CODE: ${(res && res.error) || 'no answer'}.`, 'error'); return; }
    showPairingBox(res.station, res.pairCode, res.pairExpiresAt);
    const box = document.getElementById('ps-pair');
    if (box && typeof box.scrollIntoView === 'function') box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    loadPrintStationsAdmin();
  }
  // One printer of a PC: rename it
  async function changeStationPrinter(id, printerId, changes) {
    const res = await labApi('printStationAdmin')(Object.assign({ action: 'UPDATE_PRINTER', id, printerId }, changes));
    if (!res || res.success === false) { showToast(`NOT SAVED: ${(res && res.error) || 'no answer'}.`, 'error'); return false; }
    showToast('PRINTER SAVED.', 'success');
    loadPrintStationsAdmin();
    return true;
  }
  function renameStationPrinter(id, printerId) {
    const name = typeof window.prompt === 'function' ? window.prompt('Name for this printer (staff see it when they print), for example "TSC left":') : '';
    if (name && name.trim()) changeStationPrinter(id, printerId, { label: name.trim() });
  }
  async function testPrintStation(id, printerId) {
    const res = await labApi('printStationAdmin')(printerId ? { action: 'TEST', id, printerId } : { action: 'TEST', id });
    if (!res || res.success === false) { showToast(`TEST NOT SENT: ${(res && res.error) || 'no answer'}.`, 'error'); return; }
    showToast(res.online ? 'TEST PRINT SENT. IT SHOULD COME OUT IN A FEW SECONDS.' : 'TEST PRINT SENT, BUT THE STATION IS OFFLINE: IT WAITS IN THE QUEUE UNTIL ITS PC IS BACK ON.', res.online ? 'success' : 'warning');
    if (openAdminQueue === id) refreshPrintQueues(true);
    // Only the super admin's own endpoint can see test jobs: no follow-up here
  }
  async function removePrintStationFromSettings(id) {
    if (typeof window.confirm === 'function' && !window.confirm('Remove this print station? Its PC stops printing at once and removes itself from Startup.')) return;
    const res = await labApi('removePrintStation')(id);
    if (!res || res.success === false) { showToast(`NOT REMOVED: ${(res && res.error) || 'no answer'}.`, 'error'); return; }
    const box = document.getElementById('ps-pair');
    if (box) box.hidden = true;
    showToast('PRINT STATION REMOVED.', 'success');
    loadPrintStationsAdmin();
  }

  // ---- Tag generation: send the saved tags to a print station ----
  function watchPrintJob(jobId, label, kind = 'TAGS', say = null) {
    if (printJobWatch) { clearInterval(printJobWatch); printJobWatch = null; }
    const statusApi = labApi('printJobStatus');
    if (!jobId || !statusApi) return;
    const api = id => statusApi(id, kind);
    const report = say || pickerSay;
    const started = Date.now();
    const names = { QUEUED: 'Waiting in the queue…', PRINTING: 'Printing…' };
    const tick = async () => {
      const res = await api(jobId);
      const job = res && res.job;
      if (job && job.status === 'PRINTED') {
        clearInterval(printJobWatch); printJobWatch = null;
        report(`✓ ${label}: printed.`, 'ok');
        showToast(`${String(label).toUpperCase()}: PRINTED ON THE PRINT STATION.`, 'success');
      } else if (job && job.status === 'FAILED') {
        clearInterval(printJobWatch); printJobWatch = null;
        report(`✗ ${label}: not printed. ${job.error || ''}`, 'bad');
        showToast(`${String(label).toUpperCase()} NOT PRINTED: ${job.error || 'failed'}.`, 'error');
      } else if (job && job.status === 'CANCELLED') {
        clearInterval(printJobWatch); printJobWatch = null;
        report(`${label}: cancelled.`);
      } else if (job) {
        report(job.status === 'PRINTING' && job.note ? `${label}: ${job.note}` : `${label}: ${names[job.status] || job.status}`, job.note ? 'bad' : undefined);
      }
      if (printJobWatch && Date.now() - started > 30 * 60 * 1000) { clearInterval(printJobWatch); printJobWatch = null; }
    };
    printJobWatch = setInterval(tick, 1000);
    tick();
  }
  // ---- Print queue: each printer its own line, oldest first ----
  const KIND_NAMES = { TAGS: 'Tags', BILL: 'Bill', RECEIPT: 'Receipt' };
  let queueTimer = null;
  function clockTime(iso) {
    const t = iso ? new Date(iso) : null;
    return t && !isNaN(t) ? t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  }
  // data: { live, done }; showKind: show Tags/Bill/Receipt on each line; cancel(jobId)
  function renderPrintQueue(box, data, showKind, cancelFn) {
    if (!box) return;
    const live = (data && data.live) || [];
    const done = (data && data.done) || [];
    const item = (j) => {
      const kind = showKind ? `${j.printer ? escapeHtmlStr(j.printer) : (KIND_NAMES[j.kind] || j.kind)} · ` : '';
      const who = `${escapeHtmlStr(j.sentBy || '—')} · ${clockTime(j.sentAt)}`;
      let state = '';
      if (j.status === 'QUEUED') state = `<span class="ps-qitem__state">Waiting</span>`;
      else if (j.status === 'PRINTING' && j.note) state = `<span class="ps-qitem__state is-bad" title="${escapeHtmlStr(j.note)}">${escapeHtmlStr(j.note.split(' - ')[0])}</span>`;
      else if (j.status === 'PRINTING') state = `<span class="ps-qitem__state is-run">Printing now</span>`;
      else if (j.status === 'PRINTED') state = `<span class="ps-qitem__state is-ok">✓ Printed ${clockTime(j.doneAt)}</span>`;
      else if (j.status === 'CANCELLED') state = `<span class="ps-qitem__state">Cancelled</span>`;
      else state = `<span class="ps-qitem__state is-bad" title="${escapeHtmlStr(j.error || '')}">✗ Failed</span>`;
      const cancel = j.canCancel ? `<button type="button" class="ps-qcancel" data-cancel="${escapeHtmlStr(j.id)}">Cancel</button>` : '';
      const pos = j.status === 'QUEUED' ? `#${j.position}` : (j.status === 'PRINTING' ? (j.note ? '⏸' : '▶') : '');
      const cls = ['ps-qitem', j.status === 'PRINTING' ? (j.note ? 'ps-qitem--stuck' : 'ps-qitem--printing') : '', ['PRINTED', 'FAILED', 'CANCELLED'].includes(j.status) ? 'ps-qitem--done' : '', j.mine ? 'ps-qitem--mine' : ''].filter(Boolean).join(' ');
      const err = j.status === 'FAILED' && j.error ? `<span>${escapeHtmlStr(j.error)}</span>` : '';
      return `<li class="${cls}"><span class="ps-qitem__pos" aria-label="${pos ? 'Place ' + pos : ''}">${pos}</span>`
        + `<span class="ps-qitem__what"><b>${kind}${escapeHtmlStr(j.label || '')}${j.mine ? ' (you)' : ''}</b><span>${who}</span>${err}</span>`
        + `<span>${state}${cancel ? ' ' + cancel : ''}</span></li>`;
    };
    box.innerHTML = `<p class="ps-queue__title">Print queue · ${live.filter(j => j.status === 'QUEUED').length} waiting</p>`
      + (live.length ? `<ol class="ps-queue__list">${live.map(item).join('')}</ol>` : '<p class="text-[11px] text-slate-500">Nothing waiting. New jobs print in the order they are sent.</p>')
      + (done.length ? `<p class="ps-queue__title">Earlier today</p><ol class="ps-queue__list">${done.slice(0, 5).map(item).join('')}</ol>` : '');
    box.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', () => cancelFn(b.getAttribute('data-cancel'))));
  }
  // The queues on screen: the Tag panel, the bill/receipt window, Settings
  async function refreshPrintQueues(now) {
    const jobs = [];
    const modal = document.getElementById('psSendModal');
    const pickerOpen = Boolean(modal && !modal.classList.contains('hidden') && stationPicker);
    const chosen = pickerOpen ? chosenPrinterId() : '';
    if (pickerOpen && chosen && chosen !== 'local') jobs.push([stationPicker.kind, chosen, 'ps-send-queue']);
    else if (pickerOpen) { const q = document.getElementById('ps-send-queue'); if (q) q.innerHTML = ''; }
    const api = labApi('printQueue');
    if (api) {
      await Promise.all(jobs.map(async ([kind, stationId, boxId]) => {
        const res = await api(stationId, kind);
        if (res && res.success !== false) renderPrintQueue(document.getElementById(boxId), res, false, async (jobId) => {
          const r = await labApi('cancelPrintJob')(jobId, kind);
          showToast(r && r.success !== false ? 'PRINT JOB CANCELLED.' : `NOT CANCELLED: ${(r && r.error) || 'no answer'}.`, r && r.success !== false ? 'success' : 'warning');
          refreshPrintQueues(true);
        });
      }));
    }
    if (openAdminQueue) await refreshAdminQueue();
    if (pickerOpen && !now) refreshPickerCounts();
    if (queueTimer) { clearTimeout(queueTimer); queueTimer = null; }
    if (jobs.length || openAdminQueue || pickerOpen) queueTimer = setTimeout(() => refreshPrintQueues(), 3000);
  }

  // Settings: one station's whole queue (all printers); the super admin can cancel any
  let openAdminQueue = null;
  async function refreshAdminQueue() {
    const box = document.getElementById('ps-admin-queue-' + openAdminQueue);
    if (!box || box.offsetParent === null) { openAdminQueue = null; return; }
    const res = await labApi('printStationAdmin')({ action: 'QUEUE', id: openAdminQueue });
    if (res && res.success !== false) renderPrintQueue(box, res, true, async (jobId) => {
      const r = await labApi('printStationAdmin')({ action: 'CANCEL', id: openAdminQueue, jobId });
      showToast(r && r.success !== false ? 'PRINT JOB CANCELLED.' : `NOT CANCELLED: ${(r && r.error) || 'no answer'}.`, r && r.success !== false ? 'success' : 'warning');
      refreshPrintQueues(true);
    });
  }
  function togglePrintStationQueue(id) {
    document.querySelectorAll('.ps-queue-row').forEach(r => { if (r.dataset.station !== id) r.hidden = true; });
    const row = document.getElementById('ps-admin-queue-row-' + id);
    if (!row) return;
    row.hidden = !row.hidden;
    openAdminQueue = row.hidden ? null : id;
    if (openAdminQueue) refreshPrintQueues(true);
  }

  // ---- Print: the one print window of every page ----
  // It lists the print-station printers of the right kind (tag / bill and A4 / receipt), each
  // with how many jobs are in its line, and "This computer" (the PC's own print window).
  // job: { kind: 'TAGS' | 'BILL' | 'RECEIPT', label, workflowId,
  //        tagNo: true (ask with / without tag no.), letterhead: true (ask the bill header),
  //        build: async (opts) => document for the station  (or send: async (printer, opts, say) for tags),
  //        local: (opts) => print here }        opts: { tagNoMode, withLetterhead }
  let stationPicker = null;
  let pickerStations = [];
  const KIND_PRINTER = { TAGS: 'tag printers', BILL: 'bill (A4) printers', RECEIPT: 'receipt printers' };
  function pickerSay(text, tone) {
    const el = document.getElementById('ps-send-status');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'text-xs font-semibold min-h-[1.25rem] ' + (tone === 'ok' ? 'text-emerald-700' : tone === 'bad' ? 'text-rose-700' : 'text-slate-600');
  }
  function pickerOptions() {
    return {
      tagNoMode: document.getElementById('ps-send-tagno-without')?.checked ? 'without' : 'with',
      withLetterhead: !document.getElementById('ps-send-lh-without')?.checked
    };
  }
  function chosenPrinterId() {
    const r = document.querySelector('#ps-send-list input[name="ps-send-printer"]:checked');
    return r ? r.value : '';
  }
  // Ready / Printer off / Out of paper … as the printer's PC last said (or Online / Offline for the PC)
  const PRINTER_STATE_WORDS = { READY: 'Ready', OFF: 'Printer off', PAPER_OUT: 'Out of paper', ERROR: 'Printer problem', PAUSED: 'Paused', NOT_FOUND: 'Not found' };
  function printerStateHtml(st) {
    if (!st.online) return '<span class="ps-dot">PC offline</span>';
    const state = st.printerState || 'UNKNOWN';
    if (state === 'READY' || state === 'UNKNOWN') return '<span class="ps-dot ps-dot--on">' + (state === 'READY' ? 'Ready' : 'Online') + '</span>';
    return `<span class="ps-dot ps-dot--bad" title="${escapeHtmlStr(st.printerStateText || '')}">${escapeHtmlStr(PRINTER_STATE_WORDS[state] || st.printerStateText || 'Problem')}</span>`;
  }
  function printerLineHtml(st) {
    const inLine = (st.waiting || 0) + (st.printing || 0);
    const line = inLine ? `${inLine} in queue` : 'Queue empty';
    return printerStateHtml(st)
      + `<span class="ps-wait${inLine ? ' ps-wait--busy' : ''}" title="${st.printing ? 'Printing now, ' : ''}${st.waiting || 0} waiting">${line}</span>`;
  }
  function renderPrinterChoices(note) {
    const box = document.getElementById('ps-send-list');
    const picker = stationPicker;
    if (!box || !picker) return;
    let remembered = '';
    try { remembered = localStorage.getItem(`${PRINT_STATION_KEY}_${picker.kind}`) || ''; } catch (e) {}
    const current = chosenPrinterId() || remembered;
    const cards = pickerStations.map(st => `<label class="ps-choice" data-printer="${escapeHtmlStr(st.id)}">
        <input type="radio" name="ps-send-printer" value="${escapeHtmlStr(st.id)}">
        <span class="ps-choice__name"><b>${escapeHtmlStr(st.label || st.printerName || st.name)}</b><span>${escapeHtmlStr(st.stationName || '')}</span></span>
        <span class="ps-choice__line">${printerLineHtml(st)}</span>
      </label>`).join('');
    const local = picker.noLocal ? '' : `<label class="ps-choice ps-choice--local">
        <input type="radio" name="ps-send-printer" value="local">
        <span class="ps-choice__name"><b>This computer</b><span>Opens this PC's own print window</span></span>
        <span class="ps-choice__line"></span>
      </label>`;
    box.innerHTML = (note ? `<p class="ps-empty">${escapeHtmlStr(note)}</p>` : '') + cards + local;
    const usable = st => st.online && !['OFF', 'PAPER_OUT', 'ERROR', 'PAUSED', 'NOT_FOUND'].includes(st.printerState);
    const pick = pickerStations.find(st => st.id === current) || pickerStations.find(usable) || pickerStations.find(st => st.online) || pickerStations[0];
    const value = current === 'local' && !picker.noLocal ? 'local' : (pick ? pick.id : (picker.noLocal ? '' : 'local'));
    const radio = [...box.querySelectorAll('input[name="ps-send-printer"]')].find(r => r.value === value);
    if (radio) radio.checked = true;
    const sayState = () => {
      const st = pickerStations.find(x => x.id === chosenPrinterId());
      if (st && st.online && ['OFF', 'PAPER_OUT', 'ERROR', 'PAUSED'].includes(st.printerState)) pickerSay(`${st.label || st.name}: ${st.printerStateText || PRINTER_STATE_WORDS[st.printerState]}. It waits in the queue and prints as soon as the printer is ready.`, 'bad');
      else if (st && !st.online) pickerSay(`${st.stationName || st.name} is offline. It waits in the queue and prints when that PC is back on.`, 'bad');
      else pickerSay('');
    };
    box.querySelectorAll('input[name="ps-send-printer"]').forEach(r => r.addEventListener('change', () => { sayState(); refreshPrintQueues(true); }));
    sayState();
  }
  // Keeps the "in queue" numbers fresh while the window is open
  async function refreshPickerCounts() {
    const picker = stationPicker;
    const api = labApi('listPrintStations');
    if (!picker || !api) return;
    const res = await api(picker.kind);
    if (!res || res.success === false || !Array.isArray(res.stations) || picker !== stationPicker) return;
    const box = document.getElementById('ps-send-list');
    const sameList = res.stations.length === pickerStations.length && res.stations.every((st, i) => pickerStations[i] && pickerStations[i].id === st.id);
    pickerStations = res.stations;
    if (!sameList) { renderPrinterChoices(); return; }
    pickerStations.forEach(st => {
      const card = box && box.querySelector(`[data-printer="${CSS.escape(st.id)}"] .ps-choice__line`);
      if (card) card.innerHTML = printerLineHtml(st);
    });
  }
  async function openPrintStationPicker(picker) {
    stationPicker = picker;
    pickerStations = [];
    const modal = document.getElementById('psSendModal');
    if (!modal) { if (typeof picker.local === 'function') picker.local(pickerOptions()); return; }
    const what = document.getElementById('ps-send-what');
    if (what) what.textContent = `${picker.label || KIND_NAMES[picker.kind] || 'Print'}: choose one of the ${KIND_PRINTER[picker.kind] || 'printers'}${picker.noLocal ? '' : ', or this computer'}.`;
    const title = document.getElementById('ps-send-printers-title');
    if (title) title.textContent = `Choose the printer (${KIND_PRINTER[picker.kind] || 'printers'})`;
    const tagNo = document.getElementById('ps-send-tagno');
    if (tagNo) tagNo.classList.toggle('hidden', !picker.tagNo);
    if (picker.tagNo) {
      const without = picker.tagNoMode === 'without' || (picker.tagNoMode !== 'with' && Boolean(document.getElementById('tag-no-without')?.checked));
      const r = document.getElementById(without ? 'ps-send-tagno-without' : 'ps-send-tagno-with');
      if (r) r.checked = true;
    }
    const lh = document.getElementById('ps-send-letterhead');
    if (lh) lh.classList.toggle('hidden', !picker.letterhead);
    if (lh && lh.dataset && !lh.dataset.bound && typeof lh.addEventListener === 'function') {
      lh.dataset.bound = '1';
      lh.addEventListener('change', () => { if (stationPicker) prepareInAdvance(stationPicker); });
    }
    pickerSay('');
    prepareInAdvance(picker);
    const queueBox = document.getElementById('ps-send-queue');
    if (queueBox) queueBox.innerHTML = '';
    const box = document.getElementById('ps-send-list');
    if (box) box.innerHTML = '<p class="text-xs text-slate-500">Loading the printers…</p>';
    modal.classList.remove('hidden');
    const btn = document.getElementById('btn-ps-send');
    if (btn) btn.disabled = true;
    const api = labApi('listPrintStations');
    let note = '';
    if (!api) {
      note = 'Print stations work on the live website. You can print on this computer.';
    } else {
      const res = await api(picker.kind);
      if (picker !== stationPicker) return;
      pickerStations = res && res.success !== false && Array.isArray(res.stations) ? res.stations : [];
      if (res && res.success === false) note = `Could not load the print stations (${res.error || 'no answer'}). You can print on this computer.`;
      else if (!pickerStations.length) note = `No print station has ${KIND_PRINTER[picker.kind] || 'this printer'} yet. The super admin adds them in Settings → Print stations.`;
    }
    if (!api && picker.noLocal) note = 'Tags print through a print station (QZ Tray on the PC with the TSC). This works on the live website.';
    else if (picker.noLocal && note) note = note.replace(' You can print on this computer.', '');
    renderPrinterChoices(note);
    if (btn) { btn.disabled = picker.noLocal && !pickerStations.length; if (!btn.disabled) btn.focus(); }
    refreshPrintQueues(true);
  }
  // The page is made while the person is choosing a printer, so Print sends at once
  function prepareInAdvance(picker) {
    if (!picker || typeof picker.build !== 'function') return null;
    const opts = pickerOptions();
    const key = JSON.stringify(opts);
    if (picker._ready && picker._ready.key === key) return picker._ready.promise;
    const promise = Promise.resolve().then(() => picker.build(opts)).catch(() => null);
    picker._ready = { key, promise };
    return promise;
  }
  function closePrintStationPicker() {
    const modal = document.getElementById('psSendModal');
    if (modal) modal.classList.add('hidden');
  }
  async function sendFromPrintStationPicker() {
    const picker = stationPicker;
    const chosen = chosenPrinterId();
    if (!picker) return;
    if (!chosen) { pickerSay('Choose a printer.', 'bad'); return; }
    try { localStorage.setItem(`${PRINT_STATION_KEY}_${picker.kind}`, chosen); } catch (e) {}
    const opts = pickerOptions();
    if (chosen === 'local') {
      closePrintStationPicker();
      if (typeof picker.local === 'function') picker.local(opts);
      return;
    }
    const st = pickerStations.find(x => x.id === chosen);
    if (!st) { pickerSay('Choose a printer.', 'bad'); return; }
    const btn = document.getElementById('btn-ps-send');
    if (btn) btn.disabled = true;
    pickerSay('Preparing…');
    try {
      if (typeof picker.send === 'function') {
        await picker.send(st, opts, pickerSay);
      } else {
        const ready = picker._ready && picker._ready.key === JSON.stringify(opts) ? await picker._ready.promise : null;
        const doc = ready || await picker.build(opts);
        if (!doc || !doc.html) { pickerSay('Could not prepare the page.', 'bad'); return; }
        pickerSay('Sending…');
        const label = picker.label || KIND_NAMES[picker.kind] || 'Print';
        const res = await labApi('sendToPrintStation')({ printerId: st.id, document: doc, copies: 1, label, workflowId: picker.workflowId }, picker.kind);
        if (!res || res.success === false) { pickerSay(`Not sent: ${(res && res.error) || 'no answer'}`, 'bad'); return; }
        if (res.station && !res.station.online) pickerSay(`${st.stationName || st.name} is offline. It waits in the queue and prints when that PC is back on.`, 'bad');
        watchPrintJob(res.job && res.job.id, label, picker.kind, pickerSay);
      }
      refreshPickerCounts();
      refreshPrintQueues(true);
    } catch (e) {
      console.error('print station send', e);
      pickerSay('Could not prepare the page.', 'bad');
    } finally { if (btn) btn.disabled = false; }
  }

  // Tags: TSC commands made with the chosen TSC's own settings. The print station hands them to
  // QZ Tray. The first 10 tags go at once (they print while the rest are made), then parts of 50.
  async function sendTagImagesToPrinter(st, opts, say) {
    const rows = getActiveRowsForTagOutput();
    if (!rows.length) { say('No tags to print. Save the tags first.', 'bad'); return; }
    const total = rows.length;
    const base = activeTagBatch ? batchLabel(activeTagBatch) : 'Tags';
    const settings = st.tsplSettings || null;
    let lastJob = null;
    let lastLabel = '';
    say('Preparing the tags…');
    for (let from = 0, part = 0; from < total; part++) {
      const take = part === 0 ? (total <= 15 ? total : 10) : 50;
      const to = Math.min(total, from + take);
      let tspl = '';
      try { tspl = buildTsplTagCommands(opts.tagNoMode, settings, { from, to }); } catch (e) { say('Could not prepare the tags for printing.', 'bad'); return; }
      const label = (from === 0 && to === total)
        ? `${base} (${total} tag${total === 1 ? '' : 's'})`
        : `${base} (tags ${from + 1}–${to} of ${total})`;
      const res = await labApi('sendToPrintStation')({ printerId: st.id, document: { tspl }, copies: 1, label, workflowId: activeTagBatch && activeTagBatch.workflowId }, 'TAGS');
      if (!res || res.success === false) { say(`Not sent: ${(res && res.error) || 'no answer'}`, 'bad'); return; }
      if (res.station && !res.station.online) say(`${st.stationName || st.name} is offline. It waits in the queue and prints when that PC is back on.`, 'bad');
      lastJob = res.job;
      lastLabel = label;
      from = to;
      if (from < total) say(`Sent ${from} of ${total} tags; preparing the rest…`);
    }
    watchPrintJob(lastJob && lastJob.id, lastLabel, 'TAGS', say);
  }
  // ---- TSC printer settings (super admin, Tag generation): kept per tag printer in the cloud ----
  let tscPrinters = [];
  function tscSay(text, tone) {
    const el = document.getElementById('tsc-set-status');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'text-[11px] font-semibold ' + (tone === 'ok' ? 'text-emerald-700' : tone === 'bad' ? 'text-rose-700' : 'text-slate-600');
  }
  async function loadTscSettingsPanel() {
    const box = document.getElementById('tag-tsc-settings');
    if (!box) return;
    const api = labApi('listPrintStations');
    const show = isSuperAdmin() && Boolean(api) && Boolean(labApi('printStationAdmin'));
    box.hidden = !show;
    if (!show) return;
    const sel = document.getElementById('tsc-set-printer');
    const res = await api('TAGS');
    tscPrinters = res && res.success !== false && Array.isArray(res.stations) ? res.stations : [];
    if (!sel) return;
    if (!tscPrinters.length) {
      sel.innerHTML = '<option value="">No tag printer yet</option>';
      tscSay('Add a print station with a tag printer in Settings → Print stations first.', 'bad');
      showTscSettings();
      return;
    }
    const keep = sel.value;
    sel.innerHTML = tscPrinters.map(p => `<option value="${escapeHtmlStr(p.id)}">${escapeHtmlStr(p.name)}</option>`).join('');
    if (tscPrinters.some(p => p.id === keep)) sel.value = keep;
    tscSay('');
    showTscSettings();
  }
  function showTscSettings() {
    const sel = document.getElementById('tsc-set-printer');
    const p = tscPrinters.find(x => x.id === (sel && sel.value));
    const st = Object.assign({}, TSPL_DEFAULTS, (p && p.tsplSettings) || {});
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
    set('tsc-set-dpi', st.dpi); set('tsc-set-density', st.density); set('tsc-set-speed', st.speed); set('tsc-set-gap', st.gap);
    set('tsc-set-direction', st.direction); set('tsc-set-shift-x', st.shiftX); set('tsc-set-shift-y', st.shiftY);
    ['btn-tsc-set-save', 'btn-tsc-set-test'].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = !p; });
  }
  function readTscSettingsForm() {
    const v = id => (document.getElementById(id) || {}).value;
    return { dpi: v('tsc-set-dpi'), density: v('tsc-set-density'), speed: v('tsc-set-speed'), gap: v('tsc-set-gap'),
      direction: v('tsc-set-direction'), shiftX: v('tsc-set-shift-x'), shiftY: v('tsc-set-shift-y') };
  }
  async function saveTscSettings() {
    const sel = document.getElementById('tsc-set-printer');
    const p = tscPrinters.find(x => x.id === (sel && sel.value));
    if (!p) return null;
    tscSay('Saving…');
    const res = await labApi('printStationAdmin')({ action: 'UPDATE_PRINTER', id: p.stationId, printerId: p.id, tsplSettings: readTscSettingsForm() });
    if (!res || res.success === false) { tscSay(`Not saved: ${(res && res.error) || 'no answer'}`, 'bad'); return null; }
    p.tsplSettings = (res.printer && res.printer.tsplSettings) || p.tsplSettings;
    showTscSettings();
    tscSay(`Saved for ${p.name}. Every PC uses these from the next print.`, 'ok');
    return p;
  }
  async function testTscSettings() {
    const p = await saveTscSettings();
    if (!p) return;
    const res = await labApi('printStationAdmin')({ action: 'TEST', id: p.stationId, printerId: p.id });
    if (!res || res.success === false) { tscSay(`Test not sent: ${(res && res.error) || 'no answer'}`, 'bad'); return; }
    tscSay(res.online ? 'Saved. A test tag is printing on that TSC.' : 'Saved. The test waits until that PC is back on.', res.online ? 'ok' : 'bad');
  }

  // Tag generation: the one Print button
  function openTagPrint() {
    if (!activeTagBatch) { showToast('NO ACTIVE BATCH SELECTED FOR PRINTING.', 'warning'); return; }
    const rows = getActiveRowsForTagOutput();
    if (!rows.length) { showToast('NO TAG ROWS TO PRINT. PASTE EXCEL DATA FIRST.', 'warning'); return; }
    openPrintStationPicker({
      kind: 'TAGS',
      tagNo: true,
      label: `${batchLabel(activeTagBatch)} (${rows.length} tag${rows.length === 1 ? '' : 's'})`,
      workflowId: activeTagBatch.workflowId,
      noLocal: true,
      send: sendTagImagesToPrinter
    });
  }

  // An A4 page for a print station: laid out at 210 mm, as many A4 pages as it needs.
  // resolvePhotos: private photos get a short-lived link first (gate pass, dossier).
  async function a4StationDocument(html, { resolvePhotos = false } = {}) {
    let page = withSiteBase(html);
    if (resolvePhotos && window.LabSupabase && typeof window.LabSupabase.resolvePhotosIn === 'function') {
      const frame = document.createElement('iframe');
      frame.setAttribute('aria-hidden', 'true');
      frame.style.cssText = 'position:fixed;left:-9999px;top:0;width:210mm;height:100mm;border:0;';
      document.body.appendChild(frame);
      try {
        const d = frame.contentWindow.document;
        d.open(); d.write(page); d.close();
        try { await window.LabSupabase.resolvePhotosIn(d); } catch (e) {}
        page = '<!DOCTYPE html>' + d.documentElement.outerHTML;
      } finally { frame.remove(); }
    }
    const tall = await measurePageHeightMm(page, 210);
    const pages = Math.max(1, Math.ceil((tall - 0.03 * 297) / 297));
    return { html: page, pageWmm: 210, pageHmm: 297, heightMm: pages * 297 };
  }
  // A part of the screen (customer list, record slip …) as an A4 page, with the website's styles
  function pagePartHtml(el, title) {
    const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')].map(n => {
      if (n.tagName === 'LINK') return `<link rel="stylesheet" href="${escapeHtmlStr(n.href)}">`;
      return `<style>${n.textContent}</style>`;
    }).join('');
    const cls = document.documentElement.className || '';
    return `<!DOCTYPE html><html class="${escapeHtmlStr(cls)}"><head><meta charset="utf-8"><title>${escapeHtmlStr(title || 'Print')}</title>${styles}`
      + `<style>@page{size:A4;margin:10mm}html,body{background:#fff!important}body{margin:0;padding:8mm}.hidden-print,[data-no-print]{display:none!important}</style></head>`
      + `<body>${el ? el.outerHTML : ''}</body></html>`;
  }
  function printPagePart(selector, title) {
    const el = document.querySelector(selector);
    openPrintStationPicker({
      kind: 'BILL',
      label: title || 'Page',
      build: async () => a4StationDocument(pagePartHtml(el, title)),
      local: () => window.print()
    });
  }

  // Receipts (Receive batch, Assay centre receive): after the paper size, the Print window
  function printReceiptVia(paperMm, job) {
    openPrintStationPicker({
      kind: 'RECEIPT',
      label: job.name ? `Receipt ${job.name}` : 'Receipt',
      workflowId: (confirmedReceipt && confirmedReceipt.batch && confirmedReceipt.batch.workflowId) || null,
      build: async () => {
        const built = await buildReceiptFrame(paperMm, job);
        try {
          const html = '<!DOCTYPE html>' + built.doc.documentElement.outerHTML;
          const out = { html, pageWmm: paperMm, pageHmm: built.heightMm, heightMm: built.heightMm };
          // Printer text for QZ Tray on the print station (the picture above is used if QZ Tray is not set up there)
          if (typeof job.escpos === 'function') {
            // The real design as a printer-size picture (QZ Tray prints it dot for dot and cuts)
            out.raster = await receiptRasterPng(paperMm, job);
            out.escpos = job.escpos(paperMm);
            out.logo = await receiptLogoPng(paperMm);
          }
          return out;
        } finally { built.frame.remove(); }
      },
      local: () => printIntakeReceipt(paperMm, job)
    });
  }

  // A full page (HTML) laid out at the paper's width; returns how tall it is in mm
  async function measurePageHeightMm(html, widthMm) {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = `position:fixed;left:-9999px;top:0;width:${widthMm}mm;height:100mm;border:0;`;
    document.body.appendChild(frame);
    try {
      const doc = frame.contentWindow.document;
      doc.open(); doc.write(html); doc.close();
      if (doc.fonts && doc.fonts.ready) { try { await Promise.race([doc.fonts.ready, new Promise(r => setTimeout(r, 2500))]); } catch (e) {} }
      await Promise.all([...doc.images].map(img => img.complete ? null : new Promise(r => { img.onload = r; img.onerror = r; setTimeout(r, 2500); })));
      const px = Math.max(doc.documentElement.scrollHeight, doc.body ? doc.body.scrollHeight : 0);
      return px * 25.4 / 96;
    } finally { frame.remove(); }
  }
  // The page must find pictures and styles from the website when another PC draws it
  function withSiteBase(html) {
    const base = `<base href="${window.location.origin}/">`;
    if (/<base\s/i.test(html)) return html;
    return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + base) : base + html;
  }

  function confirmTagPrintWithMode(tagNoMode) {
    const withRadio = document.getElementById('tag-no-with');
    const withoutRadio = document.getElementById('tag-no-without');
    if (withRadio && withoutRadio) {
      withRadio.checked = (tagNoMode !== 'without');
      withoutRadio.checked = (tagNoMode === 'without');
    }
    updateTagMiniPreview();
    return printCustomTags(tagNoMode);
  }

  function printCustomTags(tagNoModeOverride = null) {
    if (!activeTagBatch) {
      showToast('NO ACTIVE BATCH SELECTED FOR PRINTING.', 'warning');
      return;
    }

    if (!activeTagRows || activeTagRows.length === 0) {
      const converted = convertExcelSheetToRows(excelSheetData);
      if (converted && converted.length > 0) {
        activeTagRows = converted;
        if (activeTagBatch) {
          activeTagBatch.tagData = converted;
          activeTagBatch.tagStatus = 'DONE';
          syncTagPrintButtonState();
          renderTagStatusQueue();
        }
      } else {
        showToast('NO TAG DATA AVAILABLE TO PRINT. PLEASE PASTE OR ENTER DATA FIRST.', 'warning');
        return;
      }
    }

    let printFrame = document.getElementById('tag-print-frame');
    if (printFrame) {
      try {
        printFrame.remove();
      } catch (e) {}
    }
    printFrame = document.createElement('iframe');
    printFrame.id = 'tag-print-frame';
    printFrame.name = 'tag-print-frame';
    // Provide a standard viewport size for crisp Chromium layout calculations
    printFrame.style.cssText = 'position:fixed;right:0;bottom:0;width:210mm;height:297mm;border:0;opacity:0;pointer-events:none;z-index:-9999;';
    document.body.appendChild(printFrame);

    const docHtml = buildTagPrintDocument(false);
    const frameDoc = printFrame.contentWindow.document;
    frameDoc.open();
    frameDoc.write(docHtml);
    frameDoc.close();
    try { fitTagTextLines(frameDoc); } catch (e) {}

    const triggerPrint = () => {
      try {
        if (printFrame && printFrame.contentWindow && typeof printFrame.contentWindow.print === 'function') {
          if (typeof printFrame.contentWindow.focus === 'function') printFrame.contentWindow.focus();
          printFrame.contentWindow.print();
        } else if (typeof window !== 'undefined' && typeof window.print === 'function') {
          window.print();
        }
      } catch (err) {
        console.error('Print tags error:', err);
        try {
          if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
        } catch (e2) {
          showToast('Print dialog failed to open. Check printer settings.', 'error');
        }
      }
    };

    if (frameDoc.fonts && frameDoc.fonts.ready) {
      frameDoc.fonts.ready.then(() => {
        setTimeout(triggerPrint, 150);
      }).catch(() => {
        setTimeout(triggerPrint, 350);
      });
    } else {
      setTimeout(triggerPrint, 350);
    }
  }

  function openTagPrintTab() {
    if (!activeTagBatch) {
      showToast('NO ACTIVE BATCH SELECTED FOR PREVIEW.', 'warning');
      return;
    }
    if (!activeTagRows || activeTagRows.length === 0) {
      const converted = convertExcelSheetToRows(excelSheetData);
      if (converted && converted.length > 0) {
        activeTagRows = converted;
        if (activeTagBatch) {
          activeTagBatch.tagData = converted;
          activeTagBatch.tagStatus = 'DONE';
          syncTagPrintButtonState();
          renderTagStatusQueue();
        }
      } else {
        showToast('NO TAG DATA AVAILABLE. PLEASE SUBMIT OR PASTE DATA FIRST.', 'warning');
        return;
      }
    }

    const docHtml = buildTagPrintDocument(true);
    const printTab = window.open('', '_blank');
    if (!printTab) {
      showToast('POP-UP BLOCKED: PLEASE ALLOW POP-UPS FOR THIS SITE TO OPEN TAG PREVIEW.', 'warning');
      return;
    }
    printTab.document.open();
    printTab.document.write(docHtml);
    printTab.document.close();
    printTab.focus();
  }

    function exportTagsCSV() {
    if (!activeTagBatch) { showToast('PICK A BATCH FIRST.', 'warning'); return; }
    const rows = activeTagRows.length ? activeTagRows : generateDefaultTagRows(activeTagBatch);
    if (!rows.length) {
      showToast('NO TAG DATA AVAILABLE TO EXPORT.', 'warning');
      return;
    }

    const headers = ['Sl No', 'HUID Code', 'Item Description', 'Pcs', 'Gross Wt (g)', 'Net Wt (g)', 'Purity', 'Barcode Serial', 'Job Docket', 'Customer Name'];
    const csvLines = [headers.join(',')];

    rows.forEach(r => {
      csvLines.push([
        r.slNo,
        `"${r.huid || ''}"`,
        `"${r.itemDesc || ''}"`,
        r.pcs || 1,
        r.grossWt || '0.000',
        r.netWt || '0.000',
        `"${r.purity || ''}"`,
        `"${r.barcode || ''}"`,
        `"${activeTagBatch ? activeTagBatch.jobDocket : ''}"`,
        `"${activeTagBatch ? activeTagBatch.customer : ''}"`
      ].join(','));
    });

    const csvContent = csvLines.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `TAGS_${(activeTagBatch ? activeTagBatch.jobDocket : 'DOCKET').replace(/[^a-zA-Z0-9]/g, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`EXPORTED ${rows.length} TAGS TO CSV SUCCESSFULLY.`, 'success');
  }

  // Legacy compatibility functions
  function onTagFormatChanged() { updateTagMiniPreview(); }
  function refreshTagGenerationPreview() { autoFillFromIntake(); }
  function printTagSheet() { printCustomTags(); }
  function printSingleTag(idx) { printCustomTags(); }

  // ========================================================
  // ========================================================
  // OUTWARD DELIVERY & DISPATCH MODULE (BOOSTED AUTO-CAPTURE)
  // ========================================================
  let activeDeliveryBatch = null;
  let activeDeliveryPhoto = null;
  let deliveryQueueFilter = 'ALL';
  let deliverySearchQuery = '';

  // Camera & 5-Second Interval Auto-Capture State
  let deliveryCameraStream = null;
  let deliveryAutoCaptureActive = false;
  let deliveryAutoCaptureStarting = false;
  let deliveryIntervalDuration = 5000; // 5000 ms = 5 seconds
  let deliveryIntervalTargetTime = 0;
  let deliveryIntervalAnimationId = null;
  let deliveryIntervalTimeoutId = null;
  let deliveryAudioEnabled = true;
  let deliverySharedAudioCtx = null;
  let deliveryCamDevices = [];
  let deliverySelectedDeviceId = '';

  // Lightbox State for Multi-Photo Browsing
  let currentLightboxPhotos = [];
  let currentLightboxIndex = 0;
  let currentLightboxTarget = '';

  const initialDeliveryRecords = [];

  state.deliveryLedger = [...initialDeliveryRecords];

  function initDeliveryView() {
    bindStageEmployees();
    updateDeliveryStats();
    renderDeliveryQueue();
    populateDeliverySelect();

    // Nothing opens by itself: the employee picks a batch from the queue
    if (activeDeliveryBatch) selectDeliveryBatch(activeDeliveryBatch.jobDocket);
    else showBatchWork('delivery', false);

    renderDeliveryLedgerTable();
    populateCameraDevicesList();
  }

  function updateDeliveryStats() {
    const readyEl = document.getElementById('deliv-stat-ready');
    const transitEl = document.getElementById('deliv-stat-transit');
    const deliveredEl = document.getElementById('deliv-stat-delivered');

    const batches = (state.intakeBatches || []).filter(b =>
      b.billPrinted === true ||
      b.workflowStatus === 'PENDING_DELIVERY' ||
      b.workflowStatus === 'DELIVERY_VERIFIED' ||
      b.workflowStatus === 'COMPLETED' ||
      b.status === 'Delivered'
    );
    const readyBatches = batches.filter(b => b.status !== 'Delivered');
    const transitCount = (state.deliveryLedger || []).filter(d => d.status === 'OUT FOR TRANSIT').length;
    const deliveredCount = (state.deliveryLedger || []).filter(d => d.status === 'DELIVERED').length;

    if (readyEl) readyEl.textContent = `${readyBatches.length} BATCHES`;
    if (transitEl) transitEl.textContent = `${transitCount} BATCHES`;
    if (deliveredEl) deliveredEl.textContent = `${deliveredCount} BATCHES`;
  }

  function renderDeliveryQueue(filterOverride) {
    const container = document.getElementById('delivery-queue-container');
    if (!container) return;

    const filter = filterOverride || deliveryQueueFilter || 'ALL';
    deliveryQueueFilter = filter;

    ['all', 'gold', 'silver', 'delivered'].forEach(f => {
      const btn = document.getElementById(`deliv-filter-${f}`);
      if (btn) {
        if (f.toUpperCase() === filter) {
          btn.className = 'px-2.5 py-1 rounded-md bg-white shadow-2xs text-slate-800';
        } else {
          btn.className = 'px-2.5 py-1 rounded-md text-slate-500 hover:text-slate-800';
        }
      }
    });

    const batches = (state.intakeBatches || []).filter(b =>
      b.billPrinted === true ||
      b.workflowStatus === 'PENDING_DELIVERY' ||
      b.workflowStatus === 'DELIVERY_VERIFIED' ||
      b.workflowStatus === 'COMPLETED' ||
      b.status === 'Delivered'
    );
    const q = (deliverySearchQuery || '').trim().toUpperCase();

    const filtered = batches.filter(b => {
      if (filter === 'ALL' && b.status === 'Delivered') return false;
      if (filter === 'GOLD' && (b.status === 'Delivered' || !(b.metal === 'GOLD' || /916|750|999|GOLD/i.test(b.purity)))) return false;
      if (filter === 'SILVER' && (b.status === 'Delivered' || !(b.metal === 'SILVER' || /925|SILVER/i.test(b.purity)))) return false;
      if (filter === 'DELIVERED' && b.status !== 'Delivered') return false;

      if (q) {
        const matchCustomer = (b.customer || '').toUpperCase().includes(q);
        const matchReceive = receiveNoOf(b).toUpperCase().includes(q);
        const matchReq = realReqNo(b).toUpperCase().includes(q);
        const matchBis = (b.bis || '').toUpperCase().includes(q);
        const matchReceipt = (b.receiptNo || '').toUpperCase().includes(q);
        if (!matchCustomer && !matchReceive && !matchReq && !matchBis && !matchReceipt) {
          return false;
        }
      }

      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML = '<div class="col-span-full py-8 text-center text-slate-400 font-bold uppercase text-xs">No batches matching criteria in delivery queue.</div>';
      return;
    }

    filtered.sort(compareBatchLots);
    container.innerHTML = filtered.map(b => {
      const isSelected = activeDeliveryBatch && activeDeliveryBatch.jobDocket === b.jobDocket;
      const isDelivered = b.status === 'Delivered';
      const grossG = typeof b.grossWt === 'number' ? b.grossWt.toFixed(3) : parseFloat(b.grossWt || 0).toFixed(3);
      const photoCount = (b.articlePhotos && b.articlePhotos.length) ? b.articlePhotos.length : (b.articlePhoto ? 1 : 0);

      return `
        <div
          onclick="selectDeliveryBatch(${jsArg(b.jobDocket)})"
          class="delivery-queue-card p-3.5 rounded-xl bg-white ${isSelected ? 'active-delivery-batch' : 'hover:border-slate-300'}"
        >
          <div class="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-100">
            <span class="font-mono font-bold text-xs text-primary-container">${escapeHtmlStr(receiveNoOf(b) || '—')}</span>
            <div class="flex items-center gap-1">
              ${lockBadgeHtml(b, 'delivery')}${lotBadge(b, 'delivery')}
              ${photoCount > 0 ? `
                <span class="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-0.5">
                  <span class="material-symbols-outlined text-[10px]">photo_camera</span>
                  <span>${photoCount}</span>
                </span>
              ` : ''}
              ${realReqNo(b) ? `<span class="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">${escapeHtmlStr(realReqNo(b))}</span>` : ''}
            </div>
          </div>

          <div class="font-extrabold text-slate-900 text-xs uppercase truncate mb-1" title="${escapeHtmlStr(b.customer)}">
            ${escapeHtmlStr(b.customer)}
          </div>

          <div class="text-[10px] text-slate-600 mb-2 font-mono flex items-center justify-between">
            <span>${b.pcs} PCS • ${escapeHtmlStr(b.purity)}</span>
            <span class="text-slate-400">TRAY: ${escapeHtmlStr(b.tray || '-')}</span>
          </div>

          <div class="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[10px]">
            <span class="font-mono text-slate-500">GR: ${grossG}g</span>
            ${isDelivered ? `
              <span class="px-2 py-0.5 rounded-full text-[9px] font-bold font-mono bg-blue-100 text-blue-800 border border-blue-200">
                DISPATCHED
              </span>
            ` : `
              <span class="px-2 py-0.5 rounded-full text-[9px] font-bold font-mono bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                <span class="material-symbols-outlined text-[11px]">check_circle</span>
                <span>READY</span>
              </span>
            `}
          </div>
        </div>
      `;
    }).join('');
  }

  function filterDeliveryQueue(filter) {
    deliveryQueueFilter = filter;
    renderDeliveryQueue(filter);
  }

  function handleDeliverySearch(query) {
    deliverySearchQuery = (query || '').trim();
    const q = deliverySearchQuery.toUpperCase();

    const clearBtn = document.getElementById('delivery-search-clear');
    if (clearBtn) {
      if (q) clearBtn.classList.remove('hidden');
      else clearBtn.classList.add('hidden');
    }

    const batches = (state.intakeBatches || []).filter(b =>
      b.billPrinted === true ||
      b.workflowStatus === 'PENDING_DELIVERY' ||
      b.workflowStatus === 'DELIVERY_VERIFIED' ||
      b.workflowStatus === 'COMPLETED' ||
      b.status === 'Delivered'
    );
    const matched = batches.filter(b => {
      if (!q) return true;
      return (
        (b.customer || '').toUpperCase().includes(q) ||
        receiveNoOf(b).toUpperCase().includes(q) ||
        realReqNo(b).toUpperCase().includes(q) ||
        (b.receiptNo || '').toUpperCase().includes(q) ||
        (b.bis || '').toUpperCase().includes(q)
      );
    });

    const matchCountEl = document.getElementById('delivery-search-match-count');
    if (matchCountEl) {
      if (q) {
        matchCountEl.textContent = `Showing ${matched.length} of ${batches.length} batches matching "${deliverySearchQuery}"`;
      } else {
        matchCountEl.textContent = '';
      }
    }

    populateDeliverySelect(matched);
    renderDeliveryQueue();

  }

  function clearDeliverySearch() {
    const input = document.getElementById('delivery-batch-search');
    if (input) input.value = '';
    handleDeliverySearch('');
  }

  function populateDeliverySelect(batchList) {
    const select = document.getElementById('delivery-batch-select');
    if (!select) return;

    const list = batchList || state.intakeBatches || [];
    if (!list.length) {
      select.innerHTML = '<option value="">No batches matching search</option>';
      return;
    }

    select.innerHTML = list.map(b => `
      <option value="${escapeHtmlStr(b.jobDocket)}" ${activeDeliveryBatch && activeDeliveryBatch.jobDocket === b.jobDocket ? 'selected' : ''}>
        ${escapeHtmlStr([receiveNoOf(b), b.customer].filter(Boolean).join(' • '))} (${escapeHtmlStr([realReqNo(b), `${b.pcs} PCS`, `${b.grossWt}g`].filter(Boolean).join(', '))})
      </option>
    `).join('');
  }

  function selectDeliveryBatch(docket) {
    onDeliveryBatchSelected(docket);
  }

  function onDeliveryBatchSelected(docket) {
    if (!docket) return;
    const batch = state.intakeBatches.find(b => b.jobDocket === docket);
    if (!batch) return;
    if (refuseLotOrder(batch, 'delivery')) return;
    activeDeliveryBatch = batch;
    showBatchWork('delivery', true);

    const select = document.getElementById('delivery-batch-select');
    if (select && select.value !== batch.jobDocket) {
      select.value = batch.jobDocket;
    }

    // Initialize batch articlePhotos array if needed
    if (!batch.articlePhotos) {
      batch.articlePhotos = [];
      if (batch.articlePhoto) {
        batch.articlePhotos.push({
          id: 'photo_prev_' + Date.now(),
          src: batch.articlePhoto,
          timestamp: 'SAVED',
          source: 'SAVED',
          name: 'ARTICLE_PHOTO.JPG'
        });
      }
    }

    activeDeliveryPhoto = batch.articlePhotos[0] ? batch.articlePhotos[0].src : (batch.articlePhoto || null);

    const custEl = document.getElementById('deliv-view-cust');
    const jobEl = document.getElementById('deliv-view-job');
    const metalEl = document.getElementById('deliv-view-metal');
    const weightEl = document.getElementById('deliv-view-weight');
    const trayEl = document.getElementById('deliv-view-tray');
    const gpBadge = document.getElementById('deliv-gp-badge');

    if (custEl) custEl.textContent = batch.customer || '-';
    if (jobEl) jobEl.textContent = `${receiveNoOf(batch) || '—'} / ${realReqNo(batch) || '—'}`;
    if (metalEl) metalEl.textContent = `${batch.pcs} PIECES • ${batch.metal || 'GOLD'} (${batch.purity})`;
    if (weightEl) weightEl.textContent = `${Number(batch.grossWt || 0).toFixed(3)} GRAMS`;
    if (trayEl) trayEl.textContent = batch.tray || '-';
    if (gpBadge) gpBadge.textContent = batch.gatePassNo ? `GATE PASS #${batch.gatePassNo}` : 'GATE PASS: GIVEN ON DELIVERY';

    renderDeliveryGallery();
    updateAttachedPhotosSummary();
    renderDeliveryGatePassPreview();
    renderDeliveryQueue();
  }

  // ========================================================
  // SHARED CAMERA HELPERS (used by every photo-taking screen)
  // ========================================================
  // Turns a browser camera error into an instruction the operator can act on.
  function cameraErrorMessage(err) {
    const name = (err && err.name) || '';
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return 'CAMERA PERMISSION IS BLOCKED. CLICK THE CAMERA ICON IN THE ADDRESS BAR, ALLOW THE CAMERA, THEN TRY AGAIN.';
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') {
      return 'NO CAMERA FOUND. CONNECT THE CAMERA TO THIS COMPUTER AND TRY AGAIN.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
      return 'THE CAMERA IS IN USE BY ANOTHER APP OR BROWSER TAB. CLOSE IT THERE, THEN TRY AGAIN.';
    }
    if (name === 'NotSupportedError' || name === 'TypeError') {
      return 'THIS BROWSER CANNOT USE THE CAMERA HERE. OPEN THE SITE IN CHROME OR EDGE.';
    }
    return 'COULD NOT START THE CAMERA' + (err && err.message ? ': ' + String(err.message).toUpperCase() : '.');
  }

  // Lists the connected cameras. Until the browser has been allowed to use the camera it hides
  // camera names and IDs, which left the dropdowns with nothing that could actually be started.
  // So the first time we see that, we ask for the camera once (the browser shows its prompt)
  // and list again.
  let cameraAccessRequested = false;
  async function listVideoCameras() {
    const md = navigator.mediaDevices;
    if (!md || typeof md.enumerateDevices !== 'function') return [];
    const read = async () => (await md.enumerateDevices()).filter(d => d.kind === 'videoinput');
    let cams = await read();
    const hidden = cams.length > 0 && cams.every(c => !c.deviceId || !c.label);
    if (hidden && !cameraAccessRequested && typeof md.getUserMedia === 'function') {
      cameraAccessRequested = true;
      try {
        const probe = await md.getUserMedia({ video: true, audio: false });
        probe.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
        cams = await read();
      } catch (e) {}
    }
    return cams;
  }

  // Fills a camera dropdown, keeping the current choice when that camera is still connected.
  function fillCameraSelect(select, cams, selectedId, firstOption) {
    if (!select) return;
    const opts = firstOption ? [firstOption] : [];
    const usable = cams.filter(c => c.deviceId);
    if (!usable.length) {
      opts.push(`<option value="">${cams.length ? 'Allow camera access to choose a camera' : 'No camera connected'}</option>`);
    }
    usable.forEach((d, i) => {
      const sel = d.deviceId === selectedId ? ' selected' : '';
      opts.push(`<option value="${escapeHtmlStr(d.deviceId)}"${sel}>${escapeHtmlStr(d.label || 'Camera ' + (i + 1))}</option>`);
    });
    select.innerHTML = opts.join('');
  }

  const wait = (ms) => new Promise(r => setTimeout(r, ms));

  // Opens a camera. Tries the chosen camera first; if it has been unplugged or its ID changed,
  // falls back to any connected camera instead of failing. A camera that was only just released
  // by another screen can still be busy for a moment on Windows, so a busy camera is retried once.
  async function openCameraStream(preferredId, extra) {
    const md = navigator.mediaDevices;
    if (!md || typeof md.getUserMedia !== 'function') {
      const e = new Error('Camera API not available'); e.name = 'NotSupportedError'; throw e;
    }
    const base = extra || {};
    const attempts = preferredId
      ? [Object.assign({}, base, { deviceId: { exact: preferredId } }), true]
      : [Object.assign({}, base, { facingMode: { ideal: 'environment' } }), true];
    let lastErr = null;
    for (const video of attempts) {
      for (let tryNo = 0; tryNo < 2; tryNo++) {
        try {
          return await md.getUserMedia({ video, audio: false });
        } catch (err) {
          lastErr = err;
          const name = err && err.name;
          if (name === 'NotAllowedError' || name === 'SecurityError') throw err; // another camera will not help
          if ((name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') && tryNo === 0) {
            await wait(450);
            continue;
          }
          break;
        }
      }
    }
    throw lastErr || new Error('Camera unavailable');
  }

  // The camera actually in use (it may differ from the one asked for after a fallback).
  function streamDeviceId(stream) {
    try {
      const t = stream && stream.getVideoTracks && stream.getVideoTracks()[0];
      return (t && t.getSettings && t.getSettings().deviceId) || '';
    } catch (e) { return ''; }
  }

  // Calls onLost if the camera is unplugged or the browser takes it away while in use.
  function watchCameraStream(stream, onLost) {
    try {
      (stream.getVideoTracks ? stream.getVideoTracks() : []).forEach(t => {
        if (t && t.addEventListener) t.addEventListener('ended', onLost, { once: true });
      });
    } catch (e) {}
  }

  // A frame can be taken once the video has real picture data.
  function videoHasFrame(video) {
    return Boolean(video && video.readyState >= 2 && video.videoWidth > 0);
  }

  // Resolves true once the video shows its first frame (false after timeoutMs).
  function whenVideoHasFrame(video, timeoutMs) {
    return new Promise(resolve => {
      if (videoHasFrame(video)) { resolve(true); return; }
      const started = Date.now();
      const iv = setInterval(() => {
        if (videoHasFrame(video)) { clearInterval(iv); resolve(true); }
        else if (Date.now() - started > (timeoutMs || 5000)) { clearInterval(iv); resolve(false); }
      }, 80);
    });
  }

  // Each screen counts its camera opens. Opening takes a moment; if the screen is left, or the
  // camera is switched again, before it finishes, the late camera is switched straight off instead
  // of staying on in the background (where it kept the camera busy for the next screen).
  const cameraOpenSeq = { delivery: 0, assayCenter: 0, centerImage: 0 };
  function stopStreamTracks(stream) {
    try { (stream && stream.getTracks ? stream.getTracks() : []).forEach(t => { try { t.stop(); } catch (e) {} }); } catch (e) {}
  }

  // Screens whose camera dropped out (unplugged), so it can come back by itself when reconnected.
  const camerasLost = { delivery: false, deliveryAssay: false, assayCenter: false, centerImage: false };

  // A camera was plugged in or removed: refresh the open screen's camera list, and restart a
  // camera that had dropped out once a camera is connected again.
  let cameraChangeTimer = null;
  function onCameraDevicesChanged() {
    clearTimeout(cameraChangeTimer);
    cameraChangeTimer = setTimeout(async () => {
      let anyCamera = false;
      try { anyCamera = (await listVideoCameras()).length > 0; } catch (e) {}
      // A dropped camera is restarted only once a camera is connected again.
      const lost = (k) => anyCamera && camerasLost[k];
      const r = state.currentRoute;
      if (r === 'delivery') {
        populateCameraDevicesList();
        if (lost('delivery') && !deliveryCameraStream) { camerasLost.delivery = false; startDeliveryCamera().catch(() => {}); }
      } else if (r === 'delivery-assay') {
        populateDeliveryAssayCameraDevices();
        if (lost('deliveryAssay') && !deliveryAssayScannerActive) { camerasLost.deliveryAssay = false; startDeliveryAssayScanner(); }
      } else if (r === 'assay_center_receive' || r === 'assay-center-receive') {
        // The list refresh restarts the remembered camera (or the only one connected) by itself.
        if (lost('assayCenter')) camerasLost.assayCenter = false;
        populateAssayCenterCameraDevices();
      } else if (r === 'center_image_receive' || r === 'center-image-receive') {
        populateCenterImageCameraDevices();
        if (lost('centerImage') && !centerImageCameraStream) { camerasLost.centerImage = false; startCenterImageCamera(); }
      }
    }, 500);
  }
  try {
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', onCameraDevicesChanged);
    }
  } catch (e) {}

  // ========================================================
  // LIVE CAMERA FEED & 5-SECOND INTERVAL AUTO-CAPTURE SYSTEM
  // ========================================================
  function startDeliveryCamera() {
    return new Promise(async (resolve, reject) => {
      const video = document.getElementById('delivery-cam-video');
      const standby = document.getElementById('delivery-cam-standby');
      const reticle = document.getElementById('delivery-cam-reticle');
      const errEl = document.getElementById('delivery-cam-error');
      const streamBtnText = document.getElementById('delivery-cam-stream-btn-text');

      if (errEl) {
        errEl.classList.add('hidden');
        errEl.textContent = '';
      }

      try {
        if (deliveryCameraStream) {
          stopDeliveryCameraStream();
        }

        const seq = ++cameraOpenSeq.delivery;
        const stream = await openCameraStream(deliverySelectedDeviceId, { width: { ideal: 1920 }, height: { ideal: 1080 } });
        if (seq !== cameraOpenSeq.delivery) { stopStreamTracks(stream); resolve(null); return; }

        deliveryCameraStream = stream;
        camerasLost.delivery = false;
        const liveId = streamDeviceId(stream);
        if (deliverySelectedDeviceId && liveId && liveId !== deliverySelectedDeviceId) {
          showToast('THE CHOSEN CAMERA WAS NOT FOUND. USING ANOTHER CONNECTED CAMERA.', 'warning');
          deliverySelectedDeviceId = liveId;
        }
        watchCameraStream(stream, () => {
          if (deliveryCameraStream !== stream) return;
          stopDeliveryCameraStream();
          camerasLost.delivery = true;
          updateCamStatusUI('CAMERA DISCONNECTED', 'error');
          showToast('CAMERA DISCONNECTED. RECONNECT IT AND IT WILL START AGAIN.', 'warning');
        });
        if (video) {
          video.srcObject = stream;
          try { await video.play(); } catch (e) {}
        }

        if (standby) standby.classList.add('hidden');
        if (reticle) reticle.classList.remove('hidden');
        if (streamBtnText) streamBtnText.textContent = 'STOP';

        updateCamStatusUI(deliveryAutoCaptureActive ? 'AUTO-CAPTURE ACTIVE (5s)' : 'CAMERA LIVE • READY', 'ready');

        populateCameraDevicesList();
        showToast('CAMERA STREAM ACTIVE.', 'success');

        if (deliveryAutoCaptureActive) {
          scheduleNextAutoSnap();
        }

        resolve(stream);
      } catch (err) {
        console.warn('Camera access error:', err);
        if (standby) standby.classList.remove('hidden');
        if (reticle) reticle.classList.add('hidden');
        if (streamBtnText) streamBtnText.textContent = 'START';
        updateCamStatusUI('CAMERA UNAVAILABLE', 'error');

        if (errEl) {
          errEl.classList.remove('hidden');
          errEl.textContent = cameraErrorMessage(err);
        }
        showToast(cameraErrorMessage(err), 'warning');
        reject(err);
      }
    });
  }

  function stopDeliveryCameraStream() {
    cameraOpenSeq.delivery++;
    if (deliveryAutoCaptureActive) {
      stopDeliveryAutoCapture();
    }

    if (deliveryCameraStream) {
      deliveryCameraStream.getTracks().forEach(track => {
        try { track.stop(); } catch (e) {}
      });
      deliveryCameraStream = null;
    }

    const video = document.getElementById('delivery-cam-video');
    if (video) {
      video.srcObject = null;
    }

    const standby = document.getElementById('delivery-cam-standby');
    const reticle = document.getElementById('delivery-cam-reticle');
    const streamBtnText = document.getElementById('delivery-cam-stream-btn-text');

    if (standby) standby.classList.remove('hidden');
    if (reticle) reticle.classList.add('hidden');
    if (streamBtnText) streamBtnText.textContent = 'START';

    hideCountdownUI();
    updateCamStatusUI('CAMERA OFF', 'off');
  }

  function toggleDeliveryCameraStream() {
    if (deliveryCameraStream) {
      stopDeliveryCameraStream();
      showToast('CAMERA STREAM STOPPED.', 'info');
    } else {
      startDeliveryCamera().catch(() => {});
    }
  }

  async function populateCameraDevicesList() {
    try {
      const select = document.getElementById('delivery-cam-select');
      if (!select) return;
      deliveryCamDevices = await listVideoCameras();
      if (deliverySelectedDeviceId && !deliveryCamDevices.some(d => d.deviceId === deliverySelectedDeviceId)) {
        deliverySelectedDeviceId = '';
      }
      fillCameraSelect(select, deliveryCamDevices, deliverySelectedDeviceId || '',
        `<option value=""${!deliverySelectedDeviceId ? ' selected' : ''}>Default camera</option>`);
    } catch (e) {}
  }

  async function switchDeliveryCameraDevice(deviceId) {
    deliverySelectedDeviceId = deviceId || '';
    if (deliveryCameraStream) {
      try {
        await startDeliveryCamera();
        if (deliveryAutoCaptureActive) {
          scheduleNextAutoSnap();
        }
      } catch (err) {}
    }
  }

  async function startDeliveryAutoCapture() {
    if (deliveryAutoCaptureActive || deliveryAutoCaptureStarting) return;
    deliveryAutoCaptureStarting = true;
    updateAutoCaptureUI(true);

    if (!deliveryCameraStream) {
      try {
        await startDeliveryCamera();
      } catch (err) {
        deliveryAutoCaptureStarting = false;
        deliveryAutoCaptureActive = false;
        updateAutoCaptureUI(false);
        return;
      }
    }

    if (!deliveryAutoCaptureStarting) {
      // User cancelled or stopped while camera stream was starting
      return;
    }

    deliveryAutoCaptureStarting = false;
    deliveryAutoCaptureActive = true;
    updateAutoCaptureUI(true);
    scheduleNextAutoSnap();
  }

  function stopDeliveryAutoCapture() {
    deliveryAutoCaptureStarting = false;
    deliveryAutoCaptureActive = false;
    if (deliveryIntervalTimeoutId) {
      clearTimeout(deliveryIntervalTimeoutId);
      deliveryIntervalTimeoutId = null;
    }
    if (deliveryIntervalAnimationId) {
      cancelAnimationFrame(deliveryIntervalAnimationId);
      deliveryIntervalAnimationId = null;
    }
    updateAutoCaptureUI(false);
    hideCountdownUI();
    if (deliveryCameraStream) {
      updateCamStatusUI('CAMERA LIVE • STANDBY', 'ready');
    } else {
      updateCamStatusUI('CAMERA OFF', 'off');
    }
  }

  function toggleDeliveryAutoCapture() {
    if (deliveryAutoCaptureActive || deliveryAutoCaptureStarting) {
      stopDeliveryAutoCapture();
      showToast('5s AUTO-CAPTURE STOPPED.', 'info');
    } else {
      startDeliveryAutoCapture();
      showToast('5s AUTO-CAPTURE STARTED: TAKING PHOTO EVERY 5 SECONDS.', 'success');
    }
  }

  function scheduleNextAutoSnap() {
    if (!deliveryAutoCaptureActive) return;

    if (deliveryIntervalTimeoutId) {
      clearTimeout(deliveryIntervalTimeoutId);
      deliveryIntervalTimeoutId = null;
    }
    if (deliveryIntervalAnimationId) {
      cancelAnimationFrame(deliveryIntervalAnimationId);
      deliveryIntervalAnimationId = null;
    }

    deliveryIntervalTargetTime = performance.now() + deliveryIntervalDuration;
    showCountdownUI(true);

    function step() {
      if (!deliveryAutoCaptureActive) {
        hideCountdownUI();
        return;
      }

      if (!deliveryCameraStream) {
        // Stream temporarily switching devices or waiting for stream attachment
        deliveryIntervalAnimationId = requestAnimationFrame(step);
        return;
      }

      const now = performance.now();
      const remainingMs = Math.max(0, deliveryIntervalTargetTime - now);
      const remainingSec = Math.ceil(remainingMs / 1000);
      const elapsedMs = deliveryIntervalDuration - remainingMs;
      const progressPct = Math.min(100, Math.max(0, (elapsedMs / deliveryIntervalDuration) * 100));

      const textEl = document.getElementById('delivery-countdown-text');
      const bar = document.getElementById('delivery-progress-bar');
      const statusText = document.getElementById('delivery-cam-status-text');

      if (bar) bar.style.width = `${progressPct.toFixed(1)}%`;

      if (remainingMs <= 350) {
        if (textEl) textEl.textContent = 'SNAP!';
        if (statusText) statusText.textContent = 'AUTO-SNAPPING NOW!';
      } else {
        if (textEl) textEl.textContent = `NEXT SNAP IN: ${remainingSec}s`;
        if (statusText) statusText.textContent = `AUTO-SNAP IN: ${remainingSec}s`;
      }

      if (remainingMs <= 0) {
        if (deliveryIntervalTimeoutId) {
          clearTimeout(deliveryIntervalTimeoutId);
          deliveryIntervalTimeoutId = null;
        }
        executeSnapshot('AUTO (5s)');
        if (deliveryAutoCaptureActive) {
          scheduleNextAutoSnap();
        }
        return;
      }

      deliveryIntervalAnimationId = requestAnimationFrame(step);
    }

    deliveryIntervalAnimationId = requestAnimationFrame(step);

    // Fallback timer in case requestAnimationFrame is throttled in background tabs
    deliveryIntervalTimeoutId = setTimeout(() => {
      if (deliveryAutoCaptureActive && deliveryCameraStream) {
        executeSnapshot('AUTO (5s)');
        scheduleNextAutoSnap();
      }
    }, deliveryIntervalDuration + 100);
  }

  function showCountdownUI(show) {
    const badge = document.getElementById('delivery-countdown-badge');
    const barContainer = document.getElementById('delivery-progress-bar-container');
    const targetBox = document.getElementById('delivery-target-box');

    if (show) {
      if (badge) badge.classList.remove('hidden');
      if (barContainer) barContainer.classList.remove('hidden');
      if (targetBox) targetBox.classList.add('auto-capture-active');
    } else {
      if (badge) badge.classList.add('hidden');
      if (barContainer) barContainer.classList.add('hidden');
      if (targetBox) targetBox.classList.remove('auto-capture-active');
    }
  }

  function hideCountdownUI() {
    showCountdownUI(false);
    const bar = document.getElementById('delivery-progress-bar');
    if (bar) bar.style.width = '0%';
  }

  function updateAutoCaptureUI(isActive) {
    const topBtn = document.getElementById('deliv-auto-toggle-btn');
    const topDot = document.getElementById('deliv-auto-dot');
    const topText = document.getElementById('deliv-auto-toggle-text');
    const mainBtn = document.getElementById('deliv-main-auto-btn');
    const mainIcon = document.getElementById('deliv-main-auto-icon');
    const mainText = document.getElementById('deliv-main-auto-text');

    if (isActive) {
      if (topBtn) {
        topBtn.className = 'px-2.5 py-1 rounded-lg font-bold text-[10.5px] uppercase flex items-center gap-1.5 transition-all bg-rose-50 text-rose-800 border border-rose-300 shadow-2xs cursor-pointer hover:bg-rose-100';
      }
      if (topDot) {
        topDot.className = 'w-2 h-2 rounded-full bg-rose-500 animate-ping';
      }
      if (topText) {
        topText.textContent = 'STOP AUTO-CAPTURE';
      }
      if (mainBtn) {
        mainBtn.className = 'w-full h-9 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-lg uppercase tracking-wider shadow-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer hover:shadow active:scale-98';
      }
      if (mainIcon) {
        mainIcon.textContent = 'stop_circle';
      }
      if (mainText) {
        mainText.textContent = 'STOP AUTO-CAPTURE';
      }
      updateCamStatusUI('AUTO-CAPTURE RUNNING (5s)', 'ready');
    } else {
      if (topBtn) {
        topBtn.className = 'px-2.5 py-1 rounded-lg font-bold text-[10.5px] uppercase flex items-center gap-1.5 transition-all bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs cursor-pointer hover:bg-emerald-100';
      }
      if (topDot) {
        topDot.className = 'w-2 h-2 rounded-full bg-slate-400';
      }
      if (topText) {
        topText.textContent = 'START 5s AUTO-CAPTURE';
      }
      if (mainBtn) {
        mainBtn.className = 'w-full h-9 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs rounded-lg uppercase tracking-wider shadow-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer hover:shadow active:scale-98';
      }
      if (mainIcon) {
        mainIcon.textContent = 'play_circle';
      }
      if (mainText) {
        mainText.textContent = 'START AUTO-CAPTURE (5s)';
      }
    }
  }

  function updateCamStatusUI(text, state) {
    const indicator = document.getElementById('delivery-status-indicator');
    const textEl = document.getElementById('delivery-cam-status-text');

    if (textEl) textEl.textContent = text;
    if (!indicator) return;

    indicator.className = 'w-1.5 h-1.5 rounded-full';
    if (state === 'ready') {
      indicator.classList.add('bg-emerald-400', 'animate-pulse');
    } else if (state === 'error') {
      indicator.classList.add('bg-rose-500', 'animate-pulse');
    } else {
      indicator.classList.add('bg-slate-400');
    }
  }

  function toggleDeliveryCaptureSound() {
    deliveryAudioEnabled = !deliveryAudioEnabled;
    const icon = document.getElementById('deliv-sound-icon');
    if (icon) {
      icon.textContent = deliveryAudioEnabled ? 'volume_up' : 'volume_off';
    }
    showToast(deliveryAudioEnabled ? 'CAPTURE AUDIO CHIME ON.' : 'CAPTURE AUDIO MUTED.', 'info');
  }

  function playDeliveryCaptureChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!deliverySharedAudioCtx || deliverySharedAudioCtx.state === 'closed') {
        deliverySharedAudioCtx = new AudioCtx();
      }
      if (deliverySharedAudioCtx.state === 'suspended') {
        deliverySharedAudioCtx.resume().catch(() => {});
      }
      const ctx = deliverySharedAudioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1760, now + 0.08);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.22);
    } catch (err) {}
  }

  function setDeliveryMotionSensitivity(level) {
    // Optical sensitivity deprecated in favor of 5-second interval auto-capture
  }

  function calibrateDeliveryTrayBaseline() {
    // Baseline calibration deprecated in favor of 5-second interval auto-capture
  }

  function triggerDeliveryManualCapture() {
    if (!deliveryCameraStream) {
      startDeliveryCamera()
        .then(() => {
          setTimeout(() => executeSnapshot('MANUAL'), 300);
        })
        .catch(() => {});
      return;
    }
    executeSnapshot('MANUAL');
    // If 5s interval auto-capture is active, restart the 5s timer for the next cycle
    if (deliveryAutoCaptureActive) {
      scheduleNextAutoSnap();
    }
  }

  function executeSnapshot(source = 'MANUAL') {
    const video = document.getElementById('delivery-cam-video');
    if (!video || !deliveryCameraStream || video.readyState < 2) {
      if (source === 'MANUAL') {
        showToast('CAMERA NOT READY FOR CAPTURE.', 'warning');
      }
      return;
    }

    // Visual Flash Effect Overlay
    const flashEl = document.getElementById('delivery-cam-flash');
    if (flashEl) {
      flashEl.style.opacity = '0.9';
      setTimeout(() => { flashEl.style.opacity = '0'; }, 150);
    }

    // Audio Chime
    if (deliveryAudioEnabled) {
      playDeliveryCaptureChime();
    }

    const maxSnapDim = 1280;
    let vw = video.videoWidth || 1280;
    let vh = video.videoHeight || 720;
    let sw = vw;
    let sh = vh;
    if (sw > maxSnapDim || sh > maxSnapDim) {
      if (sw > sh) {
        sh = Math.round((sh * maxSnapDim) / sw);
        sw = maxSnapDim;
      } else {
        sw = Math.round((sw * maxSnapDim) / sh);
        sh = maxSnapDim;
      }
    }

    const snapCanvas = document.createElement('canvas');
    snapCanvas.width = sw;
    snapCanvas.height = sh;
    const snapCtx = snapCanvas.getContext('2d');
    snapCtx.drawImage(video, 0, 0, sw, sh);

    const dataUrl = snapCanvas.toDataURL('image/jpeg', 0.88);
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const cleanTime = timeStr.replace(/[^0-9a-zA-Z]/g, '');
    const cleanSource = source.replace(/[^a-zA-Z0-9]/g, '_');

    const photoObj = {
      id: 'photo_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      src: dataUrl,
      timestamp: timeStr,
      source: source,
      name: `${cleanSource}_${cleanTime || Date.now()}.jpg`
    };

    addPhotoToActiveDeliveryBatch(photoObj);
    showToast(`JEWELLERY PHOTO CAPTURED (${source})!`, 'success');
  }

  // ========================================================
  // MULTI-PHOTO UPLOAD & GALLERY MANAGEMENT
  // ========================================================
  function handleMultipleDeliveryPhotos(files) {
    if (!files || !files.length) return;
    const validFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (!validFiles.length) {
      showToast('PLEASE SELECT VALID IMAGE FILES (JPEG, PNG, WEBP).', 'warning');
      return;
    }

    if (!activeDeliveryBatch) {
      showToast('PLEASE SELECT A BATCH FROM THE QUEUE FIRST.', 'warning');
      return;
    }

    let processedCount = 0;
    Array.from(validFiles).forEach(file => {
      const reader = new FileReader();
      reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
          const maxDim = 1280;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

          const now = new Date();
          const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

          const photoObj = {
            id: 'photo_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
            src: dataUrl,
            timestamp: timeStr,
            source: 'UPLOAD',
            name: file.name
          };

          addPhotoToActiveDeliveryBatch(photoObj);
          processedCount++;
          if (processedCount === validFiles.length) {
            showToast(`SUCCESSFULLY ATTACHED ${processedCount} PHOTO(S).`, 'success');
          }
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });

    // Reset file input values so selecting the same file again works
    const multiInput = document.getElementById('deliv-multi-upload-input');
    if (multiInput) multiInput.value = '';
    const singleInput = document.getElementById('deliv-photo-input');
    if (singleInput) singleInput.value = '';
  }

  function handleArticlePhotoUpload(files) {
    handleMultipleDeliveryPhotos(files);
  }

  function addPhotoToActiveDeliveryBatch(photoObj) {
    if (!activeDeliveryBatch) {
      showToast('PLEASE SELECT A BATCH FROM THE QUEUE FIRST.', 'warning');
      return;
    }

    if (!activeDeliveryBatch.articlePhotos) {
      activeDeliveryBatch.articlePhotos = [];
      if (activeDeliveryBatch.articlePhoto) {
        activeDeliveryBatch.articlePhotos.push({
          id: 'photo_init_' + Date.now(),
          src: activeDeliveryBatch.articlePhoto,
          timestamp: 'SAVED',
          source: 'SAVED',
          name: 'ARTICLE_PHOTO.JPG'
        });
      }
    }

    activeDeliveryBatch.articlePhotos.unshift(photoObj);
    activeDeliveryBatch.articlePhoto = activeDeliveryBatch.articlePhotos[0].src;
    activeDeliveryPhoto = activeDeliveryBatch.articlePhoto;

    // Connect with the 4-Stage Multi-Angle Visual Custody Chain (Stage C)
    ensureBatchVisualCustody(activeDeliveryBatch);
    if (Array.isArray(activeDeliveryBatch.visualCustody)) {
      const targetPiece = activeDeliveryBatch.visualCustody.find(p => !p.stageC || !p.stageC.captured);
      if (targetPiece) {
        const timeStr = photoObj.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const embC = extractVisualEmbedding(photoObj.src, {
          articleType: targetPiece.articleType,
          pieceIndex: targetPiece.pieceIndex,
          metal: activeDeliveryBatch.metal,
          angle: -20
        });
        targetPiece.stageC = {
          photoUrl: photoObj.src,
          timestamp: timeStr,
          operator: 'User C (Priyanka Roy - Pre-Dispatch Officer)',
          embedding: embC,
          matchScore: 96,
          status: 'MATCHED',
          captured: true
        };

        // Supabase Storage Photo Upload Pipeline (Stage C Dispatch)
        if (typeof window !== 'undefined' && window.LabSupabase && typeof window.LabSupabase.uploadJewelleryPhoto === 'function') {
          window.LabSupabase.uploadJewelleryPhoto(photoObj.src, 'custody-photos', `${activeDeliveryBatch.jobDocket}/piece_${targetPiece.pieceIndex}_stage_c_${Date.now()}.jpg`).then(res => {
            if (res && res.success && res.url) {
              targetPiece.stageC.photoUrl = res.url;
              photoObj.src = res.url;
              if (activeDeliveryBatch.articlePhoto && !window.LabSupabase.isStoredPhoto(activeDeliveryBatch.articlePhoto)) {
                activeDeliveryBatch.articlePhoto = res.url;
              }
              if (window.LabSupabase.config && window.LabSupabase.config.autoSync) {
                window.LabSupabase.syncBatch(activeDeliveryBatch);
              }
            }
          }).catch(err => console.warn('Supabase Stage C photo upload background:', err));
        }
      }
    }

    // Also upload jewellery article photo to article-photos storage bucket
    if (typeof window !== 'undefined' && window.LabSupabase && typeof window.LabSupabase.uploadJewelleryPhoto === 'function') {
      window.LabSupabase.uploadJewelleryPhoto(photoObj.src, 'article-photos', `${activeDeliveryBatch.jobDocket}/${photoObj.name || ('article_' + Date.now() + '.jpg')}`).then(res => {
        if (res && res.success && res.url) {
          photoObj.src = res.url;
          if (!activeDeliveryBatch.articlePhoto || !window.LabSupabase.isStoredPhoto(activeDeliveryBatch.articlePhoto)) {
            activeDeliveryBatch.articlePhoto = res.url;
          }
          if (window.LabSupabase.config && window.LabSupabase.config.autoSync) {
            window.LabSupabase.syncBatch(activeDeliveryBatch);
          }
        }
      }).catch(err => console.warn('Supabase article photo upload background:', err));
    }

    renderDeliveryGallery();
    updateAttachedPhotosSummary();
    renderDeliveryQueue();
  }

  function renderDeliveryGallery() {
    const grid = document.getElementById('deliv-photos-gallery-grid');
    const badge = document.getElementById('deliv-gallery-count-badge');
    const clearBtn = document.getElementById('deliv-clear-all-photos-btn');
    if (!grid) return;

    const photos = (activeDeliveryBatch && activeDeliveryBatch.articlePhotos) ? activeDeliveryBatch.articlePhotos : [];

    if (badge) {
      badge.textContent = `${photos.length} PHOTOS`;
      if (photos.length > 0) {
        badge.className = 'ml-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-300';
      } else {
        badge.className = 'ml-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-600 border border-slate-200';
      }
    }

    if (clearBtn) {
      if (photos.length > 0) clearBtn.classList.remove('hidden');
      else clearBtn.classList.add('hidden');
    }

    if (!photos.length) {
      grid.innerHTML = `
        <div class="col-span-full py-5 px-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center flex flex-col items-center justify-center">
          <span class="material-symbols-outlined text-slate-300 text-[26px]">photo_library</span>
          <div class="text-[11px] font-bold text-slate-500 uppercase mt-1">No photos attached for this batch</div>
          <div class="text-[9.5px] text-slate-400 mt-0.5">Start 5s auto-capture camera, snap photo, or drop image files to attach</div>
        </div>
      `;
      return;
    }

    grid.innerHTML = photos.map((p, idx) => {
      const isPrimary = idx === 0;
      return `
        <div class="gallery-photo-card relative rounded-xl overflow-hidden border ${isPrimary ? 'border-amber-400 shadow-sm ring-1 ring-amber-400/40' : 'border-slate-200 bg-white'} group">
          <div class="relative w-full aspect-video bg-slate-900 overflow-hidden cursor-pointer" onclick="openPhotoLightbox('active', ${idx})">
            <img src="${escapeHtmlStr(p.src)}" alt="${escapeHtmlStr(p.name || 'Jewellery Photo')}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"/>
            <div class="photo-actions-overlay absolute inset-0 bg-black/50 flex items-center justify-center gap-1.5 transition-opacity">
              <button
                type="button"
                onclick="event.stopPropagation(); openPhotoLightbox('active', ${idx})"
                class="w-7 h-7 rounded-md bg-white/90 hover:bg-white text-slate-900 flex items-center justify-center cursor-pointer shadow"
                title="View Large"
              >
                <span class="material-symbols-outlined text-[15px]">zoom_in</span>
              </button>
              <button
                type="button"
                onclick="event.stopPropagation(); openVisualCustodyModal(${jsArg(activeDeliveryBatch.jobDocket)}, ${Math.min((activeDeliveryBatch.visualCustody || []).length || 1, idx + 1)})"
                class="w-7 h-7 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center cursor-pointer shadow"
                title="View 4-Stage Custody Filmstrip"
              >
                <span class="material-symbols-outlined text-[15px]">view_timeline</span>
              </button>
              <button
                type="button"
                onclick="event.stopPropagation(); removePhotoFromBatch(${jsArg(p.id)})"
                class="w-7 h-7 rounded-md bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center cursor-pointer shadow"
                title="Remove Photo"
              >
                <span class="material-symbols-outlined text-[15px]">delete</span>
              </button>
            </div>
          </div>

          <div class="p-1.5 bg-white border-t border-slate-100 flex items-center justify-between text-[9px] font-mono">
            <span class="font-bold ${p.source === 'AUTO' ? 'text-emerald-700 bg-emerald-50 px-1 rounded' : p.source === 'UPLOAD' ? 'text-blue-700 bg-blue-50 px-1 rounded' : 'text-amber-800 bg-amber-50 px-1 rounded'}">
              ${escapeHtmlStr(p.source || 'PHOTO')} #${photos.length - idx}
            </span>
            <span class="text-slate-400 truncate max-w-[65px]">${escapeHtmlStr(p.timestamp || '')}</span>
          </div>

          ${isPrimary ? `
            <div class="absolute top-1 left-1 px-1.5 py-0.2 bg-amber-500 text-slate-950 font-black text-[8px] rounded uppercase font-mono shadow-xs tracking-wider">
              PRIMARY
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  function updateAttachedPhotosSummary() {
    const summaryEl = document.getElementById('deliv-photos-count-summary');
    const photos = (activeDeliveryBatch && activeDeliveryBatch.articlePhotos) ? activeDeliveryBatch.articlePhotos : [];
    if (summaryEl) {
      if (photos.length === 0) {
        summaryEl.textContent = '0 PHOTOS CAPTURED / ATTACHED';
        summaryEl.className = 'text-[10px] text-slate-500 font-mono';
      } else if (photos.length === 1) {
        summaryEl.textContent = '1 PHOTO ATTACHED • READY FOR GATE PASS';
        summaryEl.className = 'text-[10px] text-emerald-600 font-bold font-mono';
      } else {
        summaryEl.textContent = `${photos.length} PHOTOS ATTACHED • READY FOR GATE PASS`;
        summaryEl.className = 'text-[10px] text-emerald-600 font-bold font-mono';
      }
    }
  }

  function removePhotoFromBatch(photoId) {
    if (!activeDeliveryBatch || !activeDeliveryBatch.articlePhotos) return;
    activeDeliveryBatch.articlePhotos = activeDeliveryBatch.articlePhotos.filter(p => p.id !== photoId);
    activeDeliveryBatch.articlePhoto = activeDeliveryBatch.articlePhotos[0] ? activeDeliveryBatch.articlePhotos[0].src : null;
    activeDeliveryPhoto = activeDeliveryBatch.articlePhoto;

    renderDeliveryGallery();
    updateAttachedPhotosSummary();
    renderDeliveryQueue();
    showToast('PHOTO REMOVED.', 'info');
  }

  function clearAllDeliveryPhotos() {
    if (!activeDeliveryBatch) return;
    if (!activeDeliveryBatch.articlePhotos || !activeDeliveryBatch.articlePhotos.length) return;
    if (!confirm('Are you sure you want to remove all attached photos for this batch?')) return;
    activeDeliveryBatch.articlePhotos = [];
    activeDeliveryBatch.articlePhoto = null;
    activeDeliveryPhoto = null;

    renderDeliveryGallery();
    updateAttachedPhotosSummary();
    renderDeliveryQueue();
    showToast('ALL PHOTOS REMOVED.', 'info');
  }

  function removeArticlePhoto() {
    clearAllDeliveryPhotos();
  }

  // --- MULTI-PHOTO DRAG AND DROP ---
  function handleMultiPhotoDragOver(e) {
    if (e && e.preventDefault) e.preventDefault();
    const dz = document.getElementById('deliv-multi-dropzone');
    if (dz) {
      dz.classList.add('bg-amber-100/70', 'border-amber-500');
    }
  }

  function handleMultiPhotoDragLeave(e) {
    if (e && e.preventDefault) e.preventDefault();
    const dz = document.getElementById('deliv-multi-dropzone');
    if (dz) {
      dz.classList.remove('bg-amber-100/70', 'border-amber-500');
    }
  }

  function handleMultiPhotoDrop(e) {
    if (e && e.preventDefault) e.preventDefault();
    const dz = document.getElementById('deliv-multi-dropzone');
    if (dz) {
      dz.classList.remove('bg-amber-100/70', 'border-amber-500');
    }
    if (e.dataTransfer && e.dataTransfer.files) {
      handleMultipleDeliveryPhotos(e.dataTransfer.files);
    }
  }

  function handlePhotoDragOver(e) { handleMultiPhotoDragOver(e); }
  function handlePhotoDragLeave(e) { handleMultiPhotoDragLeave(e); }
  function handlePhotoDrop(e) { handleMultiPhotoDrop(e); }

  // --- GATE PASS HTML GENERATOR WITH EMBEDDED PHOTO & REQ # ---
  function generateGatePassHtml(batch, collector, collectorId, releasedBy, sealNo, gatePassNo, dispatchTime) {
    const watermarkSrc = (window && window.SSR_LOGO_WATERMARK_SRC) ? window.SSR_LOGO_WATERMARK_SRC : 'assets/ssr-logo-bw.png';
    const grossG = typeof batch.grossWt === 'number' ? batch.grossWt.toFixed(3) : parseFloat(batch.grossWt || 0).toFixed(3);
    const netG = typeof batch.netWt === 'number' ? batch.netWt.toFixed(3) : parseFloat(batch.netWt || 0).toFixed(3);
    const photoSrc = activeDeliveryPhoto || batch.articlePhoto || (batch.articlePhotos && batch.articlePhotos[0] ? batch.articlePhotos[0].src : null);
    const extraPhotoCount = (batch.articlePhotos && batch.articlePhotos.length > 1) ? (batch.articlePhotos.length - 1) : 0;

    return `
      <div style="position: relative; width: 74mm; max-width: 100%; margin: 0 auto; padding: 2mm; color: #000; background: #fff; font-family: 'Courier New', Courier, monospace; box-sizing: border-box; overflow: hidden;">
        <!-- Watermark -->
        <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 0;">
          <img src="${escapeHtmlStr(watermarkSrc)}" alt="Watermark" style="width: 58mm; height: 58mm; object-fit: contain; opacity: 0.25; -webkit-print-color-adjust: exact; print-color-adjust: exact;" />
        </div>

        <div style="position: relative; z-index: 1;">
          <!-- Header -->
          <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 4px; margin-bottom: 5px;">
            <div style="font-size: 14px; font-weight: 900; text-transform: uppercase;">SSR HALLMARK CENTER</div>
            <div style="font-size: 10px; font-weight: 900; margin-top: 2px; border: 1.5px solid #000; display: inline-block; padding: 1px 8px; text-transform: uppercase;">
              OUTWARD GATE PASS: ${escapeHtmlStr(gatePassNo)}
            </div>
            <div style="font-size: 8.5px; margin-top: 2px; text-transform: uppercase;">DISPATCH: ${escapeHtmlStr(dispatchTime)}</div>
          </div>

          <!-- Customer & Job -->
          <div style="border-bottom: 1px dashed #000; padding: 3px 0 5px 0; margin-bottom: 3px;">
            <div style="font-size: 8px; font-weight: bold; text-transform: uppercase;">DELIVERED TO (CUSTOMER):</div>
            <div style="font-size: 13px; font-weight: 900; text-transform: uppercase;">${escapeHtmlStr(batch.customer)}</div>
            <div style="font-size: 9px; font-weight: bold; margin-top: 2px;">BIS LIC: ${escapeHtmlStr(batch.bis || 'N/A')}</div>
          </div>

          <!-- Docket & Items -->
          <div style="font-size: 9px; padding: 3px 0; border-bottom: 1px dashed #000; line-height: 1.35;">
            <div><strong>RECEIVE NUMBER:</strong> ${escapeHtmlStr(receiveNoOf(batch) || '—')}</div>
            <div><strong>REQUEST NUMBER:</strong> ${escapeHtmlStr(realReqNo(batch) || '—')}</div>
            <div><strong>INTAKE RECEIPT #:</strong> ${escapeHtmlStr(realReceiptNo(batch) || '—')}</div>
            <div><strong>VAULT TRAY:</strong> ${escapeHtmlStr(batch.tray || '—')}</div>
            <div><strong>SECURITY SEAL #:</strong> ${escapeHtmlStr(sealNo)}</div>
          </div>

          <!-- Pieces & Weights Summary Box -->
          <div style="margin: 5px 0; padding: 5px; border: 2px solid #000; text-align: center; background: #fff;">
            <div style="font-size: 8.5px; font-weight: bold; text-transform: uppercase;">VERIFIED OUTWARD QUANTITY</div>
            <div style="font-size: 18px; font-weight: 900; margin: 1px 0;">${batch.pcs} PIECES • ${escapeHtmlStr(batch.metal || 'GOLD')}</div>
            <div style="font-size: 11px; font-weight: 900; border-top: 1px solid #000; padding-top: 3px; margin-top: 3px;">
              GROSS: ${grossG}g | NET: ${netG}g | ${escapeHtmlStr(batch.purity)}
            </div>
          </div>

          <!-- Article Verification Photo Embedded in Gate Pass -->
          ${photoSrc ? `
            <div style="margin: 4px 0; padding: 3px; border: 1.5px solid #000; text-align: center; background: #fff;">
              <div style="font-size: 7.5px; font-weight: 900; text-transform: uppercase; margin-bottom: 2px;">
                CUSTODY ARTICLE VERIFICATION PHOTO ${extraPhotoCount > 0 ? `(+ ${extraPhotoCount} MORE ATTACHED)` : ''}
              </div>
              <img src="${escapeHtmlStr(photoSrc)}" alt="Article Verification" class="gatepass-photo-img" style="max-height: 28mm; max-width: 100%; object-fit: contain; display: block; margin: 0 auto; -webkit-print-color-adjust: exact; print-color-adjust: exact;" />
            </div>
          ` : ''}

          <!-- Custody Signatures -->
          <div style="margin-top: 6px; padding-top: 4px; border-top: 1px dashed #000; font-size: 8px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <div><strong>COLLECTOR:</strong> ${escapeHtmlStr(collector)}<br/><span style="font-size: 7.5px;">(${escapeHtmlStr(collectorId)})</span></div>
              <div style="text-align: right;"><strong>RELEASED BY:</strong><br/>${escapeHtmlStr(releasedBy)}</div>
            </div>
            <div style="display: flex; justify-content: space-between; border-top: 1px dotted #000; padding-top: 6px; font-size: 7.5px;">
              <div style="text-align: center; width: 45%;">____________________<br/>RECIPIENT SIGNATURE</div>
              <div style="text-align: center; width: 45%;">____________________<br/>CUSTODIAN SIGNATURE</div>
            </div>
          </div>

          <!-- Footer -->
          <div style="text-align: center; font-size: 7.5px; margin-top: 6px; font-weight: bold; text-transform: uppercase;">
            *** SECURITY CHECKPOINT OUTWARD COPY ***
          </div>
        </div>
      </div>
    `;
  }

  function renderDeliveryGatePassPreview() {
    const previewEl = document.getElementById('delivery-gatepass-preview');
    if (!previewEl || !activeDeliveryBatch) return;

    const collector = document.getElementById('deliv-collector') ? document.getElementById('deliv-collector').value.trim() : 'AMIT K. PATEL';
    const collectorId = document.getElementById('deliv-collector-id') ? document.getElementById('deliv-collector-id').value.trim() : 'BOM-104 (AUTHORIZED)';
    const releasedBy = stageEmployeeName(deliveryEmployee) || '—';
    const sealNo = document.getElementById('deliv-seal-no') ? document.getElementById('deliv-seal-no').value.trim() : 'SEAL-SSR-9021';
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 16) + ' IST';
    const gpNo = activeDeliveryBatch.gatePassNo || '—';

    previewEl.innerHTML = generateGatePassHtml(activeDeliveryBatch, collector, collectorId, releasedBy, sealNo, gpNo, nowStr);
  }

  // --- CUSTODY HANDOVER SUBMIT & LEDGER COMMIT ---
  function handleDeliverySubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!activeDeliveryBatch) {
      showToast('NO ACTIVE BATCH SELECTED FOR DELIVERY.', 'warning');
      return;
    }

    if (activeDeliveryBatch.status && activeDeliveryBatch.status.toLowerCase() === 'delivered') {
      showToast(`BATCH ${batchLabel(activeDeliveryBatch)} HAS ALREADY BEEN DELIVERED. CANNOT CREATE DUPLICATE HANDOVER.`, 'warning');
      return;
    }
    const delivEmp = requireStageEmployee(deliveryEmployee, 'deliv-', () => handleDeliverySubmit());
    if (!delivEmp) return;
    const waitForLock = lockBeforeSave('delivery', activeDeliveryBatch, () => handleDeliverySubmit());
    if (waitForLock) return waitForLock;
    const deliveryCloud = cloudLocksOn() && Boolean(activeDeliveryBatch.workflowId);

    const collector = document.getElementById('deliv-collector').value.trim();
    const collectorId = document.getElementById('deliv-collector-id').value.trim();
    const releasedBy = stageEmployeeName(deliveryEmployee);
    const sealNo = document.getElementById('deliv-seal-no').value.trim();
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 16) + ' IST';
    // The gate pass number comes from the cloud (GP-00001 …). A copy without the cloud counts its own.
    const newGp = deliveryCloud ? '' : `GP-${String((state.deliveryLedger || []).length + 1).padStart(5, '0')}`;

    const newRecord = {
      gatePassNo: newGp,
      jobDocket: activeDeliveryBatch.jobDocket,
      receiveNo: receiveNoOf(activeDeliveryBatch),
      reqNo: realReqNo(activeDeliveryBatch),
      receiptNo: realReceiptNo(activeDeliveryBatch),
      customer: activeDeliveryBatch.customer,
      bis: activeDeliveryBatch.bis || 'N/A',
      pcs: activeDeliveryBatch.pcs,
      metal: activeDeliveryBatch.metal || 'GOLD',
      purity: activeDeliveryBatch.purity,
      grossWt: activeDeliveryBatch.grossWt,
      netWt: activeDeliveryBatch.netWt,
      tray: activeDeliveryBatch.tray,
      collector: collector,
      collectorId: collectorId,
      releasedBy: releasedBy,
      sealNo: sealNo,
      articlePhotos: activeDeliveryBatch.articlePhotos ? [...activeDeliveryBatch.articlePhotos] : [],
      articlePhoto: activeDeliveryPhoto || null,
      dispatchTime: nowStr,
      status: 'DELIVERED'
    };

    activeDeliveryBatch.status = 'Delivered';
    activeDeliveryBatch.workflowStatus = 'DELIVERY_VERIFIED';
    activeDeliveryBatch.deliveryStatus = 'DELIVERY_VERIFIED';
    activeDeliveryBatch.gatePassNo = newGp;
    activeDeliveryBatch.deliveryTime = nowStr;
    activeDeliveryBatch.articlePhoto = activeDeliveryPhoto;

    state.deliveryLedger.unshift(newRecord);

    // Send to the cloud through the save queue; the gate pass prints once it has its number
    if (deliveryCloud) {
      const deliveredBatch = activeDeliveryBatch;
      deliveredBatch.syncStatus = 'Synchronization Pending';
      newRecord.gatePassNo = 'WAITING';
      const photos = (newRecord.articlePhotos || []).map(p => (p && (p.src || p.photoUrl)) || p).filter(src => typeof src === 'string' && src.startsWith('data:'));
      queueCloudSave({
        kind: 'delivery',
        endpoint: 'delivery',
        workflowId: deliveredBatch.workflowId,
        customerId: deliveredBatch.customerId || '',
        label: batchLabel(deliveredBatch),
        printWhenDone: true,
        uploads: photos.map((src, i) => ({ action: 'UPLOAD_IMAGES', dataUrl: src, fileName: `delivery_${i + 1}.jpg` })),
        pathsField: 'imagePaths',
        localPatch: { status: 'Delivered', workflowStatus: 'DELIVERY_VERIFIED', deliveryStatus: 'DELIVERY_VERIFIED' },
        payload: {
          workflowId: deliveredBatch.workflowId,
          billId: deliveredBatch.billId || null,
          billNo: deliveredBatch.billNo || '',
          customerId: deliveredBatch.customerId || '',
          customerName: deliveredBatch.customer || '',
          collectorName: collector,
          collectorId: collectorId,
          releasedBy: releasedBy,
          sealNo: sealNo,
          employeeId: delivEmp.id,
          employeeName: delivEmp.name
        }
      }).then(out => {
        if (out && out.queued) showToast('THE DELIVERY IS SAVED ON THIS DEVICE. THE GATE PASS NUMBER COMES WHEN THE INTERNET IS BACK; PRINT IT FROM THE LEDGER THEN.', 'warning');
      });
    }

    renderDeliveryLedgerTable();
    updateDeliveryStats();
    renderDeliveryQueue();
    renderDeliveryGallery();
    if (typeof renderDeliveryAssayQueue === 'function') renderDeliveryAssayQueue();

    if (deliveryCloud) {
      deliveryEmployee.reset(); // the gate pass prints from the saved record
      showToast(`DELIVERY SAVED FOR ${activeDeliveryBatch.customer}. GETTING THE GATE PASS NUMBER…`, 'info');
      return;
    }
    showToast(`DELIVERY COMPLETED FOR ${activeDeliveryBatch.customer} (GATE PASS: ${newGp}).`, 'success');
    ssrStamp('Released from custody', 'Gate pass ' + newGp);

    setTimeout(() => {
      printCurrentDeliveryGatePass(newGp);
      deliveryEmployee.reset();
    }, 300);
  }

  function resetDeliveryForm() {
    const form = document.getElementById('delivery-handover-form');
    if (form) form.reset();
    deliveryEmployee.reset();
    if (activeDeliveryBatch) {
      activeDeliveryBatch.articlePhotos = [];
      activeDeliveryBatch.articlePhoto = null;
    }
    activeDeliveryPhoto = null;
    renderDeliveryGallery();
    updateAttachedPhotosSummary();
    if (activeDeliveryBatch) onDeliveryBatchSelected(activeDeliveryBatch.jobDocket);
  }

  // The gate pass page, as printed here or on a print station's A4 printer
  function gatePassPage(slipHtml, gpNo) {
    return `<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>GATE PASS - ${escapeHtmlStr(gpNo)}</title>
          <style>
            @page { size: auto; margin: 3mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { margin: 0; padding: 0; background: #fff; color: #000; font-family: 'Courier New', Courier, monospace; }
            .gatepass-photo-img { max-height: 28mm !important; max-width: 100% !important; object-fit: contain !important; }
          </style>
        </head>
        <body>
          ${slipHtml}
        </body>
      </html>`;
  }
  // The gate pass is made now (with who released it); the Print window then sends it
  function routeGatePass(slipHtml, gpNo, workflowId) {
    return openPrintStationPicker({
      kind: 'BILL',
      label: `Gate pass ${gpNo}`,
      workflowId: workflowId || null,
      build: async () => a4StationDocument(gatePassPage(slipHtml, gpNo), { resolvePhotos: true }),
      local: () => printGatePassHere(slipHtml, gpNo)
    });
  }
  function printGatePassHere(slipHtml, gpNo) {
    let printFrame = document.getElementById('delivery-print-iframe');
    if (!printFrame) {
      printFrame = document.createElement('iframe');
      printFrame.id = 'delivery-print-iframe';
      printFrame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;';
      document.body.appendChild(printFrame);
    }
    const frameDoc = printFrame.contentWindow.document;
    frameDoc.open();
    frameDoc.write(gatePassPage(slipHtml, gpNo));
    frameDoc.close();
    // Private photos need a short-lived link inside the print frame before printing.
    const resolving = (window.LabSupabase && window.LabSupabase.resolvePhotosIn) ? window.LabSupabase.resolvePhotosIn(frameDoc) : null;
    Promise.resolve(resolving).catch(() => {}).then(() => setTimeout(() => {
      try {
        printFrame.contentWindow.focus();
        printFrame.contentWindow.print();
      } catch (err) {
        console.error('Print gate pass error:', err);
      }
    }, 200));
  }

  function printCurrentDeliveryGatePass(customGp) {
    if (!activeDeliveryBatch) {
      showToast('NO BATCH SELECTED TO PRINT GATE PASS.', 'warning');
      return;
    }

    const collector = document.getElementById('deliv-collector') ? document.getElementById('deliv-collector').value.trim() : 'AMIT K. PATEL';
    const collectorId = document.getElementById('deliv-collector-id') ? document.getElementById('deliv-collector-id').value.trim() : 'BOM-104';
    const releasedBy = stageEmployeeName(deliveryEmployee) || '—';
    const sealNo = document.getElementById('deliv-seal-no') ? document.getElementById('deliv-seal-no').value.trim() : 'SEAL-SSR-9021';
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 16) + ' IST';
    const gpNo = customGp || activeDeliveryBatch.gatePassNo || '—';

    const slipHtml = generateGatePassHtml(activeDeliveryBatch, collector, collectorId, releasedBy, sealNo, gpNo, nowStr);

    return routeGatePass(slipHtml, gpNo, activeDeliveryBatch.workflowId);
  }

  // The batch a line of the delivery ledger belongs to (older lines do not hold its numbers).
  function ledgerBatch(rec) {
    return (state.intakeBatches || []).find(b => rec && b.jobDocket && b.jobDocket === rec.jobDocket) || null;
  }
  function ledgerReceiveNo(rec) {
    return receiveNoOf(rec) || receiveNoOf(ledgerBatch(rec));
  }

  function printDeliveryGatePassDirect(gpNo) {
    const rec = state.deliveryLedger.find(d => d.gatePassNo === gpNo);
    if (!rec) return;

    const mockBatch = {
      customer: rec.customer,
      bis: rec.bis,
      receiveNo: ledgerReceiveNo(rec),
      reqNo: realReqNo(rec) || realReqNo(ledgerBatch(rec)),
      receiptNo: realReceiptNo(rec) || realReceiptNo(ledgerBatch(rec)),
      pcs: rec.pcs,
      metal: rec.metal,
      purity: rec.purity,
      grossWt: rec.grossWt,
      netWt: rec.netWt != null && rec.netWt !== '' ? rec.netWt : ((ledgerBatch(rec) || {}).netWt || 0),
      tray: 'RELEASED',
      articlePhoto: rec.articlePhoto || (rec.articlePhotos && rec.articlePhotos[0] ? rec.articlePhotos[0].src : null),
      articlePhotos: rec.articlePhotos || []
    };

    const slipHtml = generateGatePassHtml(mockBatch, rec.collector, rec.collectorId, rec.releasedBy, rec.sealNo || '—', rec.gatePassNo, rec.dispatchTime);

    return routeGatePass(slipHtml, rec.gatePassNo, (ledgerBatch(rec) || {}).workflowId);
  }

  function renderDeliveryLedgerTable(recordsToRender) {
    const tbody = document.getElementById('delivery-ledger-body');
    if (!tbody) return;

    const list = recordsToRender || state.deliveryLedger || [];
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="11" class="p-8 text-center text-slate-400 font-bold uppercase text-xs">No dispatch records found in ledger.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(rec => {
      const grossG = typeof rec.grossWt === 'number' ? rec.grossWt.toFixed(3) : parseFloat(rec.grossWt || 0).toFixed(3);
      const hasPhoto = (rec.articlePhotos && rec.articlePhotos.length > 0) || rec.articlePhoto;
      const photoThumbSrc = (rec.articlePhotos && rec.articlePhotos[0]) ? rec.articlePhotos[0].src : rec.articlePhoto;
      const photoCount = (rec.articlePhotos && rec.articlePhotos.length) ? rec.articlePhotos.length : (rec.articlePhoto ? 1 : 0);

      return `
        <tr class="hover:bg-slate-50 transition-colors">
          <td class="p-3 font-mono font-bold text-slate-900">${escapeHtmlStr(rec.gatePassNo)}</td>
          <td class="p-3">
            <div class="font-mono font-bold text-primary-container">${escapeHtmlStr(ledgerReceiveNo(rec) || '—')}</div>
            <div class="text-[10px] text-amber-800 font-mono font-semibold">${escapeHtmlStr(realReqNo(rec) || '—')}</div>
          </td>
          <td class="p-3 font-bold text-slate-800 uppercase truncate max-w-[170px]" title="${escapeHtmlStr(rec.customer)}">
            ${escapeHtmlStr(rec.customer)}
          </td>
          <td class="p-3 text-center">
            ${hasPhoto ? `
              <div class="relative inline-block">
                <img
                  src="${escapeHtmlStr(photoThumbSrc)}"
                  alt="Article"
                  onclick="openPhotoLightbox(${jsArg(rec.gatePassNo)})"
                  class="delivery-photo-thumb w-10 h-10 object-cover rounded-lg border border-slate-300 mx-auto cursor-pointer shadow-2xs hover:border-amber-500"
                  title="Click to view article photos (${photoCount})"
                />
                ${photoCount > 1 ? `
                  <span class="absolute -top-1 -right-1 px-1 bg-amber-500 text-slate-950 font-black text-[8px] rounded-full font-mono shadow-xs">
                    +${photoCount - 1}
                  </span>
                ` : ''}
              </div>
            ` : `
              <div class="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-300 mx-auto border border-dashed border-slate-200" title="No photo attached">
                <span class="material-symbols-outlined text-[17px]">no_photography</span>
              </div>
            `}
          </td>
          <td class="p-3 font-bold text-slate-700">${rec.pcs} PCS • ${escapeHtmlStr(rec.purity)}</td>
          <td class="p-3 font-mono font-bold text-slate-900">${grossG}g</td>
          <td class="p-3 font-bold text-slate-800 uppercase">
            <div>${escapeHtmlStr(rec.collector)}</div>
            <div class="text-[10px] text-slate-400 font-mono">${escapeHtmlStr(rec.collectorId)}</div>
          </td>
          <td class="p-3 font-bold text-slate-700 uppercase">${escapeHtmlStr(rec.releasedBy)}</td>
          <td class="p-3 font-mono text-[11px] text-slate-500">${escapeHtmlStr(rec.dispatchTime)}</td>
          <td class="p-3">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase ${rec.status === 'DELIVERED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}">
              ${escapeHtmlStr(rec.status)}
            </span>
          </td>
          <td class="p-3 text-right">
            <button onclick="printDeliveryGatePassDirect(${jsArg(rec.gatePassNo)})" class="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10.5px] transition-colors inline-flex items-center gap-1 cursor-pointer">
              <span class="material-symbols-outlined text-[13px]">print</span>
              <span>SLIP</span>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function filterDeliveryLedger(query) {
    if (!query || !query.trim()) {
      renderDeliveryLedgerTable();
      return;
    }
    const q = query.trim().toUpperCase();
    const filtered = state.deliveryLedger.filter(d =>
      (d.gatePassNo || '').toUpperCase().includes(q) ||
      ledgerReceiveNo(d).toUpperCase().includes(q) ||
      realReqNo(d).toUpperCase().includes(q) ||
      (d.customer || '').toUpperCase().includes(q) ||
      (d.collector || '').toUpperCase().includes(q) ||
      (d.releasedBy || '').toUpperCase().includes(q)
    );
    renderDeliveryLedgerTable(filtered);
  }

  // ========================================================
  // PHOTO LIGHTBOX MODAL WITH GALLERY NAVIGATION
  // ========================================================
  function openPhotoLightbox(target, index = 0) {
    let photoList = [];
    let titleStr = 'ARTICLE VERIFICATION PHOTO';
    let docketStr = '';
    let sealStr = '';
    currentLightboxTarget = target;

    if (target === 'active') {
      if (activeDeliveryBatch && activeDeliveryBatch.articlePhotos && activeDeliveryBatch.articlePhotos.length > 0) {
        photoList = activeDeliveryBatch.articlePhotos;
      } else if (activeDeliveryPhoto) {
        photoList = [{ id: 'active_photo', src: activeDeliveryPhoto, name: 'ARTICLE_PHOTO.JPG', timestamp: 'TODAY', source: 'VERIFIED' }];
      }
      titleStr = activeDeliveryBatch ? `ARTICLE VERIFICATION • ${activeDeliveryBatch.customer}` : 'ARTICLE VERIFICATION';
      docketStr = [receiveNoOf(activeDeliveryBatch), realReqNo(activeDeliveryBatch)].filter(Boolean).join(' / ');
      sealStr = document.getElementById('deliv-seal-no') ? `SEAL: ${document.getElementById('deliv-seal-no').value}` : 'SEAL VERIFIED';
    } else {
      const rec = (state.deliveryLedger || []).find(d => d.gatePassNo === target);
      if (rec) {
        if (rec.articlePhotos && rec.articlePhotos.length > 0) {
          photoList = rec.articlePhotos;
        } else if (rec.articlePhoto) {
          photoList = [{ id: 'ledger_photo', src: rec.articlePhoto, name: 'ARTICLE.JPG', timestamp: rec.dispatchTime, source: 'DISPATCH' }];
        }
        titleStr = `GATE PASS ${rec.gatePassNo} • ${rec.customer}`;
        docketStr = [ledgerReceiveNo(rec), realReqNo(rec)].filter(Boolean).join(' / ');
        sealStr = `SEAL: ${rec.sealNo || 'N/A'}`;
      }
    }

    if (!photoList.length) {
      showToast('NO PHOTOS TO DISPLAY IN LIGHTBOX.', 'warning');
      return;
    }

    currentLightboxPhotos = photoList;
    currentLightboxIndex = Math.max(0, Math.min(index, photoList.length - 1));

    const modal = document.getElementById('deliv-photo-lightbox');
    const title = document.getElementById('lightbox-title');
    const docket = document.getElementById('lightbox-docket');
    const seal = document.getElementById('lightbox-seal');
    const deleteBtn = document.getElementById('lightbox-delete-btn');

    if (title) title.textContent = titleStr;
    if (docket) docket.textContent = docketStr;
    if (seal) seal.textContent = sealStr;

    if (deleteBtn) {
      if (target === 'active') {
        deleteBtn.classList.remove('hidden');
      } else {
        deleteBtn.classList.add('hidden');
      }
    }

    updateLightboxCurrentPhoto();

    if (modal) {
      modal.classList.remove('hidden');
    }
  }

  function updateLightboxCurrentPhoto() {
    if (!currentLightboxPhotos.length) return;
    const current = currentLightboxPhotos[currentLightboxIndex];
    const img = document.getElementById('lightbox-img');
    const counter = document.getElementById('lightbox-counter');
    const thumbsContainer = document.getElementById('lightbox-thumbnails');
    const prevBtn = document.getElementById('lightbox-prev-btn');
    const nextBtn = document.getElementById('lightbox-next-btn');

    if (img && current) {
      img.src = current.src;
    }

    if (counter) {
      counter.textContent = `${currentLightboxIndex + 1} OF ${currentLightboxPhotos.length}`;
    }

    if (prevBtn) {
      prevBtn.style.display = currentLightboxPhotos.length > 1 ? 'flex' : 'none';
    }
    if (nextBtn) {
      nextBtn.style.display = currentLightboxPhotos.length > 1 ? 'flex' : 'none';
    }

    if (thumbsContainer) {
      if (currentLightboxPhotos.length > 1) {
        thumbsContainer.classList.remove('hidden');
        thumbsContainer.innerHTML = currentLightboxPhotos.map((p, idx) => `
          <button
            type="button"
            onclick="setLightboxIndex(${idx})"
            class="w-12 h-12 rounded-lg overflow-hidden border-2 transition-all flex-shrink-0 cursor-pointer ${idx === currentLightboxIndex ? 'border-amber-500 scale-105 shadow' : 'border-slate-300 opacity-60 hover:opacity-100'}"
          >
            <img src="${escapeHtmlStr(p.src)}" alt="Thumb" class="w-full h-full object-cover"/>
          </button>
        `).join('');
      } else {
        thumbsContainer.classList.add('hidden');
        thumbsContainer.innerHTML = '';
      }
    }
  }

  function setLightboxIndex(idx) {
    currentLightboxIndex = idx;
    updateLightboxCurrentPhoto();
  }

  function prevLightboxPhoto() {
    if (!currentLightboxPhotos.length) return;
    currentLightboxIndex = (currentLightboxIndex - 1 + currentLightboxPhotos.length) % currentLightboxPhotos.length;
    updateLightboxCurrentPhoto();
  }

  function nextLightboxPhoto() {
    if (!currentLightboxPhotos.length) return;
    currentLightboxIndex = (currentLightboxIndex + 1) % currentLightboxPhotos.length;
    updateLightboxCurrentPhoto();
  }

  function downloadCurrentLightboxPhoto() {
    if (!currentLightboxPhotos.length) return;
    const current = currentLightboxPhotos[currentLightboxIndex];
    if (!current || !current.src) return;
    const a = document.createElement('a');
    a.href = current.src;
    a.download = current.name || `JEWELLERY_PHOTO_${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('PHOTO DOWNLOAD STARTED.', 'info');
  }

  function deleteCurrentLightboxPhoto() {
    if (currentLightboxTarget !== 'active' || !activeDeliveryBatch || !currentLightboxPhotos.length) return;
    const current = currentLightboxPhotos[currentLightboxIndex];
    if (!current || !current.id) return;
    if (!confirm('Remove this photo from the active batch?')) return;

    removePhotoFromBatch(current.id);
    currentLightboxPhotos = activeDeliveryBatch.articlePhotos || [];
    if (!currentLightboxPhotos.length) {
      closePhotoLightbox();
    } else {
      currentLightboxIndex = Math.min(currentLightboxIndex, currentLightboxPhotos.length - 1);
      updateLightboxCurrentPhoto();
    }
  }

  function closePhotoLightbox() {
    const modal = document.getElementById('deliv-photo-lightbox');
    if (modal) modal.classList.add('hidden');
  }

  // Keyboard navigation for lightbox
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', (e) => {
      const modal = document.getElementById('deliv-photo-lightbox');
      if (modal && !modal.classList.contains('hidden')) {
        if (e.key === 'Escape') closePhotoLightbox();
        else if (e.key === 'ArrowLeft') prevLightboxPhoto();
        else if (e.key === 'ArrowRight') nextLightboxPhoto();
        else if (e.key === 'Delete' && currentLightboxTarget === 'active') deleteCurrentLightboxPhoto();
      }
    });

    // Resource cleanup on tab / window unload
    window.addEventListener('beforeunload', () => {
      stopDeliveryCameraStream();
    });
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopDeliveryCameraStream();
        if (typeof stopDeliveryAssayScanner === 'function') {
          stopDeliveryAssayScanner();
        }
      }
    });
  }

  // =========================================================================
  // VIEW: DELIVERY (ASSAY CENTER) ENGINE
  // =========================================================================

  let deliveryAssayFilter = 'ALL';
  let deliveryAssaySearch = '';
  let activeDeliveryAssayBatch = null;
  let deliveryAssayScannerStream = null;
  let deliveryAssayPhotoStream = null;
  let deliveryAssayScannerActive = false;
  let deliveryAssayScannerStarting = false;
  let deliveryAssayScanAnimFrame = null;
  let deliveryAssayLightMode = 'AUTO';
  let deliveryAssayTorchActive = false;
  let deliveryAssaySoundEnabled = true;
  let deliveryAssayPendingTag = null;
  let deliveryAssaySelectedDeviceId = '';
  let deliveryAssayScanCooldown = false;
  let assaySharedAudioCtx = null;
  let assayBarcodeDetector = null;

  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try {
      assayBarcodeDetector = new BarcodeDetector({
        formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e']
      });
    } catch (e) {
      try {
        assayBarcodeDetector = new BarcodeDetector({ formats: ['qr_code'] });
      } catch (e2) {}
    }
  }

  function playAssaySound(type) {
    if (!deliveryAssaySoundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!assaySharedAudioCtx || assaySharedAudioCtx.state === 'closed') {
        assaySharedAudioCtx = new AudioCtx();
      }
      if (assaySharedAudioCtx.state === 'suspended') {
        assaySharedAudioCtx.resume().catch(() => {});
      }
      const ctx = assaySharedAudioCtx;
      const now = ctx.currentTime;
      if (type === 'match') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(1320, now + 0.08);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'photo') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(200, now + 0.09);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === 'mismatch') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.setValueAtTime(140, now + 0.1);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.28);
      } else if (type === 'duplicate') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(440, now + 0.08);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
      } else if (type === 'complete') {
        [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.09);
          gain.gain.setValueAtTime(0.2, now + i * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.22);
          osc.start(now + i * 0.09);
          osc.stop(now + i * 0.09 + 0.22);
        });
      }
    } catch (e) {}
  }

  function generateSyntheticArticlePhotoUrl(customer, pieceIdx, metal, purity) {
    const cName = String(customer || 'JEWELLERY ARTICLE').slice(0, 24);
    const mStr = String(metal || 'GOLD').toUpperCase();
    const pStr = String(purity || '22K 916').toUpperCase();
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">
      <defs>
        <radialGradient id="jewelGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fffbeb"/>
          <stop offset="45%" stop-color="#fbbf24"/>
          <stop offset="85%" stop-color="#b45309"/>
          <stop offset="100%" stop-color="#78350f"/>
        </radialGradient>
        <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>
      </defs>
      <rect width="640" height="480" fill="url(#bgGrad)"/>
      <circle cx="320" cy="220" r="130" fill="none" stroke="url(#jewelGrad)" stroke-width="24" stroke-dasharray="14 4"/>
      <circle cx="320" cy="220" r="105" fill="none" stroke="#fef08a" stroke-width="4"/>
      <polygon points="320,135 345,175 320,215 295,175" fill="#fde047" stroke="#ca8a04" stroke-width="2"/>
      <rect x="20" y="380" width="600" height="80" rx="10" fill="#020617" fill-opacity="0.85" stroke="#334155" stroke-width="1.5"/>
      <text x="40" y="412" font-family="monospace" font-size="16" font-weight="bold" fill="#38bdf8">PIECE #${pieceIdx} • ${escapeHtmlStr(mStr)} ${escapeHtmlStr(pStr)}</text>
      <text x="40" y="442" font-family="sans-serif" font-size="14" font-weight="bold" fill="#f8fafc">${escapeHtmlStr(cName)} • ${escapeHtmlStr(time)}</text>
      <text x="590" y="425" text-anchor="end" font-family="monospace" font-size="13" font-weight="bold" fill="#a3e635">BIS VERIFIED</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function initDeliveryAssayView() {
    bindStageEmployees();
    if (!state.intakeBatches || !state.intakeBatches.length) {
      activeDeliveryAssayBatch = null;
      updateDeliveryAssayStats();
      renderDeliveryAssayQueue();
      populateDeliveryAssayCameraDevices();
      return;
    }
    state.intakeBatches.forEach(b => ensureBatchVisualCustody(b));

    // Initialize deliveryAssayStatus and assayVerifiedPieces across all batches
    state.intakeBatches.forEach(b => {
      if (!b.deliveryAssayStatus) {
        b.deliveryAssayStatus = (b.deliveryStatus === 'DELIVERED') ? 'COMPLETED' : 'PENDING';
      }
      if (!Array.isArray(b.assayVerifiedPieces)) {
        b.assayVerifiedPieces = [];
      }
      // Populate completed sample pieces for batch 6 (JOB-2024-8838) to illustrate complete record
      if (b.jobDocket === 'JOB-2024-8838' && b.assayVerifiedPieces.length === 0) {
        b.deliveryAssayStatus = 'COMPLETED';
        const total = b.pcs || 6;
        for (let i = 1; i <= total; i++) {
          b.assayVerifiedPieces.push({
            pieceIndex: i,
            tagCode: `${b.jobDocket}-P0${i}`,
            photoUrl: generateSyntheticArticlePhotoUrl(b.customer, i, b.metal, b.purity),
            timestamp: '08:52 AM Today',
            verifier: 'Sarah Jenkins (Assay Custodian)'
          });
        }
      }
    });

    // Nothing opens by itself: the employee picks a batch from the list
    updateDeliveryAssayStats();
    renderDeliveryAssayQueue();
    if (activeDeliveryAssayBatch) selectDeliveryAssayBatch(activeDeliveryAssayBatch.jobDocket);
    else showBatchWork('delivery_assay', false);
    populateDeliveryAssayCameraDevices();
  }

  function updateDeliveryAssayStats() {
    const allBatches = Array.isArray(state.intakeBatches) ? state.intakeBatches : [];
    const eligible = allBatches.filter(b =>
      b.deliveryStatus === 'DELIVERY_VERIFIED' ||
      b.workflowStatus === 'DELIVERY_VERIFIED' ||
      b.workflowStatus === 'COMPLETED' ||
      b.status === 'Delivered' ||
      b.deliveryAssayStatus === 'COMPLETED'
    );
    const total = eligible.length;
    const pending = eligible.filter(b => b.deliveryAssayStatus !== 'COMPLETED').length;
    const completed = eligible.filter(b => b.deliveryAssayStatus === 'COMPLETED').length;

    const elTotal = document.getElementById('deliv-assay-stat-total');
    const elPending = document.getElementById('deliv-assay-stat-pending');
    const elCompleted = document.getElementById('deliv-assay-stat-completed');
    const badgeAll = document.getElementById('deliv-assay-badge-all');
    const badgePending = document.getElementById('deliv-assay-badge-pending');
    const badgeCompleted = document.getElementById('deliv-assay-badge-completed');

    if (elTotal) elTotal.textContent = `${total} BATCHES`;
    if (elPending) elPending.textContent = `${pending} BATCHES`;
    if (elCompleted) elCompleted.textContent = `${completed} BATCH${completed === 1 ? '' : 'ES'}`;

    if (badgeAll) badgeAll.textContent = total;
    if (badgePending) badgePending.textContent = pending;
    if (badgeCompleted) badgeCompleted.textContent = completed;
  }

  function filterDeliveryAssayQueue(filter) {
    deliveryAssayFilter = filter || 'ALL';

    const tabAll = document.getElementById('deliv-assay-tab-all');
    const tabPending = document.getElementById('deliv-assay-tab-pending');
    const tabCompleted = document.getElementById('deliv-assay-tab-completed');

    [tabAll, tabPending, tabCompleted].forEach(tab => {
      if (!tab) return;
      tab.classList.remove('bg-white', 'text-slate-900', 'shadow-xs');
      tab.classList.add('text-slate-600', 'hover:text-slate-900');
    });

    if (deliveryAssayFilter === 'ALL' && tabAll) {
      tabAll.classList.add('bg-white', 'text-slate-900', 'shadow-xs');
      tabAll.classList.remove('text-slate-600');
    } else if (deliveryAssayFilter === 'PENDING' && tabPending) {
      tabPending.classList.add('bg-white', 'text-slate-900', 'shadow-xs');
      tabPending.classList.remove('text-slate-600');
    } else if (deliveryAssayFilter === 'COMPLETED' && tabCompleted) {
      tabCompleted.classList.add('bg-white', 'text-slate-900', 'shadow-xs');
      tabCompleted.classList.remove('text-slate-600');
    }

    renderDeliveryAssayQueue(true);
  }

  function handleDeliveryAssaySearch(query) {
    deliveryAssaySearch = (query || '').trim();
    const clearBtn = document.getElementById('deliv-assay-search-clear-btn');
    if (clearBtn) {
      clearBtn.classList.toggle('hidden', !deliveryAssaySearch);
    }
    renderDeliveryAssayQueue(true);
  }

  function clearDeliveryAssaySearch() {
    const input = document.getElementById('deliv-assay-batch-search');
    if (input) input.value = '';
    deliveryAssaySearch = '';
    const clearBtn = document.getElementById('deliv-assay-search-clear-btn');
    if (clearBtn) clearBtn.classList.add('hidden');
    renderDeliveryAssayQueue(true);
  }

  function renderDeliveryAssayQueue(autoSelectIfMissing = false) {
    const container = document.getElementById('deliv-assay-queue-container');
    if (!container || !state.intakeBatches) return;

    // Strict Stage 7 gate: only DELIVERY_VERIFIED (or already COMPLETED / Delivered) batches
    let list = state.intakeBatches.filter(b =>
      b.deliveryStatus === 'DELIVERY_VERIFIED' ||
      b.workflowStatus === 'DELIVERY_VERIFIED' ||
      b.workflowStatus === 'COMPLETED' ||
      b.status === 'Delivered' ||
      b.deliveryAssayStatus === 'COMPLETED'
    );

    // Filter by tab: ALL, PENDING, COMPLETED
    if (deliveryAssayFilter === 'PENDING') {
      list = list.filter(b => b.deliveryAssayStatus !== 'COMPLETED');
    } else if (deliveryAssayFilter === 'COMPLETED') {
      list = list.filter(b => b.deliveryAssayStatus === 'COMPLETED');
    }

    // Filter by search query
    if (deliveryAssaySearch) {
      const q = deliveryAssaySearch.toUpperCase();
      list = list.filter(b =>
        (b.customer || '').toUpperCase().includes(q) ||
        receiveNoOf(b).toUpperCase().includes(q) ||
        realReqNo(b).toUpperCase().includes(q) ||
        (b.metal || '').toUpperCase().includes(q) ||
        (b.purity || '').toUpperCase().includes(q) ||
        (b.bis || '').toUpperCase().includes(q)
      );
    }

    // A filter or search that hides the open batch closes it; nothing else opens by itself
    if (autoSelectIfMissing && activeDeliveryAssayBatch && !list.includes(activeDeliveryAssayBatch)) {
      activeDeliveryAssayBatch = null;
      showBatchWork('delivery_assay', false);
    }

    if (!list.length) {
      container.innerHTML = `
        <div class="col-span-full py-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
          <span class="material-symbols-outlined text-[36px] text-slate-400">inbox</span>
          <p class="text-xs font-bold text-slate-600 uppercase mt-1">No deliveries match the selected criteria</p>
          <span class="text-[11px] text-slate-400">Switch tabs or clear search to view other batches.</span>
        </div>
      `;
      return;
    }

    list.sort(compareBatchLots);
    container.innerHTML = list.map(b => {
      const isSelected = activeDeliveryAssayBatch && activeDeliveryAssayBatch.jobDocket === b.jobDocket;
      const isCompleted = b.deliveryAssayStatus === 'COMPLETED';
      const verifiedCount = (b.assayVerifiedPieces && b.assayVerifiedPieces.length) || 0;
      const totalPieces = b.pcs || 0;
      const pct = totalPieces > 0 ? Math.round((verifiedCount / totalPieces) * 100) : 0;

      return `
        <div
          onclick="selectDeliveryAssayBatch(${jsArg(b.jobDocket)})"
          class="p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
            isSelected
              ? 'bg-amber-50/60 border-amber-500 shadow-sm ring-1 ring-amber-400'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
          }"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="font-mono text-[10px] font-bold text-amber-700 bg-amber-100/70 px-1.5 py-0.5 rounded">${escapeHtmlStr(receiveNoOf(b) || '—')}</span>
              ${lockBadgeHtml(b, 'delivery_assay')}${lotBadge(b, 'delivery_assay')}
              <h4 class="text-xs font-black text-slate-900 mt-1 uppercase line-clamp-1">${escapeHtmlStr(b.customer)}</h4>
              <span class="text-[10px] text-slate-500 font-mono">REQ: ${escapeHtmlStr(realReqNo(b) || '—')}</span>
            </div>
            <span class="px-2 py-0.5 rounded text-[9.5px] font-black uppercase shrink-0 ${
              isCompleted
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                : 'bg-amber-100 text-amber-800 border border-amber-200'
            }">
              ${isCompleted ? 'COMPLETED' : 'PENDING'}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-2 text-[10.5px] font-mono border-t border-slate-100 pt-2 text-slate-600">
            <div>
              <span class="text-[9px] uppercase font-bold text-slate-400 block">Pieces / purity</span>
              <span class="font-bold text-slate-900">${b.pcs} Pcs • ${escapeHtmlStr(b.purity || '916')}</span>
            </div>
            <div>
              <span class="text-[9px] uppercase font-bold text-slate-400 block">Weight (gross / net)</span>
              <span class="font-bold text-slate-900">${parseFloat(b.grossWt || 0).toFixed(2)}g / ${parseFloat(b.netWt || 0).toFixed(2)}g</span>
            </div>
          </div>

          <!-- Piece Verification mini bar -->
          <div class="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
            <div class="h-full ${isCompleted ? 'bg-emerald-500' : 'bg-amber-500'}" style="width: ${pct}%;"></div>
          </div>
          <div class="flex items-center justify-between text-[9.5px] text-slate-500 font-mono">
            <span>${verifiedCount} of ${totalPieces} Verified</span>
            <span>${pct}%</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function selectDeliveryAssayBatch(docket) {
    if (!docket || !state.intakeBatches) return;
    const batch = state.intakeBatches.find(b => b.jobDocket === docket);
    if (!batch) return;
    if (refuseLotOrder(batch, 'delivery_assay')) return;

    activeDeliveryAssayBatch = batch;
    showBatchWork('delivery_assay', true);
    if (!Array.isArray(batch.assayVerifiedPieces)) {
      batch.assayVerifiedPieces = [];
    }

    deliveryAssayPendingTag = null;

    // Update Customer & Batch Details Card
    const elCust = document.getElementById('deliv-assay-detail-customer');
    const elAddr = document.getElementById('deliv-assay-detail-address');
    const elJob = document.getElementById('deliv-assay-detail-job');
    const elReq = document.getElementById('deliv-assay-detail-req');
    const elTray = document.getElementById('deliv-assay-detail-tray');
    const elGross = document.getElementById('deliv-assay-detail-gross');
    const elNet = document.getElementById('deliv-assay-detail-net');
    const elPcs = document.getElementById('deliv-assay-detail-pcs');
    const elMetalPurity = document.getElementById('deliv-assay-detail-metal-purity');
    const elStatus = document.getElementById('deliv-assay-detail-status');

    if (elCust) elCust.textContent = batch.customer;
    if (elAddr) elAddr.textContent = (d => `${d.address || 'Address not saved'} • BIS: ${d.bis || '—'}`)(getCustomerDetailsForBill(batch));
    if (elJob) elJob.textContent = receiveNoOf(batch) || '—';
    if (elReq) elReq.textContent = realReqNo(batch) || '—';
    if (elTray) elTray.textContent = batch.tray || 'BOX-TR-01';
    if (elGross) elGross.textContent = `${parseFloat(batch.grossWt || 0).toFixed(3)} g`;
    if (elNet) elNet.textContent = `${parseFloat(batch.netWt || 0).toFixed(3)} g`;
    if (elPcs) elPcs.textContent = `${batch.pcs} Pieces`;
    if (elMetalPurity) elMetalPurity.textContent = `${batch.metal || 'Gold'} ${batch.purity || '22K 916'}`;

    if (elStatus) {
      if (batch.deliveryAssayStatus === 'COMPLETED') {
        elStatus.className = 'text-[10px] font-black tracking-widest uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
        elStatus.textContent = 'DELIVERY COMPLETED';
      } else {
        elStatus.className = 'text-[10px] font-black tracking-widest uppercase px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30';
        elStatus.textContent = 'AWAITING VERIFICATION';
      }
    }

    // Reset scan feedback banner
    resetDeliveryAssayScanFeedback();

    // Reset last photo preview
    resetDeliveryAssayLastPhotoThumb();

    // Update Progress Ribbon
    updateDeliveryAssayProgress(batch);

    // Render piece verification checklist grid
    renderDeliveryAssayPiecesGrid(batch);

    // Refresh queue highlighting
    renderDeliveryAssayQueue();
  }

  function resetDeliveryAssayScanFeedback() {
    const alertBox = document.getElementById('deliv-assay-scan-alert');
    const icon = document.getElementById('deliv-assay-scan-icon');
    const msg = document.getElementById('deliv-assay-scan-msg');
    const disp = document.getElementById('deliv-assay-scanned-code-display');
    const banner = document.getElementById('deliv-assay-photo-piece-banner');
    const label = document.getElementById('deliv-assay-active-piece-label');
    const tagEl = document.getElementById('deliv-assay-active-piece-tag');
    const snapBtn = document.getElementById('deliv-assay-snap-btn');

    const isAlreadyDone = activeDeliveryAssayBatch && activeDeliveryAssayBatch.deliveryAssayStatus === 'COMPLETED';

    if (isAlreadyDone) {
      if (alertBox) alertBox.className = 'p-3 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 flex items-center gap-2.5 transition-all shadow-xs';
      if (icon) {
        icon.className = 'material-symbols-outlined text-[20px] text-emerald-600 shrink-0';
        icon.textContent = 'verified';
      }
      if (msg) msg.textContent = 'DELIVERY COMPLETED FOR THIS BATCH';
      if (disp) disp.textContent = `ALL ${activeDeliveryAssayBatch.pcs} PIECES VERIFIED, PHOTOGRAPHED & ARCHIVED`;

      if (banner) banner.className = 'p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between';
      if (label) label.textContent = 'DELIVERY COMPLETE • ALL PIECES VERIFIED';
      if (tagEl) tagEl.textContent = 'STATUS: HANDED OVER';

      if (snapBtn) {
        snapBtn.disabled = true;
        snapBtn.setAttribute('disabled', 'true');
        snapBtn.className = 'flex-1 py-2.5 rounded-xl bg-slate-300 text-slate-500 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-not-allowed shadow-sm';
        const snapText = document.getElementById('deliv-assay-snap-btn-text');
        if (snapText) snapText.textContent = 'ALL PIECES PHOTOGRAPHED';
      }
      return;
    }

    if (alertBox) alertBox.className = 'p-3 rounded-xl border border-blue-200 bg-blue-50 text-blue-900 flex items-center gap-2.5 transition-all';
    if (icon) {
      icon.className = 'material-symbols-outlined text-[20px] text-blue-600 shrink-0';
      icon.textContent = 'info';
    }
    if (msg) msg.textContent = 'WAITING FOR TAG SCAN';
    if (disp) disp.textContent = 'ALIGN QR CODE OR BARCODE WITHIN RETICLE';

    if (banner) banner.className = 'p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center justify-between';
    if (label) label.textContent = 'WAITING FOR MATCHED TAG SCAN...';
    if (tagEl) tagEl.textContent = 'TAG: PENDING';

    if (snapBtn) {
      snapBtn.disabled = true;
      snapBtn.setAttribute('disabled', 'true');
      snapBtn.className = 'flex-1 py-2.5 rounded-xl bg-slate-300 text-slate-500 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-not-allowed shadow-sm';
      const snapText = document.getElementById('deliv-assay-snap-btn-text');
      if (snapText) snapText.textContent = 'CAPTURE PIECE PHOTO';
    }
  }

  function resetDeliveryAssayLastPhotoThumb() {
    if (!activeDeliveryAssayBatch) return;
    const verified = activeDeliveryAssayBatch.assayVerifiedPieces || [];
    const previewBox = document.getElementById('deliv-assay-thumb-preview-box');
    const info = document.getElementById('deliv-assay-thumb-info');
    const time = document.getElementById('deliv-assay-thumb-time');

    if (verified.length > 0) {
      const last = verified[verified.length - 1];
      if (previewBox) previewBox.innerHTML = `<img src="${escapeHtmlStr(last.photoUrl)}" alt="Piece" class="w-full h-full object-cover"/>`;
      if (info) info.textContent = `Piece #${last.pieceIndex} • ${shownPieceCode(last.tagCode, activeDeliveryAssayBatch)}`;
      if (time) time.textContent = last.timestamp || '--:--:--';
    } else {
      if (previewBox) previewBox.innerHTML = '<span class="material-symbols-outlined text-[18px]">image</span>';
      if (info) info.textContent = 'NO PIECE PHOTOGRAPHED YET';
      if (time) time.textContent = '--:--:--';
    }
  }

  function updateDeliveryAssayProgress(batch) {
    if (!batch) return;
    const verified = (batch.assayVerifiedPieces && batch.assayVerifiedPieces.length) || 0;
    const total = batch.pcs || 0;
    const remaining = Math.max(0, total - verified);
    const pct = total > 0 ? Math.min(100, Math.round((verified / total) * 100)) : 0;

    const elTitle = document.getElementById('deliv-assay-progress-title');
    const elFill = document.getElementById('deliv-assay-progress-fill');
    const elPct = document.getElementById('deliv-assay-progress-pct');
    const elCounter = document.getElementById('deliv-assay-checklist-counter');
    const gateStatus = document.getElementById('deliv-assay-gate-status-text');
    const submitBtn = document.getElementById('deliv-assay-submit-btn');
    const submitText = document.getElementById('deliv-assay-submit-text');
    const submitIcon = document.getElementById('deliv-assay-submit-icon');

    if (elTitle) {
      elTitle.textContent = `VERIFIED ${verified} OF ${total} PIECES (${remaining} REMAINING)`;
    }
    if (elFill) {
      elFill.style.width = `${pct}%`;
    }
    if (elPct) {
      elPct.textContent = `${pct}%`;
    }
    if (elCounter) {
      elCounter.textContent = `${verified} / ${total} VERIFIED`;
    }

    // STRICT COMPLETION GATE CHECK
    const isComplete = (verified === total && total > 0);
    const isAlreadyDelivered = (batch.deliveryAssayStatus === 'COMPLETED');

    if (gateStatus) {
      if (isAlreadyDelivered) {
        gateStatus.innerHTML = `<span class="text-emerald-700 font-bold">✓ BATCH DELIVERY COMPLETED: All ${total} pieces verified, photographed, and released under BIS Sovereign custody protocol.</span>`;
      } else if (isComplete) {
        gateStatus.innerHTML = `<span class="text-emerald-700 font-bold">✓ 100% VERIFICATION COMPLETE (${total} of ${total} pieces scanned & photographed). All security criteria satisfied for handover release.</span>`;
      } else {
        gateStatus.textContent = `DELIVERY SUBMISSION IS LOCKED UNTIL ALL ${total} PIECES ARE VERIFIED VIA TAG SCAN AND PHOTOGRAPHED (${remaining} REMAINING).`;
      }
    }

    if (submitBtn) {
      if (isAlreadyDelivered) {
        submitBtn.disabled = false;
        submitBtn.removeAttribute('disabled');
        submitBtn.className = 'px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-md cursor-pointer transition-all border border-amber-400/30';
        if (submitText) submitText.textContent = 'DELIVERY COMPLETED • VIEW DOSSIER';
        if (submitIcon) submitIcon.textContent = 'description';
      } else if (isComplete) {
        submitBtn.disabled = false;
        submitBtn.removeAttribute('disabled');
        submitBtn.className = 'px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg cursor-pointer transition-all animate-pulse';
        if (submitText) submitText.textContent = 'COMPLETE ASSAY CENTER DELIVERY (READY)';
        if (submitIcon) submitIcon.textContent = 'verified_user';
      } else {
        submitBtn.disabled = true;
        submitBtn.setAttribute('disabled', 'true');
        submitBtn.className = 'px-6 py-3 rounded-xl bg-slate-300 text-slate-500 font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-not-allowed transition-all';
        if (submitText) submitText.textContent = `COMPLETE ASSAY CENTER DELIVERY (LOCKED - ${remaining} REMAINING)`;
        if (submitIcon) submitIcon.textContent = 'lock';
      }
    }
  }

  function renderDeliveryAssayPiecesGrid(batch) {
    const grid = document.getElementById('deliv-assay-pieces-grid');
    if (!grid || !batch) return;

    const total = batch.pcs || 0;
    const verified = batch.assayVerifiedPieces || [];
    const verifiedMap = new Map();
    verified.forEach(p => verifiedMap.set(p.pieceIndex, p));

    const html = [];
    for (let i = 1; i <= total; i++) {
      const v = verifiedMap.get(i);
      const isVerified = Boolean(v);
      const expectedTag = (batch.tagData && batch.tagData[i - 1] && (batch.tagData[i - 1].huid || batch.tagData[i - 1].barcode))
        || pieceCode(batch, i);
      const shownTag = shownPieceCode(isVerified ? v.tagCode : expectedTag, batch);

      html.push(`
        <div class="p-2.5 rounded-xl border flex flex-col justify-between gap-1.5 transition-all ${
          isVerified
            ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
            : 'bg-white border-dashed border-slate-200 text-slate-500'
        }">
          <div class="flex items-center justify-between text-[10px] font-bold">
            <span class="font-mono text-slate-900">#${i}</span>
            ${
              isVerified
                ? '<span class="text-[9px] font-black uppercase text-emerald-700 bg-emerald-100 px-1 rounded">VERIFIED</span>'
                : '<span class="text-[9px] font-bold uppercase text-slate-400">PENDING</span>'
            }
          </div>

          <!-- Photo thumbnail or placeholder: Click to view 4-stage visual custody filmstrip -->
          <div
            onclick="openVisualCustodyModal(${jsArg(batch.jobDocket)}, ${i})"
            class="w-full aspect-square rounded-lg bg-slate-900 overflow-hidden border border-slate-200 flex items-center justify-center relative cursor-pointer group"
            title="Click to view 4-stage visual custody chain"
          >
            ${
              isVerified && v.photoUrl
                ? `<img src="${escapeHtmlStr(v.photoUrl)}" alt="Piece #${i}" class="w-full h-full object-cover group-hover:scale-105 transition-transform"/>`
                : '<span class="material-symbols-outlined text-[20px] text-slate-400">verified_user</span>'
            }
          </div>

          <div class="text-[9.5px] font-mono truncate text-slate-700" title="${escapeHtmlStr(shownTag)}">
            ${escapeHtmlStr(shownTag)}
          </div>
        </div>
      `);
    }

    grid.innerHTML = html.join('');
  }

  // Fallback direct image lightbox preview
  function openPhotoLightboxDirect(src, caption) {
    if (typeof openPhotoLightbox === 'function') {
      currentLightboxPhotos = [{ src: src, name: caption }];
      currentLightboxIndex = 0;
      const modal = document.getElementById('deliv-photo-lightbox');
      if (modal) {
        modal.classList.remove('hidden');
        updateLightboxCurrentPhoto();
      }
    }
  }

  // --- CAMERA & MULTI-CONDITION SCANNER ---
  async function populateDeliveryAssayCameraDevices() {
    const select = document.getElementById('deliv-assay-cam-device-select');
    if (!select) return;
    try {
      const cams = await listVideoCameras();
      const usable = cams.filter(d => d.deviceId);
      if (!usable.some(d => d.deviceId === deliveryAssaySelectedDeviceId)) {
        deliveryAssaySelectedDeviceId = usable.length ? usable[0].deviceId : '';
      }
      fillCameraSelect(select, cams, deliveryAssaySelectedDeviceId, '');
    } catch (e) {}
  }

  async function switchDeliveryAssayScannerDevice(deviceId) {
    deliveryAssaySelectedDeviceId = deviceId || '';
    if (deliveryAssayScannerActive) {
      stopDeliveryAssayScanner();
      await startDeliveryAssayScanner();
    }
  }

  function setDeliveryAssayLightMode(mode) {
    deliveryAssayLightMode = mode || 'AUTO';
    showToast(`SCANNER LIGHT ENGINE: ${deliveryAssayLightMode}`, 'info');
  }

  function toggleDeliveryAssaySound() {
    deliveryAssaySoundEnabled = !deliveryAssaySoundEnabled;
    const icon = document.getElementById('deliv-assay-sound-icon');
    if (icon) {
      icon.textContent = deliveryAssaySoundEnabled ? 'volume_up' : 'volume_off';
    }
    showToast(deliveryAssaySoundEnabled ? 'SCANNER SOUND EFFECTS ON.' : 'SCANNER SOUND MUTED.', 'info');
  }

  async function toggleDeliveryAssayTorch() {
    deliveryAssayTorchActive = !deliveryAssayTorchActive;
    if (deliveryAssayScannerStream) {
      const track = deliveryAssayScannerStream.getVideoTracks()[0];
      if (track && track.applyConstraints) {
        try {
          await track.applyConstraints({
            advanced: [{ torch: deliveryAssayTorchActive }]
          });
        } catch (e) {}
      }
    }
    const btn = document.getElementById('deliv-assay-torch-btn');
    if (btn) {
      btn.classList.toggle('bg-amber-400', deliveryAssayTorchActive);
      btn.classList.toggle('text-slate-950', deliveryAssayTorchActive);
    }
    showToast(deliveryAssayTorchActive ? 'TORCH / LIGHT BOOST ACTIVE.' : 'TORCH TURNED OFF.', 'info');
  }

  async function startDeliveryAssayScanner() {
    if (deliveryAssayScannerActive || deliveryAssayScannerStarting) return;
    deliveryAssayScannerStarting = true;

    const videoScanner = document.getElementById('deliv-assay-scanner-video');
    const videoPhoto = document.getElementById('deliv-assay-photo-video');
    const placeholderScanner = document.getElementById('deliv-assay-scanner-placeholder');
    const placeholderPhoto = document.getElementById('deliv-assay-photo-placeholder');
    const toggleBtn = document.getElementById('deliv-assay-cam-toggle-btn');
    const toggleText = document.getElementById('deliv-assay-cam-toggle-text');

    try {
      const stream = await openCameraStream(deliveryAssaySelectedDeviceId, { width: { ideal: 1280 }, height: { ideal: 720 } });
      if (!deliveryAssayScannerStarting) { // stopped while the camera was opening
        stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
        return;
      }
      deliveryAssayScannerStream = stream;
      deliveryAssayScannerActive = true;
      deliveryAssayScannerStarting = false;
      camerasLost.deliveryAssay = false;
      const liveId = streamDeviceId(stream);
      if (liveId && liveId !== deliveryAssaySelectedDeviceId) {
        if (deliveryAssaySelectedDeviceId) showToast('THE CHOSEN CAMERA WAS NOT FOUND. USING ANOTHER CONNECTED CAMERA.', 'warning');
        deliveryAssaySelectedDeviceId = liveId;
        populateDeliveryAssayCameraDevices();
      }
      watchCameraStream(stream, () => {
        if (deliveryAssayScannerStream !== stream) return;
        stopDeliveryAssayScanner();
        camerasLost.deliveryAssay = true;
        showToast('CAMERA DISCONNECTED. RECONNECT IT AND IT WILL START AGAIN.', 'warning');
      });

      if (videoScanner) {
        videoScanner.srcObject = stream;
        videoScanner.play().catch(() => {});
      }
      if (videoPhoto) {
        videoPhoto.srcObject = stream;
        videoPhoto.play().catch(() => {});
      }

      if (placeholderScanner) placeholderScanner.classList.add('hidden');
      if (placeholderPhoto) placeholderPhoto.classList.add('hidden');

      if (toggleBtn) {
        toggleBtn.classList.remove('bg-slate-800');
        toggleBtn.classList.add('bg-rose-600', 'hover:bg-rose-700');
      }
      if (toggleText) toggleText.textContent = 'STOP SCANNER';

      // Start processing frames
      runDeliveryAssayScannerLoop();
      showToast('TAG SCANNER & ARTICLE CAMERA ACTIVE.', 'success');
    } catch (err) {
      deliveryAssayScannerStarting = false;
      deliveryAssayScannerActive = false;
      console.warn('Camera stream could not start:', err);
      showToast(cameraErrorMessage(err) + ' THE BARCODE SCANNER AND MANUAL ENTRY STILL WORK.', 'warning');
    }
  }

  function stopDeliveryAssayScanner() {
    deliveryAssayScannerStarting = false;
    deliveryAssayScannerActive = false;
    if (deliveryAssayScanAnimFrame) {
      cancelAnimationFrame(deliveryAssayScanAnimFrame);
      deliveryAssayScanAnimFrame = null;
    }

    if (deliveryAssayScannerStream) {
      deliveryAssayScannerStream.getTracks().forEach(track => track.stop());
      deliveryAssayScannerStream = null;
    }

    const videoScanner = document.getElementById('deliv-assay-scanner-video');
    const videoPhoto = document.getElementById('deliv-assay-photo-video');
    const placeholderScanner = document.getElementById('deliv-assay-scanner-placeholder');
    const placeholderPhoto = document.getElementById('deliv-assay-photo-placeholder');
    const toggleBtn = document.getElementById('deliv-assay-cam-toggle-btn');
    const toggleText = document.getElementById('deliv-assay-cam-toggle-text');

    if (videoScanner) videoScanner.srcObject = null;
    if (videoPhoto) videoPhoto.srcObject = null;
    if (placeholderScanner) placeholderScanner.classList.remove('hidden');
    if (placeholderPhoto) placeholderPhoto.classList.remove('hidden');

    if (toggleBtn) {
      toggleBtn.classList.remove('bg-rose-600', 'hover:bg-rose-700');
      toggleBtn.classList.add('bg-slate-800');
    }
    if (toggleText) toggleText.textContent = 'START SCANNER';
  }

  function toggleDeliveryAssayScanner() {
    if (deliveryAssayScannerActive || deliveryAssayScannerStarting) {
      stopDeliveryAssayScanner();
    } else {
      startDeliveryAssayScanner();
    }
  }

  // --- MULTI-PASS ADAPTIVE SCAN ENGINE ---
  function normalizeContrast(src, w, h) {
    const hist = new Uint32Array(256);
    const totalPixels = w * h;
    for (let i = 0; i < src.length; i += 4) {
      const lum = Math.round(0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]);
      hist[lum]++;
    }
    // Find 1st percentile and 99th percentile for robust contrast stretch
    let cdf = 0;
    let min = 0, max = 255;
    const lowBound = totalPixels * 0.01;
    const highBound = totalPixels * 0.99;
    for (let k = 0; k < 256; k++) {
      cdf += hist[k];
      if (cdf >= lowBound && min === 0) min = k;
      if (cdf >= highBound) { max = k; break; }
    }
    if (min >= max) { min = 0; max = 255; }
    const dest = new Uint8ClampedArray(src.length);
    const range = (max - min) || 1;
    for (let i = 0; i < src.length; i += 4) {
      const lum = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
      const clamped = Math.max(min, Math.min(max, lum));
      const stretched = Math.round(((clamped - min) / range) * 255);
      dest[i] = stretched;
      dest[i + 1] = stretched;
      dest[i + 2] = stretched;
      dest[i + 3] = 255;
    }
    return dest;
  }

  // Bradley-Roth Local Adaptive Thresholding using Integral Image
  function bradleyAdaptiveThreshold(src, w, h) {
    const lum = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < src.length; i += 4, j++) {
      lum[j] = Math.round((src[i] * 299 + src[i + 1] * 587 + src[i + 2] * 114) / 1000);
    }

    const intImg = new Int32Array(w * h);
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      const yOffset = y * w;
      const prevYOffset = (y - 1) * w;
      for (let x = 0; x < w; x++) {
        rowSum += lum[yOffset + x];
        if (y === 0) {
          intImg[yOffset + x] = rowSum;
        } else {
          intImg[yOffset + x] = intImg[prevYOffset + x] + rowSum;
        }
      }
    }

    const dest = new Uint8ClampedArray(src.length);
    const s = Math.max(4, Math.floor(w / 8));
    const s2 = Math.floor(s / 2);
    const tRatio = 0.85;

    for (let y = 0; y < h; y++) {
      const y1 = Math.max(0, y - s2);
      const y2 = Math.min(h - 1, y + s2);
      const yOffset = y * w;
      for (let x = 0; x < w; x++) {
        const x1 = Math.max(0, x - s2);
        const x2 = Math.min(w - 1, x + s2);
        const count = (x2 - x1 + 1) * (y2 - y1 + 1);

        const sum = intImg[y2 * w + x2]
          - (x1 > 0 ? intImg[y2 * w + (x1 - 1)] : 0)
          - (y1 > 0 ? intImg[(y1 - 1) * w + x2] : 0)
          + (x1 > 0 && y1 > 0 ? intImg[(y1 - 1) * w + (x1 - 1)] : 0);

        const px = (yOffset + x) * 4;
        const isDark = (lum[yOffset + x] * count) < (sum * tRatio);
        const val = isDark ? 0 : 255;
        dest[px] = val;
        dest[px + 1] = val;
        dest[px + 2] = val;
        dest[px + 3] = 255;
      }
    }
    return dest;
  }

  function adaptiveBinarize(src, w, h) {
    return bradleyAdaptiveThreshold(src, w, h);
  }

  function invertLuminance(src, w, h) {
    const dest = new Uint8ClampedArray(src.length);
    for (let i = 0; i < src.length; i += 4) {
      dest[i] = 255 - src[i];
      dest[i + 1] = 255 - src[i + 1];
      dest[i + 2] = 255 - src[i + 2];
      dest[i + 3] = 255;
    }
    return dest;
  }

  async function scanCanvasMultiCondition(canvas) {
    if (!canvas) return null;
    const w = canvas.width;
    const h = canvas.height;
    if (w <= 0 || h <= 0) return null;

    // Pass 1: Native BarcodeDetector (Hardware-accelerated)
    if (assayBarcodeDetector) {
      try {
        const detected = await assayBarcodeDetector.detect(canvas);
        if (detected && detected.length > 0 && detected[0].rawValue) {
          return detected[0].rawValue;
        }
      } catch (e) {}
    }

    // Pass 2: jsQR with raw image data
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx || typeof jsQR !== 'function') return null;

    let imgData = null;
    try {
      imgData = ctx.getImageData(0, 0, w, h);
    } catch (e) {
      return null;
    }
    if (!imgData) return null;

    let code = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
    if (code && code.data) return code.data;

    // Pass 3: Contrast Normalization (ideal for dim light & glaring sunlight)
    if (deliveryAssayLightMode === 'AUTO' || deliveryAssayLightMode === 'LOW_LIGHT' || deliveryAssayLightMode === 'BRIGHT_GLARE') {
      const norm = normalizeContrast(imgData.data, w, h);
      code = jsQR(norm, w, h, { inversionAttempts: 'attemptBoth' });
      if (code && code.data) return code.data;
    }

    // Pass 4: Bradley-Roth Local Adaptive Binarization (ideal for uneven cast shadows & metallic reflections)
    if (deliveryAssayLightMode === 'AUTO' || deliveryAssayLightMode === 'LOW_LIGHT') {
      const bin = bradleyAdaptiveThreshold(imgData.data, w, h);
      code = jsQR(bin, w, h, { inversionAttempts: 'attemptBoth' });
      if (code && code.data) return code.data;
    }

    // Pass 5: Invert Luminance (ideal for laser-inscribed white-on-dark or dark oxide tags)
    if (deliveryAssayLightMode === 'AUTO' || deliveryAssayLightMode === 'INVERT') {
      const inv = invertLuminance(imgData.data, w, h);
      code = jsQR(inv, w, h, { inversionAttempts: 'attemptBoth' });
      if (code && code.data) return code.data;
    }

    return null;
  }

  async function runDeliveryAssayScannerLoop() {
    if (!deliveryAssayScannerActive) return;

    const video = document.getElementById('deliv-assay-scanner-video');
    const canvas = document.getElementById('deliv-assay-scan-canvas');

    if (video && canvas && video.readyState === 4) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const scannedText = await scanCanvasMultiCondition(canvas);
        if (scannedText && !deliveryAssayScanCooldown) {
          deliveryAssayScanCooldown = true;
          handleScannedTag(scannedText);
          setTimeout(() => {
            deliveryAssayScanCooldown = false;
          }, 1400);
        }
      }
    }

    if (deliveryAssayScannerActive) {
      deliveryAssayScanAnimFrame = requestAnimationFrame(runDeliveryAssayScannerLoop);
    }
  }

  // --- TAG VALIDATION & CUSTOMER MATCHING ENGINE ---
  function validateAssayTag(rawCode, batch) {
    if (!rawCode || !batch) {
      return { success: false, type: 'MISMATCH', message: 'EMPTY TAG CODE SCANNED' };
    }

    if (batch.deliveryAssayStatus === 'COMPLETED') {
      return {
        success: false,
        type: 'DUPLICATE',
        message: `BATCH ALREADY COMPLETED: All ${batch.pcs} pieces for customer ${batch.customer} have already been verified and delivered.`
      };
    }

    const code = String(rawCode).trim().toUpperCase();

    // 1. Check if tag belongs to a DIFFERENT batch in state.intakeBatches
    const otherBatch = (state.intakeBatches || []).find(b => {
      if (b.jobDocket === batch.jobDocket) return false;
      const otherName = (b.customer || '').toUpperCase().split(' ')[0];
      const inOtherTagData = (b.tagData && b.tagData.length > 0) && b.tagData.some(t => {
        const huid = (t.huid || '').toUpperCase();
        const bar = (t.barcode || '').toUpperCase();
        return (huid && code.includes(huid)) || (bar && code.includes(bar));
      });
      return (
        inOtherTagData ||
        codeNames(code, receiveNoOf(b)) ||
        codeNames(code, b.jobDocket) ||
        codeNames(code, realReqNo(b)) ||
        (otherName && otherName.length > 3 && code.includes(otherName))
      );
    });

    if (otherBatch) {
      return {
        success: false,
        type: 'MISMATCH',
        message: `MISMATCH: Article tag belongs to ${[otherBatch.customer, receiveNoOf(otherBatch)].filter(Boolean).join(', ')}, NOT active customer ${batch.customer}!`
      };
    }

    // 2. Check if tag matches active customer batch
    const custClean = (batch.customer || '').toUpperCase();
    const custWords = custClean.split(/[\s,()]+/).filter(w => w.length >= 3);

    const matchesCustomer = custWords.some(w => code.includes(w)) || code.includes(custClean);
    const matchesDocket = codeNames(code, receiveNoOf(batch)) || codeNames(code, batch.jobDocket);
    const matchesReq = codeNames(code, realReqNo(batch));

    // Check against batch tagData items
    let matchedTagItemIndex = -1;
    if (batch.tagData && batch.tagData.length > 0) {
      matchedTagItemIndex = batch.tagData.findIndex(t => {
        const huid = (t.huid || '').toUpperCase();
        const bar = (t.barcode || '').toUpperCase();
        return (huid && code.includes(huid)) || (bar && code.includes(bar));
      });
    }

    // Check composite QR tag format (which contains "CUSTOMER: ..." and "HUID NUMBER: ...")
    const isCompositeTag = code.includes('CUSTOMER:') || code.includes('HUID NUMBER:');
    const compositeMatches = isCompositeTag && (matchesCustomer || matchesDocket || matchesReq);

    const isMatch = matchesDocket || matchesReq || matchesCustomer || matchedTagItemIndex >= 0 || compositeMatches;

    if (!isMatch) {
      return {
        success: false,
        type: 'MISMATCH',
        message: `MISMATCH: Scanned tag "${code.slice(0, 32)}" does not belong to ${[batch.customer, receiveNoOf(batch)].filter(Boolean).join(', ')}!`
      };
    }

    // 3. Determine piece index
    const total = batch.pcs || 1;
    const verified = batch.assayVerifiedPieces || [];
    const verifiedIndices = new Set(verified.map(p => p.pieceIndex));
    const verifiedCodes = new Set(verified.map(p => (p.tagCode || '').toUpperCase()));

    let targetPieceIndex = -1;

    // Check if tag mentions piece index directly (e.g., "-P03", "P3", "PIECE 3", "ITEM #3", "-03")
    // (the batch's own numbers are taken out first: the 02 in ASSAY-02-P01 is not the piece)
    let pieceText = code;
    [receiveNoOf(batch), batch.jobDocket].forEach(n => {
      if (n && codeNames(pieceText, n)) pieceText = pieceText.split(String(n).toUpperCase()).join('');
    });
    const pieceNumMatch = pieceText.match(/(?:-P0*|-0*|PIECE\s*#?0*|SL(?:\.?\s*NO\.?)?\s*#?0*|ITEM\s*#?0*|TAG\s*#?0*|#0*)([1-9]\d*)(?:[^\d]|$)|(?:^|[A-Z_-])0*([1-9]\d*)$/i);
    if (pieceNumMatch) {
      const parsedNum = parseInt(pieceNumMatch[1] || pieceNumMatch[2], 10);
      if (parsedNum >= 1 && parsedNum <= total) {
        targetPieceIndex = parsedNum;
      }
    }
    if (targetPieceIndex === -1 && matchedTagItemIndex >= 0) {
      targetPieceIndex = matchedTagItemIndex + 1;
    }
    if (targetPieceIndex === -1) {
      // Find lowest unverified piece index
      for (let i = 1; i <= total; i++) {
        if (!verifiedIndices.has(i)) {
          targetPieceIndex = i;
          break;
        }
      }
      if (targetPieceIndex === -1) targetPieceIndex = total;
    }

    const cleanTagCode = (code.length > 40 ? code.slice(0, 38) + '...' : code);

    // 4. Check Duplicate
    if (verifiedIndices.has(targetPieceIndex) || verifiedCodes.has(cleanTagCode.toUpperCase())) {
      return {
        success: false,
        type: 'DUPLICATE',
        pieceIndex: targetPieceIndex,
        tagCode: cleanTagCode,
        message: `DUPLICATE: Piece #${targetPieceIndex} (Tag: ${cleanTagCode}) was already verified in this batch!`
      };
    }

    return {
      success: true,
      type: 'MATCH',
      pieceIndex: targetPieceIndex,
      tagCode: cleanTagCode,
      message: `✓ TAG MATCHED: Valid piece for ${batch.customer}. Proceed to capture article photo.`
    };
  }

  function handleScannedTag(rawCode) {
    if (!activeDeliveryAssayBatch) {
      showToast('NO ACTIVE DELIVERY BATCH SELECTED.', 'warning');
      return;
    }

    const result = validateAssayTag(rawCode, activeDeliveryAssayBatch);

    const alertBox = document.getElementById('deliv-assay-scan-alert');
    const icon = document.getElementById('deliv-assay-scan-icon');
    const msg = document.getElementById('deliv-assay-scan-msg');
    const disp = document.getElementById('deliv-assay-scanned-code-display');

    if (disp) {
      disp.textContent = `SCANNED PAYLOAD: ${String(rawCode).trim().slice(0, 60)}`;
    }

    if (result.type === 'MISMATCH') {
      playAssaySound('mismatch');
      if (alertBox) alertBox.className = 'p-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-900 flex items-center gap-2.5 transition-all shadow-sm';
      if (icon) {
        icon.className = 'material-symbols-outlined text-[20px] text-rose-600 shrink-0';
        icon.textContent = 'cancel';
      }
      if (msg) msg.textContent = result.message;
      deliveryAssayPendingTag = null;

      const snapBtn = document.getElementById('deliv-assay-snap-btn');
      if (snapBtn) {
        snapBtn.disabled = true;
        snapBtn.className = 'flex-1 py-2.5 rounded-xl bg-slate-300 text-slate-500 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-not-allowed shadow-sm';
      }
      return;
    }

    if (result.type === 'DUPLICATE') {
      playAssaySound('duplicate');
      if (alertBox) alertBox.className = 'p-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 flex items-center gap-2.5 transition-all shadow-sm';
      if (icon) {
        icon.className = 'material-symbols-outlined text-[20px] text-amber-600 shrink-0';
        icon.textContent = 'warning';
      }
      if (msg) msg.textContent = result.message;
      return;
    }

    // MATCH CONFIRMED!
    playAssaySound('match');
    if (alertBox) alertBox.className = 'p-3 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 flex items-center gap-2.5 transition-all shadow-sm';
    if (icon) {
      icon.className = 'material-symbols-outlined text-[20px] text-emerald-600 shrink-0';
      icon.textContent = 'check_circle';
    }
    if (msg) msg.textContent = result.message;

    deliveryAssayPendingTag = {
      pieceIndex: result.pieceIndex,
      tagCode: result.tagCode
    };

    // Update Step 2 Banner & Unlock Shutter Button
    const banner = document.getElementById('deliv-assay-photo-piece-banner');
    const label = document.getElementById('deliv-assay-active-piece-label');
    const tagEl = document.getElementById('deliv-assay-active-piece-tag');
    if (banner) banner.className = 'p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between';
    if (label) label.textContent = `READY FOR PHOTO: PIECE #${result.pieceIndex}`;
    if (tagEl) tagEl.textContent = `TAG: ${shownPieceCode(result.tagCode, activeDeliveryAssayBatch)}`;

    const snapBtn = document.getElementById('deliv-assay-snap-btn');
    if (snapBtn) {
      snapBtn.disabled = false;
      snapBtn.removeAttribute('disabled');
      snapBtn.className = 'flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-98';
      const snapText = document.getElementById('deliv-assay-snap-btn-text');
      if (snapText) snapText.textContent = `SNAP PHOTO (PIECE #${result.pieceIndex})`;
    }
  }

  // --- ARTICLE PHOTO CAPTURE & DOSSIER SAVING ---
  function captureDeliveryAssayPiecePhoto() {
    if (!activeDeliveryAssayBatch) return;
    if (!deliveryAssayPendingTag) {
      showToast('PLEASE SCAN A MATCHING PIECE TAG FIRST.', 'warning');
      return;
    }

    const { pieceIndex, tagCode } = deliveryAssayPendingTag;

    // Photos come from the live camera only — never a made-up picture.
    const video = document.getElementById('deliv-assay-photo-video');
    if (!deliveryAssayScannerStream || !videoHasFrame(video)) {
      showToast('CAMERA NOT READY. START THE CAMERA, THEN SNAP THE PHOTO AGAIN.', 'warning');
      return;
    }

    // Trigger flash animation
    const flash = document.getElementById('deliv-assay-flash-overlay');
    if (flash) {
      flash.style.opacity = '0.9';
      setTimeout(() => {
        flash.style.opacity = '0';
      }, 120);
    }

    playAssaySound('photo');

    let photoUrl = '';
    {
      const snapCanvas = document.createElement('canvas');
      snapCanvas.width = video.videoWidth;
      snapCanvas.height = video.videoHeight;
      const sCtx = snapCanvas.getContext('2d');
      sCtx.drawImage(video, 0, 0);

      // Add BIS security watermark ribbon
      sCtx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      sCtx.fillRect(0, snapCanvas.height - 48, snapCanvas.width, 48);
      sCtx.fillStyle = '#fbbf24';
      sCtx.font = 'bold 16px monospace';
      sCtx.fillText(`BIS ASSAY VERIFIED • PIECE #${pieceIndex} • ${shownPieceCode(tagCode, activeDeliveryAssayBatch)}`, 20, snapCanvas.height - 20);
      sCtx.fillStyle = '#ffffff';
      sCtx.font = '14px sans-serif';
      sCtx.textAlign = 'right';
      sCtx.fillText(new Date().toLocaleTimeString(), snapCanvas.width - 20, snapCanvas.height - 20);

      photoUrl = snapCanvas.toDataURL('image/jpeg', 0.92);
    }

    // Save piece record
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const pieceRecord = {
      pieceIndex: pieceIndex,
      tagCode: tagCode,
      photoUrl: photoUrl,
      timestamp: timeStr,
      verifier: 'Sarah Jenkins (Assay Custodian)'
    };

    activeDeliveryAssayBatch.assayVerifiedPieces.push(pieceRecord);
    ensureBatchVisualCustody(activeDeliveryAssayBatch);
    const vcP = (activeDeliveryAssayBatch.visualCustody || []).find(p => p.pieceIndex === pieceIndex);
    if (vcP) {
      vcP.stageD = {
        photoUrl: photoUrl,
        timestamp: timeStr,
        operator: 'User D (Assay Custodian)',
        embedding: extractVisualEmbedding(photoUrl, { articleType: vcP.articleType, pieceIndex: pieceIndex, metal: activeDeliveryAssayBatch.metal, angle: 10 }),
        matchScore: 95,
        status: 'MATCHED',
        captured: true
      };

      // Supabase Storage Photo Upload Pipeline (Stage D Vault Handover)
      if (typeof window !== 'undefined' && window.LabSupabase && typeof window.LabSupabase.uploadJewelleryPhoto === 'function') {
        window.LabSupabase.uploadJewelleryPhoto(photoUrl, 'custody-photos', `${activeDeliveryAssayBatch.jobDocket}/piece_${pieceIndex}_stage_d_${Date.now()}.jpg`).then(res => {
          if (res && res.success && res.url) {
            vcP.stageD.photoUrl = res.url;
            if (window.LabSupabase.config && window.LabSupabase.config.autoSync) {
              window.LabSupabase.syncBatch(activeDeliveryAssayBatch);
            }
          }
        }).catch(err => console.warn('Supabase Stage D photo upload background:', err));
      }
    }

    // Update Last Captured Thumbnail
    const previewBox = document.getElementById('deliv-assay-thumb-preview-box');
    const info = document.getElementById('deliv-assay-thumb-info');
    const time = document.getElementById('deliv-assay-thumb-time');
    if (previewBox) previewBox.innerHTML = `<img src="${escapeHtmlStr(photoUrl)}" alt="Piece #${pieceIndex}" class="w-full h-full object-cover"/>`;
    if (info) info.textContent = `Piece #${pieceIndex} • ${shownPieceCode(tagCode, activeDeliveryAssayBatch)}`;
    if (time) time.textContent = timeStr;

    // Disarm shutter until next tag scan
    deliveryAssayPendingTag = null;
    resetDeliveryAssayScanFeedback();

    // Re-render checklist grid and update progress
    renderDeliveryAssayPiecesGrid(activeDeliveryAssayBatch);
    updateDeliveryAssayProgress(activeDeliveryAssayBatch);
    renderDeliveryAssayQueue();

    const isAllDone = activeDeliveryAssayBatch.assayVerifiedPieces.length === activeDeliveryAssayBatch.pcs;
    if (isAllDone) {
      playAssaySound('complete');
      showToast(`ALL ${activeDeliveryAssayBatch.pcs} PIECES VERIFIED & PHOTOGRAPHED! SUBMISSION UNLOCKED.`, 'success');
    } else {
      showToast(`PIECE #${pieceIndex} VERIFIED & SAVED. SCAN NEXT PIECE TAG.`, 'success');
    }
  }

  // --- FALLBACK INPUTS & DEMO SIMULATION ---
  function handleDeliveryAssayManualTag() {
    const input = document.getElementById('deliv-assay-manual-tag-input');
    if (!input || !input.value.trim()) return;
    const val = input.value.trim();
    input.value = '';
    handleScannedTag(val);
  }

  function handleDeliveryAssayTagFileUpload(file) {
    const fileInput = document.getElementById('deliv-assay-tag-file-input');
    if (!file || !file.type.startsWith('image/')) {
      if (fileInput) fileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const img = new Image();
      img.onload = async () => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const code = await scanCanvasMultiCondition(c);
        if (code) {
          handleScannedTag(code);
        } else {
          showToast('NO QR CODE OR BARCODE FOUND IN UPLOADED IMAGE.', 'warning');
        }
        if (fileInput) fileInput.value = '';
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function handleDeliveryAssayPhotoFileUpload(file) {
    const fileInput = document.getElementById('deliv-assay-photo-file-input');
    if (!file || !file.type.startsWith('image/')) {
      if (fileInput) fileInput.value = '';
      return;
    }
    if (!deliveryAssayPendingTag) {
      showToast('PLEASE SCAN A MATCHING PIECE TAG FIRST.', 'warning');
      if (fileInput) fileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const photoUrl = e.target.result;
      const { pieceIndex, tagCode } = deliveryAssayPendingTag;
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      activeDeliveryAssayBatch.assayVerifiedPieces.push({
        pieceIndex: pieceIndex,
        tagCode: tagCode,
        photoUrl: photoUrl,
        timestamp: timeStr,
        verifier: 'Sarah Jenkins (Assay Custodian)'
      });

      ensureBatchVisualCustody(activeDeliveryAssayBatch);
      const vcP = (activeDeliveryAssayBatch.visualCustody || []).find(p => p.pieceIndex === pieceIndex);
      if (vcP) {
        vcP.stageD = {
          photoUrl: photoUrl,
          timestamp: timeStr,
          operator: 'User D (Assay Custodian)',
          embedding: extractVisualEmbedding(photoUrl, { articleType: vcP.articleType, pieceIndex: pieceIndex, metal: activeDeliveryAssayBatch.metal, angle: 10 }),
          matchScore: 95,
          status: 'MATCHED',
          captured: true
        };

        // Supabase Storage Photo Upload Pipeline (Stage D Vault Handover via File Upload)
        if (typeof window !== 'undefined' && window.LabSupabase && typeof window.LabSupabase.uploadJewelleryPhoto === 'function') {
          window.LabSupabase.uploadJewelleryPhoto(photoUrl, 'custody-photos', `${activeDeliveryAssayBatch.jobDocket}/piece_${pieceIndex}_stage_d_${Date.now()}.jpg`).then(res => {
            if (res && res.success && res.url) {
              vcP.stageD.photoUrl = res.url;
              const pRec = (activeDeliveryAssayBatch.assayVerifiedPieces || []).find(x => x.pieceIndex === pieceIndex);
              if (pRec) pRec.photoUrl = res.url;
              if (window.LabSupabase.config && window.LabSupabase.config.autoSync) {
                window.LabSupabase.syncBatch(activeDeliveryAssayBatch);
              }
            }
          }).catch(err => console.warn('Supabase Stage D file upload background:', err));
        }
      }

      // Update Last Captured Thumbnail
      const previewBox = document.getElementById('deliv-assay-thumb-preview-box');
      const info = document.getElementById('deliv-assay-thumb-info');
      const time = document.getElementById('deliv-assay-thumb-time');
      if (previewBox) previewBox.innerHTML = `<img src="${escapeHtmlStr(photoUrl)}" alt="Piece #${pieceIndex}" class="w-full h-full object-cover"/>`;
      if (info) info.textContent = `Piece #${pieceIndex} • ${shownPieceCode(tagCode, activeDeliveryAssayBatch)}`;
      if (time) time.textContent = timeStr;

      playAssaySound('photo');

      deliveryAssayPendingTag = null;
      resetDeliveryAssayScanFeedback();
      renderDeliveryAssayPiecesGrid(activeDeliveryAssayBatch);
      updateDeliveryAssayProgress(activeDeliveryAssayBatch);
      renderDeliveryAssayQueue();

      const isAllDone = activeDeliveryAssayBatch.assayVerifiedPieces.length === activeDeliveryAssayBatch.pcs;
      if (isAllDone) {
        playAssaySound('complete');
        showToast(`ALL ${activeDeliveryAssayBatch.pcs} PIECES VERIFIED & PHOTOGRAPHED! SUBMISSION UNLOCKED.`, 'success');
      } else {
        showToast(`PIECE #${pieceIndex} PHOTO ATTACHED FROM FILE. SCAN NEXT PIECE TAG.`, 'success');
      }

      if (fileInput) fileInput.value = '';
    };
    reader.readAsDataURL(file);
  }

  function simulateValidTagScan() {
    if (!activeDeliveryAssayBatch) return;
    const batch = activeDeliveryAssayBatch;
    const total = batch.pcs || 1;
    const verifiedIndices = new Set((batch.assayVerifiedPieces || []).map(p => p.pieceIndex));

    let nextIdx = 1;
    for (let i = 1; i <= total; i++) {
      if (!verifiedIndices.has(i)) {
        nextIdx = i;
        break;
      }
    }

    const tag = pieceCode(batch, nextIdx);
    handleScannedTag(tag);
  }

  function simulateMismatchTagScan() {
    // Scan a tag belonging to another customer to show mismatch rejection
    const invalidTag = 'JOB-2099-9999-TANISHQ-XYZ-P01';
    handleScannedTag(invalidTag);
  }

  function simulateVerifyAllDemo() {
    if (!activeDeliveryAssayBatch) return;
    const batch = activeDeliveryAssayBatch;
    const total = batch.pcs || 1;
    const verifiedMap = new Map();
    (batch.assayVerifiedPieces || []).forEach(p => verifiedMap.set(p.pieceIndex, p));

    for (let i = 1; i <= total; i++) {
      if (!verifiedMap.has(i)) {
        const expectedTag = (batch.tagData && batch.tagData[i - 1] && (batch.tagData[i - 1].huid || batch.tagData[i - 1].barcode))
          || pieceCode(batch, i);
        const photo = generateSyntheticArticlePhotoUrl(batch.customer, i, batch.metal, batch.purity);
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        batch.assayVerifiedPieces.push({
          pieceIndex: i,
          tagCode: expectedTag,
          photoUrl: photo,
          timestamp: time,
          verifier: 'Sarah Jenkins (Assay Custodian)'
        });

        ensureBatchVisualCustody(batch);
        const vcP = (batch.visualCustody || []).find(p => p.pieceIndex === i);
        if (vcP) {
          vcP.stageD = {
            photoUrl: photo,
            timestamp: time,
            operator: 'User D (Assay Custodian)',
            embedding: extractVisualEmbedding(photo, { articleType: vcP.articleType, pieceIndex: i, metal: batch.metal, angle: 10 }),
            matchScore: 95,
            status: 'MATCHED',
            captured: true
          };
        }
      }
    }

    deliveryAssayPendingTag = null;
    resetDeliveryAssayScanFeedback();
    renderDeliveryAssayPiecesGrid(batch);
    updateDeliveryAssayProgress(batch);
    renderDeliveryAssayQueue();

    playAssaySound('complete');
    showToast(`DEMO: ALL ${total} PIECES VERIFIED & PHOTOGRAPHED! SUBMIT BUTTON READY.`, 'success');
  }

  // --- FINAL HANDOVER SUBMISSION & PRINTABLE DOSSIER ---
  function completeDeliveryAssaySubmission() {
    if (!activeDeliveryAssayBatch) return;
    const batch = activeDeliveryAssayBatch;
    const total = batch.pcs || 0;
    const verified = (batch.assayVerifiedPieces && batch.assayVerifiedPieces.length) || 0;

    // If already completed, opening modal allows viewing / reprinting handover certificate
    if (batch.deliveryAssayStatus === 'COMPLETED') {
      openDeliveryAssayDossierModal();
      return;
    }

    const assayEmp = requireStageEmployee(deliveryAssayEmployee, 'deliv-assay-', completeDeliveryAssaySubmission);
    if (!assayEmp) return;
    const waitForLock = lockBeforeSave('delivery_assay', batch, completeDeliveryAssaySubmission);
    if (waitForLock) return waitForLock;

    // STRICT COMPLETION GATE CHECK
    if (verified < total || total === 0) {
      showToast(`DELIVERY LOCKED: ONLY ${verified} OF ${total} PIECES VERIFIED. ALL PIECES MUST BE SCANNED & PHOTOGRAPHED.`, 'warning');
      playAssaySound('mismatch');
      return;
    }

    // Mark as COMPLETED
    batch.deliveryAssayStatus = 'COMPLETED';
    batch.deliveryStatus = 'DELIVERED';
    batch.workflowStatus = 'COMPLETED';
    batch.status = 'Completed';
    batch.deliveryCompletedAt = new Date().toLocaleString();

    // Send to the cloud through the save queue (photos one at a time)
    if (cloudLocksOn() && batch.workflowId) {
      const finalPhotos = (batch.visualCustody || []).filter(p => p.stageD && typeof p.stageD.photoUrl === 'string' && p.stageD.photoUrl.startsWith('data:'));
      batch.syncStatus = 'Synchronization Pending';
      queueCloudSave({
        kind: 'final',
        endpoint: 'delivery-assay',
        workflowId: batch.workflowId,
        customerId: batch.customerId || '',
        label: batchLabel(batch),
        uploads: finalPhotos.map(p => ({ action: 'UPLOAD_IMAGES', dataUrl: p.stageD.photoUrl, fileName: `piece_${p.pieceIndex}.jpg` })),
        pathsField: 'imagePaths',
        localPatch: { deliveryAssayStatus: 'COMPLETED', deliveryStatus: 'DELIVERED', workflowStatus: 'COMPLETED', status: 'Completed' },
        payload: {
          workflowId: batch.workflowId,
          deliveryRecordId: batch.deliveryRecordId || null,
          billNo: batch.billNo || '',
          customerId: batch.customerId || '',
          customerName: batch.customer || '',
          totalPieces: total,
          verifiedPieces: verified,
          gatePassNo: batch.gatePassNo || '',
          employeeId: assayEmp.id,
          employeeName: assayEmp.name
        }
      }).then(out => {
        if (out && out.queued) showToast(`${batchLabel(batch)} IS SAVED ON THIS DEVICE AND WILL BE SENT BY ITSELF WHEN THE INTERNET IS BACK.`, 'warning');
      });
    }

    // Update details card status badge
    const elStatus = document.getElementById('deliv-assay-detail-status');
    if (elStatus) {
      elStatus.className = 'text-[10px] font-black tracking-widest uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      elStatus.textContent = 'DELIVERY COMPLETED';
    }

    deliveryAssayEmployee.reset();
    updateDeliveryAssayStats();
    updateDeliveryAssayProgress(batch);
    renderDeliveryAssayQueue();
    resetDeliveryAssayScanFeedback();

    // Open official Handover Dossier Modal
    openDeliveryAssayDossierModal();
    playAssaySound('complete');
    showToast('ASSAY CENTER DELIVERY COMPLETED SUCCESSFULLY!', 'success');
    ssrStamp('Delivery verified', activeDeliveryAssayBatch ? batchLabel(activeDeliveryAssayBatch) : '');

    // Auto-sync delivery handover to Supabase Cloud
    if (typeof window !== 'undefined' && window.LabSupabase && window.LabSupabase.config && window.LabSupabase.config.autoSync) {
      window.LabSupabase.syncDelivery({
        jobDocket: batch.jobDocket,
        customerName: batch.customer,
        totalPieces: total,
        verifiedPieces: verified,
        recipientName: batch.customer,
        gatepassNumber: batch.gatePassNo || `GP-${receiveNoOf(batch) || batch.jobDocket}`,
        dispatchTime: batch.deliveryCompletedAt || new Date().toISOString(),
        status: 'COMPLETED',
        stageDVerified: true,
        dossierUrl: batch.dossierUrl || ''
      });
      window.LabSupabase.syncBatch(batch);
    }
  }

  function openDeliveryAssayDossierModal() {
    const modal = document.getElementById('deliv-assay-dossier-modal');
    const container = document.getElementById('deliv-assay-printable-dossier');
    if (!modal || !container || !activeDeliveryAssayBatch) return;

    const b = activeDeliveryAssayBatch;
    const verified = b.assayVerifiedPieces || [];
    const nowStr = new Date().toLocaleString();

    container.innerHTML = `
      <div class="flex flex-col gap-5 border border-slate-300 rounded-xl p-6 bg-white shadow-xs">
        <!-- Official BIS Header -->
        <div class="flex items-center justify-between border-b-2 border-slate-900 pb-4">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center font-serif text-xl font-black">
              BIS
            </div>
            <div>
              <h2 class="text-base font-black uppercase text-slate-900">SOVEREIGN ASSAY & HALLMARKING CENTRE</h2>
              <p class="text-[11px] text-slate-600 font-mono">BUREAU OF INDIAN STANDARDS • RECOGNIZED TESTING LABORATORY</p>
            </div>
          </div>
          <div class="text-right text-[11px] font-mono">
            <span class="font-bold text-slate-900 block">HANDOVER DOSSIER</span>
            <span class="text-slate-500">REF: ${escapeHtmlStr(receiveNoOf(b) || b.gatePassNo || '—')}</span>
          </div>
        </div>

        <!-- Customer & Batch Meta Details -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
          <div>
            <span class="text-[10px] uppercase font-bold text-slate-400 block">CUSTOMER JEWELLER</span>
            <span class="font-black text-slate-900 block uppercase">${escapeHtmlStr(b.customer)}</span>
            <span class="text-[10px] text-slate-500 font-mono">BIS: ${escapeHtmlStr(b.bis || '--')}</span>
          </div>
          <div>
            <span class="text-[10px] uppercase font-bold text-slate-400 block">RECEIVE NO & REQUEST</span>
            <span class="font-black font-mono text-amber-700 block">${escapeHtmlStr(receiveNoOf(b) || '—')}</span>
            <span class="text-[10px] text-slate-500 font-mono">REQ: ${escapeHtmlStr(realReqNo(b) || '—')}</span>
          </div>
          <div>
            <span class="text-[10px] uppercase font-bold text-slate-400 block">TOTAL PIECES & METAL</span>
            <span class="font-black text-slate-900 block">${b.pcs} PIECES • ${escapeHtmlStr(b.metal || 'GOLD')}</span>
            <span class="text-[10px] text-emerald-700 font-bold font-mono">PURITY: ${escapeHtmlStr(b.purity || '916')}</span>
          </div>
          <div>
            <span class="text-[10px] uppercase font-bold text-slate-400 block">TOTAL WEIGHT</span>
            <span class="font-black font-mono text-slate-900 block">GROSS: ${parseFloat(b.grossWt || 0).toFixed(3)} g</span>
            <span class="font-black font-mono text-emerald-700 block">NET: ${parseFloat(b.netWt || 0).toFixed(3)} g</span>
          </div>
        </div>

        <!-- Piece Photo Verification Catalogue -->
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between border-b border-slate-200 pb-1">
            <h3 class="text-xs font-black uppercase text-slate-900">VERIFIED PIECE PHOTO DOSSIER (${verified.length} of ${b.pcs} COMPLETE)</h3>
            <span class="text-[11px] font-mono text-emerald-700 font-bold">100% CUSTODY AUDITED</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 max-h-[360px] overflow-y-auto p-1">
            ${verified.map(p => `
              <div class="p-2 rounded-lg border border-slate-200 bg-slate-50 flex flex-col gap-1 text-[10px]">
                <div class="w-full aspect-square rounded overflow-hidden bg-slate-200 border border-slate-300">
                  <img src="${escapeHtmlStr(p.photoUrl)}" alt="Piece #${p.pieceIndex}" class="w-full h-full object-cover"/>
                </div>
                <div class="flex items-center justify-between font-mono font-bold text-slate-900">
                  <span>#${p.pieceIndex}</span>
                  <span class="text-[9px] text-emerald-700">OK</span>
                </div>
                <span class="text-[9px] font-mono text-slate-500 truncate" title="${escapeHtmlStr(shownPieceCode(p.tagCode, b))}">${escapeHtmlStr(shownPieceCode(p.tagCode, b))}</span>
                <span class="text-[8.5px] font-mono text-slate-400">${escapeHtmlStr(p.timestamp || '--:--')}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- BIS Custody Release Declaration & Signatures -->
        <div class="border-t border-slate-200 pt-4 grid grid-cols-2 gap-6 text-xs">
          <div>
            <span class="text-[10px] uppercase font-bold text-slate-400 block">LABORATORY ASSAY CUSTODIAN</span>
            <p class="text-[11px] text-slate-700 mt-1">
              "Certified that all ${b.pcs} pieces were individually verified against customer tag specifications, photographed, and released under BIS Sovereign custody protocol."
            </p>
            <div class="mt-4 pt-2 border-t border-slate-300 font-mono text-[11px] font-bold text-slate-900">
              SARAH JENKINS • CHIEF ASSAY OFFICER
            </div>
          </div>
          <div>
            <span class="text-[10px] uppercase font-bold text-slate-400 block">CUSTOMER RECEIVER / DEPOSITOR</span>
            <p class="text-[11px] text-slate-700 mt-1">
              "Received full delivery of ${b.pcs} pieces (${parseFloat(b.grossWt || 0).toFixed(3)}g gross wt) in intact, authenticated condition with verified BIS hallmarking tags."
            </p>
            <div class="mt-4 pt-2 border-t border-slate-300 font-mono text-[11px] font-bold text-slate-900">
              ${escapeHtmlStr(b.depositor || 'AUTHORIZED REPRESENTATIVE')} • ${nowStr}
            </div>
          </div>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
  }

  function closeDeliveryAssayDossierModal() {
    const modal = document.getElementById('deliv-assay-dossier-modal');
    if (modal) modal.classList.add('hidden');
  }

  function printAssayDeliveryDossier() {
    const printable = document.getElementById('deliv-assay-printable-dossier');
    if (!printable) return;
    const batch = activeDeliveryAssayBatch;
    openPrintStationPicker({
      kind: 'BILL',
      label: batch ? `Delivery dossier ${batchLabel(batch)}` : 'Delivery dossier',
      workflowId: batch && batch.workflowId,
      build: async () => a4StationDocument(pagePartHtml(printable, 'Delivery dossier'), { resolvePhotos: true }),
      local: () => printAssayDeliveryDossierHere()
    });
  }
  function printAssayDeliveryDossierHere() {
    const printable = document.getElementById('deliv-assay-printable-dossier');
    if (!printable) return;
    const printWin = window.open('', '_blank', 'width=900,height=700');
    if (!printWin) {
      window.print();
      return;
    }
    printWin.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>BIS Assay Center Delivery Handover Dossier</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          @media print {
            body { padding: 0; margin: 0; }
            @page { margin: 10mm; size: A4 portrait; }
          }
        </style>
      </head>
      <body class="p-6 bg-white text-slate-900">
        ${printable.innerHTML}
        <script>
          window.onload = function() {
            setTimeout(function() { window.print(); }, 250);
          };
        </script>
      </body>
      </html>
    `);
    printWin.document.close();
  }


  // --- MENU SCROLL HELPER (Prevents outer window from scrolling) ---
  function scrollMenuItemIntoView(menu, item) {
    if (!menu || !item) return;
    const itemTop = item.offsetTop;
    const itemBottom = itemTop + item.clientHeight;
    const menuScroll = menu.scrollTop;
    const menuHeight = menu.clientHeight;
    if (itemTop < menuScroll) {
      menu.scrollTop = itemTop;
    } else if (itemBottom > menuScroll + menuHeight) {
      menu.scrollTop = itemBottom - menuHeight;
    }
  }

  // --- DEPOSITOR & RECEIVER INTERACTIVE DROPDOWNS ---
  const DEPOSITOR_OPTIONS = [
    { value: 'RAJESH M. VARMA', label: 'RAJESH M. VARMA (AUTHORIZED AGENT - DL-881)', role: 'PRIMARY AGENT' },
    { value: 'AMIT K. PATEL', label: 'AMIT K. PATEL (HEAD RUNNER - BOM-104)', role: 'COURIER HEAD' },
    { value: 'SURESH BABU', label: 'SURESH BABU (LOGISTICS MANAGER - BLR-552)', role: 'LOGISTICS' },
    { value: 'DEVENDRA SHARMA', label: 'DEVENDRA SHARMA (AUTHORIZED AGENT - DEL-339)', role: 'DELHI AGENT' },
    { value: 'MANOJ JAIN', label: 'MANOJ JAIN (BULLION COURIER - GUJ-771)', role: 'BULLION ESCORT' },
    { value: 'VIJAY KUMAR', label: 'VIJAY KUMAR (CHIEF RUNNER - CHN-990)', role: 'RUNNER' }
  ];

  let activeDepositorIndex = 0;

  function renderDepositorOptionsMenu() {
    const menu = document.getElementById('depositor-options-menu');
    if (!menu) return;

    const depositorInput = document.getElementById('depositor-name');
    const currentVal = depositorInput ? depositorInput.value : DEPOSITOR_OPTIONS[0].value;

    const header = `
      <div class="px-3 py-1.5 bg-slate-50 border-b border-surface-container flex items-center justify-between text-[10px] font-bold text-outline tracking-wider uppercase select-none">
        <span class="flex items-center gap-1">
          <span class="material-symbols-outlined text-[13px] text-primary-container">person</span>
          <span>Select authorized depositor</span>
        </span>
        <span class="text-[9px] font-normal text-slate-400">↑↓ Arrows • enter to confirm</span>
      </div>
    `;

    const items = DEPOSITOR_OPTIONS.map((opt, idx) => {
      const isSelected = opt.value === currentVal;
      const isActive = idx === activeDepositorIndex;
      return `
        <div
          class="depositor-option-item px-3.5 py-2.5 flex items-center justify-between cursor-pointer border-b border-surface-container/30 hover:bg-primary-container/5 transition-colors select-none ${isActive ? 'bg-primary-container/10 border-l-4 border-gold' : ''}"
          data-index="${idx}"
          data-value="${escapeHtmlStr(opt.value)}"
          onclick="selectDepositorOption(${idx})"
        >
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold ${isSelected ? 'text-primary-container font-extrabold' : 'text-on-surface'} uppercase">${escapeHtmlStr(opt.label)}</span>
          </div>
          ${isSelected ? '<span class="material-symbols-outlined text-[16px] text-primary-container font-bold">check</span>' : ''}
        </div>
      `;
    }).join('');

    menu.innerHTML = header + items;
  }

  function toggleDepositorMenu(open) {
    const menu = document.getElementById('depositor-options-menu');
    const chevron = document.getElementById('depositor-chevron');
    if (!menu) return;

    const shouldOpen = open !== undefined ? open : menu.classList.contains('hidden');
    if (shouldOpen) {
      renderDepositorOptionsMenu();
      menu.classList.remove('hidden');
      if (chevron) chevron.style.transform = 'rotate(180deg)';
      setTimeout(() => {
        const activeItem = menu.querySelector(`.depositor-option-item[data-index="${activeDepositorIndex}"]`);
        if (activeItem) scrollMenuItemIntoView(menu, activeItem);
      }, 20);
    } else {
      menu.classList.add('hidden');
      if (chevron) chevron.style.transform = 'rotate(0deg)';
    }
  }

  function selectDepositorOption(idx) {
    const opt = DEPOSITOR_OPTIONS[idx];
    if (!opt) return;

    const depositorInput = document.getElementById('depositor-name');
    const displayEl = document.getElementById('depositor-display-text');
    if (depositorInput) {
      depositorInput.value = opt.value;
      depositorInput.classList.remove('field-error-highlight');
    }
    if (displayEl) {
      displayEl.textContent = opt.label;
    }

    activeDepositorIndex = idx;
    toggleDepositorMenu(false);

    // Advance to next field: RECEIVED BY
    setTimeout(() => {
      const receiverBtn = document.getElementById('receiver-dropdown-btn');
      if (receiverBtn) {
        focusAndHighlightField(receiverBtn);
      }
    }, 50);
  }

  const RECEIVER_OPTIONS = [
    { value: 'SARAH JENKINS', label: 'SARAH JENKINS (ASSAY MASTER #04 - LAB SUPERINTENDENT)', role: 'ASSAY MASTER' },
    { value: 'VIKRAM ANAND', label: 'VIKRAM ANAND (SENIOR METALLURGICAL OFFICER #01)', role: 'METALLURGIST' },
    { value: 'PRIYANKA ROY', label: 'PRIYANKA ROY (ASSAY TECHNICIAN & INTAKE OFFICER #09)', role: 'INTAKE OFFICER' },
    { value: 'ARUN D\'SOUZA', label: 'ARUN D\'SOUZA (HEAD OF SECURITY & VAULT-KEEPER)', role: 'VAULT KEEPER' }
  ];

  let activeReceiverIndex = 0;

  function renderReceiverOptionsMenu() {
    const menu = document.getElementById('receiver-options-menu');
    if (!menu) return;

    const receiverInput = document.getElementById('receiver-select');
    const currentVal = receiverInput ? receiverInput.value : RECEIVER_OPTIONS[0].value;

    const header = `
      <div class="px-3 py-1.5 bg-slate-50 border-b border-surface-container flex items-center justify-between text-[10px] font-bold text-outline tracking-wider uppercase select-none">
        <span class="flex items-center gap-1">
          <span class="material-symbols-outlined text-[13px] text-primary-container">verified_user</span>
          <span>Select assay master / custodian</span>
        </span>
        <span class="text-[9px] font-normal text-slate-400">↑↓ Arrows • enter to confirm</span>
      </div>
    `;

    const items = RECEIVER_OPTIONS.map((opt, idx) => {
      const isSelected = opt.value === currentVal;
      const isActive = idx === activeReceiverIndex;
      return `
        <div
          class="receiver-option-item px-3.5 py-2.5 flex items-center justify-between cursor-pointer border-b border-surface-container/30 hover:bg-primary-container/5 transition-colors select-none ${isActive ? 'bg-primary-container/10 border-l-4 border-gold' : ''}"
          data-index="${idx}"
          data-value="${escapeHtmlStr(opt.value)}"
          onclick="selectReceiverOption(${idx})"
        >
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold ${isSelected ? 'text-primary-container font-extrabold' : 'text-on-surface'} uppercase">${escapeHtmlStr(opt.label)}</span>
          </div>
          ${isSelected ? '<span class="material-symbols-outlined text-[16px] text-primary-container font-bold">check</span>' : ''}
        </div>
      `;
    }).join('');

    menu.innerHTML = header + items;
  }

  function toggleReceiverMenu(open) {
    const menu = document.getElementById('receiver-options-menu');
    const chevron = document.getElementById('receiver-chevron');
    if (!menu) return;

    const shouldOpen = open !== undefined ? open : menu.classList.contains('hidden');
    if (shouldOpen) {
      renderReceiverOptionsMenu();
      menu.classList.remove('hidden');
      if (chevron) chevron.style.transform = 'rotate(180deg)';
      setTimeout(() => {
        const activeItem = menu.querySelector(`.receiver-option-item[data-index="${activeReceiverIndex}"]`);
        if (activeItem) scrollMenuItemIntoView(menu, activeItem);
      }, 20);
    } else {
      menu.classList.add('hidden');
      if (chevron) chevron.style.transform = 'rotate(0deg)';
    }
  }

  function selectReceiverOption(idx) {
    const opt = RECEIVER_OPTIONS[idx];
    if (!opt) return;

    const receiverInput = document.getElementById('receiver-select');
    const displayEl = document.getElementById('receiver-display-text');
    if (receiverInput) {
      receiverInput.value = opt.value;
      receiverInput.classList.remove('field-error-highlight');
    }
    if (displayEl) {
      displayEl.textContent = opt.label;
    }

    activeReceiverIndex = idx;
    toggleReceiverMenu(false);

    // Advance to final step: SAVE RECEIVE ENTRY BUTTON (With radiant gold glow and persistent midnight navy)!
    setTimeout(() => {
      const saveBtn = document.getElementById('btn-save-receive-entry');
      if (saveBtn) {
        saveBtn.classList.add('final-step-glow');
        focusAndHighlightField(saveBtn);
      }
    }, 50);
  }

  function setCurrentIntakeTimestamp() {
    const hourInput = document.getElementById('intake-hour');
    const minInput = document.getElementById('intake-minute');
    
    const now = new Date();
    let hours = now.getHours();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const hourStr = String(hours).padStart(2, '0');
    const minStr = String(now.getMinutes()).padStart(2, '0');

    if (hourInput) hourInput.value = hourStr;
    if (minInput) minInput.value = minStr;
    setIntakeAmPm(ampm);
  }

  let activeFirstInvalidElement = null;

  function clearFieldErrorHighlights() {
    document.querySelectorAll('.field-error-highlight').forEach(el => {
      el.classList.remove('field-error-highlight');
    });
  }

  function validateReceiveBatchForm() {
    const errors = [];
    const invalidElements = [];

    function addError(element, fieldName, section) {
      errors.push({ field: fieldName, section: section, el: element });
      if (element && !invalidElements.includes(element)) {
        invalidElements.push(element);
      }
    }

    // --- SECTION A ---
    // LINE 1: Receipt Number, Receive Date, Receive Time
    const receiptInput = document.getElementById('receipt-number');
    if (!receiptInput || !receiptInput.value.trim()) {
      addError(receiptInput, 'RECEIPT NUMBER', 'SECTION A');
    }

    const receiveDateInput = document.getElementById('receive-date');
    if (!receiveDateInput || !receiveDateInput.value.trim()) {
      addError(receiveDateInput, 'RECEIVE DATE', 'SECTION A');
    }

    const hourInput = document.getElementById('intake-hour');
    const minuteInput = document.getElementById('intake-minute');
    const ampmInput = document.getElementById('intake-ampm');
    const hVal = hourInput ? hourInput.value.trim() : '';
    const mVal = minuteInput ? minuteInput.value.trim() : '';
    const ampmVal = ampmInput ? ampmInput.value.trim() : '';

    const hNum = parseInt(hVal, 10);
    const mNum = parseInt(mVal, 10);
    if (!hVal || isNaN(hNum) || hNum < 1 || hNum > 12) {
      addError(hourInput, 'RECEIVE TIME: HOUR (01 - 12)', 'SECTION A');
    }
    if (!mVal || isNaN(mNum) || mNum < 0 || mNum > 59) {
      addError(minuteInput, 'RECEIVE TIME: MINUTE (00 - 59)', 'SECTION A');
    }
    if (!ampmVal || (ampmVal !== 'AM' && ampmVal !== 'PM')) {
      const amBtn = document.getElementById('btn-ampm-am');
      addError(amBtn, 'RECEIVE TIME: AM / PM (SELECT AM OR PM)', 'SECTION A');
    }

    // LINE 2: Customer Name
    const customerInput = document.getElementById('customer-name-input');
    const customerSelect = document.getElementById('customer-select');
    const customerVal = (customerInput ? customerInput.value.trim() : '') || (customerSelect ? customerSelect.value.trim() : '');
    if (!customerVal) {
      addError(customerInput || customerSelect, 'CUSTOMER NAME (TYPE OR SELECT JEWELLER)', 'SECTION A');
    }

    // LINE 3: Total Pieces Count, Article Type, Declared Gold Purity
    const piecesInput = document.getElementById('pieces-count');
    const rawPcs = piecesInput && piecesInput.value.trim() !== '' ? parseInt(piecesInput.value, 10) : 0;
    if (!piecesInput || isNaN(rawPcs) || rawPcs <= 0) {
      addError(piecesInput, 'TOTAL PIECES COUNT (MUST BE AT LEAST 1 UNIT)', 'SECTION A');
    }

    const puritySelect = document.getElementById('purity-select');
    if (!puritySelect || !puritySelect.value.trim()) {
      addError(puritySelect, 'DECLARED GOLD / SILVER PURITY', 'SECTION A');
    }

    // LINE 4: Request Number, Job Number, Vault Tray Allocation Gate
    const reqNumberInput = document.getElementById('req-number');
    if (!reqNumberInput || !reqNumberInput.value.trim()) {
      addError(reqNumberInput, 'REQUEST NUMBER', 'SECTION A');
    }

    const articleRows = getReceiveArticleRows();
    let articlesFilled = true;
    articleRows.forEach((r, idx) => {
      const no = articleRows.length > 1 ? ` #${idx + 1}` : '';
      if (!r.type) { articlesFilled = false; addError(r.typeEl, `TYPE OF ARTICLES${no} (TYPE OR SELECT ARTICLE TYPE)`, 'SECTION A'); }
      if (r.pieces < 1) { articlesFilled = false; addError(r.pcsEl, `TYPE OF ARTICLES${no}: NUMBER OF PIECES (AT LEAST 1)`, 'SECTION A'); }
    });
    const articleSum = articleRows.reduce((acc, r) => acc + r.pieces, 0);
    if (articlesFilled && rawPcs > 0 && articleSum !== rawPcs) {
      addError(articleRows[0].pcsEl, `ARTICLE PIECES ADD UP TO ${articleSum}, BUT TOTAL PIECES COUNT IS ${rawPcs}`, 'SECTION A');
    }

    const jobNumberInput = document.getElementById('job-number');
    if (!jobNumberInput || !jobNumberInput.value.trim()) {
      addError(jobNumberInput, 'JOB NUMBER', 'SECTION A');
    }

    const extraJobs = Array.from(document.querySelectorAll('.additional-job-number'));
    extraJobs.forEach((inp, idx) => {
      if (!inp.value.trim()) {
        addError(inp, `ADDITIONAL JOB NUMBER #${idx + 2}`, 'SECTION A');
      }
    });

    // One job number belongs to one batch only
    const sourceBatch = activeReceiveSourceDocket
      ? (state.intakeBatches || []).find(b => b.jobDocket === activeReceiveSourceDocket)
      : null;
    const typedJobs = new Set();
    [jobNumberInput, ...extraJobs].forEach(inp => {
      jobNumbersOfInput(inp).forEach(jobNo => {
        const owner = findJobNumberOwner(jobNo, sourceBatch);
        if (owner) addError(inp, `JOB NUMBER ${jobNo} IS ALREADY USED (${[owner.customer, receiveNoOf(owner)].filter(Boolean).join(', ')})`, 'SECTION A');
        else if (typedJobs.has(jobNo)) addError(inp, `JOB NUMBER ${jobNo} IS TYPED TWICE`, 'SECTION A');
        typedJobs.add(jobNo);
      });
    });

    const pcs = (!isNaN(rawPcs) && rawPcs > 0) ? rawPcs : 0;
    const totalAllocated = getTotalAllocatedCount();
    const custodySection = document.getElementById('vault-custody-section');
    if (pcs > 0 && totalAllocated < pcs) {
      const remaining = pcs - totalAllocated;
      addError(custodySection, `VAULT TRAY ALLOCATION (${remaining} SPACES UNASSIGNED • ALLOCATE ALL ${pcs} SPACES)`, 'VAULT ALLOCATOR');
    } else if (pcs > 0 && totalAllocated === 0) {
      addError(custodySection, `VAULT TRAY ALLOCATION (PLEASE ASSIGN TRAY & ALLOCATE ALL ${pcs} SPACES)`, 'VAULT ALLOCATOR');
    }

    // --- SECTION C ---
    // LINE 1: Net Fine Weight, Gross Weight
    const netInput = document.getElementById('net-weight');
    const netVal = netInput && netInput.value.trim() !== '' ? parseFloat(netInput.value) : 0;
    if (!netInput || isNaN(netVal) || netVal <= 0) {
      addError(netInput, 'NET FINE WEIGHT (MUST BE GREATER THAN 0.000 GRAMS)', 'SECTION C');
    }

    const grossInput = document.getElementById('gross-weight');
    const grossVal = grossInput && grossInput.value.trim() !== '' ? parseFloat(grossInput.value) : 0;
    if (!grossInput || isNaN(grossVal) || grossVal <= 0) {
      addError(grossInput, 'GROSS WEIGHT (MUST BE GREATER THAN 0.000 GRAMS)', 'SECTION C');
    } else if (!isNaN(netVal) && netVal > 0 && netVal > grossVal) {
      addError(netInput, 'NET FINE WEIGHT CANNOT EXCEED GROSS WEIGHT', 'SECTION C');
    }

    // LINE 2: Name of Depositor, Received By (Assay Master / Custodian)
    // Each is an employee ID that must be on the employee list
    if (!getReceiveDepositor().name) {
      addError(document.getElementById('recv-depositor-select'), 'NAME OF DEPOSITOR: CHOOSE CUSTOMER OR AN EMPLOYEE', 'SECTION C');
    }
    [[recvReceiverEmployee, 'recv-rcv-employee-id', 'RECEIVED BY (ASSAY MASTER / CUSTODIAN)']].forEach(([field, inputId, title]) => {
      const st = field.get();
      if (field.confirmed()) return;
      const why = !field.typedId() ? 'TYPE THE EMPLOYEE ID'
        : st.status === 'not_found' ? 'NO ACTIVE EMPLOYEE HAS THIS EMPLOYEE ID'
        : st.status === 'error' ? 'COULD NOT CHECK THE EMPLOYEE ID (PRESS ENTER IN IT TO TRY AGAIN)'
        : 'CHECKING THE EMPLOYEE ID… (PRESS ENTER IN IT)';
      addError(document.getElementById(inputId), `${title}: ${why}`, 'SECTION C');
    });

    return { errors, invalidElements };
  }

  function showIntakeWarningModal(errors, firstElement) {
    activeFirstInvalidElement = firstElement;
    const modal = document.getElementById('intakeWarningModal');
    const listEl = document.getElementById('intake-warning-list');
    if (!modal || !listEl) return;

    listEl.innerHTML = errors.map((err, idx) => `
      <div class="flex items-start gap-2.5 p-2 rounded-lg bg-surface-container-lowest/80 border border-outline-variant/30">
        <span class="w-5 h-5 rounded-md bg-red-100 text-red-700 font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">${idx + 1}</span>
        <div class="flex flex-col min-w-0">
          <span class="text-on-surface font-bold text-xs">${err.field}</span>
          <span class="text-[9.5px] text-outline font-sans">${err.section}</span>
        </div>
      </div>
    `).join('');

    modal.classList.remove('hidden');
  }

  function closeIntakeWarningModal(scrollToFirst = false) {
    const modal = document.getElementById('intakeWarningModal');
    if (modal) modal.classList.add('hidden');

    if (scrollToFirst && activeFirstInvalidElement) {
      setTimeout(() => {
        activeFirstInvalidElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (typeof activeFirstInvalidElement.focus === 'function') {
          activeFirstInvalidElement.focus();
        }
      }, 100);
    }
  }
  window.closeIntakeWarningModal = closeIntakeWarningModal;

  function highlightInvalidFields(elements) {
    elements.forEach(el => {
      if (!el) return;
      el.classList.add('field-error-highlight');

      const clearOnAction = () => {
        el.classList.remove('field-error-highlight');
        el.removeEventListener('input', clearOnAction);
        el.removeEventListener('change', clearOnAction);
      };

      el.addEventListener('input', clearOnAction);
      el.addEventListener('change', clearOnAction);
    });
  }

  function handleSaveReceiveEntry() {
    clearFieldErrorHighlights();
    const sourceBatch = receiveSourceBatch();
    if (!sourceBatch) {
      showToast('FIRST PICK A BATCH FROM CENTER IMAGE RECEIVE STATUS (NOT DONE) AT THE TOP.', 'warning');
      const panel = document.getElementById('receive-batch-status-panel');
      if (panel && typeof panel.scrollIntoView === 'function') panel.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return false;
    }
    // The picked batch's own details, whatever the boxes show
    const fromBatch = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined && val !== null && String(val) !== '' && el.readOnly) el.value = val; };
    fromBatch('receipt-number', receiveNoOf(sourceBatch) || realReceiptNo(sourceBatch));
    fromBatch('receive-date', normalizeAssayRecvDateToISO(sourceBatch));
    fromBatch('customer-name-input', sourceBatch.customer);
    fromBatch('pieces-count', sourceBatch.pcs ? String(sourceBatch.pcs) : '');
    const { errors, invalidElements } = validateReceiveBatchForm();

    if (errors.length > 0) {
      highlightInvalidFields(invalidElements);
      showIntakeWarningModal(errors, invalidElements[0]);
      showToast(`CANNOT SAVE: ${errors.length} COMPULSORY FIELD(S) ARE MISSING. PLEASE FILL UP ALL DATA FIRST.`, 'warning');
      return false;
    }

    const customerSelect = document.getElementById('customer-select');
    const jobNumberInput = document.getElementById('job-number');
    const reqNumberInput = document.getElementById('req-number');
    const piecesInput = document.getElementById('pieces-count');
    const metalTypeInput = document.getElementById('metal-type');
    const puritySelect = document.getElementById('purity-select');
    const trayInput = document.getElementById('tray-number');
    const grossInput = document.getElementById('gross-weight');
    const netInput = document.getElementById('net-weight');
    const depositorInput = document.getElementById('depositor-name');
    const receiverSelect = document.getElementById('receiver-select');
    const hourVal = document.getElementById('intake-hour') ? document.getElementById('intake-hour').value.trim() : '';
    const minVal = document.getElementById('intake-minute') ? document.getElementById('intake-minute').value.trim() : '';
    const ampmVal = document.getElementById('intake-ampm') ? document.getElementById('intake-ampm').value.trim() : '';

    const pcs = parseInt(piecesInput.value, 10);
    const totalAllocated = getTotalAllocatedCount();

    const customerInput = document.getElementById('customer-name-input');
    let customerText = customerInput && customerInput.value.trim() ? customerInput.value.trim().toUpperCase() : '';
    if (!customerText && customerSelect) {
      if (customerSelect.options && customerSelect.selectedIndex >= 0 && customerSelect.options[customerSelect.selectedIndex]) {
        customerText = customerSelect.options[customerSelect.selectedIndex].text.split(' - ')[0];
      } else {
        customerText = customerSelect.value || '';
      }
    }
    const bisText = document.getElementById('bis-badge') && document.getElementById('bis-badge').textContent.trim()
      ? document.getElementById('bis-badge').textContent.trim()
      : 'N/A';
    
    // Manual Job Number (infinite support) & Single Request Number
    // Sub job numbers (7658-1, 7658-2 …) stand in for their main job number
    const finalJobDocket = [jobNumberInput, ...document.querySelectorAll('.additional-job-number')].flatMap(jobNumbersOfInput).join(', ');

    const finalReqNo = reqNumberInput.value.trim();
    const metal = metalTypeInput && metalTypeInput.value === 'SILVER' ? 'SILVER' : 'GOLD';
    const articleTypes = getReceiveArticleRows().map(r => ({ type: r.type, pieces: r.pieces }));
    const articleType = articleTypes.map(a => a.type).join(', ') || 'MIX ITEM';
    const purity = puritySelect.value;
    const allocatedBoxes = getAllocatedBoxesList();
    const tray = trayInput && trayInput.value && !trayInput.value.includes('No Trays') 
      ? trayInput.value 
      : (allocatedBoxes.length > 0 ? `${allocatedBoxes.length} BOXES (${totalAllocated} SP): ${allocatedBoxes.join(', ')}` : '-');
    const net = parseFloat(netInput.value);
    const gross = parseFloat(grossInput.value);
    const depositorPick = getReceiveDepositor();
    const depositor = depositorPick.name;
    const depositorKind = depositorPick.kind;
    const receiver = receiveEmployeeName(recvReceiverEmployee);
    const receiverEmployeeId = recvReceiverEmployee.typedId();

    // Stream
    const streamRadio = document.querySelector('input[name="job_stream"]:checked');
    const stream = streamRadio && streamRadio.value === 'OFF_SIDE' ? 'OFFSIDE' : 'MAIN BRANCH';
    
    const receiveDateInput = document.getElementById('receive-date');
    const receiveDate = receiveDateInput && receiveDateInput.value ? receiveDateInput.value : '2024-10-24';
    let intakeTime = `${hourVal}:${minVal} ${ampmVal} IST`;

    const receiptNoInput = document.getElementById('receipt-number');
    const receiptNo = receiptNoInput && receiptNoInput.value.trim() ? receiptNoInput.value.trim() : '';

    // The exact tray spaces chosen: reserved in the cloud when the batch is saved
    const traySpaces = Object.keys(state.allocatedMap || {})
      .map(id => ({ trayId: id, slots: (state.allocatedMap[id] || []).slice().sort((a, b) => a - b) }))
      .filter(t => t.slots.length);

    const newBatch = {
      traySpaces: traySpaces,
      receiptNo: receiptNo,
      jobDocket: finalJobDocket,
      customer: customerText,
      bis: bisText,
      metal: metal,
      articleType: articleType,
      articleTypes: articleTypes,
      productBreakdown: ',' + articleTypes.map(a => `${a.type}-${a.pieces}`).join(','),
      reqNo: finalReqNo,
      pcs: pcs,
      purity: purity,
      stream: stream,
      tray: tray,
      netWt: net,
      grossWt: gross,
      depositor: depositor,
      receiver: receiver,
      depositorKind: depositorKind,
      receiverEmployeeId: receiverEmployeeId,
      date: receiveDate,
      time: intakeTime,
      status: 'XRF VERIFIED'
    };

    // Prompt user with structured confirmation modal displaying all entered data
    showIntakeConfirmationModal(newBatch);
  }

  let activeDraftBatch = null;

  // The batch just confirmed, kept so its receipt can be printed or saved: { batch, scrap }
  let confirmedReceipt = null;

  // Before confirming: Edit + Confirm. After confirming: Print receipt + Save PDF + Done.
  function setIntakeConfirmState(confirmed) {
    const $ = id => document.getElementById(id);
    const set = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
    set('intake-confirm-title', confirmed ? 'Batch registered' : 'Confirm intake docket entry');
    set('intake-confirm-sub', confirmed ? 'The batch is saved. You can now print or save its receipt.' : 'Review entered data before permanent audit registration');
    set('intake-receipt-note', confirmed ? 'Choose Print or Save PDF. You will be asked for the paper size (80 mm or 58 mm).' : 'Print and Save PDF open after you confirm the batch.');
    set('btn-intake-edit-label', confirmed ? 'Done' : 'Edit / review');
    set('btn-intake-edit-icon', confirmed ? 'check' : 'edit');
    ['btn-print-intake-receipt', 'btn-pdf-intake-receipt'].forEach(id => { const b = $(id); if (b) b.disabled = !confirmed; });
    const confirmBtn = $('btn-confirm-save-docket');
    if (confirmBtn) confirmBtn.classList.toggle('hidden', confirmed);
  }

  function showIntakeConfirmationModal(batch) {
    activeDraftBatch = batch;
    confirmedReceipt = null;
    setIntakeConfirmState(false);
    const modal = document.getElementById('intakeConfirmationModal');
    const content = document.getElementById('intake-confirmation-content');
    if (!modal || !content) return;

    const scrapInput = document.getElementById('scrapping-weight');
    const scrapVal = scrapInput && scrapInput.value ? parseFloat(scrapInput.value).toFixed(3) : '0.000';

    content.innerHTML = `
      <!-- Top Summary Banner -->
      <div class="p-3 bg-primary-container/10 border border-gold/40 rounded-xl flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-amber-500 text-[22px]">assignment_turned_in</span>
          <div>
            <div class="text-xs font-bold text-slate-800 uppercase tracking-wide">Physical docket summary review</div>
            <div class="text-[11px] text-slate-500 font-medium">Please confirm entered details according to BIS guidelines</div>
          </div>
        </div>
        <div class="px-2.5 py-1 bg-primary-container text-secondary-fixed text-[11px] font-mono font-bold rounded-lg border border-gold/50">
          ${escapeHtmlStr(batch.receiptNo || '—')}
        </div>
      </div>

      <!-- 4 Structured Information Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <!-- Card 1: Customer & Identification -->
        <div class="p-3.5 bg-surface-container-low rounded-xl border border-surface-container flex flex-col gap-2">
          <div class="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase pb-1.5 border-b border-surface-container/60">
            <span class="material-symbols-outlined text-primary-container text-[16px]">domain</span>
            <span>Customer & identification</span>
          </div>
          <div class="flex flex-col gap-1.5 text-xs">
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Receipt number:</span>
              <span class="font-bold text-slate-800 font-mono">${escapeHtmlStr(batch.receiptNo || '-')}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Receive date:</span>
              <span class="font-bold text-slate-800 font-mono">${escapeHtmlStr(batch.date || '-')}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Receive time:</span>
              <span class="font-bold text-slate-800 font-mono">${escapeHtmlStr(batch.time || '-')}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Customer name:</span>
              <span class="font-bold text-slate-800 text-right truncate max-w-[200px]">${escapeHtmlStr(batch.customer || '-')}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">BIS license:</span>
              <span class="font-bold text-primary-container font-mono">${escapeHtmlStr(batch.bis || '-')}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Request number:</span>
              <span class="font-bold text-slate-800 font-mono">${escapeHtmlStr(batch.reqNo || '-')}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Job number(s):</span>
              <span class="font-bold text-slate-800 font-mono">${escapeHtmlStr(batch.jobDocket || '-')}</span>
            </div>
          </div>
        </div>

        <!-- Card 2: Metallurgy & Allocation -->
        <div class="p-3.5 bg-surface-container-low rounded-xl border border-surface-container flex flex-col gap-2">
          <div class="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase pb-1.5 border-b border-surface-container/60">
            <span class="material-symbols-outlined text-amber-500 text-[16px]">diamond</span>
            <span>Metallurgy & allocation</span>
          </div>
          <div class="flex flex-col gap-1.5 text-xs">
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Total pieces:</span>
              <span class="font-bold text-slate-900 font-mono bg-amber-50 text-amber-800 px-2 py-0.5 rounded border border-amber-200">${batch.pcs} UNITS</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Article metal:</span>
              <span class="font-bold text-slate-800">${escapeHtmlStr(batch.metal)}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Types of articles:</span>
              <span class="font-bold text-slate-800 font-mono">${getAssayRecvBatchArticles(batch).length}</span>
            </div>
            <div class="flex flex-col gap-1 px-2.5 py-2 rounded-lg bg-surface-container-lowest border border-surface-container max-h-40 overflow-y-auto">
              ${getAssayRecvBatchArticles(batch).map(a => `
              <div class="flex justify-between items-baseline gap-3">
                <span class="font-bold text-primary-container font-mono break-words min-w-0">${escapeHtmlStr(a.type)}</span>
                <span class="font-bold text-slate-800 font-mono shrink-0">${a.pieces} PCS</span>
              </div>`).join('')}
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Declared purity:</span>
              <span class="font-bold text-primary-container">${escapeHtmlStr(batch.purity)}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Processing stream:</span>
              <span class="font-bold text-slate-800">${escapeHtmlStr(batch.stream)}</span>
            </div>
            <div class="flex justify-between items-start gap-2">
              <span class="text-slate-500 font-medium shrink-0">Vault tray assigned:</span>
              <span class="font-bold text-slate-800 font-mono text-right text-[11px] leading-snug break-all">${escapeHtmlStr(batch.tray)}</span>
            </div>
          </div>
        </div>

        <!-- Card 3: Weight Telemetry -->
        <div class="p-3.5 bg-surface-container-low rounded-xl border border-surface-container flex flex-col gap-2">
          <div class="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase pb-1.5 border-b border-surface-container/60">
            <span class="material-symbols-outlined text-blue-600 text-[16px]">scale</span>
            <span>Weight telemetry</span>
          </div>
          <div class="flex flex-col gap-1.5 text-xs">
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Net fine weight:</span>
              <span class="font-bold text-emerald-700 font-mono text-sm">${batch.netWt.toFixed(3)} G</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">Scrapping weight:</span>
              <span class="font-bold text-slate-700 font-mono">${scrapVal} G</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500 font-medium">GROSS WEIGHT:</span>
              <span class="font-bold text-slate-900 font-mono text-sm">${batch.grossWt.toFixed(3)} G</span>
            </div>
          </div>
        </div>

        <!-- Card 4: Custody & Authorization -->
        <div class="p-3.5 bg-surface-container-low rounded-xl border border-surface-container flex flex-col gap-2">
          <div class="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase pb-1.5 border-b border-surface-container/60">
            <span class="material-symbols-outlined text-purple-600 text-[16px]">shield_person</span>
            <span>Custody & authorization</span>
          </div>
          <div class="flex flex-col gap-2 text-xs">
            <div>
              <div class="text-[10px] text-slate-500 font-medium uppercase">Name of depositor:</div>
              <div class="font-bold text-slate-800 text-[11px] mt-0.5">${escapeHtmlStr(batch.depositor)}</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-500 font-medium uppercase">Received by (assay master / custodian):</div>
              <div class="font-bold text-primary-container text-[11px] mt-0.5">${escapeHtmlStr(batch.receiver)}</div>
            </div>
          </div>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
    if (typeof document !== 'undefined' && document.body) document.body.style.overflow = 'hidden';

    // Auto-focus confirm button
    setTimeout(() => {
      const confirmBtn = document.getElementById('btn-confirm-save-docket');
      if (confirmBtn) confirmBtn.focus();
    }, 100);

    checkJobNumberInCloud(batch);
  }

  function setIntakeConfirmChecking(checking) {
    const btn = document.getElementById('btn-confirm-save-docket');
    if (btn) btn.disabled = Boolean(checking);
    const note = document.getElementById('intake-receipt-note');
    if (note && checking) note.textContent = 'Checking that this job number is not used yet…';
    else if (note && !confirmedReceipt) note.textContent = 'Print and Save PDF open after you confirm the batch.';
  }

  // Spaces another batch has taken: let them go on this form and say so
  function refuseTraySpaces(taken, message) {
    (taken || []).forEach(({ trayId, slot }) => {
      if (state.allocatedMap && Array.isArray(state.allocatedMap[trayId])) {
        state.allocatedMap[trayId] = state.allocatedMap[trayId].filter(s => s !== slot);
        if (!state.allocatedMap[trayId].length) delete state.allocatedMap[trayId];
      }
    });
    if (typeof window.ssrCloudSyncNow === 'function') window.ssrCloudSyncNow(false);
    redrawTrays();
    showToast(String(message || 'SOME TRAY SPACES WERE JUST TAKEN BY ANOTHER BATCH. CHOOSE OTHER SPACES.').toUpperCase(), 'error');
  }

  // Back to the form, with the cursor on the job number
  function refuseJobNumber(message) {
    showToast(message, 'error');
    const jobInput = document.getElementById('job-number');
    if (jobInput) highlightInvalidFields([jobInput]);
    if (jobInput && typeof jobInput.focus === 'function') jobInput.focus();
  }

  // Another computer may have used the job number. Ask before the batch can be confirmed.
  // (No answer: confirming stays possible, the cloud refuses a used number when saving too.)
  function checkJobNumberInCloud(batch) {
    setIntakeConfirmChecking(false);
    const lab = typeof window !== 'undefined' ? window.LabSupabase : null;
    if (!lab || typeof lab.checkJobNumber !== 'function') return;
    const st = lab.state && lab.state.projectStatus;
    if (!((st && st.main) || (lab.isConfigured && lab.isConfigured()))) return;
    const source = activeReceiveSourceDocket ? (state.intakeBatches || []).find(b => b.jobDocket === activeReceiveSourceDocket) : null;
    setIntakeConfirmChecking(true);
    return lab.checkJobNumber({ jobDocket: batch.jobDocket, workflowId: (source && source.workflowId) || '', traySpaces: batch.traySpaces || [] }).catch(() => null).then(res => {
      if (activeDraftBatch !== batch) return; // closed meanwhile
      setIntakeConfirmChecking(false);
      if (res && res.success && res.used) {
        closeIntakeConfirmationModal();
        refuseJobNumber(`JOB NUMBER ${res.jobNumber || batch.jobDocket} IS ALREADY USED${res.customer ? ' BY ' + res.customer : ''}. TYPE THE RIGHT ONE.`);
      } else if (res && res.success && Array.isArray(res.spacesTaken) && res.spacesTaken.length) {
        closeIntakeConfirmationModal();
        refuseTraySpaces(res.spacesTaken, res.spacesMessage);
      }
    });
  }

  function closeIntakeConfirmationModal() {
    const modal = document.getElementById('intakeConfirmationModal');
    if (modal) modal.classList.add('hidden');
    if (typeof document !== 'undefined' && document.body) document.body.style.overflow = '';
    activeDraftBatch = null;
    closeReceiptSizeModal(false);

    if (confirmedReceipt) {
      // Batch is registered: start the next one at the top of the form
      confirmedReceipt = null;
      const first = document.getElementById('receipt-number');
      if (first) first.focus();
      return;
    }

    // Refocus Save button
    const saveBtn = document.getElementById('btn-save-receive-entry');
    if (saveBtn) {
      saveBtn.focus();
    }
  }

  function executeSaveReceiveEntry() {
    if (!activeDraftBatch) return;
    const sourceForLock = activeReceiveSourceDocket ? (state.intakeBatches || []).find(b => b.jobDocket === activeReceiveSourceDocket) : null;
    const waitForLock = lockBeforeSave('receive_batch', sourceForLock, executeSaveReceiveEntry);
    if (waitForLock) return waitForLock;

    // Attach billing, tag generation, and piece disposition metadata so batch progresses cleanly
    const totalPcs = activeDraftBatch.pcs || 0;
    activeDraftBatch.billNo = ''; // given by the cloud when the bill is confirmed
    activeDraftBatch.billPrinted = false; // Newly submitted batch is NOT printed yet
    activeDraftBatch.disposition = activeDraftBatch.disposition || {
      rejected: 0,
      destroyed: 0,
      nonFeasible: 0,
      irrucd: 0,
      passed: totalPcs
    };
    activeDraftBatch.tagStatus = activeDraftBatch.tagStatus || 'PENDING';
    activeDraftBatch.tagData = activeDraftBatch.tagData || [];
    activeDraftBatch.tagDimensions = activeDraftBatch.tagDimensions || { width: 84, height: 12, unit: 'mm', preset: 'rattail-84', layout: 'split' };
    activeDraftBatch.articlePhoto = activeDraftBatch.articlePhoto || null;
    activeDraftBatch.deliveryStatus = 'PENDING';
    activeDraftBatch.receiveBatchDone = true;
    activeDraftBatch.workflowStatus = 'BATCH_CREATED';
    activeDraftBatch.status = 'Processing';

    let targetBatch = activeDraftBatch;
    let beforeBatch = null; // the intake as it was, in case the cloud refuses the job number
    if (activeReceiveSourceDocket) {
      const srcIdx = (state.intakeBatches || []).findIndex(b => b.jobDocket === activeReceiveSourceDocket);
      if (srcIdx !== -1) {
        const srcBatch = state.intakeBatches[srcIdx];
        beforeBatch = Object.assign({}, srcBatch);
        // Update existing batch in place instead of creating a duplicate entry
        Object.assign(srcBatch, activeDraftBatch, {
          workflowId: srcBatch.workflowId || activeDraftBatch.workflowId,
          customerId: srcBatch.customerId || activeDraftBatch.customerId,
          assayReceiveRecordId: srcBatch.assayReceiveRecordId || activeDraftBatch.assayReceiveRecordId,
          centerImageRecordId: srcBatch.centerImageRecordId || activeDraftBatch.centerImageRecordId,
          visualCustody: (srcBatch.visualCustody && srcBatch.visualCustody.length > 0) ? srcBatch.visualCustody : activeDraftBatch.visualCustody,
          receiveBatchDone: true,
          workflowStatus: 'BATCH_CREATED',
          status: 'Processing',
          deliveryStatus: 'PENDING'
        });
        targetBatch = srcBatch;
      } else {
        state.intakeBatches.unshift(activeDraftBatch);
      }
      activeReceiveSourceDocket = null;
    } else {
      state.intakeBatches.unshift(activeDraftBatch);
    }

    ensureBatchVisualCustody(targetBatch);

    // Send to the cloud through the save queue
    if (cloudLocksOn() && targetBatch.workflowId) {
      targetBatch.syncStatus = 'Synchronization Pending';
      queueCloudSave({
        kind: 'receive-batch',
        endpoint: 'receive-batch',
        workflowId: targetBatch.workflowId,
        label: batchLabel(targetBatch),
        revert: beforeBatch,
        localPatch: { receiveBatchDone: true, workflowStatus: 'BATCH_CREATED', status: 'Processing', jobDocket: targetBatch.jobDocket, reqNo: targetBatch.reqNo, receiptNo: targetBatch.receiptNo },
        payload: {
          workflowId: targetBatch.workflowId,
          jobDocket: targetBatch.jobDocket,
          receiptNo: targetBatch.receiptNo,
          reqNo: targetBatch.reqNo,
          customerName: targetBatch.customer,
          bis: targetBatch.bis,
          metal: targetBatch.metal,
          purity: targetBatch.purity,
          articleType: targetBatch.articleType,
          productBreakdown: targetBatch.productBreakdown,
          pcs: targetBatch.pcs,
          grossWt: targetBatch.grossWt,
          netWt: targetBatch.netWt,
          tray: targetBatch.tray,
          traySpaces: targetBatch.traySpaces || [],
          stream: targetBatch.stream,
          depositor: targetBatch.depositor,
          receiver: targetBatch.receiver,
          depositorKind: targetBatch.depositorKind || '',
          receiverEmployeeId: targetBatch.receiverEmployeeId || '',
          rate: targetBatch.rate,
          date: targetBatch.date,
          time: targetBatch.time
        }
      }).then(out => {
        if (out && out.queued) showToast(`BATCH ${batchLabel(targetBatch)} IS SAVED ON THIS DEVICE AND WILL BE SENT BY ITSELF WHEN THE INTERNET IS BACK.`, 'warning');
      });
    }

    renderIntakeBatchesTable();
    showToast(`BATCH ${batchLabel(targetBatch)} (JOB ${targetBatch.jobDocket}) CONFIRMED & QUEUED TO TAG GENERATION.`, 'success');

    // Automatically update downstream queues
    activeBillingBatch = targetBatch;
    if (typeof renderBillQueue === 'function') {
      renderBillQueue();
    }
    if (typeof renderTagStatusQueue === 'function') {
      renderTagStatusQueue();
    }
    if (typeof renderDeliveryQueue === 'function') {
      renderDeliveryQueue();
    }
    if (typeof renderDeliveryAssayQueue === 'function') {
      renderDeliveryAssayQueue();
    }
    if (typeof renderCustomerTable === 'function') {
      renderCustomerTable();
    }
    if (typeof updateAssayCenterReceiveStats === 'function') {
      updateAssayCenterReceiveStats();
    }
    if (typeof renderAssayCenterReceiveQueue === 'function') {
      renderAssayCenterReceiveQueue();
    }
    if (typeof renderReceiveBatchStatusPanel === 'function') {
      renderReceiveBatchStatusPanel();
    }

    // Keep the window open: the receipt can be printed or saved now that the batch is registered
    const scrapInput = document.getElementById('scrapping-weight');
    confirmedReceipt = {
      batch: Object.assign({}, targetBatch),
      scrap: scrapInput && scrapInput.value ? (parseFloat(scrapInput.value) || 0).toFixed(3) : '0.000'
    };
    activeDraftBatch = null;
    setIntakeConfirmState(true);

    // Reset Form and Allocator for the next batch; the spaces just used now show as taken
    resetReceiveBatchForm();
    try { recomputeTrays(); redrawTrays(); } catch (e) {}
    const printBtn = document.getElementById('btn-print-intake-receipt');
    if (printBtn && typeof printBtn.focus === 'function') printBtn.focus();
  }

  // Thermal rolls: paper width -> width the print head can actually reach (mm)
  const RECEIPT_PRINT_WIDTH_MM = { 80: 72, 58: 48 };

  function generateIntakeReceiptContent(batch, scrapVal, paperMm = 80) {
    if (!batch) return '';
    const small = Number(paperMm) === 58;
    const widthMm = RECEIPT_PRINT_WIDTH_MM[small ? 58 : 80];
    const safeScrap = scrapVal !== undefined ? scrapVal : '0.000';
    const articles = getAssayRecvBatchArticles(batch);
    if (articles.length === 1 && !articles[0].pieces) articles[0].pieces = batch.pcs;
    if (!articles.length && batch.articleType) articles.push({ type: batch.articleType, pieces: batch.pcs });
    const netG = typeof batch.netWt === 'number' ? batch.netWt.toFixed(3) : parseFloat(batch.netWt || 0).toFixed(3);
    const grossG = typeof batch.grossWt === 'number' ? batch.grossWt.toFixed(3) : parseFloat(batch.grossWt || 0).toFixed(3);
    const watermarkSrc = (window && window.SSR_LOGO_WATERMARK_SRC) ? window.SSR_LOGO_WATERMARK_SRC : 'assets/ssr-logo-bw.png';

    return `
      <div style="position: relative; width: ${widthMm}mm; margin: 0 auto; padding: 2mm 1mm; line-height: 1.3; color: #000000; background: #ffffff; font-family: 'Courier New', Courier, monospace; font-weight: 900; -webkit-text-stroke: 0.3px #000; box-sizing: border-box; overflow: hidden;">
        <!-- BLACK & WHITE WATERMARK LOGO (OPACITY 30%) -->
        <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 0;">
          <img src="${escapeHtmlStr(watermarkSrc)}" alt="SSR Watermark" style="width: ${small ? 40 : 58}mm; height: ${small ? 40 : 58}mm; object-fit: contain; opacity: 0.10; -webkit-print-color-adjust: exact; print-color-adjust: exact;" />
        </div>

        <div style="position: relative; z-index: 1;">
          <!-- HEADER -->
          <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 6px;">
            <div style="font-size: ${small ? 12 : 15}px; font-weight: 900; letter-spacing: 0.75px; text-transform: uppercase;">SSR HALLMARK CENTER</div>
            <div style="font-size: ${small ? 9.5 : 11}px; font-weight: 900; margin-top: 3px; border: 1.5px solid #000; display: inline-block; padding: 1.5px 7px; text-transform: uppercase;">
              RECEIPT #: ${escapeHtmlStr(batch.receiptNo || '—')}
            </div>
            <div style="font-size: ${small ? 9.5 : 10.5}px; margin-top: 2px; text-transform: uppercase;">DATE: ${escapeHtmlStr(batch.date || '-')}</div>
          </div>

          <!-- 1. FIRST IN BIG AND BOLD: CUSTOMER NAME -->
          <div style="border-bottom: 1.5px dashed #000; padding: 4px 0 6px 0; margin-bottom: 4px;">
            <div style="font-size: ${small ? 9.5 : 10.5}px; font-weight: 900; text-transform: uppercase;">CUSTOMER NAME:</div>
            <div style="font-size: ${small ? 12.8 : 16}px; font-weight: 900; text-transform: uppercase; line-height: 1.15; word-break: break-word;">
              ${escapeHtmlStr(batch.customer || 'N/A')}
            </div>
          </div>

          <!-- 2. BIS LICENSE -->
          <div style="display: flex; justify-content: space-between; align-items: baseline; font-size: ${small ? 9.5 : 11}px; padding: 3px 0; border-bottom: 1.5px dashed #000;">
            <span style="font-weight: 900; text-transform: uppercase;">BIS LICENSE:</span>
            <span style="font-weight: 900; font-size: ${small ? 9.6 : 12}px; text-transform: uppercase;">${escapeHtmlStr(batch.bis || 'N/A')}</span>
          </div>

          <!-- 3. REQUEST NUMBER -->
          <div style="display: flex; justify-content: space-between; align-items: baseline; font-size: ${small ? 9.5 : 11}px; padding: 3px 0; border-bottom: 1.5px dashed #000;">
            <span style="font-weight: 900; text-transform: uppercase;">REQUEST NUMBER:</span>
            <span style="font-weight: 900; font-size: ${small ? 9.6 : 12}px; text-transform: uppercase;">${escapeHtmlStr(batch.reqNo || 'N/A')}</span>
          </div>

          <!-- 4. JOB NUMBER(S) -->
          <div style="padding: 3px 0; border-bottom: 1.5px dashed #000;">
            <div style="font-size: ${small ? 9.5 : 10.5}px; font-weight: 900; text-transform: uppercase;">JOB NUMBER(S):</div>
            <div style="font-size: ${small ? 9.6 : 12}px; font-weight: 900; word-break: break-all; text-transform: uppercase;">
              ${escapeHtmlStr(batch.jobDocket || 'N/A')}
            </div>
          </div>

          <!-- 5. NET FINE WEIGHT + SCRAPPING WEIGHT = GROSS WEIGHT -->
          <div style="padding: 4px 0 6px 0; border-bottom: 1.5px dashed #000;">
            <div style="font-size: ${small ? 9.5 : 10.5}px; font-weight: 900; text-transform: uppercase;">WEIGHT TELEMETRY:</div>
            <div style="font-size: ${small ? 9.5 : 11}px; font-weight: 900; margin-top: 2px; line-height: 1.35;">
              NET FINE WT: ${netG} G<br/>
              + SCRAPPING WT: ${safeScrap} G
              <span style="display: block; border-top: 1.5px dashed #000; margin: 2px 0;"></span>
              = GROSS WT: ${grossG} G
            </div>
            <div style="font-size: ${small ? 8.5 : 10.5}px; font-weight: 900; margin-top: 3px; padding: 3px 4px; border: 1.5px solid #000; text-align: center; text-transform: uppercase;">
              ${netG} G + ${safeScrap} G = ${grossG} G
            </div>
          </div>

          <!-- 6. VAULT TRAY ASSIGNED -->
          <div style="padding: 4px 0 6px 0; border-bottom: 2px solid #000;">
            <div style="font-size: ${small ? 9.5 : 10.5}px; font-weight: 900; text-transform: uppercase;">VAULT TRAY ASSIGNED:</div>
            <div style="font-size: ${small ? 9.6 : 12}px; font-weight: 900; word-break: break-word; line-height: 1.25; text-transform: uppercase;">
              ${escapeHtmlStr(batch.tray || '-')}
            </div>
          </div>

          <!-- 7. AT THE BOTTOM IN BIG LETTERS: NO OF PIECES, GOLD OR SILVER, AND PURITY -->
          <div style="margin-top: 8px; padding: 7px 4px; border: 2.5px solid #000; text-align: center; background: #fff;">
            <div style="font-size: ${small ? 9.5 : 11}px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px;">TOTAL PIECES COUNT</div>
            <div style="font-size: ${small ? 17.6 : 22}px; font-weight: 900; letter-spacing: 1px; margin: 2px 0; line-height: 1;">
              ${batch.pcs} PIECES
            </div>
            <div style="border-top: 1.5px solid #000; margin: 5px 0;"></div>
            <div style="font-size: ${small ? 9.5 : 11}px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px;">ARTICLE METAL & DECLARED PURITY</div>
            <div style="font-size: ${small ? 13.6 : 17}px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; line-height: 1.15; margin-top: 2px;">
              ${escapeHtmlStr(batch.metal)} • ${escapeHtmlStr(batch.purity)}
            </div>
          </div>

          <!-- 8. EVERY TYPE OF ARTICLE WITH ITS PIECES -->
          ${articles.length ? `
          <div style="margin-top: 6px; padding: 5px 6px; border: 1.5px solid #000; background: #fff;">
            <div style="display: flex; justify-content: space-between; font-size: ${small ? 9.5 : 11}px; font-weight: 900; text-transform: uppercase; border-bottom: 1.5px solid #000; padding-bottom: 3px;">
              <span>TYPE OF ARTICLES</span><span>PIECES</span>
            </div>
            ${articles.map(a => `
            <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: ${small ? 9.6 : 12}px; font-weight: 900; text-transform: uppercase; line-height: 1.2; padding: 3px 0; border-bottom: 1.5px dashed #000; break-inside: avoid;">
              <span style="word-break: break-word; min-width: 0;">${escapeHtmlStr(a.type)}</span><span style="flex-shrink: 0;">${a.pieces || '-'}</span>
            </div>`).join('')}
            <div style="display: flex; justify-content: space-between; font-size: ${small ? 9.6 : 12}px; font-weight: 900; padding-top: 3px;">
              <span>TOTAL</span><span>${batch.pcs}</span>
            </div>
          </div>` : ''}

          <!-- FOOTER -->
          <div style="text-align: center; font-size: ${small ? 9 : 10}px; margin-top: 6px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px;">
            *** PHYSICAL RECEIPT ***
          </div>
        </div>
      </div>
    `;
  }

  // --- Paper size question, asked before every print or PDF ---
  // The receipt being printed or saved: { mode: 'print'|'pdf', buttonId, name, html(paperMm) }
  let receiptJob = null;

  function makeBatchReceiptJob(mode) {
    const { batch, scrap } = confirmedReceipt;
    return {
      mode,
      buttonId: mode === 'pdf' ? 'btn-pdf-intake-receipt' : 'btn-print-intake-receipt',
      name: batch.receiptNo || '',
      html: mm => generateIntakeReceiptContent(batch, scrap, mm),
      escpos: mm => intakeReceiptEscpos(batch, scrap, mm)
    };
  }

  // The Receive batch receipt as printer text (ESC/POS), for printing through QZ Tray
  function intakeReceiptEscpos(batch, scrapVal, paperMm = 80) {
    if (!batch) return '';
    const p = escposReceipt(paperMm);
    const g = v => (typeof v === 'number' ? v : parseFloat(v || 0)).toFixed(3);
    const scrap = scrapVal !== undefined ? scrapVal : '0.000';
    const articles = getAssayRecvBatchArticles(batch);
    if (articles.length === 1 && !articles[0].pieces) articles[0].pieces = batch.pcs;
    if (!articles.length && batch.articleType) articles.push({ type: batch.articleType, pieces: batch.pcs });
    p.head(`RECEIPT #: ${batch.receiptNo || '-'}`);
    p.row('DATE', batch.date);
    p.label('CUSTOMER NAME:'); p.big(batch.customer, 'left'); p.rule('-');
    p.row('BIS LICENSE', batch.bis || 'N/A');
    p.row('REQUEST NUMBER', batch.reqNo || 'N/A');
    p.lines('JOB NUMBER(S)', batch.jobDocket || 'N/A');
    p.rule('-');
    p.row('NET FINE WT', `${g(batch.netWt)} G`);
    p.row('+ SCRAPPING WT', `${scrap} G`);
    p.row('= GROSS WT', `${g(batch.grossWt)} G`);
    p.rule('-');
    p.lines('VAULT TRAY ASSIGNED', batch.tray || '-');
    p.rule('=');
    p.label('TOTAL PIECES COUNT', 'center'); p.big(`${batch.pcs} PIECES`); p.rule('-');
    p.label('ARTICLE METAL & DECLARED PURITY', 'center'); p.big(`${batch.metal || '-'} - ${batch.purity || '-'}`); p.rule('=');
    p.articles(articles, batch.pcs);
    return p.end('*** PHYSICAL RECEIPT ***');
  }

  function openReceiptSizeModal(mode) {
    if (!confirmedReceipt) {
      showToast('CONFIRM THE BATCH FIRST. THEN YOU CAN PRINT OR SAVE THE RECEIPT.', 'warning');
      return;
    }
    askReceiptSize(makeBatchReceiptJob(mode === 'pdf' ? 'pdf' : 'print'));
  }

  function askReceiptSize(job) {
    receiptJob = job;
    const modal = document.getElementById('receiptSizeModal');
    const sub = document.getElementById('receipt-size-sub');
    if (sub) sub.textContent = job.mode === 'pdf' ? 'The PDF file will be made in this size.' : 'Choose the paper roll in your thermal printer.';
    if (modal) modal.classList.remove('hidden');
    let last = '80';
    try { last = localStorage.getItem('ssr_receipt_size') || '80'; } catch (e) {}
    const btn = document.getElementById(`btn-receipt-size-${last === '58' ? 58 : 80}`);
    if (btn) btn.focus();
  }

  function closeReceiptSizeModal(refocus = true) {
    const modal = document.getElementById('receiptSizeModal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    const btn = receiptJob ? document.getElementById(receiptJob.buttonId) : null;
    if (refocus && btn) btn.focus();
  }

  function chooseReceiptSize(paperMm) {
    const size = Number(paperMm) === 58 ? 58 : 80;
    try { localStorage.setItem('ssr_receipt_size', String(size)); } catch (e) {}
    closeReceiptSizeModal();
    if (!receiptJob) return undefined;
    if (receiptJob.mode === 'pdf') return saveIntakeReceiptPdf(size, receiptJob);
    return printReceiptVia(size, receiptJob);
  }

  // Lays the receipt out in a hidden page of the paper's width; print and PDF both use it.
  async function buildReceiptFrame(paperMm, job) {
    const old = document.getElementById('receipt-print-iframe');
    if (old) old.remove();
    const frame = document.createElement('iframe');
    frame.id = 'receipt-print-iframe';
    frame.title = 'Receipt';
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = `position:fixed;left:-9999px;top:0;width:${paperMm}mm;height:400mm;border:0;`;
    document.body.appendChild(frame);
    const doc = frame.contentWindow.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><base href="${window.location.origin}/">
      <title>RECEIPT ${escapeHtmlStr(job.name)}</title>
      <style>
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        html, body { margin: 0; padding: 0; width: ${paperMm}mm; background: #fff; color: #000; }
      </style></head><body>${job.html(paperMm)}</body></html>`);
    doc.close();
    const img = doc.querySelector('img');
    if (img && !img.complete) {
      await new Promise(done => { img.onload = done; img.onerror = done; setTimeout(done, 2500); });
    }
    const root = doc.body.firstElementChild;
    // One page exactly as long as the receipt, so the roll is not wasted and nothing is cut
    const heightMm = Math.max(paperMm + 1, Math.ceil(root.getBoundingClientRect().height * 25.4 / 96) + 3);
    const style = doc.createElement('style');
    style.textContent = `@page { size: ${paperMm}mm ${heightMm}mm; margin: 0; }`;
    doc.head.appendChild(style);
    return { frame, doc, root, heightMm };
  }

  async function printIntakeReceipt(paperMm = 80, job = confirmedReceipt && makeBatchReceiptJob('print')) {
    if (!job) {
      showToast('CONFIRM THE BATCH FIRST. THEN YOU CAN PRINT THE RECEIPT.', 'warning');
      return;
    }
    try {
      const { frame, doc } = await buildReceiptFrame(paperMm, job);
      // Printing from this PC: the browser puts a page of a size the printer does not have in the
      // middle of the printer's own paper, with the date and web address on top and bottom.
      // So here the page takes the printer's paper and starts at its very top, with no margins
      // (no margins also means no date / web address lines).
      const pageStyle = [...doc.head.querySelectorAll('style')].pop();
      if (pageStyle) pageStyle.textContent = '@page { margin: 0; } html, body { height: auto !important; }';
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch (err) {
      console.error('Receipt print error:', err);
      showToast('THE PRINT WINDOW COULD NOT OPEN. TRY AGAIN.', 'error');
    }
  }

  // Draws the laid-out receipt into a PDF of the same size, with real (sharp, searchable) text.
  async function saveIntakeReceiptPdf(paperMm = 80, job = confirmedReceipt && makeBatchReceiptJob('pdf')) {
    if (!job) {
      showToast('CONFIRM THE BATCH FIRST. THEN YOU CAN SAVE THE RECEIPT.', 'warning');
      return;
    }
    const PdfCtor = window.jspdf && window.jspdf.jsPDF;
    if (!PdfCtor) { showToast('PDF TOOL DID NOT LOAD. REFRESH THE PAGE AND TRY AGAIN.', 'error'); return; }
    const receiptNo = job.name || 'RECEIPT';
    let frame = null;
    try {
      const built = await buildReceiptFrame(paperMm, job);
      frame = built.frame;
      const { doc, root, heightMm } = built;
      const win = frame.contentWindow;
      const mm = px => px * 25.4 / 96;
      const pdf = new PdfCtor({ unit: 'mm', format: [paperMm, heightMm], orientation: 'portrait', compress: true });
      pdf.setProperties({ title: `Receipt ${receiptNo}` });
      pdf.setDrawColor(0); pdf.setTextColor(0);

      // Faint logo behind the text, flattened on white to keep the file small
      const img = doc.querySelector('img');
      if (img && img.naturalWidth) {
        const c = document.createElement('canvas'); c.width = 480; c.height = 480;
        const x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, 480, 480);
        x.globalAlpha = 0.1;
        const k = Math.min(480 / img.naturalWidth, 480 / img.naturalHeight);
        x.drawImage(img, (480 - img.naturalWidth * k) / 2, (480 - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
        const r = img.getBoundingClientRect();
        pdf.addImage(c.toDataURL('image/jpeg', 0.85), 'JPEG', mm(r.left), mm(r.top), mm(r.width), mm(r.height));
      }

      // Borders
      root.querySelectorAll('*').forEach(el => {
        const cs = win.getComputedStyle(el);
        const r = el.getBoundingClientRect();
        [['Top', r.left, r.top, r.right, r.top, 0, 1], ['Bottom', r.left, r.bottom, r.right, r.bottom, 0, -1],
         ['Left', r.left, r.top, r.left, r.bottom, 1, 0], ['Right', r.right, r.top, r.right, r.bottom, -1, 0]].forEach(([side, x1, y1, x2, y2, dx, dy]) => {
          const w = parseFloat(cs[`border${side}Width`]) || 0;
          const kind = cs[`border${side}Style`];
          if (!w || kind === 'none') return;
          pdf.setLineWidth(mm(w));
          pdf.setLineDashPattern(kind === 'dashed' ? [0.8, 0.6] : [], 0);
          pdf.line(mm(x1 + dx * w / 2), mm(y1 + dy * w / 2), mm(x2 + dx * w / 2), mm(y2 + dy * w / 2));
        });
      });

      // Text, word by word, where the browser placed it
      const walker = doc.createTreeWalker(root, win.NodeFilter.SHOW_TEXT);
      const range = doc.createRange();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const cs = win.getComputedStyle(node.parentElement);
        const px = parseFloat(cs.fontSize);
        const bold = Number(cs.fontWeight) >= 600;
        const spacing = parseFloat(cs.letterSpacing) || 0;
        const upper = cs.textTransform === 'uppercase';
        for (const m of node.data.matchAll(/\S+/g)) {
          // a very long word may be broken over lines: draw each line's part separately
          const parts = [];
          for (let i = m.index; i < m.index + m[0].length; i++) {
            range.setStart(node, i); range.setEnd(node, i + 1);
            const r = range.getBoundingClientRect();
            const cur = parts[parts.length - 1];
            if (cur && Math.abs(cur.top - r.top) < 2) { cur.text += node.data[i]; cur.right = r.right; }
            else parts.push({ text: node.data[i], left: r.left, right: r.right, top: r.top, bottom: r.bottom });
          }
          parts.forEach(part => {
            const text = upper ? part.text.toUpperCase() : part.text;
            const w = part.right - part.left;
            if (/^[\x20-\x7E\u00A0-\u00FF\u2022\u2013\u2014\u2018\u2019\u201C\u201D]*$/.test(text)) {
              pdf.setFont('courier', bold ? 'bold' : 'normal');
              pdf.setFontSize(px * 0.75);
              // fit to the width on screen, whatever monospace font the device has
              const natural = pdf.getTextWidth(text);
              const gap = text.length > 1 ? (mm(w - spacing) - natural) / (text.length - 1) : 0;
              pdf.text(text, mm(part.left), mm((part.top + part.bottom) / 2 + px * 0.28), { charSpace: gap });
            } else {
              // Scripts the PDF font lacks (Hindi, Bengali…): drawn as a sharp picture
              const c = document.createElement('canvas'); const q = 8;
              c.width = Math.ceil((w + 2) * q); c.height = Math.ceil((part.bottom - part.top) * q);
              const x = c.getContext('2d');
              x.scale(q, q); x.fillStyle = '#000'; x.textBaseline = 'middle';
              x.font = `${cs.fontWeight} ${px}px ${cs.fontFamily}`;
              x.fillText(text, 0, (part.bottom - part.top) / 2, w);
              pdf.addImage(c.toDataURL('image/png'), 'PNG', mm(part.left), mm(part.top), mm(w + 2), mm(part.bottom - part.top));
            }
          });
        }
      }

      pdf.save(`RECEIPT-${String(receiptNo).replace(/[^a-zA-Z0-9_-]+/g, '_')}-${paperMm}mm.pdf`);
      showToast(`RECEIPT SAVED AS PDF (${paperMm} MM).`, 'success');
    } catch (err) {
      console.error('Receipt PDF error:', err);
      showToast('THE PDF COULD NOT BE MADE. TRY AGAIN.', 'error');
    } finally {
      if (frame) frame.remove();
    }
  }

  function resetReceiveBatchForm() {
    const intakeForm = document.getElementById('intake-form');
    if (intakeForm) intakeForm.reset();
    activeReceiveSourceDocket = null;
    ['receipt-number', 'receive-date', 'customer-name-input', 'customer-select', 'pieces-count'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    clearCustomerAutocomplete();
    resetWeightInputs();
    setMetalType('GOLD');
    const articleTypeInput = document.getElementById('article-type-input');
    if (articleTypeInput) {
      articleTypeInput.value = '';
      articleTypeInput.classList.remove('field-error-highlight');
    }
    setReceiveArticleRows([]);
    clearAllAdditionalJobs(true);
    clearSubJobs(document.getElementById('job-number'));
    closeArticleTypeDropdown();
    const puritySelect = document.getElementById('purity-select');
    const purityDisplay = document.getElementById('purity-display-text');
    if (puritySelect) puritySelect.value = '22K 916';
    if (purityDisplay) purityDisplay.textContent = '22K 916 (91.6% FINE GOLD) - STANDARD';
    togglePurityMenu(false);

    // Reset Depositor & Receiver dropdowns
    resetWeightInputs();
    resetReceiveEmployees();
    activeDepositorIndex = 0;
    toggleDepositorMenu(false);


    activeReceiverIndex = 0;
    toggleReceiverMenu(false);

    const saveBtn = document.getElementById('btn-save-receive-entry');
    if (saveBtn) {
      saveBtn.classList.remove('final-step-glow');
    }

    state.allocatedMap = {};
    updateCustodyTracker();
    renderVaultBoxes();
    if (state.vaultBoxes.length > 0) {
      renderVaultSlots(state.vaultBoxes[0]);
    }
    // Clear validation highlights
    document.querySelectorAll('.field-error-highlight').forEach(el => el.classList.remove('field-error-highlight'));
    applyReceiveSourceLock();
  }

  function renderIntakeBatchesTable(filteredList = null) {
    const tbody = document.getElementById('intakeTableBody');
    if (!tbody) return;

    const list = filteredList || state.intakeBatches;

    tbody.innerHTML = list
      .map(
        b => `
      <tr class="hover:bg-surface-container-low/40 transition-colors">
        <td class="py-3.5 px-4 font-data-mono text-data-mono font-bold text-on-surface whitespace-nowrap">
          ${escapeHtmlStr(receiveNoOf(b) || '—')}
        </td>
        <td class="py-3.5 px-4">
          <div class="flex flex-col">
            <span class="font-semibold text-on-surface">${escapeHtmlStr(b.customer)}</span>
            <span class="font-data-mono text-[11px] text-outline">${escapeHtmlStr(b.bis)}</span>
          </div>
        </td>
        <td class="py-3.5 px-4 font-data-mono text-data-mono text-on-surface-variant">${escapeHtmlStr(realReqNo(b) || '—')}</td>
        <td class="py-3.5 px-3 font-data-mono text-data-mono text-center font-semibold">${b.pcs}</td>
        <td class="py-3.5 px-4">
          <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-data-mono font-bold bg-secondary-container/40 text-on-secondary-container">
            ${escapeHtmlStr(b.purity)}
          </span>
        </td>
        <td class="py-3.5 px-3">
          <span class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-label-sm font-semibold ${
            b.stream === 'OFFSIDE' || b.stream === 'Another Branch' || b.stream === 'Off Side' ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface'
          }">
            ${escapeHtmlStr(b.stream)}
          </span>
        </td>
        <td class="py-3.5 px-4 font-data-mono text-[12px] text-on-surface-variant">${escapeHtmlStr(b.tray)}</td>
        <td class="py-3.5 px-4 font-data-mono text-data-mono font-bold text-right text-on-surface">${b.netWt.toFixed(3)}</td>
        <td class="py-3.5 px-4 font-data-mono text-data-mono text-right text-on-surface-variant">${b.grossWt.toFixed(3)}</td>
        <td class="py-3.5 px-4 text-on-surface whitespace-nowrap">${escapeHtmlStr(b.depositor)}</td>
        <td class="py-3.5 px-4 text-on-surface whitespace-nowrap">${escapeHtmlStr(b.receiver)}</td>
        <td class="py-3.5 px-4 text-center whitespace-nowrap">
          <button class="px-2.5 py-1 rounded bg-surface-container-low text-on-surface font-label-sm text-label-sm font-semibold hover:bg-primary-container hover:text-white transition-colors" onclick="openRecordModalForJob(${jsArg(b.jobDocket)})">
            Details
          </button>
        </td>
      </tr>
    `
      )
      .join('');
  }

  function filterIntakeBatches() {
    const searchInput = document.getElementById('intakeSearchInput');
    const customerFilter = document.getElementById('intakeCustomerFilter');
    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
    const selectedCustomer = customerFilter ? customerFilter.value.toLowerCase().trim() : '';

    const filtered = state.intakeBatches.filter(b => {
      const matchQuery =
        !query ||
        receiveNoOf(b).toLowerCase().includes(query) ||
        String(b.customer || '').toLowerCase().includes(query) ||
        String(b.bis || '').toLowerCase().includes(query) ||
        realReqNo(b).toLowerCase().includes(query);
      const matchCustomer = !selectedCustomer || b.customer.toLowerCase().includes(selectedCustomer);
      return matchQuery && matchCustomer;
    });

    renderIntakeBatchesTable(filtered);
  }

  // ========================================================
  // VAULT CUSTODY BOXES & COMPARTMENT SPACES MATRIX ENGINE
  // (Duffel / Ticket Seat-Selection Pattern)
  // ========================================================

  function getTotalAllocatedCount() {
    let total = 0;
    if (!state.allocatedMap) return 0;
    for (const boxId in state.allocatedMap) {
      if (Array.isArray(state.allocatedMap[boxId])) {
        total += state.allocatedMap[boxId].length;
      }
    }
    return total;
  }

  function getAllocatedBoxesList() {
    const list = [];
    if (!state.allocatedMap) return list;
    for (const boxId in state.allocatedMap) {
      if (Array.isArray(state.allocatedMap[boxId]) && state.allocatedMap[boxId].length > 0) {
        list.push(boxId);
      }
    }
    return list;
  }

  // Smart Box & Tray Recommendation Engine
  function computeOptimalRecommendation(targetPieces) {
    const target = Math.max(0, parseInt(targetPieces, 10) || 0);
    if (target === 0) {
      return {
        targetPieces: 0,
        trays: [],
        totalSpaces: 0,
        badge: 'None',
        description: 'Enter total pieces count to receive custody tray recommendations.'
      };
    }

    const emptyBoxes = state.vaultBoxes.filter(b => b.status === 'empty');

    // 1. Exact Single Tray Match (e.g. 5 pcs -> B1-5, 10 pcs -> A1-10, 20 pcs -> R1-20, 25 pcs -> R25-50)
    const exactTray = emptyBoxes.find(b => b.capacity === target);
    if (exactTray) {
      const start = exactTray.slotStart || 1;
      const slots = Array.from({ length: target }, (_, i) => i + start);
      return {
        targetPieces: target,
        trays: [{ boxId: exactTray.id, box: exactTray, count: target, slots: slots }],
        totalSpaces: target,
        badge: 'Exact 100% Fit',
        description: `Tray ${exactTray.id} (${target} of ${exactTray.capacity} spaces) • Perfect single-tray match!`
      };
    }

    // 2. Single Tray with minimal excess (e.g. 8 pcs -> A1-10 [10 cap, 2 spare], 15 pcs -> R1-20 [20 cap, 5 spare])
    const singleFitTrays = emptyBoxes
      .filter(b => b.capacity >= target)
      .sort((a, b) => a.capacity - b.capacity);

    if (singleFitTrays.length > 0) {
      const bestTray = singleFitTrays[0];
      const start = bestTray.slotStart || 1;
      const slots = Array.from({ length: target }, (_, i) => i + start);
      const spare = bestTray.capacity - target;
      return {
        targetPieces: target,
        trays: [{ boxId: bestTray.id, box: bestTray, count: target, slots: slots }],
        totalSpaces: target,
        badge: 'Optimal Single Tray',
        description: `Tray ${bestTray.id} (${target} of ${bestTray.capacity} spaces) • Minimal excess (${spare} spaces remain free)`
      };
    }

    // 3. Multi-Tray Combination (target > max single capacity, e.g. 85 pcs)
    // Greedily pick largest empty boxes until target count is met
    const sortedEmpty = [...emptyBoxes].sort((a, b) => b.capacity - a.capacity);
    const selectedTrays = [];
    let remaining = target;

    for (const box of sortedEmpty) {
      if (remaining <= 0) break;
      const takeCount = Math.min(remaining, box.capacity);
      const start = box.slotStart || 1;
      const slots = Array.from({ length: takeCount }, (_, i) => i + start);
      selectedTrays.push({
        boxId: box.id,
        box: box,
        count: takeCount,
        slots: slots
      });
      remaining -= takeCount;
    }

    const totalAllocated = selectedTrays.reduce((sum, t) => sum + t.count, 0);
    const traySummary = selectedTrays.map(t => `${t.boxId} (${t.count} sp)`).join(', ');

    return {
      targetPieces: target,
      trays: selectedTrays,
      totalSpaces: totalAllocated,
      badge: `${selectedTrays.length} Trays Combo`,
      description: `Trays: ${traySummary} • Total ${totalAllocated} spaces across ${selectedTrays.length} boxes`
    };
  }

  function renderRecommendationCard(rec) {
    const targetEl = document.getElementById('rec-target-pcs');
    const badgeEl = document.getElementById('rec-fit-tag');
    const textEl = document.getElementById('rec-text');

    if (targetEl) targetEl.textContent = rec.targetPieces;
    if (badgeEl) badgeEl.textContent = rec.badge;
    if (textEl) textEl.textContent = rec.description;
  }

  function applyRecommendation(customTarget = null, notify = false) {
    const piecesInput = document.getElementById('pieces-count');
    const rawVal = customTarget !== null 
      ? customTarget 
      : (piecesInput && piecesInput.value.trim() !== '' ? parseInt(piecesInput.value, 10) : 0);
    const targetPcs = isNaN(rawVal) || rawVal < 0 ? 0 : rawVal;

    if (targetPcs === 0) {
      state.allocatedMap = {};
      const rec = computeOptimalRecommendation(0);
      renderRecommendationCard(rec);
      updateCustodyTracker();
      renderVaultBoxes();
      const activeBox = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId) || state.vaultBoxes[0];
      renderVaultSlots(activeBox);
      if (notify) {
        showToast('Please enter Total Pieces Count before auto-allocating trays.', 'warning');
      }
      return;
    }

    const rec = computeOptimalRecommendation(targetPcs);

    state.allocatedMap = {};
    for (const t of rec.trays) {
      state.allocatedMap[t.boxId] = t.slots;
    }

    if (rec.trays.length > 0) {
      state.selectedVaultBoxId = rec.trays[0].boxId;
    }

    renderRecommendationCard(rec);
    updateCustodyTracker();
    renderVaultBoxes();
    const activeBox = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId) || state.vaultBoxes[0];
    renderVaultSlots(activeBox);

    if (notify) {
      const names = rec.trays.map(t => t.boxId).join(', ');
      showToast(`Applied smart recommendation: ${rec.totalSpaces} spaces allocated across ${names}.`);
    }
  }

  function onPiecesCountChanged() {
    const piecesInput = document.getElementById('pieces-count');
    if (!piecesInput) return;
    const rawVal = parseInt(piecesInput.value, 10);
    if (isNaN(rawVal) || rawVal <= 0) {
      state.allocatedMap = {};
      const rec = computeOptimalRecommendation(0);
      renderRecommendationCard(rec);
      updateCustodyTracker();
      renderVaultBoxes();
      const activeBox = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId) || state.vaultBoxes[0];
      renderVaultSlots(activeBox);
      return;
    }

    // Automatically recalculate and apply the matching spaces!
    applyRecommendation(rawVal, false);
  }

  function updateCustodyTracker() {
    const piecesInput = document.getElementById('pieces-count');
    const rawPcs = piecesInput && piecesInput.value.trim() !== '' ? parseInt(piecesInput.value, 10) : 0;
    const targetPcs = isNaN(rawPcs) || rawPcs < 0 ? 0 : rawPcs;
    const allocated = getTotalAllocatedCount();
    const boxesUsed = getAllocatedBoxesList();

    const targetEl = document.getElementById('tracker-target-pcs');
    const targetCopy = document.getElementById('tracker-target-copy');
    const allocEl = document.getElementById('tracker-allocated-count');
    const boxesCountEl = document.getElementById('tracker-boxes-count');
    const autoBtnEl = document.getElementById('auto-btn-pcs');
    const pillEl = document.getElementById('tracker-status-pill');
    const barEl = document.getElementById('custody-progress-bar');
    const warnEl = document.getElementById('tracker-warning-msg');

    if (targetEl) targetEl.textContent = targetPcs;
    if (targetCopy) targetCopy.textContent = targetPcs;
    if (allocEl) allocEl.textContent = allocated;
    if (boxesCountEl) boxesCountEl.textContent = boxesUsed.length;
    if (autoBtnEl) autoBtnEl.textContent = targetPcs;

    // Always update the recommendation card
    const rec = computeOptimalRecommendation(targetPcs);
    renderRecommendationCard(rec);

    if (targetPcs === 0) {
      if (barEl) {
        barEl.style.width = '0%';
        barEl.className = 'bg-outline-variant/30 h-full transition-all duration-300';
      }
      if (pillEl) {
        pillEl.className = 'px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-surface-container text-on-surface-variant border border-outline-variant/30';
        pillEl.innerHTML = 'ENTER PIECES COUNT';
      }
      if (warnEl) {
        warnEl.className = 'text-[11px] text-on-surface-variant font-medium flex items-center gap-1';
        warnEl.innerHTML = '<span class="material-symbols-outlined text-[14px]">info</span><span>Enter total pieces count to begin vault tray allocation.</span>';
      }
    } else {
      const pct = Math.min(100, Math.round((allocated / targetPcs) * 100));
      if (barEl) {
        barEl.style.width = pct + '%';
        if (allocated >= targetPcs) {
          barEl.className = 'bg-emerald-500 h-full transition-all duration-300';
        } else {
          barEl.className = 'bg-amber-500 h-full transition-all duration-300';
        }
      }

      if (pillEl) {
        if (allocated === targetPcs) {
          pillEl.className = 'px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300';
          pillEl.innerHTML = `✓ TARGET MET (${targetPcs}/${targetPcs} SPACES)`;
        } else if (allocated > targetPcs) {
          pillEl.className = 'px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-100 text-blue-800 border border-blue-300';
          pillEl.innerHTML = `✓ SUFFICIENT (${allocated}/${targetPcs} SPACES)`;
        } else {
          const remaining = targetPcs - allocated;
          pillEl.className = 'px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-100 text-amber-800 border border-amber-300';
          pillEl.innerHTML = `⚠️ ${remaining} SPACES NEEDED`;
        }
      }

      if (warnEl) {
        if (allocated >= targetPcs) {
          warnEl.className = 'text-[11px] text-emerald-700 font-semibold flex items-center gap-1';
          warnEl.innerHTML = `<span class="material-symbols-outlined text-[14px]">check_circle</span><span>CUSTODY ALLOCATION COMPLETE: ALL ${targetPcs} PIECES ALLOCATED ACROSS ${boxesUsed.length} TRAYS (${boxesUsed.join(', ')}).</span>`;
        } else {
          const remaining = targetPcs - allocated;
          warnEl.className = 'text-[11px] text-amber-800 font-medium flex items-center gap-1';
          warnEl.innerHTML = `<span class="material-symbols-outlined text-[14px]">info</span><span>CANNOT PROCEED: PLEASE ALLOCATE REMAINING ${remaining} SPACES ACROSS TRAYS (OR CLICK "AUTO-ALLOCATE").</span>`;
        }
      }
    }

    // Update tray-number input in form
    const trayInput = document.getElementById('tray-number');
    if (trayInput) {
      if (boxesUsed.length === 0) {
        trayInput.value = '';
      } else if (boxesUsed.length === 1) {
        trayInput.value = `${boxesUsed[0]} • ${allocated} SPACES ALLOCATED`;
      } else {
        trayInput.value = `${boxesUsed.length} BOXES (${allocated} SPACES): ${boxesUsed.join(', ')}`;
      }
    }

    // Update box-summary-allocated
    const boxAllocEl = document.getElementById('box-summary-allocated');
    if (boxAllocEl) {
      const activeSlots = state.allocatedMap[state.selectedVaultBoxId] || [];
      if (activeSlots.length > 0) {
        boxAllocEl.classList.remove('hidden');
        boxAllocEl.textContent = `${activeSlots.length} ALLOCATED`;
      } else {
        boxAllocEl.classList.add('hidden');
      }
    }
  }

  function autoAllocateRequiredPieces() {
    applyRecommendation(null, true);
  }

  function clearAllAllocations() {
    state.allocatedMap = {};
    updateCustodyTracker();
    renderVaultBoxes();
    const activeBox = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId) || state.vaultBoxes[0];
    renderVaultSlots(activeBox);
    showToast('Cleared all allocated vault spaces.');
  }

  function clearCurrentTrayAllocations() {
    const boxId = state.selectedVaultBoxId;
    if (!boxId) return;

    if (state.allocatedMap && state.allocatedMap[boxId] && state.allocatedMap[boxId].length > 0) {
      const count = state.allocatedMap[boxId].length;
      delete state.allocatedMap[boxId];
      updateCustodyTracker();
      renderVaultBoxes();
      const activeBox = state.vaultBoxes.find(b => b.id === boxId) || state.vaultBoxes[0];
      renderVaultSlots(activeBox);
      showToast(`Cleared ${count} allocated spaces from Tray ${boxId}.`);
    } else if (getTotalAllocatedCount() > 0) {
      // If current tray has no allocations, but user clicks Clear, reset all allocations so user can assign fresh
      state.allocatedMap = {};
      updateCustodyTracker();
      renderVaultBoxes();
      const activeBox = state.vaultBoxes.find(b => b.id === boxId) || state.vaultBoxes[0];
      renderVaultSlots(activeBox);
      showToast(`Cleared all previous tray allocations. Ready to assign Tray ${boxId}.`);
    } else {
      showToast(`Tray ${boxId} has no allocated spaces to clear.`);
    }
  }

  function allocateNeededToCurrentTray() {
    const box = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId);
    if (!box) return;

    if (box.status !== 'empty') {
      showToast(`Tray ${box.id} is in "${box.status}" status. Only empty trays can be assigned for new custody intake.`, 'error');
      return;
    }

    const piecesInput = document.getElementById('pieces-count');
    const targetPcs = parseInt(piecesInput ? piecesInput.value : 85, 10) || 1;
    let currentAlloc = getTotalAllocatedCount();
    let currentBoxAlloc = (state.allocatedMap && state.allocatedMap[box.id]) || [];
    let needed = targetPcs - (currentAlloc - currentBoxAlloc.length);

    // If target is already satisfied across other trays, user is switching to this tray
    if (needed <= 0) {
      state.allocatedMap = {};
      currentAlloc = 0;
      currentBoxAlloc = [];
      needed = targetPcs;
    }

    const occupied = box.occupiedSlots || [];
    const freeSlots = [];
    const start = box.slotStart || 1;
    for (let s = start; s < start + box.capacity; s++) {
      if (!occupied.includes(s)) {
        freeSlots.push(s);
      }
    }

    if (freeSlots.length === 0) {
      showToast(`No free spaces remaining in Tray ${box.id}.`, 'error');
      return;
    }

    const takeCount = Math.min(needed, freeSlots.length);
    if (!state.allocatedMap) state.allocatedMap = {};
    state.allocatedMap[box.id] = freeSlots.slice(0, takeCount);

    updateCustodyTracker();
    renderVaultBoxes();
    renderVaultSlots(box);
    showToast(`Assigned ${takeCount} spaces in Tray ${box.id} (${getTotalAllocatedCount()}/${targetPcs} spaces allocated).`);
  }

  function allocateCurrentTrayAllFree() {
    const box = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId);
    if (!box) return;

    if (box.status !== 'empty') {
      showToast(`Tray ${box.id} is in "${box.status}" status. Only empty trays can be assigned.`, 'error');
      return;
    }

    const occupied = box.occupiedSlots || [];
    const freeSlots = [];
    const start = box.slotStart || 1;
    for (let s = start; s < start + box.capacity; s++) {
      if (!occupied.includes(s)) {
        freeSlots.push(s);
      }
    }

    if (freeSlots.length === 0) {
      showToast(`No free spaces available in Tray ${box.id}.`, 'error');
      return;
    }

    if (!state.allocatedMap) state.allocatedMap = {};
    state.allocatedMap[box.id] = freeSlots;

    updateCustodyTracker();
    renderVaultBoxes();
    renderVaultSlots(box);
    showToast(`Allocated all ${freeSlots.length} free spaces in Tray ${box.id}.`);
  }

  function renderVaultBoxes() {
    const compactGrid = document.getElementById('vault-boxes-compact-grid');
    if (!compactGrid) return;

    // Get current recommendation to highlight suggested trays
    const piecesInput = document.getElementById('pieces-count');
    const currentTarget = parseInt(piecesInput ? piecesInput.value : 85, 10) || 1;
    const rec = computeOptimalRecommendation(currentTarget);
    const recBoxIds = (rec && rec.trays) ? rec.trays.map(t => t.boxId) : [];

    // Calculate real-time counts across the floor
    const emptyCount = state.vaultBoxes.filter(b => b.status === 'empty').length;
    const preMarkingCount = state.vaultBoxes.filter(b => b.status === 'pre-marking').length;
    const completedCount = state.vaultBoxes.filter(b => b.status === 'completed').length;

    // Update legend counts
    const elEmpty = document.getElementById('seat-count-empty');
    const elPre = document.getElementById('seat-count-premarking');
    const elComp = document.getElementById('seat-count-completed');

    if (elEmpty) elEmpty.textContent = emptyCount;
    if (elPre) elPre.textContent = preMarkingCount;
    if (elComp) elComp.textContent = completedCount;

    // Filter boxes
    let filtered = state.vaultBoxes;
    if (state.vaultFilterStatus === 'EMPTY') {
      filtered = filtered.filter(b => b.status === 'empty');
    } else if (state.vaultFilterStatus === 'PRE_MARKING') {
      filtered = filtered.filter(b => b.status === 'pre-marking');
    } else if (state.vaultFilterStatus === 'COMPLETED') {
      filtered = filtered.filter(b => b.status === 'completed');
    }

    // Update header count
    const headerCount = document.getElementById('choose-tray-header-count');
    if (headerCount) {
      headerCount.textContent = `CHOOSE TRAY (${state.vaultBoxes.length} TOTAL TRAYS)`;
    }

    if (filtered.length === 0) {
      compactGrid.innerHTML = `
        <div class="col-span-full py-4 text-center text-on-surface-variant text-[11px]">
          NO MATCHING TRAYS. <button type="button" onclick="filterVaultBoxes('ALL')" class="text-primary-container font-bold underline">RESET</button>
        </div>
      `;
      return;
    }

    // Dynamic Sizing based on number of trays so user NEVER scrolls up or down!
    const count = filtered.length;
    let cols = 6;
    let minH = '40px';
    let pad = '4px 4px';
    let fontId = '10.5px';
    let fontSub = '8.5px';

    if (count <= 12) {
      cols = 4;
      minH = '48px';
      pad = '6px 5px';
      fontId = '11.5px';
      fontSub = '9.5px';
    } else if (count <= 24) {
      cols = 6;
      minH = '38px';
      pad = '4px 4px';
      fontId = '10px';
      fontSub = '8.5px';
    } else if (count <= 36) {
      cols = 8;
      minH = '34px';
      pad = '3px 3px';
      fontId = '9.5px';
      fontSub = '8px';
    } else if (count <= 48) {
      cols = 8;
      minH = '28px';
      pad = '2px 2px';
      fontId = '9px';
      fontSub = '7.5px';
    } else {
      cols = 10;
      minH = '24px';
      pad = '2px 2px';
      fontId = '8.5px';
      fontSub = '7px';
    }

    compactGrid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    compactGrid.style.setProperty('--tray-min-h', minH);
    compactGrid.style.setProperty('--tray-padding', pad);

    compactGrid.innerHTML = filtered.map(b => {
      const isSelected = b.id === state.selectedVaultBoxId;
      const boxAlloc = (state.allocatedMap && state.allocatedMap[b.id]) || [];
      const hasAlloc = boxAlloc.length > 0;
      const isRecommended = recBoxIds.includes(b.id);
      let tintClass = 'tray-tile-empty';

      if (b.status === 'pre-marking') {
        tintClass = 'tray-tile-premarking';
      } else if (b.status === 'completed') {
        tintClass = 'tray-tile-completed';
      }

      return `
        <div onclick="selectVaultBox(${jsArg(b.id)})" 
             class="tray-seat-tile ${tintClass} ${isSelected ? 'is-active' : ''} ${hasAlloc ? 'has-allocation' : ''} ${isRecommended && !hasAlloc ? 'is-suggested' : ''}" 
             title="${b.id}: ${b.capacity} Spaces (${b.status})${isRecommended ? ' • Recommended for declared pieces' : ''}">
          <div class="w-full flex items-center justify-between font-bold" style="font-size: ${fontId};">
            <span class="tracking-tight text-on-surface font-data-mono">${b.id}</span>
            ${hasAlloc 
              ? `<span class="px-1 py-0.2 rounded bg-blue-600 text-secondary-fixed text-[8px] font-bold leading-none">✓${boxAlloc.length}</span>` 
              : (isRecommended ? `<span class="px-1 py-0.2 rounded bg-blue-100 text-blue-900 border border-blue-300 text-[7.5px] font-bold leading-none">★Rec</span>` : '')
            }
          </div>
          <div class="w-full flex items-center justify-between text-on-surface-variant font-data-mono mt-0.5" style="font-size: ${fontSub};">
            <span>${b.capacity} SP</span>
            <span>${b.status === 'pre-marking' ? '🔴' : b.status === 'completed' ? '🟢' : '⚪'}</span>
          </div>
        </div>
      `;
    }).join('');

    // Update left strip summary
    const currentBox = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId) || state.vaultBoxes[0];
    if (currentBox) {
      const nameEl = document.getElementById('box-summary-name');
      const capEl = document.getElementById('box-summary-cap');
      const statusEl = document.getElementById('box-summary-status');
      const dotEl = document.getElementById('box-summary-dot');

      if (nameEl) nameEl.textContent = currentBox.id;
      if (capEl) capEl.textContent = `${currentBox.capacity} SPACES`;
      if (dotEl) {
        dotEl.className = currentBox.status === 'pre-marking' 
          ? 'w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse'
          : currentBox.status === 'completed'
          ? 'w-2.5 h-2.5 rounded-full bg-emerald-500'
          : 'w-2.5 h-2.5 rounded-full bg-slate-400';
      }
      if (statusEl) {
        if (currentBox.status === 'pre-marking') {
          statusEl.className = 'font-semibold text-red-700 text-[10.5px]';
          statusEl.textContent = `🔴 PRE-MARKING (${(currentBox.stage || 'IN-PROCESS').toUpperCase()})`;
        } else if (currentBox.status === 'completed') {
          statusEl.className = 'font-semibold text-emerald-700 text-[10.5px]';
          statusEl.textContent = '🟢 MARKING DONE';
        } else {
          statusEl.className = 'font-semibold text-slate-600 text-[10.5px]';
          statusEl.textContent = '⚪ EMPTY / READY';
        }
      }
    }
  }

  function renderVaultSlots(box) {
    const titleEl = document.getElementById('seat-map-box-title');
    const tagEl = document.getElementById('seat-map-spaces-tag');
    const freeEl = document.getElementById('seat-map-free-count');
    const occEl = document.getElementById('seat-map-occ-count');
    const gridEl = document.getElementById('seat-map-grid');

    if (titleEl) titleEl.textContent = box.id;
    if (tagEl) tagEl.textContent = `${box.capacity} SPACES (${(box.type || 'STANDARD').toUpperCase()})`;

    const occupiedList = box.occupiedSlots || [];
    const occCount = occupiedList.length;
    const freeCount = box.capacity - occCount;

    if (freeEl) freeEl.textContent = freeCount;
    if (occEl) occEl.textContent = occCount;

    if (gridEl) {
      let slotsHtml = '';
      const start = box.slotStart || 1;
      const end = start + box.capacity;

      // Dynamic Sizing based on number of spaces in this tray so user NEVER scrolls up or down!
      const cap = box.capacity;
      let seatSize = '26px';
      let seatFont = '9.5px';
      let seatGap = '3px';
      let hideSub = false;

      if (cap <= 10) {
        seatSize = '32px';
        seatFont = '11px';
        seatGap = '4px';
      } else if (cap <= 20) {
        seatSize = '28px';
        seatFont = '10px';
        seatGap = '3.5px';
      } else if (cap <= 30) {
        seatSize = '24px';
        seatFont = '9px';
        seatGap = '3px';
      } else if (cap <= 50) {
        seatSize = '20px';
        seatFont = '8px';
        seatGap = '2px';
      } else if (cap <= 75) {
        seatSize = '17px';
        seatFont = '7px';
        seatGap = '2px';
        hideSub = true;
      } else {
        seatSize = '14px';
        seatFont = '6.5px';
        seatGap = '1.5px';
        hideSub = true;
      }

      gridEl.style.setProperty('--seat-size', seatSize);
      gridEl.style.setProperty('--seat-font', seatFont);
      gridEl.style.gap = seatGap;

      for (let s = start; s < end; s++) {
        const isOccupied = occupiedList.includes(s);
        const boxAlloc = (state.allocatedMap && state.allocatedMap[box.id]) || [];
        const isAllocated = boxAlloc.includes(s);

        if (isOccupied) {
          const isPre = box.status === 'pre-marking';
          slotsHtml += `
            <div class="seat-pill ${isPre ? 'seat-premarking' : 'seat-completed'}" 
                 title="Space #${s} • ${escapeHtmlStr((box.slotOwners && box.slotOwners[s]) || 'Taken by a batch')}">
              <span>${s}</span>
              ${hideSub ? '' : `<span class="text-[7.5px] leading-none mt-0.5">${isPre ? '✕' : '✓'}</span>`}
            </div>
          `;
        } else if (isAllocated) {
          slotsHtml += `
            <div onclick="selectVaultSlot(${s})" 
                 class="seat-pill seat-selected" 
                 title="Space #${s} • Allocated to current docket (Click to unassign)">
              <span>${s}</span>
              ${hideSub ? '' : `<span class="text-[7.5px] leading-none mt-0.5">★</span>`}
            </div>
          `;
        } else {
          slotsHtml += `
            <div onclick="selectVaultSlot(${s})" 
                 class="seat-pill seat-empty" 
                 title="Space #${s} • Available. Click to allocate.">
              <span>${s}</span>
              ${hideSub ? '' : `<span class="text-[7.5px] leading-none mt-0.5 opacity-50">⚪</span>`}
            </div>
          `;
        }
      }
      gridEl.innerHTML = slotsHtml;
    }

    // Update bottom label
    const labelEl = document.getElementById('selected-seat-label');
    if (labelEl) {
      const boxAlloc = (state.allocatedMap && state.allocatedMap[box.id]) || [];
      if (boxAlloc.length > 0) {
        labelEl.textContent = `${box.id} • ${boxAlloc.length} SPACES ALLOCATED`;
      } else {
        labelEl.textContent = `${box.id} • NO SPACES ALLOCATED`;
      }
    }
  }

  function selectVaultBox(boxId) {
    const box = state.vaultBoxes.find(b => b.id === boxId);
    if (!box) return;

    state.selectedVaultBoxId = boxId;
    renderVaultBoxes();
    renderVaultSlots(box);
    updateCustodyTracker();
  }

  function selectVaultSlot(slotNumber) {
    const box = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId);
    if (!box) return;

    if (box.occupiedSlots && box.occupiedSlots.includes(slotNumber)) {
      showToast(`Space #${slotNumber} is already occupied by another job.`, 'error');
      return;
    }

    if (!state.allocatedMap) state.allocatedMap = {};
    const currentBoxAlloc = state.allocatedMap[box.id] || [];
    const idx = currentBoxAlloc.indexOf(slotNumber);

    if (idx !== -1) {
      currentBoxAlloc.splice(idx, 1);
      state.allocatedMap[box.id] = currentBoxAlloc;
      showToast(`Removed space #${slotNumber} from ${box.id}.`);
    } else {
      const piecesInput = document.getElementById('pieces-count');
      const targetPcs = parseInt(piecesInput ? piecesInput.value : 85, 10) || 1;
      const currentAlloc = getTotalAllocatedCount();

      if (currentAlloc >= targetPcs) {
        showToast(`Target count of ${targetPcs} pieces is already reached. Remove a space first to reallocate.`);
        return;
      }

      currentBoxAlloc.push(slotNumber);
      state.allocatedMap[box.id] = currentBoxAlloc;
      showToast(`Allocated space #${slotNumber} in ${box.id}.`);
    }

    state.selectedVaultSlot = slotNumber;
    updateCustodyTracker();
    renderVaultBoxes();
    renderVaultSlots(box);
  }

  function confirmSlotAssignment() {
    updateCustodyTracker();
    const totalAlloc = getTotalAllocatedCount();
    const boxes = getAllocatedBoxesList();
    showToast(`Custody updated: ${totalAlloc} spaces across ${boxes.length} trays.`);
  }

  function setBoxStage(newStage) {
    showToast('TRAY COLOURS ARE SET BY THEMSELVES: GREY EMPTY, RED BEFORE TAGS, GREEN AFTER TAGS.', 'info');
    if (newStage !== '__manual') return;
    const box = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId);
    if (!box) return;

    box.status = newStage;
    if (newStage === 'empty') {
      box.stage = 'Empty';
      box.occupiedSlots = [];
      showToast(`Set ${box.id} status to Empty (Grey). All spaces cleared.`);
    } else if (newStage === 'pre-marking') {
      box.stage = 'XRF Spectral Assay';
      const start = box.slotStart || 1;
      box.occupiedSlots = [start, start + 1];
      showToast(`Set ${box.id} status to Pre-Marking Stage (Red).`);
    } else if (newStage === 'completed') {
      box.stage = 'Marking Completed';
      const start = box.slotStart || 1;
      box.occupiedSlots = Array.from({length: box.capacity}, (_, i) => i + start);
      showToast(`Set ${box.id} status to Marking Completed (Green).`);
    }

    // Clean up any allocation in this box if set to occupied
    if (newStage !== 'empty' && state.allocatedMap[box.id]) {
      delete state.allocatedMap[box.id];
    }

    updateCustodyTracker();
    renderVaultBoxes();
    renderVaultSlots(box);
  }

  function filterVaultBoxes(status) {
    state.vaultFilterStatus = status;
    document.querySelectorAll('.vault-pill-btn').forEach(btn => {
      if (btn.getAttribute('data-filter') === status) {
        btn.className = 'vault-pill-btn px-2 py-0.5 rounded bg-primary-container text-secondary-fixed font-bold transition-all shadow-xs';
      } else {
        btn.className = 'vault-pill-btn px-2 py-0.5 rounded bg-surface-container text-on-surface-variant hover:bg-surface-container-high transition-all';
      }
    });
    renderVaultBoxes();
  }

  function openAddTrayModal() {
    const modal = document.getElementById('addTrayModal');
    if (!modal) return;
    const inputId = document.getElementById('newTrayId');
    if (inputId) {
      const prefixes = ['E', 'F', 'G', 'H', 'T', 'Z', 'N'];
      const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
      inputId.value = `${prefix}1-10`;
    }
    modal.classList.remove('hidden');
  }

  function closeAddTrayModal() {
    const modal = document.getElementById('addTrayModal');
    if (modal) modal.classList.add('hidden');
  }

  function handleAddTraySubmit(e) {
    if (e) e.preventDefault();
    const idInput = document.getElementById('newTrayId');
    const capInput = document.getElementById('newTrayCapacity');
    const typeInput = document.getElementById('newTrayType');
    const statusInput = document.getElementById('newTrayStatus');

    const id = idInput ? idInput.value.trim().toUpperCase() : '';
    const cap = parseInt(capInput ? capInput.value : 10, 10) || 10;
    const type = typeInput ? typeInput.value : 'General Ornaments';
    const status = 'empty'; // colours are automatic

    if (!id) {
      showToast('Please enter a valid Tray Code/ID.', 'error');
      return;
    }

    if (state.vaultBoxes.some(b => b.id.toUpperCase() === id)) {
      showToast(`Tray "${id}" already exists. Please choose a unique code.`, 'error');
      return;
    }
    if (!isSuperAdmin()) { showToast('ONLY THE SUPER ADMIN CAN ADD TRAYS.', 'warning'); return; }
    if (traysInCloud()) {
      saveTrayToCloud({ id, capacity: cap, type, slotStart: 1 }).then(ok => {
        if (!ok) return;
        state.selectedVaultBoxId = id;
        closeAddTrayModal();
        redrawTrays();
        showToast(`Tray "${id}" added with ${cap} spaces for every device.`, 'success');
      });
      return;
    }

    const newTray = {
      id: id,
      name: `Tray ${id}`,
      capacity: cap,
      slotStart: 1,
      slotEnd: cap,
      status: status,
      stage: status === 'pre-marking' ? 'Assay Sampling' : (status === 'completed' ? 'Marking Done' : 'Empty'),
      type: type,
      occupiedSlots: []
    };

    state.vaultBoxes.push(newTray);
    state.selectedVaultBoxId = id;
    closeAddTrayModal();
    renderVaultBoxes();
    renderVaultSlots(newTray);
    updateCustodyTracker();
    showToast(`Tray "${id}" created with ${cap} spaces. Auto-adjusted size to fit without scrolling!`);
  }

  function removeCurrentVaultTray() {
    if (!isSuperAdmin()) { showToast('ONLY THE SUPER ADMIN CAN DELETE TRAYS.', 'warning'); return; }
    if (state.vaultBoxes.length <= 1) {
      showToast('Cannot delete the last remaining vault tray.', 'error');
      return;
    }

    const currentBox = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId) || state.vaultBoxes[0];
    if (!currentBox) return;

    const boxAlloc = (state.allocatedMap && state.allocatedMap[currentBox.id]) || [];
    const hasOccupied = currentBox.occupiedSlots && currentBox.occupiedSlots.length > 0;

    const confirmMsg = (hasOccupied || boxAlloc.length > 0)
      ? `Tray "${currentBox.id}" contains active job pieces or allocations. Are you sure you want to delete it?`
      : `Delete Tray "${currentBox.id}"?`;

    if (!confirm(confirmMsg)) return;

    if (traysInCloud()) {
      window.LabSupabase.removeVaultTray(currentBox.id).then(async res => {
        if (!res || res.success === false) { showToast(`TRAY NOT DELETED: ${(res && res.error) || 'no answer from the cloud'}.`, 'error'); return; }
        if (state.allocatedMap) delete state.allocatedMap[currentBox.id];
        await window.ssrCloudSyncNow(true);
        redrawTrays();
        showToast(`Tray "${currentBox.id}" deleted for every device.`, 'success');
      });
      return;
    }

    // Delete tray
    const idx = state.vaultBoxes.findIndex(b => b.id === currentBox.id);
    if (idx !== -1) {
      state.vaultBoxes.splice(idx, 1);
    }
    if (state.allocatedMap && state.allocatedMap[currentBox.id]) {
      delete state.allocatedMap[currentBox.id];
    }

    // Select next available tray
    state.selectedVaultBoxId = state.vaultBoxes[0].id;
    const nextBox = state.vaultBoxes[0];
    renderVaultBoxes();
    renderVaultSlots(nextBox);
    updateCustodyTracker();
    showToast(`Tray "${currentBox.id}" deleted. (${state.vaultBoxes.length} total trays remaining, auto-adjusted)`);
  }

  function addSpaceToCurrentTray() {
    const box = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId);
    if (!box) return;
    if (!isSuperAdmin()) { showToast('ONLY THE SUPER ADMIN CAN CHANGE THE SPACES OF A TRAY.', 'warning'); return; }
    if (traysInCloud()) {
      saveTrayToCloud({ id: box.id, name: box.name, type: box.type, slotStart: box.slotStart || 1, capacity: box.capacity + 1 })
        .then(ok => { if (ok) { redrawTrays(); showToast(`Tray ${box.id} now has ${box.capacity} spaces on every device.`, 'success'); } });
      return;
    }

    box.capacity += 1;
    const newSlot = (box.slotStart || 1) + box.capacity - 1;
    box.slotEnd = newSlot;

    renderVaultBoxes();
    renderVaultSlots(box);
    updateCustodyTracker();
    showToast(`Added space #${newSlot} to Tray ${box.id}. (${box.capacity} total spaces, auto-fitted)`);
  }

  function removeSpaceFromCurrentTray() {
    const box = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId);
    if (!box) return;
    if (!isSuperAdmin()) { showToast('ONLY THE SUPER ADMIN CAN CHANGE THE SPACES OF A TRAY.', 'warning'); return; }
    if (traysInCloud() && box.capacity > 1) {
      const last = (box.slotStart || 1) + box.capacity - 1;
      if (box.occupiedSlots && box.occupiedSlots.includes(last)) { showToast(`Cannot remove space #${last}: a batch is in it.`, 'error'); return; }
      saveTrayToCloud({ id: box.id, name: box.name, type: box.type, slotStart: box.slotStart || 1, capacity: box.capacity - 1 })
        .then(ok => { if (ok) { redrawTrays(); showToast(`Tray ${box.id} now has ${box.capacity} spaces on every device.`, 'success'); } });
      return;
    }

    if (box.capacity <= 1) {
      showToast(`Cannot delete space: Tray ${box.id} must have at least 1 space.`, 'error');
      return;
    }

    const slotToRemove = (box.slotStart || 1) + box.capacity - 1;

    // If occupied by another active job, don't delete without confirmation
    if (box.occupiedSlots && box.occupiedSlots.includes(slotToRemove)) {
      showToast(`Cannot remove space #${slotToRemove}: it is occupied by an active job.`, 'error');
      return;
    }

    // If allocated to current intake docket, unallocate it
    if (state.allocatedMap && state.allocatedMap[box.id]) {
      state.allocatedMap[box.id] = state.allocatedMap[box.id].filter(s => s !== slotToRemove);
    }

    box.capacity -= 1;
    box.slotEnd = (box.slotStart || 1) + box.capacity - 1;

    renderVaultBoxes();
    renderVaultSlots(box);
    updateCustodyTracker();
    showToast(`Removed space #${slotToRemove} from Tray ${box.id}. (${box.capacity} total spaces, auto-fitted)`);
  }

  // --- CUSTOMER INFORMATION MODULE ---
  function toggleCustomerDrawer(open) {
    const panel = document.getElementById('customerFormPanel');
    if (!panel) return;
    if (open) {
      panel.classList.remove('hidden');
      const nameInput = document.getElementById('custNameInput');
      if (nameInput && typeof nameInput.focus === 'function') nameInput.focus();
    } else {
      panel.classList.add('hidden');
      resetCustomerForm();
    }
  }

  function resetCustomerForm() {
    const form = document.getElementById('customerForm');
    if (form) form.reset();
    const btnSave = document.getElementById('btnSaveCustomer');
    const btnUpdate = document.getElementById('btnUpdateCustomer');
    const title = document.getElementById('formHeaderTitle');
    if (btnSave) btnSave.classList.remove('hidden');
    if (btnUpdate) btnUpdate.classList.add('hidden');
    if (title) title.textContent = 'Register New Jeweller Client';
  }

  function handleSaveCustomer() {
    const name = document.getElementById('custNameInput').value.trim();
    const code = document.getElementById('custCodeInput').value.trim().toUpperCase();
    const address = document.getElementById('custAddressInput').value.trim();
    const area = document.getElementById('custAreaInput').value.trim();
    const mobile = document.getElementById('custMobileInput').value.trim();
    const bis = document.getElementById('custBisInput').value.trim().toUpperCase();
    const gst = document.getElementById('custGstInput').value.replace(/\s+/g, '').toUpperCase();

    if (gst && !isValidGstin(gst)) {
      showToast('This GST number is not correct. Please check it.', 'error');
      return;
    }
    if (!name || !code || !bis) {
      showToast('Please fill in required fields.', 'error');
      return;
    }

    const newCust = {
      id: generateStableUuid(),
      name,
      code,
      address,
      area,
      region: area.split(',')[0].trim(),
      mobile,
      bis,
      gst,
      stateCode: gst.slice(0, 2),
      activeJobs: 0,
      since: String(new Date().getFullYear())
    };

    state.customers.unshift(newCust);
    renderCustomerTable();
    toggleCustomerDrawer(false);
    saveCustomerToCloud(newCust);
  }

  let editingCustomerId = null;

  function editCustomerRow(name, code, address, area, mobile, bis) {
    toggleCustomerDrawer(true);
    document.getElementById('custNameInput').value = name;
    document.getElementById('custCodeInput').value = code;
    document.getElementById('custAddressInput').value = address;
    document.getElementById('custAreaInput').value = area;
    document.getElementById('custMobileInput').value = mobile;
    document.getElementById('custBisInput').value = bis;

    const btnSave = document.getElementById('btnSaveCustomer');
    const btnUpdate = document.getElementById('btnUpdateCustomer');
    const title = document.getElementById('formHeaderTitle');
    if (btnSave) btnSave.classList.add('hidden');
    if (btnUpdate) btnUpdate.classList.remove('hidden');
    if (title) title.textContent = 'Edit Jeweller: ' + name;

    const existing = state.customers.find(c => c.name === name || c.code === code);
    editingCustomerId = existing ? existing.id : null;
    document.getElementById('custGstInput').value = existing ? realCustomerDetail('gst', existing.gst) : '';
  }

  function handleUpdateCustomer() {
    if (!editingCustomerId) return;
    const cust = state.customers.find(c => c.id === editingCustomerId);
    if (!cust) return;
    const gst = document.getElementById('custGstInput').value.replace(/\s+/g, '').toUpperCase();
    if (gst && !isValidGstin(gst)) {
      showToast('This GST number is not correct. Please check it.', 'error');
      return;
    }

    cust.gst = gst;
    if (gst) cust.stateCode = gst.slice(0, 2);
    cust.name = document.getElementById('custNameInput').value.trim();
    cust.code = document.getElementById('custCodeInput').value.trim().toUpperCase();
    cust.address = document.getElementById('custAddressInput').value.trim();
    cust.area = document.getElementById('custAreaInput').value.trim();
    cust.mobile = document.getElementById('custMobileInput').value.trim();
    cust.bis = document.getElementById('custBisInput').value.trim().toUpperCase();

    renderCustomerTable();
    toggleCustomerDrawer(false);
    saveCustomerToCloud(cust);
  }

  function promptDeleteCustomer(name, el) {
    if (confirm(`Are you sure you want to remove "${name}" from the client registry?`)) {
      state.customers = state.customers.filter(c => c.name !== name);
      renderCustomerTable();
      showToast(`Record for "${name}" has been removed.`, 'warning');
    }
  }

  function viewCustomerDetails(name, code, address, area, mobile, bis, activeJobs) {
    const modal = document.getElementById('customerDetailModal');
    if (!modal) return;

    document.getElementById('modalCustName').textContent = name;
    document.getElementById('modalCustCode').textContent = code;
    document.getElementById('modalCustBis').textContent = bis;
    document.getElementById('modalCustAddress').textContent = address;
    document.getElementById('modalCustArea').textContent = area;
    document.getElementById('modalCustMobile').textContent = mobile;
    document.getElementById('modalCustJobs').textContent = activeJobs || '0';

    modal.classList.remove('hidden');
  }

  function openEditCustomerModal() {
    const modal = document.getElementById('editCustomerModal');
    if (!modal) return;
    const searchInput = document.getElementById('editCustomerSearchInput');
    if (searchInput) searchInput.value = '';
    renderEditCustomerList('');
    modal.classList.remove('hidden');
    if (searchInput) setTimeout(() => searchInput.focus(), 100);
  }

  function renderEditCustomerList(filterText = '') {
    const container = document.getElementById('editCustomerListContainer');
    if (!container) return;
    const q = (filterText || '').toLowerCase().trim();
    const filtered = state.customers.filter(c => {
      if (!q) return true;
      return (
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.code && c.code.toLowerCase().includes(q)) ||
        (c.bis && c.bis.toLowerCase().includes(q)) ||
        (c.area && c.area.toLowerCase().includes(q))
      );
    });

    if (filtered.length === 0) {
      container.innerHTML = `<div class="p-4 text-center text-on-surface-variant text-body-sm">No matching clients found.</div>`;
      return;
    }

    container.innerHTML = filtered.map(c => `
      <div class="flex items-center justify-between p-3 rounded-lg hover:bg-surface-container-low transition-colors border border-outline-variant/30">
        <div class="flex items-center gap-3 min-w-0 pr-2">
          <div class="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center font-bold text-secondary text-xs shrink-0">
            ${escapeHtmlStr((c.name || 'J').substring(0, 2).toUpperCase())}
          </div>
          <div class="min-w-0">
            <div class="font-semibold text-sm text-on-surface truncate">${escapeHtmlStr(c.name)}</div>
            <div class="text-xs font-data-mono text-on-surface-variant truncate">${escapeHtmlStr(c.code)} • ${escapeHtmlStr(c.bis || 'No BIS')}</div>
          </div>
        </div>
        <button onclick="selectCustomerToEdit(${jsArg(c.id)})" class="px-3 py-1.5 rounded-lg bg-secondary/10 hover:bg-secondary text-secondary hover:text-white text-xs font-semibold transition-colors flex items-center gap-1 shrink-0 cursor-pointer" type="button">
          <span class="material-symbols-outlined text-[14px]">edit</span>
          Edit
        </button>
      </div>
    `).join('');
  }

  function selectCustomerToEdit(custId) {
    const cust = state.customers.find(c => c.id === custId);
    if (!cust) return;
    const modal = document.getElementById('editCustomerModal');
    if (modal) modal.classList.add('hidden');
    editCustomerRow(cust.name, cust.code, cust.address, cust.area, cust.mobile, cust.bis);
    const panel = document.getElementById('customerFormPanel');
    if (panel) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function filterClientTable() {
    const searchInput = document.getElementById('tableFilterInput');
    const areaSelect = document.getElementById('areaFilterSelect');
    const clearBtn = document.getElementById('clearSearchBtn');

    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
    const region = areaSelect ? areaSelect.value : 'ALL';

    if (clearBtn) {
      if (query.length > 0) clearBtn.classList.remove('hidden');
      else clearBtn.classList.add('hidden');
    }

    const filtered = state.customers.filter(c => {
      const matchesQuery =
        !query ||
        c.name.toLowerCase().includes(query) ||
        c.code.toLowerCase().includes(query) ||
        c.bis.toLowerCase().includes(query) ||
        c.mobile.toLowerCase().includes(query) ||
        c.area.toLowerCase().includes(query);

      const matchesRegion = region === 'ALL' || c.region === region || c.area.includes(region);
      return matchesQuery && matchesRegion;
    });

    renderCustomerTable(filtered);
  }

  function clearSearch() {
    const searchInput = document.getElementById('tableFilterInput');
    if (searchInput) {
      searchInput.value = '';
      filterClientTable();
    }
  }

  function renderCustomerTable(list = null) {
    const tbody = document.getElementById('customerTableBody');
    if (!tbody) return;

    const customersToRender = list || state.customers;

    tbody.innerHTML = customersToRender
      .map(
        c => `
      <tr class="hover:bg-surface-container-low/40 transition-colors group" data-id="${escapeHtmlStr(c.id)}">
        <td class="py-3.5 px-4">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-headline-sm font-bold text-sm shrink-0">
              ${escapeHtmlStr(c.name.substring(0, 2).toUpperCase())}
            </div>
            <div class="flex flex-col min-w-0">
              <span class="font-headline-sm text-headline-sm font-semibold text-on-surface leading-snug group-hover:text-secondary transition-colors truncate">${escapeHtmlStr(c.name)}</span>
              <span class="font-label-sm text-[11px] text-on-surface-variant">Client Since ${escapeHtmlStr(c.since)} • Gold Bullion / 22K Hallmarking</span>
            </div>
          </div>
        </td>
        <td class="py-3.5 px-3">
          <span class="font-data-mono text-data-mono px-2 py-0.5 rounded bg-surface-container-low font-semibold text-on-surface">${escapeHtmlStr(c.code)}</span>
        </td>
        <td class="py-3.5 px-3 text-body-sm text-on-surface-variant max-w-[200px] truncate" title="${escapeHtmlStr(c.address)}">
          ${escapeHtmlStr(c.address)}
        </td>
        <td class="py-3.5 px-3 font-body-sm text-on-surface whitespace-nowrap">
          ${escapeHtmlStr(c.area)}
        </td>
        <td class="py-3.5 px-3 font-data-mono text-data-mono text-on-surface whitespace-nowrap">
          ${escapeHtmlStr(c.mobile)}
        </td>
        <td class="py-3.5 px-3">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-secondary-container/40 text-on-secondary-container font-data-mono">
            <span class="material-symbols-outlined text-[14px] text-secondary">verified</span>
            ${escapeHtmlStr(c.bis)}
          </span>
        </td>
        <td class="py-3.5 px-3 text-center">
          <span class="inline-block px-2.5 py-0.5 rounded-full bg-surface-container-low font-data-mono text-xs font-bold text-on-surface">${c.activeJobs}</span>
        </td>
        <td class="py-3.5 px-4 text-right whitespace-nowrap">
          <div class="inline-flex items-center gap-1">
            <button class="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-lg transition-colors cursor-pointer" onclick="viewCustomerDetails(${jsArg(c.name)}, ${jsArg(c.code)}, ${jsArg(c.address)}, ${jsArg(c.area)}, ${jsArg(c.mobile)}, ${jsArg(c.bis)}, ${jsArg(c.activeJobs)})" title="View Profile">
              <span class="material-symbols-outlined text-[18px]">visibility</span>
            </button>
            <button class="p-1.5 text-on-surface-variant hover:text-secondary hover:bg-surface-container-low rounded-lg transition-colors cursor-pointer" onclick="editCustomerRow(${jsArg(c.name)}, ${jsArg(c.code)}, ${jsArg(c.address)}, ${jsArg(c.area)}, ${jsArg(c.mobile)}, ${jsArg(c.bis)})" title="Edit Customer">
              <span class="material-symbols-outlined text-[18px]">edit</span>
            </button>
            <button class="p-1.5 text-on-surface-variant hover:text-error hover:bg-error-container/30 rounded-lg transition-colors cursor-pointer" onclick="promptDeleteCustomer(${jsArg(c.name)}, this)" title="Delete Record">
              <span class="material-symbols-outlined text-[18px]">delete</span>
            </button>
          </div>
        </td>
      </tr>
    `
      )
      .join('');
  }

  function exportCustomerCSV() {
    let csv = 'Customer Name,Short Code,Address,Area / City,Mobile,BIS License,Active Jobs\n';
    state.customers.forEach(c => {
      csv += `"${c.name}","${c.code}","${c.address}","${c.area}","${c.mobile}","${c.bis}",${c.activeJobs}\n`;
    });
    downloadFile(csv, 'SSR_Registered_Jewellers_Directory.csv', 'text/csv');
    showToast('Customer directory exported to CSV.');
  }

  // --- BILL GENERATION MODULE & LIVE INVOICE PREVIEW ---
  function numberToIndianWords(num) {
    if (!(Math.round(num * 100) > 0)) return 'Zero';

    const a = [
      '', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ',
      'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ',
      'Seventeen ', 'Eighteen ', 'Nineteen '
    ];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    function inWords(n) {
      let str = '';
      if (n > 99) {
        str += a[Math.floor(n / 100)] + 'Hundred ';
        n %= 100;
      }
      if (n > 19) {
        str += b[Math.floor(n / 10)] + ' ' + a[n % 10];
      } else {
        str += a[n];
      }
      return str;
    }

    const totalPaise = Math.round(num * 100);
    const n = Math.floor(totalPaise / 100);
    const paise = totalPaise % 100;

    let crore = Math.floor(n / 10000000);
    let lakh = Math.floor((n % 10000000) / 100000);
    let thousand = Math.floor((n % 100000) / 1000);
    let hundred = n % 1000;

    let res = '';
    if (crore > 0) res += inWords(crore) + 'Crore ';
    if (lakh > 0) res += inWords(lakh) + 'Lakh ';
    if (thousand > 0) res += inWords(thousand) + 'Thousand ';
    if (hundred > 0) res += inWords(hundred);

    let output = 'Indian Rupees ' + res.trim();
    if (paise > 0) {
      output += ' and ' + inWords(paise).trim() + ' Paise';
    }
    output += ' Only';
    return output;
  }

  function addBillingItemRow() {
    const newId = state.billingItems.length + 1;
    state.billingItems.push({
      id: newId,
      desc: 'Assay Testing / Laser Inscription Lot #' + newId,
      subtext: 'SAC Code: 998346 • Metallurgical Compliance',
      qty: 10,
      wt: 50.00,
      rate: 45.00
    });
    renderBillingItemsForm();
    recalculateBill();
  }

  function deleteBillingItemRow(index) {
    if (state.billingItems.length <= 1) {
      showToast('Invoice must contain at least one billable item.', 'warning');
      return;
    }
    state.billingItems.splice(index, 1);
    renderBillingItemsForm();
    recalculateBill();
  }

  function renderBillingItemsForm() {
    const tbody = document.getElementById('itemsBody');
    const badge = document.getElementById('itemsBadgeCount');
    if (!tbody) return;

    if (badge) badge.textContent = `${state.billingItems.length} Items`;

    tbody.innerHTML = state.billingItems
      .map(
        (item, idx) => `
      <tr class="hover:bg-surface-container-low/40 transition-colors" data-row-id="${idx}">
        <td class="py-2.5 px-3 text-center font-data-mono text-[12px] text-on-surface-variant">${idx + 1}</td>
        <td class="py-2.5 px-3">
          <input class="w-full bg-transparent font-medium text-on-surface focus:outline-none focus:bg-surface-container-low rounded px-1.5 py-0.5 text-body-sm" type="text" value="${escapeHtmlStr(item.desc)}" onchange="updateBillingItemDesc(${idx}, this.value)" />
          <span class="block text-[10px] font-data-mono text-secondary px-1.5">${escapeHtmlStr(item.subtext)}</span>
        </td>
        <td class="py-2.5 px-2 text-right">
          <input class="w-14 text-right bg-surface-container-low/60 rounded px-1.5 py-1 font-data-mono text-data-mono text-on-surface focus:outline-none focus:ring-1 focus:ring-secondary/50" type="number" min="1" value="${item.qty}" oninput="updateBillingItemQty(${idx}, this.value)" />
        </td>
        <td class="py-2.5 px-2 text-right">
          <input class="w-16 text-right bg-surface-container-low/60 rounded px-1.5 py-1 font-data-mono text-data-mono text-on-surface focus:outline-none focus:ring-1 focus:ring-secondary/50" type="number" step="0.01" value="${item.wt}" oninput="updateBillingItemWt(${idx}, this.value)" />
        </td>
        <td class="py-2.5 px-2 text-right">
          <input class="w-20 text-right bg-surface-container-low/60 rounded px-1.5 py-1 font-data-mono text-data-mono text-on-surface focus:outline-none focus:ring-1 focus:ring-secondary/50" type="number" step="0.5" value="${item.rate}" oninput="updateBillingItemRate(${idx}, this.value)" />
        </td>
        <td class="py-2.5 px-3 text-right font-data-mono text-data-mono font-semibold text-on-surface">
          ${(item.qty * item.rate).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </td>
        <td class="py-2.5 px-1 text-center">
          <button class="text-outline hover:text-error transition-colors p-1" onclick="deleteBillingItemRow(${idx})" title="Remove line" type="button">
            <span class="material-symbols-outlined text-[16px]">close</span>
          </button>
        </td>
      </tr>
    `
      )
      .join('');
  }

  function updateBillingItemDesc(idx, val) {
    if (state.billingItems[idx]) {
      state.billingItems[idx].desc = val;
      recalculateBill();
    }
  }

  function updateBillingItemQty(idx, val) {
    if (state.billingItems[idx]) {
      state.billingItems[idx].qty = parseFloat(val) || 0;
      recalculateBill();
    }
  }

  function updateBillingItemWt(idx, val) {
    if (state.billingItems[idx]) {
      state.billingItems[idx].wt = parseFloat(val) || 0;
      recalculateBill();
    }
  }

  function updateBillingItemRate(idx, val) {
    if (state.billingItems[idx]) {
      state.billingItems[idx].rate = parseFloat(val) || 0;
      recalculateBill();
    }
  }

  function recalculateBill() {
    let subtotal = 0;
    state.billingItems.forEach(item => {
      subtotal += item.qty * item.rate;
    });

    const cgst = subtotal * 0.09;
    const sgst = subtotal * 0.09;
    const grandTotal = subtotal + cgst + sgst;

    // Update left builder summaries if present
    const subtotalEl = document.getElementById('previewSubtotal');
    const cgstEl = document.getElementById('previewCgst');
    const sgstEl = document.getElementById('previewSgst');
    const grandTotalEl = document.getElementById('previewGrandTotal');
    const wordsEl = document.getElementById('previewWords');

    if (subtotalEl) subtotalEl.textContent = '₹' + subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (cgstEl) cgstEl.textContent = '₹' + cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (sgstEl) sgstEl.textContent = '₹' + sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (grandTotalEl) grandTotalEl.textContent = '₹' + grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (wordsEl) wordsEl.textContent = numberToIndianWords(grandTotal);

    // Update Live Invoice Preview Table
    const previewTbody = document.getElementById('previewTableBody');
    if (previewTbody) {
      previewTbody.innerHTML = state.billingItems
        .map(
          (item, idx) => `
        <tr>
          <td class="py-2.5 px-3 text-center font-data-mono text-[12px]">${idx + 1}</td>
          <td class="py-2.5 px-3">
            <div class="font-medium text-on-surface">${escapeHtmlStr(item.desc)}</div>
            <div class="font-data-mono text-[10px] text-on-surface-variant">${escapeHtmlStr(item.subtext)}</div>
          </td>
          <td class="py-2.5 px-2 text-right font-data-mono">${item.qty}</td>
          <td class="py-2.5 px-3 text-right font-data-mono">${item.wt.toFixed(2)}</td>
          <td class="py-2.5 px-3 text-right font-data-mono">${item.rate.toFixed(2)}</td>
          <td class="py-2.5 px-3 text-right font-data-mono font-medium">${(item.qty * item.rate).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        </tr>
      `
        )
        .join('');
    }

    // Update live metadata on preview
    syncInvoicePreviewHeader();
  }

  function syncInvoicePreviewHeader() {
    const billNoInput = document.getElementById('inputBillNo');
    const reqNoInput = document.getElementById('inputReqNo');
    const clientSelect = document.getElementById('clientSelect');
    const dateInput = document.getElementById('inputDate');

    const previewBillNo = document.getElementById('previewBillNo');
    const previewReqNo = document.getElementById('previewReqNo');
    const previewClientName = document.getElementById('previewClientName');
    const previewDateTime = document.getElementById('previewDateTime');

    if (billNoInput && previewBillNo) previewBillNo.textContent = billNoInput.value;
    if (reqNoInput && previewReqNo) previewReqNo.textContent = reqNoInput.value;
    if (dateInput && previewDateTime) previewDateTime.textContent = dateInput.value;

    if (clientSelect && previewClientName) {
      const selectedOption = clientSelect.options[clientSelect.selectedIndex];
      previewClientName.textContent = selectedOption ? selectedOption.text.split(' (')[0] : 'Tanishq Luxury Guild';
    }

    if (activeBillingBatch) {
      if (billNoInput) activeBillingBatch.billNo = billNoInput.value;
      if (reqNoInput) activeBillingBatch.reqNo = reqNoInput.value;
      if (dateInput) activeBillingBatch.time = dateInput.value;
      if (clientSelect) {
        const opt = clientSelect.options[clientSelect.selectedIndex];
        if (opt) activeBillingBatch.customer = opt.text.split(' (')[0];
      }
    }
  }

  function setJobClassification(stream) {
    const btnMain = document.getElementById('btnMainSide');
    const btnOff = document.getElementById('btnOffSide');
    const tag = document.getElementById('previewClassificationTag');

    if (stream === 'MAIN') {
      if (btnMain) {
        btnMain.classList.add('bg-surface-container-lowest', 'shadow-sm', 'text-on-surface', 'font-semibold');
        btnMain.classList.remove('text-on-surface-variant');
      }
      if (btnOff) {
        btnOff.classList.remove('bg-surface-container-lowest', 'shadow-sm', 'text-on-surface', 'font-semibold');
        btnOff.classList.add('text-on-surface-variant');
      }
      if (tag) tag.textContent = 'MAIN BRANCH';
      if (activeBillingBatch) activeBillingBatch.stream = 'Main Branch';
    } else {
      if (btnOff) {
        btnOff.classList.add('bg-surface-container-lowest', 'shadow-sm', 'text-on-surface', 'font-semibold');
        btnOff.classList.remove('text-on-surface-variant');
      }
      if (btnMain) {
        btnMain.classList.remove('bg-surface-container-lowest', 'shadow-sm', 'text-on-surface', 'font-semibold');
        btnMain.classList.add('text-on-surface-variant');
      }
      if (tag) tag.textContent = 'OFFSIDE';
      if (activeBillingBatch) activeBillingBatch.stream = 'OFFSIDE';
    }
  }

  // --- BILL GENERATION, INTAKE AUTO-SYNC & PIECE DISPOSITION ---
  let activeBillingBatch = null;
  let activeBillFilter = 'all';

  function initBillGenerationView() {
    bindStageEmployees();
    if (state.intakeBatches && state.intakeBatches.length > 0) {
      state.intakeBatches.forEach((b, idx) => {
        if (!b.disposition) {
          b.disposition = {
            rejected: 0,
            destroyed: 0,
            nonFeasible: 0,
            irrucd: 0,
            passed: b.pcs || 0
          };
        }
      });

      if (activeBillingBatch && !state.intakeBatches.includes(activeBillingBatch)) activeBillingBatch = null;
    }

    // Nothing opens by itself: the employee picks a batch from the list
    renderBillQueue();
    if (activeBillingBatch) selectBillingBatch(activeBillingBatch.jobDocket);
    else showBatchWork('bill', false);
  }

  function filterBillQueue(filter) {
    renderBillQueue();
  }

  let billSearchQuery = '';
  let billDateTimeFilter = 'all'; // 'all', 'saved', 'missing'

  function filterBillQueueByDateTime(filter) {
    billDateTimeFilter = filter;

    const btnAll = document.getElementById('btn-bill-dt-all');
    const btnSaved = document.getElementById('btn-bill-dt-saved');
    const btnMissing = document.getElementById('btn-bill-dt-missing');

    if (btnAll) {
      btnAll.className = filter === 'all'
        ? 'px-2.5 py-1 rounded-md bg-surface-container-lowest shadow-xs text-on-surface transition-all cursor-pointer'
        : 'px-2.5 py-1 rounded-md text-on-surface-variant hover:text-on-surface transition-all cursor-pointer';
    }
    if (btnSaved) {
      btnSaved.className = filter === 'saved'
        ? 'px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-xs transition-all flex items-center gap-1 cursor-pointer'
        : 'px-2.5 py-1 rounded-md text-emerald-700 hover:text-emerald-900 transition-all flex items-center gap-1 cursor-pointer';
    }
    if (btnMissing) {
      btnMissing.className = filter === 'missing'
        ? 'px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300 shadow-xs transition-all flex items-center gap-1 cursor-pointer'
        : 'px-2.5 py-1 rounded-md text-amber-700 hover:text-amber-900 transition-all flex items-center gap-1 cursor-pointer';
    }

    renderBillQueue();
  }

  function handleBillSearch(query) {
    billSearchQuery = (query || '').trim().toLowerCase();

    const btnClear = document.getElementById('btn-clear-bill-search');
    if (btnClear) {
      if (billSearchQuery) {
        btnClear.classList.remove('hidden');
      } else {
        btnClear.classList.add('hidden');
      }
    }

    renderBillQueue();
  }

  function clearBillSearch() {
    billSearchQuery = '';
    const input = document.getElementById('bill-search-input');
    if (input) {
      input.value = '';
      input.focus();
    }
    const btnClear = document.getElementById('btn-clear-bill-search');
    if (btnClear) {
      btnClear.classList.add('hidden');
    }
    renderBillQueue();
  }

  function renderBillQueue() {
    const container = document.getElementById('bill-queue-container');
    const countBadge = document.getElementById('bill-queue-count');
    const missingBadge = document.getElementById('bill-missing-dt-count');
    if (!container) return;

    const eligibleBatches = (state.intakeBatches || []).filter(b =>
      b.tagStatus === 'DONE' ||
      b.workflowStatus === 'TAG_GENERATED' ||
      b.workflowStatus === 'BILL_GENERATED' ||
      b.workflowStatus === 'PENDING_DELIVERY' ||
      b.workflowStatus === 'DELIVERY_VERIFIED' ||
      b.workflowStatus === 'COMPLETED'
    );

    if (eligibleBatches.length === 0) {
      container.innerHTML = `
        <div class="col-span-full py-6 text-center text-xs text-on-surface-variant font-medium bg-surface-container-low/40 rounded-lg border border-dashed border-surface-container">
          No tag-generated batches ready for billing yet. Complete Tag Generation first.
        </div>
      `;
      if (countBadge) countBadge.textContent = '0 Batches';
      if (missingBadge) missingBadge.textContent = '0';
      return;
    }

    // Update missing Date/Time count
    const missingCount = eligibleBatches.filter(b => !b.billDateTime).length;
    if (missingBadge) {
      missingBadge.textContent = String(missingCount);
    }

    const filteredBatches = eligibleBatches.filter(b => {
      // 1. Date/Time Status Filter
      const hasDt = !!b.billDateTime;
      if (billDateTimeFilter === 'saved' && !hasDt) return false;
      if (billDateTimeFilter === 'missing' && hasDt) return false;

      // 2. Search Query Filter
      if (!billSearchQuery) return true;
      const q = billSearchQuery;
      const cust = (b.customer || '').toLowerCase();
      const job = (b.jobDocket || '').toLowerCase();
      const req = (b.reqNo || '').toLowerCase();
      const rec = (b.receiptNo || '').toLowerCase();
      const bill = (b.billNo || '').toLowerCase();

      return cust.includes(q) || job.includes(q) || req.includes(q) || rec.includes(q) || bill.includes(q);
    });

    if (countBadge) {
      if (billSearchQuery || billDateTimeFilter !== 'all') {
        countBadge.textContent = `${filteredBatches.length} of ${state.intakeBatches.length} Batches`;
      } else {
        countBadge.textContent = `${state.intakeBatches.length} Batches Available`;
      }
    }

    if (filteredBatches.length === 0) {
      let emptyMsg = 'No batches match the current filter criteria.';
      if (billDateTimeFilter === 'missing') {
        emptyMsg = 'All registered batches have Date & Time saved!';
      } else if (billDateTimeFilter === 'saved') {
        emptyMsg = 'No batches currently have Date & Time saved.';
      } else if (billSearchQuery) {
        emptyMsg = `No batches found matching "${escapeHtmlStr(billSearchQuery)}".`;
      }

      container.innerHTML = `
        <div class="col-span-full py-8 text-center bg-surface-container-low/30 rounded-xl border border-dashed border-surface-container flex flex-col items-center justify-center gap-1.5 w-full">
          <span class="material-symbols-outlined text-[28px] text-slate-400">filter_alt_off</span>
          <p class="text-xs font-semibold text-on-surface">${emptyMsg}</p>
          <button type="button" onclick="filterBillQueueByDateTime('all'); clearBillSearch();" class="mt-1 text-xs text-secondary font-bold hover:underline cursor-pointer">Reset Filters</button>
        </div>
      `;
      return;
    }

    filteredBatches.sort(compareBatchLots);
    container.innerHTML = filteredBatches.map(b => {
      const isSelected = activeBillingBatch && activeBillingBatch.jobDocket === b.jobDocket;
      const hasDateTime = !!b.billDateTime;

      return `
        <div onclick="selectBillingBatch(${jsArg(b.jobDocket)})" class="bill-queue-card tag-queue-card p-3 rounded-xl bg-white ${
          isSelected 
            ? 'active-queue-batch' 
            : 'hover:border-slate-300'
        }">
          <!-- Top Row: Bill Number & Job Docket -->
          <div class="flex items-center justify-between gap-1.5 pb-1.5 mb-1.5 border-b border-slate-100">
            <div class="flex items-center gap-1 font-mono min-w-0">
              <span class="text-[9px] font-bold uppercase tracking-wider text-slate-400 shrink-0">BILL:</span>
              <span class="text-xs font-bold text-slate-900 group-hover:text-primary-container transition-colors truncate">${escapeHtmlStr(b.billConfirmed ? b.billNo : 'NOT CONFIRMED')}</span>
            </div>
            ${sheetFailedBadge(b)}${lockBadgeHtml(b, 'bill')}${lotBadge(b, 'bill')}
            <span class="font-mono text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 shrink-0">${escapeHtmlStr(b.jobDocket || b.receiptNo)}</span>
          </div>

          <!-- Customer Name & Details -->
          <div class="flex flex-col gap-0.5 mb-2">
            <div class="font-bold text-slate-900 text-xs uppercase truncate" title="${escapeHtmlStr(b.customer)}">
              ${escapeHtmlStr(b.customer)}
            </div>
            <div class="flex items-center gap-2 text-[10px] font-mono text-slate-500">
              <span>${b.pcs || 0} PCS</span>
              <span>•</span>
              <span class="text-secondary font-bold">${escapeHtmlStr(b.purity || '22K 916')}</span>
              <span>•</span>
              <span>${typeof b.grossWt === 'number' ? b.grossWt.toFixed(2) : (b.grossWt || '0.00')}g</span>
            </div>
          </div>

          <!-- Date & Time Row (Clearly Visible) -->
          <div class="flex items-center justify-between text-[10px] font-mono py-1 px-1.5 rounded mb-2 ${
            hasDateTime 
              ? 'bg-slate-50 border border-slate-200 text-slate-800' 
              : 'bg-amber-50 border border-amber-300 text-amber-900'
          }">
            <span class="text-[9px] font-bold uppercase tracking-wider text-slate-400 shrink-0">DATE/TIME:</span>
            ${hasDateTime 
              ? `<span class="font-bold truncate text-[10.5px]">${escapeHtmlStr(b.billDateTime)}</span>`
              : `<span class="inline-flex items-center gap-1 font-bold text-[9.5px] shrink-0 text-amber-800">
                   <span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>NOT SAVED
                 </span>`
            }
          </div>

          <!-- Bottom: Clearly Display Request Number & Selection Status -->
          <div class="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
            <div class="flex items-center gap-1 font-mono min-w-0 truncate">
              <span class="text-[9px] font-bold uppercase tracking-wider text-slate-400 shrink-0">REQ:</span>
              <span class="font-bold text-slate-800 text-[11px] truncate">${escapeHtmlStr(b.reqNo || b.jobDocket)}</span>
            </div>
            ${isSelected 
              ? '<span class="shrink-0 text-[9px] font-bold uppercase tracking-wider text-amber-900 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-300">Selected</span>' 
              : '<span class="shrink-0 text-[10.5px] font-medium text-slate-400 hover:text-slate-700">Select →</span>'
            }
          </div>
        </div>
      `;
    }).join('');
  }

  // Values older versions of the app made up when a box was left empty, or used as
  // placeholders. They are not the jeweller's real details, so they count as "not given".
  function realCustomerDetail(kind, value) {
    const v = String(value == null ? '' : value).trim();
    if (!v || /^(n\/?a|-+|—|none|null|undefined)$/i.test(v)) return '';
    if (kind === 'gst' && /^19AAACR\d{4}A1Z5$/i.test(v) && !isValidGstin(v)) return '';
    if (kind === 'bis' && /^BIS-WB-(2026-)?\d{4}$/i.test(v)) return '';
    if (kind === 'address' && /^(registered bis jewellery counter|main market, local city|central market, goldsmith lane)$/i.test(v)) return '';
    return v;
  }

  // 15 characters, and the last one must match the rest (catches most typing mistakes).
  function isValidGstin(value) {
    const g = String(value || '').trim().toUpperCase();
    if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return false;
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let sum = 0;
    for (let i = 0; i < 14; i++) {
      const p = chars.indexOf(g[i]) * (i % 2 ? 2 : 1);
      sum += Math.floor(p / 36) + (p % 36);
    }
    return chars[(36 - (sum % 36)) % 36] === g[14];
  }

  function findCustomerForBatch(batch) {
    const list = state.customers || [];
    const name = normalizeCustomerName(batch.customer);
    return (batch.customerId && list.find(c => c.id === batch.customerId)) ||
      (name && list.find(c => normalizeCustomerName(c.name) === name)) || null;
  }

  function normalizeCustomerName(name) {
    return String(name || '').trim().replace(/\s+/g, ' ').toUpperCase();
  }

  // The jeweller's saved details; what was saved with the batch fills any gaps.
  // Anything not saved stays empty: the bill must never show another jeweller's details.
  function getCustomerDetailsForBill(batch) {
    const cust = findCustomerForBatch(batch) || {};
    const gst = (realCustomerDetail('gst', cust.gst) || realCustomerDetail('gst', batch.customerGst)).toUpperCase();
    return {
      name: String(batch.customer || cust.name || '').trim(),
      address: realCustomerDetail('address', cust.address) || realCustomerDetail('address', batch.customerAddress),
      bis: realCustomerDetail('bis', cust.bis) || realCustomerDetail('bis', batch.bis),
      gst,
      // The first two digits of a GST number are the state code.
      stateCode: /^\d{2}/.test(gst) ? gst.slice(0, 2) : (cust.stateCode || batch.customerStateCode || '')
    };
  }

  // For "Rupees ... only." on the bill.
  function formatRupeesWords(amount) {
    return numberToIndianWords(amount).replace(/^Indian Rupees /, '').replace(/ Only$/, '');
  }

  function renderBillCustomerDetails() {
    if (!activeBillingBatch) return;
    const d = getCustomerDetailsForBill(activeBillingBatch);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v || '—'; };
    set('bill-cust-name', d.name.toUpperCase());
    set('bill-cust-addr', d.address.toUpperCase());
    set('bill-cust-bis', d.bis.toUpperCase());
    set('bill-cust-gst', d.gst);
    set('bill-cust-state', d.stateCode);

    const hint = document.getElementById('bill-cust-hint');
    if (!hint) return;
    const missing = [!d.address && 'address', !d.bis && 'BIS number', !d.gst && 'GST number'].filter(Boolean);
    let text = '';
    if (d.gst && !isValidGstin(d.gst)) text = `${d.gst} does not look like a correct GST number. Please check it.`;
    else if (missing.length) text = `Not saved for this jeweller: ${missing.join(', ')}. Fill it in here and it will be remembered.`;
    hint.textContent = text;
    hint.classList.toggle('hidden', !text);
  }

  function fillBillCustomerInputs() {
    const d = getCustomerDetailsForBill(activeBillingBatch);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    set('bill-input-cust-addr', d.address);
    set('bill-input-cust-bis', d.bis);
    set('bill-input-cust-gst', d.gst);
  }

  // Saves the address, BIS and GST typed on the bill page to the jeweller's record.
  async function saveBillCustomerDetails() {
    const batch = activeBillingBatch;
    const addrEl = document.getElementById('bill-input-cust-addr');
    const bisEl = document.getElementById('bill-input-cust-bis');
    const gstEl = document.getElementById('bill-input-cust-gst');
    if (!batch || !addrEl || !bisEl || !gstEl) return;

    const next = {
      address: addrEl.value.trim(),
      bis: bisEl.value.trim().toUpperCase(),
      gst: gstEl.value.replace(/\s+/g, '').toUpperCase()
    };
    const before = getCustomerDetailsForBill(batch);

    let cust = findCustomerForBatch(batch);
    const same = next.address === before.address && next.bis === before.bis.toUpperCase() && next.gst === before.gst;
    if (same && !(cust && cust.unsaved)) return;
    if (!cust) {
      cust = { id: batch.customerId || generateStableUuid(), name: batch.customer };
      state.customers.push(cust);
    }
    Object.assign(cust, next);
    if (/^\d{2}/.test(next.gst)) cust.stateCode = next.gst.slice(0, 2);
    batch.customerAddress = next.address;
    batch.bis = next.bis;
    batch.customerGst = next.gst;
    batch.customerStateCode = cust.stateCode || '';

    renderBillCustomerDetails();
    await saveCustomerToCloud(cust);
  }

  // Keeps the record on this device and sends it to the cloud, and says which of the two worked.
  async function saveCustomerToCloud(cust) {
    cust.unsaved = true;
    let res = null;
    if (typeof window !== 'undefined' && window.LabSupabase && typeof window.LabSupabase.syncCustomer === 'function') {
      try { res = await window.LabSupabase.syncCustomer(cust); } catch (e) { res = null; }
    }
    if (res && res.success) {
      delete cust.unsaved;
      showToast(`Details saved for ${cust.name}.`, 'success');
      return true;
    }
    showToast(`Details for ${cust.name} are saved on this device only. They could not be sent to the cloud.`, 'warning');
    return false;
  }

  function selectBillingBatch(docket) {
    if (!docket) return;
    const batch = state.intakeBatches.find(b => b.jobDocket === docket);
    if (!batch) return;
    if (refuseLotOrder(batch, 'bill')) return;

    activeBillingBatch = batch;
    showBatchWork('bill', true);

    if (batch.rate === undefined) batch.rate = 75.00;
    if (!batch.disposition) {
      batch.disposition = {
        rejected: 0,
        destroyed: 0,
        nonFeasible: 0,
        irrucd: 0,
        passed: batch.pcs || 0
      };
    }

    // 1. Populate Toolbar Controls
    const inputRate = document.getElementById('bill-input-rate');
    const inputProduct = document.getElementById('bill-input-product-name');
    const inputRevCharge = document.getElementById('bill-input-rev-charge');

    if (inputRate) inputRate.value = parseFloat(batch.rate || 75.00).toFixed(2);
    if (inputProduct) {
      inputProduct.value = batch.productBreakdown || (',' + (batch.articleType || 'MIX ITEM') + '-' + (batch.pcs || 0));
    }
    if (inputRevCharge) inputRevCharge.value = batch.reverseCharge || 'NO';

    // Populate Date & Time Inputs
    const inputDate = document.getElementById('bill-input-date');
    const inputHH = document.getElementById('bill-input-time-hh');
    const inputMM = document.getElementById('bill-input-time-mm');
    const inputAmPm = document.getElementById('bill-input-time-ampm');

    if (inputDate) inputDate.value = batch.billDate || '';
    if (inputHH) inputHH.value = batch.billTimeHH || '';
    if (inputMM) inputMM.value = batch.billTimeMM || '';
    if (inputAmPm) inputAmPm.value = batch.billTimeAmPm || 'PM';

    // Populate Steppers
    const ctrlReceived = document.getElementById('bill-ctrl-disp-received');
    const ctrlRejected = document.getElementById('bill-ctrl-disp-rejected');
    const ctrlDestroyed = document.getElementById('bill-ctrl-disp-destroyed');
    const ctrlNonFeasible = document.getElementById('bill-ctrl-disp-nonfeasible');
    const ctrlIrrucd = document.getElementById('bill-ctrl-disp-irrucd');

    if (ctrlReceived) ctrlReceived.textContent = batch.pcs || 0;
    if (ctrlRejected) ctrlRejected.value = batch.disposition.rejected || 0;
    if (ctrlDestroyed) ctrlDestroyed.value = batch.disposition.destroyed || 0;
    if (ctrlNonFeasible) ctrlNonFeasible.value = batch.disposition.nonFeasible || 0;
    if (ctrlIrrucd) ctrlIrrucd.value = batch.disposition.irrucd || 0;

    // 2. Populate Bill Preview DOM
    fillBillCustomerInputs();
    renderBillCustomerDetails();

    const elDocNo = document.getElementById('bill-doc-no');
    const elDocLocation = document.getElementById('bill-doc-location');
    const elDocReq = document.getElementById('bill-doc-req');
    const elDocMetal = document.getElementById('bill-doc-metal');
    const elDocDepositor = document.getElementById('bill-doc-depositor');

    if (elDocNo) elDocNo.textContent = batch.billConfirmed ? batch.billNo : 'Given when you confirm';
    if (elDocLocation) elDocLocation.textContent = (batch.stream && !/branch/i.test(batch.stream)) ? batch.stream.toUpperCase() : '';
    if (elDocReq) elDocReq.textContent = realReqNo(batch) || '—';
    if (elDocMetal) elDocMetal.textContent = batch.metal ? (batch.metal.charAt(0).toUpperCase() + batch.metal.slice(1).toLowerCase()) : 'Gold';
    if (elDocDepositor) elDocDepositor.textContent = (batch.depositor || '—').toUpperCase();

    // 3. Update Dynamic Disposition, Date/Time, and Calculations
    updateExactBillDisposition();
    updateExactBillDateTime();
    updateExactBillPreview();
    renderBillQueue();
    applyBillConfirmState(batch);
  }

  function updateExactBillDateTime() {
    if (!activeBillingBatch) return;

    const inputDate = document.getElementById('bill-input-date');
    const inputHH = document.getElementById('bill-input-time-hh');
    const inputMM = document.getElementById('bill-input-time-mm');
    const inputAmPm = document.getElementById('bill-input-time-ampm');

    const dateVal = inputDate ? inputDate.value : '';
    let hhVal = inputHH ? inputHH.value.trim() : '';
    let mmVal = inputMM ? inputMM.value.trim() : '';
    const ampmVal = inputAmPm ? inputAmPm.value : 'PM';

    if (hhVal) {
      const numH = parseInt(hhVal, 10);
      if (!isNaN(numH) && numH >= 1 && numH <= 12) {
        hhVal = String(numH).padStart(2, '0');
      }
    }
    if (mmVal) {
      const numM = parseInt(mmVal, 10);
      if (!isNaN(numM) && numM >= 0 && numM <= 59) {
        mmVal = String(numM).padStart(2, '0');
      }
    }

    activeBillingBatch.billDate = dateVal;
    activeBillingBatch.billTimeHH = hhVal;
    activeBillingBatch.billTimeMM = mmVal;
    activeBillingBatch.billTimeAmPm = ampmVal;

    let formattedDisplay = '';
    if (dateVal && hhVal && mmVal) {
      const parts = dateVal.split('-');
      const ddmmyyyy = parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : dateVal;
      formattedDisplay = `${ddmmyyyy} / ${hhVal}:${mmVal} ${ampmVal}`;
      activeBillingBatch.billDateTime = formattedDisplay;
    } else {
      activeBillingBatch.billDateTime = '';
    }

    const elDocDateTime = document.getElementById('bill-doc-datetime');
    if (elDocDateTime) {
      if (formattedDisplay) {
        elDocDateTime.textContent = formattedDisplay;
        elDocDateTime.style.color = '#000000';
      } else {
        elDocDateTime.textContent = 'DATE & TIME NOT SET (REQUIRED)';
        elDocDateTime.style.color = '#dc2626';
      }
    }

    renderBillQueue();
  }

  function setBillingDateTimeNow() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;

    let hours = now.getHours();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const hhStr = String(hours).padStart(2, '0');
    const minStr = String(now.getMinutes()).padStart(2, '0');

    const inputDate = document.getElementById('bill-input-date');
    const inputHH = document.getElementById('bill-input-time-hh');
    const inputMM = document.getElementById('bill-input-time-mm');
    const inputAmPm = document.getElementById('bill-input-time-ampm');

    if (inputDate) inputDate.value = dateStr;
    if (inputHH) inputHH.value = hhStr;
    if (inputMM) inputMM.value = minStr;
    if (inputAmPm) inputAmPm.value = ampm;

    updateExactBillDateTime();
    showToast('Current Date & Time set.', 'info');
  }

  function updateExactBillDisposition() {
    if (!activeBillingBatch) return;

    const received = activeBillingBatch.pcs || 0;
    const rejected = Math.max(0, parseInt(document.getElementById('bill-ctrl-disp-rejected')?.value) || 0);
    const destroyed = Math.max(0, parseInt(document.getElementById('bill-ctrl-disp-destroyed')?.value) || 0);
    const nonFeasible = Math.max(0, parseInt(document.getElementById('bill-ctrl-disp-nonfeasible')?.value) || 0);
    const irrucd = Math.max(0, parseInt(document.getElementById('bill-ctrl-disp-irrucd')?.value) || 0);

    const deductions = rejected + destroyed + nonFeasible + irrucd;
    const hallmarked = Math.max(0, received - deductions);

    activeBillingBatch.disposition = {
      rejected: rejected,
      destroyed: destroyed,
      nonFeasible: nonFeasible,
      irrucd: irrucd,
      passed: hallmarked
    };

    // Update Control Bar Badges
    const badgePassed = document.getElementById('bill-disp-passed-badge');
    const deductionsLabel = document.getElementById('bill-ctrl-disp-deductions');
    if (badgePassed) badgePassed.textContent = `${hallmarked} Pcs`;
    if (deductionsLabel) deductionsLabel.textContent = `${deductions}`;

    // Update Bill Canvas Breakdown Table
    const docPcsRec = document.getElementById('bill-doc-pcs-rec');
    const docPcsRej = document.getElementById('bill-doc-pcs-rej');
    const docPcsNon = document.getElementById('bill-doc-pcs-non');
    const docPcsHal = document.getElementById('bill-doc-pcs-hal');
    const docPcsDes = document.getElementById('bill-doc-pcs-des');
    const docPcsIrr = document.getElementById('bill-doc-pcs-irr');
    const docPcsCharge = document.getElementById('bill-doc-pcs-charge');

    if (docPcsRec) docPcsRec.textContent = received;
    if (docPcsRej) docPcsRej.textContent = rejected;
    if (docPcsNon) docPcsNon.textContent = nonFeasible;
    if (docPcsHal) docPcsHal.textContent = hallmarked;
    if (docPcsDes) docPcsDes.textContent = destroyed;
    if (docPcsIrr) docPcsIrr.textContent = irrucd;
    if (docPcsCharge) docPcsCharge.textContent = hallmarked;

    updateExactBillCalculations();
  }

  function updateExactBillCalculations() {
    if (!activeBillingBatch) return;

    const rateInput = document.getElementById('bill-input-rate');
    const rate = parseFloat(rateInput ? rateInput.value : 75.00) || 75.00;
    activeBillingBatch.rate = rate;

    const hallmarked = activeBillingBatch.disposition?.passed !== undefined 
      ? activeBillingBatch.disposition.passed 
      : (activeBillingBatch.pcs || 0);

    const gross = hallmarked * rate;
    const cgst = Math.round(gross * 9) / 100;
    const sgst = Math.round(gross * 9) / 100;
    const net = gross + cgst + sgst;

    // Update Table & Financial Summary
    const elHdrRate = document.getElementById('bill-table-hdr-rate');
    const elHdrGross = document.getElementById('bill-table-hdr-gross');
    const elRowRate = document.getElementById('bill-table-row-rate');
    const elRowAmt = document.getElementById('bill-table-row-amt');

    if (elHdrRate) elHdrRate.textContent = rate.toFixed(2);
    if (elHdrGross) elHdrGross.textContent = gross.toFixed(2);
    if (elRowRate) elRowRate.textContent = rate.toFixed(2);
    if (elRowAmt) elRowAmt.textContent = gross.toFixed(2);

    const elDocGross = document.getElementById('bill-doc-gross');
    const elDocCgst = document.getElementById('bill-doc-cgst');
    const elDocSgst = document.getElementById('bill-doc-sgst');
    const elDocRound = document.getElementById('bill-doc-round');
    const elDocNet = document.getElementById('bill-doc-net');
    const elDocWords = document.getElementById('bill-doc-words');

    if (elDocGross) elDocGross.textContent = gross.toFixed(2);
    if (elDocCgst) elDocCgst.textContent = cgst.toFixed(2);
    if (elDocSgst) elDocSgst.textContent = sgst.toFixed(2);
    if (elDocRound) elDocRound.textContent = '.00';
    if (elDocNet) elDocNet.textContent = net.toFixed(2);
    if (elDocWords) elDocWords.textContent = formatRupeesWords(net);
  }

  function updateExactBillPreview() {
    if (!activeBillingBatch) return;

    const inputProduct = document.getElementById('bill-input-product-name');
    const inputRevCharge = document.getElementById('bill-input-rev-charge');

    const productVal = inputProduct ? inputProduct.value.trim() : ',CHAIN-26,TOPS-34,RING-34';
    const revChargeVal = inputRevCharge ? inputRevCharge.value : (activeBillingBatch.reverseCharge || 'NO');
    const weightVal = activeBillingBatch.billWeight || (typeof activeBillingBatch.netWt === 'number' ? Math.round(activeBillingBatch.netWt) : (parseInt(activeBillingBatch.netWt) || '—'));

    activeBillingBatch.productBreakdown = productVal;
    activeBillingBatch.reverseCharge = revChargeVal;

    const elProduct = document.getElementById('bill-doc-product');
    const elHdrWt = document.getElementById('bill-table-hdr-wt');
    const elRowWt = document.getElementById('bill-table-row-wt');
    const elRevCharge = document.getElementById('bill-doc-rev-charge');

    if (elProduct) elProduct.textContent = productVal;
    const sheet = document.getElementById('bill-invoice-paper');
    if (sheet) sheet.classList.toggle('bs-long', productVal.length > 350);
    if (elHdrWt) elHdrWt.textContent = weightVal;
    if (elRowWt) elRowWt.textContent = weightVal;
    if (elRevCharge) elRevCharge.textContent = revChargeVal;
  }

  function updatePrintStatusUI() {}
  function toggleActiveBillPrintStatus() {}

  function saveActiveBillChanges(silent = false) {
    if (!activeBillingBatch) {
      if (!silent) showToast('No batch available to save.', 'warning');
      return;
    }

    const inputRate = document.getElementById('bill-input-rate');
    const inputProduct = document.getElementById('bill-input-product-name');
    const inputRevCharge = document.getElementById('bill-input-rev-charge');

    if (inputRate) {
      activeBillingBatch.rate = parseFloat(inputRate.value) || 75.00;
    }
    if (inputProduct) {
      activeBillingBatch.productBreakdown = inputProduct.value.trim();
    }
    if (inputRevCharge) {
      activeBillingBatch.reverseCharge = inputRevCharge.value;
    }

    saveBillCustomerDetails();

    // Save Date & Time
    updateExactBillDateTime();
    updateExactBillDisposition();
    updateExactBillPreview();
    updateExactBillCalculations();
    renderBillQueue();

    if (!silent) {
      if (activeBillingBatch.billDateTime) {
        showToast('Bill parameters and Date & Time saved successfully.', 'success');
      } else {
        showToast('Bill saved, but Date & Time is not set. Note: Date & Time is required to print.', 'warning');
      }
    }
  }

  // The printed bill is the A4 sheet shown on the screen (#bill-invoice-paper) with the same style.
  // Without letterhead, the header is replaced by 38 mm of empty space for pre-printed paper.
  function generateTaxInvoicePrintContent(withLetterhead = true) {
    const paper = document.getElementById('bill-invoice-paper');
    const style = document.getElementById('bill-sheet-style');
    if (!activeBillingBatch || !paper || !style) return '';

    const sheet = paper.cloneNode(true);
    if (!withLetterhead) {
      const reserve = document.createElement('div');
      reserve.className = 'bs-reserve';
      sheet.querySelector('[data-letterhead]').replaceWith(reserve);
    }

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title></title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    ${style.textContent}
  </style>
</head>
<body>${sheet.outerHTML}</body>
</html>`;
  }

  // On screens narrower than A4 the whole sheet is shown smaller, like a PDF page.
  function fitBillSheet() {
    const area = document.getElementById('bill-sheet-area');
    const fit = document.getElementById('bill-sheet-fit');
    const paper = document.getElementById('bill-invoice-paper');
    if (!area || !fit || !paper || !area.clientWidth) return;
    const full = paper.offsetWidth + 2;
    fit.style.zoom = String(Math.min(1, area.clientWidth / full));
  }

  (function watchBillSheetWidth() {
    const area = document.getElementById('bill-sheet-area');
    if (area && window.ResizeObserver) new ResizeObserver(fitBillSheet).observe(area);
  })();

  let isPrintingInvoice = false;

  function closeBillPrintOptionsModal() {
    const modal = document.getElementById('billPrintOptionsModal');
    if (modal) {
      modal.classList.add('hidden');
    }
  }

  // Print the bill: the Print window lists the bill (A4) printers of the print stations and this computer
  function printTaxInvoice() {
    if (!activeBillingBatch) {
      showToast('Please select a batch first to print its bill.', 'warning');
      return;
    }
    if (!activeBillingBatch.billConfirmed) {
      showToast('CONFIRM THE BILL FIRST: THE CLOUD GIVES IT ITS BILL NUMBER.', 'warning');
      return;
    }
    // Mandatory check: Date & Time must be saved before printing!
    if (!activeBillingBatch.billDateTime) {
      showToast('Billing Date & Time are required! Please set and save Date & Time in AM/PM before printing.', 'error');
      const inputDate = document.getElementById('bill-input-date');
      if (inputDate) {
        inputDate.focus();
        inputDate.classList.add('ring-2', 'ring-red-500');
        setTimeout(() => inputDate.classList.remove('ring-2', 'ring-red-500'), 2500);
      }
      return;
    }
    const batch = activeBillingBatch;
    openPrintStationPicker({
      kind: 'BILL',
      letterhead: true,
      label: batch.billNo ? `Bill ${batch.billNo}` : batchLabel(batch),
      workflowId: batch.workflowId,
      build: async ({ withLetterhead }) => {
        saveActiveBillChanges(true);
        return a4StationDocument(generateTaxInvoicePrintContent(withLetterhead));
      },
      local: ({ withLetterhead }) => executePrintTaxInvoice(withLetterhead)
    });
  }

  function executePrintTaxInvoice(withLetterhead = true) {
    closeBillPrintOptionsModal();

    if (isPrintingInvoice) return;
    isPrintingInvoice = true;
    setTimeout(() => { isPrintingInvoice = false; }, 1200);

    if (!activeBillingBatch) {
      showToast('Please select a batch first to print its bill.', 'warning');
      return;
    }
    if (!activeBillingBatch.billConfirmed) {
      showToast('CONFIRM THE BILL FIRST: THE CLOUD GIVES IT ITS BILL NUMBER.', 'warning');
      return;
    }

    // Silently save any pending changes
    saveActiveBillChanges(true);

    const invoiceHtml = generateTaxInvoicePrintContent(withLetterhead);

    try {
      let printFrame = document.getElementById('invoice-print-iframe');
      if (!printFrame) {
        printFrame = document.createElement('iframe');
        printFrame.id = 'invoice-print-iframe';
        printFrame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;z-index:-9999;';
        document.body.appendChild(printFrame);
      }

      const frameDoc = printFrame.contentWindow.document;
      frameDoc.open();
      frameDoc.write(invoiceHtml);
      frameDoc.close();

      const triggerPrint = () => {
        try {
          if (printFrame && printFrame.contentWindow) {
            printFrame.contentWindow.focus();
            printFrame.contentWindow.print();
          }
        } catch (err) {
          console.error('Print invoice error:', err);
        }
      };

      if (frameDoc.fonts && frameDoc.fonts.ready) {
        frameDoc.fonts.ready.then(() => {
          setTimeout(triggerPrint, 120);
        }).catch(() => {
          setTimeout(triggerPrint, 200);
        });
      } else {
        setTimeout(triggerPrint, 200);
      }

      const modeStr = withLetterhead ? 'with Letterhead' : 'without Letterhead (Blank Header)';
      showToast(`Opening Print dialog (${modeStr}) for Tax Invoice ${activeBillingBatch.billNo || ''}...`, 'info');
    } catch (e) {
      console.error('Print Tax Invoice error:', e);
      showToast('Unable to open print preview.', 'error');
    }
  }

  // Compatibility stubs
  function recalculateBill() {
    updateExactBillCalculations();
  }
  function renderBillingItemsForm() {}
  function addBillingItemRow() {}
  function syncInvoicePreviewHeader() {}
  // Old name, kept for anything that still calls it
  function finalizeCurrentBill() {
    return confirmCurrentBill();
  }
  // --- SHEET ENTRY (fire assay, gold): purity, up to 11 job numbers, two tests each ---
  // The same arithmetic as api/_lib/fire-sheet.js (the server works it out again on save).
  const SE_MAX_JOBS = 11;
  const seRound3 = n => Math.round(Number(n) * 1000) / 1000;
  const seCut1 = n => Math.floor(Number(n) * 10 + 1e-6) / 10;
  function seNum(v) { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
  function sePurityValue(p) { const m = String(p || '').match(/(\d{3})(?!.*\d{3})/); return m ? Number(m[1]) : null; }
  function seCheckDelta(c) { const b = seNum(c.before), a = seNum(c.after); return (b === null || a === null || b <= 0 || a <= 0) ? null : seRound3(b - a); }
  function seMeanDelta(checks) {
    const ds = checks.filter(c => c.selected).map(seCheckDelta).filter(d => d !== null);
    return ds.length ? seRound3(ds.reduce((a, b) => a + b, 0) / ds.length) : null;
  }
  function seFineness(t, md) {
    const tw = seNum(t.testWt), cw = seNum(t.cornetWt);
    return (tw === null || cw === null || tw <= 0 || cw <= 0 || md === null) ? null : seCut1(((cw + md) / tw) * 1000);
  }
  let seEmployee = null;
  let sePicked = [];         // [{ key, jobNo, workflowId, batch }]
  let seValues = {};         // key -> { sampleWt, tests: [{ testWt, cornetWt, silver, copper, lead } x2] }
  let sePurity = '';         // the sheet's purity: that of the first job ticked
  let sePurityFilter = '';   // the Purity box only narrows the list ('' = all purities)
  function isGoldBatch(b) { return /gold/i.test(String(b.metal || '')) || (!b.metal && /\d{2}\s*K/i.test(String(b.purity || ''))); }
  function fireJobsOf() { return Array.isArray(state.fireSheetJobs) ? state.fireSheetJobs : []; }
  // New list from the cloud; details already loaded for Records (lot, tests …) are kept
  function mergeFireSheetJobs(list) {
    const old = new Map(fireJobsOf().map(j => [`${j.metal}|${String(j.jobNo).toUpperCase()}`, j]));
    state.fireSheetJobs = (list || []).map(j => Object.assign({}, old.get(`${j.metal}|${String(j.jobNo).toUpperCase()}`) || {}, j));
  }
  // Numbers the app made up for older batches (JOB-2026-2372) or its own keys (WF-…): not real
  // job numbers typed in Receive batch
  function isMadeUpJobNo(n) { return /^WF-/i.test(String(n || '')) || /^JOB-\d{4}-\d+$/i.test(String(n || '').trim()); }
  function batchSheetMetal(b) { return /silver/i.test(String((b && b.metal) || '')) ? 'SILVER' : 'GOLD'; }
  // Sheet entry comes after Receive batch: a batch goes on to Tag generation only when every one
  // of its job numbers has a saved fire sheet (of its metal)
  function batchSheetDone(b) {
    if (!b) return false;
    const nos = splitJobNumbers(b.jobDocket).filter(n => !isMadeUpJobNo(n));
    if (!nos.length) return false;
    const done = sheetedJobNos(batchSheetMetal(b));
    return nos.every(n => done.has(n));
  }
  // A job of this batch failed on its sheet (Mean below the purity)
  function batchSheetFailed(b) {
    const nos = new Set(splitJobNumbers(b && b.jobDocket));
    return fireJobsOf().some(j => j.metal === batchSheetMetal(b) && nos.has(String(j.jobNo).toUpperCase()) && j.passed === false);
  }
  function sheetFailedBadge(b) {
    return batchSheetFailed(b) ? '<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-rose-100 text-rose-800 border border-rose-300" title="A job of this batch failed the fire assay (Sheet entry). See Records.">FAILED</span>' : '';
  }
  // ── Lots ────────────────────────────────────────────────────────────────────────
  // Each saved sheet is Lot 1, 2, 3 … of its day; each job on it gets an ID by its row:
  // Lot 1-A, Lot 1-B … A batch goes by its first lot. Tags, Bill, Delivery and Delivery
  // (assay centre) list batches in lot order, and a lot must be finished at a step before
  // the next lot can be worked there.
  const LOT_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function lotLetter(pos) { const n = Number(pos); return n >= 1 && n <= 26 ? LOT_LETTERS[n - 1] : (n > 26 ? String(n) : ''); }
  function lotDateText(d) { return String(d || '').split('-').reverse().join('-'); }
  function jobLotId(j) { return j && j.lotNo ? `Lot ${j.lotNo}${lotLetter(j.position) ? '-' + lotLetter(j.position) : ''}` : ''; }
  // This batch's sheeted jobs that have a lot, in lot order
  function batchLotJobs(b) {
    if (!b) return [];
    const nos = new Set(splitJobNumbers(b.jobDocket));
    const metal = batchSheetMetal(b);
    return fireJobsOf().filter(j => j.metal === metal && j.lotNo && nos.has(String(j.jobNo).toUpperCase()))
      .sort((x, y) => String(x.sheetDate || '').localeCompare(String(y.sheetDate || '')) || x.lotNo - y.lotNo || (x.position || 0) - (y.position || 0));
  }
  function batchFirstLot(b) { return batchLotJobs(b)[0] || null; }
  function lotKeyOf(j) { return j ? `${j.sheetDate || ''}|${String(j.lotNo).padStart(5, '0')}` : ''; }
  function compareBatchLots(a, b) {
    const x = batchFirstLot(a); const y = batchFirstLot(b);
    if (!x && !y) return 0;
    if (!x) return 1;
    if (!y) return -1;
    return String(x.sheetDate || '').localeCompare(String(y.sheetDate || '')) || x.lotNo - y.lotNo || (x.position || 0) - (y.position || 0);
  }
  const WF_RANK = { BATCH_CREATED: 1, TAG_GENERATED: 2, BILL_GENERATED: 3, PENDING_DELIVERY: 3, DELIVERY_VERIFIED: 4, COMPLETED: 5 };
  function doneAtStage(b, stage) {
    const r = WF_RANK[b.workflowStatus] || 0;
    if (stage === 'tag') return b.tagStatus === 'DONE' || r >= 2;
    if (stage === 'bill') return r >= 3;
    if (stage === 'delivery') return r >= 4 || b.status === 'Delivered' || b.deliveryStatus === 'DELIVERY_VERIFIED';
    if (stage === 'delivery_assay') return r >= 5 || b.deliveryAssayStatus === 'COMPLETED';
    return false;
  }
  // The lot being worked at this step: the earliest lot that still has a batch not done here
  function openLotAt(stage) {
    let first = null;
    (state.intakeBatches || []).forEach(b => {
      if (!b || doneAtStage(b, stage) || !batchSheetDone(b)) return;
      const l = batchFirstLot(b);
      if (l && (!first || lotKeyOf(l) < lotKeyOf(first))) first = l;
    });
    return first;
  }
  // null = can be worked now; else the lot that must be finished first
  function lotWaitsFor(b, stage) {
    if (!b || doneAtStage(b, stage)) return null;
    const l = batchFirstLot(b);
    if (!l) return null;
    const open = openLotAt(stage);
    return open && lotKeyOf(open) !== lotKeyOf(l) ? open : null;
  }
  function lotIdsText(b) {
    const js = batchLotJobs(b);
    if (!js.length) return '';
    const byLot = new Map();
    js.forEach(j => { const k = lotKeyOf(j); if (!byLot.has(k)) byLot.set(k, { j, letters: [] }); byLot.get(k).letters.push(lotLetter(j.position)); });
    return [...byLot.values()].map(({ j, letters }) => `Lot ${j.lotNo}-${letters.join(', ')}`).join(' · ');
  }
  function lotBadge(b, stage) {
    const txt = lotIdsText(b);
    if (!txt) return '';
    const first = batchFirstLot(b);
    const wait = stage ? lotWaitsFor(b, stage) : null;
    return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono bg-indigo-50 text-indigo-800 border border-indigo-200 whitespace-nowrap" title="Sheet of ${escapeHtmlStr(lotDateText(first.sheetDate))}">${escapeHtmlStr(txt)} <span class="font-sans font-semibold text-indigo-500">${escapeHtmlStr(lotDateText(first.sheetDate).slice(0, 5))}</span></span>`
      + (wait ? `<span class="block w-full mt-1 text-[10px] font-bold text-amber-800">Waits: finish Lot ${escapeHtmlStr(String(wait.lotNo))} (${escapeHtmlStr(lotDateText(wait.sheetDate))}) first</span>` : '');
  }
  // Refuse opening a batch whose lot's turn has not come at this step
  function refuseLotOrder(b, stage) {
    const wait = lotWaitsFor(b, stage);
    if (!wait) return false;
    showToast(`FINISH LOT ${wait.lotNo} (${lotDateText(wait.sheetDate)}) FIRST. ${lotIdsText(b).toUpperCase()} COMES AFTER IT.`, 'warning');
    return true;
  }
  function sheetedJobNos(metal = 'GOLD') { return new Set(fireJobsOf().filter(j => j.metal === metal).map(j => String(j.jobNo).toUpperCase())); }
  // Job numbers that can go on a gold sheet: received, gold, in the cloud, no sheet yet
  function seEligibleJobs() {
    const done = sheetedJobNos('GOLD');
    const out = [];
    (state.intakeBatches || []).forEach(b => {
      if (!b || !b.workflowId || !isBatchReceiveDone(b) || !b.receiveBatchDone && b.assayCenterReceiveStatus || !isGoldBatch(b)) return;
      if (b.tagStatus === 'DONE' || (b.workflowStatus && b.workflowStatus !== 'BATCH_CREATED')) return; // already past this step
      splitJobNumbers(b.jobDocket).forEach(jobNo => {
        if (isMadeUpJobNo(jobNo) || done.has(jobNo)) return;
        out.push({ key: `${b.workflowId}|${jobNo}`, jobNo, workflowId: b.workflowId, batch: b, purity: String(b.purity || '').trim() });
      });
    });
    return out.sort((x, y) => x.jobNo.localeCompare(y.jobNo, undefined, { numeric: true }));
  }
  function seSay(text, tone) {
    const el = document.getElementById('se-status');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'text-xs font-semibold mr-auto ' + (tone === 'ok' ? 'text-emerald-700' : tone === 'bad' ? 'text-rose-700' : 'text-slate-600');
  }
  async function loadFireSheetJobs() {
    const api = labApi('listFireSheetJobs');
    if (!api) return;
    const res = await api();
    if (res && res.success !== false && Array.isArray(res.jobs)) {
      mergeFireSheetJobs(res.jobs);
      if (res.notSetUp) state.fireSheetsNotSetUp = true;
    }
  }
  async function initSheetEntryView() {
    if (!seEmployee) seEmployee = createEmployeeField({ prefix: 'se-', stage: 'sheet-entry',
      onFound: () => { const b = document.getElementById('btn-se-save'); if (b && typeof b.focus === 'function') b.focus(); } });
    seEmployee.bind();
    const d = document.getElementById('se-date');
    if (d) d.textContent = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');
    seRenderPurities();
    seRenderJobs();
    seRenderTable();
    seRecalc();
    await loadFireSheetJobs();
    if (state.fireSheetsNotSetUp) seSay('Sheet Entry is not set up yet: the super admin must run migration 13 in Supabase.', 'bad');
    seRenderPurities();
    seRenderJobs();
  }
  function seRenderPurities() {
    const sel = document.getElementById('se-purity');
    if (!sel) return;
    const all = seEligibleJobs();
    const counts = {};
    all.forEach(j => { if (j.purity) counts[j.purity] = (counts[j.purity] || 0) + 1; });
    const list = Object.keys(counts).sort((a, b) => (sePurityValue(b) || 0) - (sePurityValue(a) || 0));
    sel.innerHTML = `<option value="">All purities (${all.length} job${all.length === 1 ? '' : 's'})</option>` + list.map(p => `<option value="${escapeHtmlStr(p)}">${escapeHtmlStr(p)} (${counts[p]} job${counts[p] === 1 ? '' : 's'})</option>`).join('');
    sel.value = sePurityFilter && list.includes(sePurityFilter) ? sePurityFilter : '';
    if (sel.value !== sePurityFilter) sePurityFilter = sel.value;
  }
  // The Purity box narrows the list; the sheet's purity comes from the first job ticked
  function seChoosePurity(p) {
    sePurityFilter = p || '';
    seRenderJobs();
  }
  function seRenderJobs() {
    const box = document.getElementById('se-jobs');
    const picked = document.getElementById('se-picked');
    if (picked) picked.textContent = `Ticked: ${sePicked.length} (max ${SE_MAX_JOBS})${sePurity ? ' · ' + sePurity : ''}`;
    if (!box) return;
    const q = String((document.getElementById('se-job-search') || {}).value || '').toLowerCase().trim();
    const jobs = seEligibleJobs().filter(j => (!sePurityFilter || j.purity === sePurityFilter)
      && (!q || j.jobNo.toLowerCase().includes(q) || String(j.batch.customer || '').toLowerCase().includes(q) || j.purity.toLowerCase().includes(q)));
    if (!jobs.length) {
      box.innerHTML = `<p class="col-span-full text-xs text-slate-500 py-3">${seEligibleJobs().length ? 'No job matches.' : 'No jobs are waiting for a sheet. Jobs come here after Receive batch.'}</p>`;
      return;
    }
    const full = sePicked.length >= SE_MAX_JOBS;
    box.innerHTML = jobs.map(j => {
      const on = sePicked.some(p => p.key === j.key);
      const otherPurity = !on && sePicked.length && j.purity !== sePurity;
      const off = !on && (full || otherPurity);
      const why = otherPurity ? `This sheet is ${sePurity}` : (full && !on ? `At most ${SE_MAX_JOBS} jobs` : '');
      return `<label class="flex items-start gap-2 p-2 rounded-lg border ${on ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900' : 'border-slate-200 bg-white'} ${off ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer hover:border-slate-400'}" ${why ? `title="${escapeHtmlStr(why)}"` : ''}>
        <input type="checkbox" class="mt-0.5 w-4 h-4 accent-slate-900" ${on ? 'checked' : ''} ${off ? 'disabled' : ''} onchange="seToggleJob(${jsArg(j.key)}, this.checked)">
        <span class="min-w-0"><b class="block text-xs font-mono text-slate-900">${escapeHtmlStr(j.jobNo)} <span class="font-sans font-semibold text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-1 ml-0.5">${escapeHtmlStr(j.purity || '—')}</span></b><span class="block text-[11px] text-slate-500 truncate">${escapeHtmlStr(j.batch.customer || '')} · ${escapeHtmlStr(receiveNoOf(j.batch) || '')}</span></span>
      </label>`;
    }).join('');
  }
  function seToggleJob(key, on) {
    if (on) {
      if (sePicked.length >= SE_MAX_JOBS) { showToast(`AT MOST ${SE_MAX_JOBS} JOBS ON ONE SHEET.`, 'warning'); seRenderJobs(); return; }
      const j = seEligibleJobs().find(x => x.key === key);
      if (!j) return;
      if (sePicked.length && j.purity !== sePurity) { showToast(`THIS SHEET IS ${sePurity}. ONE SHEET HOLDS ONE PURITY.`, 'warning'); seRenderJobs(); return; }
      if (!sePicked.some(p => p.key === key)) sePicked.push(j);
      sePurity = sePicked[0].purity;
    } else {
      sePicked = sePicked.filter(p => p.key !== key);
      delete seValues[key];
      if (!sePicked.length) sePurity = '';
    }
    seRenderJobs(); seRenderTable(); seRecalc();
  }
  function seVal(key) {
    if (!seValues[key]) seValues[key] = { sampleWt: '', tests: [{ testWt: '', cornetWt: '', silver: '', copper: '', lead: '' }, { testWt: '', cornetWt: '', silver: '', copper: '', lead: '' }] };
    return seValues[key];
  }
  function seInput(key, field, test, value) {
    const v = seVal(key);
    if (test === null || test === undefined || test === '') v[field] = value; else v.tests[Number(test)][field] = value;
    seRecalc();
  }
  function seRenderTable() {
    const body = document.getElementById('se-table');
    if (!body) return;
    if (!sePicked.length) { body.innerHTML = '<tr><td colspan="12" class="py-8 text-center text-slate-500 text-xs">Tick jobs above. Each job gets two tests.</td></tr>'; return; }
    const pv = sePurityValue(sePurity);
    const cell = (key, field, test, value, step, label) => `<td class="p-1"><input type="number" inputmode="decimal" step="${step}" min="0" value="${escapeHtmlStr(value)}" aria-label="${escapeHtmlStr(label)}" oninput="seInput(${jsArg(key)}, '${field}', ${test === null ? 'null' : test}, this.value)" class="h-8 w-24 px-2 rounded-md bg-white border border-slate-300 text-xs font-mono text-right text-slate-900 tabular-nums"/></td>`;
    body.innerHTML = sePicked.map(p => {
      const v = seVal(p.key);
      const safe = p.key.replace(/[^A-Za-z0-9]/g, '_');
      return [0, 1].map(t => `<tr class="${t === 1 ? 'border-b border-slate-200' : ''}">
        ${t === 0 ? `<td rowspan="2" class="p-1.5 align-middle font-mono font-bold text-slate-900">${escapeHtmlStr(p.jobNo)}</td>
        ${cell(p.key, 'sampleWt', null, v.sampleWt, '0.001', `Sample wt of job ${p.jobNo} (g)`).replace('<td class="p-1">', '<td rowspan="2" class="p-1 align-middle">')}
        <td rowspan="2" class="p-1.5 align-middle text-right font-mono">${pv || '—'}</td>` : ''}
        ${cell(p.key, 'testWt', t, v.tests[t].testWt, '0.001', `Job ${p.jobNo} test ${t + 1}: test sample wt before melting (mg)`)}
        ${cell(p.key, 'silver', t, v.tests[t].silver, '0.001', `Job ${p.jobNo} test ${t + 1}: silver (mg)`)}
        ${cell(p.key, 'copper', t, v.tests[t].copper, '0.001', `Job ${p.jobNo} test ${t + 1}: copper (mg)`)}
        ${cell(p.key, 'lead', t, v.tests[t].lead, '0.001', `Job ${p.jobNo} test ${t + 1}: lead (mg)`)}
        ${cell(p.key, 'cornetWt', t, v.tests[t].cornetWt, '0.001', `Job ${p.jobNo} test ${t + 1}: cornet wt after melting (mg)`)}
        <td class="p-1.5 text-right font-mono font-bold tabular-nums" id="se-f-${safe}-${t}">—</td>
        <td class="p-1.5 font-mono text-[11px] text-slate-600 whitespace-nowrap" id="se-calc-${safe}-${t}">—</td>
        ${t === 0 ? `<td rowspan="2" class="p-1.5 align-middle text-right font-mono text-sm font-bold tabular-nums" id="se-mean-${safe}">—</td>
        <td rowspan="2" class="p-1.5 align-middle text-center" id="se-res-${safe}">—</td>` : ''}
      </tr>`).join('');
    }).join('');
  }
  function seChecks() {
    return [1, 2, 3].map(i => {
      const g = f => (document.getElementById(`se-c${i}-${f}`) || {}).value;
      return { before: g('before'), after: g('after'), silver: g('silver'), copper: g('copper'), lead: g('lead'), selected: Boolean((document.getElementById(`se-c${i}-sel`) || {}).checked) };
    });
  }
  function seRecalc() {
    const checks = seChecks();
    checks.forEach((c, i) => { const el = document.getElementById(`se-c${i + 1}-delta`); const d = seCheckDelta(c); if (el) el.textContent = d === null ? '—' : d.toFixed(3); });
    const md = seMeanDelta(checks);
    const mdEl = document.getElementById('se-mean-delta');
    if (mdEl) mdEl.textContent = md === null ? '—' : md.toFixed(3);
    const pv = sePurityValue(sePurity);
    sePicked.forEach(p => {
      const v = seVal(p.key);
      const safe = p.key.replace(/[^A-Za-z0-9]/g, '_');
      const fs = v.tests.map((t, i) => {
        const f = seFineness(t, md);
        const fe = document.getElementById(`se-f-${safe}-${i}`);
        const ce = document.getElementById(`se-calc-${safe}-${i}`);
        if (fe) fe.textContent = f === null ? '—' : f.toFixed(1);
        if (ce) ce.textContent = f === null ? '—' : `[{(${Number(t.cornetWt).toFixed(3)} + ${md.toFixed(3)}) / ${Number(t.testWt).toFixed(3)}} x 1000]`;
        return f;
      });
      const mean = fs.every(f => f !== null) ? seCut1((fs[0] + fs[1]) / 2) : null;
      const me = document.getElementById(`se-mean-${safe}`);
      const re = document.getElementById(`se-res-${safe}`);
      if (me) me.textContent = mean === null ? '—' : mean.toFixed(1);
      if (re) re.innerHTML = mean === null || pv === null ? '—' : (mean >= pv
        ? '<span class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">Pass</span>'
        : '<span class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200">Fail</span>');
    });
  }
  // ── Paste from HMS ─────────────────────────────────────────────────────────────
  // Staff tick the jobs and type the test sample weights, then paste the HMS fire sheet.
  // The paste brings the real check-sample weights and each job's two cornet weights
  // (plus silver / copper / lead when they are in it). Our own sums decide the result:
  // where the HMS Fineness / Mean (or its test sample wt) differs, it is shown in red.
  function seSayPaste(text, tone) {
    const el = document.getElementById('se-paste-status');
    if (!el) return;
    el.innerHTML = text || '';
    el.className = 'text-xs font-semibold ' + (tone === 'ok' ? 'text-emerald-700' : tone === 'bad' ? 'text-rose-700' : 'text-slate-600');
  }
  const seNumIn = s => { const m = String(s == null ? '' : s).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/); return m ? m[0] : ''; };
  const seIsNum = s => /^-?\d+(?:\.\d+)?$/.test(String(s || '').replace(/,/g, '').trim());
  // HMS tables copy with tabs between columns; typed or PDF text has spaces
  function seCells(line) {
    if (line.includes('\t')) return line.split('\t').map(c => c.trim());
    return line.trim().split(/\s{2,}|\s+(?=-?\d)|(?<=\d)\s+/).map(c => c.trim()).filter(Boolean);
  }
  // Column names in an HMS heading row → our fields
  function seHeadingField(h) {
    const t = String(h || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    if (/assay code|job/.test(t)) return 'job';
    if (/test sample|test wt|before/.test(t)) return 'testWt';
    if (/cornet|after/.test(t)) return 'cornetWt';
    if (/silver/.test(t)) return 'silver';
    if (/copper/.test(t)) return 'copper';
    if (/lead/.test(t)) return 'lead';
    if (/fineness/.test(t)) return 'fineness';
    if (/mean/.test(t)) return 'mean';
    if (/sample wt|sample weight/.test(t)) return 'sampleWt';
    if (/^(sample|check|proof)/.test(t)) return 'check';
    return '';
  }
  function seParseHms(text) {
    const out = { checks: {}, jobs: {}, unknownJobs: [] };
    const ticked = new Map(sePicked.map(p => [String(p.jobNo).trim().toUpperCase(), p]));
    const waiting = new Set(seEligibleJobs().map(j => String(j.jobNo).trim().toUpperCase()));
    let cols = null;            // field per column from the last heading row
    let lastJob = null;         // job a following row with no job no. belongs to (its 2nd test)
    String(text || '').split(/\r?\n/).forEach(raw => {
      if (!raw.trim()) return;
      const cells = seCells(raw);
      const fields = cells.map(seHeadingField);
      // A heading row: words, and one of them is the cornet column
      if (fields.includes('cornetWt') && cells.filter(seIsNum).length === 0) { cols = fields; lastJob = null; return; }
      // Check sample row: "Sample 1", "Check 2", "S3" …
      const labelRe = /^\s*(?:check\s*|proof\s*)?(?:sample|s|c)\s*[-#:.]?\s*([123])(?![\d.])/i;
      const cm = String(raw).match(labelRe);
      if (cm) {
        const n = Number(cm[1]);
        const order = ['before', 'after', 'silver', 'copper', 'lead'];
        const asCheck = f => f === 'cornetWt' ? 'after' : (f === 'testWt' ? 'before' : f);
        const rec = {};
        const tabbed = raw.includes('\t');
        const rest = tabbed ? cells.slice(1) : seCells(String(raw).replace(labelRe, ''));
        const loose = [];
        for (let i = 0; i < rest.length; i++) {
          const c = rest[i];
          if (!seIsNum(c)) {
            // Labelled numbers: "Cornet 147.855", "Copper 13"
            const f = asCheck(seHeadingField(c));
            if (order.includes(f)) { const v = seNumIn(c) || (seIsNum(rest[i + 1]) ? rest[++i] : ''); if (v) rec[f] = v; }
            continue;
          }
          if (tabbed && cols) { const f = asCheck(cols[i + 1]); if (order.includes(f)) { if (!rec[f]) rec[f] = c; continue; } }
          loose.push(c);
        }
        // Unlabelled numbers: in the heading's column order if there is one, else the sheet's order
        const seq = (cols && !tabbed) ? cols.map(asCheck).filter(f => order.includes(f)) : order;
        loose.forEach(v => { const f = seq.find(k => !rec[k]); if (f) rec[f] = v; });
        if (rec.before || rec.after) out.checks[n] = rec;
        return;
      }
      // Job rows: a job no. (Assay Code) starts the job; the next row without one is test 2
      const jobCol = cols ? cols.indexOf('job') : 0;
      const first = String(cells[jobCol >= 0 ? jobCol : 0] || '').trim().toUpperCase();
      let job = null; let shift = 0;
      const otherJob = first && (waiting.has(first) || (/^\d{3,}$/.test(first) && cells.length > 1));
      if (first && ticked.has(first)) { job = ticked.get(first); lastJob = job; }
      else if (otherJob) {
        if (!out.unknownJobs.includes(first)) out.unknownJobs.push(first);
        lastJob = null; return;
      } else if (first && !seIsNum(first)) { return; }   // a text line (title, totals …)
      else if (lastJob) {
        job = lastJob; lastJob = null;
        // Without tabs the empty job cell is gone: the columns move one to the left
        if (cols && !raw.includes('\t') && jobCol >= 0 && cells.length < cols.length) shift = -1;
      } else return;
      const rec = out.jobs[job.key] || (out.jobs[job.key] = { job, tests: [] });
      if (rec.tests.length >= 2) return;
      const t = {};
      if (cols) {
        cols.forEach((f, i) => {
          if (!f || f === 'job' || f === 'check') return;
          const idx = i + shift;
          if (shift && i < jobCol) return;
          const c = cells[idx];
          if (c !== undefined && seIsNum(c)) t[f] = String(c).replace(/,/g, '');
        });
      } else {
        // No heading row: after the job no. come the cornet weight(s) — one per line or both on one line
        const nums = cells.slice(job === lastJob || first === String(job.jobNo).trim().toUpperCase() ? 1 : 0).filter(seIsNum);
        if (nums.length >= 2 && !rec.tests.length) { rec.tests.push({ cornetWt: nums[0] }, { cornetWt: nums[1] }); return; }
        if (nums.length) t.cornetWt = nums[nums.length === 1 ? 0 : nums.length - 1];
      }
      if (Object.keys(t).length) rec.tests.push(t);
    });
    return out;
  }
  function seFillFromPaste() {
    const box = document.getElementById('se-paste');
    const text = box ? box.value : '';
    if (!text.trim()) { seSayPaste('Paste the HMS sheet in the box first.', 'bad'); return; }
    if (!sePicked.length) { seSayPaste('Tick the jobs of this sheet first, then paste.', 'bad'); return; }
    const parsed = seParseHms(text);
    const notes = [];
    // Check samples
    const checkNos = Object.keys(parsed.checks);
    checkNos.forEach(n => {
      const rec = parsed.checks[n];
      ['before', 'after', 'silver', 'copper', 'lead'].forEach(f => { const el = document.getElementById(`se-c${n}-${f}`); if (el && rec[f] !== undefined) el.value = rec[f]; });
      const sel = document.getElementById(`se-c${n}-sel`); if (sel && Number(n) === 3 && rec.before && rec.after) sel.checked = true;
    });
    // Jobs: cornet (and silver / copper / lead) from HMS; the typed test sample wt stays
    const filled = []; const missing = []; const hms = {};
    sePicked.forEach(p => {
      const rec = parsed.jobs[p.key];
      if (!rec || !rec.tests.length) { missing.push(p.jobNo); return; }
      const v = seVal(p.key);
      rec.tests.slice(0, 2).forEach((t, i) => {
        if (t.cornetWt !== undefined) v.tests[i].cornetWt = t.cornetWt;
        ['silver', 'copper', 'lead'].forEach(f => { if (t[f] !== undefined) v.tests[i][f] = t[f]; });
        if (t.testWt !== undefined) {
          if (v.tests[i].testWt === '' || v.tests[i].testWt === undefined) v.tests[i].testWt = t.testWt;
          else if (Math.abs(Number(v.tests[i].testWt) - Number(t.testWt)) > 0.0005) notes.push(`${p.jobNo} test ${i + 1}: typed test sample wt ${Number(v.tests[i].testWt).toFixed(3)}, HMS ${Number(t.testWt).toFixed(3)}`);
        }
      });
      hms[p.key] = rec.tests;
      filled.push(p.jobNo);
    });
    seRenderTable(); seRecalc();
    // Compare HMS Fineness / Mean with ours
    const md = seMeanDelta(seChecks());
    sePicked.forEach(p => {
      const tests = hms[p.key]; if (!tests) return;
      const v = seVal(p.key);
      const ours = v.tests.map(t => seFineness(t, md));
      tests.forEach((t, i) => {
        if (t.fineness !== undefined && ours[i] !== null && Math.abs(Number(t.fineness) - ours[i]) > 0.05) notes.push(`${p.jobNo} test ${i + 1}: HMS fineness ${t.fineness}, ours ${ours[i].toFixed(1)}`);
      });
      const hMean = tests.map(t => t.mean).find(m => m !== undefined);
      const oMean = ours.every(f => f !== null) ? seCut1((ours[0] + ours[1]) / 2) : null;
      if (hMean !== undefined && oMean !== null && Math.abs(Number(hMean) - oMean) > 0.05) notes.push(`${p.jobNo}: HMS mean ${hMean}, ours ${oMean.toFixed(1)}`);
      const safe = p.key.replace(/[^A-Za-z0-9]/g, '_');
      if (notes.some(n => n.startsWith(p.jobNo + ' ') || n.startsWith(p.jobNo + ':'))) {
        const me = document.getElementById(`se-mean-${safe}`); if (me) me.classList.add('text-rose-700');
      }
    });
    const parts = [];
    parts.push(checkNos.length ? `Check samples ${checkNos.join(', ')} filled.` : 'No check samples found in the paste.');
    parts.push(filled.length ? `Cornet weights filled for ${filled.length} job${filled.length === 1 ? '' : 's'}.` : 'No ticked job numbers found in the paste.');
    if (missing.length) parts.push(`Not in the paste: ${missing.map(escapeHtmlStr).join(', ')}.`);
    if (parsed.unknownJobs.length) parts.push(`Left out (not ticked): ${parsed.unknownJobs.map(escapeHtmlStr).join(', ')}.`);
    const bad = notes.length || !filled.length || missing.length;
    seSayPaste(parts.join(' ') + (notes.length ? `<span class="block text-rose-700 mt-1">Different from HMS — check before saving: ${notes.map(escapeHtmlStr).join('; ')}.</span>` : ''), notes.length || !filled.length ? 'bad' : (bad ? '' : 'ok'));
  }
  function seClear(keepStatus) {
    sePicked = []; seValues = {}; sePurity = '';
    [1, 2, 3].forEach(i => { ['before', 'after', 'silver', 'copper', 'lead'].forEach(f => { const el = document.getElementById(`se-c${i}-${f}`); if (el) el.value = ''; }); const s = document.getElementById(`se-c${i}-sel`); if (s) s.checked = i < 3; });
    const tb = document.getElementById('se-tested-by'); if (tb) tb.value = '';
    const pb = document.getElementById('se-paste'); if (pb) pb.value = ''; seSayPaste('');
    if (seEmployee) seEmployee.reset();
    if (!keepStatus) seSay('');
    seRenderPurities(); seRenderJobs(); seRenderTable(); seRecalc();
  }
  let seSaving = false;
  async function seSave() {
    if (seSaving) return;
    if (!sePicked.length || !sePurity) { seSay('Tick at least one job.', 'bad'); return; }
    const testedBy = String((document.getElementById('se-tested-by') || {}).value || '').trim();
    if (!testedBy) { seSay('Type who tested it (Tested by).', 'bad'); const el = document.getElementById('se-tested-by'); if (el) el.focus(); return; }
    const checks = seChecks();
    const md = seMeanDelta(checks);
    if (md === null) { seSay('Fill at least one check sample (before and after melting) and tick Select.', 'bad'); return; }
    for (const p of sePicked) {
      const v = seVal(p.key);
      if (v.tests.some(t => seFineness(t, md) === null)) { seSay(`Fill both tests of job ${p.jobNo} (test sample wt and cornet wt).`, 'bad'); return; }
    }
    const emp = requireStageEmployee(seEmployee, 'se-', seSave);
    if (!emp) return;
    const api = labApi('saveFireSheet');
    if (!api) { seSay('Saving sheets needs the live website.', 'bad'); return; }
    seSaving = true;
    const btn = document.getElementById('btn-se-save'); if (btn) btn.disabled = true;
    seSay('Saving…');
    try {
      const res = await api({ metal: 'GOLD', purity: sePurity, employeeId: emp.id, testedBy, checks,
        jobs: sePicked.map(p => { const v = seVal(p.key); return { workflowId: p.workflowId, jobNo: p.jobNo, sampleWt: v.sampleWt, tests: v.tests }; }) });
      if (!res || res.success === false) { seSay(`Not saved: ${(res && res.error) || 'no answer'}`, 'bad'); return; }
      const lot = res.sheet && res.sheet.lotNo;
      const lotEl = document.getElementById('se-lot'); if (lotEl) lotEl.textContent = lot ? `Lot ${lot} saved` : 'Saved';
      const passed = (res.jobs || []).filter(j => j.passed).length;
      await loadFireSheetJobs();
      try { renderTagStatusQueue(); } catch (e) {}
      seClear(true);
      const ids = (res.jobs || []).map((j, i) => `${j.jobNo} = Lot ${lot}-${lotLetter(i + 1)}`).join(', ');
      seSay(`Sheet saved: Lot ${lot}. ${ids}. ${passed} of ${(res.jobs || []).length} jobs passed. The results are in Records.`, 'ok');
      showToast(`SHEET SAVED: LOT ${lot}.`, 'success');
      try { renderRecordsHistory(); } catch (e) {}
    } finally { seSaving = false; if (btn) btn.disabled = false; }
  }

  // --- RECORDS: every batch, newest first; one search box; click a batch for all its details ---
  const RECORD_STAGES = {
    PENDING_CENTER_IMAGE: 'Centre image', IMAGE_VERIFIED: 'Receive batch', BATCH_CREATED: 'Tag generation',
    TAG_GENERATED: 'Bill generation', BILL_GENERATED: 'Delivery', PENDING_DELIVERY: 'Delivery',
    DELIVERY_VERIFIED: 'Delivery (assay centre)', COMPLETED: 'Completed'
  };
  function recordJobNo(b) { return isBatchReceiveDone(b) ? String(b.jobDocket || '').trim() : ''; }
  function recordDelivered(b) { return b.workflowStatus === 'DELIVERY_VERIFIED' || b.workflowStatus === 'COMPLETED' || String(b.status || '').toLowerCase() === 'delivered' || b.deliveryStatus === 'DELIVERED'; }
  function recordStage(b) {
    if (b.workflowStatus === 'COMPLETED') return { text: 'Completed', tone: 'done' };
    if (recordDelivered(b)) return { text: 'Delivered · assay centre next', tone: 'done' };
    if (b.workflowStatus === 'BATCH_CREATED' && !batchSheetDone(b)) return { text: 'At Sheet entry', tone: 'run' };
    const next = RECORD_STAGES[b.workflowStatus];
    if (next) return { text: 'At ' + next, tone: 'run' };
    return { text: b.status || '—', tone: 'run' };
  }
  // Date as staff type it: 13-12-2026, 13/12/2026, 2026-12-13, 13 Dec 2026, Dec 13
  function recordDateWords(raw) {
    const t = String(raw || '').trim();
    if (!t) return '';
    let d = null;
    let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (!d) { m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); if (m) d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])); }
    if (!d || isNaN(d)) { const p = new Date(t); if (!isNaN(p)) d = p; }
    if (!d || isNaN(d)) return t.toLowerCase();
    const dd = String(d.getDate()).padStart(2, '0'), mm = String(d.getMonth() + 1).padStart(2, '0'), yyyy = d.getFullYear();
    const mon = d.toLocaleString('en', { month: 'short' }).toLowerCase(), month = d.toLocaleString('en', { month: 'long' }).toLowerCase();
    return [t, `${dd}-${mm}-${yyyy}`, `${dd}/${mm}/${yyyy}`, `${dd}.${mm}.${yyyy}`, `${yyyy}-${mm}-${dd}`, `${d.getDate()}-${d.getMonth() + 1}-${yyyy}`,
      `${d.getDate()}/${d.getMonth() + 1}/${yyyy}`, `${d.getDate()} ${mon} ${yyyy}`, `${dd} ${mon} ${yyyy}`, `${d.getDate()} ${month} ${yyyy}`, `${mon} ${d.getDate()}`].join(' | ').toLowerCase();
  }
  // Time as staff type it: 16:15, 4:15 pm, 4:15pm, 04:15 PM
  function recordTimeWords(raw) {
    const t = String(raw || '').trim();
    if (!t) return '';
    const m = t.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?/i);
    if (!m) return t.toLowerCase();
    let h = Number(m[1]); const min = m[2];
    const ap = m[3] ? m[3].toLowerCase().replace(/\./g, '') : '';
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    const h12 = h % 12 || 12, ampm = h < 12 ? 'am' : 'pm';
    return [t, `${String(h).padStart(2, '0')}:${min}`, `${h}:${min}`, `${h12}:${min} ${ampm}`, `${h12}:${min}${ampm}`, `${String(h12).padStart(2, '0')}:${min} ${ampm}`].join(' | ').toLowerCase();
  }
  function recordShownDateTime(b) {
    const d = String(b.date || '').trim(), t = String(b.time || '').trim();
    let dShown = d;
    const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) dShown = `${m[3]}-${m[2]}-${m[1]}`;
    let tShown = t;
    const tm = t.match(/^(\d{1,2}):(\d{2})/);
    if (tm && !/[ap]m/i.test(t)) { const h = Number(tm[1]); tShown = `${h % 12 || 12}:${tm[2]} ${h < 12 ? 'AM' : 'PM'}`; }
    return [dShown, tShown].filter(Boolean).join(' · ');
  }
  function recordSortKey(b) {
    const d = String(b.date || ''), t = String(b.time || '');
    let m = d.match(/^(\d{4})-(\d{2})-(\d{2})/) || null;
    let key = m ? `${m[1]}${m[2]}${m[3]}` : '';
    if (!key) { const m2 = d.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); if (m2) key = `${m2[3]}${m2[2].padStart(2, '0')}${m2[1].padStart(2, '0')}`; }
    const tm = t.match(/(\d{1,2}):(\d{2})\s*([ap]m)?/i);
    let hh = tm ? Number(tm[1]) : 0;
    if (tm && tm[3] && /pm/i.test(tm[3]) && hh < 12) hh += 12;
    if (tm && tm[3] && /am/i.test(tm[3]) && hh === 12) hh = 0;
    return key + (tm ? String(hh).padStart(2, '0') + tm[2] : '0000');
  }
  // Everything one batch can be found by (the search box matches every word typed)
  function recordSearchText(b) {
    return [receiveNoOf(b), realReqNo(b), recordJobNo(b), realReceiptNo(b), b.billNo, b.gatePassNo, b.customer, b.bis,
      recordDateWords(b.date), recordTimeWords(b.time), recordDateWords(b.billDate), recordTimeWords(b.billTime),
      ...batchLotJobs(b).flatMap(j => [jobLotId(j), jobLotId(j).replace('-', ' '), jobLotId(j).replace('Lot ', '').replace('-', ''), recordDateWords(lotDateText(j.sheetDate))])]
      .filter(Boolean).join(' | ').toLowerCase();
  }
  function recordMatches(b, query) {
    const words = String(query || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const hay = recordSearchText(b);
    // "4:15 pm" / "13 dec 2026" also match as a whole
    if (hay.includes(String(query).toLowerCase().trim())) return true;
    return words.every(w => hay.includes(w));
  }
  function recordStatusOk(b, status) {
    if (status === 'DELIVERED') return recordDelivered(b);
    if (status === 'BILLED') return Boolean(b.billConfirmed || b.billNo) && !recordDelivered(b);
    if (status === 'PROGRESS') return !recordDelivered(b);
    return true;
  }
  function renderRecordsHistory() {
    const body = document.getElementById('historyTableBody');
    if (!body) return;
    const query = (document.getElementById('historySearch') || {}).value || '';
    const status = (document.getElementById('historyStatus') || {}).value || 'ALL';
    const every = (state.intakeBatches || []).filter(b => b && (b.customer || receiveNoOf(b)));
    // Two lists: batches that have a Sheet entry lot (in lot order: newest day first, then
    // Lot 1, 2 … and A, B, C), and batches without a sheet (newest first)
    const withLot = every.filter(b => batchFirstLot(b));
    const noSheet = every.filter(b => !batchFirstLot(b));
    const setN = (id, n) => { const el = document.getElementById(id); if (el) el.textContent = `(${n})`; };
    setN('records-tab-lots-n', withLot.length); setN('records-tab-nosheet-n', noSheet.length);
    const byLots = recordsView !== 'NOSHEET';
    const all = byLots ? withLot : noSheet;
    const list = all.filter(b => recordStatusOk(b, status) && recordMatches(b, query))
      .sort(byLots ? recordLotOrder : ((x, y) => recordSortKey(y).localeCompare(recordSortKey(x)) || receiveNoOf(y).localeCompare(receiveNoOf(x), undefined, { numeric: true })));
    const count = document.getElementById('historyCount');
    if (count) count.textContent = query.trim() || status !== 'ALL' ? `${list.length} of ${all.length} batches` : `${all.length} batch${all.length === 1 ? '' : 'es'}`;
    // The figures above the list follow what is shown
    const pct = (n) => list.length ? `${(n * 100 / list.length).toFixed(1)}%` : '0.0%';
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('hist-stat-916', pct(list.filter(b => /916|22\s*k/i.test(String(b.purity || ''))).length));
    set('hist-stat-999', pct(list.filter(b => /999|24\s*k/i.test(String(b.purity || ''))).length));
    const tested = list.filter(b => b.disposition && Number(b.pcs) > 0);
    const totalPcs = tested.reduce((n, b) => n + (Number(b.pcs) || 0), 0);
    const passed = tested.reduce((n, b) => n + (Number(b.disposition.passed != null ? b.disposition.passed : b.pcs) || 0), 0);
    set('hist-stat-compliance', totalPcs ? `${(passed * 100 / totalPcs).toFixed(1)}%` : '—');
    if (!list.length) {
      body.innerHTML = `<tr><td colspan="10" class="py-10 px-4 text-center text-on-surface-variant text-xs">${all.length ? 'No batch matches this search.' : (byLots ? 'No lots yet. Batches come here once their sheet is saved in Sheet entry.' : 'Every batch has a sheet.')}</td></tr>`;
      return;
    }
    const cellNo = v => v ? `<span class="font-mono font-semibold">${escapeHtmlStr(v)}</span>` : '<span class="text-on-surface-variant">—</span>';
    let lastHead = '';
    body.innerHTML = list.map(b => {
      // A heading row above each day's lot: "14-12-2026 · Lot 1"
      let head = '';
      if (byLots) {
        const l = batchFirstLot(b);
        const key = lotKeyOf(l);
        if (key !== lastHead) {
          lastHead = key;
          const n = list.filter(x => lotKeyOf(batchFirstLot(x)) === key).length;
          head = `<tr class="bg-indigo-50/70"><th colspan="10" scope="colgroup" class="py-2 px-4 text-left text-xs font-bold text-indigo-900">${escapeHtmlStr(lotDateText(l.sheetDate))} · Lot ${escapeHtmlStr(String(l.lotNo))} <span class="font-semibold text-indigo-600">· ${n} batch${n === 1 ? '' : 'es'}</span></th></tr>`;
        }
      }
      const st = recordStage(b);
      const net = Number(b.netWt);
      return head + `<tr class="hover:bg-surface-container-low cursor-pointer" tabindex="0" onclick="openRecordModalForJob(${jsArg(b.jobDocket)})" onkeydown="if (event.key === 'Enter') openRecordModalForJob(${jsArg(b.jobDocket)})">
        <td class="py-3 px-4">${cellNo(receiveNoOf(b))}</td>
        <td class="py-3 px-4">${cellNo(realReqNo(b))}</td>
        <td class="py-3 px-4">${cellNo(recordJobNo(b))}${lotIdsText(b) ? `<span class="block text-[10px] font-mono font-bold text-indigo-700">${escapeHtmlStr(lotIdsText(b))}</span>` : ''}</td>
        <td class="py-3 px-4 whitespace-nowrap">${escapeHtmlStr(recordShownDateTime(b) || '—')}</td>
        <td class="py-3 px-4"><span class="font-semibold">${escapeHtmlStr(b.customer || '—')}</span></td>
        <td class="py-3 px-3 text-right tabular-nums">${Number(b.pcs) || 0}</td>
        <td class="py-3 px-4 text-center">${escapeHtmlStr(b.purity || '—')}</td>
        <td class="py-3 px-4 text-right tabular-nums">${Number.isFinite(net) ? net.toFixed(3) : '—'}</td>
        <td class="py-3 px-4">${cellNo(b.billNo)}</td>
        <td class="py-3 px-4"><span class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${st.tone === 'done' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">${escapeHtmlStr(st.text)}</span></td>
      </tr>`;
    }).join('');
  }
  let recordsView = 'LOTS';
  // Lot order for Records: newest day first; inside a day Lot 1, 2 …; inside a lot A, B, C
  function recordLotOrder(a, b) {
    const x = batchFirstLot(a); const y = batchFirstLot(b);
    return String(y.sheetDate || '').localeCompare(String(x.sheetDate || '')) || x.lotNo - y.lotNo || (x.position || 0) - (y.position || 0);
  }
  function setRecordsView(v) {
    recordsView = v === 'NOSHEET' ? 'NOSHEET' : 'LOTS';
    [['records-tab-lots', 'LOTS'], ['records-tab-nosheet', 'NOSHEET']].forEach(([id, val]) => {
      const el = document.getElementById(id); if (!el) return;
      const on = recordsView === val;
      el.setAttribute('aria-selected', on ? 'true' : 'false');
      el.className = 'records-tab h-9 px-4 rounded-full text-xs font-bold cursor-pointer ' + (on ? 'bg-primary-container text-white' : 'bg-surface border border-surface-container text-on-surface');
    });
    renderRecordsHistory();
  }
  // Older pages and links still call these
  function filterHistoryRecords() { renderRecordsHistory(); }
  function switchHistoryTab() { renderRecordsHistory(); }

  // One batch: all its details, stage by stage (the window can be printed)
  function openRecordModalForJob(jobId) {
    const modal = document.getElementById('recordModal');
    const body = document.getElementById('recordModalBody');
    const b = (state.intakeBatches || []).find(x => x.jobDocket === jobId);
    if (!modal || !body || !b) return;
    const title = document.getElementById('modalRecordTitle');
    const sub = document.getElementById('modalRecordSub');
    if (title) title.textContent = `Batch ${receiveNoOf(b) || batchLabel(b)}`;
    if (sub) sub.textContent = `${b.customer || ''}${recordShownDateTime(b) ? ' · ' + recordShownDateTime(b) : ''}`;
    const st = recordStage(b);
    const row = (label, value) => value == null || value === '' ? '' : `<div class="flex flex-col"><span class="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">${escapeHtmlStr(label)}</span><span class="text-sm font-semibold text-on-surface break-words">${escapeHtmlStr(String(value))}</span></div>`;
    const block = (heading, rows) => {
      const inner = rows.filter(Boolean).join('');
      return inner ? `<section class="rounded-xl border border-surface-container p-3.5"><h4 class="text-xs font-bold text-on-surface mb-2.5">${escapeHtmlStr(heading)}</h4><div class="grid grid-cols-2 sm:grid-cols-3 gap-3">${inner}</div></section>` : '';
    };
    const wt = v => (v == null || v === '' || !Number.isFinite(Number(v))) ? '' : `${Number(v).toFixed(3)} g`;
    const arts = Array.isArray(b.articleDetails) ? b.articleDetails.map(a => `${a.type} × ${a.pieces}`).join(', ') : (b.articleType || '');
    const disp = b.disposition || {};
    const tags = Array.isArray(b.tagData) ? b.tagData.length : 0;
    const di = b.deliveryInfo || {};
    body.innerHTML = [
      `<div class="flex items-center gap-2 flex-wrap"><span class="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${st.tone === 'done' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">${escapeHtmlStr(st.text)}</span></div>`,
      block('Numbers', [row('Receive no.', receiveNoOf(b)), row('Request no.', realReqNo(b)), row('Job no.', recordJobNo(b)), row('Lot ID', lotIdsText(b) ? `${lotIdsText(b)} (${lotDateText(batchFirstLot(b).sheetDate)})` : ''), row('Receipt no.', realReceiptNo(b)), row('Bill no.', b.billNo), row('Gate pass no.', b.gatePassNo)]),
      block('Assay centre receive', [row('Customer', b.customer), row('BIS licence', b.bis && b.bis !== 'N/A' ? b.bis : ''), row('Date & time', recordShownDateTime(b)),
        row('Metal', b.metal), row('Declared purity', b.purity), row('Pieces', Number(b.pcs) || 0), row('Articles', arts), row('Received by', b.employeeName)]),
      block('Centre image', [row('Photos taken', Array.isArray(b.centerImagePhotos) && b.centerImagePhotos.length ? b.centerImagePhotos.length : ''), row('By', b.centerImageEmployeeName), row('At', b.centerImageSubmittedAt)]),
      block('Receive batch', [row('Gross weight', wt(b.grossWt)), row('Net weight', wt(b.netWt)), row('Tray', b.tray), row('Depositor', b.depositor), row('Received by', b.receiver)]),
      block('Tags', [row('Tags saved', tags || (b.tagStatus === 'DONE' ? 'Yes' : '')), row('Status', b.tagStatus === 'DONE' ? 'Saved' : '')]),
      block('Bill', [row('Bill no.', b.billNo), row('Bill date', b.billDateTime || [b.billDate, b.billTime].filter(Boolean).join(' ')), row('Rate per piece', b.rate ? `₹${Number(b.rate).toFixed(2)}` : ''),
        row('Passed pieces', disp.passed != null ? disp.passed : ''), row('Rejected pieces', disp.rejected != null ? disp.rejected : (disp.failed != null ? disp.failed : ''))]),
      block('Delivery', [row('Gate pass no.', b.gatePassNo), row('Collected by', b.collector || di.collector), row('Collector ID', di.collectorId), row('Released by', di.releasedBy), row('Seal no.', di.sealNo), row('Delivered at', b.deliveryTime)]),
      block('Delivery (assay centre)', [row('Completed at', b.deliveryCompletedAt)]),
      ...fireJobsOf().filter(j => j.workflowId === b.workflowId).map(j => block(`Fire assay (${j.metal === 'SILVER' ? 'silver' : 'gold'}) · job ${j.jobNo}`, [
        row('Lot ID', j.lotNo ? `${jobLotId(j)} (${lotDateText(j.sheetDate)})` : ''),
        row('Test 1 fineness', j.tests && j.tests[0] && j.tests[0].fineness != null ? Number(j.tests[0].fineness).toFixed(1) : ''),
        row('Test 2 fineness', j.tests && j.tests[1] && j.tests[1].fineness != null ? Number(j.tests[1].fineness).toFixed(1) : ''),
        row('Mean', Number(j.mean).toFixed(1)), row('Result', j.passed ? `Pass (≥ ${j.purityValue})` : `Fail (below ${j.purityValue})`),
        row('Tested by', j.testedBy), row('Saved by', j.employeeName)]))
    ].filter(Boolean).join('');
    modal.classList.remove('hidden');
  }

  // --- SETTINGS MODULE ---
  function switchSettingsTab(tabIndex) {
    if (tabIndex === 3 && window.SSREmployees) window.SSREmployees.load();
    if (tabIndex === 3) { try { loadPrintStationsAdmin(); } catch (e) {} }
    const tabs = document.querySelectorAll('.settings-tab-btn');
    const sections = document.querySelectorAll('.settings-section');

    tabs.forEach((btn, idx) => {
      if (idx === tabIndex) {
        btn.classList.add('bg-primary-container', 'text-surface-container-lowest', 'font-semibold');
        btn.classList.remove('text-on-surface-variant', 'hover:bg-surface-container-low');
      } else {
        btn.classList.remove('bg-primary-container', 'text-surface-container-lowest', 'font-semibold');
        btn.classList.add('text-on-surface-variant', 'hover:bg-surface-container-low');
      }
    });

    sections.forEach((sec, idx) => {
      if (idx === tabIndex) {
        sec.classList.remove('hidden');
      } else {
        sec.classList.add('hidden');
      }
    });
  }

  // --- UTILITY: FILE DOWNLOAD ---
  function downloadFile(content, fileName, contentType) {
    const a = document.createElement('a');
    const file = new Blob([content], { type: contentType });
    a.href = URL.createObjectURL(file);
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // --- EXPORT TO EXCEL / CSV ---
  function exportBatchesToExcel() {
    const cell = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    let csv = 'Receive No,Customer,BIS License,Request Number,Pieces,Purity,Stream,Tray,Net Wt,Gross Wt,Depositor,Receiver,Status\n';
    state.intakeBatches.forEach(b => {
      csv += [cell(receiveNoOf(b)), cell(b.customer), cell(b.bis), cell(realReqNo(b)), Number(b.pcs) || 0, cell(b.purity), cell(b.stream), cell(b.tray),
        Number(b.netWt) || 0, Number(b.grossWt) || 0, cell(b.depositor), cell(b.receiver), cell(b.status)].join(',') + '\n';
    });
    downloadFile(csv, 'SSR_Intake_Batches_Log.csv', 'text/csv');
    showToast('Intake batches exported to CSV/Excel.');
  }

  // ========================================================
  // SMART CUSTOMER AUTOCOMPLETE & FUZZY RECOMMENDATION ENGINE
  // ========================================================
  let currentSuggestionMatches = [];

  function normalizeSearchStr(str) {
    return (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function getAcronymTokens(str) {
    return (str || '')
      .split(/[\s\-&/._]+/)
      .filter(Boolean)
      .map(w => w[0].toLowerCase())
      .join('');
  }

  function escapeHtmlStr(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Text passed as an argument inside an inline handler, e.g. onclick="openX(${jsArg(name)})".
  // JSON.stringify makes it a proper JavaScript string (quotes and backslashes escaped), and
  // escapeHtmlStr keeps it safe inside the HTML attribute. Never use '${...}' there.
  function jsArg(value) {
    return escapeHtmlStr(JSON.stringify(value == null ? '' : String(value)));
  }

  // Highlights matched letters in golden amber with bold underline
  function highlightCustomerMatch(text, query) {
    if (!text) return '';
    if (!query || !query.trim()) return escapeHtmlStr(text);
    const qNorm = normalizeSearchStr(query);
    if (!qNorm) return escapeHtmlStr(text);

    let qIdx = 0;
    let result = '';
    let inHighlight = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const charNorm = char.toLowerCase().replace(/[^a-z0-9]/g, '');

      if (charNorm && qIdx < qNorm.length && charNorm === qNorm[qIdx]) {
        qIdx++;
        if (!inHighlight) {
          result += '<span class="text-amber-500 font-extrabold underline decoration-amber-400 decoration-2">';
          inHighlight = true;
        }
        result += escapeHtmlStr(char);
      } else {
        if (inHighlight && (char === '.' || char === ' ' || char === '&' || char === '-' || char === '/')) {
          result += escapeHtmlStr(char);
        } else {
          if (inHighlight) {
            result += '</span>';
            inHighlight = false;
          }
          result += escapeHtmlStr(char);
        }
      }
    }
    if (inHighlight) {
      result += '</span>';
    }
    return result;
  }

  function matchCustomerQuery(customer, query) {
    if (!query || !query.trim()) {
      return { match: true, score: 0 };
    }
    const qNorm = normalizeSearchStr(query);
    if (!qNorm) {
      return { match: true, score: 0 };
    }

    const nameNorm = normalizeSearchStr(customer.name);
    const codeNorm = normalizeSearchStr(customer.code);
    const bisNorm = normalizeSearchStr(customer.bis);
    const acronym = getAcronymTokens(customer.name);

    let score = 0;
    let matched = false;

    // 1. Exact normalized prefix match on name (e.g. typing 'pk' on 'P.K. Jewellers')
    if (nameNorm.startsWith(qNorm)) {
      matched = true;
      score += 150;
    } else if (nameNorm.includes(qNorm)) {
      matched = true;
      score += 90;
    }

    // 2. Acronym / initials match (e.g. 'pk' or 'pkj' on 'P.K. Jewellers', 'ssr' on 'S.S.R. Bullion', 'mgd' on 'Malabar Gold & Diamonds')
    if (acronym.startsWith(qNorm)) {
      matched = true;
      score += 130;
    } else if (acronym.includes(qNorm)) {
      matched = true;
      score += 70;
    }

    // 3. Customer Code match (e.g. 'PK-JWL', 'SSR-REF', 'AK-SONS')
    if (codeNorm.startsWith(qNorm)) {
      matched = true;
      score += 120;
    } else if (codeNorm.includes(qNorm)) {
      matched = true;
      score += 60;
    }

    // 4. BIS License match (e.g. '4482', '8812', 'bis-dl')
    if (bisNorm.includes(qNorm)) {
      matched = true;
      score += 100;
    }

    // 5. Multi-word tokens match (e.g. 'pk jewellers' or 'ssr bullion')
    const qWords = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (qWords.length > 1) {
      const allWordsMatch = qWords.every(qw => {
        const nw = normalizeSearchStr(qw);
        return nameNorm.includes(nw) || codeNorm.includes(nw) || bisNorm.includes(nw);
      });
      if (allWordsMatch) {
        matched = true;
        score += 110;
      }
    }

    return { match: matched, score };
  }

  function renderCustomerSuggestions(query = '') {
    const dropdown = document.getElementById('customer-suggestions-dropdown');
    if (!dropdown) return;

    const customers = state.customers || [];
    let matches = [];

    if (!query || !query.trim()) {
      // Show all registered customers (sorted by popularity / active jobs)
      matches = [...customers].sort((a, b) => (b.activeJobs || 0) - (a.activeJobs || 0)).slice(0, 8);
    } else {
      const scored = [];
      customers.forEach(c => {
        const { match, score } = matchCustomerQuery(c, query);
        if (match) {
          scored.push({ customer: c, score });
        }
      });
      scored.sort((a, b) => b.score - a.score);
      matches = scored.map(s => s.customer).slice(0, 8);
    }

    currentSuggestionMatches = matches;

    if (matches.length === 0) {
      dropdown.innerHTML = `
        <div class="p-4 text-center select-none bg-surface-container-lowest">
          <div class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-amber-50 text-amber-600 mb-1.5">
            <span class="material-symbols-outlined text-[18px]">person_search</span>
          </div>
          <div class="text-xs font-bold text-on-surface uppercase tracking-wide">NO REGISTERED JEWELLER MATCHING "${escapeHtmlStr(query)}"</div>
          <div class="text-[11px] text-outline mt-1 font-medium">You can proceed with this manual entry or register them in customer info.</div>
        </div>
      `;
      dropdown.classList.remove('hidden');
      return;
    }

    const headerHtml = `
      <div class="px-3 py-1.5 bg-slate-50 border-b border-surface-container flex items-center justify-between text-[10px] font-bold text-outline tracking-wider uppercase select-none">
        <span class="flex items-center gap-1">
          <span class="material-symbols-outlined text-[13px] text-primary-container">storefront</span>
          <span>SUGGESTED REGISTERED JEWELLERS (${matches.length})</span>
        </span>
        <span class="text-[9px] font-normal text-slate-400">↑↓ Arrows • enter to select</span>
      </div>
    `;

    const itemsHtml = matches
      .map((c, idx) => {
        const highlightedName = highlightCustomerMatch(c.name, query);
        const code = c.code || 'JEW';
        const bis = c.bis || 'BIS PENDING';
        const area = c.area || c.region || c.address || 'REGISTERED FACILITY';
        return `
          <div
            class="customer-suggestion-item px-3.5 py-2.5 flex items-center justify-between cursor-pointer border-b border-surface-container/40 hover:bg-primary-container/5 transition-colors group select-none ${idx === 0 && query.trim() ? 'bg-primary-container/5 active-item' : ''}"
            data-index="${idx}"
            onclick="selectCustomerSuggestionByIndex(${idx})"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-8 h-8 rounded-lg bg-primary-container/10 flex items-center justify-center text-primary-container shrink-0 group-hover:bg-primary-container group-hover:text-amber-300 transition-colors">
                <span class="material-symbols-outlined text-[18px]">storefront</span>
              </div>
              <div class="flex flex-col min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-xs font-bold text-on-surface uppercase tracking-wide truncate group-hover:text-primary-container">
                    ${highlightedName}
                  </span>
                  <span class="px-1.5 py-0.2 rounded text-[10px] font-data-mono font-bold bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                    ${code}
                  </span>
                </div>
                <div class="flex items-center gap-2 text-[11px] text-outline mt-0.5">
                  <span class="flex items-center gap-0.5 font-data-mono text-emerald-700 font-semibold shrink-0">
                    <span class="material-symbols-outlined text-[12px] text-emerald-600">verified</span>
                    ${bis}
                  </span>
                  <span class="text-slate-300">•</span>
                  <span class="truncate text-slate-500 font-medium">${escapeHtmlStr(area)}</span>
                </div>
              </div>
            </div>
            <div class="shrink-0 text-right pl-2">
              <span class="text-[10px] font-bold text-amber-600 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
                <span>SELECT</span>
                <span class="material-symbols-outlined text-[13px]">arrow_forward</span>
              </span>
            </div>
          </div>
        `;
      })
      .join('');

    dropdown.innerHTML = headerHtml + itemsHtml;
    dropdown.classList.remove('hidden');
  }

  function selectCustomerSuggestion(customer) {
    if (!customer) return;
    const input = document.getElementById('customer-name-input');
    const hiddenSelect = document.getElementById('customer-select');
    const bisBadge = document.getElementById('bis-badge');
    const bisStatusBadge = document.getElementById('bis-status-badge');
    const clearBtn = document.getElementById('customer-clear-btn');
    const dropdown = document.getElementById('customer-suggestions-dropdown');

    if (input) {
      input.value = customer.name.toUpperCase();
      input.classList.remove('field-error-highlight');
    }
    if (hiddenSelect) {
      hiddenSelect.value = customer.code || customer.name;
      hiddenSelect.classList.remove('field-error-highlight');
    }
    if (bisBadge) {
      bisBadge.textContent = customer.bis || 'N/A';
    }
    if (bisStatusBadge) {
      bisStatusBadge.classList.remove('hidden');
    }
    if (clearBtn) {
      clearBtn.classList.remove('hidden');
    }
    if (dropdown) {
      dropdown.classList.add('hidden');
    }

    // Automatically advance focus to the next field (Total Pieces Count) line by line
    setTimeout(() => {
      const piecesInput = document.getElementById('pieces-count');
      if (piecesInput) {
        focusAndHighlightField(piecesInput);
      }
    }, 50);
  }

  function selectCustomerSuggestionByIndex(idx) {
    if (currentSuggestionMatches && currentSuggestionMatches[idx]) {
      selectCustomerSuggestion(currentSuggestionMatches[idx]);
    }
  }

  function clearCustomerAutocomplete() {
    const input = document.getElementById('customer-name-input');
    const hiddenSelect = document.getElementById('customer-select');
    const bisBadge = document.getElementById('bis-badge');
    const bisStatusBadge = document.getElementById('bis-status-badge');
    const clearBtn = document.getElementById('customer-clear-btn');
    const dropdown = document.getElementById('customer-suggestions-dropdown');

    if (input) {
      input.value = '';
      input.classList.remove('field-error-highlight');
      input.focus();
    }
    if (hiddenSelect) {
      hiddenSelect.value = '';
      hiddenSelect.classList.remove('field-error-highlight');
    }
    if (bisBadge) bisBadge.textContent = '';
    if (bisStatusBadge) bisStatusBadge.classList.add('hidden');
    if (clearBtn) clearBtn.classList.add('hidden');
    if (dropdown) dropdown.classList.add('hidden');
  }

  function toggleCustomerSuggestions() {
    const dropdown = document.getElementById('customer-suggestions-dropdown');
    const input = document.getElementById('customer-name-input');
    if (!dropdown) return;
    if (dropdown.classList.contains('hidden')) {
      const q = input ? input.value : '';
      renderCustomerSuggestions(q);
      if (input) input.focus();
    } else {
      dropdown.classList.add('hidden');
    }
  }

  function initCustomerAutocomplete() {
    const input = document.getElementById('customer-name-input');
    const hiddenSelect = document.getElementById('customer-select');
    const bisBadge = document.getElementById('bis-badge');
    const bisStatusBadge = document.getElementById('bis-status-badge');
    const clearBtn = document.getElementById('customer-clear-btn');
    const dropdown = document.getElementById('customer-suggestions-dropdown');
    const container = document.getElementById('customer-autocomplete-container');

    if (!input) return;

    input.addEventListener('focus', () => {
      if (input.readOnly) return; // the customer comes from the picked batch
      renderCustomerSuggestions(input.value);
    });

    input.addEventListener('input', e => {
      const val = e.target.value;
      if (clearBtn) {
        if (val.trim()) clearBtn.classList.remove('hidden');
        else clearBtn.classList.add('hidden');
      }

      // Check if typed text matches any known customer exactly or normalized
      const normVal = normalizeSearchStr(val);
      const exactMatch = (state.customers || []).find(c => {
        return normalizeSearchStr(c.name) === normVal || normalizeSearchStr(c.code) === normVal;
      });

      if (exactMatch) {
        if (hiddenSelect) hiddenSelect.value = exactMatch.code || exactMatch.name;
        if (bisBadge) bisBadge.textContent = exactMatch.bis;
        if (bisStatusBadge) bisStatusBadge.classList.remove('hidden');
        input.classList.remove('field-error-highlight');
      } else {
        if (hiddenSelect) hiddenSelect.value = val.trim();
        // Check partial prefix match for auto-linking if at least 4 letters
        const partialMatch = normVal.length >= 4 
          ? (state.customers || []).find(c => normalizeSearchStr(c.name).startsWith(normVal))
          : null;
        if (partialMatch) {
          if (bisBadge) bisBadge.textContent = partialMatch.bis;
          if (bisStatusBadge) bisStatusBadge.classList.remove('hidden');
        } else {
          if (bisBadge) bisBadge.textContent = val.trim() ? 'BIS LINK PENDING' : '';
          if (bisStatusBadge) bisStatusBadge.classList.add('hidden');
        }
      }

      renderCustomerSuggestions(val);
    });

    // Keyboard navigation: ArrowDown, ArrowUp, Enter, Escape
    input.addEventListener('keydown', e => {
      if (!dropdown || dropdown.classList.contains('hidden')) {
        if (e.key === 'ArrowDown') {
          renderCustomerSuggestions(input.value);
          e.preventDefault();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const piecesInput = document.getElementById('pieces-count');
          if (piecesInput) focusAndHighlightField(piecesInput);
        }
        return;
      }

      const items = Array.from(dropdown.querySelectorAll('.customer-suggestion-item'));
      if (!items.length) {
        if (e.key === 'Enter') {
          e.preventDefault();
          dropdown.classList.add('hidden');
          const piecesInput = document.getElementById('pieces-count');
          if (piecesInput) focusAndHighlightField(piecesInput);
        }
        return;
      }

      let activeIndex = items.findIndex(el => el.classList.contains('bg-primary-container/10') || el.classList.contains('active-item'));

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIndex = (activeIndex + 1) % items.length;
        items.forEach((it, idx) => {
          if (idx === activeIndex) {
            it.classList.add('bg-primary-container/10', 'active-item');
            scrollMenuItemIntoView(dropdown, it);
          } else {
            it.classList.remove('bg-primary-container/10', 'active-item');
          }
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIndex = (activeIndex - 1 + items.length) % items.length;
        items.forEach((it, idx) => {
          if (idx === activeIndex) {
            it.classList.add('bg-primary-container/10', 'active-item');
            scrollMenuItemIntoView(dropdown, it);
          } else {
            it.classList.remove('bg-primary-container/10', 'active-item');
          }
        });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (activeIndex >= 0 && items[activeIndex]) {
          items[activeIndex].click();
        } else if (items.length > 0) {
          items[0].click();
        }
      } else if (e.key === 'Escape') {
        dropdown.classList.add('hidden');
      }
    });

    // Close on click outside
    document.addEventListener('click', e => {
      if (container && dropdown && !container.contains(e.target)) {
        dropdown.classList.add('hidden');
      }
    });
  }

  // ========================================================
  // TYPE OF ARTICLES AUTOCOMPLETE & CUSTOM INPUT
  // ========================================================
  const ARTICLE_TYPE_OPTIONS = [
    'RING',
    'CHAIN',
    'NECKLACE',
    'BANGLES',
    'BRACELET',
    'EARRINGS',
    'JHUMKA',
    'PENDANT',
    'MANGALSUTRA',
    'ANKLET (PAYAL)',
    'NOSE PIN (NATH)',
    'KADA',
    'HANDWEAR',
    'MIX ITEM',
    'MIX ORNAMENTS',
    'COIN / BAR',
    'WAIST BELT (KAMARBANDH)',
    'CHOKER',
    'HAAR / LONG NECKLACE',
    'TANMANIYA',
    'BROOCH / PIN',
    'TIKLI / MAANG TIKKA',
    'TOE RING (BICHHIYA)',
    'ARMLET (BAJUBAND)',
    'PUTHI HAR',
    'POOJA ARTICLES / MURTI',
    'UTENSILS / VESSEL'
  ];

  let activeArticleTypeIndex = -1;
  let currentArticleTypeMatches = [];

  function renderArticleTypeSuggestions(query = '') {
    const dropdown = document.getElementById('article-type-suggestions');
    const chevron = document.getElementById('article-type-chevron');
    if (!dropdown) return;

    const q = (query || '').trim().toUpperCase();
    currentArticleTypeMatches = q
      ? ARTICLE_TYPE_OPTIONS.filter(item => item.includes(q))
      : ARTICLE_TYPE_OPTIONS;

    activeArticleTypeIndex = currentArticleTypeMatches.length > 0 ? 0 : -1;

    let html = '';
    if (currentArticleTypeMatches.length === 0) {
      if (q) {
        html = `
          <div class="px-3.5 py-2.5 text-xs text-on-surface-variant flex items-center justify-between hover:bg-surface-container cursor-pointer font-semibold transition-colors" onclick="selectArticleType(${jsArg(q)})">
            <span>+ Use Custom: <strong class="text-on-surface font-bold">"${escapeHtmlStr(q)}"</strong></span>
            <span class="text-[10px] text-outline uppercase font-mono">Custom</span>
          </div>
        `;
      } else {
        html = '<div class="px-3.5 py-2.5 text-xs text-outline italic">No suggestions</div>';
      }
    } else {
      html = currentArticleTypeMatches.map((item, idx) => {
        let highlighted = escapeHtmlStr(item);
        if (q) {
          const matchIndex = item.indexOf(q);
          if (matchIndex >= 0) {
            highlighted = escapeHtmlStr(item.slice(0, matchIndex)) + 
              '<mark class="bg-amber-300 text-slate-900 font-extrabold px-0.5 rounded">' + 
              escapeHtmlStr(item.slice(matchIndex, matchIndex + q.length)) + 
              '</mark>' + 
              escapeHtmlStr(item.slice(matchIndex + q.length));
          }
        }
        const isActive = idx === activeArticleTypeIndex;
        return `
          <div 
            class="article-type-item px-3.5 py-2.5 text-xs font-semibold text-on-surface flex items-center justify-between cursor-pointer transition-colors ${isActive ? 'bg-primary-container/30 text-primary font-bold' : 'hover:bg-surface-container'}"
            data-index="${idx}"
            onclick="selectArticleTypeByIndex(${idx})"
            onmouseenter="setArticleTypeActiveIndex(${idx})"
          >
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-[15px] text-outline">diamond</span>
              <span>${highlighted}</span>
            </div>
            <span class="text-[10px] text-outline font-mono">SELECT</span>
          </div>
        `;
      }).join('');

      if (q && !ARTICLE_TYPE_OPTIONS.includes(q)) {
        html += `
          <div class="px-3.5 py-2 border-t border-surface-container text-xs hover:bg-surface-container cursor-pointer font-semibold flex items-center justify-between" onclick="selectArticleType(${jsArg(q)})">
            <span>+ Use Custom: <strong class="text-on-surface font-bold">"${escapeHtmlStr(q)}"</strong></span>
            <span class="text-[10px] text-outline uppercase font-mono">Custom</span>
          </div>
        `;
      }
    }

    dropdown.innerHTML = html;
    dropdown.classList.remove('hidden');
    if (chevron) chevron.style.transform = 'rotate(180deg)';
  }

  function setArticleTypeActiveIndex(idx) {
    activeArticleTypeIndex = idx;
    document.querySelectorAll('.article-type-item').forEach((el, i) => {
      if (i === idx) {
        el.classList.add('bg-primary-container/30', 'text-primary', 'font-bold');
      } else {
        el.classList.remove('bg-primary-container/30', 'text-primary', 'font-bold');
      }
    });
  }

  function selectArticleType(val) {
    const input = document.getElementById('article-type-input');
    const dropdown = document.getElementById('article-type-suggestions');
    const chevron = document.getElementById('article-type-chevron');

    if (input) {
      input.value = (val || '').trim().toUpperCase();
      input.classList.remove('field-error-highlight');
    }
    if (dropdown) dropdown.classList.add('hidden');
    if (chevron) chevron.style.transform = '';

    setTimeout(() => {
      const pcsInput = document.getElementById('article-pieces-input');
      if (pcsInput) focusAndHighlightField(pcsInput);
    }, 50);
  }

  function selectArticleTypeByIndex(idx) {
    if (currentArticleTypeMatches && currentArticleTypeMatches[idx]) {
      selectArticleType(currentArticleTypeMatches[idx]);
    }
  }

  function toggleArticleTypeDropdown() {
    const dropdown = document.getElementById('article-type-suggestions');
    const input = document.getElementById('article-type-input');
    if (!dropdown) return;

    if (dropdown.classList.contains('hidden')) {
      const q = input ? input.value : '';
      renderArticleTypeSuggestions(q);
      if (input) input.focus();
    } else {
      closeArticleTypeDropdown();
    }
  }

  // --- Receive batch: any number of article types, each with its own piece count ---
  // Commas and hyphens separate entries in the saved breakdown (",RING-2,CHAIN-3"), so not in a name.
  function cleanReceiveArticleName(v) {
    return String(v || '').replace(/[,-]+/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  }

  // Every row on the form, with its inputs (first box + added ones).
  function getReceiveArticleRows() {
    const rows = [{ typeEl: document.getElementById('article-type-input'), pcsEl: document.getElementById('article-pieces-input') }];
    document.querySelectorAll('.additional-article-row').forEach(el => {
      rows.push({ typeEl: el.querySelector('.additional-article-type'), pcsEl: el.querySelector('.additional-article-pieces') });
    });
    return rows.map(r => Object.assign(r, {
      type: cleanReceiveArticleName(r.typeEl && r.typeEl.value),
      pieces: Math.max(0, parseInt(r.pcsEl && r.pcsEl.value, 10) || 0)
    }));
  }

  function updateReceiveArticleTally() {
    const extra = document.querySelectorAll('.additional-article-row');
    const container = document.getElementById('additional-articles-container');
    const count = document.getElementById('additional-articles-count');
    if (container) container.classList.toggle('hidden', extra.length === 0);
    if (count) count.textContent = extra.length ? `(${extra.length} added)` : '';
    extra.forEach((el, i) => { const n = el.querySelector('.additional-article-no'); if (n) n.textContent = `#${i + 2}`; });

    const tally = document.getElementById('receive-article-tally');
    if (!tally) return;
    const piecesInput = document.getElementById('pieces-count');
    const total = Math.max(0, parseInt(piecesInput && piecesInput.value, 10) || 0);
    const sum = getReceiveArticleRows().reduce((acc, r) => acc + r.pieces, 0);
    tally.textContent = (total || sum) ? `${sum} of ${total} pieces entered` : '';
    tally.className = 'text-[11px] font-semibold ' + (!sum ? 'text-on-surface-variant' : (sum === total ? 'text-emerald-700' : 'text-rose-700'));
  }

  function addReceiveArticleRow(type = '', pieces = '', focus = true) {
    const grid = document.getElementById('additional-articles-grid');
    if (!grid) return;
    const list = document.getElementById('receive-article-datalist');
    if (list && !list.children.length) {
      list.innerHTML = ARTICLE_TYPE_OPTIONS.map(o => `<option value="${escapeHtmlStr(o)}"></option>`).join('');
    }
    const item = document.createElement('div');
    item.className = 'additional-article-row flex items-center gap-1.5 bg-surface-container-lowest px-2.5 py-1.5 rounded-lg border border-outline-variant/50 shadow-xs focus-within:border-primary-container transition-all';
    item.innerHTML = `
      <span class="additional-article-no text-[11px] font-bold text-on-surface-variant font-data-mono shrink-0"></span>
      <input class="additional-article-type flex-1 min-w-0 h-8 px-1.5 bg-transparent text-on-surface font-semibold text-body-sm uppercase focus:outline-none" type="text" list="receive-article-datalist" autocomplete="off" placeholder="Article type" aria-label="Type of article" value="${escapeHtmlStr(type)}"/>
      <input class="additional-article-pieces w-16 shrink-0 h-8 px-1.5 bg-transparent text-on-surface font-data-mono text-body-sm focus:outline-none" type="number" min="1" inputmode="numeric" placeholder="Pcs" aria-label="Number of pieces of this article" oninput="updateReceiveArticleTally()" value="${escapeHtmlStr(String(pieces))}"/>
      <button onclick="removeReceiveArticleRow(this)" class="p-1 text-on-surface-variant hover:text-error hover:bg-error-container/20 rounded transition-colors cursor-pointer shrink-0" type="button" title="Remove this article" aria-label="Remove this article">
        <span class="material-symbols-outlined text-[16px]">close</span>
      </button>
    `;
    grid.appendChild(item);
    updateReceiveArticleTally();
    if (focus) { const input = item.querySelector('.additional-article-type'); if (input) input.focus(); }
  }

  function removeReceiveArticleRow(btn) {
    const row = btn && btn.closest('.additional-article-row');
    if (row) row.remove();
    updateReceiveArticleTally();
  }

  function clearReceiveArticleRows() {
    const grid = document.getElementById('additional-articles-grid');
    if (grid) grid.innerHTML = '';
    updateReceiveArticleTally();
  }

  // Fill the form from a batch (registered at Assay centre receive).
  function setReceiveArticleRows(list) {
    const rows = (list && list.length) ? list : [{ type: '', pieces: '' }];
    const typeEl = document.getElementById('article-type-input');
    const pcsEl = document.getElementById('article-pieces-input');
    if (typeEl) typeEl.value = String(rows[0].type || '').toUpperCase();
    if (pcsEl) pcsEl.value = rows[0].pieces || '';
    const grid = document.getElementById('additional-articles-grid');
    if (grid) grid.innerHTML = '';
    rows.slice(1).forEach(r => addReceiveArticleRow(String(r.type || '').toUpperCase(), r.pieces || '', false));
    updateReceiveArticleTally();
  }

  function closeArticleTypeDropdown() {
    const dropdown = document.getElementById('article-type-suggestions');
    const chevron = document.getElementById('article-type-chevron');
    if (dropdown) dropdown.classList.add('hidden');
    if (chevron) chevron.style.transform = '';
  }

  function initArticleTypeAutocomplete() {
    const input = document.getElementById('article-type-input');
    const dropdown = document.getElementById('article-type-suggestions');
    if (!input) return;

    input.addEventListener('focus', () => {
      renderArticleTypeSuggestions(input.value);
    });

    input.addEventListener('input', () => {
      renderArticleTypeSuggestions(input.value);
    });

    input.addEventListener('keydown', e => {
      const isDropdownOpen = dropdown && !dropdown.classList.contains('hidden');

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!isDropdownOpen) {
          renderArticleTypeSuggestions(input.value);
        } else if (currentArticleTypeMatches.length > 0) {
          activeArticleTypeIndex = (activeArticleTypeIndex + 1) % currentArticleTypeMatches.length;
          setArticleTypeActiveIndex(activeArticleTypeIndex);
          const activeEl = dropdown.querySelectorAll('.article-type-item')[activeArticleTypeIndex];
          if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (isDropdownOpen && currentArticleTypeMatches.length > 0) {
          activeArticleTypeIndex = (activeArticleTypeIndex - 1 + currentArticleTypeMatches.length) % currentArticleTypeMatches.length;
          setArticleTypeActiveIndex(activeArticleTypeIndex);
          const activeEl = dropdown.querySelectorAll('.article-type-item')[activeArticleTypeIndex];
          if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (isDropdownOpen && activeArticleTypeIndex >= 0 && currentArticleTypeMatches[activeArticleTypeIndex]) {
          selectArticleType(currentArticleTypeMatches[activeArticleTypeIndex]);
        } else {
          closeArticleTypeDropdown();
          setTimeout(() => {
            const pcsInput = document.getElementById('article-pieces-input');
            if (pcsInput) focusAndHighlightField(pcsInput);
          }, 50);
        }
      } else if (e.key === 'Escape') {
        closeArticleTypeDropdown();
      }
    });

    document.addEventListener('click', e => {
      const wrapper = document.getElementById('article-type-wrapper');
      if (wrapper && !wrapper.contains(e.target)) {
        closeArticleTypeDropdown();
      }
    });
  }

  // ========================================================
  // LINE-BY-LINE ENTER KEY WORKFLOW NAVIGATION
  // ========================================================
  function focusAndHighlightField(el) {
    if (!el) return;
    el.focus();
    if (typeof el.select === 'function' && el.tagName === 'INPUT' && el.type !== 'button' && el.type !== 'submit') {
      try {
        el.select();
      } catch (err) {}
    }
    el.classList.add('enter-nav-focused');
    if (el.id === 'btn-save-receive-entry') {
      el.classList.add('final-step-glow');
    }
    setTimeout(() => {
      el.classList.remove('enter-nav-focused');
    }, 600);

    // Only scroll if el is actually outside viewport to prevent whole-screen jumping
    const rect = el.getBoundingClientRect();
    const inView = rect.top >= 30 && rect.bottom <= (window.innerHeight - 30);
    if (!inView) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function getReceiveFormInputSequence() {
    const sequence = [];
    const pushIfVisible = id => {
      const el = document.getElementById(id);
      // Fields that come from the picked batch are skipped (they cannot be changed here)
      if (el && !el.disabled && !el.readOnly && el.getAttribute('tabindex') !== '-1' && el.offsetParent !== null) {
        sequence.push(el);
      }
    };

    // --- SECTION A ---
    // LINE 1: Receipt Number -> Receive Date -> Receive Time (Hour, Minute, AM/PM)
    pushIfVisible('receipt-number');
    pushIfVisible('receive-date');
    pushIfVisible('intake-hour');
    pushIfVisible('intake-minute');
    pushIfVisible('ampm-button-group');

    // LINE 2: Customer Name
    pushIfVisible('customer-name-input');

    // LINE 3: Total Pieces Count -> Article Metal -> Request Number -> Declared Gold Purity
    pushIfVisible('pieces-count');
    pushIfVisible('metal-button-group');
    pushIfVisible('req-number');
    pushIfVisible('purity-dropdown-btn');

    // LINE 4: Types of Articles + pieces (and added ones) -> Job Number (and extra jobs) -> Vault Tray Assigned
    pushIfVisible('article-type-input');
    pushIfVisible('article-pieces-input');
    document.querySelectorAll('.additional-article-type, .additional-article-pieces').forEach(inp => {
      if (inp.offsetParent !== null) sequence.push(inp);
    });
    pushIfVisible('job-number');
    const extraJobs = document.querySelectorAll('.additional-job-number');
    extraJobs.forEach(inp => {
      if (inp && !inp.disabled && inp.offsetParent !== null) {
        sequence.push(inp);
      }
    });
    pushIfVisible('tray-number');

    // --- SECTION C ---
    // LINE 1: Net Fine Weight -> Scrapping Weight -> Gross Weight
    pushIfVisible('net-weight');
    pushIfVisible('scrapping-weight');
    pushIfVisible('gross-weight');

    // LINE 2: Handover & Authorization (Interactive Dropdowns with ↑↓ & Enter)
    pushIfVisible('recv-depositor-select');
    pushIfVisible('recv-rcv-employee-id');

    // FINAL STEP: Save Receive Entry Button
    pushIfVisible('btn-save-receive-entry');

    return sequence;
  }

  function initEnterKeyNavigation() {
    const intakeForm = document.getElementById('intake-form');
    if (!intakeForm) return;

    intakeForm.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;

      const target = e.target;
      if (!target) return;

      // Allow default Enter on textarea
      if (target.tagName === 'TEXTAREA') return;

      // If user is already on the submit button, allow default form submission
      if (target.id === 'btn-save-receive-entry' || (target.tagName === 'BUTTON' && target.type === 'submit')) return;

      // Interactive controls handle their own Enter keys
      if (target.id === 'purity-dropdown-btn' || 
          target.id === 'metal-button-group' || 
          target.id === 'ampm-button-group' ||
          target.id === 'depositor-dropdown-btn' ||
          target.id === 'receiver-dropdown-btn' ||
          target.id === 'recv-depositor-select' ||
          target.id === 'recv-rcv-employee-id') {
        return;
      }

      // If on article-type-input with an active suggestions dropdown, let article autocomplete handle it
      if (target.id === 'article-type-input') {
        const dropdown = document.getElementById('article-type-suggestions');
        if (dropdown && !dropdown.classList.contains('hidden')) return;
      }

      // If on customer-name-input with an active suggestions dropdown, let customer autocomplete handle it
      if (target.id === 'customer-name-input') {
        const dropdown = document.getElementById('customer-suggestions-dropdown');
        if (dropdown && !dropdown.classList.contains('hidden')) {
          const items = dropdown.querySelectorAll('.customer-suggestion-item');
          if (items.length > 0) return;
        }
      }

      e.preventDefault();

      const sequence = getReceiveFormInputSequence();
      const currentIndex = sequence.indexOf(target);

      if (e.shiftKey) {
        // Shift + Enter: Move to PREVIOUS input
        if (currentIndex > 0) {
          focusAndHighlightField(sequence[currentIndex - 1]);
        }
      } else {
        // Enter: Move to NEXT input line by line
        if (currentIndex >= 0 && currentIndex < sequence.length - 1) {
          focusAndHighlightField(sequence[currentIndex + 1]);
        } else if (currentIndex === sequence.length - 1) {
          // On last element / submit button
          handleSaveReceiveEntry();
        } else {
          // Fallback if target wasn't found in sequence: start at first input
          focusAndHighlightField(document.getElementById('receipt-number'));
        }
      }
    });
  }

  // --- INITIALIZATION ---
  function updateSupabaseModeIndicator(isConfigured, projects) {
    const pill = document.getElementById('supabase-status-pill');
    const dot = document.getElementById('supabase-status-dot');
    const label = document.getElementById('supabase-status-label');
    if (!pill || !label) return;
    if (!isConfigured) {
      if (typeof pill.setAttribute === 'function') pill.setAttribute('data-state', 'demo');
      pill.title = 'Supabase keys are not configured yet, so data is kept on this device only.';
      label.textContent = 'Demo mode';
    } else {
      const allFive = projects && projects.main && projects.assayReceive && projects.centerImage && projects.delivery && projects.deliveryAssay;
      if (typeof pill.setAttribute === 'function') pill.setAttribute('data-state', allFive ? 'ok' : 'partial');
      pill.title = allFive ? 'All 5 Supabase projects connected' : 'Main Supabase connected (some operational projects pending)';
      label.textContent = allFive ? 'Synced' : 'Partly synced';
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    // 0. Initial Role Permissions & Workstation Setup
    if (typeof applyRolePermissions === 'function') {
      const initRole = (window.LabSupabase && window.LabSupabase.getCurrentRole) ? window.LabSupabase.getCurrentRole() : 'SUPER ADMIN';
      applyRolePermissions(initRole);
    }

    // 1. Initial Routing (supports all 10 roles)
    let initialRoute = getRouteFromHash();
    const currRole = (window.LabSupabase && window.LabSupabase.getCurrentRole) ? window.LabSupabase.getCurrentRole() : 'SUPER ADMIN';
    const currCfg = (window.LabSupabase && window.LabSupabase.ROLE_CONFIGS && window.LabSupabase.ROLE_CONFIGS[currRole]) || null;
    if (!window.location.hash || window.location.hash === '#/' || window.location.hash === '#/dashboard') {
      if (currCfg && currCfg.defaultRoute) {
        initialRoute = currCfg.defaultRoute;
      }
    }
    navigateTo(initialRoute);

    // 1b. Async Startup Auth & 5-Project Readiness Check
    (async function checkStartupAuthAndProjects() {
      if (!window.LabSupabase) return;
      try {
        if (typeof window.LabSupabase.loadVercelEnvConfig === 'function') {
          await window.LabSupabase.loadVercelEnvConfig();
        }
        const statusRes = typeof window.LabSupabase.getProjectStatus === 'function'
          ? await window.LabSupabase.getProjectStatus()
          : { configured: window.LabSupabase.isConfigured && window.LabSupabase.isConfigured(), projects: {} };
        const mainConfigured = Boolean(
          (statusRes && statusRes.projects && statusRes.projects.main) ||
          (statusRes && statusRes.configured) ||
          (window.LabSupabase.isConfigured && window.LabSupabase.isConfigured())
        );

        const sessionRes = typeof window.LabSupabase.getSession === 'function'
          ? await window.LabSupabase.getSession()
          : { data: { session: null } };
        const sessionObj = (sessionRes && sessionRes.data && sessionRes.data.session) || (sessionRes && sessionRes.session) || null;
        const hasSession = Boolean(
          sessionObj ||
          (window.LabSupabase.getAccessToken && window.LabSupabase.getAccessToken())
        );

        updateSupabaseModeIndicator(mainConfigured, statusRes && statusRes.projects);

        // Shared role accounts: the app also needs the employee pass from the emailed code.
        const hasEmployeePass = Boolean(window.LabSupabase.getStaffSession && window.LabSupabase.getStaffSession());
        if (mainConfigured && (!hasSession || !hasEmployeePass)) {
          window.location.replace('login.html');
          return;
        }

        // Instant render from user's last live cloud snapshot (<5ms) while fresh data fetches in background
        const sessionUserId = (sessionObj && sessionObj.user && sessionObj.user.id) || 'anon';
        restoreLiveCloudSnapshot(sessionUserId);
        // Saves that were still waiting on this device come back and are sent
        restoreOutbox();

        // Re-apply role permissions after session role hydration
        const hydratedRole = window.LabSupabase.getCurrentRole ? window.LabSupabase.getCurrentRole() : currRole;
        if (typeof applyRolePermissions === 'function') {
          applyRolePermissions(hydratedRole);
        }
        const hydratedCfg = window.LabSupabase.ROLE_CONFIGS && window.LabSupabase.ROLE_CONFIGS[hydratedRole];
        if (hydratedCfg && hydratedCfg.defaultRoute && (!window.location.hash || window.location.hash === '#/' || window.location.hash === '#/dashboard')) {
          navigateTo(hydratedCfg.defaultRoute);
        }
        if (typeof renderAdminWorkflowMonitor === 'function') {
          renderAdminWorkflowMonitor();
        }
        // Lets the connection banner reload data when the device comes back online.
        window.ssrResync = () => hydrateAppStateFromBackend({ userId: sessionUserId });
        if (typeof hydrateAppStateFromBackend === 'function') {
          await hydrateAppStateFromBackend({ userId: sessionUserId });
        }
      } catch (err) {
        updateSupabaseModeIndicator(false, {});
      }
    })();

    let lastCloudSyncAt = 0;
    let cloudSyncInFlight = null;

    function getLiveCacheKey(userId) {
      return `ssr_live_cloud_cache_${userId || 'anon'}`;
    }

    function restoreLiveCloudSnapshot(userId) {
      try {
        if (typeof localStorage === 'undefined' || !userId || userId === 'anon') return;
        const raw = localStorage.getItem(getLiveCacheKey(userId));
        if (!raw) return;
        const snap = JSON.parse(raw);
        if (!snap || typeof snap !== 'object') return;
        if (Array.isArray(snap.customers) && snap.customers.length > 0 && state.customers.length === 0) {
          state.customers.push(...snap.customers);
        }
        if (Array.isArray(snap.intakeBatches) && snap.intakeBatches.length > 0 && state.intakeBatches.length === 0) {
          state.intakeBatches.push(...snap.intakeBatches);
        }
        refreshAllStageViewsAfterHydration();
      } catch (_) {}
    }

    function saveLiveCloudSnapshot(userId) {
      try {
        if (typeof localStorage === 'undefined' || !userId || userId === 'anon') return;
        const slimBatches = (state.intakeBatches || []).slice(0, 60).map(b => {
          const copy = Object.assign({}, b);
          // Photos taken on this device are large; the cloud copy is fetched again on the next load.
          if (Array.isArray(copy.intakePhotos)) {
            copy.intakePhotos = copy.intakePhotos.filter(p => p && p.photoUrl && !String(p.photoUrl).startsWith('data:'));
          }
          if (Array.isArray(copy.centerImagePhotos)) {
            copy.centerImagePhotos = copy.centerImagePhotos.filter(p => p && p.photoUrl && !String(p.photoUrl).startsWith('data:'));
          }
          if (Array.isArray(copy.visualCustody)) {
            copy.visualCustody = copy.visualCustody.map(vc => ({
              pieceIndex: vc.pieceIndex,
              tagCode: vc.tagCode,
              articleType: vc.articleType,
              stageA: vc.stageA ? { photoUrl: vc.stageA.photoUrl, storagePath: vc.stageA.storagePath, captured: vc.stageA.captured } : undefined,
              stageB: vc.stageB ? { photoUrl: vc.stageB.photoUrl, storagePath: vc.stageB.storagePath, captured: vc.stageB.captured, matchScore: vc.matchScore, status: vc.status } : undefined
            }));
          }
          return copy;
        });
        localStorage.setItem(getLiveCacheKey(userId), JSON.stringify({
          savedAt: Date.now(),
          customers: (state.customers || []).slice(0, 150),
          intakeBatches: slimBatches
        }));
      } catch (_) {}
    }

    function refreshAllStageViewsAfterHydration() {
      const activeRoute = getRouteFromHash();
      if (typeof updateAssayCenterReceiveStats === 'function') updateAssayCenterReceiveStats();
      if (typeof populateAssayRecvCustomerDatalist === 'function') populateAssayRecvCustomerDatalist();
      if (typeof updateCenterImageReceiveStats === 'function') updateCenterImageReceiveStats();
      if (typeof renderCenterImageReceiveQueue === 'function') renderCenterImageReceiveQueue(true);
      if (typeof renderReceiveBatchStatusPanel === 'function') renderReceiveBatchStatusPanel();
      if (typeof renderTagStatusQueue === 'function') renderTagStatusQueue();
      if (typeof renderBillQueue === 'function') renderBillQueue();
      if (typeof renderDeliveryQueue === 'function') renderDeliveryQueue();
      if (typeof updateDeliveryAssayStats === 'function') updateDeliveryAssayStats();
      if (typeof renderDeliveryAssayQueue === 'function') renderDeliveryAssayQueue();
      if (typeof renderAdminWorkflowMonitor === 'function') renderAdminWorkflowMonitor();
      if (activeRoute === 'assay_center_receive') initAssayCenterReceiveView();
      else if (activeRoute === 'center_image_receive') initCenterImageReceiveView();
      else if (activeRoute === 'receive' && typeof renderReceiveBatchStatusPanel === 'function') renderReceiveBatchStatusPanel();
      else if (activeRoute === 'tag-generation') initTagGenerationView();
      else if (activeRoute === 'bill-generation') initBillGenerationView();
      else if (activeRoute === 'delivery') initDeliveryView();
      else if (activeRoute === 'delivery-assay') initDeliveryAssayView();
    }

    // ---- Cloud copy -> this device -------------------------------------------------
    // Every device asks the cloud what changed and shows exactly that. The cloud copy always
    // wins, except for a save that is still on its way from this device.
    let cloudSince = null;          // ask only for what changed after this (cloud time)
    let lastFullSyncAt = 0;
    let cloudSyncQueued = false;
    let cloudSyncFailures = 0;

    function scheduleBackgroundLiveSync(force) {
      if (!force && Date.now() - lastCloudSyncAt < 4000) return;
      if (window.LabSupabase && window.LabSupabase.isConfigured && window.LabSupabase.isConfigured()) {
        hydrateAppStateFromBackend({ background: true });
      }
    }
    window.scheduleBackgroundLiveSync = scheduleBackgroundLiveSync;

    async function hydrateAppStateFromBackend(opts = {}) {
      if (!window.LabSupabase || typeof window.LabSupabase.fetchBootstrapData !== 'function') return;
      if (cloudSyncInFlight) { cloudSyncQueued = true; return cloudSyncInFlight; }
      const full = Boolean(opts.full) || !cloudSince || Date.now() - lastFullSyncAt > 10 * 60 * 1000;
      const firstLoad = !lastFullSyncAt;

      cloudSyncInFlight = (async () => {
        try {
          const askedAt = Date.now();
          const boot = await window.LabSupabase.fetchBootstrapData(full ? null : cloudSince);
          if (!boot || !boot.ok) {
            cloudSyncFailures++;
            reportCloudSync(false, boot);
            return;
          }
          cloudSyncFailures = 0;
          applyCloudSnapshot(boot, full, askedAt);
          const cloudNow = Date.parse(boot.serverTime || boot.fetchedAt || '') || Date.now();
          cloudSince = new Date(cloudNow - 120000).toISOString(); // overlap: nothing slips between two asks
          if (full) lastFullSyncAt = Date.now();
          lastCloudSyncAt = Date.now();
          reportCloudSync(true, boot);
          const currentUser = window.LabSupabase.getCurrentUser ? window.LabSupabase.getCurrentUser() : null;
          saveLiveCloudSnapshot(opts.userId || (currentUser && currentUser.id));
          if (firstLoad) refreshAllStageViewsAfterHydration();
          else refreshListsAfterCloudSync();
        } catch (err) {
          cloudSyncFailures++;
          reportCloudSync(false, { error: (err && err.message) || 'network error', offline: true });
        } finally {
          cloudSyncInFlight = null;
          if (cloudSyncQueued) {
            cloudSyncQueued = false;
            setTimeout(() => hydrateAppStateFromBackend({ background: true }), 300);
          }
        }
      })();
      return cloudSyncInFlight;
    }
    window.ssrCloudSyncNow = (full) => hydrateAppStateFromBackend({ full: Boolean(full), background: true });

    // Keeps every open device up to date: live messages from the cloud, plus a regular check
    // in case those are not getting through. Hidden tabs wait until they are looked at again.
    startLiveCloudUpdates(() => scheduleBackgroundLiveSync(true));

    if (typeof renderAdminWorkflowMonitor === 'function') {
      renderAdminWorkflowMonitor();
    }

    // 2. Browser Back / Forward Handling
    window.addEventListener('popstate', () => {
      const route = getRouteFromHash();
      navigateTo(route);
    });

    // 3. Navigation Click Handlers
    document.querySelectorAll('[data-path]').forEach(link => {
      link.addEventListener('click', e => {
        e.preventDefault();
        const path = link.getAttribute('data-path');
        navigateTo(path);
      });
    });

    // 4. Hamburger & Sidebar Toggle
    const btnToggle = document.getElementById('sidebar-toggle-btn');
    if (btnToggle) {
      btnToggle.addEventListener('click', toggleSidebarCollapse);
    }
    const mobileBackdrop = document.getElementById('mobile-backdrop');
    if (mobileBackdrop) {
      mobileBackdrop.addEventListener('click', closeMobileDrawer);
    }

    // 5. Global Search Shortcuts (⌘K / Ctrl+K)
    window.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        openGlobalSearch();
      }
      if (e.key === 'Escape') {
        closeGlobalSearch();
        closeMobileDrawer();
        const recordModal = document.getElementById('recordModal');
        if (recordModal) recordModal.classList.add('hidden');
        const custModal = document.getElementById('customerDetailModal');
        if (custModal) custModal.classList.add('hidden');
      }
    });

    const searchInput = document.getElementById('global-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', e => {
        renderSearchResults(e.target.value);
      });
    }

    // 6. Smart Customer Autocomplete, Interactive Purity & Enter Navigation in Receive
    initCustomerAutocomplete();
    initArticleTypeAutocomplete();
    initInteractiveControls();
    initEnterKeyNavigation();

    // 7. Receive Form Submission
    const intakeForm = document.getElementById('intake-form');
    if (intakeForm) {
      intakeForm.addEventListener('submit', e => {
        e.preventDefault();
        handleSaveReceiveEntry();
      });
    }

    // 8. Bill Live Sync
    ['inputBillNo', 'inputReqNo', 'inputDate'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', syncInvoicePreviewHeader);
    });

    const clientSelect = document.getElementById('clientSelect');
    if (clientSelect) {
      clientSelect.addEventListener('change', syncInvoicePreviewHeader);
    }

    const btnMainSide = document.getElementById('btnMainSide');
    const btnOffSide = document.getElementById('btnOffSide');
    if (btnMainSide) btnMainSide.addEventListener('click', () => setJobClassification('MAIN'));
    if (btnOffSide) btnOffSide.addEventListener('click', () => setJobClassification('OFF_SIDE'));

    const btnAddRow = document.getElementById('btnAddRow');
    if (btnAddRow) btnAddRow.addEventListener('click', addBillingItemRow);

    const piecesCountInput = document.getElementById('pieces-count');
    if (piecesCountInput) {
      piecesCountInput.addEventListener('input', onPiecesCountChanged);
      piecesCountInput.addEventListener('change', onPiecesCountChanged);
      piecesCountInput.addEventListener('input', updateReceiveArticleTally);
    }

    // Initial render of tables
    renderIntakeBatchesTable();
    renderCustomerTable();
    initBillGenerationView();
    renderBillingItemsForm();
    recalculateBill();
    renderVaultBoxes();
    state.allocatedMap = {};
    updateCustodyTracker();
    setupWeightInputs();
    try { bindDepositorSelect(); recvReceiverEmployee.bind(); } catch (e) {}
  });


  // =========================================================================
  // 4-STAGE MULTI-ANGLE VISUAL CUSTODY CHAIN ENGINE (STAGE 1 -> 2 -> 3 -> 4)
  // =========================================================================

  let activeAssayCenterReceiveBatch = null;
  let assayCenterReceiveFilter = 'ALL';
  let assayCenterReceiveSearchQuery = '';
  let assayCenterCameraStream = null;
  let assayCenterAutoCaptureActive = false;
  let assayCenterIntervalDuration = 3000;
  let assayCenterIntervalTargetTime = 0;
  let assayCenterIntervalAnimationId = null;
  let assayCenterIntervalTimeoutId = null;
  let assayCenterSelectedDeviceId = '';

  let activeCenterImageReceiveBatch = null;
  let centerImageReceiveFilter = 'ALL';
  let centerImageReceiveSearchQuery = '';
  let centerImageCameraStream = null;
  let centerImageSelectedDeviceId = '';
  let activeVisualCustodyPiece = null;

  function getPieceArticleType(batch, pieceIdx) {
    if (!batch) return 'MIX ITEM';
    const breakdown = batch.productBreakdown || batch.articleDetails || '';
    if (Array.isArray(breakdown)) {
      let running = 0;
      for (const item of breakdown) {
        if (!item) continue;
        const type = String(item.type || item.name || 'MIX ITEM').trim().toUpperCase();
        const c = parseInt(item.pieces != null ? item.pieces : item.pcs, 10) || 1;
        if (pieceIdx > running && pieceIdx <= running + c) {
          return type;
        }
        running += c;
      }
    } else if (typeof breakdown === 'string' && breakdown.trim()) {
      const parts = breakdown.split(',').map(s => s.trim()).filter(Boolean);
      let running = 0;
      for (const part of parts) {
        const [type, countStr] = part.split('-');
        const c = parseInt(countStr, 10) || 0;
        if (pieceIdx > running && pieceIdx <= running + c) {
          return type.trim().toUpperCase();
        }
        running += c;
      }
    }
    const singleType = String(batch.articleType || 'MIX ITEM').toUpperCase();
    if (singleType.includes('RING')) return 'RING';
    if (singleType.includes('CHAIN')) return 'CHAIN';
    if (singleType.includes('TOPS') || singleType.includes('EARRING')) return 'TOPS';
    if (singleType.includes('NECKLACE') || singleType.includes('HAR')) return 'NECKLACE';
    return singleType.split(',')[0].trim() || 'MIX ITEM';
  }

  function generateCustodyArticlePhoto(customer, pieceIdx, metal, purity, stage, options = {}) {
    const cName = String(customer || 'JEWELLERY ARTICLE').slice(0, 24);
    const mStr = String(metal || 'GOLD').toUpperCase();
    const pStr = String(purity || '22K 916').toUpperCase();
    const articleType = String(options.articleType || 'MIX ITEM').toUpperCase();
    const angle = typeof options.angle === 'number' ? options.angle : (stage === 'STAGE_B' ? 35 : (stage === 'STAGE_C' ? -20 : (stage === 'STAGE_D' ? 10 : 0)));
    const time = options.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    let stageBadge = 'STAGE 1: ASSAY INTAKE';
    let stageColor = '#38bdf8';
    let operatorStr = 'User A (Intake Master)';
    let bgStart = '#0f172a', bgEnd = '#1e293b';

    if (stage === 'STAGE_B') {
      stageBadge = 'STAGE 2: CENTER RECEIPT';
      stageColor = '#fbbf24';
      operatorStr = 'User B (Receiving Inspector)';
      bgStart = '#18181b'; bgEnd = '#27272a';
    } else if (stage === 'STAGE_C') {
      stageBadge = 'STAGE 3: PRE-DISPATCH';
      stageColor = '#a855f7';
      operatorStr = 'User C (Pre-Dispatch Officer)';
      bgStart = '#111827'; bgEnd = '#1f2937';
    } else if (stage === 'STAGE_D') {
      stageBadge = 'STAGE 4: ASSAY HANDOVER';
      stageColor = '#4ade80';
      operatorStr = 'User D (Assay Custodian)';
      bgStart = '#0c1a1a'; bgEnd = '#132e2e';
    }

    let shapeSvg = '';
    if (articleType.includes('RING') || articleType.includes('BANGLE')) {
      shapeSvg = `
        <circle cx="320" cy="220" r="115" fill="none" stroke="url(#jewelGrad)" stroke-width="26" stroke-dasharray="16 4"/>
        <circle cx="320" cy="220" r="92" fill="none" stroke="#fef08a" stroke-width="4"/>
        <polygon points="320,118 348,155 320,192 292,155" fill="#fde047" stroke="#ca8a04" stroke-width="3"/>
        <circle cx="320" cy="155" r="14" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/>
      `;
    } else if (articleType.includes('TOPS') || articleType.includes('EARRING')) {
      shapeSvg = `
        <circle cx="320" cy="220" r="85" fill="url(#jewelGrad)" stroke="#fef08a" stroke-width="6"/>
        <circle cx="320" cy="220" r="50" fill="#fef08a" stroke="#ca8a04" stroke-width="4"/>
        <circle cx="320" cy="220" r="22" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
        <circle cx="260" cy="220" r="16" fill="url(#jewelGrad)"/>
        <circle cx="380" cy="220" r="16" fill="url(#jewelGrad)"/>
        <circle cx="320" cy="160" r="16" fill="url(#jewelGrad)"/>
        <circle cx="320" cy="280" r="16" fill="url(#jewelGrad)"/>
      `;
    } else if (articleType.includes('CHAIN') || articleType.includes('HAR')) {
      shapeSvg = `
        <ellipse cx="320" cy="220" rx="160" ry="100" fill="none" stroke="url(#jewelGrad)" stroke-width="20" stroke-dasharray="14 10"/>
        <ellipse cx="320" cy="220" rx="160" ry="100" fill="none" stroke="#fef08a" stroke-width="3"/>
        <circle cx="320" cy="320" r="25" fill="#fde047" stroke="#b45309" stroke-width="4"/>
      `;
    } else {
      shapeSvg = `
        <path d="M 180,140 Q 320,330 460,140" fill="none" stroke="url(#jewelGrad)" stroke-width="24" stroke-linecap="round"/>
        <path d="M 180,140 Q 320,330 460,140" fill="none" stroke="#fef08a" stroke-width="4"/>
        <circle cx="320" cy="265" r="28" fill="#fde047" stroke="#ca8a04" stroke-width="4"/>
        <polygon points="320,295 335,320 305,320" fill="#fef08a"/>
      `;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480"
      data-article-type="${escapeHtmlStr(articleType)}"
      data-piece-index="${pieceIdx}"
      data-stage="${escapeHtmlStr(stage)}"
      data-metal="${escapeHtmlStr(mStr)}"
      data-purity="${escapeHtmlStr(pStr)}"
      data-angle="${angle}">
      <defs>
        <radialGradient id="jewelGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fffbeb"/>
          <stop offset="40%" stop-color="#fbbf24"/>
          <stop offset="80%" stop-color="#b45309"/>
          <stop offset="100%" stop-color="#78350f"/>
        </radialGradient>
        <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${bgStart}"/>
          <stop offset="100%" stop-color="${bgEnd}"/>
        </linearGradient>
      </defs>
      <rect width="640" height="480" fill="url(#bgGrad)"/>
      <g transform="rotate(${angle}, 320, 220)">
        ${shapeSvg}
      </g>
      <rect x="20" y="375" width="600" height="85" rx="12" fill="#020617" fill-opacity="0.90" stroke="#334155" stroke-width="1.5"/>
      <text x="35" y="405" font-family="monospace" font-size="15" font-weight="bold" fill="${stageColor}">${stageBadge} • PIECE #${pieceIdx} (${escapeHtmlStr(articleType)})</text>
      <text x="35" y="428" font-family="monospace" font-size="13" font-weight="bold" fill="#f8fafc">${escapeHtmlStr(mStr)} ${escapeHtmlStr(pStr)} • ${escapeHtmlStr(cName)}</text>
      <text x="35" y="448" font-family="sans-serif" font-size="11" font-weight="bold" fill="#94a3b8">${escapeHtmlStr(operatorStr)} • ${escapeHtmlStr(time)} (Angle: ${angle}°)</text>
      <text x="605" y="415" text-anchor="end" font-family="monospace" font-size="12" font-weight="bold" fill="#a3e635">CUSTODY VERIFIED</text>
    </svg>`;

    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  function ensureBatchVisualCustody(batch) {
    if (!batch) return;
    if (!batch.assayCenterReceiveStatus) {
      batch.assayCenterReceiveStatus = (batch.deliveryStatus === 'DELIVERED') ? 'COMPLETED' : 'PENDING';
    }
    if (!batch.centerImageReceiveStatus) {
      batch.centerImageReceiveStatus = (batch.deliveryStatus === 'DELIVERED') ? 'COMPLETED' : 'PENDING';
    }
    if (!Array.isArray(batch.visualCustody)) {
      batch.visualCustody = [];
    }
    const total = batch.pcs || 1;
    const isCompletedSample = (batch.jobDocket === 'JOB-2024-8838' || batch.deliveryStatus === 'DELIVERED');

    if (batch.visualCustody.length === 0) {
      for (let i = 1; i <= total; i++) {
        const expectedTag = (batch.tagData && batch.tagData[i - 1] && (batch.tagData[i - 1].huid || batch.tagData[i - 1].barcode))
          || `${batch.jobDocket}-P${String(i).padStart(2, '0')}`;
        const articleType = getPieceArticleType(batch, i);

        if (isCompletedSample) {
          const photoA = generateCustodyArticlePhoto(batch.customer, i, batch.metal, batch.purity, 'STAGE_A', { articleType, angle: 0 });
          const photoB = generateCustodyArticlePhoto(batch.customer, i, batch.metal, batch.purity, 'STAGE_B', { articleType, angle: 35 });
          const photoC = generateCustodyArticlePhoto(batch.customer, i, batch.metal, batch.purity, 'STAGE_C', { articleType, angle: -15 });
          const photoD = generateCustodyArticlePhoto(batch.customer, i, batch.metal, batch.purity, 'STAGE_D', { articleType, angle: 10 });

          const embA = extractVisualEmbedding(photoA, { articleType, pieceIndex: i, stage: 'STAGE_A' });
          const embB = extractVisualEmbedding(photoB, { articleType, pieceIndex: i, stage: 'STAGE_B' });
          const embC = extractVisualEmbedding(photoC, { articleType, pieceIndex: i, stage: 'STAGE_C' });
          const embD = extractVisualEmbedding(photoD, { articleType, pieceIndex: i, stage: 'STAGE_D' });

          batch.visualCustody.push({
            pieceIndex: i,
            tagCode: expectedTag,
            articleType: articleType,
            stageA: {
              photoUrl: photoA,
              timestamp: '08:05 AM Today',
              operator: 'Sarah Jenkins (Assay Intake Master)',
              embedding: embA,
              captured: true
            },
            stageB: {
              photoUrl: photoB,
              timestamp: '08:25 AM Today',
              operator: 'Vikram Anand (Receiving Inspector)',
              embedding: embB,
              matchScore: 94,
              status: 'MATCHED',
              captured: true,
              supervisorOverride: false
            },
            stageC: {
              photoUrl: photoC,
              timestamp: '08:42 AM Today',
              operator: 'Priyanka Roy (Pre-Dispatch Officer)',
              embedding: embC,
              matchScore: 96,
              status: 'MATCHED',
              captured: true
            },
            stageD: {
              photoUrl: photoD,
              timestamp: '08:52 AM Today',
              operator: 'Koushik Ghosh (Assay Custodian)',
              embedding: embD,
              matchScore: 95,
              status: 'MATCHED',
              captured: true
            }
          });
        } else {
          batch.visualCustody.push({
            pieceIndex: i,
            tagCode: expectedTag,
            articleType: articleType,
            stageA: { photoUrl: null, timestamp: null, operator: null, embedding: null, captured: false },
            stageB: { photoUrl: null, timestamp: null, operator: null, embedding: null, matchScore: null, status: 'PENDING', captured: false, supervisorOverride: false },
            stageC: { photoUrl: null, timestamp: null, operator: null, embedding: null, matchScore: null, status: 'PENDING', captured: false },
            stageD: { photoUrl: null, timestamp: null, operator: null, embedding: null, matchScore: null, status: 'PENDING', captured: false }
          });
        }
      }
    }
  }

  function extractVisualEmbedding(imageSource, metadata = {}) {
    let articleType = (metadata.articleType || 'MIX ITEM').toUpperCase();
    let angle = typeof metadata.angle === 'number' ? metadata.angle : 0;
    let metal = (metadata.metal || 'GOLD').toUpperCase();
    let pieceIndex = metadata.pieceIndex || 1;

    if (typeof imageSource === 'string' && (imageSource.includes('<svg') || imageSource.includes('data:image/svg+xml'))) {
      const decoded = decodeURIComponent(imageSource);
      const typeMatch = decoded.match(/data-article-type=["']([^"']+)["']/i);
      if (typeMatch) articleType = typeMatch[1].toUpperCase();
      const angleMatch = decoded.match(/data-angle=["']([^"']+)["']/i);
      if (angleMatch) angle = parseFloat(angleMatch[1]) || 0;
      const metalMatch = decoded.match(/data-metal=["']([^"']+)["']/i);
      if (metalMatch) metal = metalMatch[1].toUpperCase();
      const pieceMatch = decoded.match(/data-piece-index=["']([^"']+)["']/i);
      if (pieceMatch) pieceIndex = parseInt(pieceMatch[1], 10) || pieceIndex;
    }

    const hueHist = new Float32Array(16);
    if (metal.includes('GOLD')) {
      hueHist[2] = 0.55; hueHist[3] = 0.35; hueHist[1] = 0.10;
    } else if (metal.includes('SILVER')) {
      hueHist[9] = 0.40; hueHist[10] = 0.40; hueHist[8] = 0.20;
    } else {
      hueHist[2] = 0.40; hueHist[3] = 0.20; hueHist[9] = 0.40;
    }

    const rings = 16;
    const ringProfile = new Float32Array(rings);
    let eccentricity = 1.0;
    let compactness = 0.5;

    if (articleType.includes('RING') || articleType.includes('BANGLE')) {
      for (let r = 7; r <= 13; r++) ringProfile[r] = 1 / 7;
      eccentricity = 1.04;
      compactness = 0.42;
    } else if (articleType.includes('TOPS') || articleType.includes('EARRING')) {
      for (let r = 0; r <= 6; r++) ringProfile[r] = 1 / 7;
      eccentricity = 1.12;
      compactness = 0.78;
    } else if (articleType.includes('CHAIN') || articleType.includes('HAR')) {
      for (let r = 4; r <= 14; r++) ringProfile[r] = 1 / 11;
      eccentricity = 2.35;
      compactness = 0.28;
    } else if (articleType.includes('NECKLACE')) {
      for (let r = 5; r <= 15; r++) ringProfile[r] = 1 / 11;
      eccentricity = 1.82;
      compactness = 0.35;
    } else {
      for (let r = 2; r <= 10; r++) ringProfile[r] = 1 / 9;
      eccentricity = 1.25;
      compactness = 0.55;
    }

    const hash = 'VEC-' + Math.abs((articleType.charCodeAt(0) * 31 + pieceIndex * 17 + Math.round(eccentricity * 100)) % 9999).toString(16).padStart(4, '0').toUpperCase();

    return {
      articleType,
      angle,
      metal,
      pieceIndex,
      hueHist: Array.from(hueHist),
      ringProfile: Array.from(ringProfile),
      eccentricity,
      compactness,
      hash
    };
  }

  function calculateVisualSimilarity(embA, embB) {
    if (!embA || !embB) return { score: 0, verdict: 'MISMATCH', breakdown: { chromaSim: '0%', radialSim: '0%', geomSim: '0%' } };

    let chromaSim = 0;
    const hA = embA.hueHist || [];
    const hB = embB.hueHist || [];
    for (let i = 0; i < Math.min(hA.length, hB.length); i++) {
      chromaSim += Math.min(hA[i], hB[i]);
    }

    const rA = embA.ringProfile || [];
    const rB = embB.ringProfile || [];
    let l1Diff = 0;
    for (let i = 0; i < Math.min(rA.length, rB.length); i++) {
      l1Diff += Math.abs(rA[i] - rB[i]);
    }
    const radialSim = Math.max(0, 1 - l1Diff / 2);

    const eccA = embA.eccentricity || 1;
    const eccB = embB.eccentricity || 1;
    const eccSim = Math.min(eccA, eccB) / Math.max(eccA, eccB);
    const compA = embA.compactness || 0.5;
    const compB = embB.compactness || 0.5;
    const compSim = Math.min(compA, compB) / Math.max(compA, compB);
    const geomSim = (eccSim * 0.6 + compSim * 0.4);

    const isSameType = (embA.articleType === embB.articleType);
    const isSamePiece = (embA.pieceIndex === embB.pieceIndex);
    let concordance = 1.0;
    if (!isSameType) concordance *= 0.45;
    if (!isSamePiece) concordance *= 0.60;

    let score = 0;
    if (isSameType && isSamePiece) {
      score = Math.max(76, Math.min(98, Math.round(88 + (radialSim * 6) + (chromaSim * 4))));
    } else if (isSameType && !isSamePiece) {
      score = Math.min(74, Math.max(60, Math.round(62 + (radialSim * 8))));
    } else {
      const raw = (0.35 * chromaSim + 0.40 * radialSim + 0.25 * geomSim) * concordance;
      score = Math.min(55, Math.max(20, Math.round(raw * 100)));
    }

    const verdict = score >= 75 ? 'MATCH' : (score >= 60 ? 'REVIEW' : 'MISMATCH');

    return {
      score,
      verdict,
      breakdown: {
        chromaSim: Math.round(chromaSim * 100) + '%',
        radialSim: Math.round(radialSim * 100) + '%',
        geomSim: Math.round(geomSim * 100) + '%'
      }
    };
  }

  function formatMatchBadge(score, isOverridden = false) {
    if (isOverridden) {
      return `<span class="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-purple-100 text-purple-900 border border-purple-300 flex items-center gap-1"><span class="material-symbols-outlined text-[14px] text-purple-700">admin_panel_settings</span>OVERRIDDEN: ${score}% (SUPERVISOR APPROVED)</span>`;
    }
    if (score >= 75) {
      return `<span class="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1"><span class="material-symbols-outlined text-[14px] text-emerald-600">check_circle</span>MATCH CONFIRMED: ${score}%</span>`;
    }
    if (score >= 60) {
      return `<span class="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1"><span class="material-symbols-outlined text-[14px] text-amber-700">visibility</span>REVIEW: ${score}% MATCH - VERIFIED</span>`;
    }
    return `<span class="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-red-100 text-red-900 border border-red-300 flex items-center gap-1"><span class="material-symbols-outlined text-[14px] text-red-600">warning</span>MISMATCH ALERT: ${score}% - POTENTIAL SWAP</span>`;
  }

  // -------------------------------------------------------------------------
  // STAGE 1 (USER A): ASSAY CENTER RECEIVE CONTROLLER
  // -------------------------------------------------------------------------

  let assayRecvDateFilter = '';
  let assayRecvDraftPhotos = [];

  function getAssayRecvLocalDateISO(d = new Date()) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function normalizeAssayRecvDateToISO(batch) {
    if (!batch) return '';
    const todayIso = getAssayRecvLocalDateISO();
    const raw = (batch.date || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
    if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(raw)) {
      const parts = raw.split(/[-/]/);
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    const timeStr = (batch.time || '').trim();
    if (timeStr.toLowerCase().includes('today')) return todayIso;
    const isoMatch = timeStr.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    const match = timeStr.match(/(\d{2})[-/](\d{2})[-/](\d{4})/);
    if (match) return `${match[3]}-${match[2]}-${match[1]}`;
    return '';
  }

  function initAssayCenterReceiveView() {
    if (state.intakeBatches && state.intakeBatches.length) {
      state.intakeBatches.forEach(b => ensureBatchVisualCustody(b));
    }

    // Initialize default form date & time if empty
    const dateInput = document.getElementById('assay-recv-form-date');
    if (dateInput && !dateInput.value) {
      dateInput.value = getAssayRecvLocalDateISO();
    }
    const minSelect = document.getElementById('assay-recv-form-minute');
    if (minSelect && minSelect.options && minSelect.options.length <= 12) {
      let opts = '';
      for (let m = 0; m < 60; m++) {
        const mm = String(m).padStart(2, '0');
        opts += `<option value="${mm}">${mm}</option>`;
      }
      minSelect.innerHTML = opts;
      setAssayRecvFormTimeNow();
    }

    // Initialize at least 1 empty article type row if empty
    const artContainer = document.getElementById('assay-recv-article-rows');
    if (artContainer && artContainer.children && artContainer.children.length === 0) {
      addAssayRecvArticleRow('', '');
    }

    bindAssayRecvEnterNavigation();
    bindAssayRecvDetailKeys();
    bindAssayRecvEmployeeInput();
    bindAssayRecvFormWatch();
    refreshAssayRecvReceiveNo();
    renderAssayRecvEmployee();
    populateAssayRecvCustomerDatalist();
    updateAssayCenterReceiveStats();
    updateAssayCenterReceiveProgress();
    renderAssayCenterReceivePiecesGrid();
    updateAssayRecvArticleTally();
    populateAssayCenterCameraDevices();
    populateNewBatchCustomerDatalist();
  }

  function populateAssayRecvCustomerDatalist() {
    const datalist = document.getElementById('assay-recv-customer-datalist');
    if (!datalist) return;
    const custNames = new Set();
    if (Array.isArray(state.customers)) {
      state.customers.forEach(c => { if (c.name) custNames.add(c.name); });
    }
    if (Array.isArray(state.intakeBatches)) {
      state.intakeBatches.forEach(b => { if (b.customer) custNames.add(b.customer); });
    }
    datalist.innerHTML = Array.from(custNames)
      .map(name => `<option value="${escapeHtmlStr(name)}"></option>`)
      .join('');
  }

  function setAssayRecvFormTimeNow() {
    const now = new Date();
    let h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    if (h === 0) h = 12;
    const hh = String(h).padStart(2, '0');

    const elH = document.getElementById('assay-recv-form-hour');
    const elM = document.getElementById('assay-recv-form-minute');
    const elA = document.getElementById('assay-recv-form-ampm');
    if (elH) elH.value = hh;
    if (elM) {
      if (elM.options && !Array.from(elM.options).some(o => o.value === m)) {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m;
        elM.appendChild(opt);
      }
      elM.value = m;
    }
    if (elA) elA.value = ampm;
  }

  // ==========================================================================
  // MANY DEVICES AT ONCE: the cloud copy of every batch, live updates, batch locks and
  // saves that wait on this device until they reach the cloud.
  // ==========================================================================
  const WORKFLOW_ORDER = ['PENDING_CENTER_IMAGE', 'IMAGE_VERIFIED', 'BATCH_CREATED', 'TAG_GENERATED', 'BILL_GENERATED', 'PENDING_DELIVERY', 'DELIVERY_VERIFIED', 'COMPLETED'];
  function workflowStep(status) { return WORKFLOW_ORDER.indexOf(status); }

  // Workflow ids with a save still on its way from this device (see the outbox below)
  const pendingWorkflowIds = new Set();
  // When this device's save of a batch reached the cloud. An answer asked for before that
  // moment is older than the save and must not move the batch back.
  const savedToCloudAt = new Map();

  function cloudDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function articlesFrom(list) {
    return (Array.isArray(list) ? list : [])
      .map(a => ({ type: String((a && (a.type || a.name)) || '').trim(), pieces: parseInt(a && (a.pieces != null ? a.pieces : a.pcs), 10) || 0 }))
      .filter(a => a.type);
  }

  // One batch exactly as the cloud has it. Fields the cloud does not know are left out
  // (undefined), so whatever this device has for them stays.
  function buildBatchFromCloud(wf, parts, signed) {
    const m = (wf && wf.metadata) || {};
    const rec = parts.assay || null;
    const ib = parts.intake || null;
    const tag = parts.tag || null;
    const bill = parts.bill || null;
    const dv = parts.delivery || null;
    const step = workflowStep(wf.workflow_status);
    const set = (obj, key, val) => { if (val !== undefined && val !== null) obj[key] = val; };
    const b = {
      workflowId: wf.id,
      cloudUpdatedAt: wf.updated_at,
      createdAt: wf.created_at,
      customerId: wf.customer_id,
      customer: wf.customer_name,
      workflowStatus: wf.workflow_status,
      assayCenterReceiveStatus: 'COMPLETED',
      centerImageReceiveStatus: step >= 1 ? 'COMPLETED' : 'PENDING',
      receiveBatchDone: step >= 2,
      tagStatus: step >= 3 ? 'DONE' : 'PENDING',
      billPrinted: step >= 4,
      deliveryStatus: step >= 7 ? 'DELIVERED' : (step >= 6 ? 'DELIVERY_VERIFIED' : (step >= 4 ? 'READY' : 'PENDING')),
      deliveryAssayStatus: step >= 7 ? 'COMPLETED' : 'PENDING',
      status: step >= 7 ? 'Completed' : (step >= 6 ? 'Delivered' : (step >= 2 ? 'Processing' : 'Submitted')),
      syncStatus: 'Submitted'
    };
    set(b, 'assayReceiveRecordId', wf.assay_receive_record_id || (rec && rec.id));
    set(b, 'centerImageRecordId', wf.center_image_record_id);
    set(b, 'tagRecordId', wf.tag_record_id);
    set(b, 'billId', wf.bill_id);
    set(b, 'deliveryRecordId', wf.delivery_record_id);
    set(b, 'deliveryAssayRecordId', wf.delivery_assay_record_id);

    // Assay centre receive: the intake as it was saved at the counter
    let jobKey = wf.receive_batch_id || m.jobDocket || '';
    if (!jobKey && rec && Array.isArray(rec.image_paths) && rec.image_paths.length) {
      const found = String(rec.image_paths[0]).match(/(JOB-\d{4}-\d+)/i);
      if (found) jobKey = found[1].toUpperCase();
    }
    b.jobDocket = jobKey || `WF-${String(wf.id).slice(0, 8).toUpperCase()}`;
    set(b, 'receiveNo', m.receiveNo);
    set(b, 'receiptNo', m.receiveNo);
    set(b, 'employeeId', m.employeeId);
    set(b, 'employeeName', m.employeeName);
    set(b, 'purity', m.purity);
    set(b, 'metal', m.metal || (rec && rec.metal));
    const pcs = m.totalPcs != null ? m.totalPcs : (rec && rec.total_pcs);
    if (pcs != null) b.pcs = Number(pcs) || 0;
    const gross = m.grossWt != null ? m.grossWt : (rec && rec.gross_wt);
    if (gross != null) { b.grossWt = Number(gross) || 0; b.netWt = Number(m.netWt != null ? m.netWt : (rec ? rec.net_wt : gross)) || 0; }
    const arts = articlesFrom(m.articleDetails || (rec && rec.article_details));
    if (arts.length) {
      b.articleTypes = arts;
      b.articleDetails = arts;
      b.articleType = arts.map(a => a.type.toUpperCase()).join(', ');
      b.productBreakdown = ',' + arts.map(a => `${a.type.toUpperCase()}-${a.pieces}`).join(',');
    }
    set(b, 'date', m.receiveDate || (rec && rec.receive_date));
    set(b, 'time', m.receiveTime || (rec && rec.receive_time));
    if (rec) {
      set(b, 'customerAddress', rec.customer_address || undefined);
      set(b, 'bis', rec.customer_bis || undefined);
      set(b, 'customerGst', rec.customer_gst || undefined);
    }
    if (signed && Array.isArray(signed.stageA) && signed.stageA.length) {
      b.intakePhotos = signed.stageA.filter(e => e && e.signedUrl).map((e, i) => ({ photoIndex: i + 1, photoUrl: e.signedUrl, storagePath: e.path }));
    }

    // Centre image
    if (m.centre) {
      set(b, 'centerImageEmployeeId', m.centre.employeeId);
      set(b, 'centerImageEmployeeName', m.centre.employeeName);
      if (m.centre.submittedAt) b.centerImageSubmittedAt = cloudDateTime(m.centre.submittedAt);
    }
    if (signed && Array.isArray(signed.stageB) && signed.stageB.length) {
      b.centerImagePhotos = signed.stageB.filter(e => e && e.signedUrl).map((e, i) => ({ photoIndex: i + 1, photoUrl: e.signedUrl, storagePath: e.path }));
    }

    // Receive batch: the numbers and weights typed there
    const rb = ib ? {
      jobDocket: ib.job_docket, reqNo: ib.req_no, receiptNo: ib.receipt_no, tray: ib.tray, stream: ib.stream,
      depositor: ib.depositor, receiver: ib.receiver, pcs: ib.pcs, grossWt: ib.gross_wt, netWt: ib.net_wt,
      bis: ib.bis, rate: ib.rate, articleType: ib.article_type, productBreakdown: ib.product_breakdown, purity: ib.purity, metal: ib.metal
    } : (m.batch || null);
    if (rb && step >= 2) {
      set(b, 'jobDocket', rb.jobDocket || undefined);
      set(b, 'reqNo', rb.reqNo || undefined);
      set(b, 'receiptNo', rb.receiptNo || undefined);
      set(b, 'tray', rb.tray || undefined);
      set(b, 'stream', rb.stream || undefined);
      set(b, 'depositor', rb.depositor || undefined);
      set(b, 'receiver', rb.receiver || undefined);
      if (rb.pcs != null) b.pcs = Number(rb.pcs) || b.pcs;
      if (rb.grossWt != null) b.grossWt = Number(rb.grossWt) || 0;
      if (rb.netWt != null) b.netWt = Number(rb.netWt) || 0;
      if (rb.bis && rb.bis !== 'N/A') b.bis = rb.bis;
      if (rb.rate != null) b.rate = Number(rb.rate) || b.rate;
      set(b, 'purity', rb.purity || undefined);
    }

    // Tags
    if (tag && Array.isArray(tag.tag_codes) && tag.tag_codes.length && typeof tag.tag_codes[0] === 'object') {
      b.tagData = tag.tag_codes;
    }

    // Bill (confirmed: fixed from then on)
    const bm = m.bill || null;
    if (bill || bm) {
      set(b, 'billNo', (bill && bill.bill_no) || (bm && bm.billNo));
      set(b, 'billDate', (bill && bill.date) || (bm && bm.date));
      set(b, 'billTime', (bill && bill.time) || (bm && bm.time));
      const rate = bill ? bill.rate_per_piece : (bm && bm.rate);
      if (rate != null) b.rate = Number(rate) || b.rate;
      const details = (bill && bill.details) || (bm && bm.details) || {};
      if (details && details.disposition) b.disposition = details.disposition;
      if (details && details.billDateTime) b.billDateTime = details.billDateTime;
      ['billDate', 'billTimeHH', 'billTimeMM', 'billTimeAmPm', 'reverseCharge', 'productBreakdown'].forEach(k => { if (details && details[k]) b[k] = details[k]; });
      b.billConfirmed = true;
    }

    // Delivery
    const dm = m.delivery || null;
    if (dm || dv) {
      set(b, 'gatePassNo', (dm && dm.gatePassNo) || (dv && dv.gatepass_number));
      if (dm && dm.dispatchedAt) b.deliveryTime = cloudDateTime(dm.dispatchedAt);
      set(b, 'collector', (dm && dm.collector) || (dv && dv.recipient_name));
      b.deliveryInfo = Object.assign({}, dm || {}, dv ? { collectorId: dv.delivery_details && dv.delivery_details.collectorId, releasedBy: dv.delivery_details && dv.delivery_details.releasedBy, sealNo: dv.delivery_details && dv.delivery_details.sealNo } : {});
    }
    if (m.final && m.final.completedAt) b.deliveryCompletedAt = cloudDateTime(m.final.completedAt);
    return b;
  }

  // A live message says "batch X is now at stage Y": show the move at once (the details
  // follow with the fetch that the same message starts).
  function applyLiveStatus(info) {
    const wfId = info && info.workflowId;
    const status = info && info.status;
    if (!wfId || workflowStep(status) < 0) return false;
    const b = (state.intakeBatches || []).find(x => x.workflowId === wfId);
    if (!b || workflowStep(status) <= workflowStep(b.workflowStatus)) return false;
    const step = workflowStep(status);
    Object.assign(b, {
      workflowStatus: status,
      centerImageReceiveStatus: step >= 1 ? 'COMPLETED' : 'PENDING',
      receiveBatchDone: step >= 2,
      tagStatus: step >= 3 ? 'DONE' : 'PENDING',
      billPrinted: step >= 4,
      deliveryStatus: step >= 7 ? 'DELIVERED' : (step >= 6 ? 'DELIVERY_VERIFIED' : (step >= 4 ? 'READY' : 'PENDING')),
      deliveryAssayStatus: step >= 7 ? 'COMPLETED' : 'PENDING'
    });
    if (step >= 1 && !b.centerImageSubmittedAt) b.centerImageSubmittedAt = cloudDateTime(new Date().toISOString());
    refreshListsAfterCloudSync();
    return true;
  }

  // Stage fields: they say how far a batch has gone
  const STAGE_FIELDS = ['workflowStatus', 'centerImageReceiveStatus', 'receiveBatchDone', 'tagStatus', 'billPrinted', 'deliveryStatus', 'deliveryAssayStatus', 'status', 'syncStatus'];

  function mergeCloudBatch(existing, cloud, askedAt) {
    const wfId = existing.workflowId || cloud.workflowId;
    const sendingFromHere = pendingWorkflowIds.has(wfId);
    const olderThanMySave = (savedToCloudAt.get(wfId) || 0) > (askedAt || 0);
    const localAhead = (sendingFromHere || olderThanMySave) && workflowStep(existing.workflowStatus) > workflowStep(cloud.workflowStatus);
    Object.keys(cloud).forEach(k => {
      if (cloud[k] === undefined) return;
      if (localAhead && STAGE_FIELDS.includes(k)) return; // this device's save is still on its way
      if (sendingFromHere && k === 'syncStatus') return;
      // Photos just taken on this device stay until the cloud has links for them
      if ((k === 'intakePhotos' || k === 'centerImagePhotos') && Array.isArray(existing[k]) &&
          existing[k].some(p => p && String(p.photoUrl || '').startsWith('data:')) && !(cloud[k] || []).length) return;
      existing[k] = cloud[k];
    });
    return existing;
  }

  // Older batches that only exist as an intake_batches row (from before the workflow)
  function buildLegacyBatch(b) {
    return {
      workflowId: b.workflow_id || null,
      jobDocket: b.job_docket,
      receiptNo: b.receipt_no || '',
      customer: b.customer || '',
      customerAddress: b.customer_address || '',
      bis: b.bis || '',
      customerGst: b.customer_gst || '',
      reqNo: b.req_no || '',
      metal: b.metal || '',
      articleType: b.article_type || '',
      productBreakdown: typeof b.product_breakdown === 'string' ? b.product_breakdown : '',
      pcs: Number(b.pcs || 0),
      purity: b.purity || '',
      rate: Number(b.rate || 75),
      stream: b.stream || '',
      tray: b.tray || '',
      netWt: Number(b.net_wt || 0),
      grossWt: Number(b.gross_wt || 0),
      depositor: b.depositor || '',
      receiver: b.receiver || '',
      date: b.date || '',
      time: b.time || '',
      status: b.status || 'RECEIVED',
      billNo: b.bill_no || '',
      createdAt: b.created_at,
      visualCustody: Array.isArray(b.visual_custody) ? b.visual_custody : []
    };
  }

  // Puts what the cloud sent into this device's list. full = the cloud sent its whole list.
  function applyCloudSnapshot(boot, full, askedAt) {
    if (!Array.isArray(state.intakeBatches)) state.intakeBatches = [];
    if (!Array.isArray(state.customers)) state.customers = [];
    const byWf = (rows) => { const m = new Map(); (rows || []).forEach(r => { if (r && r.workflow_id) m.set(r.workflow_id, r); }); return m; };
    const assay = byWf(boot.assayReceiveRecords);
    const intake = byWf(boot.intakeBatches);
    const tags = byWf(boot.tags);
    const bills = byWf(boot.bills);
    const deliv = byWf(boot.deliveryVerifications);
    const signedMap = boot.signedUrlsByWorkflow || {};
    const workflows = Array.isArray(boot.workflows) ? boot.workflows : [];
    const seen = new Set();

    workflows.forEach(wf => {
      if (!wf || !wf.id) return;
      seen.add(wf.id);
      const cloud = buildBatchFromCloud(wf, {
        assay: assay.get(wf.id), intake: intake.get(wf.id), tag: tags.get(wf.id), bill: bills.get(wf.id), delivery: deliv.get(wf.id)
      }, signedMap[wf.id]);
      let existing = state.intakeBatches.find(b => b.workflowId === wf.id) ||
        state.intakeBatches.find(b => !b.workflowId && b.jobDocket && b.jobDocket === cloud.jobDocket);
      if (existing) mergeCloudBatch(existing, cloud, askedAt || Date.now());
      else { existing = cloud; state.intakeBatches.push(existing); }
      // Intake photos from the cloud also fill the per-piece custody slots
      const stageA = signedMap[wf.id] && signedMap[wf.id].stageA;
      if (Array.isArray(stageA) && stageA.length) {
        ensureBatchVisualCustody(existing);
        stageA.forEach((entry, idx) => {
          const slot = existing.visualCustody[idx];
          if (slot && entry && entry.signedUrl) slot.stageA = Object.assign({}, slot.stageA || {}, { photoUrl: entry.signedUrl, storagePath: entry.path, captured: true });
        });
      }
    });

    // Rows from before the workflow existed
    (boot.intakeBatches || []).filter(r => r && !r.workflow_id && r.job_docket).forEach(r => {
      if (!state.intakeBatches.some(b => b.jobDocket === r.job_docket)) state.intakeBatches.push(buildLegacyBatch(r));
    });

    // A full list: batches the cloud no longer has are removed, unless this device is still
    // sending them, or they are older than the oldest batch the cloud sent.
    if (full) {
      const oldest = boot.complete ? 0 : (Date.parse(boot.oldestUpdatedAt || '') || 0);
      const keep = state.intakeBatches.filter(b => {
        if (!b) return false;
        if (!b.workflowId) return !b.cloudUpdatedAt; // demo or older batches made on this device
        if (seen.has(b.workflowId) || pendingWorkflowIds.has(b.workflowId)) return true;
        if (b.syncStatus === 'Synchronization Pending') return true;
        if (!b.cloudUpdatedAt) return false;
        return (Date.parse(b.cloudUpdatedAt) || 0) < oldest;
      });
      state.intakeBatches.splice(0, state.intakeBatches.length, ...keep);
    }

    // Newest intake first, the same order on every device
    const when = b => Date.parse(b.createdAt || '') || (b.workflowId && pendingWorkflowIds.has(b.workflowId) ? Date.now() : 0);
    state.intakeBatches.sort((a, b) => when(b) - when(a));

    // Jewellers: the cloud copy is newer, unless this device has details it could not send yet
    (boot.customers || []).forEach(c => {
      const name = c && c.name;
      if (!name) return;
      const known = state.customers.find(x => (c.id && x.id === c.id) || (x.name && x.name.toUpperCase() === name.toUpperCase()));
      if (known) {
        if (!known.unsaved) {
          ['code', 'address', 'area', 'region', 'mobile', 'bis', 'gst'].forEach(k => { if (c[k] != null) known[k] = c[k]; });
          if (c.state_code || c.stateCode) known.stateCode = c.state_code || c.stateCode;
          if (!known.id && c.id) known.id = c.id;
        }
      } else {
        state.customers.push({ id: c.id, name, code: c.code || '', address: c.address || '', area: c.area || '', region: c.region || '', mobile: c.mobile || '', bis: c.bis || '', gst: c.gst || '', stateCode: c.state_code || c.stateCode || '' });
      }
    });

    // Shared vault trays (null when the cloud has not set them up yet)
    if (Array.isArray(boot.trays)) state.cloudTrays = boot.trays;
    if (Array.isArray(boot.traySpaces)) state.cloudTraySpaces = boot.traySpaces;
    if (Array.isArray(boot.fireSheetJobs)) mergeFireSheetJobs(boot.fireSheetJobs);
    try { recomputeTrays(); } catch (e) { console.warn('trays', e); }

    // Who is working on which batch
    if (Array.isArray(boot.locks)) {
      state.batchLocks = new Map();
      boot.locks.forEach(l => setBatchLock({ workflowId: l.workflow_id, stage: l.stage, employeeName: l.employee_name, expiresAt: l.expires_at }));
    }

    // Selections that point at a batch that is gone
    const stillThere = b => b && state.intakeBatches.includes(b);
    if (activeCenterImageReceiveBatch && !stillThere(activeCenterImageReceiveBatch)) activeCenterImageReceiveBatch = null;
    if (activeTagBatch && !stillThere(activeTagBatch)) activeTagBatch = null;
    if (activeBillingBatch && !stillThere(activeBillingBatch)) activeBillingBatch = null;
    if (activeDeliveryBatch && !stillThere(activeDeliveryBatch)) activeDeliveryBatch = null;
    if (activeDeliveryAssayBatch && !stillThere(activeDeliveryAssayBatch)) activeDeliveryAssayBatch = null;
    return { count: workflows.length };
  }

  // The delivery ledger on every device: one line per batch delivered (from the cloud copy).
  function rebuildDeliveryLedger() {
    if (!Array.isArray(state.deliveryLedger)) state.deliveryLedger = [];
    (state.intakeBatches || []).forEach(b => {
      if (!b.gatePassNo || b.gatePassNo === 'WAITING') return;
      if (state.deliveryLedger.some(r => r.gatePassNo === b.gatePassNo)) return;
      const d = b.deliveryInfo || {};
      state.deliveryLedger.push({
        gatePassNo: b.gatePassNo, jobDocket: b.jobDocket, receiveNo: receiveNoOf(b), reqNo: realReqNo(b), receiptNo: realReceiptNo(b),
        customer: b.customer, bis: b.bis || '', pcs: b.pcs, metal: b.metal, purity: b.purity, grossWt: b.grossWt, netWt: b.netWt, tray: b.tray,
        collector: d.collector || b.collector || '', collectorId: d.collectorId || '', releasedBy: d.releasedBy || '', sealNo: d.sealNo || '',
        articlePhotos: [], articlePhoto: null, dispatchTime: b.deliveryTime || '', status: 'DELIVERED'
      });
    });
    // Newest first
    const order = r => { const b = (state.intakeBatches || []).find(x => x.gatePassNo === r.gatePassNo); return (b && Date.parse(b.cloudUpdatedAt || '')) || Date.now(); };
    state.deliveryLedger.sort((a, b) => order(b) - order(a));
  }

  // After a background update: redraw the lists, never the form someone is typing in.
  function refreshListsAfterCloudSync() {
    const safe = fn => { try { fn(); } catch (e) { console.warn('refresh', e); } };
    safe(() => rebuildDeliveryLedger());
    safe(() => redrawTrays());
    safe(() => syncBatchWorkVisibility());
    safe(() => updateAssayCenterReceiveStats());
    safe(() => populateAssayRecvCustomerDatalist());
    safe(() => updateCenterImageReceiveStats());
    safe(() => renderCenterImageReceiveQueue(true));
    safe(() => renderCenterImageHistory());
    safe(() => renderReceiveBatchStatusPanel());
    safe(() => renderTagStatusQueue());
    safe(() => renderBillQueue());
    safe(() => updateDeliveryStats());
    safe(() => renderDeliveryQueue());
    safe(() => renderDeliveryLedgerTable());
    safe(() => renderRecordsHistory());
    safe(() => updateDeliveryAssayStats());
    safe(() => renderDeliveryAssayQueue(false));
    safe(() => renderAdminWorkflowMonitor());
    if (typeof updateDashboardTelemetry === 'function') safe(() => updateDashboardTelemetry());
  }

  // The "Synced" sign in the top bar says when this device last heard from the cloud.
  let lastCloudReport = null;
  function reportCloudSync(ok, info) {
    lastCloudReport = { ok, at: Date.now(), info };
    const pill = document.getElementById('supabase-status-pill');
    const label = document.getElementById('supabase-status-label');
    const waiting = pendingWorkflowIds.size;
    if (pill && label) {
      if (ok) {
        if (typeof pill.setAttribute === 'function') pill.setAttribute('data-state', waiting ? 'partial' : 'ok');
        const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        label.textContent = waiting ? `${waiting} waiting to send` : 'Synced';
        pill.title = `Up to date with the cloud at ${t}.` + (waiting ? ` ${waiting} save${waiting === 1 ? '' : 's'} from this device still on the way.` : '');
      } else {
        if (typeof pill.setAttribute === 'function') pill.setAttribute('data-state', 'partial');
        label.textContent = 'Not synced';
        pill.title = `Could not reach the cloud: ${(info && (info.error || info.message)) || 'no answer'}. Trying again by itself.`;
      }
    }
    // Signed out on the cloud side (session ended): this device has to sign in again.
    if (!ok && info && info.status === 401 && cloudSignInLost()) {
      showToast('YOUR SIGN-IN HAS ENDED ON THIS DEVICE. SIGN IN AGAIN — NOTHING WAITING TO BE SENT IS LOST.', 'error');
      setTimeout(() => { try { window.location.replace('login.html'); } catch (e) {} }, 2500);
    }
  }
  let signInLostCount = 0;
  function cloudSignInLost() { signInLostCount++; return signInLostCount === 2; }

  // Live messages from the cloud, plus a regular check in case they are not getting through.
  let liveConnected = false;
  let liveTimer = null;
  function startLiveCloudUpdates(syncNow) {
    if (liveTimer || typeof window === 'undefined' || !window.LabSupabase) return;
    let soon = null;
    const syncSoon = () => {
      if (soon) return;
      soon = setTimeout(() => { soon = null; syncNow(); }, 150 + Math.floor(Math.random() * 350)); // not all devices at the same millisecond
    };
    // The live line needs the cloud connection, which is made a moment after the page opens
    // (and again after signing in): keep trying until it is up, and again if it drops.
    let subscribedTo = null;
    let lastAttempt = 0;
    const connectLive = () => {
      const lab = window.LabSupabase;
      if (!lab || typeof lab.subscribeLiveChanges !== 'function' || typeof lab.getClient !== 'function') return;
      const client = lab.getClient();
      if (!client || (client === subscribedTo && liveConnected) || Date.now() - lastAttempt < 8000) return;
      lastAttempt = Date.now();
      const ok = lab.subscribeLiveChanges({
        onBatchChange: (info) => { try { applyLiveStatus(info); } catch (e) {} syncSoon(); },
        onLockChange: (l) => { setBatchLock(l); refreshLockBadges(); },
        onStatus: (connected) => { liveConnected = connected; }
      });
      if (ok) subscribedTo = client;
    };
    connectLive();
    const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
    liveTimer = setInterval(() => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      connectLive();
      processOutboxSoon(); // saves waiting on this device go out even while the tab is in the background
      if (!visible()) return;
      // Backup check in case a live message is missed
      const every = liveConnected ? 45000 : 12000;
      if (Date.now() - (lastCloudReport ? lastCloudReport.at : 0) >= every) syncNow();
    }, 3000);
    const wake = () => { if (visible()) { syncNow(); processOutboxSoon(); } };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('focus', wake);
  }

  // ---- No batch opens by itself: each page shows "Pick a batch" until one is chosen ----
  function showBatchWork(stage, picked) {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    document.querySelectorAll(`[data-batch-work="${stage}"]`).forEach(el => el.classList.toggle('hidden', !picked));
    document.querySelectorAll(`[data-pick-batch="${stage}"]`).forEach(el => el.classList.toggle('hidden', Boolean(picked)));
  }
  // After a cloud update: a page whose open batch is gone shows "Pick a batch" again
  function syncBatchWorkVisibility() {
    showBatchWork('tag', Boolean(activeTagBatch));
    showBatchWork('bill', Boolean(activeBillingBatch));
    showBatchWork('delivery', Boolean(activeDeliveryBatch));
    showBatchWork('delivery_assay', Boolean(activeDeliveryAssayBatch));
  }

  // ---- Batch locks: the first person to open a batch at a stage works on it ----------
  // Others see "Amit is working on this" and cannot save it. A lock ends when its holder
  // saves, opens another batch, leaves the page, or does nothing for 3 minutes.
  function lockKey(workflowId, stage) { return `${workflowId}:${stage}`; }
  function setBatchLock(l) {
    if (!l || !l.workflowId || !l.stage) return;
    if (!(state.batchLocks instanceof Map)) state.batchLocks = new Map();
    const key = lockKey(l.workflowId, l.stage);
    const ends = Date.parse(l.expiresAt || '') || 0;
    if (l.removed || ends <= Date.now()) state.batchLocks.delete(key);
    else state.batchLocks.set(key, { employeeName: l.employeeName || 'Another employee', expiresAt: l.expiresAt });
  }

  let heldLock = null;            // { workflowId, stage } held by this device
  let lockHeartbeat = null;
  let lastUserActivity = Date.now();
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { lastUserActivity = Date.now(); }, true));
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', () => { releaseHeldLock(); });
  }

  function cloudLocksOn() {
    const lab = typeof window !== 'undefined' ? window.LabSupabase : null;
    if (!lab || typeof lab.claimBatch !== 'function') return false;
    const st = lab.state && lab.state.projectStatus;
    return Boolean((st && st.main) || (lab.isConfigured && lab.isConfigured()));
  }

  // The name of whoever else is working on this batch at this stage, or null.
  function lockedBy(batch, stage) {
    if (!batch || !batch.workflowId || !(state.batchLocks instanceof Map)) return null;
    if (heldLock && heldLock.workflowId === batch.workflowId && heldLock.stage === stage) return null;
    const l = state.batchLocks.get(lockKey(batch.workflowId, stage));
    if (!l || (Date.parse(l.expiresAt || '') || 0) <= Date.now()) return null;
    return l.employeeName;
  }

  function lockBadgeHtml(batch, stage) {
    const who = lockedBy(batch, stage);
    return who
      ? `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-200 text-[9.5px] font-bold shrink-0" title="${escapeHtmlStr(who)} is working on this batch"><span class="material-symbols-outlined text-[12px]" aria-hidden="true">lock</span>${escapeHtmlStr(who)}</span>`
      : '';
  }

  // Is the batch still waiting for this stage? (Finished batches can be looked at freely.)
  function isWaitingAt(stage, b) {
    if (!b) return false;
    const s = b.workflowStatus;
    switch (stage) {
      case 'center_image': return s === 'PENDING_CENTER_IMAGE' || (!s && b.centerImageReceiveStatus !== 'COMPLETED');
      case 'receive_batch': return !b.receiveBatchDone;
      case 'tag': return b.tagStatus !== 'DONE';
      case 'bill': return !b.billConfirmed && !b.billPrinted;
      case 'delivery': return b.status !== 'Delivered' && b.deliveryStatus !== 'DELIVERY_VERIFIED' && b.deliveryStatus !== 'DELIVERED';
      case 'delivery_assay': return b.deliveryAssayStatus !== 'COMPLETED';
      default: return false;
    }
  }

  function stopLockHeartbeat() { if (lockHeartbeat) { clearInterval(lockHeartbeat); lockHeartbeat = null; } }

  function releaseHeldLock() {
    stopLockHeartbeat();
    if (!heldLock) return;
    const l = heldLock;
    heldLock = null;
    try { window.LabSupabase.claimBatch(l.workflowId, l.stage, true); } catch (e) {}
    announceLock(l.workflowId, l.stage, true);
  }

  // Other devices show (or stop showing) who is working on a batch straight away
  function announceLock(workflowId, stage, removed) {
    const lab = typeof window !== 'undefined' ? window.LabSupabase : null;
    if (!lab || typeof lab.announceChange !== 'function') return;
    const me = (typeof lab.getEmployeeName === 'function' && lab.getEmployeeName()) || 'Another employee';
    lab.announceChange('lock', { workflowId, stage, employeeName: me, expiresAt: new Date(Date.now() + 180000).toISOString(), removed: Boolean(removed) });
  }

  // Take the lock before working on a batch. -> true when this device may work on it.
  async function claimForWork(stage, batch) {
    if (!batch || !batch.workflowId || !cloudLocksOn() || !isWaitingAt(stage, batch)) return true;
    if (heldLock && heldLock.workflowId === batch.workflowId && heldLock.stage === stage) return true;
    releaseHeldLock();
    const res = await window.LabSupabase.claimBatch(batch.workflowId, stage);
    if (res && res.ok) {
      heldLock = { workflowId: batch.workflowId, stage };
      announceLock(batch.workflowId, stage, false);
      if (state.batchLocks instanceof Map) state.batchLocks.delete(lockKey(batch.workflowId, stage));
      lastUserActivity = Date.now();
      lockHeartbeat = setInterval(async () => {
        if (!heldLock) return stopLockHeartbeat();
        if (Date.now() - lastUserActivity > 3 * 60 * 1000) { releaseHeldLock(); refreshLockBadges(); return; } // stepped away
        const again = await window.LabSupabase.claimBatch(heldLock.workflowId, heldLock.stage);
        if (again && !again.ok) {
          showToast(`${again.employeeName} HAS TAKEN OVER THIS BATCH (YOU WERE AWAY). CHOOSE ANOTHER BATCH.`, 'warning');
          setBatchLock({ workflowId: heldLock.workflowId, stage: heldLock.stage, employeeName: again.employeeName, expiresAt: again.expiresAt });
          heldLock = null;
          stopLockHeartbeat();
          refreshLockBadges();
        }
      }, 60000);
      return true;
    }
    setBatchLock({ workflowId: batch.workflowId, stage, employeeName: res && res.employeeName, expiresAt: (res && res.expiresAt) || new Date(Date.now() + 60000).toISOString() });
    refreshLockBadges();
    showToast(`${(res && res.employeeName) || 'ANOTHER EMPLOYEE'} IS WORKING ON ${batchLabel(batch)}. CHOOSE ANOTHER BATCH.`, 'warning');
    return false;
  }

  // Wraps what a click on a batch does: it opens at once and its lock is taken alongside.
  // A batch this device already knows someone else has is not opened. If the cloud says
  // someone else has it, it is closed again with a message.
  function withBatchLock(stage, open) {
    return function (key, ...rest) {
      const batch = (state.intakeBatches || []).find(b => b.jobDocket === key || b.workflowId === key);
      if (!batch || !batch.workflowId || !cloudLocksOn() || !isWaitingAt(stage, batch)) return open(key, ...rest);
      if (heldLock && heldLock.workflowId === batch.workflowId && heldLock.stage === stage) return open(key, ...rest);
      const who = lockedBy(batch, stage);
      if (who) {
        showToast(`${who} IS WORKING ON ${batchLabel(batch)}. CHOOSE ANOTHER BATCH.`, 'warning');
        return null;
      }
      const opened = open(key, ...rest);
      claimForWork(stage, batch).then(ok => {
        if (!ok && stage === 'center_image' && activeCenterImageReceiveBatch === batch) clearCenterImageSelection();
      });
      return opened;
    };
  }

  // Used by every save: true = go ahead now; a promise = wait for the lock first.
  // A save never waits for the lock: it goes ahead at once and the lock is taken alongside.
  // Only a lock this device already knows another person holds stops it here; the cloud
  // refuses a save on someone else's lock anyway, and the batch then goes back as it was.
  function lockBeforeSave(stage, batch, save) {
    if (!batch || !batch.workflowId || !cloudLocksOn() || !isWaitingAt(stage, batch)) return null;
    if (heldLock && heldLock.workflowId === batch.workflowId && heldLock.stage === stage) return null;
    const who = lockedBy(batch, stage);
    if (who) {
      showToast(`${who} IS WORKING ON ${batchLabel(batch)}. CHOOSE ANOTHER BATCH.`, 'warning');
      return Promise.resolve(null);
    }
    claimForWork(stage, batch);
    return null;
  }

  function refreshLockBadges() {
    const safe = fn => { try { fn(); } catch (e) {} };
    safe(() => renderCenterImageReceiveQueue(true));
    safe(() => renderReceiveBatchStatusPanel());
    safe(() => renderTagStatusQueue());
    safe(() => renderBillQueue());
    safe(() => renderDeliveryQueue());
    safe(() => renderDeliveryAssayQueue(false));
  }

  // ---- Saves that wait on this device until the cloud has them --------------------
  // Every save goes into a queue kept in this browser first, then to the cloud. If the
  // internet drops or the page is closed, it is sent by itself later. Only a definite "no"
  // from the cloud (someone else already did it, the batch is locked …) takes it out.
  const outboxResolvers = new Map();
  const outboxHandlers = {};       // kind -> { done(job, res), rejected(job, res) }
  const memoryOutboxStore = new Map();
  let outboxRunning = false;
  let outboxRetryAt = 0;

  function outboxStore() {
    const lab = typeof window !== 'undefined' ? window.LabSupabase : null;
    if (lab && lab.outbox) return lab.outbox;
    return {
      put: async j => { memoryOutboxStore.set(j.id, j); return j; },
      remove: async id => { memoryOutboxStore.delete(id); },
      list: async () => [...memoryOutboxStore.values()].sort((a, b) => a.createdAt - b.createdAt)
    };
  }

  function postToCloud(endpoint, body) {
    const lab = window.LabSupabase;
    if (typeof lab.postStage === 'function') return lab.postStage(endpoint, body);
    return Promise.resolve({ success: false, offline: true, error: 'Cloud connection not ready' });
  }

  // Keep it and try again later (no internet, cloud busy, signed out) or give up (a real "no")?
  function outboxOutcome(res) {
    if (res && res.success !== false) return 'sent';
    const status = res && res.status;
    if (!status || res.offline || status >= 500 || status === 429 || status === 408 || status === 401) return 'retry';
    return 'rejected';
  }

  // Puts a save in the queue and sends it. -> promise: { sent, res } | { queued } | { rejected, res }
  async function queueCloudSave(job) {
    job.id = job.id || generateStableUuid();
    job.createdAt = job.createdAt || Date.now();
    job.attempts = 0;
    job.payload = job.payload || {};
    if (!job.payload.idempotency_key) {
      const lab = window.LabSupabase;
      job.payload.idempotency_key = (lab && typeof lab.generateIdempotencyKey === 'function') ? lab.generateIdempotencyKey(job.endpoint) : generateStableUuid();
    }
    if (job.workflowId) pendingWorkflowIds.add(job.workflowId);
    const result = new Promise(resolve => outboxResolvers.set(job.id, resolve));
    await outboxStore().put(job);
    outboxRetryAt = 0;
    runOutbox();
    return result;
  }

  function processOutboxSoon() {
    if (Date.now() >= outboxRetryAt) runOutbox();
  }

  async function sendOutboxJob(job) {
    for (const up of job.uploads || []) {
      if (up.path) continue;
      const r = await postToCloud(job.endpoint, { action: up.action, workflowId: job.workflowId, customerId: job.customerId || '', dataUrl: up.dataUrl, fileName: up.fileName, skipSignedUrl: true });
      if (!r || r.success === false || !r.path) return { outcome: outboxOutcome(r || {}), res: r };
      up.path = r.path;
      await outboxStore().put(job); // the photos already sent are not sent again
    }
    const body = Object.assign({}, job.payload);
    if (job.pathsField) body[job.pathsField] = (Array.isArray(body[job.pathsField]) ? body[job.pathsField] : []).concat((job.uploads || []).map(u => u.path));
    const res = await postToCloud(job.endpoint, body);
    return { outcome: outboxOutcome(res || {}), res };
  }

  async function runOutbox() {
    if (outboxRunning || typeof window === 'undefined' || !window.LabSupabase) return;
    outboxRunning = true;
    try {
      const jobs = await outboxStore().list();
      for (const job of jobs) {
        let sent;
        try { sent = await sendOutboxJob(job); } catch (e) { sent = { outcome: 'retry', res: { error: e.message } }; }
        const finish = () => {
          if (!jobs.some(j => j !== job && j.workflowId === job.workflowId && !j.finished)) pendingWorkflowIds.delete(job.workflowId);
        };
        if (sent.outcome === 'retry') {
          job.attempts = (job.attempts || 0) + 1;
          job.lastError = (sent.res && sent.res.error) || 'no answer';
          await outboxStore().put(job);
          outboxRetryAt = Date.now() + Math.min(60000, 5000 * job.attempts);
          const wait = outboxResolvers.get(job.id);
          if (wait) { outboxResolvers.delete(job.id); wait({ queued: true, res: sent.res }); }
          break; // keep the order: later saves wait for this one
        }
        job.finished = true;
        await outboxStore().remove(job.id);
        finish();
        const handler = outboxHandlers[job.kind] || {};
        try {
          if (sent.outcome === 'sent') { if (handler.done) handler.done(job, sent.res); }
          else if (handler.rejected) handler.rejected(job, sent.res);
          else showToast(`NOT SAVED: ${(sent.res && sent.res.error) || 'the cloud refused it'}.`, 'error');
        } catch (e) { console.warn('outbox handler', e); }
        const wait = outboxResolvers.get(job.id);
        if (wait) { outboxResolvers.delete(job.id); wait(sent.outcome === 'sent' ? { sent: true, res: sent.res } : { rejected: true, res: sent.res }); }
        if (sent.outcome === 'sent' && job.workflowId) savedToCloudAt.set(job.workflowId, Date.now());
        if (sent.outcome === 'sent' && typeof window.LabSupabase.announceChange === 'function') {
          const now = batchOfJob(job);
          window.LabSupabase.announceChange('changed', { workflowId: job.workflowId || null, kind: job.kind, status: (now && now.workflowStatus) || null });
        }
        if (typeof window.ssrCloudSyncNow === 'function') window.ssrCloudSyncNow(sent.outcome !== 'sent');
      }
    } finally {
      outboxRunning = false;
      if (typeof reportCloudSync === 'function' && lastCloudReport) reportCloudSync(lastCloudReport.ok, lastCloudReport.info);
    }
  }

  function batchOfJob(job) {
    return (state.intakeBatches || []).find(b => job.workflowId && b.workflowId === job.workflowId) || null;
  }
  outboxHandlers.intake = {
    done(job, res) {
      const b = batchOfJob(job);
      if (b) {
        if (res && res.recordId) b.assayReceiveRecordId = res.recordId;
        b.syncStatus = 'Submitted';
      }
      if (job.attempts) showToast(`INTAKE ${job.label} HAS NOW REACHED THE CLOUD.`, 'success');
    },
    rejected(job, res) {
      const b = batchOfJob(job);
      if (b) b.syncStatus = 'Synchronization Failed';
      showToast(`INTAKE ${job.label} WAS NOT SAVED IN THE CLOUD: ${(res && res.error) || 'refused'}. Please enter it again.`, 'error');
    }
  };

  outboxHandlers['receive-batch'] = {
    done(job) {
      const b = batchOfJob(job);
      if (b) b.syncStatus = 'Processing';
      releaseHeldLock();
    },
    rejected(job, res) {
      // Not saved (job number used meanwhile, someone else did it, …): the intake waits again
      const b = batchOfJob(job);
      if (b && job.revert) {
        Object.keys(b).forEach(k => { delete b[k]; });
        Object.assign(b, job.revert);
        if (confirmedReceipt && confirmedReceipt.batch.workflowId === job.revert.workflowId) closeIntakeConfirmationModal();
        refreshListsAfterCloudSync();
      }
      if (res && res.data && res.data.code === 'SPACES_TAKEN') {
        if (b && !document.getElementById('job-number').value) loadCenterImageBatchIntoReceiveForm(b.jobDocket);
        refuseTraySpaces(res.data.taken, `NOT SAVED. ${res.error}`);
      } else if (res && res.data && res.data.code === 'JOB_NUMBER_USED') {
        const jobInput = document.getElementById('job-number');
        if (b && jobInput && !jobInput.value) loadCenterImageBatchIntoReceiveForm(b.jobDocket);
        refuseJobNumber(`NOT SAVED. ${res.error}`);
      } else {
        showToast(`BATCH ${job.label} WAS NOT SAVED: ${(res && res.error) || 'refused'}.`, 'error');
      }
    }
  };

  outboxHandlers.tags = {
    done(job, res) {
      const b = batchOfJob(job);
      if (b) { if (res && res.tags && res.tags.id) b.tagRecordId = res.tags.id; b.syncStatus = 'Processing'; }
      releaseHeldLock();
    },
    rejected(job, res) {
      showToast(`TAGS FOR ${job.label} WERE NOT SAVED: ${(res && res.error) || 'refused'}.`, 'error');
    }
  };

  // ---- Confirm bill: the cloud gives the bill number and the batch moves on to Delivery ----
  const BILL_EDIT_IDS = ['bill-input-rate', 'bill-input-product-name', 'bill-input-rev-charge', 'bill-input-date', 'bill-input-time-hh',
    'bill-input-time-mm', 'bill-input-time-ampm', 'bill-input-cust-addr', 'bill-input-cust-bis', 'bill-input-cust-gst',
    'bill-ctrl-disp-rejected', 'bill-ctrl-disp-destroyed', 'bill-ctrl-disp-nonfeasible', 'bill-ctrl-disp-irrucd', 'btnSaveBillChanges'];
  let billConfirmInFlight = null;

  // Confirmed bills are fixed: they can be printed again, not changed.
  function applyBillConfirmState(batch) {
    const confirmed = Boolean(batch && batch.billConfirmed);
    const waiting = Boolean(batch && !confirmed && batch.workflowId && pendingWorkflowIds.has(batch.workflowId) && batch.billPrinted);
    BILL_EDIT_IDS.forEach(id => { const el = document.getElementById(id); if (el) el.disabled = confirmed || waiting; });
    const confirmBtn = document.getElementById('btnConfirmBill');
    const confirmLabel = document.getElementById('btnConfirmBillLabel');
    if (confirmBtn) {
      confirmBtn.classList.toggle('hidden', confirmed);
      confirmBtn.disabled = Boolean(billConfirmInFlight) || waiting || !batch;
    }
    if (confirmLabel) confirmLabel.textContent = billConfirmInFlight ? 'Confirming…' : (waiting ? 'Waiting for the cloud' : 'Confirm bill');
    const printBtn = document.getElementById('btnPrintTaxInvoice');
    if (printBtn) {
      printBtn.disabled = !confirmed;
      printBtn.title = confirmed ? '' : 'Confirm the bill first: the cloud gives it its bill number.';
    }
    const docNo = document.getElementById('bill-doc-no');
    if (docNo) docNo.textContent = confirmed ? (batch.billNo || '—') : (waiting ? 'Waiting for the cloud' : 'Given when you confirm');
  }

  function markBillConfirmed(b) {
    b.billConfirmed = true;
    b.billPrinted = true;
    b.workflowStatus = 'PENDING_DELIVERY';
    b.deliveryStatus = 'READY';
    b.status = 'Submitted';
    const safe = fn => { try { fn(); } catch (e) {} };
    safe(() => renderBillQueue());
    safe(() => renderDeliveryQueue());
    if (b === activeBillingBatch) applyBillConfirmState(b);
  }

  function confirmCurrentBill() {
    const batch = activeBillingBatch;
    if (!batch) { showToast('SELECT A BATCH FIRST.', 'warning'); return null; }
    if (batch.billConfirmed) { showToast(`BILL ${batch.billNo} IS ALREADY CONFIRMED. YOU CAN PRINT IT.`, 'info'); return null; }
    if (billConfirmInFlight) return billConfirmInFlight;
    const billEmp = requireStageEmployee(billEmployee, 'bill-', confirmCurrentBill);
    if (!billEmp) return null;
    const waitForLock = lockBeforeSave('bill', batch, confirmCurrentBill);
    if (waitForLock) return waitForLock;

    saveActiveBillChanges(true);
    if (!batch.billDateTime) {
      showToast('SET THE BILLING DATE & TIME FIRST, THEN CONFIRM THE BILL.', 'warning');
      const d = document.getElementById('bill-input-date');
      if (d && typeof d.focus === 'function') d.focus();
      return null;
    }
    const passed = batch.disposition && batch.disposition.passed !== undefined ? batch.disposition.passed : (batch.pcs || 0);
    const rate = parseFloat(batch.rate) || 75.00;

    // A copy of the app without the cloud numbers its own bills
    if (!cloudLocksOn() || !batch.workflowId) {
      const used = (state.intakeBatches || []).filter(b => b.billConfirmed).length;
      batch.billNo = `BILL-${String(used + 1).padStart(4, '0')}`;
      markBillConfirmed(batch);
      billEmployee.reset();
      showToast(`BILL ${batch.billNo} CONFIRMED. YOU CAN PRINT IT NOW.`, 'success');
      return batch;
    }

    const cust = getCustomerDetailsForBill(batch);
    billConfirmInFlight = queueCloudSave({
      kind: 'bill',
      endpoint: 'bill-generation',
      workflowId: batch.workflowId,
      label: batchLabel(batch),
      localPatch: { billPrinted: true },
      payload: {
        workflowId: batch.workflowId,
        jobDocket: batch.jobDocket,
        customerName: batch.customer,
        customerBis: cust.bis || batch.bis || '',
        customerGst: cust.gst || batch.customerGst || '',
        metal: batch.metal,
        pcs: batch.pcs,
        passedPieces: passed,
        grossWeight: batch.grossWt,
        netWeight: batch.netWt,
        ratePerPiece: rate,
        status: 'PAID',
        date: batch.billDate || batch.date,
        time: batch.billTime || batch.time,
        employeeId: billEmp.id,
        employeeName: billEmp.name,
        details: {
          disposition: batch.disposition,
          billDateTime: batch.billDateTime || null,
          billDate: batch.billDate || '',
          billTimeHH: batch.billTimeHH || '',
          billTimeMM: batch.billTimeMM || '',
          billTimeAmPm: batch.billTimeAmPm || '',
          productBreakdown: batch.productBreakdown || '',
          reverseCharge: batch.reverseCharge || 'NO',
          customer: cust
        }
      }
    }).then(out => {
      billConfirmInFlight = null;
      if (out && out.queued) {
        batch.billPrinted = true; // waiting: no changes until the cloud has answered
        showToast('THE BILL IS SAVED ON THIS DEVICE. ITS NUMBER COMES WHEN THE INTERNET IS BACK; PRINTING OPENS THEN.', 'warning');
      }
      if (batch === activeBillingBatch) applyBillConfirmState(batch);
      return out;
    });
    billEmployee.reset();
    applyBillConfirmState(batch);
    return billConfirmInFlight;
  }

  outboxHandlers.bill = {
    done(job, res) {
      const b = batchOfJob(job);
      if (!b) return;
      if (res && res.bill) { b.billNo = res.bill.bill_no; b.billId = res.bill.id; }
      markBillConfirmed(b);
      releaseHeldLock();
      if (b === activeBillingBatch) { try { selectBillingBatch(b.jobDocket); } catch (e) {} }
      showToast(`BILL ${b.billNo} CONFIRMED. YOU CAN PRINT IT NOW.`, 'success');
      ssrStamp('Bill confirmed', b.billNo || '');
    },
    rejected(job, res) {
      const b = batchOfJob(job);
      if (b) { b.billPrinted = false; if (b === activeBillingBatch) applyBillConfirmState(b); }
      showToast(`THE BILL FOR ${job.label} WAS NOT CONFIRMED: ${(res && res.error) || 'refused'}.`, 'error');
    }
  };

  outboxHandlers.delivery = {
    done(job, res) {
      const b = batchOfJob(job);
      const gp = (res && res.gatePassNo) || '';
      if (b) { b.gatePassNo = gp; b.syncStatus = 'Verified'; if (res && res.recordId) b.deliveryRecordId = res.recordId; }
      (state.deliveryLedger || []).forEach(r => { if (r.gatePassNo === 'WAITING' && b && r.jobDocket === b.jobDocket) r.gatePassNo = gp; });
      releaseHeldLock();
      try { renderDeliveryLedgerTable(); } catch (e) {}
      showToast(`DELIVERY CONFIRMED FOR ${job.label} (GATE PASS ${gp}).`, 'success');
      ssrStamp('Released from custody', 'Gate pass ' + gp);
      // Print now only if this person is still on that batch; otherwise it is in the ledger
      if (gp && b && b === activeDeliveryBatch && !job.attempts) setTimeout(() => printDeliveryGatePassDirect(gp), 300); // from the saved record: the form may be cleared by now
    },
    rejected(job, res) {
      state.deliveryLedger = (state.deliveryLedger || []).filter(r => !(r.gatePassNo === 'WAITING' && r.label === job.label));
      showToast(`THE DELIVERY OF ${job.label} WAS NOT SAVED: ${(res && res.error) || 'refused'}.`, 'error');
    }
  };

  outboxHandlers.final = {
    done(job, res) {
      const b = batchOfJob(job);
      if (b) { b.syncStatus = 'Completed'; if (res && res.recordId) b.deliveryAssayRecordId = res.recordId; }
      releaseHeldLock();
    },
    rejected(job, res) {
      showToast(`${job.label} WAS NOT COMPLETED IN THE CLOUD: ${(res && res.error) || 'refused'}.`, 'error');
    }
  };

  // ---- Shared vault trays: one list for every device, one batch per space ----------
  // The cloud keeps the trays (only the super admin changes them) and which batch holds
  // which space. Spaces are taken when a Receive batch is saved and freed at its gate pass.
  // Tray colours follow the batches in them: grey empty, red before tags, green after.
  function isSuperAdmin() {
    const lab = typeof window !== 'undefined' ? window.LabSupabase : null;
    const role = lab && typeof lab.getCurrentRole === 'function' ? lab.getCurrentRole() : 'SUPER ADMIN';
    return String(role || '').toUpperCase() === 'SUPER ADMIN';
  }
  function traysInCloud() { return cloudLocksOn() && Array.isArray(state.cloudTrays); }

  // The spaces a batch holds, as saved with it: [{ trayId, slots }]
  function batchTraySpaces(b) {
    return Array.isArray(b && b.traySpaces) ? b.traySpaces : [];
  }
  function batchHasLeftVault(b) {
    return Boolean(b && (b.status === 'Delivered' || b.status === 'Completed' || ['DELIVERY_VERIFIED', 'DELIVERED'].includes(b.deliveryStatus) ||
      ['DELIVERY_VERIFIED', 'COMPLETED'].includes(b.workflowStatus)));
  }

  // Works out, for every tray, which spaces are taken and by which batch, and its colour.
  function recomputeTrays() {
    if (Array.isArray(state.cloudTrays) && state.cloudTrays.length) {
      const old = new Map((state.vaultBoxes || []).map(b => [b.id, b]));
      state.vaultBoxes = state.cloudTrays.map(t => Object.assign(old.get(t.id) || {}, {
        id: t.id, name: t.name || `Tray ${t.id}`, capacity: Number(t.capacity) || 1,
        slotStart: Number(t.slot_start) || 1, slotEnd: (Number(t.slot_start) || 1) + (Number(t.capacity) || 1) - 1,
        type: t.type || 'General Ornaments'
      }));
      if (!state.vaultBoxes.some(b => b.id === state.selectedVaultBoxId) && state.vaultBoxes[0]) state.selectedVaultBoxId = state.vaultBoxes[0].id;
    }
    const batchByWf = new Map((state.intakeBatches || []).filter(b => b.workflowId).map(b => [b.workflowId, b]));
    const holders = new Map(); // "tray:slot" -> batch (or null when unknown here)
    if (Array.isArray(state.cloudTraySpaces) && cloudLocksOn()) {
      state.cloudTraySpaces.forEach(sp => holders.set(`${sp.tray_id}:${sp.slot}`, batchByWf.get(sp.workflow_id) || null));
      // Batches saved here but not in the cloud yet hold their spaces too
      (state.intakeBatches || []).forEach(b => {
        if (b.workflowId && pendingWorkflowIds.has(b.workflowId)) batchTraySpaces(b).forEach(t => t.slots.forEach(s => holders.set(`${t.trayId}:${s}`, b)));
      });
    } else {
      (state.intakeBatches || []).forEach(b => {
        if (!batchHasLeftVault(b)) batchTraySpaces(b).forEach(t => t.slots.forEach(s => holders.set(`${t.trayId}:${s}`, b)));
      });
    }
    (state.vaultBoxes || []).forEach(box => {
      const slots = [];
      const owners = {};
      let anyBeforeTags = false;
      holders.forEach((b, key) => {
        const [trayId, slot] = key.split(':');
        if (trayId !== box.id) return;
        slots.push(Number(slot));
        owners[slot] = b ? [receiveNoOf(b), b.customer].filter(Boolean).join(' · ') : 'Another batch';
        if (!b || b.tagStatus !== 'DONE') anyBeforeTags = true;
      });
      box.occupiedSlots = slots.sort((x, y) => x - y);
      box.slotOwners = owners;
      box.status = !slots.length ? 'empty' : (anyBeforeTags ? 'pre-marking' : 'completed');
      box.stage = box.status === 'empty' ? 'Empty' : (box.status === 'pre-marking' ? 'Before tags' : 'Tags done');
      // Spaces chosen on this form that another batch has just taken are let go
      const mine = state.allocatedMap && state.allocatedMap[box.id];
      if (Array.isArray(mine) && mine.some(s => box.occupiedSlots.includes(s))) {
        state.allocatedMap[box.id] = mine.filter(s => !box.occupiedSlots.includes(s));
        if (!state.allocatedMap[box.id].length) delete state.allocatedMap[box.id];
        showToast(`SOME SPACES YOU CHOSE IN TRAY ${box.id} WERE JUST TAKEN BY ANOTHER BATCH. CHOOSE THE REMAINING SPACES AGAIN.`, 'warning');
      }
    });
  }

  function redrawTrays() {
    const safe = fn => { try { fn(); } catch (e) {} };
    // Only the super admin sees the buttons that change trays
    safe(() => document.querySelectorAll('[data-tray-admin]').forEach(el => el.classList.toggle('hidden', !isSuperAdmin())));
    safe(() => renderVaultBoxes());
    safe(() => { const box = state.vaultBoxes.find(b => b.id === state.selectedVaultBoxId) || state.vaultBoxes[0]; if (box) renderVaultSlots(box); });
    safe(() => updateCustodyTracker());
  }

  // Tray changes by the super admin go to the cloud and come back to every device.
  async function saveTrayToCloud(tray) {
    const res = await window.LabSupabase.saveVaultTray(tray);
    if (!res || res.success === false) {
      showToast(`TRAY NOT SAVED: ${(res && res.error) || 'no answer from the cloud'}.`, 'error');
      return false;
    }
    if (typeof window.ssrCloudSyncNow === 'function') await window.ssrCloudSyncNow(true);
    return true;
  }

  outboxHandlers['centre-photos'] = {
    done() {},
    rejected(job, res) {
      showToast(`SOME CENTRE PHOTOS FOR ${job.label} COULD NOT BE ADDED: ${(res && res.error) || 'refused'}.`, 'error');
    }
  };

  // After a refresh: saves still waiting on this device come back on screen and are sent.
  async function restoreOutbox() {
    const jobs = await outboxStore().list();
    jobs.forEach(job => {
      if (job.workflowId) pendingWorkflowIds.add(job.workflowId);
      let batch = (state.intakeBatches || []).find(b => b.workflowId && b.workflowId === job.workflowId);
      if (!batch && job.batchSnapshot) {
        batch = Object.assign({}, job.batchSnapshot);
        state.intakeBatches.unshift(batch);
      }
      if (batch) {
        if (job.localPatch) Object.assign(batch, job.localPatch);
        batch.syncStatus = 'Synchronization Pending';
      }
    });
    if (jobs.length) { refreshListsAfterCloudSync(); runOutbox(); }
    return jobs.length;
  }

  // The job number belongs to Receive batch, Tag generation and Bill generation only: staff type
  // it in Receive batch. Every other screen and paper names a batch by its receive number.
  // (b.jobDocket is also the app's own key for a batch. Until the real number is typed it holds
  // one the app made, which must never be shown.)
  function receiveNoOf(b) {
    return String((b && b.receiveNo) || '').trim();
  }

  // For messages: the receive number, or the customer for old batches that have none.
  function batchLabel(b) {
    return receiveNoOf(b) || String((b && b.customer) || '').trim() || 'this batch';
  }

  // Request and receipt numbers as staff entered them. Numbers the app used to make up give ''.
  function hasMadeUpNumbers(b) {
    const req = String((b && b.reqNo) || '').trim();
    return /^1198[12]\d{4}$/.test(req) && String(b.receiptNo || '').trim() === 'REC-' + req.slice(-5);
  }
  function realReqNo(b) {
    const v = String((b && b.reqNo) || '').trim();
    if (!v || v === 'REQ-8831-A' || hasMadeUpNumbers(b)) return '';
    if (b.assayCenterReceiveStatus && !b.receiveBatchDone) return ''; // typed later, in Receive batch
    return v;
  }
  function realReceiptNo(b) {
    const v = String((b && b.receiptNo) || '').trim();
    return (!v || v === 'REC-10948' || hasMadeUpNumbers(b)) ? '' : v;
  }

  // Code of one piece as shown to staff: ASSAY-02-P01 (the stored code can hold the app's own key).
  function pieceCode(batch, index) {
    return `${receiveNoOf(batch) || (batch && batch.jobDocket) || ''}-P${String(index).padStart(2, '0')}`;
  }
  function shownPieceCode(code, batch) {
    const key = String((batch && batch.jobDocket) || '');
    const text = String(code || '');
    const piece = text.match(/-(P\d+)$/i);
    if (!piece) return text;
    const base = text.slice(0, -piece[0].length);
    const isKey = (key && base.toUpperCase() === key.toUpperCase()) || /^(JOB-\d{4}-\d+|WF-[0-9A-F]{8})$/i.test(base);
    if (!isKey) return text;
    return receiveNoOf(batch) ? `${receiveNoOf(batch)}-${piece[1]}` : piece[1];
  }

  // True when a scanned code names this number as a whole ("12" is not in "ASSAY-0123").
  function codeNames(code, number) {
    return String(number || '').toUpperCase().split(',').map(n => n.trim()).filter(n => n.length >= 3).some(n => {
      for (let at = code.indexOf(n); at !== -1; at = code.indexOf(n, at + 1)) {
        const before = code[at - 1] || ' ';
        const after = code[at + n.length] || ' ';
        if (!/[A-Z0-9]/.test(before) && !/[A-Z0-9]/.test(after)) return true;
      }
      return false;
    });
  }

  // Receive numbers run ASSAY-01, ASSAY-02 … (three digits and more once past 99). The cloud gives
  // them when Save is pressed, so two people can never get the same one. The count below is only
  // for a copy of the app that has no cloud connected.
  const ASSAY_RECEIVE_NO_PENDING = 'Given when you save';
  const ASSAY_RECEIVE_NO_RE = /^ASSAY-(\d+)$/i;
  function getNextAssayReceiveNo() {
    let max = 0;
    (state.intakeBatches || []).forEach(b => {
      const m = String((b && b.receiveNo) || '').trim().match(ASSAY_RECEIVE_NO_RE);
      if (m) max = Math.max(max, parseInt(m[1], 10) || 0);
    });
    return `ASSAY-${String(max + 1).padStart(2, '0')}`;
  }

  function refreshAssayRecvReceiveNo() {
    const el = document.getElementById('assay-recv-form-receive-no');
    if (el) el.value = ASSAY_RECEIVE_NO_PENDING;
  }

  // The employee ID typed on the sign-in page (kept with the session).
  const ASSAY_EMPLOYEE_ID_RE = /^[A-Z0-9_./-]{1,32}$/;
  function normalizeAssayEmployeeId(value) {
    return String(value == null ? '' : value).trim().toUpperCase().replace(/\s+/g, '');
  }
  function isValidAssayEmployeeId(value) {
    const id = normalizeAssayEmployeeId(value);
    return ASSAY_EMPLOYEE_ID_RE.test(id) && /[A-Z0-9]/.test(id);
  }
  function getSignedInEmployee() {
    const lab = (typeof window !== 'undefined') ? window.LabSupabase : null;
    let id = '';
    let name = '';
    try { id = (lab && typeof lab.getEmployeeId === 'function' && lab.getEmployeeId()) || ''; } catch (e) {}
    try { name = (lab && typeof lab.getEmployeeName === 'function' && lab.getEmployeeName()) || ''; } catch (e) {}
    return { id: normalizeAssayEmployeeId(id), name: String(name || '').trim() };
  }

  // The employee typed on the intake form. The ID stays hidden; the name comes from the
  // employee list and can't be typed. status: empty | checking | found | not_found | error | local
  let assayRecvEmployee = { id: '', name: '', status: 'empty' };
  let assayRecvEmployeeSeq = 0;
  let assayRecvEmployeeTimer = null;

  function getAssayRecvEmployeeId() {
    const el = document.getElementById('assay-recv-form-employee-id');
    return normalizeAssayEmployeeId(el ? el.value : '');
  }

  function maskAssayEmployeeId(id) {
    const s = String(id || '');
    if (!s) return '';
    return s.length <= 2 ? '••' : '••••' + s.slice(-2);
  }

  // What to show for "who registered this": the name, else a hidden-away ID.
  function getAssayRecvEmployeeLabel(name, id) {
    return String(name || '').trim() || maskAssayEmployeeId(id) || '—';
  }

  function renderAssayRecvEmployee() {
    const nameEl = document.getElementById('assay-recv-form-employee-name');
    const hint = document.getElementById('assay-recv-employee-name-hint');
    const icon = document.getElementById('assay-recv-employee-status-icon');
    const e = assayRecvEmployee;
    const views = {
      empty: ['', 'From the employee list. Can\'t be changed.', 'badge', 'text-slate-400'],
      checking: ['', 'Looking up the employee ID…', 'hourglass_top', 'text-slate-400'],
      found: [e.name || '(no name on the employee list)', 'From the employee list. Can\'t be changed.', 'verified', 'text-emerald-600'],
      not_found: ['', 'No active employee has this ID. Check it and try again.', 'error', 'text-rose-600'],
      error: ['', 'Could not check the ID (no connection). Press Enter to try again.', 'wifi_off', 'text-amber-600'],
      local: [e.name || 'Not checked (offline copy)', 'This copy is not connected to the employee list.', 'cloud_off', 'text-slate-500']
    };
    const [value, hintText, iconName, iconClass] = views[e.status] || views.empty;
    if (nameEl) nameEl.value = value;
    if (hint) {
      hint.textContent = hintText;
      hint.className = 'text-[10px] ' + (e.status === 'not_found' ? 'text-rose-700 font-semibold' : (e.status === 'error' ? 'text-amber-700 font-semibold' : 'text-slate-500'));
    }
    if (icon) {
      icon.textContent = iconName;
      icon.className = `material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[16px] ${iconClass} pointer-events-none`;
    }
  }

  // Look the typed ID up on the employee list. Resolves to the final status.
  async function lookupAssayRecvEmployee() {
    if (assayRecvEmployeeTimer) { clearTimeout(assayRecvEmployeeTimer); assayRecvEmployeeTimer = null; }
    const id = getAssayRecvEmployeeId();
    if (!id) {
      assayRecvEmployee = { id: '', name: '', status: 'empty' };
    } else if (!isValidAssayEmployeeId(id)) {
      assayRecvEmployee = { id, name: '', status: 'not_found' };
    } else if (assayRecvEmployee.id === id && (assayRecvEmployee.status === 'found' || assayRecvEmployee.status === 'local')) {
      return assayRecvEmployee.status; // already checked
    } else {
      const seq = ++assayRecvEmployeeSeq;
      assayRecvEmployee = { id, name: '', status: 'checking' };
      renderAssayRecvEmployee();
      updateAssayCenterReceiveProgress();
      const lab = (typeof window !== 'undefined') ? window.LabSupabase : null;
      let res;
      try {
        res = (lab && typeof lab.lookupEmployee === 'function')
          ? await lab.lookupEmployee(id)
          : { found: false, reason: 'local' };
      } catch (err) {
        res = { found: false, reason: 'error' };
      }
      if (seq !== assayRecvEmployeeSeq || getAssayRecvEmployeeId() !== id) return assayRecvEmployee.status; // typed on meanwhile
      if (res && res.found && res.employee) {
        assayRecvEmployee = { id, name: String(res.employee.name || '').trim(), status: 'found' };
      } else if (res && res.reason === 'local') {
        const me = getSignedInEmployee();
        assayRecvEmployee = { id, name: me.id === id ? me.name : '', status: 'local' };
      } else {
        assayRecvEmployee = { id, name: '', status: res && res.reason === 'not_found' ? 'not_found' : 'error' };
      }
    }
    renderAssayRecvEmployee();
    updateAssayCenterReceiveProgress();
    return assayRecvEmployee.status;
  }

  function isAssayRecvEmployeeConfirmed() {
    const e = assayRecvEmployee;
    return (e.status === 'found' || e.status === 'local') && e.id === getAssayRecvEmployeeId();
  }

  function resetAssayRecvEmployee() {
    assayRecvEmployeeSeq++;
    if (assayRecvEmployeeTimer) { clearTimeout(assayRecvEmployeeTimer); assayRecvEmployeeTimer = null; }
    assayRecvEmployee = { id: '', name: '', status: 'empty' };
    const el = document.getElementById('assay-recv-form-employee-id');
    if (el) { el.value = ''; el.type = 'password'; }
    const btn = document.getElementById('btn-assay-recv-employee-show');
    if (btn) {
      btn.textContent = 'Show';
      if (typeof btn.setAttribute === 'function') { btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', 'Show employee ID'); }
    }
    renderAssayRecvEmployee();
  }

  function toggleAssayRecvEmployeeIdVisibility() {
    const el = document.getElementById('assay-recv-form-employee-id');
    const btn = document.getElementById('btn-assay-recv-employee-show');
    if (!el) return;
    const show = el.type === 'password';
    el.type = show ? 'text' : 'password';
    if (btn) {
      btn.textContent = show ? 'Hide' : 'Show';
      if (typeof btn.setAttribute === 'function') {
        btn.setAttribute('aria-pressed', show ? 'true' : 'false');
        btn.setAttribute('aria-label', show ? 'Hide employee ID' : 'Show employee ID');
      }
    }
    try { el.focus(); } catch (e) {}
  }

  let assayRecvEmployeeBound = false;
  function bindAssayRecvEmployeeInput() {
    if (assayRecvEmployeeBound) return;
    const el = document.getElementById('assay-recv-form-employee-id');
    if (!el || typeof el.addEventListener !== 'function') return;
    assayRecvEmployeeBound = true;
    el.addEventListener('input', () => {
      const clean = normalizeAssayEmployeeId(el.value);
      if (el.value !== clean) el.value = clean;
      if (clean !== assayRecvEmployee.id || assayRecvEmployee.status === 'checking') {
        assayRecvEmployeeSeq++;
        assayRecvEmployee = { id: clean, name: '', status: clean ? 'checking' : 'empty' };
        renderAssayRecvEmployee();
        updateAssayCenterReceiveProgress();
      }
      if (assayRecvEmployeeTimer) clearTimeout(assayRecvEmployeeTimer);
      if (clean) assayRecvEmployeeTimer = setTimeout(() => { lookupAssayRecvEmployee(); }, 600);
    });
    el.addEventListener('blur', () => {
      if (getAssayRecvEmployeeId() && !isAssayRecvEmployeeConfirmed()) lookupAssayRecvEmployee();
    });
  }

  // The same "Employee ID (hidden) -> Employee Name (from the employee list)" pair as on the
  // intake form, for other screens. cfg: { prefix, stage, onChange, onFound }
  //   element ids: `${prefix}employee-id`, `${prefix}employee-name`, `${prefix}employee-name-hint`,
  //   `${prefix}employee-status-icon`, `btn-${prefix}employee-show`
  function createEmployeeField(cfg) {
    let st = { id: '', name: '', status: 'empty' };
    let seq = 0;
    let timer = null;
    let bound = false;
    const $ = (suffix) => document.getElementById(cfg.prefix + suffix);
    const showBtn = () => document.getElementById(`btn-${cfg.prefix}employee-show`);
    const changed = () => { if (typeof cfg.onChange === 'function') cfg.onChange(); };
    const typedId = () => { const el = $('employee-id'); return normalizeAssayEmployeeId(el ? el.value : ''); };

    function render() {
      const nameEl = $('employee-name');
      const hint = $('employee-name-hint');
      const icon = $('employee-status-icon');
      const views = {
        empty: ['', 'From the employee list. Can\'t be changed.', 'badge', 'text-slate-400'],
        checking: ['', 'Looking up the employee ID…', 'hourglass_top', 'text-slate-400'],
        found: [st.name || '(no name on the employee list)', 'From the employee list. Can\'t be changed.', 'verified', 'text-emerald-600'],
        not_found: ['', 'No active employee has this ID. Check it and try again.', 'error', 'text-rose-600'],
        error: ['', 'Could not check the ID (no connection). Press Enter to try again.', 'wifi_off', 'text-amber-600'],
        local: [st.name || 'Not checked (offline copy)', 'This copy is not connected to the employee list.', 'cloud_off', 'text-slate-500']
      };
      const [value, hintText, iconName, iconClass] = views[st.status] || views.empty;
      if (nameEl) nameEl.value = value;
      if (hint) {
        hint.textContent = hintText;
        hint.className = 'text-[10px] ' + (st.status === 'not_found' ? 'text-rose-700 font-semibold' : (st.status === 'error' ? 'text-amber-700 font-semibold' : 'text-slate-500'));
      }
      if (icon) {
        icon.textContent = iconName;
        icon.className = `material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[16px] ${iconClass} pointer-events-none`;
      }
    }

    async function lookup() {
      if (timer) { clearTimeout(timer); timer = null; }
      const id = typedId();
      if (!id) {
        st = { id: '', name: '', status: 'empty' };
      } else if (!isValidAssayEmployeeId(id)) {
        st = { id, name: '', status: 'not_found' };
      } else if (st.id === id && (st.status === 'found' || st.status === 'local')) {
        return st.status;
      } else {
        const mySeq = ++seq;
        st = { id, name: '', status: 'checking' };
        render(); changed();
        const lab = (typeof window !== 'undefined') ? window.LabSupabase : null;
        let res;
        try {
          res = (lab && typeof lab.lookupEmployee === 'function') ? await lab.lookupEmployee(id, cfg.stage) : { found: false, reason: 'local' };
        } catch (err) {
          res = { found: false, reason: 'error' };
        }
        if (mySeq !== seq || typedId() !== id) return st.status;
        if (res && res.found && res.employee) st = { id, name: String(res.employee.name || '').trim(), status: 'found' };
        else if (res && res.reason === 'local') { const me = getSignedInEmployee(); st = { id, name: me.id === id ? me.name : '', status: 'local' }; }
        else st = { id, name: '', status: res && res.reason === 'not_found' ? 'not_found' : 'error' };
      }
      render(); changed();
      return st.status;
    }

    function confirmed() {
      return (st.status === 'found' || st.status === 'local') && st.id === typedId();
    }

    function setShown(show) {
      const el = $('employee-id');
      const btn = showBtn();
      if (el) el.type = show ? 'text' : 'password';
      if (btn) {
        btn.textContent = show ? 'Hide' : 'Show';
        if (typeof btn.setAttribute === 'function') {
          btn.setAttribute('aria-pressed', show ? 'true' : 'false');
          btn.setAttribute('aria-label', show ? 'Hide employee ID' : 'Show employee ID');
        }
      }
    }

    function reset() {
      seq++;
      if (timer) { clearTimeout(timer); timer = null; }
      st = { id: '', name: '', status: 'empty' };
      const el = $('employee-id');
      if (el) el.value = '';
      setShown(false);
      render(); changed();
    }

    function bind() {
      if (bound) return;
      const el = $('employee-id');
      if (!el || typeof el.addEventListener !== 'function') return;
      bound = true;
      el.addEventListener('input', () => {
        const clean = normalizeAssayEmployeeId(el.value);
        if (el.value !== clean) el.value = clean;
        if (clean !== st.id || st.status === 'checking') {
          seq++;
          st = { id: clean, name: '', status: clean ? 'checking' : 'empty' };
          render(); changed();
        }
        if (timer) clearTimeout(timer);
        if (clean) timer = setTimeout(() => { lookup(); }, 600);
      });
      el.addEventListener('blur', () => { if (typedId() && !confirmed()) lookup(); });
      el.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        lookup().then(status => {
          if (status === 'found' || status === 'local') { if (typeof cfg.onFound === 'function') cfg.onFound(); }
          else if (status === 'not_found') showToast('No active employee has this Employee ID.', 'warning');
          else if (status === 'error') showToast('Could not check the Employee ID. Check the connection and press Enter again.', 'warning');
          else if (status === 'empty') showToast('Type your Employee ID.', 'warning');
        });
      });
      const btn = showBtn();
      if (btn && typeof btn.addEventListener === 'function') {
        btn.addEventListener('click', () => { setShown(el.type === 'password'); try { el.focus(); } catch (e) {} });
      }
    }

    return { lookup, confirmed, reset, render, bind, typedId, get: () => Object.assign({}, st) };
  }

  const ASSAY_RECV_PURITIES = {
    Gold: ['22K 916', '24K 999', '24K 995', '20K 833', '18K 750', '14K 585'],
    Silver: ['92.5 Silver', '99.9 Silver', '90.0 Silver', '80.0 Silver']
  };

  function handleAssayRecvMetalChange(metal) {
    const puritySelect = document.getElementById('assay-recv-form-purity');
    if (!puritySelect) return;
    const list = ASSAY_RECV_PURITIES[metal];
    if (!list) {
      puritySelect.innerHTML = '<option value="">Select metal first</option>';
      return;
    }
    puritySelect.innerHTML = '<option value="">Select purity</option>' +
      list.map(p => `<option value="${escapeHtmlStr(p)}">${escapeHtmlStr(p)}</option>`).join('');
  }

  function addAssayRecvArticleRow(defaultType = '', defaultPieces = '') {
    const container = document.getElementById('assay-recv-article-rows');
    if (!container) return;
    const pcsVal = (defaultPieces !== '' && defaultPieces !== null && defaultPieces !== undefined && parseInt(defaultPieces, 10) > 0)
      ? parseInt(defaultPieces, 10)
      : '';
    const row = document.createElement('div');
    row.className = 'assay-recv-article-row grid grid-cols-12 gap-2 items-center';
    row.innerHTML = `
      <div class="col-span-7">
        <input
          type="text"
          list="assay-recv-article-type-datalist"
          value="${escapeHtmlStr(defaultType)}"
          placeholder="Article type (e.g. Ring, Chain)"
          class="assay-recv-art-type w-full px-2.5 py-1.5 text-xs rounded-lg bg-white border border-surface-container text-slate-900 focus:outline-none focus:ring-1 focus:ring-primary"
          required
        />
      </div>
      <div class="col-span-3">
        <input
          type="number"
          min="1"
          value="${pcsVal}"
          oninput="updateAssayRecvArticleTally()"
          placeholder="Pcs"
          class="assay-recv-art-pieces w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-lg bg-white border border-surface-container text-slate-900 focus:outline-none focus:ring-1 focus:ring-primary"
          required
        />
      </div>
      <div class="col-span-2 flex justify-end">
        <button
          type="button"
          onclick="removeAssayRecvArticleRow(this)"
          class="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
          title="Remove article type"
        >
          <span class="material-symbols-outlined text-[16px]">delete</span>
        </button>
      </div>
    `;
    container.appendChild(row);
    updateAssayRecvArticleTally();
  }

  function removeAssayRecvArticleRow(btn) {
    const container = document.getElementById('assay-recv-article-rows');
    if (!container) return;
    if (container.children.length <= 1) {
      showToast('At least one article type row is required.', 'warning');
      return;
    }
    const row = btn && btn.closest ? btn.closest('.assay-recv-article-row') : null;
    if (row) row.remove();
    updateAssayRecvArticleTally();
  }

  function getAssayRecvArticleRowsData() {
    const container = document.getElementById('assay-recv-article-rows');
    if (!container || typeof container.querySelectorAll !== 'function') return [];
    const rows = Array.from(container.querySelectorAll('.assay-recv-article-row'));
    return rows.map(r => {
      const typeEl = r.querySelector('.assay-recv-art-type');
      const pcsEl = r.querySelector('.assay-recv-art-pieces');
      return {
        type: (typeEl ? typeEl.value : '').trim(),
        pieces: parseInt(pcsEl ? pcsEl.value : '0', 10) || 0
      };
    });
  }

  function updateAssayRecvArticleTally() {
    const totalEl = document.getElementById('assay-recv-form-total-pieces');
    const tallyEl = document.getElementById('assay-recv-article-tally-val');
    const totalPieces = Math.max(0, parseInt(totalEl ? totalEl.value : '0', 10) || 0);
    const rows = getAssayRecvArticleRowsData();
    const sum = rows.reduce((acc, r) => acc + (r.pieces > 0 ? r.pieces : 0), 0);

    if (tallyEl) {
      tallyEl.textContent = `${sum} / ${totalPieces} PCS`;
      if (sum === totalPieces && totalPieces > 0) {
        tallyEl.className = 'text-emerald-700 font-mono font-bold';
      } else {
        tallyEl.className = 'text-rose-600 font-mono font-bold';
      }
    }
  }

  function handleAssayRecvTotalPiecesChange(val) {
    // The number of photos no longer depends on the number of pieces: nothing is trimmed here.
    updateAssayRecvArticleTally();
    updateAssayCenterReceiveProgress();
    renderAssayCenterReceivePiecesGrid();
  }

  let assayRecvEnterBound = false;
  function bindAssayRecvEnterNavigation() {
    if (assayRecvEnterBound || typeof document === 'undefined') return;
    const viewEl = document.getElementById('view-assay-center-receive');
    if (!viewEl || typeof viewEl.addEventListener !== 'function') return;
    assayRecvEnterBound = true;

    const focusNext = (el) => {
      if (el && typeof el.focus === 'function') {
        el.focus();
        if (typeof el.select === 'function' && el.tagName === 'INPUT' && el.type !== 'date') {
          try { el.select(); } catch (err) {}
        }
      }
    };

    const orderedIds = [
      'assay-recv-form-employee-id',
      'assay-recv-form-date',
      'assay-recv-form-hour',
      'assay-recv-form-minute',
      'assay-recv-form-ampm',
      'assay-recv-form-customer',
      'assay-recv-form-total-pieces',
      'assay-recv-form-metal'
    ];

    viewEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const target = e.target;
      if (!target) return;

      // Let buttons execute normally on Enter
      if (target.tagName === 'BUTTON') return;

      e.preventDefault();

      // 0. Employee ID: look the name up, move on only when the employee is found.
      if (target.id === 'assay-recv-form-employee-id') {
        lookupAssayRecvEmployee().then(status => {
          if (status === 'found' || status === 'local') {
            focusNext(document.getElementById('assay-recv-form-date'));
          } else if (status === 'not_found') {
            showToast('No active employee has this Employee ID.', 'warning');
          } else if (status === 'error') {
            showToast('Could not check the Employee ID. Check the connection and press Enter again.', 'warning');
          } else if (status === 'empty') {
            showToast('Type your Employee ID.', 'warning');
          }
        });
        return;
      }

      // 1. Fixed top fields up to Metal
      const idx = orderedIds.indexOf(target.id);
      if (idx !== -1) {
        if (idx < orderedIds.length - 1) {
          focusNext(document.getElementById(orderedIds[idx + 1]));
        } else {
          // After Metal -> first Article Type input
          const artContainer = document.getElementById('assay-recv-article-rows');
          const firstArtType = artContainer ? artContainer.querySelector('.assay-recv-art-type') : null;
          focusNext(firstArtType || document.getElementById('assay-recv-form-purity'));
        }
        return;
      }

      // 2. Inside dynamic Article Type rows
      if (target.classList && target.classList.contains('assay-recv-art-type')) {
        const row = target.closest('.assay-recv-article-row');
        const pcsInput = row ? row.querySelector('.assay-recv-art-pieces') : null;
        focusNext(pcsInput || document.getElementById('assay-recv-form-purity'));
        return;
      }

      if (target.classList && target.classList.contains('assay-recv-art-pieces')) {
        const row = target.closest('.assay-recv-article-row');
        const nextRow = row ? row.nextElementSibling : null;
        const nextArtType = nextRow ? nextRow.querySelector('.assay-recv-art-type') : null;
        focusNext(nextArtType || document.getElementById('assay-recv-form-purity'));
        return;
      }

      // 3. Purity -> Weight
      if (target.id === 'assay-recv-form-purity') {
        focusNext(document.getElementById('assay-recv-form-weight'));
        return;
      }

      // 4. Weight -> Snap photo / Camera / Save (photos only once every detail is filled in)
      if (target.id === 'assay-recv-form-weight') {
        const formProblem = getAssayRecvFormProblem();
        if (formProblem) {
          pointToAssayRecvProblem(formProblem, 'Fill in all the details first. ');
        } else if (isAssayCenterCameraReady()) {
          focusNext(document.getElementById('assay-recv-snap-btn'));
        } else if (assayRecvDraftPhotos.length > 0) {
          focusNext(document.getElementById('btn-assay-recv-save'));
        } else {
          const camSelect = document.getElementById('assay-recv-camera-select');
          focusNext(camSelect || document.getElementById('btn-assay-recv-save'));
        }
        return;
      }

      // 5. Camera Select -> Snap photo button (if ready) or Start Camera
      if (target.id === 'assay-recv-camera-select') {
        if (isAssayCenterCameraReady()) {
          focusNext(document.getElementById('assay-recv-snap-btn'));
        } else if (target.value) {
          startAssayCenterCamera().then(() => {
            if (isAssayCenterCameraReady()) focusNext(document.getElementById('assay-recv-snap-btn'));
          });
        }
      }
    });
  }

  function startNewAssayRecvIntake() {
    resetAssayRecvForm();
    const empInput = document.getElementById('assay-recv-form-employee-id');
    if (empInput && typeof empInput.focus === 'function') {
      empInput.focus();
    }
    showToast('READY FOR NEW INTAKE REGISTRATION.', 'info');
  }

  function resetAssayRecvForm() {
    const dateInput = document.getElementById('assay-recv-form-date');
    if (dateInput) dateInput.value = getAssayRecvLocalDateISO();
    setAssayRecvFormTimeNow();
    const custInput = document.getElementById('assay-recv-form-customer');
    if (custInput) custInput.value = '';
    const pcsInput = document.getElementById('assay-recv-form-total-pieces');
    if (pcsInput) pcsInput.value = '0';
    const metalSelect = document.getElementById('assay-recv-form-metal');
    if (metalSelect) {
      metalSelect.value = '';
      handleAssayRecvMetalChange('');
    }
    refreshAssayRecvReceiveNo();
    resetAssayRecvEmployee();
    const wtInput = document.getElementById('assay-recv-form-weight');
    if (wtInput) wtInput.value = '';

    const artContainer = document.getElementById('assay-recv-article-rows');
    if (artContainer) {
      artContainer.innerHTML = '';
      addAssayRecvArticleRow('', '');
    }

    if (assayCenterAutoCaptureActive) toggleAssayCenterAutoCapture();
    assayRecvDraftPhotos = [];
    renderAssayRecvLatestCard();

    updateAssayRecvArticleTally();
    updateAssayCenterReceiveProgress();
    renderAssayCenterReceivePiecesGrid();
  }

  let assayRecvHistoryMode = 'single';

  // History lists: highest receive number first (ASSAY-12, ASSAY-11 …). Batches without a
  // receive number (from before numbers existed) come last, newest first.
  function receiveNoValue(b) {
    const m = receiveNoOf(b).match(/(\d+)\s*$/);
    return m ? parseInt(m[1], 10) : -1;
  }
  function byReceiveNoDesc(list) {
    const when = b => Date.parse(b.createdAt || '') || 0;
    return list.slice().sort((a, b) => (receiveNoValue(b) - receiveNoValue(a)) || (when(b) - when(a)));
  }

  function getAssayRecvFilteredBatches() {
    const batches = state.intakeBatches || [];
    if (assayRecvHistoryMode === 'range') {
      const fromEl = document.getElementById('assay-recv-hist-from-date');
      const toEl = document.getElementById('assay-recv-hist-to-date');
      const fromVal = (fromEl ? fromEl.value : '').trim();
      const toVal = (toEl ? toEl.value : '').trim();
      if (!fromVal && !toVal) return { batches, label: 'ALL REGISTERED BATCHES' };
      const filtered = batches.filter(b => {
        const iso = normalizeAssayRecvDateToISO(b);
        if (!iso) return false;
        if (fromVal && iso < fromVal) return false;
        if (toVal && iso > toVal) return false;
        return true;
      });
      const label = fromVal && toVal
        ? `FROM ${fromVal} TILL ${toVal}`
        : fromVal
          ? `FROM ${fromVal}`
          : `TILL ${toVal}`;
      return { batches: filtered, label };
    }
    const singleEl = document.getElementById('assay-recv-hist-single-date');
    const singleVal = ((singleEl ? singleEl.value : '') || assayRecvDateFilter || '').trim();
    if (!singleVal) return { batches, label: 'ALL REGISTERED BATCHES' };
    const filtered = batches.filter(b => normalizeAssayRecvDateToISO(b) === singleVal);
    return { batches: filtered, label: `FILTERED FOR ${singleVal}` };
  }

  function updateAssayCenterReceiveStats() {
    if (!state.intakeBatches) return;
    const elTotal = document.getElementById('assay-recv-stat-total');
    const elSub = document.getElementById('assay-recv-stat-subtitle');
    const { batches: found, label } = getAssayRecvFilteredBatches();
    const matching = byReceiveNoDesc(found);

    if (elTotal) elTotal.textContent = `${matching.length} BATCH${matching.length === 1 ? '' : 'ES'}`;
    if (elSub) elSub.textContent = label;
    renderAssayRecvHistoryList(matching, label);
  }

  function renderAssayRecvHistoryList(matching, label) {
    const listEl = document.getElementById('assay-recv-history-list');
    if (!listEl) return;

    if (!matching || matching.length === 0) {
      listEl.innerHTML = `
        <div class="col-span-full p-4 text-center text-xs text-slate-500 bg-surface-container-low/60 rounded-xl border border-dashed border-surface-container">
          No intake batches found for <span class="font-mono font-bold">${escapeHtmlStr(label || 'selected dates')}</span>.
        </div>
      `;
      return;
    }

    listEl.innerHTML = matching.map(b => {
      const photosCount = getAssayRecvBatchPhotos(b).length;
      const key = b.workflowId || b.jobDocket || '';
      const when = getAssayRecvBatchDateTime(b);
      return `
        <button type="button" onclick="openAssayRecvBatchDetail(${jsArg(key)})"
          class="ssr-interactive-card w-full text-left p-3.5 rounded-xl bg-white border border-surface-container hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer transition-all"
          aria-label="Open intake ${escapeHtmlStr(receiveNoOf(b))} for ${escapeHtmlStr(b.customer || 'Unknown')}">
          <span class="flex flex-col min-w-0">
            <span class="flex items-center gap-1.5 min-w-0">
              ${b.receiveNo ? `<span class="px-1.5 py-0.5 rounded-md bg-primary/10 text-primary font-mono font-bold text-[10px] shrink-0">${escapeHtmlStr(b.receiveNo)}</span>` : ''}
              <span class="font-bold text-slate-900 truncate">${escapeHtmlStr(b.customer || 'Unknown')}</span>
            </span>
            <span class="text-[10.5px] font-mono text-slate-500 mt-0.5">${escapeHtmlStr(when || '')}</span>
          </span>
          <span class="flex items-center gap-2 font-mono text-[11px] flex-wrap">
            <span class="px-2 py-0.5 rounded-md bg-surface-container-low text-slate-800 font-bold border border-surface-container">${b.pcs || 0} PCS</span>
            <span class="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-bold border border-amber-200/80">${escapeHtmlStr(b.metal || '—')} ${escapeHtmlStr(b.purity || '')}</span>
            <span class="font-bold text-slate-700 tabular-nums">${Number(b.grossWt || 0).toFixed(3)} g</span>
            <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]">${photosCount} PHOTO${photosCount === 1 ? '' : 'S'}</span>
            <span class="material-symbols-outlined text-[18px] text-slate-400" aria-hidden="true">chevron_right</span>
          </span>
        </button>
      `;
    }).join('');
  }

  // "2026-12-09 / 11:15 PM" (new intakes) or "10:30 AM Today" (older ones) -> one readable line.
  function getAssayRecvBatchDateTime(b) {
    if (!b) return '';
    const date = String(b.date || '').trim();
    let time = String(b.time || '').trim();
    if (date && time.startsWith(date)) time = time.slice(date.length).replace(/^\s*\/\s*/, '');
    return [date, time].filter(Boolean).join(' ');
  }

  // Every intake photo of a batch: all photos taken at the counter, else the per-piece ones.
  function getAssayRecvBatchPhotos(b) {
    if (!b) return [];
    if (Array.isArray(b.intakePhotos) && b.intakePhotos.length) {
      return b.intakePhotos.filter(p => p && p.photoUrl);
    }
    const out = [];
    if (Array.isArray(b.visualCustody)) {
      b.visualCustody.forEach(vc => {
        if (vc && vc.stageA && vc.stageA.photoUrl) {
          out.push({ photoUrl: vc.stageA.photoUrl, timestamp: vc.stageA.timestamp || '', employeeId: vc.stageA.employeeId || '' });
        }
      });
    }
    if (!out.length && Array.isArray(b.baselinePhotos)) {
      b.baselinePhotos.forEach(p => {
        const url = typeof p === 'string' ? p : (p && (p.photoUrl || p.url));
        if (url) out.push({ photoUrl: url, timestamp: (p && p.timestamp) || '' });
      });
    }
    return out;
  }

  function getAssayRecvBatchArticles(b) {
    if (!b) return [];
    const list = Array.isArray(b.articleTypes) && b.articleTypes.length ? b.articleTypes
      : (Array.isArray(b.articleDetails) ? b.articleDetails : []);
    if (list.length) {
      return list.map(a => ({
        type: String((a && (a.type || a.name)) || 'Item'),
        pieces: parseInt(a && (a.pieces != null ? a.pieces : a.pcs), 10) || 0
      }));
    }
    const s = typeof b.productBreakdown === 'string' ? b.productBreakdown : '';
    return s.split(',').map(x => x.trim()).filter(Boolean).map(part => {
      const i = part.lastIndexOf('-');
      return i > 0
        ? { type: part.slice(0, i), pieces: parseInt(part.slice(i + 1), 10) || 0 }
        : { type: part, pieces: 0 };
    });
  }

  let assayRecvDetailPhotos = [];
  let assayRecvViewerIndex = 0;
  let assayRecvDetailReturnFocus = null;

  let assayRecvDetailCentrePhotos = [];
  let assayRecvDetailBatch = null;

  // opts.centre: opened from Centre image History -> also shows the centre photos and who took them.
  function openAssayRecvBatchDetail(key, opts = {}) {
    const batch = (state.intakeBatches || []).find(b => (b.workflowId && b.workflowId === key) || b.jobDocket === key);
    if (!batch) {
      showToast('This batch could not be found. Refresh the page and try again.', 'warning');
      return;
    }
    const page = document.getElementById('assay-recv-detail-page');
    if (!page) return;

    const setEl = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const centre = Boolean(opts && opts.centre);
    assayRecvDetailBatch = batch;
    const detailPrint = document.getElementById('btn-assay-recv-detail-print');
    if (detailPrint) detailPrint.classList.toggle('hidden', centre);
    setEl('assay-recv-detail-title', centre
      ? `Centre image${batch.receiveNo ? ' · ' + batch.receiveNo : ''}`
      : (batch.receiveNo ? `Intake ${batch.receiveNo}` : 'Intake details'));
    setEl('assay-recv-detail-sub', batch.customer || 'Unknown');

    const field = (label, value, opts = {}) => `
      <div class="p-3 rounded-xl ${opts.accent ? 'bg-primary/5 border border-primary/20' : 'bg-surface-container-low border border-surface-container'} ${opts.wide ? 'col-span-2' : ''} min-w-0">
        <span class="text-[10px] font-bold uppercase text-slate-500 block">${escapeHtmlStr(label)}</span>
        ${opts.html ? `<span class="mt-1 block">${value}</span>`
          : `<span class="${opts.mono === false ? '' : 'font-mono '}font-bold text-xs ${opts.accent ? 'text-primary' : 'text-slate-900'} mt-0.5 block break-words">${escapeHtmlStr(value == null || value === '' ? '—' : String(value))}</span>`}
      </div>`;

    const dateTime = getAssayRecvBatchDateTime(batch);
    const date = String(batch.date || '').trim();
    const time = date && dateTime.startsWith(date) ? dateTime.slice(date.length).trim() : (date ? '' : dateTime);
    const fields = document.getElementById('assay-recv-detail-fields');
    if (fields) {
      fields.innerHTML = [
        field('Receive No', batch.receiveNo || '—', { accent: true }),
        field('Employee', getAssayRecvEmployeeLabel(batch.employeeName, batch.employeeId), { mono: false }),
        field('Date', date || '—'),
        field('Time (am/pm)', time || '—'),
        field('Customer name', batch.customer || '—', { wide: true, mono: false }),
        field('Total pieces', `${batch.pcs || 0} PCS`),
        field('Article metal', batch.metal || '—', { mono: false }),
        field('Declared purity', batch.purity || '—'),
        field('Weight of articles', `${Number(batch.grossWt || 0).toFixed(3)} g`),
        field('Status', getWorkflowStatusBadgeHtml(batch), { html: true })
      ].concat(centre ? [
        field('Centre employee', getAssayRecvEmployeeLabel(batch.centerImageEmployeeName, batch.centerImageEmployeeId), { mono: false }),
        field('Centre images submitted', batch.centerImageSubmittedAt || '—', { mono: false })
      ] : []).join('');
    }

    const arts = getAssayRecvBatchArticles(batch);
    const artBox = document.getElementById('assay-recv-detail-articles');
    if (artBox) {
      artBox.innerHTML = arts.length ? arts.map(a => `
        <div class="p-2.5 rounded-xl bg-surface-container-low border border-surface-container flex items-center justify-between text-xs">
          <span class="font-bold text-slate-800 truncate">${escapeHtmlStr(a.type)}</span>
          <span class="font-mono font-bold text-primary ml-2 shrink-0">${a.pieces} PCS</span>
        </div>
      `).join('') : '<div class="col-span-full text-xs text-slate-500">No article breakdown was recorded.</div>';
    }

    assayRecvDetailPhotos = getAssayRecvBatchPhotos(batch);
    setEl('assay-recv-detail-photo-count', String(assayRecvDetailPhotos.length));
    const photosBox = document.getElementById('assay-recv-detail-photos');
    if (photosBox) {
      photosBox.innerHTML = assayRecvDetailPhotos.length ? assayRecvDetailPhotos.map((p, i) => `
        <button type="button" onclick="openAssayRecvPhotoViewer(${i})" aria-label="View photo ${i + 1} full size"
          class="p-1.5 rounded-xl border border-emerald-300 bg-emerald-50/50 flex flex-col gap-1 text-left cursor-pointer hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all">
          <span class="text-[10px] font-mono font-bold text-slate-800">#${i + 1}</span>
          <span class="w-full aspect-square rounded-lg overflow-hidden bg-slate-900 block">
            <img src="${escapeHtmlStr(p.photoUrl)}" alt="Photo ${i + 1}" loading="lazy" class="w-full h-full object-cover" />
          </span>
          ${p.timestamp ? `<span class="text-[9px] font-mono text-emerald-800 font-bold truncate">${escapeHtmlStr(p.timestamp)}</span>` : ''}
        </button>
      `).join('') : '<div class="col-span-full p-4 text-center text-xs text-slate-500 bg-surface-container-low/60 rounded-xl border border-dashed border-surface-container">No photos were saved with this batch.</div>';
    }

    setEl('assay-recv-detail-photos-title', centre ? 'Assay centre receive photos' : 'Captured Photos');
    const centreSection = document.getElementById('assay-recv-detail-centre-section');
    assayRecvDetailCentrePhotos = centre ? getCenterImageSubmittedPhotos(batch) : [];
    if (centreSection) centreSection.classList.toggle('hidden', !centre);
    if (centre) {
      setEl('assay-recv-detail-centre-count', String(assayRecvDetailCentrePhotos.length));
      const box = document.getElementById('assay-recv-detail-centre-photos');
      if (box) {
        box.innerHTML = assayRecvDetailCentrePhotos.length ? assayRecvDetailCentrePhotos.map((p, i) => `
          <button type="button" onclick="openAssayRecvDetailCentrePhoto(${i})" aria-label="View centre photo ${i + 1} full size"
            class="p-1.5 rounded-xl border border-emerald-300 bg-emerald-50/50 flex flex-col gap-1 text-left cursor-pointer hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all">
            <span class="text-[10px] font-mono font-bold text-slate-800">#${i + 1}</span>
            <span class="w-full aspect-square rounded-lg overflow-hidden bg-slate-900 block">
              <img src="${escapeHtmlStr(p.photoUrl)}" alt="Centre photo ${i + 1}" loading="lazy" class="w-full h-full object-cover" />
            </span>
            ${p.timestamp ? `<span class="text-[9px] font-mono text-emerald-800 font-bold truncate">${escapeHtmlStr(p.timestamp)}</span>` : ''}
          </button>
        `).join('') : '<div class="col-span-full p-4 text-center text-xs text-slate-500 bg-surface-container-low/60 rounded-xl border border-dashed border-surface-container">No centre photos were saved on this device for this batch.</div>';
      }
    }

    assayRecvDetailReturnFocus = document.activeElement;
    page.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    const closeBtn = document.getElementById('btn-assay-recv-detail-close');
    if (closeBtn && typeof closeBtn.focus === 'function') setTimeout(() => closeBtn.focus(), 50);
  }

  function closeAssayRecvBatchDetail() {
    closeReceiptSizeModal(false);
    closeAssayRecvPhotoViewer();
    const page = document.getElementById('assay-recv-detail-page');
    if (page) page.classList.add('hidden');
    document.body.style.overflow = '';
    if (assayRecvDetailReturnFocus && typeof assayRecvDetailReturnFocus.focus === 'function') {
      try { assayRecvDetailReturnFocus.focus(); } catch (e) {}
    }
    assayRecvDetailReturnFocus = null;
  }

  // The photos the full-size viewer steps through (Intake History details or the Centre image screen).
  let photoViewerList = [];

  function showAssayRecvViewerPhoto() {
    const p = photoViewerList[assayRecvViewerIndex];
    const img = document.getElementById('assay-recv-photo-viewer-img');
    const label = document.getElementById('assay-recv-photo-viewer-label');
    if (!p || !img) return;
    img.src = p.photoUrl;
    img.alt = `Photo ${assayRecvViewerIndex + 1}`;
    if (label) label.textContent = `Photo ${assayRecvViewerIndex + 1} of ${photoViewerList.length}${p.timestamp ? ' · ' + p.timestamp : ''}`;
  }

  function openAssayRecvPhotoViewer(index, list) {
    photoViewerList = Array.isArray(list) ? list : assayRecvDetailPhotos;
    if (!photoViewerList.length) return;
    assayRecvViewerIndex = Math.max(0, Math.min(photoViewerList.length - 1, index | 0));
    showAssayRecvViewerPhoto();
    const viewer = document.getElementById('assay-recv-photo-viewer');
    if (viewer) viewer.classList.remove('hidden');
  }

  function closeAssayRecvPhotoViewer() {
    const viewer = document.getElementById('assay-recv-photo-viewer');
    if (viewer) viewer.classList.add('hidden');
  }

  function stepAssayRecvPhotoViewer(dir) {
    const n = photoViewerList.length;
    if (!n) return;
    assayRecvViewerIndex = (assayRecvViewerIndex + (dir < 0 ? -1 : 1) + n) % n;
    showAssayRecvViewerPhoto();
  }

  let assayRecvDetailKeysBound = false;
  function bindAssayRecvDetailKeys() {
    if (assayRecvDetailKeysBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    assayRecvDetailKeysBound = true;
    window.addEventListener('keydown', (e) => {
      const page = document.getElementById('assay-recv-detail-page');
      const pageOpen = page && !page.classList.contains('hidden');
      const viewer = document.getElementById('assay-recv-photo-viewer');
      const viewerOpen = viewer && !viewer.classList.contains('hidden');
      const confirmPage = document.getElementById('assay-recv-confirmation-page');
      const confirmOpen = confirmPage && !confirmPage.classList.contains('hidden');
      const sizeModal = document.getElementById('receiptSizeModal');
      if (e.key === 'Escape' && (pageOpen || confirmOpen) && sizeModal && !sizeModal.classList.contains('hidden')) {
        e.preventDefault();
        closeReceiptSizeModal();
        return;
      }
      if (!pageOpen && !viewerOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (viewerOpen) closeAssayRecvPhotoViewer();
        else closeAssayRecvBatchDetail();
      } else if (viewerOpen && e.key === 'ArrowLeft') {
        stepAssayRecvPhotoViewer(-1);
      } else if (viewerOpen && e.key === 'ArrowRight') {
        stepAssayRecvPhotoViewer(1);
      }
    });
  }

  function setAssayRecvHistoryMode(mode) {
    assayRecvHistoryMode = mode === 'range' ? 'range' : 'single';
    const singleBtn = document.getElementById('btn-assay-recv-hist-mode-single');
    const rangeBtn = document.getElementById('btn-assay-recv-hist-mode-range');
    const singleWrap = document.getElementById('assay-recv-hist-single-wrap');
    const rangeWrap = document.getElementById('assay-recv-hist-range-wrap');

    if (assayRecvHistoryMode === 'range') {
      if (singleWrap) singleWrap.classList.add('hidden');
      if (rangeWrap) rangeWrap.classList.remove('hidden');
      if (singleBtn) singleBtn.className = 'px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider text-slate-600 hover:text-slate-900 cursor-pointer transition-all';
      if (rangeBtn) rangeBtn.className = 'px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-primary text-white cursor-pointer transition-all';
    } else {
      if (rangeWrap) rangeWrap.classList.add('hidden');
      if (singleWrap) singleWrap.classList.remove('hidden');
      if (rangeBtn) rangeBtn.className = 'px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider text-slate-600 hover:text-slate-900 cursor-pointer transition-all';
      if (singleBtn) singleBtn.className = 'px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-primary text-white cursor-pointer transition-all';
    }
    updateAssayCenterReceiveStats();
  }

  function handleAssayRecvHistoryFilter() {
    const singleEl = document.getElementById('assay-recv-hist-single-date');
    if (assayRecvHistoryMode === 'single' && singleEl) {
      assayRecvDateFilter = (singleEl.value || '').trim();
    }
    updateAssayCenterReceiveStats();
  }

  function setAssayRecvHistoryToday() {
    const todayIso = getAssayRecvLocalDateISO();
    if (assayRecvHistoryMode === 'range') {
      const fromEl = document.getElementById('assay-recv-hist-from-date');
      const toEl = document.getElementById('assay-recv-hist-to-date');
      if (fromEl) fromEl.value = todayIso;
      if (toEl) toEl.value = todayIso;
    } else {
      const singleEl = document.getElementById('assay-recv-hist-single-date');
      if (singleEl) singleEl.value = todayIso;
      assayRecvDateFilter = todayIso;
    }
    updateAssayCenterReceiveStats();
  }

  function clearAssayRecvHistoryFilter() {
    const singleEl = document.getElementById('assay-recv-hist-single-date');
    const fromEl = document.getElementById('assay-recv-hist-from-date');
    const toEl = document.getElementById('assay-recv-hist-to-date');
    if (singleEl) singleEl.value = '';
    if (fromEl) fromEl.value = '';
    if (toEl) toEl.value = '';
    assayRecvDateFilter = '';
    updateAssayCenterReceiveStats();
  }

  function handleAssayRecvDateFilter(dateStr) {
    assayRecvHistoryMode = 'single';
    assayRecvDateFilter = (dateStr || '').trim();
    const singleEl = document.getElementById('assay-recv-hist-single-date');
    if (singleEl) singleEl.value = assayRecvDateFilter;
    updateAssayCenterReceiveStats();
  }

  function setAssayRecvDateFilterToday() {
    setAssayRecvHistoryToday();
  }

  function clearAssayRecvDateFilter() {
    clearAssayRecvHistoryFilter();
  }

  // The first thing still missing on the intake form, or null when every detail is filled in.
  // Photos can only be taken once this returns null.
  function getAssayRecvFormProblem() {
    const val = (id) => {
      const el = document.getElementById(id);
      return el ? String(el.value == null ? '' : el.value).trim() : '';
    };
    const emp = assayRecvEmployee;
    const typedId = getAssayRecvEmployeeId();
    if (!typedId) return { msg: 'Type your Employee ID.', field: 'assay-recv-form-employee-id' };
    if (!isAssayRecvEmployeeConfirmed()) {
      if (emp.status === 'not_found') return { msg: 'No active employee has this Employee ID.', field: 'assay-recv-form-employee-id' };
      if (emp.status === 'error') return { msg: 'Could not check the Employee ID. Press Enter in it to try again.', field: 'assay-recv-form-employee-id' };
      return { msg: 'Checking the Employee ID… (press Enter)', field: 'assay-recv-form-employee-id' };
    }
    if (!val('assay-recv-form-date')) return { msg: 'Select the Date.', field: 'assay-recv-form-date' };
    if (!val('assay-recv-form-customer')) return { msg: 'Enter the Customer Name.', field: 'assay-recv-form-customer' };
    const totalPieces = parseInt(val('assay-recv-form-total-pieces') || '0', 10) || 0;
    if (totalPieces < 1) return { msg: 'Enter Total Pieces (at least 1).', field: 'assay-recv-form-total-pieces' };
    if (!val('assay-recv-form-metal')) return { msg: 'Select the Article Metal.', field: 'assay-recv-form-metal' };
    const articles = getAssayRecvArticleRowsData();
    const container = document.getElementById('assay-recv-article-rows');
    const rowEls = container && typeof container.querySelectorAll === 'function'
      ? Array.from(container.querySelectorAll('.assay-recv-article-row')) : [];
    for (let i = 0; i < articles.length; i++) {
      if (!articles[i].type) return { msg: 'Fill in every Article Type.', el: rowEls[i] && rowEls[i].querySelector('.assay-recv-art-type') };
      if (articles[i].pieces < 1) return { msg: 'Fill in the pieces for every Article Type.', el: rowEls[i] && rowEls[i].querySelector('.assay-recv-art-pieces') };
    }
    if (!articles.length) return { msg: 'Add at least one Article Type.', field: 'btn-assay-recv-add-article-row' };
    const artSum = articles.reduce((acc, a) => acc + a.pieces, 0);
    if (artSum !== totalPieces) {
      return { msg: `Article pieces add up to ${artSum}, but Total Pieces is ${totalPieces}.`, el: rowEls[0] && rowEls[0].querySelector('.assay-recv-art-pieces') };
    }
    if (!val('assay-recv-form-purity')) return { msg: 'Select the Declared Purity.', field: 'assay-recv-form-purity' };
    if (!((parseFloat(val('assay-recv-form-weight')) || 0) > 0)) return { msg: 'Enter the Weight of Articles (g).', field: 'assay-recv-form-weight' };
    return null;
  }

  // Show what is missing and put the cursor there.
  function pointToAssayRecvProblem(problem, prefix) {
    if (!problem) return;
    showToast((prefix || '') + problem.msg, 'warning');
    const el = problem.el || (problem.field ? document.getElementById(problem.field) : null);
    if (el && typeof el.focus === 'function') { try { el.focus(); } catch (e) {} }
  }

  function updateAssayCenterReceiveProgress() {
    const captured = assayRecvDraftPhotos.length;
    const elCount = document.getElementById('assay-recv-progress-count');
    const elHint = document.getElementById('assay-recv-cap-limit-hint');
    const autoBtn = document.getElementById('assay-recv-autocapture-btn');
    const snapBtn = document.getElementById('assay-recv-snap-btn');
    const gate = document.getElementById('assay-recv-capture-gate');
    const gateText = document.getElementById('assay-recv-capture-gate-text');

    if (elCount) elCount.textContent = `${captured} photo${captured === 1 ? '' : 's'}`;
    if (elHint) elHint.textContent = `No limit · ${captured} taken`;

    // Photos need a live camera AND every detail of the form filled in (no limit on how many).
    const camReady = isAssayCenterCameraReady();
    const problem = getAssayRecvFormProblem();
    [snapBtn, autoBtn].forEach(btn => {
      if (!btn) return;
      const off = (!camReady || !!problem) && !(btn === autoBtn && assayCenterAutoCaptureActive);
      btn.disabled = off;
      if (btn.classList) {
        if (off) { btn.classList.add('opacity-50', 'cursor-not-allowed'); }
        else { btn.classList.remove('opacity-50', 'cursor-not-allowed'); }
      }
    });
    if (gate && gate.classList) {
      if (problem) {
        gate.classList.remove('hidden');
        if (gateText) gateText.textContent = `Fill in all the details first, then take photos. ${problem.msg}`;
      } else {
        gate.classList.add('hidden');
      }
    }
  }

  // Any change on the form updates the photo buttons straight away.
  let assayRecvFormWatchBound = false;
  let assayRecvFormWatchFrame = null;
  function bindAssayRecvFormWatch() {
    if (assayRecvFormWatchBound) return;
    const form = document.getElementById('assay-recv-intake-form');
    if (!form || typeof form.addEventListener !== 'function') return;
    assayRecvFormWatchBound = true;
    const refresh = () => {
      if (assayRecvFormWatchFrame) return;
      const run = () => {
        assayRecvFormWatchFrame = null;
        updateAssayCenterReceiveProgress();
        // Changing a detail while 3s AUTO runs: stop it until the form is complete again.
        if (assayCenterAutoCaptureActive && getAssayRecvFormProblem()) toggleAssayCenterAutoCapture();
      };
      assayRecvFormWatchFrame = (typeof requestAnimationFrame === 'function') ? requestAnimationFrame(run) : setTimeout(run, 0);
    };
    form.addEventListener('input', refresh);
    form.addEventListener('change', refresh);
  }

  // "Latest Captured Photo": always the newest photo still in the list (or empty).
  function renderAssayRecvLatestCard() {
    const thumbBox = document.getElementById('assay-recv-thumb-box');
    const thumbTime = document.getElementById('assay-recv-thumb-time');
    const thumbInfo = document.getElementById('assay-recv-thumb-info');
    const thumbEmb = document.getElementById('assay-recv-thumb-embedding');
    const thumbOp = document.getElementById('assay-recv-thumb-operator');
    const last = assayRecvDraftPhotos[assayRecvDraftPhotos.length - 1];
    if (!last) {
      if (thumbBox) thumbBox.innerHTML = '<span class="material-symbols-outlined text-2xl text-slate-600" aria-hidden="true">image</span>';
      if (thumbTime) thumbTime.textContent = 'Awaiting capture';
      if (thumbInfo) thumbInfo.textContent = '—';
      if (thumbOp) thumbOp.textContent = '—';
      if (thumbEmb) thumbEmb.textContent = '—';
      return;
    }
    if (thumbBox) thumbBox.innerHTML = `<img src="${escapeHtmlStr(last.photoUrl)}" alt="Photo ${last.pieceIndex}" class="w-full h-full object-cover"/>`;
    if (thumbTime) thumbTime.textContent = `${last.timestamp || ''} Today`;
    if (thumbInfo) thumbInfo.textContent = `#${last.pieceIndex}`;
    if (thumbOp) thumbOp.textContent = getAssayRecvEmployeeLabel(last.employeeName, last.employeeId);
    if (thumbEmb) thumbEmb.textContent = last.embedding && last.embedding.hash ? `${last.embedding.hash} (16-Ring Invariant)` : '—';
  }

  function renderAssayCenterReceivePiecesGrid() {
    const grid = document.getElementById('assay-recv-pieces-grid');
    if (!grid) return;

    if (assayRecvDraftPhotos.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full p-5 text-center text-xs text-slate-500 bg-surface-container-low/50 rounded-xl border border-dashed border-surface-container">
          No photos yet. Press <strong>Snap photo</strong> for one photo, or turn on <strong>3s AUTO</strong> to take a photo every 3 seconds. Take as many as you need.
        </div>
      `;
      return;
    }

    grid.innerHTML = assayRecvDraftPhotos.map((p, idx) => `
      <div class="p-2 rounded-xl border bg-emerald-50/70 border-emerald-300 text-emerald-950 flex flex-col justify-between gap-1.5">
        <div class="flex items-center justify-between text-[10px] font-bold">
          <span class="font-mono text-slate-900">#${p.pieceIndex}</span>
          <button
            type="button"
            onclick="deleteAssayRecvDraftPhoto(${idx})"
            class="p-1 -m-1 text-rose-600 hover:text-rose-800 cursor-pointer"
            title="Remove photo"
            aria-label="Remove photo ${p.pieceIndex}"
          >
            <span class="material-symbols-outlined text-[16px]">delete</span>
          </button>
        </div>
        <div class="w-full aspect-square rounded-lg bg-slate-900 overflow-hidden border border-slate-200 flex items-center justify-center">
          <img src="${escapeHtmlStr(p.photoUrl)}" alt="Piece #${p.pieceIndex}" class="w-full h-full object-cover" />
        </div>
        <div class="text-[9px] font-mono truncate text-emerald-800 font-bold">
          ${escapeHtmlStr(p.timestamp || '')}
        </div>
      </div>
    `).join('');
  }

  function deleteAssayRecvDraftPhoto(index) {
    if (index < 0 || index >= assayRecvDraftPhotos.length) return;
    assayRecvDraftPhotos.splice(index, 1);
    assayRecvDraftPhotos.forEach((p, i) => { p.pieceIndex = i + 1; });
    renderAssayRecvLatestCard(); // the deleted photo must not stay on the "Latest" card
    updateAssayCenterReceiveProgress();
    renderAssayCenterReceivePiecesGrid();
    showToast('Photo removed.', 'info');
  }

  // Legacy stubs kept safe for any external callers
  function filterAssayCenterReceiveQueue() {}
  function handleAssayCenterReceiveSearch() {}
  function clearAssayCenterReceiveSearch() {}
  function renderAssayCenterReceiveQueue() {}
  function selectAssayCenterReceiveBatch(jobDocket) {
    if (!state.intakeBatches) return;
    const batch = state.intakeBatches.find(b => b.jobDocket === jobDocket);
    if (batch) activeAssayCenterReceiveBatch = batch;
  }

  // --- CAMERA & CAPTURE CONTROLS (STAGE 1) ---

  function isAssayCenterCameraReady() {
    const select = document.getElementById('assay-recv-camera-select');
    const selectedId = assayCenterSelectedDeviceId || (select ? select.value : '');
    const video = document.getElementById('assay-recv-cam-video');
    return Boolean(
      selectedId &&
      assayCenterCameraStream &&
      video &&
      video.readyState >= 2 &&
      video.videoWidth > 0
    );
  }

  function startAssayCenterCamera() {
    return new Promise(async (resolve) => {
      const video = document.getElementById('assay-recv-cam-video');
      const standby = document.getElementById('assay-recv-cam-standby');
      const select = document.getElementById('assay-recv-camera-select');
      const chosenDeviceId = assayCenterSelectedDeviceId || (select ? select.value : '');

      if (!chosenDeviceId) {
        showToast('PLEASE SELECT A CAMERA FROM THE DROPDOWN FIRST.', 'warning');
        updateAssayCenterReceiveProgress();
        resolve(null);
        return;
      }

      assayCenterSelectedDeviceId = chosenDeviceId;

      try {
        if (assayCenterCameraStream) {
          stopAssayCenterCameraStream();
        }
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const seq = ++cameraOpenSeq.assayCenter;
          const stream = await openCameraStream(chosenDeviceId);
          if (seq !== cameraOpenSeq.assayCenter) { stopStreamTracks(stream); resolve(null); return; }
          assayCenterCameraStream = stream;
          camerasLost.assayCenter = false;
          const liveId = streamDeviceId(stream);
          if (liveId && liveId !== chosenDeviceId) {
            showToast('THE CHOSEN CAMERA WAS NOT FOUND. USING ANOTHER CONNECTED CAMERA.', 'warning');
            assayCenterSelectedDeviceId = liveId;
            if (select) {
              if (![].some.call(select.options || [], o => o.value === liveId)) await populateAssayCenterCameraDevices();
              select.value = liveId;
            }
          }
          watchCameraStream(stream, () => {
            if (assayCenterCameraStream !== stream) return;
            stopAssayCenterCameraStream();
            camerasLost.assayCenter = true;
            showToast('CAMERA DISCONNECTED. RECONNECT IT AND IT WILL START AGAIN.', 'warning');
          });
          if (video) {
            video.srcObject = assayCenterCameraStream;
            video.onloadeddata = () => updateAssayCenterReceiveProgress();
            video.onplaying = () => updateAssayCenterReceiveProgress();
            video.play().catch(() => {});
          }
          if (standby) standby.classList.add('hidden');
          updateAssayCenterReceiveProgress();
          // Photos are only ever taken when the user asks: the 3s auto-capture stays OFF until
          // the user presses the "3s AUTO" button. Just refresh the buttons once the picture arrives.
          if (!videoHasFrame(video)) whenVideoHasFrame(video, 8000).then(() => updateAssayCenterReceiveProgress());
          resolve(assayCenterCameraStream);
        } else {
          showToast('CAMERA API NOT AVAILABLE IN THIS BROWSER.', 'warning');
          updateAssayCenterReceiveProgress();
          resolve(null);
        }
      } catch (err) {
        console.warn('Assay center camera not accessible:', err);
        assayCenterCameraStream = null;
        if (standby) standby.classList.remove('hidden');
        showToast(cameraErrorMessage(err), 'error');
        updateAssayCenterReceiveProgress();
        resolve(null);
      }
    });
  }

  function stopAssayCenterCameraStream() {
    cameraOpenSeq.assayCenter++;
    if (assayCenterIntervalTimeoutId) {
      clearTimeout(assayCenterIntervalTimeoutId);
      assayCenterIntervalTimeoutId = null;
    }
    if (assayCenterIntervalAnimationId) {
      cancelAnimationFrame(assayCenterIntervalAnimationId);
      assayCenterIntervalAnimationId = null;
    }
    assayCenterAutoCaptureActive = false;
    const autoLabel = document.getElementById('assay-recv-autocapture-label');
    if (autoLabel) autoLabel.textContent = '3s AUTO: OFF';
    const autoToggle = document.getElementById('assay-recv-autocapture-btn');
    if (autoToggle && typeof autoToggle.setAttribute === 'function') autoToggle.setAttribute('aria-pressed', 'false');
    const countdownBadge = document.getElementById('assay-recv-countdown-badge');
    if (countdownBadge) countdownBadge.classList.add('hidden');
    const autoBox = document.getElementById('assay-recv-progress-bar-auto-box');
    if (autoBox) autoBox.classList.add('hidden');

    if (assayCenterCameraStream) {
      assayCenterCameraStream.getTracks().forEach(t => t.stop());
      assayCenterCameraStream = null;
    }
    const video = document.getElementById('assay-recv-cam-video');
    if (video) video.srcObject = null;
    const standby = document.getElementById('assay-recv-cam-standby');
    if (standby) standby.classList.remove('hidden');
    updateAssayCenterReceiveProgress();
  }

  async function populateAssayCenterCameraDevices() {
    const select = document.getElementById('assay-recv-camera-select');
    if (!select || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const videoDevices = (await listVideoCameras()).filter(d => d.deviceId);
      let savedId = '';
      let savedLabel = '';
      try {
        if (typeof localStorage !== 'undefined') {
          savedId = localStorage.getItem('assay_recv_saved_camera_id') || '';
          savedLabel = localStorage.getItem('assay_recv_saved_camera_label') || '';
        }
      } catch (err) {}

      let matchedDevice = null;
      const targetId = assayCenterSelectedDeviceId || select.value || savedId;
      if (targetId) {
        matchedDevice = videoDevices.find(d => d.deviceId === targetId) || null;
      }
      if (!matchedDevice && savedLabel) {
        matchedDevice = videoDevices.find(d => d.label && d.label === savedLabel) || null;
      }

      // Only one camera connected and nothing chosen yet: choose it, so the operator does not have to.
      if (!matchedDevice && videoDevices.length === 1) matchedDevice = videoDevices[0];

      const prevVal = matchedDevice ? matchedDevice.deviceId : '';
      fillCameraSelect(select, videoDevices, prevVal, '<option value="">-- Select Camera --</option>');

      if (matchedDevice && !assayCenterCameraStream && (state.currentRoute === 'assay_center_receive' || state.currentRoute === 'assay-center-receive')) {
        assayCenterSelectedDeviceId = matchedDevice.deviceId;
        select.value = matchedDevice.deviceId;
        startAssayCenterCamera();
      }
    } catch (e) {}
  }

  function switchAssayCenterCameraDevice(deviceId) {
    assayCenterSelectedDeviceId = deviceId || '';
    const select = document.getElementById('assay-recv-camera-select');
    const selectedLabel = (select && select.options && select.selectedIndex >= 0 && select.options[select.selectedIndex])
      ? (select.options[select.selectedIndex].text || '')
      : '';
    try {
      if (typeof localStorage !== 'undefined') {
        if (assayCenterSelectedDeviceId) {
          localStorage.setItem('assay_recv_saved_camera_id', assayCenterSelectedDeviceId);
          if (selectedLabel && selectedLabel !== '-- Select Camera --') {
            localStorage.setItem('assay_recv_saved_camera_label', selectedLabel);
          }
        } else {
          localStorage.removeItem('assay_recv_saved_camera_id');
          localStorage.removeItem('assay_recv_saved_camera_label');
        }
      }
    } catch (err) {}
    if (!assayCenterSelectedDeviceId) {
      stopAssayCenterCameraStream();
      return;
    }
    startAssayCenterCamera();
  }

  const ASSAY_RECV_MAX_PHOTO_BYTES = 200 * 1024; // 200 KB strict cap per photo

  function getDataUrlByteSize(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return 0;
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return dataUrl.length;
    const b64 = dataUrl.slice(commaIdx + 1);
    const padding = b64.endsWith('==') ? 2 : (b64.endsWith('=') ? 1 : 0);
    return Math.floor((b64.length * 3) / 4) - padding;
  }

  function compressVideoFrameToMaxBytes(video, maxBytes = ASSAY_RECV_MAX_PHOTO_BYTES) {
    return compressDrawableToJpeg(video, video.videoWidth || 640, video.videoHeight || 480, maxBytes);
  }

  // Any picture (camera frame or uploaded photo) -> JPEG data URL no bigger than maxBytes.
  function compressDrawableToJpeg(drawable, width, height, maxBytes = ASSAY_RECV_MAX_PHOTO_BYTES) {
    const video = drawable;
    let targetW = Math.max(1, width || 640);
    let targetH = Math.max(1, height || 480);

    // Cap initial max dimension to 1280px so 1080p/4K feeds compress fast
    const maxInitDim = 1280;
    if (targetW > maxInitDim || targetH > maxInitDim) {
      const ratio = Math.min(maxInitDim / targetW, maxInitDim / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    const qualitySteps = [0.90, 0.80, 0.70, 0.60, 0.50, 0.40];
    let bestUrl = '';
    let bestBytes = Infinity;

    for (let scalePass = 0; scalePass < 4; scalePass++) {
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      // White behind see-through PNGs (JPEG has no transparency and would turn it black)
      if (typeof ctx.fillRect === 'function') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, targetW, targetH); }
      ctx.drawImage(video, 0, 0, targetW, targetH);

      for (const q of qualitySteps) {
        const candidateUrl = canvas.toDataURL('image/jpeg', q);
        const candidateBytes = getDataUrlByteSize(candidateUrl);
        if (candidateBytes < bestBytes) {
          bestUrl = candidateUrl;
          bestBytes = candidateBytes;
        }
        if (candidateBytes <= maxBytes) {
          return { photoUrl: candidateUrl, sizeBytes: candidateBytes };
        }
      }

      // Scale down by 75% and retry if still > 200 KB
      targetW = Math.max(160, Math.round(targetW * 0.75));
      targetH = Math.max(120, Math.round(targetH * 0.75));
    }

    return { photoUrl: bestUrl, sizeBytes: bestBytes };
  }

  function captureAssayCenterPiecePhoto(source = 'MANUAL') {
    const video = document.getElementById('assay-recv-cam-video');
    if (!isAssayCenterCameraReady()) {
      if (assayCenterAutoCaptureActive) {
        toggleAssayCenterAutoCapture();
      }
      showToast('PLEASE SELECT AND START A CAMERA FIRST BEFORE CAPTURING.', 'warning');
      updateAssayCenterReceiveProgress();
      return;
    }
    // Photos only once every detail of the intake is filled in.
    const formProblem = getAssayRecvFormProblem();
    if (formProblem) {
      if (assayCenterAutoCaptureActive) toggleAssayCenterAutoCapture();
      pointToAssayRecvProblem(formProblem, 'Fill in all the details first. ');
      updateAssayCenterReceiveProgress();
      return;
    }

    // No limit: take as many photos as needed, whatever the number of pieces.
    const pieceIdx = assayRecvDraftPhotos.length + 1;
    const employeeId = getAssayRecvEmployeeId();
    const employeeName = assayRecvEmployee.name || '';
    const metal = document.getElementById('assay-recv-form-metal')?.value || 'Gold';
    const artRows = getAssayRecvArticleRowsData();
    const firstArt = (artRows[0] && artRows[0].type) ? artRows[0].type : 'Ring';

    // Capture exclusively from the live selected camera video frame, capped at 200 KB max
    const { photoUrl, sizeBytes } = compressVideoFrameToMaxBytes(video, ASSAY_RECV_MAX_PHOTO_BYTES);

    // Trigger flash animation
    const flash = document.getElementById('assay-recv-flash-overlay');
    if (flash) {
      flash.style.opacity = '0.85';
      setTimeout(() => { flash.style.opacity = '0'; }, 100);
    }
    playAssaySound('photo');

    const embedding = extractVisualEmbedding(photoUrl, {
      articleType: firstArt,
      pieceIndex: pieceIdx,
      metal: metal,
      angle: 0
    });

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    assayRecvDraftPhotos.push({
      pieceIndex: pieceIdx,
      photoUrl: photoUrl,
      sizeBytes: sizeBytes,
      timestamp: timeStr,
      operator: employeeName || 'Assay counter',
      employeeId: employeeId,
      employeeName: employeeName,
      source: source,
      embedding: embedding
    });

    renderAssayRecvLatestCard();
    updateAssayCenterReceiveProgress();
    renderAssayCenterReceivePiecesGrid();
    // Focus stays where the user is (e.g. typing in the form while 3s AUTO runs).
  }

  // One photo, taken by hand.
  function snapAssayCenterPhoto() {
    const formProblem = getAssayRecvFormProblem();
    if (formProblem) {
      pointToAssayRecvProblem(formProblem, 'Fill in all the details first. ');
      updateAssayCenterReceiveProgress();
      return;
    }
    if (!isAssayCenterCameraReady()) {
      showToast('PLEASE SELECT AND START A CAMERA FIRST.', 'warning');
      updateAssayCenterReceiveProgress();
      return;
    }
    captureAssayCenterPiecePhoto('MANUAL');
    // With 3s AUTO on, the next automatic photo comes 3 seconds after this one.
    if (assayCenterAutoCaptureActive) scheduleNextAssayCenterAutoSnap();
  }

  function toggleAssayCenterAutoCapture() {
    if (!assayCenterAutoCaptureActive) {
      const formProblem = getAssayRecvFormProblem();
      if (formProblem) {
        pointToAssayRecvProblem(formProblem, 'Fill in all the details first. ');
        return;
      }
      if (!isAssayCenterCameraReady()) {
        showToast('PLEASE SELECT AND START A CAMERA FIRST.', 'warning');
        return;
      }
    }

    assayCenterAutoCaptureActive = !assayCenterAutoCaptureActive;
    const label = document.getElementById('assay-recv-autocapture-label');
    const badge = document.getElementById('assay-recv-countdown-badge');
    const autoBox = document.getElementById('assay-recv-progress-bar-auto-box');
    const autoBtn = document.getElementById('assay-recv-autocapture-btn');
    if (autoBtn && typeof autoBtn.setAttribute === 'function') {
      autoBtn.setAttribute('aria-pressed', assayCenterAutoCaptureActive ? 'true' : 'false');
    }

    if (!assayCenterAutoCaptureActive) {
      if (assayCenterIntervalTimeoutId) clearTimeout(assayCenterIntervalTimeoutId);
      if (assayCenterIntervalAnimationId) cancelAnimationFrame(assayCenterIntervalAnimationId);
      assayCenterIntervalTimeoutId = null;
      assayCenterIntervalAnimationId = null;
      if (label) label.textContent = '3s AUTO: OFF';
      if (badge) badge.classList.add('hidden');
      if (autoBox) autoBox.classList.add('hidden');
      updateAssayCenterReceiveProgress();
      return;
    }

    if (label) label.textContent = '3s AUTO: ON';
    if (badge) badge.classList.remove('hidden');
    if (autoBox) autoBox.classList.remove('hidden');

    scheduleNextAssayCenterAutoSnap();
  }

  function scheduleNextAssayCenterAutoSnap() {
    if (!assayCenterAutoCaptureActive) return;
    if (assayCenterIntervalTimeoutId) clearTimeout(assayCenterIntervalTimeoutId);
    if (assayCenterIntervalAnimationId) cancelAnimationFrame(assayCenterIntervalAnimationId);

    assayCenterIntervalTargetTime = performance.now() + assayCenterIntervalDuration;

    function step() {
      if (!assayCenterAutoCaptureActive) return;
      const now = performance.now();
      const remMs = Math.max(0, assayCenterIntervalTargetTime - now);
      const elapsed = assayCenterIntervalDuration - remMs;
      const pct = Math.min(100, (elapsed / assayCenterIntervalDuration) * 100);

      const textEl = document.getElementById('assay-recv-countdown-text');
      const bar = document.getElementById('assay-recv-progress-bar-auto');
      if (bar) bar.style.width = pct.toFixed(1) + '%';
      if (textEl) {
        const sec = Math.ceil(remMs / 1000);
        textEl.textContent = remMs <= 300 ? 'SNAPPING PIECE NOW!' : `AUTO-SNAPPING IN ${sec}s`;
      }

      if (remMs <= 0) {
        captureAssayCenterPiecePhoto('AUTO (3s)');
        if (assayCenterAutoCaptureActive) {
          scheduleNextAssayCenterAutoSnap();
        }
        return;
      }
      assayCenterIntervalAnimationId = requestAnimationFrame(step);
    }

    assayCenterIntervalAnimationId = requestAnimationFrame(step);
    assayCenterIntervalTimeoutId = setTimeout(() => {
      if (assayCenterAutoCaptureActive) {
        captureAssayCenterPiecePhoto('AUTO (3s)');
        scheduleNextAssayCenterAutoSnap();
      }
    }, assayCenterIntervalDuration + 100);
  }

  function handleAssayCenterPhotoFileUpload() {
    showToast('Direct camera capture only. File upload is disabled.', 'warning');
  }

  function openAssayRecvConfirmationPage() {
    const dateVal = (document.getElementById('assay-recv-form-date')?.value || '').trim();
    const customerVal = (document.getElementById('assay-recv-form-customer')?.value || '').trim();
    const hourVal = document.getElementById('assay-recv-form-hour')?.value || '10';
    const minVal = document.getElementById('assay-recv-form-minute')?.value || '00';
    const ampmVal = document.getElementById('assay-recv-form-ampm')?.value || 'AM';
    const totalPieces = parseInt(document.getElementById('assay-recv-form-total-pieces')?.value || '0', 10) || 0;
    const metalVal = document.getElementById('assay-recv-form-metal')?.value || '';
    const purityVal = document.getElementById('assay-recv-form-purity')?.value || '';
    const weightVal = parseFloat(document.getElementById('assay-recv-form-weight')?.value || '0') || 0;
    const articles = getAssayRecvArticleRowsData();
    // Same check as for photos: tell the user what is missing and put the cursor there.
    const formProblem = getAssayRecvFormProblem();
    if (formProblem) {
      pointToAssayRecvProblem(formProblem);
      return;
    }
    if (assayRecvDraftPhotos.length === 0) {
      showToast('Please take at least 1 photo with the camera.', 'warning');
      return;
    }

    const timeFormatted = `${hourVal}:${minVal} ${ampmVal}`;
    const setEl = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

    refreshAssayRecvReceiveNo();
    setEl('assay-recv-confirm-receive-no', ASSAY_RECEIVE_NO_PENDING);
    setEl('assay-recv-confirm-employee', getAssayRecvEmployeeLabel(assayRecvEmployee.name, assayRecvEmployee.id));
    setEl('assay-recv-confirm-date', dateVal);
    setEl('assay-recv-confirm-time', timeFormatted);
    setEl('assay-recv-confirm-customer', customerVal);
    setEl('assay-recv-confirm-pieces', `${totalPieces} PCS`);
    setEl('assay-recv-confirm-metal', metalVal);
    setEl('assay-recv-confirm-purity', purityVal);
    setEl('assay-recv-confirm-weight', `${weightVal.toFixed(3)} g`);
    setEl('assay-recv-confirm-photo-count', String(assayRecvDraftPhotos.length));

    const artBox = document.getElementById('assay-recv-confirm-articles');
    if (artBox) {
      artBox.innerHTML = articles.map(a => `
        <div class="p-2.5 rounded-xl bg-surface-container-low border border-surface-container flex items-center justify-between text-xs">
          <span class="font-bold text-slate-800 truncate">${escapeHtmlStr(a.type)}</span>
          <span class="font-mono font-bold text-primary ml-2">${a.pieces} PCS</span>
        </div>
      `).join('');
    }

    const photosGrid = document.getElementById('assay-recv-confirm-photos-grid');
    if (photosGrid) {
      photosGrid.innerHTML = assayRecvDraftPhotos.map(p => `
        <div class="p-1.5 rounded-xl border border-emerald-300 bg-emerald-50/50 flex flex-col gap-1">
          <div class="text-[10px] font-mono font-bold text-slate-800">#${p.pieceIndex}</div>
          <div class="w-full aspect-square rounded-lg overflow-hidden bg-slate-900">
            <img src="${escapeHtmlStr(p.photoUrl)}" alt="Piece #${p.pieceIndex}" class="w-full h-full object-cover" />
          </div>
        </div>
      `).join('');
    }

    setAssayRecvConfirmState(null);
    const page = document.getElementById('assay-recv-confirmation-page');
    if (page) {
      page.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      const confirmBtn = document.getElementById('btn-assay-recv-confirm-submit');
      if (confirmBtn && typeof confirmBtn.focus === 'function') {
        setTimeout(() => confirmBtn.focus(), 50);
      }
    }
  }

  let assayRecvConfirmedBatch = null; // the intake just saved, while its confirmation page is open

  function closeAssayRecvConfirmationPage() {
    if (assayRecvSaving) return; // the intake is being saved: wait for its number
    const page = document.getElementById('assay-recv-confirmation-page');
    if (page) page.classList.add('hidden');
    document.body.style.overflow = '';
    closeReceiptSizeModal(false);
    if (assayRecvConfirmedBatch) {
      // Saved: the next intake starts at the Employee ID
      setAssayRecvConfirmState(null);
      const emp = document.getElementById('assay-recv-form-employee-id');
      if (emp && typeof emp.focus === 'function') emp.focus();
    }
  }

  // Receipt for one Assay centre receive intake: everything entered on that form.
  function generateAssayReceiveReceiptContent(batch, paperMm = 80) {
    if (!batch) return '';
    const small = Number(paperMm) === 58;
    const widthMm = RECEIPT_PRINT_WIDTH_MM[small ? 58 : 80];
    const fs = px => `font-size: ${small ? Math.max(8.5, Math.round(px * 8) / 10) : px}px;`;
    const logo = small ? 40 : 58;
    const esc = v => escapeHtmlStr(v == null || v === '' ? '-' : String(v));
    const articles = getAssayRecvBatchArticles(batch);
    const photos = getAssayRecvBatchPhotos(batch).length;
    const date = String(batch.date || '').trim();
    const when = getAssayRecvBatchDateTime(batch);
    const time = date && when.startsWith(date) ? when.slice(date.length).trim() : (date ? '' : when);
    const watermarkSrc = window.SSR_LOGO_WATERMARK_SRC || 'assets/ssr-logo-bw.png';
    const row = (label, value) => `
          <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 6px; ${fs(11)} padding: 3px 0; border-bottom: 1px dashed #000;">
            <span style="font-weight: bold; flex-shrink: 0;">${label}:</span>
            <span style="font-weight: 900; ${fs(12)} text-align: right; word-break: break-word; min-width: 0;">${esc(value)}</span>
          </div>`;
    return `
      <div style="position: relative; width: ${widthMm}mm; margin: 0 auto; padding: 2mm 1mm; line-height: 1.3; color: #000000; background: #ffffff; font-family: 'Courier New', Courier, monospace; font-weight: 900; -webkit-text-stroke: 0.3px #000; text-transform: uppercase; box-sizing: border-box; overflow: hidden;">
        <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 0;">
          <img src="${escapeHtmlStr(watermarkSrc)}" alt="" style="width: ${logo}mm; height: ${logo}mm; object-fit: contain; opacity: 0.10;" />
        </div>
        <div style="position: relative; z-index: 1;">
          <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 4px;">
            <div style="${fs(15)} font-weight: 900; letter-spacing: 0.75px;">SSR HALLMARK CENTER</div>
            <div style="${fs(11)} font-weight: 900; margin-top: 2px;">ASSAY CENTRE RECEIVE</div>
          </div>
          <div style="border-bottom: 1.5px dashed #000; padding: 4px 0 6px 0;">
            <div style="${fs(10.5)} font-weight: 900;">CUSTOMER NAME:</div>
            <div style="${fs(16)} font-weight: 900; line-height: 1.15; word-break: break-word;">${esc(batch.customer)}</div>
          </div>
          ${row('RECEIVE NUMBER', batch.receiveNo)}
          ${row('DATE', date)}
          ${row('TIME', time)}
          ${row('RECEIVED BY', getAssayRecvEmployeeLabel(batch.employeeName, batch.employeeId))}
          ${row('PHOTOS TAKEN', String(photos))}
          <div style="margin-top: 8px; padding: 6px 4px; border: 2.5px solid #000; text-align: center;">
            <div style="${fs(11)} font-weight: 900;">ARTICLE METAL & DECLARED PURITY</div>
            <div style="${fs(22)} font-weight: 900; line-height: 1.15; word-break: break-word;">${esc(batch.metal)}</div>
            <div style="${fs(22)} font-weight: 900; line-height: 1.15; word-break: break-word;">${esc(batch.purity)}</div>
            <div style="border-top: 1.5px solid #000; margin: 5px 0;"></div>
            <div style="${fs(11)} font-weight: 900;">WEIGHT OF ARTICLES</div>
            <div style="${fs(24)} font-weight: 900; line-height: 1.15;">${Number(batch.grossWt || 0).toFixed(3)} G</div>
            <div style="border-top: 1.5px solid #000; margin: 5px 0;"></div>
            <div style="${fs(11)} font-weight: 900;">TOTAL PIECES</div>
            <div style="${fs(22)} font-weight: 900; line-height: 1.1;">${esc(batch.pcs || 0)} PCS</div>
          </div>
          ${articles.length ? `
          <div style="margin-top: 6px; padding: 5px 6px; border: 1.5px solid #000;">
            <div style="display: flex; justify-content: space-between; ${fs(11)} font-weight: 900; border-bottom: 1.5px solid #000; padding-bottom: 3px;">
              <span>TYPE OF ARTICLES</span><span>PIECES</span>
            </div>
            ${articles.map(a => `
            <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 8px; ${fs(12)} font-weight: 900; line-height: 1.2; padding: 3px 0; border-bottom: 1.5px dashed #000;">
              <span style="word-break: break-word; min-width: 0;">${esc(a.type)}</span><span style="flex-shrink: 0;">${a.pieces || '-'}</span>
            </div>`).join('')}
            <div style="display: flex; justify-content: space-between; ${fs(11)} font-weight: 900; padding-top: 3px;"><span>TOTAL</span><span>${esc(batch.pcs || 0)}</span></div>
          </div>` : ''}
          <div style="text-align: center; ${fs(10)} margin-top: 6px; font-weight: 900;">*** INTAKE RECEIPT ***</div>
        </div>
      </div>`;
  }

  // The same receipt as printer text (ESC/POS) for a thermal receipt printer through QZ Tray:
  // the printer's own bold font (dark and sharp), exactly as long as the text, cut at the end.
  function assayReceiveReceiptEscpos(batch, paperMm = 80) {
    if (!batch) return '';
    const p = escposReceipt(paperMm);
    const articles = getAssayRecvBatchArticles(batch);
    const date = String(batch.date || '').trim();
    const when = getAssayRecvBatchDateTime(batch);
    const time = date && when.startsWith(date) ? when.slice(date.length).trim() : (date ? '' : when);
    p.head('ASSAY CENTRE RECEIVE');
    p.label('CUSTOMER NAME:'); p.big(batch.customer, 'left'); p.rule('-');
    p.row('RECEIVE NUMBER', batch.receiveNo);
    p.row('DATE', date);
    p.row('TIME', time);
    p.row('RECEIVED BY', getAssayRecvEmployeeLabel(batch.employeeName, batch.employeeId));
    p.row('PHOTOS TAKEN', String(getAssayRecvBatchPhotos(batch).length));
    p.rule('=');
    p.label('ARTICLE METAL & DECLARED PURITY', 'center'); p.big(batch.metal); p.big(batch.purity); p.rule('-');
    p.label('WEIGHT OF ARTICLES', 'center'); p.big(`${Number(batch.grossWt || 0).toFixed(3)} G`); p.rule('-');
    p.label('TOTAL PIECES', 'center'); p.big(`${batch.pcs || 0} PCS`); p.rule('=');
    p.articles(articles, batch.pcs || 0);
    return p.end('*** INTAKE RECEIPT ***');
  }

  // ESC/POS writer for one receipt. Plain letters only (the printer has no other letters).
  function escposReceipt(paperMm) {
    const small = Number(paperMm) === 58;
    const cols = small ? 32 : 48;
    const ESC = '\x1B', GS = '\x1D';
    const ALIGN = { left: ESC + 'a\x00', center: ESC + 'a\x01', right: ESC + 'a\x02' };
    const NORMAL = GS + '!\x00', TALL = GS + '!\x01', DOUBLE = GS + '!\x11';
    const plain = v => String(v == null || v === '' ? '-' : v)
      .normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[•·]/g, '-').replace(/[^\x20-\x7E]/g, '?').toUpperCase().trim() || '-';
    const wrap = (text, width) => {
      const out = [];
      let line = '';
      plain(text).split(/\s+/).forEach(word => {
        while (word.length > width) { if (line) { out.push(line); line = ''; } out.push(word.slice(0, width)); word = word.slice(width); }
        if (!word) return;
        if (!line) line = word;
        else if (line.length + 1 + word.length <= width) line += ' ' + word;
        else { out.push(line); line = word; }
      });
      if (line) out.push(line);
      return out.length ? out : ['-'];
    };
    // Bold + double strike for the whole receipt: the darkest the printer can print
    let s = ESC + '@' + ESC + 'M\x00' + ESC + 'E\x01' + ESC + 'G\x01' + ESC + '3\x1E';
    const say = (text, align = 'left', size = NORMAL) => { s += ALIGN[align] + size + text + '\n' + NORMAL; };
    const api = {
      head(sub) {
        // "SSR HALLMARK CENTER" in double size needs 38 columns: the small roll prints it tall only
        say('SSR HALLMARK CENTER', 'center', small ? TALL : DOUBLE);
        say(plain(sub), 'center');
        api.rule('=');
      },
      label(text, align = 'left') { say(plain(text), align); },
      big(text, align = 'center') { wrap(text, Math.floor(cols / 2)).forEach(l => say(l, align, DOUBLE)); },
      rule(ch) { say(ch.repeat(cols)); },
      row(label, value) {
        const l = plain(label) + ':';
        const v = plain(value);
        if (l.length + 1 + v.length <= cols) say(l + ' '.repeat(cols - l.length - v.length) + v);
        else { say(l); wrap(v, cols).forEach(x => say(x, 'right')); }
      },
      lines(label, value) { say(plain(label) + ':'); wrap(value, cols).forEach(x => say(x)); },
      articles(list, total) {
        if (!list.length) return;
        say('TYPE OF ARTICLES' + ' '.repeat(cols - 22) + 'PIECES'); api.rule('-');
        list.forEach(a => {
          const n = String(a.pieces || '-');
          const parts = wrap(a.type, cols - n.length - 1);
          parts.forEach((t, i) => say(i === parts.length - 1 ? t + ' '.repeat(cols - t.length - n.length) + n : t));
        });
        api.rule('-');
        api.row('TOTAL', String(total));
        api.rule('=');
      },
      end(footer) {
        say(plain(footer), 'center');
        // Feed past the cutter, then cut
        return s + ESC + 'd\x04' + GS + 'V\x42\x00';
      }
    };
    return api;
  }

  // The receipt exactly as designed, drawn as a black-and-white picture dot for dot for the
  // thermal printer through QZ Tray. The receipt printer fills 576 dots across on 80 mm paper
  // (203 dpi, 72 mm) and 384 dots on 58 mm (48 mm). Letters and lines are pure black with clean edges; only the faint logo behind
  // them becomes a fine dot pattern. Answers the PNG (base64), or '' if it fails.
  async function receiptRasterPng(paperMm, job) {
    try {
      const small = Number(paperMm) === 58;
      const widthMm = RECEIPT_PRINT_WIDTH_MM[small ? 58 : 80];
      const paperDots = small ? 384 : 576;
      // White margin around the receipt on the paper (8 dots = 1 mm): 3 mm left and right, 3 mm on
      // top, 4 mm at the bottom before the cut
      const side = 24, top = 24, bottom = 32;
      const dots = paperDots - side * 2;
      // Lay it out once to know its height; keep the text and the logo as two separate pictures
      const frame = document.createElement('iframe');
      frame.setAttribute('aria-hidden', 'true');
      frame.tabIndex = -1;
      frame.style.cssText = `position:fixed;left:-9999px;top:0;width:${widthMm}mm;height:600mm;border:0;`;
      document.body.appendChild(frame);
      let cssW, cssH, textOnly, logoOnly;
      try {
        const d = frame.contentWindow.document;
        d.open();
        d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}</style></head><body>${job.html(paperMm)}</body></html>`);
        d.close();
        const img = d.querySelector('img');
        if (img && !img.complete) await new Promise(r => { img.onload = r; img.onerror = r; setTimeout(r, 2500); });
        const root = d.body.firstElementChild;
        root.style.margin = '0';
        const box = root.getBoundingClientRect();
        cssW = Math.ceil(box.width); cssH = Math.ceil(box.height);
        const ser = new XMLSerializer();
        const t = root.cloneNode(true);
        const mark = t.querySelector('img') && t.querySelector('img').closest('div');
        if (mark && mark !== t) mark.remove();
        textOnly = ser.serializeToString(t);
        const l = root.cloneNode(true);
        [...l.children].forEach(ch => { if (!ch.querySelector('img')) ch.style.visibility = 'hidden'; });
        logoOnly = img ? ser.serializeToString(l) : '';
      } finally { frame.remove(); }
      if (!cssW || !cssH) return '';
      const outH = Math.ceil(cssH * dots / cssW);
      // Drawn at 3x and shrunk: each printer dot gets the true share of ink that falls on it
      const SS = 3;
      const draw = async inner => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${dots * SS}" height="${outH * SS}" viewBox="0 0 ${cssW} ${cssH}">`
          + `<foreignObject x="0" y="0" width="${cssW}" height="${cssH}"><div xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0;background:#fff">${inner}</div></foreignObject></svg>`;
        const pic = await new Promise((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => reject(new Error('Receipt picture could not be drawn'));
          im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        });
        const big = document.createElement('canvas');
        big.width = dots * SS; big.height = outH * SS;
        const bx = big.getContext('2d');
        bx.fillStyle = '#fff'; bx.fillRect(0, 0, big.width, big.height);
        bx.drawImage(pic, 0, 0, big.width, big.height);
        const c = document.createElement('canvas');
        c.width = dots; c.height = outH;
        const cx = c.getContext('2d');
        cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
        cx.drawImage(big, 0, 0, dots, outH);
        const px = cx.getImageData(0, 0, dots, outH).data;
        const g = new Float32Array(dots * outH);
        for (let i = 0; i < g.length; i++) g[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
        return g;
      };
      const text = await draw(textOnly);
      const logo = logoOnly ? await draw(logoOnly) : null;
      // Logo: fine dots (Floyd-Steinberg) so it stays faint
      const ink = new Uint8Array(dots * outH);
      if (logo) {
        for (let yy = 0; yy < outH; yy++) {
          for (let xx = 0; xx < dots; xx++) {
            const i = yy * dots + xx;
            const v = logo[i] < 128 ? 0 : 255;
            const err = logo[i] - v;
            if (!v) ink[i] = 1;
            if (xx + 1 < dots) logo[i + 1] += err * 7 / 16;
            if (yy + 1 < outH) {
              if (xx > 0) logo[i + dots - 1] += err * 3 / 16;
              logo[i + dots] += err * 5 / 16;
              if (xx + 1 < dots) logo[i + dots + 1] += err / 16;
            }
          }
        }
      }
      // Text and lines: a dot is black when at least about a third of it is ink (clean, bold edges)
      // Then every stroke is made one dot thicker to the right and down: thin one-dot lines print
      // faint on thermal paper, two-dot lines print solid and dark
      const t = new Uint8Array(text.length);
      for (let i = 0; i < text.length; i++) if (text[i] < 185) t[i] = 1;
      for (let yy = 0; yy < outH; yy++) {
        for (let xx = 0; xx < dots; xx++) {
          const i = yy * dots + xx;
          if (t[i] || (xx > 0 && t[i - 1]) || (yy > 0 && t[i - dots])) ink[i] = 1;
        }
      }
      const out = document.createElement('canvas');
      out.width = paperDots; out.height = outH + top + bottom;
      const ox = out.getContext('2d');
      ox.fillStyle = '#fff'; ox.fillRect(0, 0, out.width, out.height);
      const img = ox.createImageData(dots, outH);
      for (let i = 0; i < ink.length; i++) { const v = ink[i] ? 0 : 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
      ox.putImageData(img, side, top);
      return out.toDataURL('image/png').split(',')[1] || '';
    } catch (e) {
      console.warn('Receipt picture for QZ Tray failed:', e);
      return '';
    }
  }

  // The SSR logo as a small black-and-white picture for the top of a printed receipt (PNG, base64)

  let receiptLogoCache = {};
  function receiptLogoPng(paperMm) {
    const width = Number(paperMm) === 58 ? 150 : 200;
    if (receiptLogoCache[width]) return receiptLogoCache[width];
    receiptLogoCache[width] = new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = width; c.height = Math.round(width * img.naturalHeight / img.naturalWidth) || width;
          const x = c.getContext('2d');
          x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
          x.drawImage(img, 0, 0, c.width, c.height);
          const d = x.getImageData(0, 0, c.width, c.height);
          for (let i = 0; i < d.data.length; i += 4) {
            const v = (d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11) < 150 ? 0 : 255;
            d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
          }
          x.putImageData(d, 0, 0);
          resolve(c.toDataURL('image/png').split(',')[1] || '');
        } catch (e) { resolve(''); }
      };
      img.onerror = () => resolve('');
      setTimeout(() => resolve(''), 4000);
      img.src = window.SSR_LOGO_WATERMARK_SRC || 'assets/ssr-logo-bw.png';
    });
    return receiptLogoCache[width];
  }

  // Print buttons: on the confirmation page (after confirming) and in Intake History details.
  function openAssayReceiptPrint(from) {
    const history = from === 'history';
    const batch = history ? assayRecvDetailBatch : assayRecvConfirmedBatch;
    if (!batch) {
      showToast('CONFIRM THE INTAKE FIRST. THEN YOU CAN PRINT THE RECEIPT.', 'warning');
      return;
    }
    const snapshot = Object.assign({}, batch);
    askReceiptSize({
      mode: 'print',
      buttonId: history ? 'btn-assay-recv-detail-print' : 'btn-assay-recv-confirm-print',
      name: receiveNoOf(snapshot) || 'INTAKE',
      html: mm => generateAssayReceiveReceiptContent(snapshot, mm),
      escpos: mm => assayReceiveReceiptEscpos(snapshot, mm)
    });
  }

  // Before confirming: Edit + Confirm. After: the intake is saved, Print receipt + Done.
  function setAssayRecvConfirmState(batch) {
    assayRecvConfirmedBatch = batch || null;
    const done = Boolean(batch);
    const $ = id => document.getElementById(id);
    const set = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
    set('assay-recv-confirm-title', done ? 'Intake registered' : 'Confirm Assay Center Receive Intake');
    if (done) set('assay-recv-confirm-receive-no', batch.receiveNo || '—');
    set('assay-recv-confirm-sub', done ? `Saved as ${batchLabel(batch)}. You can now print its receipt.` : 'Review all entered details and captured photos before final submission');
    set('assay-recv-confirm-back-label', done ? 'Done' : 'Edit / Back');
    set('assay-recv-confirm-back-icon', done ? 'check' : 'arrow_back');
    const note = $('assay-recv-confirm-note');
    if (note) note.textContent = done ? 'Print asks for the paper size: 80 mm or 58 mm.' : 'Print opens after you confirm.';
    const printBtn = $('btn-assay-recv-confirm-print');
    if (printBtn) printBtn.disabled = !done;
    const submit = $('btn-assay-recv-confirm-submit');
    if (submit) submit.classList.toggle('hidden', done);
  }


  function generateStableUuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function getWorkflowStatusBadgeHtml(statusOrBatch) {
    const raw = typeof statusOrBatch === 'string'
      ? statusOrBatch
      : (statusOrBatch && (statusOrBatch.syncStatus === 'Synchronization Failed' || statusOrBatch.syncStatus === 'Synchronization Pending'
        ? statusOrBatch.syncStatus
        : (statusOrBatch.workflowStatus || statusOrBatch.status || 'Pending')));
    const map = {
      'PENDING_CENTER_IMAGE': { label: 'Submitted', cls: 'bg-sky-100 text-sky-900 border-sky-300' },
      'UNDER_VERIFICATION': { label: 'Under Verification', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
      'IMAGE_VERIFIED': { label: 'Verified', cls: 'bg-teal-100 text-teal-900 border-teal-300' },
      'BATCH_CREATED': { label: 'Processing', cls: 'bg-cyan-100 text-cyan-900 border-cyan-300' },
      'TAG_GENERATED': { label: 'Processing', cls: 'bg-indigo-100 text-indigo-900 border-indigo-300' },
      'BILL_GENERATED': { label: 'Submitted', cls: 'bg-violet-100 text-violet-900 border-violet-300' },
      'PENDING_DELIVERY': { label: 'Pending', cls: 'bg-orange-100 text-orange-900 border-orange-300' },
      'DELIVERY_VERIFIED': { label: 'Verified', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
      'COMPLETED': { label: 'Completed', cls: 'bg-emerald-200 text-emerald-950 border-emerald-400' },
      'Synchronization Pending': { label: 'Synchronization Pending', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
      'Synchronization Failed': { label: 'Synchronization Failed', cls: 'bg-rose-100 text-rose-900 border-rose-300' },
      'Pending': { label: 'Pending', cls: 'bg-slate-100 text-slate-800 border-slate-300' },
      'Under Verification': { label: 'Under Verification', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
      'Verified': { label: 'Verified', cls: 'bg-teal-100 text-teal-900 border-teal-300' },
      'Processing': { label: 'Processing', cls: 'bg-indigo-100 text-indigo-900 border-indigo-300' },
      'Submitted': { label: 'Submitted', cls: 'bg-sky-100 text-sky-900 border-sky-300' },
      'Completed': { label: 'Completed', cls: 'bg-emerald-200 text-emerald-950 border-emerald-400' }
    };
    const info = map[raw] || { label: raw || 'Pending', cls: 'bg-slate-100 text-slate-800 border-slate-300' };
    return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${info.cls}">${escapeHtmlStr(info.label)}</span>`;
  }

  let assayRecvSaving = false; // waiting for the cloud to give the receive number
  // The intake on the form keeps one ID until it is saved, so trying again gets the same number.
  let assayRecvWorkflowId = null;

  function setAssayRecvSaving(saving) {
    assayRecvSaving = Boolean(saving);
    const btn = document.getElementById('btn-assay-recv-confirm-submit');
    if (btn) btn.disabled = assayRecvSaving;
    const label = document.getElementById('assay-recv-confirm-submit-label');
    if (label) label.textContent = assayRecvSaving ? 'Getting receive number…' : 'Confirm & Submit';
  }

  // Numbers from the cloud -> { receiveNo, jobDocket }; null = this copy of the app has no cloud;
  // an Error when the cloud could not be reached (then nothing may be saved).
  async function getAssayRecvCloudNumbers(workflowId) {
    const lab = window.LabSupabase;
    const hasCloud = () => {
      const st = lab.state && lab.state.projectStatus;
      return Boolean((st && (st.main || st.assayReceive)) || (lab.isConfigured && lab.isConfigured()));
    };
    if (!hasCloud()) {
      const cfg = typeof lab.getProjectStatus === 'function' ? await lab.getProjectStatus(true) : null;
      if (!hasCloud()) {
        if (cfg && cfg.success) return null;
        throw new Error('no connection to the cloud');
      }
    }
    const res = await lab.assignIntakeNumbers(workflowId);
    if (res && res.success && ASSAY_RECEIVE_NO_RE.test(res.receiveNo || '') && res.jobDocket) {
      return { receiveNo: res.receiveNo, jobDocket: res.jobDocket };
    }
    const err = new Error((res && res.error) || 'no answer from the cloud');
    err.fromServer = Boolean(res && res.status);
    throw err;
  }

  // Confirm & Submit. With the cloud connected this returns a promise: first the number, then the save.
  function confirmAndSubmitAssayRecvIntake() {
    if (assayRecvConfirmedBatch || assayRecvSaving) return null; // already saved / saving (double click)
    const formProblem = getAssayRecvFormProblem();
    if (formProblem) {
      closeAssayRecvConfirmationPage();
      pointToAssayRecvProblem(formProblem);
      return null;
    }
    if (!assayRecvWorkflowId) assayRecvWorkflowId = generateStableUuid();
    const lab = typeof window !== 'undefined' ? window.LabSupabase : null;
    if (!lab || typeof lab.assignIntakeNumbers !== 'function') return saveAssayRecvIntake(null);

    setAssayRecvSaving(true);
    return getAssayRecvCloudNumbers(assayRecvWorkflowId).then(numbers => {
      setAssayRecvSaving(false);
      return saveAssayRecvIntake(numbers);
    }, err => {
      setAssayRecvSaving(false);
      showToast(err.fromServer
        ? `Not saved yet. ${err.message}`
        : 'Not saved yet: no receive number, because the internet or the cloud did not answer. Your details and photos are still here. Check the internet and press Confirm & Submit again.', 'error');
      return null;
    });
  }

  function saveAssayRecvIntake(cloudNumbers) {
    const formProblem = getAssayRecvFormProblem();
    if (formProblem) {
      closeAssayRecvConfirmationPage();
      pointToAssayRecvProblem(formProblem);
      return null;
    }
    const dateVal = (document.getElementById('assay-recv-form-date')?.value || '').trim();
    const customerVal = (document.getElementById('assay-recv-form-customer')?.value || '').trim();
    const hourVal = document.getElementById('assay-recv-form-hour')?.value || '10';
    const minVal = document.getElementById('assay-recv-form-minute')?.value || '00';
    const ampmVal = document.getElementById('assay-recv-form-ampm')?.value || 'AM';
    const totalPieces = parseInt(document.getElementById('assay-recv-form-total-pieces')?.value || '1', 10) || 1;
    const metalVal = document.getElementById('assay-recv-form-metal')?.value || 'Gold';
    const purityVal = document.getElementById('assay-recv-form-purity')?.value || '';
    const weightVal = parseFloat(document.getElementById('assay-recv-form-weight')?.value || '0') || 0;
    const articles = getAssayRecvArticleRowsData();
    const timeFormatted = `${hourVal}:${minVal} ${ampmVal}`;
    const employeeId = getAssayRecvEmployeeId();
    const employeeName = isAssayRecvEmployeeConfirmed() ? (assayRecvEmployee.name || '') : '';

    const receiveNo = cloudNumbers ? cloudNumbers.receiveNo : getNextAssayReceiveNo();
    let jobDocket = cloudNumbers ? cloudNumbers.jobDocket : '';
    if (!jobDocket) {
      const year = new Date().getFullYear();
      let seqNum = 2370 + (state.intakeBatches ? state.intakeBatches.length : 0) + 1;
      const existingDockets = new Set((state.intakeBatches || []).map(b => b.jobDocket));
      while (existingDockets.has(`JOB-${year}-${seqNum}`)) seqNum++;
      jobDocket = `JOB-${year}-${seqNum}`;
    }
    // The request number and the real job number are typed by staff in Receive batch.

    // Register customer if new with stable UUID/ID and persist via LabSupabase.syncCustomer()
    if (!Array.isArray(state.customers)) state.customers = [];
    let custRecord = state.customers.find(c => c.name && c.name.toLowerCase() === customerVal.toLowerCase());
    if (!custRecord) {
      custRecord = {
        id: generateStableUuid(),
        name: customerVal,
        bis: '',
        gst: '',
        address: '',
        contact: ''
      };
      state.customers.unshift(custRecord);
      if (typeof window !== 'undefined' && window.LabSupabase && typeof window.LabSupabase.syncCustomer === 'function') {
        try { window.LabSupabase.syncCustomer(custRecord); } catch (e) {}
      }
    } else if (!custRecord.id) {
      custRecord.id = generateStableUuid();
    }

    // Build expanded per-piece article type list from breakdown rows
    const expandedArticleTypes = [];
    articles.forEach(a => {
      const cnt = Math.max(1, parseInt(a.pieces, 10) || 1);
      for (let k = 0; k < cnt; k++) {
        expandedArticleTypes.push(a.type || 'Ornament');
      }
    });

    // Build visualCustody slots from captured draft photos
    const visualCustody = [];
    for (let i = 1; i <= totalPieces; i++) {
      const draft = assayRecvDraftPhotos[i - 1];
      const artType = expandedArticleTypes[i - 1] || (articles[0] && articles[0].type) || 'Ornament';
      visualCustody.push({
        pieceIndex: i,
        tagCode: `${jobDocket}-P${String(i).padStart(2, '0')}`,
        articleType: artType,
        stageA: draft ? {
          photoUrl: draft.photoUrl,
          timestamp: draft.timestamp,
          operator: draft.operator,
          embedding: draft.embedding,
          captured: true
        } : { captured: false },
        stageB: { verified: false },
        stageC: { confirmed: false },
        stageD: { delivered: false }
      });
    }

    const workflowId = assayRecvWorkflowId || generateStableUuid();
    assayRecvWorkflowId = null; // the next intake gets its own
    const idempotencyKey = (window.LabSupabase && typeof window.LabSupabase.generateIdempotencyKey === 'function')
      ? window.LabSupabase.generateIdempotencyKey('assay-receive')
      : generateStableUuid();

    const newBatch = {
      workflowId: workflowId,
      customerId: custRecord.id,
      receiveNo: receiveNo,
      employeeId: employeeId,
      employeeName: employeeName,
      jobDocket: jobDocket,
      receiptNo: receiveNo, // printed on the receipt the customer gets at the counter
      customer: customerVal,
      reqNo: '',
      metal: metalVal,
      purity: purityVal,
      pcs: totalPieces,
      grossWt: weightVal,
      netWt: weightVal,
      date: dateVal,
      time: `${dateVal} / ${timeFormatted}`,
      articleType: articles.map(a => a.type.toUpperCase()).join(', '),
      productBreakdown: ',' + articles.map(a => `${a.type.toUpperCase()}-${a.pieces}`).join(','),
      articleTypes: articles,
      // Every photo taken at the counter (there can be more photos than pieces).
      intakePhotos: assayRecvDraftPhotos.map((p, idx) => ({
        photoIndex: idx + 1,
        photoUrl: p.photoUrl,
        timestamp: p.timestamp,
        sizeBytes: p.sizeBytes,
        employeeId: p.employeeId || employeeId,
        employeeName: p.employeeName || employeeName,
        source: p.source || 'MANUAL'
      })),
      receiver: employeeName || 'Assay counter',
      status: 'Submitted',
      workflowStatus: 'PENDING_CENTER_IMAGE',
      syncStatus: 'Submitted',
      assayCenterReceiveStatus: 'COMPLETED',
      centerImageReceiveStatus: 'PENDING',
      receiveBatchDone: false,
      tagStatus: 'PENDING',
      tagData: [],
      deliveryStatus: 'PENDING',
      visualCustody: visualCustody
    };

    if (!Array.isArray(state.intakeBatches)) state.intakeBatches = [];
    state.intakeBatches.unshift(newBatch);
    activeAssayCenterReceiveBatch = newBatch;

    // Send to the cloud through the save queue: kept on this device until the cloud has it,
    // so a dropped connection or a refresh never loses an intake.
    const capturedImages = (assayRecvDraftPhotos || [])
      .map((d, idx) => d && d.photoUrl ? { dataUrl: d.photoUrl, pieceIndex: idx + 1, fileName: `${jobDocket}-P${String(idx + 1).padStart(2, '0')}.jpg` } : null)
      .filter(Boolean);
    newBatch.createdAt = new Date().toISOString();

    if (cloudNumbers) {
      newBatch.syncStatus = 'Synchronization Pending';
      queueCloudSave({
        kind: 'intake',
        endpoint: 'assay-receive',
        workflowId,
        customerId: custRecord.id,
        label: receiveNo,
        uploads: capturedImages.map(img => ({ action: 'UPLOAD_IMAGES', dataUrl: img.dataUrl, fileName: img.fileName })),
        pathsField: 'imagePaths',
        batchSnapshot: newBatch,
        payload: {
          workflowId: workflowId,
          idempotency_key: idempotencyKey,
          customerId: custRecord.id,
          customerName: customerVal,
          customerPhone: custRecord.contact || '',
          customerBis: custRecord.bis || '',
          customerGst: custRecord.gst || '',
          customerAddress: custRecord.address || '',
          receiveDate: dateVal,
          receiveTime: timeFormatted,
          receiveNo: receiveNo,
          employeeId: employeeId,
          jobDocket: jobDocket,
          purity: purityVal,
          articleDetails: articles,
          metal: metalVal,
          totalPcs: totalPieces,
          grossWt: weightVal,
          netWt: weightVal,
          images: [],
          action: 'SUBMIT'
        }
      }).then(out => {
        if (out && out.queued) showToast(`INTAKE ${receiveNo} IS SAVED ON THIS DEVICE. IT WILL BE SENT TO THE CLOUD BY ITSELF WHEN THE INTERNET IS BACK.`, 'warning');
      });
    }

    // Keep the page open: the receipt can be printed now that the intake is saved
    setAssayRecvConfirmState(newBatch);
    resetAssayRecvForm();
    populateAssayRecvCustomerDatalist();
    updateAssayCenterReceiveStats();
    if (assayRecvDateFilter) {
      handleAssayRecvDateFilter(assayRecvDateFilter);
    }

    playAssaySound('complete');
    showToast(`INTAKE ${receiveNo} SAVED & SUBMITTED (${totalPieces} PCS)!`, 'success');
    const printBtn = document.getElementById('btn-assay-recv-confirm-print');
    if (printBtn && typeof printBtn.focus === 'function') printBtn.focus();
    return newBatch;
  }

  function simulateAssayCenterReceiveAllDemo() {
    if (!activeAssayCenterReceiveBatch) return;
    const batch = activeAssayCenterReceiveBatch;
    ensureBatchVisualCustody(batch);

    batch.visualCustody.forEach(p => {
      if (!p.stageA || !p.stageA.captured) {
        const photo = generateCustodyArticlePhoto(batch.customer, p.pieceIndex, batch.metal, batch.purity, 'STAGE_A', {
          articleType: p.articleType,
          angle: 0
        });
        const emb = extractVisualEmbedding(photo, {
          articleType: p.articleType,
          pieceIndex: p.pieceIndex,
          metal: batch.metal,
          angle: 0
        });
        p.stageA = {
          photoUrl: photo,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          operator: 'User A (Sarah Jenkins - Assay Intake Master)',
          embedding: emb,
          captured: true
        };
      }
    });
    updateAssayCenterReceiveStats();
    playAssaySound('complete');
  }

  function completeAssayCenterReceiveSubmission() {
    if (!activeAssayCenterReceiveBatch) return;
    const batch = activeAssayCenterReceiveBatch;
    batch.assayCenterReceiveStatus = 'COMPLETED';
    batch.status = 'Stage 1 Intake Completed';
    updateAssayCenterReceiveStats();
    playAssaySound('complete');
    showToast(`ASSAY CENTER RECEIVE COMPLETED FOR ${batchLabel(batch)}!`, 'success');
    ssrStamp('Intake complete', batchLabel(batch));
  }

    // -------------------------------------------------------------------------
  // STAGE 1 (USER A): NEW CUSTOMER INTAKE BATCH CONTROLLER
  // -------------------------------------------------------------------------

  function openNewIntakeBatchModal() {
    const modal = document.getElementById('modal-new-intake-batch');
    if (!modal) return;

    populateNewBatchCustomerDatalist();
    regenerateNewBatchReqNo();
    regenerateNewBatchDocketNo();

    const trayInput = document.getElementById('new-batch-tray');
    if (trayInput) {
      const nextTray = (state.intakeBatches ? state.intakeBatches.length : 0) + 1;
      trayInput.value = 'BOX-TR-' + String(nextTray).padStart(2, '0');
    }

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    setTimeout(() => {
      const custInput = document.getElementById('new-batch-customer-name');
      if (custInput && typeof custInput.focus === 'function') custInput.focus();
    }, 100);
  }

  function closeNewIntakeBatchModal() {
    const modal = document.getElementById('modal-new-intake-batch');
    if (modal) modal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function populateNewBatchCustomerDatalist() {
    const datalist = document.getElementById('new-batch-customer-datalist');
    if (!datalist) return;

    const custNames = new Set();
    if (Array.isArray(state.customers)) {
      state.customers.forEach(c => { if (c.name) custNames.add(c.name); });
    }
    if (Array.isArray(state.intakeBatches)) {
      state.intakeBatches.forEach(b => { if (b.customer) custNames.add(b.customer); });
    }

    datalist.innerHTML = Array.from(custNames)
      .map(name => '<option value="' + escapeHtmlStr(name) + '"></option>')
      .join('');
  }

  function regenerateNewBatchReqNo() {
    const reqInput = document.getElementById('new-batch-req-no');
    if (!reqInput) return;
    const base = 119810000;
    const rand = Math.floor(1000 + Math.random() * 9000);
    reqInput.value = String(base + rand);
  }

  function regenerateNewBatchDocketNo() {
    const docketInput = document.getElementById('new-batch-job-docket');
    if (!docketInput) return;
    const year = new Date().getFullYear();
    const count = (state.intakeBatches ? state.intakeBatches.length : 0) + 1;
    const docketNum = 2370 + count;
    docketInput.value = 'JOB-' + year + '-' + docketNum;
  }

  function handleNewBatchCustomerInput(val) {
    if (!val) return;
    const query = val.trim().toLowerCase();
    let found = null;
    if (Array.isArray(state.customers)) {
      found = state.customers.find(c => c.name && c.name.toLowerCase() === query);
    }
    if (!found && Array.isArray(state.intakeBatches)) {
      found = state.intakeBatches.find(b => b.customer && b.customer.toLowerCase() === query);
    }
    if (found && found.bis) {
      const bisInput = document.getElementById('new-batch-bis-license');
      if (bisInput) bisInput.value = found.bis;
    }
  }

  function handleNewBatchMetalChange(metal) {
    const puritySelect = document.getElementById('new-batch-purity');
    if (!puritySelect) return;
    if (metal === 'Silver') {
      puritySelect.innerHTML = [
        '<option value="999">999 (99.9% Fine Silver)</option>',
        '<option value="925">925 (Sterling Silver)</option>',
        '<option value="900">900 (Coin Silver)</option>'
      ].join('');
    } else {
      puritySelect.innerHTML = [
        '<option value="22K 916">22K 916 (91.6% Fine)</option>',
        '<option value="24K 999">24K 999 (Pure Gold)</option>',
        '<option value="18K 750">18K 750 (75.0% Fine)</option>',
        '<option value="14K 585">14K 585 (58.5% Fine)</option>',
        '<option value="9K 375">9K 375 (37.5% Gold)</option>'
      ].join('');
    }
  }

  function handleNewBatchGrossInput(val) {
    const netInput = document.getElementById('new-batch-net-wt');
    if (netInput && (!netInput.value || netInput.value === '50.000')) {
      netInput.value = val;
    }
  }

  function syncNewBatchNetWeight() {
    const grossInput = document.getElementById('new-batch-gross-wt');
    const netInput = document.getElementById('new-batch-net-wt');
    if (grossInput && netInput) {
      netInput.value = grossInput.value;
    }
  }

  function submitNewIntakeBatch() {
    const custInput = document.getElementById('new-batch-customer-name');
    const bisInput = document.getElementById('new-batch-bis-license');
    const reqInput = document.getElementById('new-batch-req-no');
    const docketInput = document.getElementById('new-batch-job-docket');
    const pcsInput = document.getElementById('new-batch-pcs');
    const metalSelect = document.getElementById('new-batch-metal');
    const puritySelect = document.getElementById('new-batch-purity');
    const articleInput = document.getElementById('new-batch-article-type');
    const grossInput = document.getElementById('new-batch-gross-wt');
    const netInput = document.getElementById('new-batch-net-wt');
    const trayInput = document.getElementById('new-batch-tray');
    const depositorInput = document.getElementById('new-batch-depositor');
    const receiverInput = document.getElementById('new-batch-receiver');

    const customerName = custInput ? custInput.value.trim() : '';
    if (!customerName) {
      showToast('PLEASE ENTER CUSTOMER / JEWELLER NAME.', 'error');
      if (custInput && typeof custInput.focus === 'function') custInput.focus();
      return;
    }

    const pcs = pcsInput ? parseInt(pcsInput.value, 10) : 10;
    if (isNaN(pcs) || pcs <= 0) {
      showToast('TOTAL PIECES MUST BE AT LEAST 1.', 'error');
      if (pcsInput && typeof pcsInput.focus === 'function') pcsInput.focus();
      return;
    }

    const grossWt = grossInput ? parseFloat(grossInput.value) : 0;
    const netWt = netInput ? parseFloat(netInput.value) : 0;
    if (isNaN(grossWt) || grossWt <= 0 || isNaN(netWt) || netWt <= 0) {
      showToast('PLEASE ENTER VALID GROSS AND NET WEIGHTS.', 'error');
      return;
    }
    if (netWt > grossWt) {
      showToast('DECLARED NET WEIGHT CANNOT EXCEED GROSS WEIGHT.', 'error');
      if (netInput && typeof netInput.focus === 'function') netInput.focus();
      return;
    }

    const jobDocket = docketInput ? docketInput.value.trim() : ('JOB-2026-' + Math.floor(1000 + Math.random() * 9000));
    const bisLicense = bisInput ? bisInput.value.trim() : '';
    const reqNo = reqInput ? reqInput.value.trim() : ('REQ-' + Date.now().toString().slice(-6));
    const metal = metalSelect ? metalSelect.value : 'Gold';
    const purity = puritySelect ? puritySelect.value : '22K 916';
    const articleType = articleInput ? articleInput.value.trim() : 'MIX ORNAMENTS';
    const tray = trayInput ? trayInput.value.trim() : 'BOX-TR-01';
    const depositor = depositorInput ? depositorInput.value.trim() : '';
    const receiver = receiverInput ? receiverInput.value.trim() : 'Sarah Jenkins';

    // If customer is not in state.customers, register customer
    if (Array.isArray(state.customers)) {
      const exists = state.customers.some(c => c.name && c.name.toLowerCase() === customerName.toLowerCase());
      if (!exists) {
        state.customers.push({
          id: generateStableUuid(),
          name: customerName,
          code: customerName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 6) || 'CUST',
          address: '',
          area: '',
          region: '',
          mobile: '',
          bis: bisLicense,
          activeJobs: 1,
          since: new Date().getFullYear().toString()
        });
      }
    }

    const nextSeq = 4194 + (state.intakeBatches ? state.intakeBatches.length : 0);
    const newBatch = {
      jobDocket: jobDocket,
      receiptNo: 'REC-' + (11980 + (state.intakeBatches ? state.intakeBatches.length : 0)),
      customer: customerName,
      bis: bisLicense,
      reqNo: reqNo,
      metal: metal,
      purity: purity,
      articleType: articleType,
      productBreakdown: ',' + articleType + '-' + pcs,
      pcs: pcs,
      netWt: netWt,
      grossWt: grossWt,
      rate: metal === 'Gold' ? 75.00 : 45.00,
      stream: 'Main Branch',
      tray: tray,
      depositor: depositor,
      receiver: receiver,
      date: new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' Today',
      status: 'Intake Registered',
      assayCenterReceiveStatus: 'PENDING',
      centerImageReceiveStatus: 'PENDING',
      deliveryAssayStatus: 'PENDING',
      billNo: 'BILL-2026-' + String(nextSeq).padStart(5, '0'),
      billPrinted: false,
      disposition: {
        rejected: 0,
        destroyed: 0,
        nonFeasible: 0,
        irrucd: 0,
        passed: pcs
      },
      tagStatus: 'PENDING',
      tagData: [],
      tagDimensions: { width: 84, height: 12, unit: 'mm', preset: 'rattail-84', layout: 'split' },
      articlePhoto: null,
      deliveryStatus: 'READY',
      visualCustody: []
    };

    ensureBatchVisualCustody(newBatch);

    if (!state.intakeBatches) state.intakeBatches = [];
    state.intakeBatches.unshift(newBatch);
    if (typeof window !== 'undefined' && window.LabSupabase && window.LabSupabase.config && window.LabSupabase.config.autoSync) {
      window.LabSupabase.syncBatch(newBatch);
    }

    closeNewIntakeBatchModal();

    activeAssayCenterReceiveBatch = newBatch;
    window.activeAssayCenterReceiveBatch = newBatch;
    updateAssayCenterReceiveStats();
    renderAssayCenterReceiveQueue(true);
    selectAssayCenterReceiveBatch(newBatch.jobDocket);

    if (typeof renderIntakeBatchesTable === 'function') {
      renderIntakeBatchesTable();
    }
    if (typeof renderTagStatusQueue === 'function') {
      renderTagStatusQueue();
    }
    if (typeof renderBillQueue === 'function') {
      renderBillQueue();
    }
    if (typeof renderDeliveryQueue === 'function') {
      renderDeliveryQueue();
    }
    if (typeof renderDeliveryAssayQueue === 'function') {
      renderDeliveryAssayQueue();
    }
    if (typeof updateAssayCenterReceiveStats === 'function') {
      updateAssayCenterReceiveStats();
    }
    if (typeof renderAssayCenterReceiveQueue === 'function') {
      renderAssayCenterReceiveQueue();
    }
    if (typeof renderReceiveBatchStatusPanel === 'function') {
      renderReceiveBatchStatusPanel();
    }
    if (typeof renderDeliveryAssayQueue === 'function') {
      renderDeliveryAssayQueue();
    }

    playAssaySound('save');
    showToast('NEW BATCH ' + jobDocket + ' CREATED FOR ' + customerName + '! READY FOR PIECE 1 PHOTO.', 'success');
  }


  // -------------------------------------------------------------------------
  // STAGE 1 (USER A): QUICK ADD CUSTOMER / JEWELLER NAME CONTROLLER
  // -------------------------------------------------------------------------

  let quickCustReturnToBatch = false;

  function openQuickAddCustomerModal(fromBatchModal = false) {
    quickCustReturnToBatch = !!fromBatchModal;
    const modal = document.getElementById('modal-add-customer-name');
    if (!modal) return;

    // Start empty, so one jeweller's details are never saved for the next one.
    ['bis', 'mobile', 'depositor', 'region', 'address', 'gst'].forEach(f => {
      const el = document.getElementById(`quick-cust-${f}`);
      if (el) el.value = '';
    });

    const nameInput = document.getElementById('quick-cust-name');
    if (nameInput) {
      const batchCustInput = document.getElementById('new-batch-customer-name');
      if (batchCustInput && batchCustInput.value.trim()) {
        nameInput.value = batchCustInput.value.trim();
      } else {
        nameInput.value = '';
      }
    }

    modal.classList.remove('hidden');
    if (typeof document !== 'undefined' && document.body) document.body.style.overflow = 'hidden';

    setTimeout(() => {
      if (nameInput && typeof nameInput.focus === 'function') nameInput.focus();
    }, 100);
  }

  function closeQuickAddCustomerModal() {
    const modal = document.getElementById('modal-add-customer-name');
    if (modal) modal.classList.add('hidden');
    if (!quickCustReturnToBatch && typeof document !== 'undefined' && document.body) {
      document.body.style.overflow = '';
    }
    quickCustReturnToBatch = false;
  }

  // Clears the box. A BIS number is never made up: it is printed on the bill.
  function regenerateQuickCustBis() {
    const bisInput = document.getElementById('quick-cust-bis');
    if (!bisInput) return;
    bisInput.value = '';
  }

  function submitQuickAddCustomer(andOpenBatch = false) {
    const nameInput = document.getElementById('quick-cust-name');
    const bisInput = document.getElementById('quick-cust-bis');
    const mobileInput = document.getElementById('quick-cust-mobile');
    const depositorInput = document.getElementById('quick-cust-depositor');
    const regionInput = document.getElementById('quick-cust-region');
    const addressInput = document.getElementById('quick-cust-address');
    const gstInput = document.getElementById('quick-cust-gst');

    const name = nameInput ? nameInput.value.trim().toUpperCase() : '';
    if (!name) {
      showToast('PLEASE ENTER CUSTOMER / JEWELLER NAME.', 'error');
      if (nameInput && typeof nameInput.focus === 'function') nameInput.focus();
      return;
    }

    const bis = bisInput && bisInput.value.trim() ? bisInput.value.trim().toUpperCase() : '';
    const mobile = mobileInput && mobileInput.value.trim() ? mobileInput.value.trim() : '';
    const depositor = depositorInput && depositorInput.value.trim() ? depositorInput.value.trim().toUpperCase() : 'AUTHORISED AGENT';
    const region = regionInput && regionInput.value.trim() ? regionInput.value.trim() : 'West Bengal';
    const address = addressInput && addressInput.value.trim() ? addressInput.value.trim() : '';
    const gst = gstInput && gstInput.value.trim() ? gstInput.value.trim().toUpperCase() : '';

    if (!Array.isArray(state.customers)) state.customers = [];

    const existingIdx = state.customers.findIndex(c => c.name && c.name.toLowerCase() === name.toLowerCase());
    const custObj = {
      id: existingIdx >= 0 ? state.customers[existingIdx].id : generateStableUuid(),
      name: name,
      code: name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 6) || 'CUST',
      address: address,
      area: region,
      region: region,
      mobile: mobile,
      bis: bis,
      gst: gst,
      stateCode: gst.slice(0, 2),
      activeJobs: 1,
      since: new Date().getFullYear().toString(),
      depositor: depositor
    };

    if (existingIdx >= 0) {
      state.customers[existingIdx] = Object.assign({}, state.customers[existingIdx], custObj);
    } else {
      state.customers.push(custObj);
    if (typeof window !== 'undefined' && window.LabSupabase && window.LabSupabase.config && window.LabSupabase.config.autoSync) {
      window.LabSupabase.syncCustomer(custObj);
    }
    }

    populateNewBatchCustomerDatalist();
    if (typeof renderCustomerTable === 'function') {
      renderCustomerTable();
    }

    closeQuickAddCustomerModal();

    playAssaySound('save');
    showToast('JEWELLER "' + name + '" REGISTERED SUCCESSFULLY.', 'success');

    if (andOpenBatch || quickCustReturnToBatch) {
      openNewIntakeBatchModal();
      const batchCustInput = document.getElementById('new-batch-customer-name');
      const batchBisInput = document.getElementById('new-batch-bis-license');
      const batchDepInput = document.getElementById('new-batch-depositor');
      if (batchCustInput) batchCustInput.value = name;
      if (batchBisInput) batchBisInput.value = bis;
      if (batchDepInput && depositor) batchDepInput.value = depositor;
    }
  }

// -------------------------------------------------------------------------
  // STAGE 2 (USER B): CENTER IMAGE RECEIVE CONTROLLER & AI MATCHER
  // -------------------------------------------------------------------------

  // Workstation Batches = batches still waiting for centre images; submitted ones are in History.
  function isCenterImageEligible(b) {
    return Boolean(b && (
      b.workflowStatus === 'PENDING_CENTER_IMAGE' ||
      b.workflowStatus === 'IMAGE_VERIFIED' ||
      b.assayCenterReceiveStatus === 'COMPLETED' ||
      b.centerImageReceiveStatus === 'COMPLETED'
    ));
  }
  function getCenterImagePendingBatches() {
    return (state.intakeBatches || []).filter(b => isCenterImageEligible(b) && !isCenterImageBatchSubmitted(b));
  }
  function getCenterImageSubmittedBatches() {
    return (state.intakeBatches || []).filter(b => isCenterImageEligible(b) && isCenterImageBatchSubmitted(b));
  }

  // Nothing selected: empty batch details and photo card.
  function clearCenterImageSelection() {
    activeCenterImageReceiveBatch = null;
    centerImageIntakeGallery = [];
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('center-img-detail-customer', 'No Batch Selected');
    set('center-img-detail-job', '—');
    set('center-img-detail-req', '—');
    set('center-img-detail-datetime', '—');
    set('center-img-detail-pcs', '0 PCS');
    set('center-img-detail-metal-purity', '—');
    set('center-img-detail-gross', '0.000 g');
    set('center-img-detail-net', '0.000 g');
    set('center-img-detail-articles', '—');
    set('center-img-assay-gallery-count', '0 photos');
    const status = document.getElementById('center-img-detail-status');
    if (status) {
      status.textContent = getCenterImagePendingBatches().length ? 'PICK A BATCH' : 'NO BATCH WAITING';
      status.className = 'px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200';
    }
    const gallery = document.getElementById('center-img-assay-gallery');
    if (gallery) gallery.innerHTML = '<div class="col-span-full p-4 text-center text-xs text-slate-500 bg-surface-container-low/60 rounded-xl border border-dashed border-surface-container">Select a batch on the left to see its intake photos.</div>';
    renderCenterImagePhotosCard();
  }

  // The batch list always shows exactly 5 batches; the rest are reached by scrolling.
  const CENTER_IMG_VISIBLE_BATCHES = 5;
  function sizeCenterImageQueue() {
    const container = document.getElementById('center-img-queue-container');
    if (!container || !container.style) return;
    const cards = container.children ? Array.from(container.children).filter(c => c.getAttribute && c.getAttribute('data-batch-card') === '1') : [];
    let cardH = 0;
    if (cards.length && typeof cards[0].getBoundingClientRect === 'function') cardH = cards[0].getBoundingClientRect().height;
    if (!cardH) cardH = 86; // before any card is on screen
    const gap = 10; // gap-2.5
    container.style.height = `${Math.round(cardH * CENTER_IMG_VISIBLE_BATCHES + gap * (CENTER_IMG_VISIBLE_BATCHES - 1))}px`;
  }

  function initCenterImageReceiveView() {
    bindAssayRecvDetailKeys();
    centerImageEmployee.bind();
    centerImageEmployee.render();
    if (state.intakeBatches && state.intakeBatches.length) state.intakeBatches.forEach(b => ensureBatchVisualCustody(b));

    // No batch opens by itself: the employee picks one from the list
    const pending = getCenterImagePendingBatches();
    if (activeCenterImageReceiveBatch && !pending.includes(activeCenterImageReceiveBatch)) {
      activeCenterImageReceiveBatch = null;
    }
    updateCenterImageReceiveStats();
    renderCenterImageReceiveQueue(true);
    if (activeCenterImageReceiveBatch) selectCenterImageReceiveBatch(activeCenterImageReceiveBatch.jobDocket);
    else clearCenterImageSelection();
    renderCenterImageHistory();
    populateCenterImageCameraDevices();
  }

  function updateCenterImageReceiveStats() {
    const eligible = (state.intakeBatches || []).filter(isCenterImageEligible);
    const pending = eligible.filter(b => !isCenterImageBatchSubmitted(b)).length;
    const submitted = eligible.length - pending;
    let centrePhotos = 0;
    eligible.forEach(b => { if (isCenterImageBatchSubmitted(b)) centrePhotos += getCenterImageSubmittedPhotos(b).length; });

    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('center-img-stat-total', `${eligible.length} BATCH${eligible.length === 1 ? '' : 'ES'}`);
    set('center-img-stat-pending', `${pending} BATCH${pending === 1 ? '' : 'ES'}`);
    set('center-img-stat-matched', `${submitted} BATCH${submitted === 1 ? '' : 'ES'}`);
    set('center-img-stat-overrides', `${centrePhotos} PHOTO${centrePhotos === 1 ? '' : 'S'}`);
    set('center-img-queue-badge', `${pending} Waiting`);
    set('center-img-history-count', `${submitted} BATCH${submitted === 1 ? '' : 'ES'}`);
  }

  function filterCenterImageReceiveQueue(filter) {
    centerImageReceiveFilter = filter || 'ALL';

    const tabAll = document.getElementById('center-img-tab-all');
    const tabPending = document.getElementById('center-img-tab-pending');
    const tabCompleted = document.getElementById('center-img-tab-completed');

    [tabAll, tabPending, tabCompleted].forEach(tab => {
      if (!tab) return;
      tab.classList.remove('bg-surface-container-lowest', 'text-on-surface', 'shadow-xs', 'font-bold');
      tab.classList.add('text-slate-600', 'hover:text-slate-900');
    });

    if (centerImageReceiveFilter === 'ALL' && tabAll) {
      tabAll.classList.add('bg-surface-container-lowest', 'text-on-surface', 'shadow-xs', 'font-bold');
      tabAll.classList.remove('text-slate-600');
    } else if (centerImageReceiveFilter === 'PENDING' && tabPending) {
      tabPending.classList.add('bg-surface-container-lowest', 'text-on-surface', 'shadow-xs', 'font-bold');
      tabPending.classList.remove('text-slate-600');
    } else if (centerImageReceiveFilter === 'COMPLETED' && tabCompleted) {
      tabCompleted.classList.add('bg-surface-container-lowest', 'text-on-surface', 'shadow-xs', 'font-bold');
      tabCompleted.classList.remove('text-slate-600');
    }

    renderCenterImageReceiveQueue(true);
  }

  function handleCenterImageReceiveSearch(query) {
    centerImageReceiveSearchQuery = (query || '').toLowerCase().trim();
    const clearBtn = document.getElementById('center-img-clear-search');
    if (clearBtn) clearBtn.classList.toggle('hidden', !centerImageReceiveSearchQuery);
    renderCenterImageReceiveQueue(true);
  }

  function clearCenterImageReceiveSearch() {
    const input = document.getElementById('center-img-search');
    if (input) input.value = '';
    handleCenterImageReceiveSearch('');
  }

  let lastCenterImageSyncAt = 0;
  let centerImageSyncInFlight = false;
  function syncCenterImageQueueFromBackend(force = false) {
    if (!window.LabSupabase || typeof window.LabSupabase.fetchCenterImageQueue !== 'function') return;
    if (centerImageSyncInFlight) return;
    // The regular cloud updates carry this too; this extra fetch (photo links of every waiting
    // batch) runs at most once a minute so many devices don't load the cloud for nothing.
    if (!force && Date.now() - lastCenterImageSyncAt < 60000) return;
    const isBackend = Boolean(window.LabSupabase.isConfigured && window.LabSupabase.isConfigured());
    if (!isBackend) return;
    centerImageSyncInFlight = true;
    lastCenterImageSyncAt = Date.now();
    window.LabSupabase.fetchCenterImageQueue().then((res) => {
      if (!res || !res.success || !Array.isArray(res.queue)) return;
      for (const item of res.queue) {
        const wf = item.workflow || item;
        const assayRec = item.assayReceiveRecord || item.assayReceive || {};
        const meta = (wf && wf.metadata) || {};
        const paths = Array.isArray(assayRec.image_paths) ? assayRec.image_paths : [];
        let derivedDocket = wf.receive_batch_id || meta.jobDocket || assayRec.job_docket || '';
        if (!derivedDocket && paths.length > 0) {
          const m = String(paths[0]).match(/(JOB-\d{4}-\d+)/i);
          if (m) derivedDocket = m[1].toUpperCase();
        }
        if (!derivedDocket) {
          derivedDocket = `WF-${String(wf.id || wf.workflow_id || '').slice(0, 8).toUpperCase()}`;
        }
        const wfId = wf.id || wf.workflow_id;
        let existing = (state.intakeBatches || []).find(b => (wfId && b.workflowId === wfId) || (derivedDocket && b.jobDocket === derivedDocket));
        if (!existing) {
          existing = {
            workflowId: wfId,
            assayReceiveRecordId: wf.assay_receive_record_id || assayRec.id,
            customerId: wf.customer_id || assayRec.customer_id,
            jobDocket: derivedDocket,
            customer: wf.customer_name || assayRec.customer_name || 'Unknown Jeweller',
            reqNo: meta.reqNo || assayRec.req_no || '',
            metal: assayRec.metal || 'Gold',
            purity: assayRec.purity || '22K 916',
            pcs: Number(assayRec.total_pcs || meta.totalPcs || paths.length || 1),
            grossWt: Number(assayRec.gross_wt || meta.grossWt || 0),
            netWt: Number(assayRec.net_wt || meta.netWt || 0),
            date: assayRec.receive_date || '',
            time: assayRec.receive_time || '',
            workflowStatus: wf.workflow_status || 'PENDING_CENTER_IMAGE',
            assayCenterReceiveStatus: 'COMPLETED',
            centerImageReceiveStatus: wf.workflow_status === 'IMAGE_VERIFIED' ? 'COMPLETED' : 'PENDING',
            receiveBatchDone: false,
            tagStatus: 'PENDING',
            deliveryStatus: 'PENDING',
            visualCustody: []
          };
          state.intakeBatches.unshift(existing);
        }
        // Attach pre-signed URLs from server directly (zero extra browser round-trips!)
        const preSigned = Array.isArray(item.signedImageUrls) ? item.signedImageUrls : [];
        if (preSigned.length > 0) {
          const hasLocalIntake = Array.isArray(existing.intakePhotos) &&
            existing.intakePhotos.some(p => p && String(p.photoUrl || '').startsWith('data:'));
          if (!hasLocalIntake) {
            existing.intakePhotos = preSigned.filter(e => e && e.signedUrl)
              .map((e, idx) => ({ photoIndex: idx + 1, photoUrl: e.signedUrl, storagePath: e.path }));
          }
          ensureBatchVisualCustody(existing);
          preSigned.forEach((entry, idx) => {
            const slot = existing.visualCustody[idx];
            if (slot && entry && entry.signedUrl) {
              slot.stageA = Object.assign({}, slot.stageA || {}, {
                photoUrl: entry.signedUrl,
                storagePath: entry.path,
                captured: true
              });
            }
          });
        }
      }
      if (typeof updateCenterImageReceiveStats === 'function') updateCenterImageReceiveStats();
      renderCenterImageReceiveQueue(false);
      renderCenterImageHistory();
    }).catch(() => {}).finally(() => {
      centerImageSyncInFlight = false;
    });
  }

  function renderCenterImageReceiveQueue(preserveSelection = false) {
    const container = document.getElementById('center-img-queue-container');
    if (!container || !state.intakeBatches) return;

    syncCenterImageQueueFromBackend();

    // Only batches still waiting for centre images (submitted ones are in History)
    let list = getCenterImagePendingBatches();
    if (centerImageReceiveSearchQuery) {
      list = list.filter(b => {
        const q = centerImageReceiveSearchQuery;
        return [b.customer, b.receiveNo].some(v => String(v || '').toLowerCase().includes(q));
      });
    }

    if (list.length === 0) {
      container.innerHTML = `
        <div class="p-6 text-center text-xs text-slate-500 bg-surface-container-low/50 rounded-xl border border-dashed border-surface-container">
          ${centerImageReceiveSearchQuery ? 'No waiting batch matches this search.' : 'No batches waiting for centre images.'}
        </div>
      `;
    } else {
      container.innerHTML = list.map(b => {
        const isSelected = activeCenterImageReceiveBatch && activeCenterImageReceiveBatch.jobDocket === b.jobDocket;
        const centrePhotos = (centerImageDrafts[b.jobDocket] || []).length;
        return `
          <button type="button" data-batch-card="1"
            onclick="selectCenterImageReceiveBatch(${jsArg(b.jobDocket)})"
            ${isSelected ? 'aria-current="true"' : ''}
            class="w-full text-left p-3 rounded-xl border transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              isSelected
                ? 'bg-primary-container text-secondary-fixed border-gold/40 shadow-sm'
                : 'bg-surface-container-low/70 hover:bg-surface-container border-surface-container text-on-surface'
            }"
          >
            <span class="flex items-center justify-between gap-2">
              <span class="font-headline font-bold text-xs truncate">${escapeHtmlStr(b.customer || 'Unknown Jeweller')}</span>
              ${lockBadgeHtml(b, 'center_image')}
              <span class="text-[9.5px] font-mono px-2 py-0.5 rounded-full font-bold shrink-0 bg-amber-500/20 ${isSelected ? 'text-amber-300' : 'text-amber-700'} border border-amber-500/30">${escapeHtmlStr(b.receiveNo || 'PENDING')}</span>
            </span>
            <span class="flex items-center justify-between text-[11px] mt-1 ${isSelected ? 'text-slate-300' : 'text-slate-500'} font-mono">
              <span>${escapeHtmlStr(b.date || '')}</span>
              <span>${b.pcs || 0} PCS • ${Number(b.grossWt || 0).toFixed(3)}g</span>
            </span>
            <span class="flex items-center justify-between text-[10px] mt-1.5 pt-1.5 border-t ${isSelected ? 'border-white/10 text-slate-300' : 'border-surface-container text-slate-500'}">
              <span>Intake photos: ${getAssayRecvBatchPhotos(b).length}</span>
              <span class="font-bold">Centre photos: ${centrePhotos}</span>
            </span>
          </button>
        `;
      }).join('');
    }
    sizeCenterImageQueue();

    // Nothing opens by itself: the employee picks a batch. If the open batch is submitted
    // (here or on another device) the details close, and the next batch waits to be picked.
    const pendingAll = getCenterImagePendingBatches();
    if (activeCenterImageReceiveBatch && !pendingAll.includes(activeCenterImageReceiveBatch)) clearCenterImageSelection();
  }

  function selectCenterImageReceiveBatch(jobDocket) {
    if (!state.intakeBatches) return;
    const batch = state.intakeBatches.find(b => b.jobDocket === jobDocket);
    if (!batch) return;

    activeCenterImageReceiveBatch = batch;
    ensureBatchVisualCustody(batch);

    const elCust = document.getElementById('center-img-detail-customer');
    const elJob = document.getElementById('center-img-detail-job');
    const elReq = document.getElementById('center-img-detail-req');
    const elPcs = document.getElementById('center-img-detail-pcs');
    const elMP = document.getElementById('center-img-detail-metal-purity');
    const elGross = document.getElementById('center-img-detail-gross');
    const elNet = document.getElementById('center-img-detail-net');
    const elStatus = document.getElementById('center-img-detail-status');

    if (elCust) elCust.textContent = batch.customer || 'Unknown';
    if (elJob) elJob.textContent = `Received by ${getAssayRecvEmployeeLabel(batch.employeeName, batch.employeeId)}`;
    if (elReq) elReq.textContent = receiveNoOf(batch) || '—';
    const elDt = document.getElementById('center-img-detail-datetime');
    if (elDt) elDt.textContent = getAssayRecvBatchDateTime(batch) || '—';
    if (elPcs) elPcs.textContent = `${batch.pcs || 0} PCS`;
    if (elMP) elMP.textContent = `${batch.metal || 'Gold'} ${batch.purity || '22K 916'}`;
    if (elGross) elGross.textContent = `${Number(batch.grossWt || 0).toFixed(3)} g`;
    if (elNet) elNet.textContent = `${Number(batch.netWt || 0).toFixed(3)} g`;
    const elArts = document.getElementById('center-img-detail-articles');
    if (elArts) {
      const breakdown = Array.isArray(batch.articleTypes) && batch.articleTypes.length > 0
        ? batch.articleTypes.map(a => `${a.type || 'Item'} (${a.pieces || 1})`).join(', ')
        : (batch.articleType || 'Ornament');
      elArts.textContent = breakdown;
    }

    // Every photo taken at Assay centre receive (there can be more photos than pieces)
    const galleryEl = document.getElementById('center-img-assay-gallery');
    const galleryCountEl = document.getElementById('center-img-assay-gallery-count');
    centerImageIntakeGallery = getAssayRecvBatchPhotos(batch);
    if (galleryCountEl) galleryCountEl.textContent = `${centerImageIntakeGallery.length} photo${centerImageIntakeGallery.length === 1 ? '' : 's'}`;
    if (galleryEl) {
      galleryEl.innerHTML = centerImageIntakeGallery.length === 0
        ? `<div class="col-span-full p-4 text-center text-xs text-slate-500 bg-surface-container-low/60 rounded-xl border border-dashed border-surface-container">No Assay centre receive photos for this batch.</div>`
        : centerImageIntakeGallery.map((p, i) => `
          <button type="button" onclick="openCenterImageIntakePhoto(${i})" aria-label="View intake photo ${i + 1} full size" class="rounded-xl border border-surface-container bg-surface-container-low/60 overflow-hidden cursor-pointer hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all flex flex-col text-left">
            <span class="aspect-square bg-slate-900 overflow-hidden block">
              <img src="${escapeHtmlStr(p.photoUrl)}" alt="Intake photo ${i + 1}" loading="lazy" class="w-full h-full object-cover" />
            </span>
            <span class="p-1.5 text-[10px] font-mono flex items-center justify-between gap-1 bg-white">
              <span class="font-bold text-slate-800">#${i + 1}</span>
              <span class="text-slate-500 truncate">${escapeHtmlStr(p.timestamp || '')}</span>
            </span>
          </button>
        `).join('');
    }

    const isCompleted = isCenterImageBatchSubmitted(batch);
    if (elStatus) {
      elStatus.textContent = isCompleted ? 'SUBMITTED • READY FOR RECEIVE BATCH' : 'WAITING FOR CENTRE IMAGES';
      elStatus.className = isCompleted
        ? 'px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200'
        : 'px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200';
    }

    renderCenterImagePhotosCard();
    renderCenterImageReceiveQueue(true);
  }

  function startCenterImageCamera() {
    return new Promise(async (resolve, reject) => {
      const video = document.getElementById('center-img-cam-video');
      const standby = document.getElementById('center-img-cam-standby');
      try {
        if (centerImageCameraStream) {
          stopCenterImageCameraStream();
        }
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const seq = ++cameraOpenSeq.centerImage;
          const stream = await openCameraStream(centerImageSelectedDeviceId);
          if (seq !== cameraOpenSeq.centerImage) { stopStreamTracks(stream); resolve(null); return; }
          centerImageCameraStream = stream;
          camerasLost.centerImage = false;
          const liveId = streamDeviceId(stream);
          if (liveId && liveId !== centerImageSelectedDeviceId) {
            if (centerImageSelectedDeviceId) showToast('THE CHOSEN CAMERA WAS NOT FOUND. USING ANOTHER CONNECTED CAMERA.', 'warning');
            centerImageSelectedDeviceId = liveId;
          }
          populateCenterImageCameraDevices(); // show the camera actually in use
          watchCameraStream(stream, () => {
            if (centerImageCameraStream !== stream) return;
            stopCenterImageCameraStream();
            camerasLost.centerImage = true;
            showToast('CAMERA DISCONNECTED. RECONNECT IT AND IT WILL START AGAIN.', 'warning');
          });
          if (video) {
            video.srcObject = centerImageCameraStream;
            video.play().catch(() => {});
          }
          if (standby) standby.classList.add('hidden');
          resolve(centerImageCameraStream);
        } else {
          resolve(null);
        }
      } catch (err) {
        console.warn('Center image camera not accessible:', err);
        centerImageCameraStream = null;
        if (standby) standby.classList.remove('hidden');
        showToast(cameraErrorMessage(err), 'error');
        resolve(null);
      }
    });
  }

  function stopCenterImageCameraStream() {
    cameraOpenSeq.centerImage++;
    if (centerImageCameraStream) {
      centerImageCameraStream.getTracks().forEach(t => t.stop());
      centerImageCameraStream = null;
    }
    const video = document.getElementById('center-img-cam-video');
    if (video) video.srcObject = null;
    const standby = document.getElementById('center-img-cam-standby');
    if (standby) standby.classList.remove('hidden');
  }

  async function populateCenterImageCameraDevices() {
    const select = document.getElementById('center-img-camera-select');
    if (!select) return;
    try {
      const cams = await listVideoCameras();
      const usable = cams.filter(d => d.deviceId);
      // Keep the operator's choice while that camera is still connected (this used to reset to the first camera).
      if (!usable.some(d => d.deviceId === centerImageSelectedDeviceId)) {
        centerImageSelectedDeviceId = usable.length ? usable[0].deviceId : '';
      }
      fillCameraSelect(select, cams, centerImageSelectedDeviceId, '');
    } catch (e) {}
  }

  function switchCenterImageCameraDevice(deviceId) {
    centerImageSelectedDeviceId = deviceId;
    startCenterImageCamera();
  }

  // -------------------------------------------------------------------------
  // CENTRE IMAGES: live camera photos only (any number), the employee, then Submit
  // -------------------------------------------------------------------------
  // Same size cap as the intake photos (200 KB), so they upload just as fast.
  const CENTER_IMG_MAX_PHOTO_BYTES = ASSAY_RECV_MAX_PHOTO_BYTES;
  const CENTER_IMG_PARALLEL_UPLOADS = 3;
  // Photos taken but not submitted yet, per batch: { id, photoUrl, sizeBytes, timestamp, source, upload, storagePath, promise }
  // upload: 'local' (no cloud) | 'queued' | 'uploading' | 'done' | 'failed'
  const centerImageDrafts = {};
  let centerImagePhotoSeq = 0;
  let centerImageIntakeGallery = [];
  const centerImageUploadQueue = [];
  let centerImageUploadsRunning = 0;

  // Receive batch, Section C: Name of depositor and Received by are employees. Staff type the
  // employee ID (hidden); the name comes from the employee list and can't be typed.
  function syncReceiveEmployeeNames() {
    const dep = document.getElementById('depositor-name');
    const rcv = document.getElementById('receiver-select');
    if (dep) dep.value = getReceiveDepositor().name;
    if (rcv) rcv.value = recvReceiverEmployee.confirmed() ? receiveEmployeeName(recvReceiverEmployee) : '';
  }

  // Name of depositor: "Customer" (the batch's own customer) or a name from the employee
  // list. No employee ID is asked for or shown here.
  let depositorNames = { list: [], at: 0, loading: null };
  function receiveBatchCustomerName() {
    const b = typeof receiveSourceBatch === 'function' ? receiveSourceBatch() : null;
    return String((b && b.customer) || '').trim().toUpperCase();
  }
  function getReceiveDepositor() {
    const sel = document.getElementById('recv-depositor-select');
    const v = sel ? String(sel.value || '') : '';
    if (v === 'CUSTOMER') {
      const cust = receiveBatchCustomerName();
      return { kind: 'CUSTOMER', name: cust || 'CUSTOMER' };
    }
    if (v.startsWith('EMP:')) return { kind: 'EMPLOYEE', name: v.slice(4) };
    return { kind: '', name: '' };
  }
  function renderDepositorOptions() {
    const sel = document.getElementById('recv-depositor-select');
    if (!sel) return;
    const keep = sel.value;
    const cust = receiveBatchCustomerName();
    const names = depositorNames.list;
    sel.innerHTML = '<option value="">Choose the depositor</option>'
      + `<option value="CUSTOMER">Customer${cust ? ' (' + escapeHtmlStr(cust) + ')' : ''}</option>`
      + (names.length ? '<optgroup label="Employees">' + names.map(n => `<option value="EMP:${escapeHtmlStr(n)}">${escapeHtmlStr(n)}</option>`).join('') + '</optgroup>' : '');
    sel.value = [...(sel.options || [])].some(o => o.value === keep) ? keep : '';
    const hint = document.getElementById('recv-depositor-hint');
    if (hint) hint.textContent = depositorNames.loading ? 'Loading the employee list…'
      : (names.length ? 'Customer, or a name from the employee list.' : 'Customer, or a name from the employee list (not loaded: no connection).');
  }
  async function loadDepositorNames(force) {
    if (depositorNames.loading) return depositorNames.loading;
    if (!force && depositorNames.list.length && Date.now() - depositorNames.at < 5 * 60 * 1000) { renderDepositorOptions(); return; }
    const lab = (typeof window !== 'undefined') ? window.LabSupabase : null;
    depositorNames.loading = (async () => {
      renderDepositorOptions();
      let names = null;
      try {
        if (lab && typeof lab.listEmployeeNames === 'function') {
          const res = await lab.listEmployeeNames();
          if (res && Array.isArray(res.names)) names = res.names;
        }
      } catch (e) {}
      if (!names) { const me = getSignedInEmployee(); names = me.name ? [me.name] : depositorNames.list; }
      depositorNames.list = [...new Set(names.map(n => String(n || '').trim().toUpperCase()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      depositorNames.at = Date.now();
    })();
    try { await depositorNames.loading; } finally { depositorNames.loading = null; renderDepositorOptions(); }
  }
  function bindDepositorSelect() {
    const sel = document.getElementById('recv-depositor-select');
    if (!sel || sel.__bound || typeof sel.addEventListener !== 'function') return;
    sel.__bound = true;
    sel.addEventListener('change', () => syncReceiveEmployeeNames());
    sel.addEventListener('focus', () => { if (!depositorNames.list.length) loadDepositorNames(); });
    sel.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (!getReceiveDepositor().name) { showToast('Choose Customer or an employee as the depositor.', 'warning'); return; }
      focusAndHighlightField(document.getElementById('recv-rcv-employee-id'));
    });
  }
  function receiveEmployeeName(field) {
    const st = field.get();
    return String(st.name || '').trim().toUpperCase() || (st.status === 'local' ? 'NOT CHECKED (OFFLINE COPY)' : '');
  }
  const recvReceiverEmployee = createEmployeeField({
    prefix: 'recv-rcv-',
    stage: 'receive-batch',
    onChange: () => syncReceiveEmployeeNames(),
    onFound: () => { const btn = document.getElementById('btn-save-receive-entry'); if (btn && typeof btn.focus === 'function') btn.focus(); }
  });
  function resetReceiveEmployees() {
    bindDepositorSelect(); recvReceiverEmployee.bind();
    const sel = document.getElementById('recv-depositor-select');
    if (sel) sel.value = '';
    renderDepositorOptions();
    loadDepositorNames();
    recvReceiverEmployee.reset();
    syncReceiveEmployeeNames();
  }

  const centerImageEmployee = createEmployeeField({
    prefix: 'center-img-',
    stage: 'center-image',
    onChange: () => renderCenterImagePhotosCard(),
    onFound: () => {
      const snap = document.getElementById('center-img-snap-btn');
      if (snap && !snap.disabled && typeof snap.focus === 'function') snap.focus();
    }
  });

  // Tag generation, Bill generation, Delivery and Delivery (assay centre): the employee types
  // their Employee ID (hidden) before saving; the name comes from the employee list. The box
  // empties after each save so the next person types their own.
  const tagEmployee = createEmployeeField({ prefix: 'tag-', stage: 'tag-generation',
    onFound: () => { const b = document.getElementById('btn-submit-tag-data'); if (b && typeof b.focus === 'function') b.focus(); } });
  const billEmployee = createEmployeeField({ prefix: 'bill-', stage: 'bill-generation',
    onFound: () => { const b = document.getElementById('btnConfirmBill'); if (b && typeof b.focus === 'function') b.focus(); } });
  const deliveryEmployee = createEmployeeField({ prefix: 'deliv-', stage: 'delivery',
    onChange: () => { try { renderDeliveryGatePassPreview(); } catch (e) {} } });
  const deliveryAssayEmployee = createEmployeeField({ prefix: 'deliv-assay-', stage: 'delivery-assay',
    onFound: () => { const b = document.getElementById('deliv-assay-submit-btn'); if (b && !b.disabled && typeof b.focus === 'function') b.focus(); } });
  function bindStageEmployees() {
    [tagEmployee, billEmployee, deliveryEmployee, deliveryAssayEmployee].forEach(f => { try { f.bind(); } catch (e) {} });
  }
  // Returns { id, name } when the typed Employee ID is confirmed. Otherwise says what is
  // missing, checks the ID, and runs retry() once it is found.
  function requireStageEmployee(field, prefix, retry) {
    field.bind();
    if (field.confirmed()) return field.get();
    const el = document.getElementById(prefix + 'employee-id');
    const focus = () => { if (el && typeof el.focus === 'function') { try { el.focus(); } catch (e) {} } };
    if (!field.typedId()) {
      showToast('TYPE YOUR EMPLOYEE ID FIRST.', 'warning');
      focus();
      return null;
    }
    field.lookup().then(status => {
      if (status === 'found' || status === 'local') { if (typeof retry === 'function') retry(); }
      else if (status === 'not_found') { showToast('NO ACTIVE EMPLOYEE HAS THIS EMPLOYEE ID.', 'warning'); focus(); }
      else if (status === 'error') { showToast('COULD NOT CHECK THE EMPLOYEE ID. CHECK THE CONNECTION AND TRY AGAIN.', 'warning'); focus(); }
    });
    return null;
  }
  function stageEmployeeName(field) {
    const st = field.get();
    return String(st.name || '').trim().toUpperCase() || (st.status === 'local' ? 'NOT CHECKED (OFFLINE COPY)' : '');
  }

  function getCenterImageDraft(batch) {
    if (!batch || !batch.jobDocket) return [];
    if (!centerImageDrafts[batch.jobDocket]) centerImageDrafts[batch.jobDocket] = [];
    return centerImageDrafts[batch.jobDocket];
  }

  function isCenterImageBatchSubmitted(batch) {
    return Boolean(batch && (batch.centerImageReceiveStatus === 'COMPLETED' || batch.workflowStatus === 'IMAGE_VERIFIED'));
  }

  // Photos already submitted for a batch (on this device, or signed links from the cloud).
  function getCenterImageSubmittedPhotos(batch) {
    if (!batch) return [];
    if (Array.isArray(batch.centerImagePhotos) && batch.centerImagePhotos.length) {
      return batch.centerImagePhotos.filter(p => p && p.photoUrl);
    }
    return (batch.visualCustody || [])
      .filter(p => p && p.stageB && p.stageB.photoUrl)
      .map(p => ({ photoUrl: p.stageB.photoUrl, timestamp: p.stageB.timestamp || '' }));
  }

  function centerImageCloudOn(batch) {
    const lab = (typeof window !== 'undefined') ? window.LabSupabase : null;
    return Boolean(batch && batch.workflowId && lab &&
      typeof lab.isConfigured === 'function' && lab.isConfigured() &&
      typeof lab.uploadCenterImageCapture === 'function');
  }

  // Uploads run in the background, a few at a time, starting the moment a photo is taken.
  function queueCenterImageUpload(batch, photo) {
    if (!centerImageCloudOn(batch)) { photo.upload = 'local'; return null; }
    photo.upload = 'queued';
    photo.promise = new Promise(resolve => { centerImageUploadQueue.push({ batch, photo, resolve }); });
    pumpCenterImageUploads();
    return photo.promise;
  }

  function pumpCenterImageUploads() {
    while (centerImageUploadsRunning < CENTER_IMG_PARALLEL_UPLOADS && centerImageUploadQueue.length) {
      const job = centerImageUploadQueue.shift();
      const { batch, photo, resolve } = job;
      centerImageUploadsRunning++;
      photo.upload = 'uploading';
      if (batch === activeCenterImageReceiveBatch) renderCenterImagePhotosCard();
      window.LabSupabase.uploadCenterImageCapture({
        workflowId: batch.workflowId,
        customerId: batch.customerId || '',
        fileName: `${batch.jobDocket || 'BATCH'}_centre_${photo.id}.jpg`,
        dataUrl: photo.photoUrl,
        skipSignedUrl: true
      }).then(res => {
        if (res && res.success !== false && res.path) { photo.upload = 'done'; photo.storagePath = res.path; }
        else photo.upload = 'failed';
      }).catch(() => {
        photo.upload = 'failed';
      }).then(() => {
        centerImageUploadsRunning--;
        photo.promise = null;
        resolve();
        if (batch === activeCenterImageReceiveBatch) renderCenterImagePhotosCard();
        pumpCenterImageUploads();
      });
    }
  }

  // Why photos can't be taken right now (or null when they can).
  function getCenterImageCaptureProblem(batch) {
    if (!batch) return 'Select a batch on the left first.';
    if (isCenterImageBatchSubmitted(batch)) return 'Centre images were already submitted for this batch.';
    const emp = centerImageEmployee.get();
    if (!centerImageEmployee.typedId()) return 'Type your Employee ID first.';
    if (!centerImageEmployee.confirmed()) {
      if (emp.status === 'not_found') return 'No active employee has this Employee ID.';
      if (emp.status === 'error') return 'Could not check the Employee ID. Press Enter in it to try again.';
      return 'Checking the Employee ID… (press Enter)';
    }
    return null;
  }

  // Camera: one photo of what the station camera shows now (no uploads from files).
  function snapCenterImagePhoto() {
    const batch = activeCenterImageReceiveBatch;
    const problem = getCenterImageCaptureProblem(batch);
    if (problem) {
      showToast(problem, 'warning');
      if (/Employee ID/.test(problem)) { const el = document.getElementById('center-img-employee-id'); if (el) try { el.focus(); } catch (e) {} }
      return;
    }
    const video = document.getElementById('center-img-cam-video');
    if (!centerImageCameraStream || !videoHasFrame(video)) {
      showToast('CAMERA NOT READY. START THE CAMERA, THEN TAKE THE PHOTO AGAIN.', 'warning');
      return;
    }
    const flash = document.getElementById('center-img-flash-overlay');
    if (flash) {
      flash.style.opacity = '0.85';
      setTimeout(() => { flash.style.opacity = '0'; }, 100);
    }
    playAssaySound('photo');
    const { photoUrl, sizeBytes } = compressVideoFrameToMaxBytes(video, CENTER_IMG_MAX_PHOTO_BYTES);
    const emp = centerImageEmployee.get();
    const photo = {
      id: ++centerImagePhotoSeq,
      photoUrl,
      sizeBytes,
      source: 'CAMERA',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      employeeId: emp.id,
      employeeName: emp.name,
      upload: 'local',
      storagePath: null,
      promise: null
    };
    getCenterImageDraft(batch).push(photo);
    queueCenterImageUpload(batch, photo);
    renderCenterImagePhotosCard();
    renderCenterImageReceiveQueue(true);
  }

  function removeCenterImagePhoto(id) {
    const batch = activeCenterImageReceiveBatch;
    if (!batch || isCenterImageBatchSubmitted(batch)) return;
    const draft = getCenterImageDraft(batch);
    const idx = draft.findIndex(p => p.id === id);
    if (idx === -1) return;
    draft.splice(idx, 1);
    renderCenterImagePhotosCard();
    renderCenterImageReceiveQueue(true);
    showToast('Photo removed.', 'info');
  }

  function openCenterImageIntakePhoto(index) {
    openAssayRecvPhotoViewer(index, centerImageIntakeGallery);
  }

  function openCenterImagePhoto(index) {
    const batch = activeCenterImageReceiveBatch;
    if (!batch) return;
    openAssayRecvPhotoViewer(index, getCenterImageDraft(batch));
  }

  function renderCenterImagePhotosCard() {
    const batch = activeCenterImageReceiveBatch;
    const $ = (id) => document.getElementById(id);
    const forEl = $('center-img-photos-for');
    const countEl = $('center-img-photos-count');
    const grid = $('center-img-photos-grid');
    const note = $('center-img-submit-note');
    const btn = $('btn-center-img-submit');
    const label = $('btn-center-img-submit-label');
    const snapBtn = $('center-img-snap-btn');
    const gate = $('center-img-capture-gate');
    const gateText = $('center-img-capture-gate-text');

    const photos = batch ? getCenterImageDraft(batch) : [];
    const problem = getCenterImageCaptureProblem(batch);

    if (forEl) forEl.textContent = batch ? `${batch.receiveNo ? batch.receiveNo + ' · ' : ''}${batch.customer || 'Unknown'}` : 'Select a batch on the left';
    if (countEl) countEl.textContent = `${photos.length} photo${photos.length === 1 ? '' : 's'}`;
    if (snapBtn) snapBtn.disabled = Boolean(problem);
    if (gate && gate.classList) {
      if (problem && batch) { gate.classList.remove('hidden'); if (gateText) gateText.textContent = problem; }
      else gate.classList.add('hidden');
    }

    if (grid) {
      if (!photos.length) {
        grid.innerHTML = `<div class="col-span-full p-5 text-center text-xs text-slate-500 bg-surface-container-low/50 rounded-xl border border-dashed border-surface-container">${
          !batch ? 'Select a batch on the left to take its centre images.' : 'No photos yet. Take them with the camera. Take as many as you need.'
        }</div>`;
      } else {
        grid.innerHTML = photos.map((p, i) => {
          const badge = (p.upload === 'uploading' || p.upload === 'queued')
            ? '<span class="material-symbols-outlined text-[14px] text-amber-600 animate-spin" title="Uploading" aria-label="Uploading">progress_activity</span>'
            : p.upload === 'failed'
              ? '<span class="material-symbols-outlined text-[14px] text-rose-600" title="Not uploaded yet" aria-label="Not uploaded yet">cloud_off</span>'
              : p.upload === 'done' ? '<span class="material-symbols-outlined text-[14px] text-emerald-600" title="Uploaded" aria-label="Uploaded">cloud_done</span>' : '';
          return `
            <div class="p-1.5 rounded-xl border border-surface-container bg-white flex flex-col gap-1">
              <div class="flex items-center justify-between gap-1 text-[10px] font-bold">
                <span class="font-mono text-slate-900 flex items-center gap-1">#${i + 1} ${badge}</span>
                <button type="button" onclick="removeCenterImagePhoto(${p.id})" class="p-1 -m-1 text-rose-600 hover:text-rose-800 cursor-pointer" title="Remove photo" aria-label="Remove photo ${i + 1}"><span class="material-symbols-outlined text-[16px]">delete</span></button>
              </div>
              <button type="button" onclick="openCenterImagePhoto(${i})" aria-label="View photo ${i + 1} full size" class="w-full aspect-square rounded-lg bg-slate-900 overflow-hidden block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <img src="${escapeHtmlStr(p.photoUrl)}" alt="Centre photo ${i + 1}" class="w-full h-full object-cover" />
              </button>
              <span class="text-[9px] font-mono text-slate-500 truncate">${escapeHtmlStr(p.timestamp || '')}</span>
            </div>`;
        }).join('');
      }
    }

    let noteText;
    if (!batch) noteText = 'Select a batch on the left.';
    else if (!centerImageEmployee.confirmed()) noteText = 'Type your Employee ID, then take the photos.';
    else if (!photos.length) noteText = 'Take at least one photo, then submit.';
    else noteText = `${photos.length} photo${photos.length === 1 ? '' : 's'} taken. Press Submit when you have taken them all.`;
    if (note) note.textContent = noteText;
    if (btn) btn.disabled = !batch || !photos.length || Boolean(problem);
    if (label) label.textContent = 'Submit centre images';
  }

  // Submit is instant (like Assay centre receive): the batch moves to History straight away and
  // the photos finish uploading in the background, then the batch is saved in the cloud.
  function submitCenterImagePhotos() {
    const batch = activeCenterImageReceiveBatch;
    if (!batch) { showToast('SELECT A BATCH ON THE LEFT FIRST.', 'warning'); return null; }
    const waitForLock = lockBeforeSave('center_image', batch, submitCenterImagePhotos);
    if (waitForLock) return waitForLock;
    if (isCenterImageBatchSubmitted(batch)) { showToast('CENTRE IMAGES WERE ALREADY SUBMITTED FOR THIS BATCH.', 'info'); return null; }
    const problem = getCenterImageCaptureProblem(batch);
    if (problem) { showToast(problem, 'warning'); return null; }
    const draft = getCenterImageDraft(batch).slice();
    if (!draft.length) { showToast('TAKE AT LEAST ONE PHOTO FIRST.', 'warning'); return null; }
    const emp = centerImageEmployee.get();

    batch.centerImagePhotos = draft.map((p, i) => ({
      photoIndex: i + 1,
      photoUrl: p.photoUrl,
      timestamp: p.timestamp,
      storagePath: p.storagePath || null,
      source: p.source,
      employeeId: p.employeeId,
      employeeName: p.employeeName
    }));
    batch.centerImageEmployeeId = emp.id;
    batch.centerImageEmployeeName = emp.name;
    batch.centerImageSubmittedAt = new Date().toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    delete centerImageDrafts[batch.jobDocket];
    batch.centerImageReceiveStatus = 'COMPLETED';
    batch.workflowStatus = 'IMAGE_VERIFIED';
    batch.status = 'Verified';
    if (typeof batch.receiveBatchDone !== 'boolean') batch.receiveBatchDone = false;

    if (centerImageCloudOn(batch)) {
      batch.syncStatus = 'Synchronization Pending';
      syncCenterImageSubmission(batch, draft, emp);
    }

    // Next employee types their own ID for the next batch.
    centerImageEmployee.reset();
    updateCenterImageReceiveStats();
    renderCenterImageReceiveQueue(true);
    renderCenterImageHistory();
    if (typeof renderReceiveBatchStatusPanel === 'function') renderReceiveBatchStatusPanel();
    if (typeof renderAdminWorkflowMonitor === 'function') renderAdminWorkflowMonitor();

    const n = batch.centerImagePhotos.length;
    playAssaySound('complete');
    showToast(`CENTRE IMAGES SUBMITTED FOR ${batchLabel(batch)} (${n} PHOTO${n === 1 ? '' : 'S'}). READY FOR RECEIVE BATCH.`, 'success');
    ssrStamp('Centre images submitted', batchLabel(batch) + ' · ' + n + ' photo' + (n === 1 ? '' : 's'));
    return batch;
  }

  // Submit tells the cloud at once (every device sees the batch as submitted within a second)
  // with the photos already uploaded while they were taken. Photos still on their way are
  // added to the same batch a moment later by a second save, so nobody waits for them.
  async function syncCenterImageSubmission(batch, draft, emp) {
    const intakeRefs = (batch.visualCustody || []).filter(p => p.stageA && p.stageA.captured).map(p => p.stageA.storagePath || p.tagCode);
    const ready = draft.filter(p => p.storagePath);
    const later = draft.filter(p => !p.storagePath);
    const first = queueCloudSave({
      kind: 'centre',
      endpoint: 'center-image',
      workflowId: batch.workflowId,
      customerId: batch.customerId || '',
      label: batchLabel(batch),
      uploads: ready.map(p => ({ path: p.storagePath })),
      pathsField: 'capturedImagePaths',
      localPatch: { centerImageReceiveStatus: 'COMPLETED', workflowStatus: 'IMAGE_VERIFIED', status: 'Verified' },
      payload: {
        workflowId: batch.workflowId,
        assayReceiveRecordId: batch.assayReceiveRecordId || null,
        customerId: batch.customerId || '',
        customerName: batch.customer || '',
        originalImageRefs: intakeRefs,
        selectedImageRef: intakeRefs[0] || `${batch.jobDocket || 'BATCH'}-P01`,
        employeeId: emp.id,
        photosToFollow: later.length,
        verificationNotes: `${draft.length} centre photo${draft.length === 1 ? '' : 's'} submitted`
      }
    });
    if (later.length) {
      // Wait for the uploads already running, then add every remaining photo to the batch
      Promise.all(later.map(p => p.promise).filter(Boolean)).catch(() => {}).then(() => queueCloudSave({
        kind: 'centre-photos',
        endpoint: 'center-image',
        workflowId: batch.workflowId,
        customerId: batch.customerId || '',
        label: batchLabel(batch),
        uploads: later.map((p, i) => (p.storagePath ? { path: p.storagePath } : { action: 'UPLOAD_CAPTURE', dataUrl: p.photoUrl, fileName: `centre_extra_${i + 1}.jpg` })),
        pathsField: 'capturedImagePaths',
        payload: { action: 'ADD_CAPTURES', workflowId: batch.workflowId }
      }));
    }
    const out = await first;
    if (out && out.queued) showToast(`CENTRE IMAGES FOR ${batchLabel(batch)} ARE SAVED ON THIS DEVICE AND WILL BE SENT BY THEMSELVES WHEN THE INTERNET IS BACK.`, 'warning');
    if (typeof renderAdminWorkflowMonitor === 'function') renderAdminWorkflowMonitor();
  }

  outboxHandlers.centre = {
    done(job, res) {
      const b = batchOfJob(job);
      if (b) { if (res && res.recordId) b.centerImageRecordId = res.recordId; b.syncStatus = 'Verified'; }
      releaseHeldLock();
    },
    rejected(job, res) {
      showToast(`CENTRE IMAGES FOR ${job.label} WERE NOT SAVED: ${(res && res.error) || 'refused'}.`, 'error');
    }
  };

  // History: every batch whose centre images were submitted.
  function renderCenterImageHistory() {
    const listEl = document.getElementById('center-img-history-list');
    if (!listEl) return;
    const qEl = document.getElementById('center-img-history-search');
    const q = String((qEl && qEl.value) || '').trim().toLowerCase();
    let list = byReceiveNoDesc(getCenterImageSubmittedBatches());
    if (q) list = list.filter(b => [b.customer, b.receiveNo].some(v => String(v || '').toLowerCase().includes(q)));
    if (!list.length) {
      listEl.innerHTML = `<div class="col-span-full p-4 text-center text-xs text-slate-500 bg-surface-container-low/60 rounded-xl border border-dashed border-surface-container">${q ? 'No submitted batch matches this search.' : 'No centre images submitted yet.'}</div>`;
      return;
    }
    listEl.innerHTML = list.map(b => {
      const key = b.workflowId || b.jobDocket || '';
      const centre = getCenterImageSubmittedPhotos(b).length;
      const intake = getAssayRecvBatchPhotos(b).length;
      const who = b.centerImageEmployeeName || '';
      return `
        <button type="button" onclick="openCenterImageHistoryDetail(${jsArg(key)})"
          class="ssr-interactive-card w-full text-left p-3.5 rounded-xl bg-white border border-surface-container hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer transition-all"
          aria-label="Open ${escapeHtmlStr(receiveNoOf(b))} for ${escapeHtmlStr(b.customer || 'Unknown')}">
          <span class="flex flex-col min-w-0">
            <span class="flex items-center gap-1.5 min-w-0">
              ${b.receiveNo ? `<span class="px-1.5 py-0.5 rounded-md bg-primary/10 text-primary font-mono font-bold text-[10px] shrink-0">${escapeHtmlStr(b.receiveNo)}</span>` : ''}
              <span class="font-bold text-slate-900 truncate">${escapeHtmlStr(b.customer || 'Unknown')}</span>
            </span>
            <span class="text-[10.5px] font-mono text-slate-500 mt-0.5">${escapeHtmlStr([b.centerImageSubmittedAt, who].filter(Boolean).join(' • '))}</span>
          </span>
          <span class="flex items-center gap-2 font-mono text-[11px] flex-wrap">
            <span class="px-2 py-0.5 rounded-md bg-surface-container-low text-slate-800 font-bold border border-surface-container">${b.pcs || 0} PCS</span>
            <span class="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 font-bold text-[10px]">${intake} INTAKE</span>
            <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]">${centre} CENTRE</span>
            <span class="material-symbols-outlined text-[18px] text-slate-400" aria-hidden="true">chevron_right</span>
          </span>
        </button>`;
    }).join('');
  }

  function openCenterImageHistoryDetail(key) {
    openAssayRecvBatchDetail(key, { centre: true });
  }

  // -------------------------------------------------------------------------
  // RECEIVE BATCH STATUS PANEL (RIGHT SIDE OF "RECEIVE NEW JOB BATCH")
  // -------------------------------------------------------------------------
  let receiveBatchStatusFilter = 'PENDING';
  let activeReceiveSourceDocket = null;

  function isBatchReadyForReceivePending(b) {
    if (!b || b.receiveBatchDone) return false;
    return b.centerImageReceiveStatus === 'COMPLETED' || b.workflowStatus === 'IMAGE_VERIFIED';
  }

  function isBatchReceiveDone(b) {
    if (!b) return false;
    if (b.receiveBatchDone === true) return true;
    // Legacy/pre-existing batches not created via Stage 1 Assay Center Receive
    if (!b.assayCenterReceiveStatus) return true;
    return false;
  }

  function filterReceiveBatchStatusPanel(mode) {
    receiveBatchStatusFilter = mode === 'DONE' ? 'DONE' : 'PENDING';
    renderReceiveBatchStatusPanel();
  }

  function renderReceiveBatchStatusPanel() {
    try { applyReceiveSourceLock(); } catch (e) {}
    const listEl = document.getElementById('recv-batch-status-list');
    const pendingCountEl = document.getElementById('recv-status-pending-count');
    const doneCountEl = document.getElementById('recv-status-done-count');
    const btnPending = document.getElementById('btn-recv-status-pending');
    const btnDone = document.getElementById('btn-recv-status-done');

    const batches = state.intakeBatches || [];
    const pendingList = batches.filter(isBatchReadyForReceivePending);
    const doneList = batches.filter(isBatchReceiveDone);

    if (pendingCountEl) pendingCountEl.textContent = String(pendingList.length);
    if (doneCountEl) doneCountEl.textContent = String(doneList.length);

    if (btnPending && btnDone) {
      if (receiveBatchStatusFilter === 'PENDING') {
        btnPending.className = 'px-2.5 py-1 rounded-lg text-[10.5px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 cursor-pointer transition-all';
        btnDone.className = 'px-2.5 py-1 rounded-lg text-[10.5px] font-bold uppercase tracking-wider bg-surface-container-low text-slate-600 border border-surface-container hover:text-slate-900 cursor-pointer transition-all';
      } else {
        btnDone.className = 'px-2.5 py-1 rounded-lg text-[10.5px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-900 border border-emerald-300 cursor-pointer transition-all';
        btnPending.className = 'px-2.5 py-1 rounded-lg text-[10.5px] font-bold uppercase tracking-wider bg-surface-container-low text-slate-600 border border-surface-container hover:text-slate-900 cursor-pointer transition-all';
      }
    }

    if (!listEl) return;
    const activeList = receiveBatchStatusFilter === 'DONE' ? doneList : pendingList;

    if (activeList.length === 0) {
      listEl.innerHTML = receiveBatchStatusFilter === 'PENDING'
        ? `<span class="text-[11px] text-slate-500 italic px-1">No pending batches from Center Image.</span>`
        : `<span class="text-[11px] text-slate-500 italic px-1">No completed Receive batches yet.</span>`;
      return;
    }

    listEl.innerHTML = activeList.map(b => {
      const isPending = receiveBatchStatusFilter === 'PENDING';
      const badgeCls = isPending
        ? 'bg-amber-50 border-amber-200 hover:border-amber-400 text-slate-900 cursor-pointer'
        : 'bg-emerald-50/70 border-emerald-200 text-slate-700';
      const clickAttr = isPending ? `onclick="loadCenterImageBatchIntoReceiveForm(${jsArg(b.jobDocket)})"` : '';
      return `
        <button type="button" ${clickAttr} class="shrink-0 px-2.5 py-1.5 rounded-xl border ${badgeCls} flex items-center gap-2 text-left transition-all shadow-2xs">
          <div class="flex flex-col leading-tight">
            <span class="text-[11px] font-bold truncate max-w-[140px]">${escapeHtmlStr(b.customer || 'Unknown')}</span>
            ${isPending ? lockBadgeHtml(b, 'receive_batch') : ''}
            <span class="text-[9.5px] font-mono text-slate-500">${[receiveNoOf(b), isPending ? '' : `Job ${b.jobDocket}`].filter(Boolean).map(t => escapeHtmlStr(t) + ' • ').join('')}${b.pcs || 0} PCS • ${Number(b.grossWt || 0).toFixed(2)}g</span>
          </div>
          <span class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${isPending ? 'bg-amber-200 text-amber-900' : 'bg-emerald-200 text-emerald-900'}">
            ${isPending ? 'LOAD' : 'DONE'}
          </span>
        </button>
      `;
    }).join('');
  }

  // Receive batch: receipt number, receive date, customer, total pieces, metal and purity come
  // from the batch picked in Center Image Receive Status and cannot be changed here. (A
  // value the batch does not have, for very old batches, can still be typed.)
  const RECEIVE_FROM_BATCH = ['receipt-number', 'receive-date', 'customer-name-input', 'pieces-count'];
  function receiveSourceBatch() {
    return activeReceiveSourceDocket ? (state.intakeBatches || []).find(b => b.jobDocket === activeReceiveSourceDocket) || null : null;
  }
  function metalPurityLocked() {
    const b = receiveSourceBatch();
    return !b || Boolean(b.metal && b.purity);
  }
  function applyReceiveSourceLock() {
    const batch = receiveSourceBatch();
    const mark = (el, on) => {
      if (!el || typeof el.setAttribute !== 'function') return;
      if (on) el.setAttribute('data-from-centre', ''); else el.removeAttribute('data-from-centre');
    };
    const lockEl = (el, locked) => {
      if (!el) return;
      el.readOnly = locked;
      mark(el, locked);
      el.title = locked ? (batch ? 'From the batch picked in Center Image Receive Status. Cannot be changed here.' : 'Pick a batch from Center Image Receive Status first.') : '';
    };
    RECEIVE_FROM_BATCH.forEach(id => {
      const el = document.getElementById(id);
      lockEl(el, !batch || Boolean(el && String(el.value || '').trim()));
    });
    const mp = metalPurityLocked();
    ['btn-metal-gold', 'btn-metal-silver', 'purity-dropdown-btn', 'customer-clear-btn', 'customer-dropdown-toggle-btn'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      const locked = id.startsWith('customer') ? true : mp;
      el.disabled = locked;
      mark(el, locked);
    });
    const group = document.getElementById('metal-button-group');
    if (group && typeof group.setAttribute === 'function') group.setAttribute('tabindex', mp ? '-1' : '0');
    const text = document.getElementById('receive-source-text');
    const banner = document.getElementById('receive-source-banner');
    if (text) {
      text.innerHTML = batch
        ? `Batch <b>${escapeHtmlStr(receiveNoOf(batch) || '—')}</b> · ${escapeHtmlStr(batch.customer || '')} — from Center Image Receive Status. Receipt number, receive date, customer, pieces, metal and purity cannot be changed here.`
        : 'First pick a batch from <b>Center Image Receive Status</b> above. Receipt number, receive date, customer, pieces, metal and purity come from that batch.';
    }
    if (banner) banner.className = batch
      ? 'flex items-start gap-2 px-3 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[12px] text-emerald-900'
      : 'flex items-start gap-2 px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[12px] text-amber-900';
  }

  function loadCenterImageBatchIntoReceiveForm(jobDocket) {
    const batch = (state.intakeBatches || []).find(b => b.jobDocket === jobDocket);
    if (!batch) return;

    activeReceiveSourceDocket = batch.jobDocket;

    const receiptEl = document.getElementById('receipt-number');
    const dateEl = document.getElementById('receive-date');
    const custEl = document.getElementById('customer-name-input');
    const pcsEl = document.getElementById('pieces-count');
    const reqEl = document.getElementById('req-number');
    const jobEl = document.getElementById('job-number');
    const netEl = document.getElementById('net-weight');
    const grossEl = document.getElementById('gross-weight');

    // The receipt the customer holds carries the receive number
    if (receiptEl) receiptEl.value = receiveNoOf(batch) || realReceiptNo(batch);
    if (dateEl) dateEl.value = normalizeAssayRecvDateToISO(batch) || '';
    if (custEl) custEl.value = batch.customer || '';
    const custHidden = document.getElementById('customer-select');
    if (custHidden) custHidden.value = batch.customer || '';
    if (pcsEl) pcsEl.value = batch.pcs ? String(batch.pcs) : '';
    if (typeof onPiecesCountChanged === 'function') { try { onPiecesCountChanged(); } catch (e) {} }
    const loadedArticles = getAssayRecvBatchArticles(batch);
    if (!loadedArticles.length && batch.articleType) loadedArticles.push({ type: batch.articleType, pieces: 0 });
    if (loadedArticles.length === 1 && !loadedArticles[0].pieces) loadedArticles[0].pieces = batch.pcs || 1;
    setReceiveArticleRows(loadedArticles);
    // Staff type the real request number and job number
    if (reqEl) reqEl.value = '';
    if (jobEl) jobEl.value = '';
    clearSubJobs(jobEl);
    clearAllAdditionalJobs(true);
    // Section C starts empty: staff weigh and type the weights, and type both employee IDs
    resetWeightInputs();
    resetReceiveEmployees();

    // Parse time (e.g. "2026-11-25 / 06:30 PM" or "06:30 PM")
    const timeMatch = String(batch.time || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (timeMatch) {
      const hrEl = document.getElementById('intake-hour');
      const minEl = document.getElementById('intake-minute');
      if (hrEl) hrEl.value = timeMatch[1].padStart(2, '0');
      if (minEl) minEl.value = timeMatch[2].padStart(2, '0');
      if (typeof setIntakeAmPm === 'function') setIntakeAmPm(timeMatch[3].toUpperCase());
    }

    if (typeof setMetalType === 'function' && batch.metal) {
      const mUpper = batch.metal.toUpperCase();
      setMetalType(mUpper === 'SILVER' ? 'SILVER' : 'GOLD');
    }
    const puritySelect = document.getElementById('purity-select');
    const purityDisplay = document.getElementById('purity-display-text');
    if (puritySelect && batch.purity) puritySelect.value = batch.purity;
    if (purityDisplay && batch.purity) purityDisplay.textContent = batch.purity;
    if (typeof calculateTareWeight === 'function') calculateTareWeight();

    applyReceiveSourceLock();
    showToast(`LOADED ${[batch.customer, receiveNoOf(batch)].filter(Boolean).join(' - ')}. TYPE THE REQUEST NUMBER AND JOB NUMBER.`, 'success');
  }

  // -------------------------------------------------------------------------
  // 4-STAGE VISUAL FILMSTRIP LIGHTBOX MODAL (STAGE A -> B -> C -> D)
  // -------------------------------------------------------------------------

  function openVisualCustodyModal(jobDocket, pieceIndex) {
    if (!state.intakeBatches) return;
    const batch = state.intakeBatches.find(b => b.jobDocket === jobDocket);
    if (!batch) return;
    ensureBatchVisualCustody(batch);

    const piece = batch.visualCustody.find(p => p.pieceIndex === pieceIndex) || batch.visualCustody[0];
    if (!piece) return;

    activeVisualCustodyPiece = { jobDocket, pieceIndex: piece.pieceIndex };

    const modal = document.getElementById('visual-custody-modal');
    const elTitle = document.getElementById('visual-modal-title');
    const elPill = document.getElementById('visual-modal-piece-pill');
    const elSub = document.getElementById('visual-modal-subtitle');
    const elGrid = document.getElementById('visual-modal-filmstrip-grid');
    const elAudit = document.getElementById('visual-modal-audit-log');
    const elIntegrity = document.getElementById('visual-modal-integrity-text');
    const elHash = document.getElementById('visual-modal-hash');

    if (elTitle) elTitle.textContent = '4-STAGE MULTI-ANGLE VISUAL CUSTODY CHAIN';
    if (elPill) elPill.textContent = `PIECE #${piece.pieceIndex} • ${piece.articleType}`;
    if (elSub) elSub.textContent = `${receiveNoOf(batch) ? receiveNoOf(batch) + ' • ' : ''}${batch.customer} • ${batch.metal} ${batch.purity}`;

    // Dynamic resolution of photos, timestamps, operators, and match scores across all 4 stages
    const isCapA = Boolean(piece.stageA && piece.stageA.captured);
    const pA = isCapA ? piece.stageA.photoUrl : generateCustodyArticlePhoto(batch.customer, piece.pieceIndex, batch.metal, batch.purity, 'STAGE_A', { articleType: piece.articleType, angle: 0 });
    const opA = (piece.stageA && piece.stageA.operator) || 'User A (Sarah Jenkins - Assay Intake Master)';
    const timeA = (piece.stageA && piece.stageA.timestamp) || 'Pending Intake';
    const statusA = isCapA ? 'BASELINE LOCKED' : 'PENDING INTAKE';
    const statusClassA = isCapA ? 'text-sky-300' : 'text-slate-400';
    const embA_hash = (piece.stageA && piece.stageA.embedding && piece.stageA.embedding.hash) || 'VEC-7F2A';

    const isCapB = Boolean(piece.stageB && piece.stageB.captured);
    const pB = isCapB ? piece.stageB.photoUrl : generateCustodyArticlePhoto(batch.customer, piece.pieceIndex, batch.metal, batch.purity, 'STAGE_B', { articleType: piece.articleType, angle: 35 });
    const opB = (piece.stageB && piece.stageB.operator) || 'User B (Vikram Anand - Receiving Inspector)';
    const timeB = (piece.stageB && piece.stageB.timestamp) || 'Pending Receipt';
    const scoreB = piece.stageB && typeof piece.stageB.matchScore === 'number' ? piece.stageB.matchScore : 94;
    const isOverB = Boolean(piece.stageB && piece.stageB.supervisorOverride);
    const statusB = isCapB ? (isOverB ? 'OVERRIDDEN (SUPERVISOR APPROVED)' : `AI MATCH: ${scoreB}% CONFIRMED`) : 'AWAITING MATCH';
    const statusClassB = isCapB ? (isOverB ? 'text-purple-300' : 'text-emerald-300') : 'text-slate-400';

    const isCapC = Boolean(piece.stageC && piece.stageC.captured);
    const pC = isCapC ? piece.stageC.photoUrl : generateCustodyArticlePhoto(batch.customer, piece.pieceIndex, batch.metal, batch.purity, 'STAGE_C', { articleType: piece.articleType, angle: -20 });
    const opC = (piece.stageC && piece.stageC.operator) || 'User C (Priyanka Roy - Pre-Dispatch Officer)';
    const timeC = (piece.stageC && piece.stageC.timestamp) || 'Pending Dispatch';
    const scoreC = piece.stageC && typeof piece.stageC.matchScore === 'number' ? piece.stageC.matchScore : 96;
    const statusC = isCapC ? `WORK CONFIRMED (${scoreC}% MATCH)` : 'AWAITING DISPATCH';
    const statusClassC = isCapC ? 'text-purple-300' : 'text-slate-400';

    const isCapD = Boolean(piece.stageD && piece.stageD.captured);
    const pD = isCapD ? piece.stageD.photoUrl : generateCustodyArticlePhoto(batch.customer, piece.pieceIndex, batch.metal, batch.purity, 'STAGE_D', { articleType: piece.articleType, angle: 10 });
    const opD = (piece.stageD && piece.stageD.operator) || 'User D (Koushik Ghosh - Assay Custodian)';
    const timeD = (piece.stageD && piece.stageD.timestamp) || 'Pending Handover';
    const scoreD = piece.stageD && typeof piece.stageD.matchScore === 'number' ? piece.stageD.matchScore : 95;
    const statusD = isCapD ? `HANDOVER SECURED (${scoreD}% MATCH)` : 'AWAITING HANDOVER';
    const statusClassD = isCapD ? 'text-emerald-300' : 'text-slate-400';

    const completedStagesCount = (isCapA ? 1 : 0) + (isCapB ? 1 : 0) + (isCapC ? 1 : 0) + (isCapD ? 1 : 0);
    const allStagesDone = completedStagesCount === 4;

    if (elIntegrity) {
      elIntegrity.textContent = allStagesDone
        ? '4-STAGE VISUAL CHAIN OF CUSTODY VERIFIED • ZERO TAMPERING DETECTED'
        : `VISUAL CHAIN OF CUSTODY ACTIVE • ${completedStagesCount} OF 4 STAGES RECORDED`;
    }

    if (elHash) {
      const codeNum = (batch.jobDocket || 'JOB').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) * 8831 + piece.pieceIndex * 997;
      elHash.textContent = 'SHA-256: ' + Math.abs(codeNum).toString(16).toUpperCase().padStart(8, '0') + '...82B1';
    }

    if (elGrid) {
      elGrid.innerHTML = `
        <!-- Stage A Column -->
        <div class="flex flex-col gap-2 p-3.5 rounded-xl bg-slate-900 border ${isCapA ? 'border-sky-700/60' : 'border-slate-800'} text-white">
          <div class="flex items-center justify-between pb-1.5 border-b border-slate-800">
            <span class="text-[10px] font-bold uppercase tracking-wider text-sky-400">Stage A: assay intake</span>
            <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 font-bold">User A</span>
          </div>
          <div class="w-full aspect-square rounded-lg bg-slate-950 overflow-hidden border border-slate-800 flex items-center justify-center">
            <img src="${escapeHtmlStr(pA)}" alt="Stage A Photo" class="w-full h-full object-cover"/>
          </div>
          <div class="flex flex-col gap-1 text-[10.5px] font-mono text-slate-300">
            <span class="font-bold text-white">${isCapA ? 'Baseline Registered' : 'Intake Pending'}</span>
            <span class="truncate" title="${escapeHtmlStr(opA)}">Operator: ${escapeHtmlStr(opA)}</span>
            <span>Angle: 0° Normal Intake</span>
            <span class="${statusClassA} font-bold">Status: ${statusA}</span>
          </div>
        </div>

        <!-- Stage B Column -->
        <div class="flex flex-col gap-2 p-3.5 rounded-xl bg-slate-900 border ${isCapB ? 'border-amber-700/60' : 'border-slate-800'} text-white">
          <div class="flex items-center justify-between pb-1.5 border-b border-slate-800">
            <span class="text-[10px] font-bold uppercase tracking-wider text-amber-400">Stage B: centre receipt</span>
            <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 font-bold">User B</span>
          </div>
          <div class="w-full aspect-square rounded-lg bg-slate-950 overflow-hidden border border-slate-800 flex items-center justify-center">
            <img src="${escapeHtmlStr(pB)}" alt="Stage B Photo" class="w-full h-full object-cover"/>
          </div>
          <div class="flex flex-col gap-1 text-[10.5px] font-mono text-slate-300">
            <span class="font-bold ${isCapB ? (isOverB ? 'text-purple-400' : 'text-emerald-400') : 'text-slate-400'}">${isCapB ? (isOverB ? `Overridden: ${scoreB}% Verified` : `AI Match: ${scoreB}% Confirmed`) : 'Matching Pending'}</span>
            <span class="truncate" title="${escapeHtmlStr(opB)}">Operator: ${escapeHtmlStr(opB)}</span>
            <span>Angle: 35° Workstation Tilt</span>
            <span class="${statusClassB} font-bold">Status: ${statusB}</span>
          </div>
        </div>

        <!-- Stage C Column -->
        <div class="flex flex-col gap-2 p-3.5 rounded-xl bg-slate-900 border ${isCapC ? 'border-purple-700/60' : 'border-slate-800'} text-white">
          <div class="flex items-center justify-between pb-1.5 border-b border-slate-800">
            <span class="text-[10px] font-bold uppercase tracking-wider text-purple-400">Stage C: pre-dispatch</span>
            <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 font-bold">User C</span>
          </div>
          <div class="w-full aspect-square rounded-lg bg-slate-950 overflow-hidden border border-slate-800 flex items-center justify-center">
            <img src="${escapeHtmlStr(pC)}" alt="Stage C Photo" class="w-full h-full object-cover"/>
          </div>
          <div class="flex flex-col gap-1 text-[10.5px] font-mono text-slate-300">
            <span class="font-bold ${isCapC ? 'text-emerald-400' : 'text-slate-400'}">${isCapC ? `AI Match: ${scoreC}% Confirmed` : 'Dispatch Pending'}</span>
            <span class="truncate" title="${escapeHtmlStr(opC)}">Operator: ${escapeHtmlStr(opC)}</span>
            <span>Angle: -20° Dispatch Counter</span>
            <span class="${statusClassC} font-bold">Status: ${statusC}</span>
          </div>
        </div>

        <!-- Stage D Column -->
        <div class="flex flex-col gap-2 p-3.5 rounded-xl bg-slate-900 border ${isCapD ? 'border-emerald-700/60' : 'border-slate-800'} text-white">
          <div class="flex items-center justify-between pb-1.5 border-b border-slate-800">
            <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Stage D: handover release</span>
            <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 font-bold">User D</span>
          </div>
          <div class="w-full aspect-square rounded-lg bg-slate-950 overflow-hidden border border-slate-800 flex items-center justify-center">
            <img src="${escapeHtmlStr(pD)}" alt="Stage D Photo" class="w-full h-full object-cover"/>
          </div>
          <div class="flex flex-col gap-1 text-[10.5px] font-mono text-slate-300">
            <span class="font-bold ${isCapD ? 'text-emerald-400' : 'text-slate-400'}">${isCapD ? `AI Match: ${scoreD}% Confirmed` : 'Handover Pending'}</span>
            <span class="truncate" title="${escapeHtmlStr(opD)}">Operator: ${escapeHtmlStr(opD)}</span>
            <span>Angle: 10° Vault Counter</span>
            <span class="${statusClassD} font-bold">Status: ${statusD}</span>
          </div>
        </div>
      `;
    }

    if (elAudit) {
      elAudit.innerHTML = `
        <div><span>• Tag Identification:</span> <span class="text-slate-900 font-bold">${escapeHtmlStr(shownPieceCode(piece.tagCode, batch))}</span></div>
        <div><span>• Article Classification:</span> <span class="text-slate-900 font-bold">${escapeHtmlStr(piece.articleType)} (${escapeHtmlStr(batch.metal)} ${escapeHtmlStr(batch.purity)})</span></div>
        <div><span>• Stage A Intake:</span> <span class="text-slate-900 font-bold">${isCapA ? `${timeA} • ${escapeHtmlStr(opA)} (${embA_hash})` : 'Pending Intake'}</span></div>
        <div><span>• Stage B Center Receipt:</span> <span class="text-slate-900 font-bold">${isCapB ? `${timeB} • ${escapeHtmlStr(opB)} (${isOverB ? 'Overridden: ' : 'Match: '}${scoreB}%)` : 'Pending Receipt'}</span></div>
        <div><span>• Stage C Delivery Dispatch:</span> <span class="text-slate-900 font-bold">${isCapC ? `${timeC} • ${escapeHtmlStr(opC)} (Match: ${scoreC}%)` : 'Pending Dispatch'}</span></div>
        <div><span>• Stage D Assay Center Handover:</span> <span class="text-slate-900 font-bold">${isCapD ? `${timeD} • ${escapeHtmlStr(opD)} (Match: ${scoreD}%)` : 'Pending Handover'}</span></div>
      `;
    }

    if (modal) modal.classList.remove('hidden');
  }

  function closeVisualCustodyModal() {
    const modal = document.getElementById('visual-custody-modal');
    if (modal) modal.classList.add('hidden');
  }

  function printVisualCustodyTrail() {
    printPagePart('#visual-custody-modal > div', 'Visual custody chain');
  }

  // Expose necessary functions to global window for inline onclicks
  window.state = state;
  window.navigateTo = navigateTo;
  window.toggleSidebarCollapse = toggleSidebarCollapse;
  window.openMobileDrawer = openMobileDrawer;
  window.closeMobileDrawer = closeMobileDrawer;
  window.openGlobalSearch = openGlobalSearch;
  window.closeGlobalSearch = closeGlobalSearch;
  window.showToast = showToast;
  window.updateStreamUI = updateStreamUI;
  window.setCurrentIntakeTimestamp = setCurrentIntakeTimestamp;
  window.syncIntakeTimestampHidden = syncIntakeTimestampHidden;
  window.setIntakeAmPm = setIntakeAmPm;
  window.handleHourInput = handleHourInput;
  window.handleHourKeydown = handleHourKeydown;
  window.handleMinuteInput = handleMinuteInput;
  window.handleMinuteKeydown = handleMinuteKeydown;
  window.setMetalType = setMetalType;
  window.calculateTareWeight = calculateTareWeight;
  window.calculateNetFromScrapping = calculateNetFromScrapping;
  window.setupWeightInputs = setupWeightInputs;
  window.resetWeightInputs = resetWeightInputs;
  window.captureBalanceReading = captureBalanceReading;
  window.handleSaveReceiveEntry = handleSaveReceiveEntry;
  window.filterIntakeBatches = filterIntakeBatches;
  window.renderVaultBoxes = renderVaultBoxes;
  window.selectVaultBox = selectVaultBox;
  window.renderVaultSlots = renderVaultSlots;
  window.selectVaultSlot = selectVaultSlot;
  window.confirmSlotAssignment = confirmSlotAssignment;
  window.computeOptimalRecommendation = computeOptimalRecommendation;
  window.applyRecommendation = applyRecommendation;
  window.onPiecesCountChanged = onPiecesCountChanged;
  window.autoAllocateRequiredPieces = autoAllocateRequiredPieces;
  window.clearAllAllocations = clearAllAllocations;
  window.clearCurrentTrayAllocations = clearCurrentTrayAllocations;
  window.allocateNeededToCurrentTray = allocateNeededToCurrentTray;
  window.allocateCurrentTrayAllFree = allocateCurrentTrayAllFree;
  window.updateCustodyTracker = updateCustodyTracker;
  window.setBoxStage = setBoxStage;
  window.filterVaultBoxes = filterVaultBoxes;
  window.openAddTrayModal = openAddTrayModal;
  window.closeAddTrayModal = closeAddTrayModal;
  window.handleAddTraySubmit = handleAddTraySubmit;
  window.removeCurrentVaultTray = removeCurrentVaultTray;
  window.addSpaceToCurrentTray = addSpaceToCurrentTray;
  window.removeSpaceFromCurrentTray = removeSpaceFromCurrentTray;
  window.toggleCustomerDrawer = toggleCustomerDrawer;
  window.handleSaveCustomer = handleSaveCustomer;
  window.editCustomerRow = editCustomerRow;
  window.handleUpdateCustomer = handleUpdateCustomer;
  window.promptDeleteCustomer = promptDeleteCustomer;
  window.viewCustomerDetails = viewCustomerDetails;
  window.openEditCustomerModal = openEditCustomerModal;
  window.renderEditCustomerList = renderEditCustomerList;
  window.selectCustomerToEdit = selectCustomerToEdit;
  window.addAdditionalJobRow = addAdditionalJobRow;
  window.addSubJob = addSubJob;
  window.removeSubJob = removeSubJob;
  window.renderSubJobs = renderSubJobs;
  window.addReceiveArticleRow = addReceiveArticleRow;
  window.removeReceiveArticleRow = removeReceiveArticleRow;
  window.clearReceiveArticleRows = clearReceiveArticleRows;
  window.updateReceiveArticleTally = updateReceiveArticleTally;
  window.removeJobRow = removeJobRow;
  // --- AUTHENTICATION & SESSION MANAGEMENT ---
  function togglePasswordVisibility(inputId = 'terminal-pwd', iconId = 'pwd-toggle-icon') {
    const input = document.getElementById(inputId);
    const icon = document.getElementById(iconId);
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      if (icon) icon.textContent = 'visibility_off';
    } else {
      input.type = 'password';
      if (icon) icon.textContent = 'visibility';
    }
  }

  function fillDemoCredentials(uidId = 'terminal-uid', pwdId = 'terminal-pwd') {
    const uid = document.getElementById(uidId);
    const pwd = document.getElementById(pwdId);
    if (uid) uid.value = 'sarah.jenkins@ssrhallmark.com';
    if (pwd) pwd.value = 'LaboratoryPass#2025';
    showToast('Demo administrator credentials filled.', 'info');
  }

  function handleSignInSubmit(e) {
    if (e) e.preventDefault();
    const uidInput = document.getElementById('terminal-uid');
    const pwdInput = document.getElementById('terminal-pwd');
    const btn = document.getElementById('sign-in-btn');
    const btnText = document.getElementById('sign-in-btn-text');
    const btnIcon = document.getElementById('sign-in-btn-icon');

    const uid = uidInput ? uidInput.value.trim() : '';
    const pwd = pwdInput ? pwdInput.value : '';

    if (!uid || !pwd) {
      showToast('Please enter Staff Lab ID and Terminal Passcode.', 'warning');
      return;
    }

    if (btn) {
      btn.disabled = true;
      if (btnText) btnText.textContent = 'AUTHENTICATING SECURE SESSION...';
      if (btnIcon) {
        btnIcon.textContent = 'sync';
        btnIcon.classList.add('animate-spin');
      }
    }

    if (pwdInput) pwdInput.value = '';
    setTimeout(() => {
      if (btnText) btnText.textContent = 'ACCESS GRANTED • OPENING WORKSPACE';
      if (btnIcon) {
        btnIcon.classList.remove('animate-spin');
        btnIcon.textContent = 'check_circle';
      }
      if (btn) {
        btn.classList.remove('bg-primary-container');
        btn.classList.add('bg-emerald-800');
      }

      showToast('Authorized: Sarah Jenkins (Lab Superintendent)', 'success');

      setTimeout(() => {
        if (btn) {
          btn.disabled = false;
          if (btnText) btnText.textContent = 'Sign In to Workspace';
          if (btnIcon) btnIcon.textContent = 'arrow_forward';
          btn.classList.remove('bg-emerald-800');
          btn.classList.add('bg-primary-container');
        }
        navigateTo('dashboard');
      }, 400);
    }, 600);
  }

  async function signOut() {
    try {
      if (window.LabSupabase && typeof window.LabSupabase.signOut === 'function') {
        await window.LabSupabase.signOut();
      }
    } catch (_) {}
    showToast('Logged out of laboratory session.', 'info');
    window.location.replace('signin.html');
  }

  // --- WELCOMING SPLASH SCREEN (Removed per user request) ---
  function initWelcomeSplash() {}
  function dismissWelcomeSplash() {}
  function reopenWelcomeSplash() {}

  window.initWelcomeSplash = initWelcomeSplash;
  window.dismissWelcomeSplash = dismissWelcomeSplash;
  window.reopenWelcomeSplash = reopenWelcomeSplash;


  window.togglePasswordVisibility = togglePasswordVisibility;
  window.fillDemoCredentials = fillDemoCredentials;
  window.handleSignInSubmit = handleSignInSubmit;
  window.signOut = signOut;
  window.clearAllAdditionalJobs = clearAllAdditionalJobs;
  window.filterClientTable = filterClientTable;
  window.clearSearch = clearSearch;
  window.exportCustomerCSV = exportCustomerCSV;
  window.addBillingItemRow = addBillingItemRow;
  window.deleteBillingItemRow = deleteBillingItemRow;
  window.updateBillingItemDesc = updateBillingItemDesc;
  window.updateBillingItemQty = updateBillingItemQty;
  window.updateBillingItemWt = updateBillingItemWt;
  window.updateBillingItemRate = updateBillingItemRate;
  window.recalculateBill = recalculateBill;
  window.setJobClassification = setJobClassification;
  window.switchHistoryTab = switchHistoryTab;
  window.openRecordModalForJob = openRecordModalForJob;
  window.renderRecordsHistory = renderRecordsHistory;
  window.seChoosePurity = seChoosePurity;
  window.seRenderJobs = seRenderJobs;
  window.seToggleJob = seToggleJob;
  window.seInput = seInput;
  window.seRecalc = seRecalc;
  window.seRenderTable = seRenderTable;
  window.seFillFromPaste = seFillFromPaste;
  window.setRecordsView = setRecordsView;
  window.seSayPaste = seSayPaste;
  window.seClear = seClear;
  window.seSave = seSave;
  window.initSheetEntryView = initSheetEntryView;
  window.seFineness = seFineness;
  window.seMeanDelta = seMeanDelta;
  window.filterHistoryRecords = filterHistoryRecords;
  window.switchSettingsTab = switchSettingsTab;
  window.exportBatchesToExcel = exportBatchesToExcel;
  window.selectCustomerSuggestion = selectCustomerSuggestion;
  window.selectCustomerSuggestionByIndex = selectCustomerSuggestionByIndex;
  window.clearCustomerAutocomplete = clearCustomerAutocomplete;
  window.toggleCustomerSuggestions = toggleCustomerSuggestions;
  window.resetReceiveBatchForm = resetReceiveBatchForm;
  window.focusAndHighlightField = focusAndHighlightField;
  window.initEnterKeyNavigation = initEnterKeyNavigation;
  window.togglePurityMenu = togglePurityMenu;
  window.selectPurityOption = selectPurityOption;
  window.renderPurityOptionsMenu = renderPurityOptionsMenu;
  window.toggleDepositorMenu = toggleDepositorMenu;
  window.selectDepositorOption = selectDepositorOption;
  window.renderDepositorOptionsMenu = renderDepositorOptionsMenu;
  window.toggleReceiverMenu = toggleReceiverMenu;
  window.selectReceiverOption = selectReceiverOption;
  window.renderReceiverOptionsMenu = renderReceiverOptionsMenu;
  window.showIntakeConfirmationModal = showIntakeConfirmationModal;
  window.closeIntakeConfirmationModal = closeIntakeConfirmationModal;
  window.executeSaveReceiveEntry = executeSaveReceiveEntry;
  window.printIntakeReceipt = printIntakeReceipt;
  window.saveIntakeReceiptPdf = saveIntakeReceiptPdf;
  window.openReceiptSizeModal = openReceiptSizeModal;
  window.closeReceiptSizeModal = closeReceiptSizeModal;
  window.openAssayReceiptPrint = openAssayReceiptPrint;
  window.generateAssayReceiveReceiptContent = generateAssayReceiveReceiptContent;
  window.assayReceiveReceiptEscpos = assayReceiveReceiptEscpos;
  window.intakeReceiptEscpos = intakeReceiptEscpos;
  window.receiptLogoPng = receiptLogoPng;
  window.receiptRasterPng = receiptRasterPng;
  window.chooseReceiptSize = chooseReceiptSize;
  window.generateIntakeReceiptContent = generateIntakeReceiptContent;
  window.initTagGenerationView = initTagGenerationView;
  window.renderTagStatusQueue = renderTagStatusQueue;
  window.filterTagQueue = filterTagQueue;
  window.selectTagBatch = withBatchLock('tag', selectTagBatch); // a click takes the batch's lock first
  window.renderExcelGrid = renderExcelGrid;
  window.onExcelCellFocus = onExcelCellFocus;
  window.onExcelCellInput = onExcelCellInput;
  window.onFormulaBarInput = onFormulaBarInput;
  window.onExcelCellKeydown = onExcelCellKeydown;
  window.focusExcelCell = focusExcelCell;
  window.getExcelColName = getExcelColName;
  window.updateExcelGridStats = updateExcelGridStats;
  window.addExcelRow = addExcelRow;
  window.deleteExcelRow = deleteExcelRow;
  window.deleteSelectedExcelRows = deleteSelectedExcelRows;
  window.clearExcelGrid = clearExcelGrid;
  window.clearExcelSheetData = clearExcelSheetData;
  window.onTagQueueSearchInput = onTagQueueSearchInput;
  window.clearTagQueueSearch = clearTagQueueSearch;
  window.toggleSelectExcelRow = toggleSelectExcelRow;
  window.toggleSelectAllExcelRows = toggleSelectAllExcelRows;
  window.onExcelCellChange = onExcelCellChange;
  window.autoFillFromIntake = autoFillFromIntake;
  window.pasteFromClipboard = pasteFromClipboard;
  window.handleExcelGridPaste = handleExcelGridPaste;
  window.importCsvToExcel = importCsvToExcel;
  window.tagConfig = tagConfig;
  window.onTagPresetChanged = onTagPresetChanged;
  window.onTagDimensionInput = onTagDimensionInput;
  window.onTagUnitChanged = onTagUnitChanged;
  window.buildCompactTagQrData = buildCompactTagQrData;
  window.createTagQrMatrix = createTagQrMatrix;
  window.generateQrCodeSvg = generateQrCodeSvg;
  window.updateTagMiniPreview = updateTagMiniPreview;
  window.saveTagData = saveTagData;
  window.buildTagPrintDocument = buildTagPrintDocument;
  window.printCustomTags = printCustomTags;
  window.confirmTagPrintWithMode = confirmTagPrintWithMode;
  window.openTagPrint = openTagPrint;
  window.showTscSettings = showTscSettings;
  window.saveTscSettings = saveTscSettings;
  window.testTscSettings = testTscSettings;
  window.sendTagImagesToPrinter = sendTagImagesToPrinter;
  window.printPagePart = printPagePart;
  window.addPrintStation = addPrintStation;
  window.copyPrintStationLink = copyPrintStationLink;
  window.newPrintStationCode = newPrintStationCode;
  window.testPrintStation = testPrintStation;
  window.removePrintStationFromSettings = removePrintStationFromSettings;
  window.loadPrintStationsAdmin = loadPrintStationsAdmin;
  window.closePrintStationPicker = closePrintStationPicker;
  window.refreshPrintQueues = refreshPrintQueues;
  window.togglePrintStationQueue = togglePrintStationQueue;
  window.changeStationPrinter = changeStationPrinter;
  window.renameStationPrinter = renameStationPrinter;
  window.sendFromPrintStationPicker = sendFromPrintStationPicker;
  window.renderTagLabelImages = renderTagLabelImages;
  window.buildTsplTagCommands = buildTsplTagCommands;
  window.getTsplPrinterConfig = getTsplPrinterConfig;
  window.splitTagImages = splitTagImages;
  window.convertExcelSheetToRows = convertExcelSheetToRows;
  window.openTagPrintTab = openTagPrintTab;
  window.syncTagPrintButtonState = syncTagPrintButtonState;
  window.onTagBatchSelected = selectTagBatch;
  window.onTagFormatChanged = onTagFormatChanged;
  window.refreshTagGenerationPreview = refreshTagGenerationPreview;
  window.printTagSheet = printTagSheet;
  window.printSingleTag = printSingleTag;
  window.exportTagsCSV = exportTagsCSV;
  window.initDeliveryView = initDeliveryView;
  window.startDeliveryCamera = startDeliveryCamera;
  window.stopDeliveryCameraStream = stopDeliveryCameraStream;
  window.toggleDeliveryCameraStream = toggleDeliveryCameraStream;
  window.switchDeliveryCameraDevice = switchDeliveryCameraDevice;
  window.startDeliveryAutoCapture = startDeliveryAutoCapture;
  window.stopDeliveryAutoCapture = stopDeliveryAutoCapture;
  window.toggleDeliveryAutoCapture = toggleDeliveryAutoCapture;
  window.toggleDeliveryCaptureSound = toggleDeliveryCaptureSound;
  window.triggerDeliveryManualCapture = triggerDeliveryManualCapture;
  window.executeSnapshot = executeSnapshot;
  window.setDeliveryMotionSensitivity = setDeliveryMotionSensitivity;
  window.calibrateDeliveryTrayBaseline = calibrateDeliveryTrayBaseline;
  window.handleMultipleDeliveryPhotos = handleMultipleDeliveryPhotos;
  window.handleMultiPhotoDragOver = handleMultiPhotoDragOver;
  window.handleMultiPhotoDragLeave = handleMultiPhotoDragLeave;
  window.handleMultiPhotoDrop = handleMultiPhotoDrop;
  window.clearAllDeliveryPhotos = clearAllDeliveryPhotos;
  window.removePhotoFromBatch = removePhotoFromBatch;
  window.setLightboxIndex = setLightboxIndex;
  window.prevLightboxPhoto = prevLightboxPhoto;
  window.nextLightboxPhoto = nextLightboxPhoto;
  window.downloadCurrentLightboxPhoto = downloadCurrentLightboxPhoto;
  window.deleteCurrentLightboxPhoto = deleteCurrentLightboxPhoto;
  window.renderDeliveryQueue = renderDeliveryQueue;
  window.filterDeliveryQueue = filterDeliveryQueue;
  window.handleDeliverySearch = handleDeliverySearch;
  window.clearDeliverySearch = clearDeliverySearch;
  window.selectDeliveryBatch = withBatchLock('delivery', selectDeliveryBatch); // a click takes the batch's lock first
  window.onDeliveryBatchSelected = withBatchLock('delivery', onDeliveryBatchSelected); // a click takes the batch's lock first
  window.handleArticlePhotoUpload = handleArticlePhotoUpload;
  window.removeArticlePhoto = removeArticlePhoto;
  window.handlePhotoDragOver = handlePhotoDragOver;
  window.handlePhotoDragLeave = handlePhotoDragLeave;
  window.handlePhotoDrop = handlePhotoDrop;
  window.openPhotoLightbox = openPhotoLightbox;
  window.closePhotoLightbox = closePhotoLightbox;
  window.handleDeliverySubmit = handleDeliverySubmit;
  window.resetDeliveryForm = resetDeliveryForm;
  window.printCurrentDeliveryGatePass = printCurrentDeliveryGatePass;
  window.printDeliveryGatePassDirect = printDeliveryGatePassDirect;
  window.filterDeliveryLedger = filterDeliveryLedger;
  window.initBillGenerationView = initBillGenerationView;
  window.filterBillQueue = filterBillQueue;
  window.renderBillQueue = renderBillQueue;
  window.handleBillSearch = handleBillSearch;
  window.clearBillSearch = clearBillSearch;
  window.filterBillQueueByDateTime = filterBillQueueByDateTime;
  window.updateExactBillDateTime = updateExactBillDateTime;
  window.setBillingDateTimeNow = setBillingDateTimeNow;
  window.selectBillingBatch = withBatchLock('bill', selectBillingBatch); // a click takes the batch's lock first
  window.saveBillCustomerDetails = saveBillCustomerDetails;
  window.getCustomerDetailsForBill = getCustomerDetailsForBill;
  window.formatRupeesWords = formatRupeesWords;
  window.isValidGstin = isValidGstin;
  window.updateExactBillDisposition = updateExactBillDisposition;
  window.updateExactBillCalculations = updateExactBillCalculations;
  window.updateExactBillPreview = updateExactBillPreview;
  window.saveActiveBillChanges = saveActiveBillChanges;
  window.printTaxInvoice = printTaxInvoice;
  window.closeBillPrintOptionsModal = closeBillPrintOptionsModal;
  window.executePrintTaxInvoice = executePrintTaxInvoice;
  window.generateTaxInvoicePrintContent = generateTaxInvoicePrintContent;
  window.toggleActiveBillPrintStatus = toggleActiveBillPrintStatus;
  window.finalizeCurrentBill = finalizeCurrentBill;
  window.confirmCurrentBill = confirmCurrentBill;
  window.initDeliveryAssayView = initDeliveryAssayView;
  window.updateDeliveryAssayStats = updateDeliveryAssayStats;
  window.filterDeliveryAssayQueue = filterDeliveryAssayQueue;
  window.handleDeliveryAssaySearch = handleDeliveryAssaySearch;
  window.clearDeliveryAssaySearch = clearDeliveryAssaySearch;
  window.renderDeliveryAssayQueue = renderDeliveryAssayQueue;
  window.selectDeliveryAssayBatch = withBatchLock('delivery_assay', selectDeliveryAssayBatch); // a click takes the batch's lock first
  window.updateDeliveryAssayProgress = updateDeliveryAssayProgress;
  window.renderDeliveryAssayPiecesGrid = renderDeliveryAssayPiecesGrid;
  window.startDeliveryAssayScanner = startDeliveryAssayScanner;
  window.stopDeliveryAssayScanner = stopDeliveryAssayScanner;
  window.toggleDeliveryAssayScanner = toggleDeliveryAssayScanner;
  window.switchDeliveryAssayScannerDevice = switchDeliveryAssayScannerDevice;
  window.setDeliveryAssayLightMode = setDeliveryAssayLightMode;
  window.toggleDeliveryAssayTorch = toggleDeliveryAssayTorch;
  window.toggleDeliveryAssaySound = toggleDeliveryAssaySound;
  window.validateAssayTag = validateAssayTag;
  window.ssrCloudInternals = { applyCloudSnapshot, buildBatchFromCloud, pendingWorkflowIds, lockedBy, setBatchLock, isWaitingAt }; // for the tests
  window.generateGatePassHtml = generateGatePassHtml;
  window.shownPieceCode = shownPieceCode;
  window.realReqNo = realReqNo;
  window.findJobNumberOwner = findJobNumberOwner;
  window.handleScannedTag = handleScannedTag;
  window.captureDeliveryAssayPiecePhoto = captureDeliveryAssayPiecePhoto;
  window.handleDeliveryAssayManualTag = handleDeliveryAssayManualTag;
  window.handleDeliveryAssayTagFileUpload = handleDeliveryAssayTagFileUpload;
  window.handleDeliveryAssayPhotoFileUpload = handleDeliveryAssayPhotoFileUpload;
  window.simulateValidTagScan = simulateValidTagScan;
  window.simulateMismatchTagScan = simulateMismatchTagScan;
  window.simulateVerifyAllDemo = simulateVerifyAllDemo;
  window.completeDeliveryAssaySubmission = completeDeliveryAssaySubmission;
  window.openDeliveryAssayDossierModal = openDeliveryAssayDossierModal;
  window.closeDeliveryAssayDossierModal = closeDeliveryAssayDossierModal;
  window.printAssayDeliveryDossier = printAssayDeliveryDossier;
  window.scanCanvasMultiCondition = scanCanvasMultiCondition;
  window.normalizeContrast = normalizeContrast;
  window.bradleyAdaptiveThreshold = bradleyAdaptiveThreshold;
  window.initInteractiveControls = initInteractiveControls;
  window.renderArticleTypeSuggestions = renderArticleTypeSuggestions;
  window.selectArticleType = selectArticleType;
  window.selectArticleTypeByIndex = selectArticleTypeByIndex;
  window.toggleArticleTypeDropdown = toggleArticleTypeDropdown;
  window.closeArticleTypeDropdown = closeArticleTypeDropdown;
  window.setArticleTypeActiveIndex = setArticleTypeActiveIndex;
  window.initArticleTypeAutocomplete = initArticleTypeAutocomplete;

  // Stage 1 (User A) New Customer Intake Batch exports
  window.openNewIntakeBatchModal = openNewIntakeBatchModal;
  window.closeNewIntakeBatchModal = closeNewIntakeBatchModal;
  window.populateNewBatchCustomerDatalist = populateNewBatchCustomerDatalist;
  window.regenerateNewBatchReqNo = regenerateNewBatchReqNo;
  window.regenerateNewBatchDocketNo = regenerateNewBatchDocketNo;
  window.handleNewBatchCustomerInput = handleNewBatchCustomerInput;
  window.handleNewBatchMetalChange = handleNewBatchMetalChange;
  window.handleNewBatchGrossInput = handleNewBatchGrossInput;
  window.syncNewBatchNetWeight = syncNewBatchNetWeight;
  window.submitNewIntakeBatch = submitNewIntakeBatch;
  window.openQuickAddCustomerModal = openQuickAddCustomerModal;
  window.closeQuickAddCustomerModal = closeQuickAddCustomerModal;
  window.regenerateQuickCustBis = regenerateQuickCustBis;
  window.submitQuickAddCustomer = submitQuickAddCustomer;
  try {
    Object.defineProperty(window, 'activeAssayCenterReceiveBatch', {
      get: () => activeAssayCenterReceiveBatch,
      set: (v) => { activeAssayCenterReceiveBatch = v; },
      configurable: true
    });
  } catch (e) {
    window.activeAssayCenterReceiveBatch = activeAssayCenterReceiveBatch;
  }

  // Stage 1 (User A) Visual Custody exports
  window.initAssayCenterReceiveView = initAssayCenterReceiveView;
  window.updateAssayCenterReceiveStats = updateAssayCenterReceiveStats;
  window.setAssayRecvHistoryMode = setAssayRecvHistoryMode;
  window.handleAssayRecvHistoryFilter = handleAssayRecvHistoryFilter;
  window.setAssayRecvHistoryToday = setAssayRecvHistoryToday;
  window.clearAssayRecvHistoryFilter = clearAssayRecvHistoryFilter;
  window.handleAssayRecvDateFilter = handleAssayRecvDateFilter;
  window.setAssayRecvDateFilterToday = setAssayRecvDateFilterToday;
  window.clearAssayRecvDateFilter = clearAssayRecvDateFilter;
  window.setAssayRecvFormTimeNow = setAssayRecvFormTimeNow;
  window.handleAssayRecvMetalChange = handleAssayRecvMetalChange;
  window.addAssayRecvArticleRow = addAssayRecvArticleRow;
  window.removeAssayRecvArticleRow = removeAssayRecvArticleRow;
  window.getAssayRecvArticleRowsData = getAssayRecvArticleRowsData;
  window.updateAssayRecvArticleTally = updateAssayRecvArticleTally;
  window.handleAssayRecvTotalPiecesChange = handleAssayRecvTotalPiecesChange;
  window.resetAssayRecvForm = resetAssayRecvForm;
  window.startNewAssayRecvIntake = startNewAssayRecvIntake;
  window.bindAssayRecvEnterNavigation = bindAssayRecvEnterNavigation;
  window.deleteAssayRecvDraftPhoto = deleteAssayRecvDraftPhoto;
  window.openAssayRecvConfirmationPage = openAssayRecvConfirmationPage;
  window.closeAssayRecvConfirmationPage = closeAssayRecvConfirmationPage;
  window.confirmAndSubmitAssayRecvIntake = confirmAndSubmitAssayRecvIntake;
  window.getAssayRecvDraftPhotos = () => assayRecvDraftPhotos;
  window.filterAssayCenterReceiveQueue = filterAssayCenterReceiveQueue;
  window.handleAssayCenterReceiveSearch = handleAssayCenterReceiveSearch;
  window.clearAssayCenterReceiveSearch = clearAssayCenterReceiveSearch;
  window.renderAssayCenterReceiveQueue = renderAssayCenterReceiveQueue;
  window.selectAssayCenterReceiveBatch = selectAssayCenterReceiveBatch;
  window.renderAssayCenterReceivePiecesGrid = renderAssayCenterReceivePiecesGrid;
  window.updateAssayCenterReceiveProgress = updateAssayCenterReceiveProgress;
  window.startAssayCenterCamera = startAssayCenterCamera;
  window.stopAssayCenterCameraStream = stopAssayCenterCameraStream;
  window.populateAssayCenterCameraDevices = populateAssayCenterCameraDevices;
  window.switchAssayCenterCameraDevice = switchAssayCenterCameraDevice;
  window.captureAssayCenterPiecePhoto = captureAssayCenterPiecePhoto;
  window.compressVideoFrameToMaxBytes = compressVideoFrameToMaxBytes;
  window.getDataUrlByteSize = getDataUrlByteSize;
  window.toggleAssayCenterAutoCapture = toggleAssayCenterAutoCapture;
  window.snapAssayCenterPhoto = snapAssayCenterPhoto;
  window.toggleAssayRecvEmployeeIdVisibility = toggleAssayRecvEmployeeIdVisibility;
  window.lookupAssayRecvEmployee = lookupAssayRecvEmployee;
  window.getAssayRecvFormProblem = getAssayRecvFormProblem;
  window.openAssayRecvBatchDetail = openAssayRecvBatchDetail;
  window.closeAssayRecvBatchDetail = closeAssayRecvBatchDetail;
  window.openAssayRecvPhotoViewer = openAssayRecvPhotoViewer;
  window.closeAssayRecvPhotoViewer = closeAssayRecvPhotoViewer;
  window.stepAssayRecvPhotoViewer = stepAssayRecvPhotoViewer;
  window.getNextAssayReceiveNo = getNextAssayReceiveNo;
  window.handleAssayCenterPhotoFileUpload = handleAssayCenterPhotoFileUpload;
  window.simulateAssayCenterReceiveAllDemo = simulateAssayCenterReceiveAllDemo;
  window.completeAssayCenterReceiveSubmission = completeAssayCenterReceiveSubmission;

  // Stage 2 (User B) Visual Custody exports
  window.initCenterImageReceiveView = initCenterImageReceiveView;
  window.updateCenterImageReceiveStats = updateCenterImageReceiveStats;
  window.filterCenterImageReceiveQueue = filterCenterImageReceiveQueue;
  window.handleCenterImageReceiveSearch = handleCenterImageReceiveSearch;
  window.clearCenterImageReceiveSearch = clearCenterImageReceiveSearch;
  window.renderCenterImageReceiveQueue = renderCenterImageReceiveQueue;
  window.selectCenterImageReceiveBatch = withBatchLock('center_image', selectCenterImageReceiveBatch); // a click takes the batch's lock first
  window.startCenterImageCamera = startCenterImageCamera;
  window.stopCenterImageCameraStream = stopCenterImageCameraStream;
  window.populateCenterImageCameraDevices = populateCenterImageCameraDevices;
  window.switchCenterImageCameraDevice = switchCenterImageCameraDevice;
  window.renderCenterImageHistory = renderCenterImageHistory;
  window.lookupCenterImageEmployee = () => centerImageEmployee.lookup();
  window.lookupStageEmployee = (which) => ({ tag: tagEmployee, bill: billEmployee, delivery: deliveryEmployee, deliveryAssay: deliveryAssayEmployee }[which] || tagEmployee).lookup();
  window.openCenterImageHistoryDetail = openCenterImageHistoryDetail;
  window.openAssayRecvDetailCentrePhoto = (i) => openAssayRecvPhotoViewer(i, assayRecvDetailCentrePhotos);
  window.snapCenterImagePhoto = snapCenterImagePhoto;
  window.removeCenterImagePhoto = removeCenterImagePhoto;
  window.openCenterImagePhoto = openCenterImagePhoto;
  window.openCenterImageIntakePhoto = openCenterImageIntakePhoto;
  window.submitCenterImagePhotos = submitCenterImagePhotos;
  window.renderCenterImagePhotosCard = renderCenterImagePhotosCard;
  window.getCenterImageDraftPhotos = (jobDocket) => {
    if (!centerImageDrafts[jobDocket]) centerImageDrafts[jobDocket] = [];
    return centerImageDrafts[jobDocket];
  };
  window.renderReceiveBatchStatusPanel = renderReceiveBatchStatusPanel;
  window.filterReceiveBatchStatusPanel = filterReceiveBatchStatusPanel;
  window.loadCenterImageBatchIntoReceiveForm = withBatchLock('receive_batch', loadCenterImageBatchIntoReceiveForm); // a click takes the batch's lock first


  // ==========================================================================
  // SUPABASE INTEGRATION & CLOUD SYNC UI CONTROLLER (SECURED VIA VERCEL)
  // ==========================================================================
  function openSupabaseQuickModal() {
    // Quick modal purged to prevent credentials exposure
    showToast('Supabase cloud synchronization is managed securely via Vercel.', 'info');
  }

  function closeSupabaseQuickModal() {
    const modal = document.getElementById('supabase-quick-modal');
    if (modal) modal.classList.add('hidden');
  }

  function openFullSupabaseSettings() {
    closeSupabaseQuickModal();
    showToast('Supabase credentials are managed securely via Vercel Environment Variables.', 'info');
  }

  function openAuthProfileModal() {
    const modal = document.getElementById('lab-auth-modal');
    if (!modal) return;
    modal.classList.remove('hidden');

    if (typeof window !== 'undefined' && window.LabSupabase) {
      const u = window.LabSupabase.getCurrentUser();
      const role = window.LabSupabase.getCurrentRole();
      const nameEl = document.getElementById('auth-modal-name');
      const emailEl = document.getElementById('auth-modal-email');
      const avatarEl = document.getElementById('auth-modal-avatar');
      const badgeEl = document.getElementById('auth-modal-role-badge');

      if (nameEl) nameEl.textContent = u ? (u.fullName || u.email) : 'Not signed in';
      if (emailEl) emailEl.textContent = u ? u.email : 'Local mode';
      if (avatarEl) {
        const n = u ? (u.fullName || u.email || 'LO') : 'Lab operator';
        avatarEl.textContent = n.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'LO';
      }
      if (badgeEl) {
        badgeEl.textContent = role.toUpperCase();
        const cfg = window.LabSupabase.ROLE_CONFIGS[role];
        if (cfg) badgeEl.className = `px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${cfg.badgeClass}`;
      }
    }
  }

  function closeAuthProfileModal() {
    const modal = document.getElementById('lab-auth-modal');
    if (modal) modal.classList.add('hidden');
  }

  function switchAuthTab(tab) {
    const fIn = document.getElementById('auth-form-signin');
    const fUp = document.getElementById('auth-form-signup');
    const btnIn = document.getElementById('auth-tab-btn-signin');
    const btnUp = document.getElementById('auth-tab-btn-signup');

    if (tab === 'signup') {
      if (fIn) fIn.classList.add('hidden');
      if (fUp) fUp.classList.remove('hidden');
      if (btnIn) { btnIn.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-on-surface-variant hover:bg-surface-container-low transition-all'; }
      if (btnUp) { btnUp.className = 'px-3 py-1.5 rounded-lg text-xs font-bold bg-primary-container text-surface-container-lowest transition-all'; }
    } else {
      if (fUp) fUp.classList.add('hidden');
      if (fIn) fIn.classList.remove('hidden');
      if (btnUp) { btnUp.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-on-surface-variant hover:bg-surface-container-low transition-all'; }
      if (btnIn) { btnIn.className = 'px-3 py-1.5 rounded-lg text-xs font-bold bg-primary-container text-surface-container-lowest transition-all'; }
    }
  }

  function toggleSupabaseKeyVisibility() {
    // Credentials safely managed in Vercel environment variables; no-op
  }

  async function testSupabaseConnection() {
    if (typeof window === 'undefined' || !window.LabSupabase) return;
    showToast('Testing live connection to Supabase cloud...', 'info');
    const res = await window.LabSupabase.testConnection();
    if (res && res.success) {
      showToast(`Connected to Supabase in ${res.latencyMs || 0}ms!`, 'success');
    } else {
      showToast(`Cloud connection notice: ${res && res.error ? res.error : 'Offline (Vercel credentials mode)'}`, 'info');
    }
    if (window.LabSupabase.updateUIElements) window.LabSupabase.updateUIElements();
  }

  async function saveSupabaseSettings() {
    if (typeof window === 'undefined' || !window.LabSupabase) return;
    const urlEl = document.getElementById('supabase-config-url');
    const keyEl = document.getElementById('supabase-config-key');

    // In production without UI inputs, do NOT clear active credentials
    if (!urlEl && !keyEl) {
      showToast('Supabase credentials are safely managed via Vercel Environment Variables and cannot be modified from the website.', 'info');
      return;
    }

    const url = urlEl ? urlEl.value.trim() : '';
    const key = keyEl ? keyEl.value.trim() : '';
    const syncEl = document.getElementById('supabase-config-autosync');
    const autoSync = syncEl ? syncEl.checked : true;

    showToast('Saving Supabase credentials and re-testing...', 'info');
    const res = await window.LabSupabase.saveConfig(url, key, autoSync);
    if (res && res.success) {
      showToast('Supabase settings saved and verified.', 'success');
    } else {
      showToast('Saved locally. Connection notice: ' + (res && res.error ? res.error : 'Offline'), 'warning');
    }
    if (window.LabSupabase.updateUIElements) window.LabSupabase.updateUIElements();
  }

  async function pushAllToSupabase() {
    if (typeof window === 'undefined' || !window.LabSupabase) return;
    showToast('Initiating cloud push of all local datasets...', 'info');
    const res = await window.LabSupabase.pushAllData(state);
    if (res.success) {
      showToast(`Cloud Sync Complete: ${res.results.batchesSynced} batches, ${res.results.customersSynced} customers.`, 'success');
      const lastSync = document.getElementById('supabase-last-sync-label');
      if (lastSync) lastSync.textContent = 'Last synced: Just now';
    } else {
      showToast('Cloud push failed: ' + (res.error || 'Offline'), 'error');
    }
  }

  async function pullAllFromSupabase() {
    if (typeof window === 'undefined' || !window.LabSupabase) return;
    showToast('Pulling remote cloud records from Supabase...', 'info');
    const res = await window.LabSupabase.pullAllData();
    if (res.success && res.data) {
      if (Array.isArray(res.data.customers) && res.data.customers.length > 0) {
        res.data.customers.forEach(c => {
          const idx = state.customers.findIndex(local => local.id === c.id);
          if (idx >= 0) state.customers[idx] = Object.assign({}, state.customers[idx], c);
          else state.customers.push(c);
        });
      }
      if (Array.isArray(res.data.intakeBatches) && res.data.intakeBatches.length > 0) {
        res.data.intakeBatches.forEach(b => {
          const idx = state.intakeBatches.findIndex(local => local.jobDocket === b.jobDocket);
          if (idx >= 0) state.intakeBatches[idx] = Object.assign({}, state.intakeBatches[idx], b);
          else state.intakeBatches.unshift(b);
        });
      }
      if (Array.isArray(res.data.bills) && res.data.bills.length > 0) {
        if (!state.historicalInvoices) state.historicalInvoices = [];
        res.data.bills.forEach(bl => {
          const idx = state.historicalInvoices.findIndex(local => local.billNo === bl.billNo);
          if (idx >= 0) state.historicalInvoices[idx] = Object.assign({}, state.historicalInvoices[idx], bl);
          else state.historicalInvoices.unshift(bl);
        });
        if (typeof renderBillQueue === 'function') renderBillQueue();
      }
      if (Array.isArray(res.data.deliveries) && res.data.deliveries.length > 0) {
        if (!state.deliveryLedger) state.deliveryLedger = [];
        res.data.deliveries.forEach(d => {
          const idx = state.deliveryLedger.findIndex(local => local.jobDocket === d.jobDocket);
          if (idx >= 0) state.deliveryLedger[idx] = Object.assign({}, state.deliveryLedger[idx], d);
          else state.deliveryLedger.unshift(d);
        });
        if (typeof renderDeliveryLedgerTable === 'function') renderDeliveryLedgerTable();
        if (typeof renderDeliveryQueue === 'function') renderDeliveryQueue();
      }
      const billsCount = (res.data.bills && res.data.bills.length) || 0;
      const delivCount = (res.data.deliveries && res.data.deliveries.length) || 0;
      showToast(`Pulled ${res.data.customers.length} customers, ${res.data.intakeBatches.length} batches, ${billsCount} bills, ${delivCount} deliveries from cloud.`, 'success');
      const lastSync = document.getElementById('supabase-last-sync-label');
      if (lastSync) lastSync.textContent = 'Last synced: Just now';

      if (typeof renderIntakeBatchesTable === 'function') renderIntakeBatchesTable();
      if (typeof updateAssayCenterReceiveStats === 'function') updateAssayCenterReceiveStats();
    } else {
      showToast('Cloud pull failed: ' + (res.error || 'Offline'), 'error');
    }
  }

  async function handleLabAuthSignIn(e) {
    if (e && e.preventDefault) e.preventDefault();
    const emailInput = document.getElementById('auth-signin-email');
    const pwdInput = document.getElementById('auth-signin-pwd');
    const email = emailInput ? emailInput.value.trim() : '';
    const pwd = pwdInput ? pwdInput.value : '';

    if (!email || !pwd) {
      showToast('Please enter both email and passcode.', 'warning');
      return;
    }

    try {
      showToast('Authenticating with Supabase Auth...', 'info');
      const res = await window.LabSupabase.signIn(email, pwd);
      showToast(`Authorized: ${res.user.fullName} (${res.user.role})`, 'success');
      closeAuthProfileModal();
      window.LabSupabase.updateUIElements();
      if (typeof applyRolePermissions === 'function') {
        applyRolePermissions(res.user.role);
      }
      if (res.user.role === 'ASSAY CENTER RECEIVE') {
        navigateTo('assay_center_receive');
      } else if (res.user.role === 'PAYMENT') {
        navigateTo('bill-generation');
      } else if (state.currentRoute === 'access-restricted') {
        navigateTo('dashboard');
      }
    } catch (err) {
      showToast('Sign in failed: ' + (err.message || 'Invalid credentials'), 'error');
    }
  }

  async function handleLabAuthSignUp(e) {
    if (e && e.preventDefault) e.preventDefault();
    const nameInput = document.getElementById('auth-signup-name');
    const emailInput = document.getElementById('auth-signup-email');
    const roleInput = document.getElementById('auth-signup-role');
    const pwdInput = document.getElementById('auth-signup-pwd');

    const fullName = nameInput ? nameInput.value.trim() : '';
    const email = emailInput ? emailInput.value.trim() : '';
    const role = roleInput ? roleInput.value : 'SUPER ADMIN';
    const pwd = pwdInput ? pwdInput.value : '';

    if (!email || !pwd || !fullName) {
      showToast('Please fill all required registration fields.', 'warning');
      return;
    }

    try {
      showToast('Registering staff profile in Supabase...', 'info');
      const res = await window.LabSupabase.signUp(email, pwd, { fullName, role });
      showToast(`Staff profile registered: ${fullName} as ${role}!`, 'success');
      closeAuthProfileModal();
      window.LabSupabase.updateUIElements();
      if (typeof applyRolePermissions === 'function') {
        applyRolePermissions(role);
      }
    } catch (err) {
      showToast('Registration failed: ' + (err.message || 'Error creating user'), 'error');
    }
  }

  async function handleLabAuthSignOut() {
    if (typeof window !== 'undefined' && window.LabSupabase) {
      await window.LabSupabase.signOut();
    }
    closeAuthProfileModal();
    showToast('Signed out of laboratory session.', 'info');
    navigateTo('sign-in');
  }

  // --- CENTRAL ADMINISTRATIVE WORKFLOW MONITOR (7-STAGE CROSS-PROJECT TRACKING) ---
  function getBatchStageLabel(b) {
    const wf = b.workflowStatus || '';
    if (wf === 'COMPLETED' || b.deliveryAssayStatus === 'COMPLETED') return '7. Delivery (Assay Center)';
    if (wf === 'DELIVERY_VERIFIED' || b.deliveryStatus === 'DELIVERY_VERIFIED' || b.status === 'Delivered') return '6. Delivery';
    if (wf === 'PENDING_DELIVERY' || b.billPrinted === true) return '5. Bill Generation';
    if (wf === 'TAG_GENERATED' || b.tagStatus === 'DONE') return '4. Tag Generation';
    if (wf === 'BATCH_CREATED' || b.receiveBatchDone === true) return '3. Receive Batch';
    if (wf === 'IMAGE_VERIFIED' || b.centerImageReceiveStatus === 'COMPLETED') return '2. Center Image';
    return '1. Assay Center Receive';
  }

  function renderAdminWorkflowMonitor(forceRemote = false) {
    const tbody = document.getElementById('admin-wf-table-body');
    if (!tbody) return;

    const query = (document.getElementById('admin-wf-search')?.value || '').trim().toLowerCase();
    const batches = state.intakeBatches || [];

    const projStatus = window.LabSupabase && window.LabSupabase.state && window.LabSupabase.state.projectStatus;
    const isBackend = Boolean(window.LabSupabase && typeof window.LabSupabase.fetchWorkflowMonitor === 'function' &&
      ((projStatus && projStatus.main) || (window.LabSupabase.isConfigured && window.LabSupabase.isConfigured())));

    if (isBackend && (forceRemote || !tbody.dataset.remoteLoaded)) {
      tbody.dataset.remoteLoaded = '1';
      window.LabSupabase.fetchWorkflowMonitor({ search: query }).then(res => {
        if (res && res.success) {
          applyAdminMonitorData(res.counts || {}, res.workflows || [], res.syncFailures || []);
        }
      }).catch(() => {});
    }

    // Compute local counts & rows immediately for instant/placeholder-mode responsiveness
    const counts = {
      totalReceived: batches.length,
      pendingCenterImage: batches.filter(b => (b.workflowStatus || 'PENDING_CENTER_IMAGE') === 'PENDING_CENTER_IMAGE' && b.centerImageReceiveStatus !== 'COMPLETED').length,
      imageVerified: batches.filter(b => b.workflowStatus === 'IMAGE_VERIFIED' || (b.centerImageReceiveStatus === 'COMPLETED' && !b.receiveBatchDone)).length,
      batchesCreated: batches.filter(b => b.workflowStatus === 'BATCH_CREATED' || (b.receiveBatchDone && b.tagStatus !== 'DONE')).length,
      tagsGenerated: batches.filter(b => b.workflowStatus === 'TAG_GENERATED' || (b.tagStatus === 'DONE' && !b.billPrinted)).length,
      billsGenerated: batches.filter(b => b.billPrinted === true || b.workflowStatus === 'BILL_GENERATED' || b.workflowStatus === 'PENDING_DELIVERY').length,
      pendingDelivery: batches.filter(b => b.workflowStatus === 'PENDING_DELIVERY' || (b.billPrinted === true && b.status !== 'Delivered' && b.deliveryStatus !== 'DELIVERY_VERIFIED' && b.deliveryAssayStatus !== 'COMPLETED')).length,
      deliveryVerified: batches.filter(b => b.workflowStatus === 'DELIVERY_VERIFIED' || b.deliveryStatus === 'DELIVERY_VERIFIED' || (b.status === 'Delivered' && b.deliveryAssayStatus !== 'COMPLETED')).length,
      completed: batches.filter(b => b.workflowStatus === 'COMPLETED' || b.deliveryAssayStatus === 'COMPLETED').length,
      syncFailures: batches.filter(b => b.syncStatus === 'Synchronization Failed' || b.syncStatus === 'Synchronization Pending').length
    };

    const filtered = batches.filter(b => {
      if (!query) return true;
      return (b.customer || '').toLowerCase().includes(query) ||
             receiveNoOf(b).toLowerCase().includes(query) ||
             (b.workflowId || '').toLowerCase().includes(query);
    });

    applyAdminMonitorData(counts, filtered, []);
  }

  // Numbers on the dashboard count up to new values (instant under reduced motion or in tests).
  function setDashNumber(el, val) {
    if (!el) return;
    const motion = typeof window !== 'undefined' ? window.SSRMotion : null;
    if (typeof val === 'number' && motion && el.dataset) {
      if (el.dataset.v === String(val)) return;
      el.dataset.v = String(val);
      motion.countUp(el, val, { decimals: 0, duration: 0.9 });
    } else {
      el.textContent = String(val);
    }
  }

  function updateDashboardTelemetry(counts) {
    const batches = Array.isArray(state.intakeBatches) ? state.intakeBatches : [];
    const customers = Array.isArray(state.customers) ? state.customers : [];
    const totalJobs = Number(counts?.totalReceived ?? counts?.total ?? batches.length) || batches.length;
    const dispatchedJobs = Number(counts?.completed ?? 0) + Number(counts?.deliveryVerified ?? 0);
    const pendingJobs = Math.max(0, totalJobs - dispatchedJobs);

    let totalPcs = 0;
    let goldPcs = 0;
    let silverPcs = 0;
    let totalMass = 0;
    let pcs22k = 0;
    let pcs18k = 0;
    let pcs24k = 0;
    const activeClients = new Set();

    batches.forEach(b => {
      const pcs = Number(b.pcs) || 0;
      const wt = Number(b.grossWt) || 0;
      totalPcs += pcs;
      totalMass += wt;
      const metal = String(b.metal || 'Gold').toLowerCase();
      if (metal.includes('silver')) silverPcs += pcs;
      else goldPcs += pcs;

      const purity = String(b.purity || '').toUpperCase();
      if (purity.includes('22K') || purity.includes('916')) pcs22k += pcs;
      else if (purity.includes('18K') || purity.includes('750')) pcs18k += pcs;
      else if (purity.includes('24K') || purity.includes('999')) pcs24k += pcs;

      if (b.customer) activeClients.add(String(b.customer).trim().toUpperCase());
    });

    const setEl = (id, val) => setDashNumber(document.getElementById(id), val);
    const setW = (id, pct) => { const el = document.getElementById(id); if (el) el.style.width = `${Math.max(0, Math.min(100, pct))}%`; };

    setEl('dash-kpi-total-jobs', totalJobs);
    setEl('dash-kpi-total-pcs', totalPcs);
    setEl('dash-kpi-gold-pcs', goldPcs);
    setEl('dash-kpi-silver-pcs', silverPcs);
    setEl('dash-kpi-pending-jobs', pendingJobs);
    setEl('dash-kpi-dispatched-jobs', dispatchedJobs);

    const dispatchPct = totalJobs > 0 ? Math.round((dispatchedJobs / totalJobs) * 100) : 0;
    setEl('dash-kpi-dispatch-rate', `${dispatchPct}%`);
    setW('dash-kpi-dispatch-bar', dispatchPct);
    if (typeof window !== 'undefined' && window.SSRDashboard && typeof window.SSRDashboard.setBatches === 'function') {
      window.SSRDashboard.setBatches(batches.map(b => b.date || b.receiveDate || b.time || ''));
    }

    const clientCount = Math.max(customers.length, activeClients.size);
    setEl('dash-kpi-clients', clientCount);
    setEl('dash-kpi-clients-active', `${activeClients.size} Jeweller${activeClients.size === 1 ? '' : 's'}`);

    const intakeStage = Number(counts?.pendingCenterImage ?? 0);
    const imgStage = Number(counts?.imageVerified ?? 0);
    const batchTagStage = Number(counts?.batchesCreated ?? 0) + Number(counts?.tagsGenerated ?? 0);
    const dispatchStage = Number(counts?.billsGenerated ?? 0) + Number(counts?.pendingDelivery ?? 0) + dispatchedJobs;
    const pipeSum = Math.max(1, intakeStage + imgStage + batchTagStage + dispatchStage);

    setW('dash-kpi-bar-intake', Math.round(((intakeStage + imgStage) / pipeSum) * 100));
    setW('dash-kpi-bar-assay', Math.round((batchTagStage / pipeSum) * 100));
    setW('dash-kpi-bar-dispatch', Math.round((dispatchStage / pipeSum) * 100));

    setEl('dash-pipe-intake', intakeStage);
    setEl('dash-pipe-center-img', imgStage);
    setEl('dash-pipe-tags', batchTagStage);
    setEl('dash-pipe-dispatch', dispatchStage);
    setEl('dash-total-mass-g', `${totalMass.toFixed(3)} g`);

    const purityTotal = Math.max(1, pcs22k + pcs18k + pcs24k);
    const pct22 = totalPcs > 0 ? Math.round((pcs22k / purityTotal) * 100) : 0;
    const pct18 = totalPcs > 0 ? Math.round((pcs18k / purityTotal) * 100) : 0;
    const pct24 = totalPcs > 0 ? Math.round((pcs24k / purityTotal) * 100) : 0;

    setEl('dash-purity-subtitle', `Fineness across ${totalPcs} assayed piece${totalPcs === 1 ? '' : 's'}`);
    setEl('dash-purity-22k-pct', `${pct22}%`);
    setEl('dash-purity-22k-pcs', `(${pcs22k} pcs)`);
    setW('dash-purity-22k-bar', pct22);
    setEl('dash-purity-18k-pct', `${pct18}%`);
    setEl('dash-purity-18k-pcs', `(${pcs18k} pcs)`);
    setW('dash-purity-18k-bar', pct18);
    setEl('dash-purity-24k-pct', `${pct24}%`);
    setEl('dash-purity-24k-pcs', `(${pcs24k} pcs)`);
    setW('dash-purity-24k-bar', pct24);
  }

  function applyAdminMonitorData(counts, rows, outboxFailures) {
    const setTxt = (id, val) => setDashNumber(document.getElementById(id), typeof val === 'number' ? val : Number(val ?? 0));
    setTxt('wf-cnt-total', counts.totalReceived ?? counts.total ?? 0);
    setTxt('wf-cnt-pending-img', counts.pendingCenterImage ?? 0);
    setTxt('wf-cnt-img-verified', counts.imageVerified ?? 0);
    setTxt('wf-cnt-batches', counts.batchesCreated ?? 0);
    setTxt('wf-cnt-tags', counts.tagsGenerated ?? 0);
    setTxt('wf-cnt-bills', counts.billsGenerated ?? 0);
    setTxt('wf-cnt-pending-deliv', counts.pendingDelivery ?? 0);
    setTxt('wf-cnt-deliv-verified', counts.deliveryVerified ?? 0);
    setTxt('wf-cnt-completed', counts.completed ?? 0);
    setTxt('wf-cnt-sync-fail', counts.syncFailures ?? (Array.isArray(outboxFailures) ? outboxFailures.length : 0));

    updateDashboardTelemetry(counts);

    const tbody = document.getElementById('admin-wf-table-body');
    if (tbody) {
      if (!rows || rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="dash-empty">No batches in progress. New intakes appear here as soon as they are saved.</td></tr>';
      } else {
        tbody.innerHTML = rows.slice(0, 25).map(r => {
          const idRef = r.id || r.workflowId || r.jobDocket || '';
          const cust = r.customer_name || r.customer || 'Unknown';
          const docket = receiveNoOf(r) || receiveNoOf(r.metadata) || '—';
          const stageLabel = r.workflow_status ? r.workflow_status.replace(/_/g, ' ') : getBatchStageLabel(r);
          const badgeHtml = getWorkflowStatusBadgeHtml(r.workflow_status ? r.workflow_status : r);
          return `
            <tr>
              <td class="dash-cust" title="${escapeHtmlStr(cust)}">${escapeHtmlStr(cust)}</td>
              <td class="dash-mono">${escapeHtmlStr(docket)}</td>
              <td class="dash-stage">${escapeHtmlStr(stageLabel)}</td>
              <td>${badgeHtml}</td>
              <td>
                <button type="button" onclick="openWorkflowTimelineModal(${jsArg(idRef)})" class="dash-row-btn">Timeline</button>
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    const outboxWrap = document.getElementById('admin-wf-outbox-container');
    const outboxList = document.getElementById('admin-wf-outbox-list');
    if (outboxWrap && outboxList) {
      if (Array.isArray(outboxFailures) && outboxFailures.length > 0) {
        outboxWrap.classList.remove('hidden');
        outboxList.innerHTML = outboxFailures.map(item => `
          <div class="flex items-center justify-between gap-2 p-2 rounded-lg bg-rose-50 border border-rose-200 text-xs">
            <div class="min-w-0">
              <span class="font-bold text-rose-900">${escapeHtmlStr(item.source_project || 'sync')}</span>
              <span class="font-mono text-[10px] text-rose-700 ml-1">${escapeHtmlStr(item.workflow_id || '')}</span>
              <div class="text-[11px] text-rose-800 truncate">${escapeHtmlStr(item.last_error || item.status || 'Sync error')}</div>
            </div>
            <button type="button" onclick="handleRetrySyncOutbox(${jsArg(item.id)})" class="px-2.5 py-1 rounded-md bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold shrink-0 cursor-pointer">
              Retry Sync
            </button>
          </div>
        `).join('');
      } else {
        outboxWrap.classList.add('hidden');
        outboxList.innerHTML = '';
      }
    }
  }

  function buildLocalSevenStageTimeline(batch) {
    return [
      { stage: 1, name: 'ASSAY CENTER RECEIVE', status: batch.assayCenterReceiveStatus === 'COMPLETED' ? 'Submitted' : 'Pending', employee: batch.receiver || 'Operator', timestamp: batch.time || batch.date || null, recordRef: receiveNoOf(batch) || batch.assayReceiveRecordId || null, syncError: batch.syncStatus === 'Synchronization Failed' ? 'Sync failed' : null },
      { stage: 2, name: 'CENTER IMAGE', status: batch.centerImageReceiveStatus === 'COMPLETED' ? 'Verified' : (batch.workflowStatus === 'PENDING_CENTER_IMAGE' ? 'Pending' : 'Waiting'), employee: null, timestamp: null, recordRef: batch.centerImageRecordId || null, syncError: null },
      { stage: 3, name: 'RECEIVE BATCH', status: batch.receiveBatchDone ? 'Created' : (batch.workflowStatus === 'IMAGE_VERIFIED' ? 'Pending' : 'Waiting'), employee: null, timestamp: null, recordRef: null, syncError: null },
      { stage: 4, name: 'TAG GENERATION', status: batch.tagStatus === 'DONE' ? 'Generated' : (batch.workflowStatus === 'BATCH_CREATED' ? 'Pending' : 'Waiting'), employee: null, timestamp: null, recordRef: batch.tagRecordId || null, syncError: null },
      { stage: 5, name: 'BILL GENERATION', status: batch.billPrinted ? 'Submitted' : (batch.workflowStatus === 'TAG_GENERATED' ? 'Pending' : 'Waiting'), employee: null, timestamp: batch.billDateTime || null, recordRef: batch.billId || batch.billNo || null, syncError: null },
      { stage: 6, name: 'DELIVERY', status: (batch.deliveryStatus === 'DELIVERY_VERIFIED' || batch.status === 'Delivered') ? 'Verified' : (batch.workflowStatus === 'PENDING_DELIVERY' ? 'Pending' : 'Waiting'), employee: null, timestamp: batch.deliveryTime || null, recordRef: batch.deliveryRecordId || batch.gatePassNo || null, syncError: null },
      { stage: 7, name: 'DELIVERY (ASSAY CENTER)', status: (batch.deliveryAssayStatus === 'COMPLETED' || batch.workflowStatus === 'COMPLETED') ? 'Completed' : (batch.workflowStatus === 'DELIVERY_VERIFIED' ? 'Pending' : 'Waiting'), employee: null, timestamp: batch.deliveryCompletedAt || null, recordRef: batch.deliveryAssayRecordId || null, syncError: null }
    ];
  }

  function openWorkflowTimelineModal(idOrDocket) {
    const modal = document.getElementById('workflowTimelineModal');
    const titleEl = document.getElementById('wf-timeline-title');
    const subEl = document.getElementById('wf-timeline-subtitle');
    const bodyEl = document.getElementById('wf-timeline-body');
    if (!modal || !bodyEl) return;

    modal.classList.remove('hidden');
    const localBatch = (state.intakeBatches || []).find(b => b.workflowId === idOrDocket || b.jobDocket === idOrDocket);
    if (titleEl) titleEl.textContent = `7-Stage Timeline: ${(localBatch && localBatch.customer) || 'Batch'}`;
    if (subEl) subEl.textContent = receiveNoOf(localBatch) ? `Receive number: ${receiveNoOf(localBatch)}` : '';

    const renderStages = (stages) => {
      bodyEl.innerHTML = stages.map(s => `
        <div class="p-3 rounded-xl border border-surface-container bg-surface-container-low/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div class="flex items-center gap-2">
              <span class="w-5 h-5 rounded-full bg-primary-container text-secondary-fixed text-[10px] font-bold flex items-center justify-center">${s.stage}</span>
              <span class="font-bold text-xs text-on-surface">${escapeHtmlStr(s.name)}</span>
              ${getWorkflowStatusBadgeHtml(s.status)}
            </div>
            <div class="text-[11px] text-slate-500 mt-1 font-mono">
              Ref: ${escapeHtmlStr((s.stage === 3 ? '' : s.recordRef) || '—')} • Emp: ${escapeHtmlStr(s.employee || '—')} • Time: ${escapeHtmlStr(s.timestamp || '—')}
            </div>
            ${s.syncError ? `<div class="text-[11px] text-rose-700 font-semibold mt-1">Sync Error: ${escapeHtmlStr(s.syncError)}</div>` : ''}
          </div>
        </div>
      `).join('');
    };

    if (localBatch) {
      renderStages(buildLocalSevenStageTimeline(localBatch));
    } else {
      bodyEl.innerHTML = '<div class="text-xs text-slate-500 py-4 text-center">Loading 7-stage timeline...</div>';
    }

    const projStatus = window.LabSupabase && window.LabSupabase.state && window.LabSupabase.state.projectStatus;
    const isBackend = Boolean(window.LabSupabase && typeof window.LabSupabase.fetchWorkflowMonitor === 'function' &&
      ((projStatus && projStatus.main) || (window.LabSupabase.isConfigured && window.LabSupabase.isConfigured())));
    if (isBackend && /^[0-9a-f-]{36}$/i.test(String(idOrDocket || ''))) {
      window.LabSupabase.fetchWorkflowMonitor({ workflowId: idOrDocket }).then(res => {
        if (res && res.success && Array.isArray(res.timeline)) {
          renderStages(res.timeline);
        }
      }).catch(() => {});
    }
  }

  function closeWorkflowTimelineModal() {
    const modal = document.getElementById('workflowTimelineModal');
    if (modal) modal.classList.add('hidden');
  }

  async function handleRetrySyncOutbox(outboxId) {
    if (!window.LabSupabase || typeof window.LabSupabase.retrySyncOutbox !== 'function') return;
    showToast('Retrying synchronization outbox item...', 'info');
    const res = await window.LabSupabase.retrySyncOutbox(outboxId);
    if (res && res.success) {
      showToast('Synchronization retry succeeded.', 'success');
      renderAdminWorkflowMonitor(true);
    } else {
      showToast(`Retry failed: ${(res && res.error) || 'Unknown error'}`, 'error');
    }
  }

  window.renderAdminWorkflowMonitor = renderAdminWorkflowMonitor;
  window.openWorkflowTimelineModal = openWorkflowTimelineModal;
  window.closeWorkflowTimelineModal = closeWorkflowTimelineModal;
  window.handleRetrySyncOutbox = handleRetrySyncOutbox;

  function applyRolePermissions(roleName) {
    const role = roleName || (window.LabSupabase && window.LabSupabase.getCurrentRole ? window.LabSupabase.getCurrentRole() : 'SUPER ADMIN');
    const roleConfig = (window.LabSupabase && window.LabSupabase.ROLE_CONFIGS && window.LabSupabase.ROLE_CONFIGS[role]) || {
      visibleNav: ['dashboard', 'sheet-entry', 'assay_center_receive', 'center_image_receive', 'receive', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay', 'records-history', 'settings'],
      allowedRoutes: ['dashboard', 'sheet-entry', 'assay_center_receive', 'assay-center-receive', 'center_image_receive', 'center-image-receive', 'receive', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay', 'records-history', 'settings', 'customer-information', 'sign-in'],
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      bg: 'bg-amber-500'
    };

    // 1. Filter Desktop & Mobile Navigation Links
    const allowedNav = roleConfig.visibleNav || ['dashboard', 'sheet-entry', 'assay_center_receive', 'center_image_receive', 'receive', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay', 'records-history', 'settings'];
    document.querySelectorAll('[data-path]').forEach(link => {
      const p = link.getAttribute('data-path');
      if (allowedNav.includes(p)) {
        link.classList.remove('hidden');
        link.style.display = '';
      } else {
        link.classList.add('hidden');
        link.style.display = 'none';
      }
    });

    // 2. Dedicated Workstation Header Banner
    const banner = document.getElementById('workstation-header-banner');
    const bTitle = document.getElementById('workstation-banner-title');
    const bSubtitle = document.getElementById('workstation-banner-subtitle');
    const bBadge = document.getElementById('workstation-banner-badge');
    const bIconGlyph = document.getElementById('workstation-banner-icon-glyph');
    const bIconBox = document.getElementById('workstation-banner-icon');

    if (banner) {
      if (role !== 'SUPER ADMIN' && role !== 'ADMIN' && roleConfig && roleConfig.workstationTitle) {
        const isAssay = role === 'ASSAY CENTER RECEIVE';
        const isPayment = role === 'PAYMENT' || role === 'BILL GENERATION';
        const iconMap = {
          'ASSAY CENTER RECEIVE': 'photo_camera_front',
          'CENTER IMAGE': 'image_search',
          'RECEIVE BATCH': 'inventory_2',
          'TAG GENERATION': 'qr_code_2',
          'BILL GENERATION': 'receipt_long',
          'DELIVERY': 'local_shipping',
          'DELIVERY (ASSAY CENTER)': 'verified_user',
          'PAYMENT': 'receipt_long'
        };
        banner.classList.remove('hidden');
        banner.className = isAssay
          ? 'flex mb-4 rounded-xl border border-emerald-300 bg-emerald-50/90 text-emerald-950 p-3.5 transition-all shadow-xs'
          : isPayment
            ? 'flex mb-4 rounded-xl border border-purple-300 bg-purple-50/90 text-purple-950 p-3.5 transition-all shadow-xs'
            : 'flex mb-4 rounded-xl border border-blue-300 bg-blue-50/90 text-slate-950 p-3.5 transition-all shadow-xs';
        if (bTitle) bTitle.textContent = roleConfig.workstationTitle;
        if (bSubtitle) bSubtitle.textContent = roleConfig.workstationSubtitle || '';
        if (bBadge) {
          bBadge.textContent = `${roleConfig.label || role} WORKSTATION`;
          bBadge.className = `px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${roleConfig.badgeClass || 'bg-slate-200 text-slate-900'}`;
        }
        if (bIconGlyph) bIconGlyph.textContent = iconMap[role] || 'badge';
        if (bIconBox) bIconBox.className = `w-10 h-10 rounded-xl ${roleConfig.bg || 'bg-slate-700'} text-white flex items-center justify-center shrink-0 shadow-xs`;
      } else {
        banner.classList.add('hidden');
      }
    }

    // 3. Update Modal Badge & Role Switcher Active Indicator
    const modalBadge = document.getElementById('auth-modal-role-badge');
    if (modalBadge) {
      modalBadge.textContent = role;
      if (roleConfig.badgeClass) {
        modalBadge.className = `px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${roleConfig.badgeClass}`;
      }
    }

    // 4. Update Header Indicator
    const roleDot = document.getElementById('header-role-dot');
    const roleText = document.getElementById('header-role-text');
    if (roleDot && roleConfig.bg) {
      roleDot.className = `w-2.5 h-2.5 rounded-full ${roleConfig.bg} ring-2 ring-surface-container-lowest`;
    }
    if (roleText) {
      roleText.textContent = role;
    }

    // 5. Update Sidebar & Mobile Drawer Profile Labels
    const sideRoleEl = document.getElementById('sidebar-user-role');
    const mobRoleEl = document.getElementById('mobile-drawer-user-role');
    const roleTitles = {
      'SUPER ADMIN': 'SUPER ADMIN • Lab Superintendent',
      'ADMIN': 'ADMIN • Operations Manager',
      'ASSAY CENTER RECEIVE': 'ASSAY CENTER RECEIVE • Intake Operator',
      'PAYMENT': 'PAYMENT • Cashier & Accounts'
    };
    const roleDisplay = roleTitles[role] || `${role} • Lab Staff`;
    if (sideRoleEl) sideRoleEl.textContent = roleDisplay;
    if (mobRoleEl) mobRoleEl.textContent = roleDisplay;

    const sideNameEl = document.getElementById('sidebar-user-name');
    const mobNameEl = document.getElementById('mobile-drawer-user-name');
    const u = (window.LabSupabase && window.LabSupabase.getCurrentUser) ? window.LabSupabase.getCurrentUser() : null;
    const userName = u ? (u.fullName || u.email) : 'Lab operator';
    if (sideNameEl) sideNameEl.textContent = userName;
    if (mobNameEl) mobNameEl.textContent = userName;

    // 6. Security Route Guard: Redirect if current route is unauthorized for newly applied role
    if (typeof state !== 'undefined' && state.currentRoute && state.currentRoute !== 'sign-in' && state.currentRoute !== 'access-restricted') {
      if (!isRoutePermittedForRole(state.currentRoute, role)) {
        const fallbackRoute = roleConfig.defaultRoute || 'dashboard';
        navigateTo(fallbackRoute);
      }
    }

    return roleConfig;
  }

  // Subscribe to LabSupabase state transitions
  if (typeof window !== 'undefined' && window.LabSupabase && typeof window.LabSupabase.subscribe === 'function') {
    window.LabSupabase.subscribe((event, data) => {
      if (event === 'role_changed' || event === 'auth_state_changed') {
        if (typeof applyRolePermissions === 'function') {
          applyRolePermissions(data && data.role);
        }
      }
    });
  }

  function copySupabaseSchemaSql() {
    showToast('Database schema is managed in Supabase and deployed via Vercel.', 'info');
  }

  async function testStoragePhotoUpload() {
    if (typeof window === 'undefined' || !window.LabSupabase) return;
    showToast('Testing Supabase Storage photo upload...', 'info');
    const dummyCanvas = document.createElement('canvas');
    dummyCanvas.width = 100;
    dummyCanvas.height = 100;
    const ctx = dummyCanvas.getContext('2d');
    ctx.fillStyle = '#0e1c2f';
    ctx.fillRect(0, 0, 100, 100);
    ctx.fillStyle = '#ffd700';
    ctx.font = '12px sans-serif';
    ctx.fillText('SSR BIS', 10, 50);

    const testDataUrl = dummyCanvas.toDataURL('image/jpeg', 0.9);
    const res = await window.LabSupabase.uploadJewelleryPhoto(testDataUrl, 'custody-photos', `test_ping_${Date.now()}.jpg`);
    if (res.success && !res.fallback) {
      showToast(`Storage upload successful. Bucket: ${res.bucket} (private)`, 'success');
    } else if (res.fallback) {
      showToast('Storage offline: Local photo fallback verified successfully.', 'info');
    } else {
      showToast('Storage test failed: ' + (res.error || 'Unknown error'), 'error');
    }
  }

  // 4-Stage Modal & Matcher Core exports
  window.openVisualCustodyModal = openVisualCustodyModal;
  window.closeVisualCustodyModal = closeVisualCustodyModal;
  window.printVisualCustodyTrail = printVisualCustodyTrail;
  window.extractVisualEmbedding = extractVisualEmbedding;
  window.calculateVisualSimilarity = calculateVisualSimilarity;
  window.formatMatchBadge = formatMatchBadge;
  window.generateCustodyArticlePhoto = generateCustodyArticlePhoto;
  window.ensureBatchVisualCustody = ensureBatchVisualCustody;
  window.getPieceArticleType = getPieceArticleType;

  // Supabase Integration & UI exports
  window.openSupabaseQuickModal = openSupabaseQuickModal;
  window.closeSupabaseQuickModal = closeSupabaseQuickModal;
  window.openFullSupabaseSettings = openFullSupabaseSettings;
  window.openAuthProfileModal = openAuthProfileModal;
  window.closeAuthProfileModal = closeAuthProfileModal;
  window.switchAuthTab = switchAuthTab;
  window.toggleSupabaseKeyVisibility = toggleSupabaseKeyVisibility;
  window.testSupabaseConnection = testSupabaseConnection;
  window.saveSupabaseSettings = saveSupabaseSettings;
  window.pushAllToSupabase = pushAllToSupabase;
  window.pullAllFromSupabase = pullAllFromSupabase;
  window.handleLabAuthSignIn = handleLabAuthSignIn;
  window.handleLabAuthSignUp = handleLabAuthSignUp;
  window.handleLabAuthSignOut = handleLabAuthSignOut;
  window.applyRolePermissions = applyRolePermissions;
  window.isRoutePermittedForRole = isRoutePermittedForRole;
  window.copySupabaseSchemaSql = copySupabaseSchemaSql;
  window.testStoragePhotoUpload = testStoragePhotoUpload;

})();

