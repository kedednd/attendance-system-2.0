/**
 * AttendFlow - Sonner-Inspired Toast Notifications & SweetAlert2 Wrappers
 */
(function(window) {
  'use strict';
  
  function getToaster() {
    let container = document.getElementById('sonnerToaster');
    if (!container) {
      container = document.createElement('div');
      container.id = 'sonnerToaster';
      container.className = 'sonner-toaster';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }
  
  const ICONS = {
    success: '<i class="ph-fill ph-check-circle"></i>',
    error: '<i class="ph-fill ph-x-circle"></i>',
    warning: '<i class="ph-fill ph-warning-circle"></i>',
    info: '<i class="ph-fill ph-info"></i>',
  };
  
  function showToast({ type = 'info', title = '', description = '', duration = 3400 }) {
    const toaster = getToaster();
    
    while (toaster.children.length >= 3) {
      toaster.firstElementChild.remove();
    }
    
    const toast = document.createElement('div');
    toast.className = `sonner-toast sonner-toast--${type}`;
    toast.innerHTML = `
      <div class="sonner-toast__icon">${ICONS[type] || ICONS.info}</div>
      <div class="sonner-toast__content">
        <div class="sonner-toast__title">${escapeHtml(title)}</div>
        ${description ? `<div class="sonner-toast__desc">${escapeHtml(description)}</div>` : ''}
      </div>
      <button type="button" class="sonner-toast__close" aria-label="Close notification">
        <i class="ph ph-x"></i>
      </button>
    `;
    
    const closeBtn = toast.querySelector('.sonner-toast__close');
    const dismiss = () => {
      toast.classList.remove('is-visible');
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 260);
    };
    
    closeBtn.addEventListener('click', dismiss);
    toaster.appendChild(toast);
    
    requestAnimationFrame(() => {
      requestAnimationFrame(() => toast.classList.add('is-visible'));
    });
    
    if (duration > 0) {
      setTimeout(dismiss, duration);
    }
  }
  
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  
  window.Notify = {
    success(title, description = '') {
      showToast({ type: 'success', title, description });
    },
    error(title, description = '') {
      showToast({ type: 'error', title, description });
    },
    warning(title, description = '') {
      showToast({ type: 'warning', title, description });
    },
    info(title, description = '') {
      showToast({ type: 'info', title, description });
    },
    
    async confirm({
      title = 'Are you sure?',
      text = '',
      confirmText = 'Confirm',
      cancelText = 'Cancel',
      danger = false,
      icon = 'question',
    } = {}) {
      if (typeof window.Swal === 'undefined') {
        return window.confirm(`${title}\n${text}`);
      }
      const res = await window.Swal.fire({
        title,
        text,
        icon,
        showCancelButton: true,
        confirmButtonText: confirmText,
        cancelButtonText: cancelText,
        reverseButtons: true,
        customClass: {
          popup: 'attendflow-swal',
          confirmButton: danger ? 'is-danger' : '',
        },
      });
      return res.isConfirmed;
    },
    
    async alert({ title = 'Notice', text = '', icon = 'info', confirmText = 'OK' } = {}) {
      if (typeof window.Swal === 'undefined') {
        window.alert(`${title}\n${text}`);
        return;
      }
      return window.Swal.fire({
        title,
        text,
        icon,
        confirmButtonText: confirmText,
        customClass: {
          popup: 'attendflow-swal',
        },
      });
    },
  };
})(window);// notifications.js — add application logic here.
