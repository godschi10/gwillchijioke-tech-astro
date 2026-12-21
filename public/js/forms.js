/**
 * TA-6 — contact + newsletter forms → gwill-tech-forms worker.
 *
 * One submit listener per form (native Enter still submits; preventDefault
 * stops the old admin-ajax POST that GitHub Pages answers with 405).
 * States use the classes the theme CSS already has:
 *   .gwill-form__submit.is-sending   (loading spinner, button width frozen)
 *   .gwill-form__status.is-visible.is-success | .is-error  (role=alert)
 * Fields are read by name first, then by the captured ids (the contact
 * textarea and topic select only had ids in some captures). The topic select
 * is sent as `topic` (worker accepts it since v0.1.0+d8f6cd33).
 */
(function () {
  'use strict';

  var ENDPOINT = 'https://gwill-tech-forms.gwill.workers.dev/contact';
  var COPY = {
    contactOk: "Message sent — I'll reply within two working days.",
    newsletterOk: "You're subscribed — check your inbox for the next guide.",
    rateLimited: 'Too many submissions from this connection — try again in an hour.',
    network: "Couldn't send — check your connection and try again.",
    generic: 'Something went wrong — please try again.',
  };
  var ERRORS = {
    'invalid-email': 'Check the email address.',
    'missing-name': 'Add your name.',
    'missing-message': 'Add a message.',
    'body-too-large': 'That message is too long — shorten it and try again.',
    'invalid-form': COPY.generic,
    'invalid-json': COPY.generic,
  };

  function fieldValue(form, selector) {
    var el = form.querySelector(selector);
    return el ? String(el.value || '').trim() : '';
  }

  function setStatus(form, message, kind) {
    var el = form.querySelector('.gwill-form__status');
    if (!el) return;
    el.textContent = message;
    el.classList.remove('is-success', 'is-error');
    el.classList.add('is-visible', kind === 'success' ? 'is-success' : 'is-error');
    if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
  }

  function clearStatus(form) {
    var el = form.querySelector('.gwill-form__status');
    if (!el) return;
    el.textContent = '';
    el.classList.remove('is-visible', 'is-success', 'is-error');
  }

  function wire(form, isNewsletter) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var button = form.querySelector('.gwill-form__submit, button[type="submit"]');
      if (button && button.disabled) return;

      var hp = form.querySelector('input[name^="gwill_hp_"]');
      var payload = {
        form: isNewsletter ? 'newsletter' : 'contact',
        email: fieldValue(form, 'input[name="gwill_email"], input[type="email"]'),
        page: window.location.pathname,
        hp: hp ? String(hp.value || '') : '',
      };
      if (!isNewsletter) {
        payload.name = fieldValue(form, '[name="gwill_name"], #name_gwill-routed-1');
        payload.message = fieldValue(form, 'textarea[name="gwill_message"], #message_gwill-routed-1, textarea');
        payload.topic = fieldValue(form, '#type_gwill-routed-1, select[name="gwill_inquiry_type"], select');
      }

      var width = button ? button.offsetWidth : 0;
      if (button) {
        button.style.minWidth = width + 'px';
        button.disabled = true;
        button.classList.add('is-sending');
        button.setAttribute('aria-busy', 'true');
      }
      clearStatus(form);

      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (res) {
          return res
            .json()
            .catch(function () { return {}; })
            .then(function (data) { return { res: res, data: data }; });
        })
        .then(function (out) {
          if (out.res.ok && out.data && out.data.ok) {
            form.reset();
            setStatus(form, isNewsletter ? COPY.newsletterOk : COPY.contactOk, 'success');
            return;
          }
          if (out.res.status === 429) {
            setStatus(form, COPY.rateLimited, 'error');
            return;
          }
          var code = out.data && out.data.error;
          setStatus(form, (code && ERRORS[code]) || COPY.generic, 'error');
        })
        .catch(function () {
          setStatus(form, COPY.network, 'error');
        })
        .then(function () {
          if (!button) return;
          button.disabled = false;
          button.classList.remove('is-sending');
          button.removeAttribute('aria-busy');
          button.style.minWidth = '';
        });
    });
  }

  var forms = document.querySelectorAll('.gwill-form--routed, .nl-form');
  Array.prototype.forEach.call(forms, function (form) {
    var isNewsletter = form.classList.contains('gwill-form--newsletter') || form.classList.contains('nl-form');
    wire(form, isNewsletter);
  });
})();
