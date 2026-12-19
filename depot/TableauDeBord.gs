/* =====================================================================
   Jeux des Zones Europe 2027 — tableau de bord des dossiers
   ---------------------------------------------------------------------
   À ajouter dans le même projet Apps Script que Code.gs et
   Organisation.gs : les trois fichiers vont ensemble.

   Installation (une seule fois, avec le compte de la ligue) :
     1. Ouvrir le projet Apps Script qui contient Code.gs.
     2. Remplacer le contenu de Code.gs par la version de ce dossier.
     3. « + » à côté de Fichiers, puis Script : créer TableauDeBord et
        Organisation, y coller les fichiers du même nom, enregistrer.
     4. Choisir la fonction « installerTableau », puis Exécuter, et accepter
        les autorisations demandées par Google.
     5. Déployer > Gérer les déploiements > crayon > Version : Nouvelle
        version > Déployer. Ne pas créer un nouveau déploiement :
        l'adresse utilisée par l'application changerait.

   Résultat, dans le classeur « JZE 2027 – Suivi des dossiers » :
     - onglet « Tableau de bord » : recalculé toutes les heures. Ne rien y
       saisir, tout est réécrit à chaque mise à jour ;
     - onglet « Validations » : cocher une case quand une pièce est complète
       sans que le compte de fichiers le montre (reçue par mail, ou plusieurs
       fiches réunies dans un seul PDF).
   Pour une mise à jour immédiate : exécuter « actualiserTableau ».
   ===================================================================== */

const TB_ONGLET = 'Tableau de bord';
const TB_VALIDATIONS = 'Validations';
const TB_FUSEAU = 'Europe/Bucharest';

/* Mêmes règles que dans l'application. par : 'deleg' (1 par délégation),
   'eleve' (8 par équipe), 'adulte' (2 par équipe), 'option' (si besoin). */
const TB_PIECES = [
  { id: 'eng', nom: 'Fiche d\'engagement', par: 'deleg', quand: '2026-12-16' },
  { id: 'f1', nom: 'Fiche 1 Finance', par: 'deleg', quand: '2026-12-16' },
  { id: 'vir', nom: 'Justificatif de virement', par: 'deleg', quand: '2026-12-16' },
  { id: 'f2', nom: 'Fiche 2 Autorisation parentale', par: 'eleve', quand: '2027-04-15' },
  { id: 'f3', nom: 'Fiche 3 Image adulte', par: 'adulte', quand: '2027-04-15' },
  { id: 'f3b', nom: 'Fiche 3 bis Image mineur', par: 'eleve', quand: '2027-04-15' },
  { id: 'f4', nom: 'Fiche 4 Assurance', par: 'deleg', quand: '2027-04-15' },
  { id: 'f5', nom: 'Fiche 5 Savoir-nager', par: 'eleve', quand: '2027-04-15' },
  { id: 'f6', nom: 'Fiche 6 Charte', par: 'eleve', quand: '2027-04-15' },
  { id: 'ariane', nom: 'Ariane (si besoin)', par: 'option', quand: '' },
  { id: 'ast', nom: 'Sortie du territoire (si besoin)', par: 'option', quand: '' },
  { id: 'f7', nom: 'Fiche 7 Visa (si besoin)', par: 'option', quand: '' }
];
const TB_COULEURS = { complet: '#b7e1cd', partiel: '#fce8b2', retard: '#f4c7c3', attente: '#ffffff', option: '#f3f3f3', erreur: '#d9d2e9' };

/* ---------- Installation ---------- */
function installerTableau() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'actualiserTableau').forEach(t => ScriptApp.deleteTrigger(t));
  installerOrganisation();
  actualiserTableau();
  ScriptApp.newTrigger('actualiserTableau').timeBased().everyHours(1).create();
  Logger.log('Tableau de bord installé : ' + classeur().getUrl());
}

