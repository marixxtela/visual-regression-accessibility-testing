// Trivial behavior: modal open/close + a contact form that pretends to validate.
(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  function trapFocus(container, e) {
    const focusable = container.querySelectorAll(
      'a[href], button:not([disabled]), input, textarea, select, [tabindex]:not([tabindex="-1"])',
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (e.key !== 'Tab') return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function initModal() {
    const trigger = document.querySelector('[data-modal-open]');
    const backdrop = document.querySelector('.modal-backdrop');
    if (!trigger || !backdrop) return;
    const closeButtons = backdrop.querySelectorAll('[data-modal-close]');
    let lastFocused = null;

    function open() {
      lastFocused = document.activeElement;
      backdrop.dataset.open = 'true';
      const firstFocusable = backdrop.querySelector('button, [href], input, textarea, select');
      if (firstFocusable) firstFocusable.focus();
    }
    function close() {
      backdrop.dataset.open = 'false';
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }

    trigger.addEventListener('click', open);
    closeButtons.forEach((b) => b.addEventListener('click', close));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
    document.addEventListener('keydown', (e) => {
      if (backdrop.dataset.open !== 'true') return;
      if (e.key === 'Escape') close();
      trapFocus(backdrop, e);
    });
  }

  function initContactForm() {
    const form = document.querySelector('form#contact-form');
    if (!form) return;
    const status = form.querySelector('[data-form-status]');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = form.querySelector('input[name="email"]');
      const message = form.querySelector('textarea[name="message"]');
      const errors = form.querySelectorAll('.error');
      errors.forEach((el) => (el.textContent = ''));

      let ok = true;
      if (!email.value || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) {
        email.setAttribute('aria-invalid', 'true');
        email.parentElement.querySelector('.error').textContent = 'Enter a valid email address.';
        ok = false;
      } else {
        email.setAttribute('aria-invalid', 'false');
      }
      if (!message.value || message.value.trim().length < 10) {
        message.setAttribute('aria-invalid', 'true');
        message.parentElement.querySelector('.error').textContent =
          'Message must be at least 10 characters.';
        ok = false;
      } else {
        message.setAttribute('aria-invalid', 'false');
      }

      if (ok) {
        status.textContent = 'Thanks. We will be in touch within one business day.';
        form.reset();
      } else {
        status.textContent = '';
      }
    });
  }

  ready(() => {
    initModal();
    initContactForm();
  });
})();
