import{w as u,a as $}from"./formats-8rmE0gwB.js";import{L as y}from"./facture-4j2rUJ9v.js";import{k as v}from"./numerotation-_ij2S_mH.js";const m="[À compléter]",q={particulier:"Particulier",professionnel:"Professionnel","sous-traitance":"Sous-traitance",public:"Collectivité"},R={"fourniture-pose":"Fourniture et pose","main-oeuvre":"Main-d’œuvre seule",mixte:"Fourniture partielle"};function j(e){const n=e.entreprise,o=[n.nom||"CLT Transport"],t=[n.adresse?.codePostal,n.adresse?.ville].filter(Boolean).join(" ");return n.adresse?.ligne1&&o.push(n.adresse.ligne1),t&&o.push(t+(n.departement?` (${n.departement})`:"")),n.telephone&&o.push(`Tél. ${n.telephone}`),n.email&&o.push(n.email),n.siteWeb&&o.push(n.siteWeb),o.join(`
`)}function D(e){const n=e.entreprise,o=[];return n.telephone||o.push("téléphone"),n.adresse?.ligne1||o.push("adresse"),o}const d=e=>e&&e.charAt(0).toLowerCase()+e.slice(1),g=e=>e.replace(/[.\s]+$/,"");function f(e){const n=e?.adresse?.ville;return n?` à ${n}`:""}function B(e){return e==="fourniture-pose"?"Le prix comprend la fourniture des matériaux et leur mise en œuvre.":e==="main-oeuvre"?"Le devis porte sur la main-d’œuvre et les engins : les matériaux ne sont pas fournis par nous.":e==="mixte"?"Une partie des matériaux est fournie par nous : le détail figure ligne par ligne sur le devis.":null}function I(e){const{version:n,client:o,chantier:t,reglages:s}=e,r=n.totaux,l=o?.type??"particulier",a=g(n.contenu.objet||e.devis.objet||t?.titre||"vos travaux"),c=e.numero?` n° ${e.numero}`:"",p=r.regime,i=["Bonjour,",""];if(l==="particulier"?i.push(`Voici notre devis${c} pour vos travaux : ${d(a)}${f(t)}.`):l==="sous-traitance"?i.push(`Veuillez trouver ci-joint notre proposition en sous-traitance (devis${c}) pour : ${d(a)}${t?.titre?` — chantier « ${t.titre} »`:""}${f(t)}.`):l==="public"?i.push(`Veuillez trouver ci-joint notre offre (devis${c}) pour : ${d(a)}${f(t)}.`):i.push(`Veuillez trouver ci-joint notre devis${c} pour : ${d(a)}${t?.titre?` — chantier « ${t.titre} »`:""}${f(t)}.`),i.push(""),p==="normal")i.push(l==="particulier"?`Montant : ${u(r.ttc)} TTC.`:`Montant : ${u(r.ht)} HT, soit ${u(r.ttc)} TTC.`);else{i.push(`Montant : ${u(r.ht)} HT.`);const h=v(s,p);h&&i.push(h)}r.remise>0&&i.push(`Ce montant tient compte d’une remise de ${u(r.remise)} HT.`),r.acompte!==null&&r.acompte>0&&n.contenu.acomptePct&&i.push(`Un acompte de ${n.contenu.acomptePct.replace(".",",")} % est demandé à la commande, soit ${u(r.acompte)}${p==="normal"?" TTC":" HT"}.`),r.nbOptions>0&&i.push(r.nbOptions>1?`${r.nbOptions} options sont chiffrées à part (${u(r.options)} HT) : elles ne sont pas comprises dans ce montant.`:`Une option est chiffrée à part (${u(r.options)} HT) : elle n’est pas comprise dans ce montant.`);const b=B(n.contenu.fourniture??t?.fourniture);return b&&i.push(b),n.contenu.validiteJours&&i.push(`Ce devis est valable ${n.contenu.validiteJours} jours.`),i.push(""),i.push(l==="particulier"?"Pour l’accepter, retournez-le signé avec la mention « Bon pour accord », ou répondez simplement à ce message. Je reste à votre disposition pour toute question.":"Pour le valider, merci de nous retourner le devis signé avec la mention « Bon pour accord ». Nous restons à votre disposition pour tout complément."),i.push("","Bien cordialement,","",j(s)),{objet:`Devis${e.numero?` ${e.numero}`:""} — ${a} — ${s.entreprise.nom||"CLT Transport"}`,corps:i.join(`
`)}}const C={simple:"la facture",acompte:"la facture d’acompte",situation:"la facture de situation",solde:"la facture de solde",avoir:"l’avoir"};function N(e){const{facture:n,totaux:o,reglages:t}=e,s=n.numero?` n° ${n.numero}`:"",r=["Bonjour,",""],l=n.type==="avoir"?e.factureOrigineNumero?`, relatif à la facture ${e.factureOrigineNumero}`:"":e.devisNumero?`, relative au devis ${e.devisNumero}`:"";r.push(`Veuillez trouver ci-joint ${C[n.type]}${s}${l}.`),r.push("");const a=n.regimeTva==="normal"?" TTC":"";if(n.type==="avoir")r.push(`Montant de l’avoir : ${u(Math.abs(o.netAPayer))}${a}.`);else if(o.paye>0&&o.reste<=0){r.push(`Montant : ${u(o.netAPayer)}${a}. Cette facture est entièrement réglée : merci.`);const p=v(t,n.regimeTva);p&&r.push(p)}else{o.paye>0&&o.reste>0?r.push(`Montant : ${u(o.netAPayer)}${a}, dont ${u(o.reste)} restent à régler.`):r.push(`Montant à régler : ${u(o.netAPayer)}${a}.`);const p=v(t,n.regimeTva);p&&r.push(p),n.echeance&&r.push(`Échéance : ${$(n.echeance)}.`);const i=t.entreprise.banque?.iban;i&&r.push(`Règlement par virement : IBAN ${i}${t.entreprise.banque?.bic?` — BIC ${t.entreprise.banque.bic}`:""}.`)}return r.push("","Merci de votre confiance.","","Bien cordialement,","",j(t)),{objet:`${y[n.type]}${n.numero?` ${n.numero}`:""}${n.objet?` — ${g(n.objet)}`:""} — ${t.entreprise.nom||"CLT Transport"}`,corps:r.join(`
`)}}const L=[{cle:"numero",libelle:"numéro de la pièce"},{cle:"objet",libelle:"objet du devis ou de la facture"},{cle:"montant",libelle:"montant (TTC du devis, reste à payer de la facture)"},{cle:"date",libelle:"date d’envoi du devis ou d’échéance de la facture"},{cle:"jours",libelle:"jours écoulés depuis cette date"},{cle:"rang",libelle:"numéro de la relance"},{cle:"signature",libelle:"signature de l’entreprise"}];function T(e,n){return e.replace(/\{(\w+)\}/g,(o,t)=>{if(!(t in n))return L.some(r=>r.cle===t)?m:o;const s=n[t];return s==null||s===""?m:s})}function O(e){return e.includes(m)}function E(e){return{numero:e.relance.numero,objet:e.objetPiece?g(e.objetPiece):null,montant:e.relance.montant!==null?u(e.relance.montant):null,date:$(e.relance.depuis),jours:String(Math.max(0,e.relance.joursDepuis)),rang:String(e.relance.rang),signature:j(e.reglages)}}function M(e,n,o,t,s){const r=n>=o&&o>1,l=!!t&&t.type!=="particulier";if(e==="devis"){const c="Votre devis {numero} — {objet}";return n===1?{objet:c,corps:`Bonjour,

Je me permets de revenir vers vous au sujet de notre devis {numero} « {objet} », envoyé le {date}.
Avez-vous pu en prendre connaissance ? Je reste disponible pour en parler ou l’ajuster si besoin.

Bien cordialement,

{signature}`}:r?{objet:`Dernière relance — ${c}`,corps:`Bonjour,

Sans nouvelle de votre part au sujet de notre devis {numero} « {objet} », envoyé le {date}, je me permets une dernière relance.${s?`
Ce devis est valable jusqu’au ${$(s)}.`:""}
Si le projet est reporté ou abandonné, un simple mot suffit : je ne vous relancerai plus.

Bien cordialement,

{signature}`}:{objet:c,corps:`Bonjour,

Je n’ai pas encore eu de retour sur notre devis {numero} « {objet} », envoyé le {date}.
Si une question sur les quantités, les prix ou le planning vous retient, je peux en discuter avec vous.

Bien cordialement,

{signature}`}}const a="Facture {numero} — rappel de paiement";return n===1?{objet:a,corps:`Bonjour,

Sauf erreur de notre part, la facture {numero} arrivée à échéance le {date} n’est pas encore réglée (reste à payer : {montant}).
Si le paiement est en cours, merci de ne pas tenir compte de ce message.

Bien cordialement,

{signature}`}:r?{objet:`Dernier rappel avant mise en demeure — ${a}`,corps:`Bonjour,

Malgré nos précédents messages, la facture {numero}, échue le {date} (il y a {jours} jours), reste impayée (reste à payer : {montant}).
Merci de régulariser ce paiement sans attendre.${l?`
Nous vous rappelons qu’en cas de retard, une indemnité forfaitaire de 40 € pour frais de recouvrement est due (article L441-10 du Code de commerce).`:""}

Bien cordialement,

{signature}`}:{objet:`Deuxième rappel — ${a}`,corps:`Bonjour,

La facture {numero}, échue le {date}, reste impayée à ce jour (reste à payer : {montant}).
Merci de procéder au règlement dans les meilleurs délais, ou de nous indiquer s’il y a un problème.

Bien cordialement,

{signature}`}}function F(e,n){const o=n??M(e.relance.cible,e.relance.rang,e.relance.total,e.client,e.validiteJusquau),t=E(e);let s=T(o.corps,t),r=T(o.objet,t);return n||(r=r.replaceAll(` — ${m}`,"").replaceAll(` ${m}`,""),s=s.replaceAll(` (reste à payer : ${m})`,"").replaceAll(` « ${m} »`,"").replaceAll(` (${m})`,"").replaceAll(` ${m}`,"")),{objet:r,corps:s}}function _(e){return`${e.objet}

${e.corps}`}function z(e){if(!e)return null;const n=e.indexOf(`

`);return n<0?{objet:e.trim(),corps:""}:{objet:e.slice(0,n).trim(),corps:e.slice(n+2)}}export{L as C,q as L,D as a,I as b,R as c,N as d,O as e,F as f,_ as g,z as l,M as m,T as r,j as s};