/* ---------- Mise à jour ---------- */
function actualiserTableau() {
  // Verrou distinct de celui des dépôts : une mise à jour ne bloque jamais une délégation.
  const verrou = LockService.getUserLock();
  if (!verrou.tryLock(1000)) return;
  try {
    const ss = classeur(), delegs = tbDelegations(ss);
    const valides = tbValidations(ss, delegs), derniers = tbDerniersDepots(ss);
    const aujourdhui = Utilities.formatDate(new Date(), TB_FUSEAU, 'yyyy-MM-dd');
    const bilans = delegs.map(d => {
      let comptes = null, url = '';
      try { const r = tbMemoriser(d.id, tbCompterDossier(d.id)); comptes = r.comptes; url = r.url; }
      catch (e) { Logger.log('Dossier illisible : ' + d.id + ' (' + e.message + ')'); }
      const b = tbBilan(d, comptes, valides[d.id] || {}, aujourdhui);
      b.url = url; b.dernier = derniers[(d.etab + ', ' + d.ville).trim()] || null;
      return b;
    });
    bilans.sort((a, b) => b.retards - a.retards || a.avancement - b.avancement || a.deleg.ville.localeCompare(b.deleg.ville));
    tbEcrire(ss, bilans);
  } finally { verrou.releaseLock(); }
}

/* ---------- Lecture ---------- */
function tbDelegations(ss) {
  // Les lignes sans identifiant (totaux, notes) sont ignorées.
  return ss.getSheetByName('Délégations').getDataRange().getValues().slice(1)
    .filter(l => String(l[0]).trim())
    .map(l => ({ id: String(l[0]).trim(), etab: String(l[1]).trim(), ville: String(l[2]).trim(), equipes: Math.max(1, Number(l[4]) || 1) }));
}

function tbCompterDossier(id) {
  const comptes = {}; TB_PIECES.forEach(p => comptes[p.id] = 0);
  const dossierId = PropertiesService.getScriptProperties().getProperty('dossier_' + id);
  if (!dossierId) return { comptes, url: '' }; // aucun dépôt pour l'instant
  const parent = DriveApp.getFolderById(dossierId);
  const parNom = {}; TB_PIECES.forEach(p => parNom[PIECES[p.id]] = p.id);
  const dossiers = parent.searchFolders('trashed = false');
  while (dossiers.hasNext()) {
    const f = dossiers.next(), piece = parNom[f.getName()];
    if (!piece) continue;
    const fichiers = f.searchFiles('trashed = false');
    while (fichiers.hasNext()) { fichiers.next(); comptes[piece]++; }
  }
  return { comptes, url: parent.getUrl() };
}

/* Garde le dernier compte de chaque délégation, pour que l'espace organisation s'ouvre vite. */
function tbMemoriser(id, r) { PropertiesService.getScriptProperties().setProperty('etat_' + id, JSON.stringify(r)); return r; }

function tbDerniersDepots(ss) {
  const r = {}, j = ss.getSheetByName('Dépôts');
  if (!j) return r;
  j.getDataRange().getValues().slice(1).forEach(l => {
    const nom = String(l[1]).trim();
    if (l[0] instanceof Date && (!r[nom] || l[0] > r[nom])) r[nom] = l[0];
  });
  return r;
}

/* Onglet « Validations » : créé au besoin, complété pour les nouvelles délégations, jamais effacé. */
function tbValidations(ss, delegs) {
  let v = ss.getSheetByName(TB_VALIDATIONS);
  if (!v) {
    v = ss.insertSheet(TB_VALIDATIONS);
    v.getRange(1, 1, 1, TB_PIECES.length + 2).setValues([['Identifiant', 'Délégation'].concat(TB_PIECES.map(p => p.nom))]).setFontWeight('bold').setWrap(true);
    v.setFrozenRows(1); v.setFrozenColumns(2); v.setColumnWidth(2, 300);
  }
  const lignes = v.getDataRange().getValues(), entetes = lignes[0].map(x => String(x).trim()), r = {};
  lignes.slice(1).forEach(l => {
    const id = String(l[0]).trim(); if (!id) return;
    r[id] = {};
    TB_PIECES.forEach(p => { const c = entetes.indexOf(p.nom); r[id][p.id] = c >= 0 && l[c] === true; });
  });
  const nouvelles = delegs.filter(d => !r[d.id]);
  if (nouvelles.length) {
    const debut = lignes.length + 1;
    v.getRange(debut, 1, nouvelles.length, 2).setValues(nouvelles.map(d => [d.id, d.etab + ', ' + d.ville]));
    v.getRange(debut, 3, nouvelles.length, TB_PIECES.length).insertCheckboxes();
  }
  return r;
}

/* ---------- Calcul (sans accès à Google : facile à tester) ---------- */
function tbAttendu(p, equipes) { return p.par === 'deleg' ? 1 : p.par === 'eleve' ? 8 * equipes : p.par === 'adulte' ? 2 * equipes : 0; }

