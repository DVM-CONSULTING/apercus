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

  function montrer(texte, ok) {
    retour.textContent = texte;
    retour.hidden = false;
    retour.setAttribute('role', ok ? 'status' : 'alert');
    retour.scrollIntoView({ block: 'nearest' });
  }

  form.addEventListener('submit', function (evenement) {
    evenement.preventDefault();
    if (!form.reportValidity()) return;
    retour.hidden = true;
    if (form.dataset.endpoint && window.bdFormulaire) {
      envoi.disabled = true;
      window.bdFormulaire.envoyer(form).then(function (resultat) {
        envoi.disabled = false;
        if (resultat.ok) {
          montrer('Merci, votre demande est bien partie. CLT Terrassement vous répond par e-mail.', true);
          form.reset();
          if (ts) ts.value = String(Date.now());
        } else {
          montrer('Votre demande n’est pas partie' + (resultat.erreurs.length ? ' : ' + resultat.erreurs.join(' ').replace(/\.$/, '') : '. Réessayez dans un instant') + '. Vous pouvez aussi écrire à sarl.clt@orange.fr.', false);
        }
      });
      return;
    }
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
    $('#copy-feedback').textContent = '';
    $('#quote-dialog').showModal();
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
