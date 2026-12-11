(() => {
  const dialog = document.querySelector('#photo-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const image = dialog.querySelector('img');
  const title = dialog.querySelector('h2');
  const source = dialog.querySelector('#photo-dialog-source');
  // Lien sous la photo : l'original sur Facebook, ou la fiche du chantier publié (data-source, même onglet).
  const libelle = source && source.firstChild && source.firstChild.nodeType === 3 ? source.firstChild : null;
  const libelleFacebook = libelle ? libelle.textContent : '';
  document.querySelectorAll('[data-photo]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      image.src = link.dataset.photo;
      image.alt = link.querySelector('img').alt;
      title.textContent = link.dataset.caption;
      source.href = link.href;
      if (libelle) libelle.textContent = link.dataset.source ? link.dataset.source + ' ' : libelleFacebook;
      if (link.dataset.source) source.removeAttribute('target'); else source.target = '_blank';
      dialog.showModal();
    });
  });
  dialog.addEventListener('click', event => {
    const r = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) dialog.close();
  });
})();