function tbBilan(deleg, comptes, valides, aujourdhui) {
  let total = 0, recu = 0, retards = 0; const manque = [];
  const cellules = TB_PIECES.map(p => {
    const att = tbAttendu(p, deleg.equipes), valide = valides[p.id] === true;
    if (valide) { total += att; recu += att; return { texte: '✓ validé', etat: 'complet' }; }
    if (!comptes) { total += att; return { texte: '?', etat: 'erreur' }; }
    const n = comptes[p.id] || 0;
    if (p.par === 'option') return { texte: n ? String(n) : '–', etat: n ? 'complet' : 'option' };
    total += att; recu += Math.min(n, att);
    if (n >= att) return { texte: `${n} / ${att}`, etat: 'complet' };
    const enRetard = p.quand < aujourdhui;
    if (enRetard) retards++;
    manque.push(att === 1 ? p.nom : `${p.nom} (${att - n} sur ${att})`);
    return { texte: `${n} / ${att}`, etat: enRetard ? 'retard' : n ? 'partiel' : 'attente' };
  });
  return { deleg, cellules, retards, avancement: total ? recu / total : 0, complet: !!total && recu === total,
           manque: comptes ? manque.join(' ; ') : 'Dossier Drive illisible : à vérifier' };
}

/* ---------- Écriture ---------- */
function tbEcrire(ss, bilans) {
  const t = ss.getSheetByName(TB_ONGLET) || ss.insertSheet(TB_ONGLET, 0);
  const entetes = ['Établissement', 'Ville', 'Équipes', 'Avancement', 'Pièces en retard'].concat(TB_PIECES.map(p => p.nom), ['Il manque', 'Dernier dépôt', 'Dossier Drive']);
  const n = bilans.length, np = TB_PIECES.length, L = 5; // ligne des titres de colonnes
  const complets = bilans.filter(b => b.complet).length, enRetard = bilans.filter(b => b.retards).length;

  t.clear();
  t.getRange(1, 1).setValue('Jeux des Zones Europe 2027 : suivi des dossiers').setFontSize(16).setFontWeight('bold');
  t.getRange(2, 1).setValue(`${complets} dossier(s) complet(s) sur ${n} · ${enRetard} délégation(s) avec au moins une pièce en retard`).setFontWeight('bold');
  t.getRange(3, 1).setValue(`Mis à jour le ${Utilities.formatDate(new Date(), TB_FUSEAU, 'dd/MM/yyyy à HH:mm')} (heure de Bucarest). Vert : complet · jaune : commencé · rouge : échéance passée. Ne rien saisir ici : utiliser l'onglet « ${TB_VALIDATIONS} ».`);
  t.getRange(L, 1, 1, entetes.length).setValues([entetes]).setFontWeight('bold').setBackground('#130d2b').setFontColor('#ffffff').setWrap(true).setVerticalAlignment('middle');
  t.setFrozenRows(L); t.setFrozenColumns(1);
  t.setColumnWidth(1, 300); t.setColumnWidths(6, np, 95); t.setColumnWidth(6 + np, 420); t.setColumnWidth(7 + np, 130);
  if (!n) return;

  t.getRange(L + 1, 1, n, 5).setValues(bilans.map(b => [b.deleg.etab, b.deleg.ville, b.deleg.equipes, b.avancement, b.retards]));
  t.getRange(L + 1, 4, n, 1).setNumberFormat('0 %');
  // Format texte avant l'écriture : sinon Google Sheets lirait « 3 / 8 » comme une date.
  t.getRange(L + 1, 6, n, np).setNumberFormat('@').setValues(bilans.map(b => b.cellules.map(c => c.texte)))
    .setBackgrounds(bilans.map(b => b.cellules.map(c => TB_COULEURS[c.etat]))).setHorizontalAlignment('center');
  t.getRange(L + 1, 6 + np, n, 1).setValues(bilans.map(b => [b.complet ? 'Rien, dossier complet' : b.manque])).setWrap(true);
  t.getRange(L + 1, 7 + np, n, 1).setNumberFormat('dd/mm/yyyy hh:mm').setValues(bilans.map(b => [b.dernier || '']));
  t.getRange(L + 1, 8 + np, n, 1).setRichTextValues(bilans.map(b => {
    const x = SpreadsheetApp.newRichTextValue().setText(b.url ? 'Ouvrir' : '–');
    return [(b.url ? x.setLinkUrl(b.url) : x).build()];
  }));
  t.getRange(L + 1, 1, n, entetes.length).setVerticalAlignment('middle');
}
