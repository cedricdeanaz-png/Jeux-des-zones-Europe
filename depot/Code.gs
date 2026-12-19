/* =====================================================================
   Jeux des Zones Europe 2027 — réception des dossiers administratifs
   ---------------------------------------------------------------------
   À installer sur le compte Google de la ligue (zeseligue@gmail.com).
   L'application des Jeux envoie ici les pièces déposées par chaque
   délégation. Le programme les range dans le Drive de la ligue :
     JZE 2027 – Dossiers administratifs / <Lycée_Ville_Pays> / <pièce>
   et note chaque dépôt dans le classeur « JZE 2027 – Suivi des dossiers ».

   Installation : voir le guide joint (exécuter une fois « installer »,
   puis déployer en application web, accès « Tout le monde »).
   ===================================================================== */

const NOM_DOSSIER = 'JZE 2027 – Dossiers administratifs';
const NOM_CLASSEUR = 'JZE 2027 – Suivi des dossiers';
const TAILLE_MAX = 10 * 1024 * 1024; // 10 Mo par fichier
const TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/heic': 'heic', 'image/heif': 'heif' };

/* Pièces du dossier : identifiant (le même que dans l'application) et nom court pour les fichiers. */
const PIECES = {
  eng: 'Fiche-engagement',
  f1: 'Fiche1-Finance',
  vir: 'Justificatif-virement',
  f2: 'Fiche2-Autorisation-parentale',
  f3: 'Fiche3-Droit-image-adulte',
  f3b: 'Fiche3bis-Droit-image-mineur',
  f4: 'Fiche4-Assurance',
  ariane: 'Ariane',
  ast: 'Autorisation-sortie-territoire',
  f5: 'Fiche5-Savoir-nager',
  f6: 'Fiche6-Charte',
  f7: 'Fiche7-Visa'
};

/* Établissements attendus. Pour en ajouter un plus tard, ajoutez simplement
   une ligne dans l'onglet « Délégations » du classeur (avec un code). */
const DELEGATIONS = [
  ['lfadn', 'Lycée français Anna de Noailles', 'Bucarest', 'Roumanie'],
  ['nicosie', 'École franco-chypriote de Nicosie', 'Nicosie', 'Chypre'],
  ['manosque', 'École internationale PACA', 'Manosque', 'France'],
  ['ankara', 'Lycée français Charles de Gaulle', 'Ankara', 'Turquie'],
  ['istanbul', 'Lycée français Pierre Loti', 'Istanbul', 'Turquie'],
  ['athenes', 'Lycée franco-hellénique Eugène Delacroix', 'Athènes', 'Grèce'],
  ['prague', 'Lycée français de Prague', 'Prague', 'République tchèque'],
  ['vienne', 'Lycée français de Vienne', 'Vienne', 'Autriche'],
  ['erevan', 'Lycée français Anatole France', 'Erevan', 'Arménie'],
  ['zurich', 'Lycée français international de Zurich', 'Zurich', 'Suisse'],
  ['la-haye', 'Lycée Van Gogh', 'La Haye', 'Pays-Bas'],
  ['oslo', "Lycée français d'Oslo", 'Oslo', 'Norvège'],
  ['luxembourg', 'Vauban, École et Lycée français de Luxembourg', 'Luxembourg', 'Luxembourg'],
  ['londres', 'Lycée français Charles de Gaulle', 'Londres', 'Royaume-Uni'],
  ['madrid', 'Lycée français de Madrid', 'Madrid', 'Espagne'],
  ['barcelone', 'Lycée français de Barcelone', 'Barcelone', 'Espagne'],
  ['lisbonne', 'Lycée français Charles Lepierre', 'Lisbonne', 'Portugal'],
  ['riga', 'Lycée français international Jules Verne', 'Riga', 'Lettonie'],
  ['rueil', 'Lycée Richelieu', 'Rueil-Malmaison', 'France']
];

/* ---------- Installation (à exécuter une seule fois) ---------- */
function installer() {
  const props = PropertiesService.getScriptProperties();
  let racine;
  if (props.getProperty('racine')) racine = DriveApp.getFolderById(props.getProperty('racine'));
  else { racine = DriveApp.createFolder(NOM_DOSSIER); props.setProperty('racine', racine.getId()); }

  let ss;
  if (props.getProperty('classeur')) ss = SpreadsheetApp.openById(props.getProperty('classeur'));
  else {
    ss = SpreadsheetApp.create(NOM_CLASSEUR);
    DriveApp.getFileById(ss.getId()).moveTo(racine);
    props.setProperty('classeur', ss.getId());
  }

  let d = ss.getSheetByName('Délégations');
  if (!d) {
    d = ss.getSheets()[0].setName('Délégations');
    d.appendRow(['Identifiant', 'Établissement', 'Ville', 'Pays', 'Équipes', 'Code', 'Dossier Drive', 'Mail du responsable']);
    const codes = {};
    DELEGATIONS.forEach(x => {
      let c; do { c = nouveauCode(); } while (codes[c]); codes[c] = 1;
      d.appendRow([x[0], x[1], x[2], x[3], 1, c, '', '']);
    });
    d.setFrozenRows(1); d.getRange('1:1').setFontWeight('bold'); d.autoResizeColumns(1, 8);
  }
  let j = ss.getSheetByName('Dépôts');
  if (!j) {
    j = ss.insertSheet('Dépôts');
    j.appendRow(['Date', 'Délégation', 'Pièce', 'Fichier', 'Taille (Ko)', 'Lien']);
    j.setFrozenRows(1); j.getRange('1:1').setFontWeight('bold');
  }
  Logger.log('Dossier : ' + racine.getUrl());
  Logger.log('Classeur : ' + ss.getUrl());
}

function nouveauCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = '';
  for (let i = 0; i < 6; i++) c += a.charAt(Math.floor(Math.random() * a.length));
  return c;
}

/* ---------- Réception ---------- */
function doGet() {
  return json({ ok: true, service: 'Jeux des Zones Europe 2027 – dépôt des dossiers' });
}

function doPost(e) {
  let q;
  try { q = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, erreur: 'Requête illisible.' }); }
  if (q.action === 'organisation') return json(orgReponse(q.code)); // voir Organisation.gs
  const deleg = trouverDelegation(q.deleg, q.code);
  if (!deleg) return json({ ok: false, erreur: 'Code de délégation incorrect.' });

  if (q.action === 'etat') return json({ ok: true, etab: deleg.etab, equipes: deleg.equipes, etat: compter(deleg), vols: trLire(deleg.id) });
  if (q.action === 'vols') return json(trEnregistrer(deleg, q.vols));

  if (q.action === 'deposer') {
    if (!PIECES[q.piece]) return json({ ok: false, erreur: 'Pièce inconnue.' });
    const ext = TYPES[q.type];
    if (!ext) return json({ ok: false, erreur: 'Format accepté : PDF, JPG, PNG ou HEIC.' });
    const octets = Utilities.base64Decode(q.data || '');
    if (!octets.length) return json({ ok: false, erreur: 'Fichier vide.' });
    if (octets.length > TAILLE_MAX) return json({ ok: false, erreur: 'Fichier trop lourd (10 Mo au plus).' });

    const verrou = LockService.getScriptLock(); verrou.waitLock(30000);
    try {
      const dossier = sousDossier(dossierDelegation(deleg), q.piece);
      const n = compterFichiers(dossier) + 1;
      const nom = `${deleg.prefixe}_${PIECES[q.piece]}_${String(n).padStart(2, '0')}.${ext}`;
      const f = dossier.createFile(Utilities.newBlob(octets, q.type, nom));
      f.setDescription('Fichier d\'origine : ' + String(q.nom || '').slice(0, 200));
      journal().appendRow([new Date(), deleg.etab + ', ' + deleg.ville, PIECES[q.piece], nom, Math.round(octets.length / 1024), f.getUrl()]);
      const etat = compter(deleg);
      tbMemoriser(deleg.id, { comptes: etat, url: dossierDelegation(deleg).getUrl() }); // pour l'espace organisation
      return json({ ok: true, nom, etat });
    } finally { verrou.releaseLock(); }
  }
  return json({ ok: false, erreur: 'Action inconnue.' });
}

/* ---------- Outils ---------- */
function classeur() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('classeur')); }
function journal() { return classeur().getSheetByName('Dépôts'); }

function trouverDelegation(id, code) {
  if (!id || !code) return null;
  const d = classeur().getSheetByName('Délégations'), v = d.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === String(id).trim() && String(v[i][5]).trim().toUpperCase() === String(code).trim().toUpperCase()) {
      return { ligne: i + 1, id: v[i][0], etab: v[i][1], ville: v[i][2], pays: v[i][3], equipes: Math.max(1, Number(v[i][4]) || 1),
               dossier: v[i][6], prefixe: nettoyer(`${v[i][1]}_${v[i][2]}_${v[i][3]}`) };
    }
  }
  return null;
}

function nettoyer(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’,]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

function dossierDelegation(deleg) {
  const props = PropertiesService.getScriptProperties();
  const cle = 'dossier_' + deleg.id;
  if (props.getProperty(cle)) { try { return DriveApp.getFolderById(props.getProperty(cle)); } catch (e) { /* recréé ci-dessous */ } }
  const f = DriveApp.getFolderById(props.getProperty('racine')).createFolder(deleg.prefixe);
  props.setProperty(cle, f.getId());
  classeur().getSheetByName('Délégations').getRange(deleg.ligne, 7).setValue(f.getUrl());
  return f;
}

function sousDossier(parent, piece) {
  const nom = PIECES[piece], it = parent.getFoldersByName(nom);
  return it.hasNext() ? it.next() : parent.createFolder(nom);
}

function compterFichiers(dossier) { let n = 0; const it = dossier.getFiles(); while (it.hasNext()) { it.next(); n++; } return n; }

function compter(deleg) {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('dossier_' + deleg.id), r = {};
  Object.keys(PIECES).forEach(k => r[k] = 0);
  if (!id) return r;
  const parent = DriveApp.getFolderById(id);
  Object.keys(PIECES).forEach(k => { const it = parent.getFoldersByName(PIECES[k]); if (it.hasNext()) r[k] = compterFichiers(it.next()); });
  return r;
}

function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
