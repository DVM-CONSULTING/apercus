/* Formulaire de demande de devis.
 * Avec l'adresse du service de réception (data-endpoint), la demande part vraiment : bd-formulaire.js (kit Belle
 * Devanture) signale l’envoi au kit SEULEMENT après la réponse { ok: true }, et l’échec sinon.
 * Sans adresse (aperçu), le formulaire prépare un e-mail à envoyer. */
(function () {
  'use strict';
  var form = document.getElementById('devis-form');
  if (!form) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var retour = $('[data-form-retour]', form);
  var envoi = $('button[type=submit]', form);
  var ts = $('input[name=_ts]', form);
  if (ts) ts.value = String(Date.now());
  var valeur = function (nom) { var c = form.elements[nom]; return c && c.value ? String(c.value).trim() : ''; };
  var choix = function (nom) { var c = form.querySelector('input[name="' + nom + '"]:checked'); return c ? c.value : ''; };
  var message = '';
  var photos = $('#photos-demande', form);
  var cle = null;
  var modification = 0;
  form.addEventListener('input', function () { modification++; cle = null; });
  if (photos) photos.addEventListener('change', function () {
    var fichiers = Array.from(photos.files || []);
    photos.setCustomValidity(fichiers.length > 5 || fichiers.some(function (f) { return f.size > 2 * 1024 * 1024; })
      ? 'Choisissez au plus cinq photos de 2 Mio chacune.' : '');
  });

  function champTechnique(nom, contenu) {
    var champ = form.elements[nom];
    if (!champ) {
      champ = document.createElement('input');
      champ.type = 'hidden';
      champ.name = nom;
      form.appendChild(champ);
    }
    champ.value = contenu;
  }

  function expedier(endpoint, options) {
    var fichiers = photos ? Array.from(photos.files || []) : [];
    options.signal = AbortSignal.timeout(fichiers.length ? 60000 : 15000);
    if (fichiers.length) {
      var corps = new FormData();
      options.body.forEach(function (contenu, nom) { corps.append(nom, contenu); });
      fichiers.forEach(function (fichier) { corps.append('photos', fichier); });
      options.body = corps;
    }
    return window.fetch(endpoint, options);
  }

  function montrer(texte, ok) {
    retour.textContent = texte;
    retour.hidden = false;
    retour.setAttribute('role', ok ? 'status' : 'alert');
    retour.scrollIntoView({ block: 'nearest' });
  }

  function preparerCourriel(erreur) {
    var alerte = $('[data-repli-erreur]');
    alerte.textContent = erreur || '';
    alerte.hidden = !erreur;
    var lignes = [
      'Bonjour CLT Terrassement,', '', 'Je souhaite un devis.', '',
      'Nom : ' + valeur('nom'), 'E-mail : ' + valeur('email'),
      valeur('telephone') ? 'Téléphone : ' + valeur('telephone') : '',
      'Type de travaux : ' + choix('travaux'), 'Commune du chantier : ' + valeur('commune'),
      'Délai souhaité : ' + valeur('delai'), 'Permis de construire : ' + choix('permis'), '',
      'Précisions :', valeur('message'), '', 'Merci,', valeur('nom')
    ].filter(function (l, i, t) { return l !== '' || (t[i - 1] !== '' && t[i - 1] !== undefined); });
    message = lignes.join('\n');
    $('#quote-summary').textContent = message;
    $('#send-email').href = 'mailto:sarl.clt@orange.fr?subject=' + encodeURIComponent('Demande de devis — ' + choix('travaux')) + '&body=' + encodeURIComponent(message);
    $('#copy-feedback').textContent = photos && photos.files.length
      ? 'Ajoutez vos photos en pièce jointe dans votre messagerie avant l’envoi.' : '';
    $('#quote-dialog').showModal();
  }

  // Messages d'erreur clairs, champ par champ (le navigateur seul les donne dans sa langue et sans repère)
  var MESSAGES = {
    travaux: 'Choisissez un type de travaux.', commune: 'Indiquez la commune du chantier.', permis: 'Indiquez où en est votre permis de construire.',
    message: 'Décrivez votre projet en quelques lignes.', nom: 'Indiquez votre nom.',
    email: 'Indiquez une adresse e-mail valide, par exemple vous@exemple.fr.', consentement: 'Cochez la case pour que nous puissions utiliser ces informations.'
  };
  function champsDe(nom) { return Array.prototype.slice.call(form.querySelectorAll('[name="' + nom + '"]')); }
  function effacer(nom) {
    var zone = form.querySelector('[data-erreur="' + nom + '"]');
    if (zone) { zone.hidden = true; zone.textContent = ''; }
    champsDe(nom).forEach(function (c) { c.removeAttribute('aria-invalid'); });
  }
  function verifier() {
    var premier = null;
    Object.keys(MESSAGES).forEach(function (nom) {
      var champs = champsDe(nom);
      if (!champs.length) return;
      var ok = champs[0].type === 'radio' ? champs.some(function (c) { return c.checked; })
        : champs[0].type === 'checkbox' ? champs[0].checked
        : champs[0].value.trim() !== '' && champs[0].checkValidity();
      effacer(nom);
      if (ok) return;
      var zone = form.querySelector('[data-erreur="' + nom + '"]');
      if (zone) { zone.textContent = MESSAGES[nom]; zone.hidden = false; }
      champs.forEach(function (c) { c.setAttribute('aria-invalid', 'true'); });
      if (!premier) premier = champs[0];
    });
    if (premier) {
      premier.scrollIntoView({ block: 'center' });
      try { premier.focus({ preventScroll: true }); } catch (_) { premier.focus(); }
    }
    return !premier;
  }
  Object.keys(MESSAGES).forEach(function (nom) {
    champsDe(nom).forEach(function (c) { ['input', 'change'].forEach(function (ev) { c.addEventListener(ev, function () { effacer(nom); }); }); });
  });

  form.addEventListener('submit', function (evenement) {
    evenement.preventDefault();
    if (!verifier()) return;
    if (!form.reportValidity()) return;
    retour.hidden = true;
    if (form.dataset.endpoint && window.bdFormulaire) {
      envoi.disabled = true;
      montrer("Envoi de la demande en cours…", true);
      if (!cle && window.crypto && window.crypto.randomUUID) cle = window.crypto.randomUUID();
      if (cle) champTechnique('_id', cle);
      champTechnique('_page', location.pathname);
      champTechnique('_source', new URLSearchParams(location.search).get('utm_source') || '');
      var referent = '';
      try { if (document.referrer) referent = new URL(document.referrer).origin; } catch (_) {}
      champTechnique('_referent', referent);
      var version = modification;
      window.bdFormulaire.envoyer(form, expedier).then(function (resultat) {
        envoi.disabled = false;
        if (resultat.ok) {
          montrer('Merci, votre demande a été reçue. CLT Terrassement vous répond par e-mail.', true);
          if (modification === version) {
            form.reset();
            cle = null;
            if (ts) ts.value = String(Date.now());
          }
        } else {
          var erreur = resultat.erreurs.join(' ') || 'Le site n’a pas pu confirmer la réception de votre demande.';
          montrer(erreur + ' Réessayez ou envoyez la demande par e-mail.', false);
          preparerCourriel(erreur);
        }
      });
      return;
    }
    if (typeof window.bdFormFailed === 'function') window.bdFormFailed(form.dataset.bdForm);
    preparerCourriel();
  });

  var copier = $('#copy-request');
  if (copier) copier.addEventListener('click', function () {
    var ok = function () { $('#copy-feedback').textContent = 'Demande copiée. Vous pouvez la coller dans votre messagerie.'; };
    var repli = function () {
      var r = document.createRange(); r.selectNodeContents($('#quote-summary'));
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      $('#copy-feedback').textContent = 'Le texte est sélectionné. Utilisez Copier pour le récupérer.';
    };
    if (navigator.clipboard) navigator.clipboard.writeText(message).then(ok, repli); else repli();
  });
  document.querySelectorAll('.dialog-close').forEach(function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });
  document.querySelectorAll('dialog').forEach(function (d) {
    d.addEventListener('click', function (e) {
      if (e.target !== d) return;
      var r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
  });
})();
