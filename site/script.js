/* Круг · веломастерская — логика расчёта и проверка формы.
   Заявка уходит через сервис Web3Forms и приходит владельцу
   письмом с темой «Заявка на обслуживание велосипеда».
   Локальный предпросмотр (localhost / file:) работает в демо-режиме:
   отправки по сети нет, показывается только пометка проверки. */

(() => {
  'use strict';

  const isDemo =
    location.protocol === 'file:' ||
    ['localhost', '127.0.0.1', ''].includes(location.hostname);

  const boxes = Array.from(document.querySelectorAll('.service__box'));
  const totalEl = document.getElementById('total');
  const totalField = document.getElementById('field-total');
  const servicesField = document.getElementById('field-services');
  const hintEl = document.getElementById('hint');
  const form = document.getElementById('request');
  const nameEl = document.getElementById('name');
  const contactEl = document.getElementById('contact');
  const errServices = document.getElementById('err-services');
  const errName = document.getElementById('err-name');
  const errContact = document.getElementById('err-contact');
  const successEl = document.getElementById('success');
  const successTitle = document.getElementById('success-title');
  const successNote = document.getElementById('success-note');
  const sendErrorEl = document.getElementById('send-error');
  const submitBtn = form.querySelector('button[type="submit"]');

  let attempted = false; // пока не было попытки отправки — поля не ругаются

  const formatRub = (n) => n.toLocaleString('ru-RU') + '\u00A0₽';

  const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const digitCount = (v) => v.replace(/\D/g, '').length;

  const validName = () => nameEl.value.trim().length > 0;

  const contactError = () => {
    const v = contactEl.value.trim();
    if (!v) return 'Укажите телефон или почту';
    if (isEmail(v)) return '';
    // Телефон: 10 цифр без кода страны или 11 цифр, начинающихся с 7/8
    const digits = digitCount(v);
    const onlyDigits = v.replace(/\D/g, '');
    if (digits === 11 && !/^[78]/.test(onlyDigits)) {
      return 'Российский номер начинается с +7 или 8';
    }
    // 10 цифр, начинающихся с 7/8 — это обрезанный 11-значный номер, а не номер без кода страны
    if (digits === 10 && /^[78]/.test(onlyDigits)) {
      return 'Похоже, в номере не хватает одной цифры: проверьте его';
    }
    if (digits === 10 || digits === 11) return '';
    return 'В номере должно быть 10 или 11 цифр, или укажите почту';
  };

  const recalc = () => {
    const sum = boxes.reduce((s, b) => s + (b.checked ? Number(b.dataset.price) : 0), 0);
    const chosen = boxes.filter((b) => b.checked).map((b) => b.value);
    totalEl.textContent = formatRub(sum);
    totalField.value = formatRub(sum); // уходит в письмо
    servicesField.value = chosen.join(', '); // список услуг для письма
    hintEl.hidden = sum !== 0;
    return sum;
  };

  const setFieldError = (input, errEl, message) => {
    errEl.textContent = message || errEl.textContent; // сохраняем дефолтный текст
    errEl.hidden = !message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    input.closest('.field').classList.toggle('is-invalid', Boolean(message));
  };

  const validate = ({ focus = false } = {}) => {
    const servicesOk = boxes.some((b) => b.checked);
    errServices.hidden = servicesOk;

    const nameMsg = validName() ? '' : 'Укажите имя';
    setFieldError(nameEl, errName, nameMsg);

    const contactMsg = contactError();
    setFieldError(contactEl, errContact, contactMsg);

    if (focus && (!servicesOk || nameMsg || contactMsg)) {
      if (!servicesOk) {
        boxes[0].focus();
      } else if (nameMsg) {
        nameEl.focus();
      } else {
        contactEl.focus();
      }
    }
    return servicesOk && !nameMsg && !contactMsg;
  };

  const hideResult = () => {
    successEl.hidden = true;
    sendErrorEl.hidden = true;
  };

  const showResult = (title, note) => {
    successTitle.textContent = title;
    successNote.textContent = note;
    successEl.hidden = false;
  };

  // Мгновенный пересчёт при каждом нажатии
  boxes.forEach((b) => {
    b.addEventListener('change', () => {
      recalc();
      hideResult();
      if (attempted) validate();
    });
  });

  // После первой попытки отправки ошибки исчезают сразу при исправлении
  [nameEl, contactEl].forEach((el) => {
    el.addEventListener('input', () => {
      hideResult();
      if (attempted) validate();
    });
  });

  const sendToWeb3Forms = async () => {
    // Ключ доступа добавляет серверная функция /api/send — в браузере его нет
    const payload = {
      subject: 'Заявка на обслуживание велосипеда',
      from_name: 'Лендинг «Круг»',
      'Имя': nameEl.value,
      'Телефон или почта': contactEl.value,
      'Услуги': servicesField.value,
      'Итоговая сумма': totalField.value,
    };
    const response = await fetch('/api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success !== true) {
      throw new Error('send failed: ' + response.status + ' ' + (data.message || ''));
    }
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    attempted = true;
    hideResult();
    if (!validate({ focus: true })) return;

    if (isDemo) {
      showResult(
        'Проверка пройдена',
        'Локальный предпросмотр: на опубликованном сайте заявка уйдёт на почту владельцу.',
      );
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Отправляем…';
    try {
      await sendToWeb3Forms();
      showResult('Заявка отправлена', 'Мы свяжемся с вами, чтобы договориться о деталях.');
    } catch {
      sendErrorEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Оставить заявку';
    }
  });

  // Переключатель тёмной темы: меняет html[data-theme] и запоминает выбор
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const root = document.documentElement;
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try {
        localStorage.setItem('theme', next);
      } catch {
        /* приватный режим — тема просто не запомнится */
      }
      themeBtn.setAttribute(
        'aria-label',
        next === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему',
      );
    });
  }

  // Анимация при прокрутке в обе стороны: блок проявляется, когда попадает
  // в экран, и гаснет, когда выходит из него. Элементы внутри групп
  // [data-reveal-stagger] анимируются с задержкой одна за другой
  const revealGroups = document.querySelectorAll('[data-reveal-stagger]');
  revealGroups.forEach((group) => {
    Array.from(group.children).forEach((child, i) => {
      child.style.setProperty('--rd', (i * 160) + 'ms');
    });
  });

  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length > 0) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        entry.target.classList.toggle('is-visible', entry.isIntersecting);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach((el) => observer.observe(el));
  } else {
    // Запасной путь: без IntersectionObserver показываем всё сразу
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // Кнопка «Наверх»: появляется после прокрутки (порог 400 px), возвращает к началу
  const toTop = document.getElementById('to-top');
  if (toTop) {
    const syncToTop = () => {
      toTop.hidden = window.scrollY < 400;
    };
    window.addEventListener('scroll', syncToTop, { passive: true });
    syncToTop();
    toTop.addEventListener('click', () => {
      const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  recalc();
})();
