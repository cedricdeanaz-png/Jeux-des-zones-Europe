/* =====================================================================
   Jeux des Zones Europe 2027 — espace organisation et transports
   ---------------------------------------------------------------------
   À ajouter dans le même projet Apps Script que Code.gs et
   TableauDeBord.gs. L'installation se fait avec « installerTableau »
   (voir TableauDeBord.gs), qui appelle « installerOrganisation ».

   1. Codes des organisateurs : onglet « Organisateurs » du classeur de
      suivi, une ligne par personne. Pour retirer un accès, écrire « non »
      dans la colonne « Actif » ou supprimer la ligne. Ces codes ouvrent
      une vue d'ensemble en lecture seule dans l'application.
   2. Vols et trajets : saisis par les délégations dans l'application,
      avec leur code, et réunis dans le fichier « JZE 2027 – Transports »
      (onglets « Arrivées » et « Départs », triés par date et heure).
      La colonne « Navette » est réservée à l'organisation : elle est
      conservée tant que la délégation ne change pas la date, l'heure ou
      le numéro. Les autres colonnes sont réécrites à chaque saisie.
   ===================================================================== */

const ORG_ONGLET = 'Organisateurs';
const TR_FICHIER = 'JZE 2027 – Transports';
const TR_ONGLETS = { arrivee: 'Arrivées', depart: 'Départs' };
const TR_CHAMPS = ['date', 'heure', 'moyen', 'numero', 'lieu', 'ville', 'personnes', 'contact', 'tel', 'remarque'];
const TR_MAX = 10; // trajets par délégation

/* ---------- Installation ---------- */
function installerOrganisation() {
  const ss = classeur();
  let o = ss.getSheetByName(ORG_ONGLET);
  if (!o) {
    o = ss.insertSheet(ORG_ONGLET);
    o.getRange(1, 1, 3, 4).setValues([
      ['Personne ou service', 'Rôle', 'Code', 'Actif'],
      ['Direction administrative et financière', 'Suivi des pièces et des règlements', orgNouveauCode(), 'oui'],
      ['Organisation des Jeux', 'Suivi général et navettes', orgNouveauCode(), 'oui']
    ]);
    o.getRange('1:1').setFontWeight('bold'); o.setFrozenRows(1);
    o.setColumnWidth(1, 280); o.setColumnWidth(2, 260); o.setColumnWidth(3, 150);
  }
  Logger.log('Transports : ' + trClasseur().getUrl());
}

function orgNouveauCode() { return nouveauCode() + nouveauCode(); } // 12 caractères

/* ---------- Espace organisation (lecture seule) ---------- */
function orgPersonne(code) {
  const c = String(code || '').trim().toUpperCase();
  const o = c.length >= 10 && classeur().getSheetByName(ORG_ONGLET);
  if (!o) return null;
  const l = o.getDataRange().getValues().slice(1).find(x => String(x[2]).trim().toUpperCase() === c && String(x[3]).trim().toLowerCase() === 'oui');
  return l ? String(l[0]) : null;
}

function orgReponse(code) {
  const personne = orgPersonne(code);
  if (!personne) { Utilities.sleep(1000); return { ok: false, erreur: 'Code organisation incorrect.' }; }
  const ss = classeur(), delegs = tbDelegations(ss);
  const valides = tbValidations(ss, delegs), derniers = tbDerniersDepots(ss), vols = trTous();
  const aujourdhui = Utilities.formatDate(new Date(), TB_FUSEAU, 'yyyy-MM-dd');
  const props = PropertiesService.getScriptProperties();
  return {
    ok: true, personne,
    transports: trClasseur().getUrl(),
    pieces: TB_PIECES.map(p => p.nom),
    delegations: delegs.map(d => {
      let r = null;
      try { const m = props.getProperty('etat_' + d.id); r = m ? JSON.parse(m) : tbMemoriser(d.id, tbCompterDossier(d.id)); } catch (e) { /* dossier illisible : signalé dans le bilan */ }
      const b = tbBilan(d, r && r.comptes, valides[d.id] || {}, aujourdhui), der = derniers[d.etab + ', ' + d.ville];
      return { id: d.id, etab: d.etab, ville: d.ville, equipes: d.equipes, cellules: b.cellules, avancement: b.avancement, retards: b.retards,
               complet: b.complet, manque: b.manque, dernier: der ? Utilities.formatDate(der, TB_FUSEAU, 'dd/MM/yyyy') : '', url: (r && r.url) || '', vols: vols[d.id] || [] };
    })
  };
}

/* ---------- Vols et trajets ---------- */
function trClasseur() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('transports');
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.create(TR_FICHIER);
  DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(props.getProperty('racine')));
  ss.getSheets()[0].setName(TR_ONGLETS.arrivee); ss.insertSheet(TR_ONGLETS.depart);
  Object.keys(TR_ONGLETS).forEach(sens => trEcrire(ss, sens, []));
  props.setProperty('transports', ss.getId());
  return ss;
}

function trEntetes(sens) {
  return ['Identifiant', 'Délégation', 'Date', sens === 'arrivee' ? 'Heure d\'arrivée' : 'Heure de départ', 'Moyen', 'N° de vol ou de train',
    sens === 'arrivee' ? 'Lieu d\'arrivée' : 'Lieu de départ', sens === 'arrivee' ? 'En provenance de' : 'À destination de',
    'Personnes', 'Contact pendant le trajet', 'Téléphone', 'Remarque', 'Saisi le', 'Navette (organisation)'];
}

/* Lignes d'un onglet, en texte : [identifiant, délégation, …10 champs, saisi le, navette]. */
function trLignes(ss, sens) {
  const n = trEntetes(sens).length;
  return ss.getSheetByName(TR_ONGLETS[sens]).getDataRange().getDisplayValues().slice(1)
    .filter(l => String(l[0]).trim()).map(l => Array.from({ length: n }, (_, i) => String(l[i] || '')));
}

function trTous() {
  const ss = trClasseur(), r = {};
  Object.keys(TR_ONGLETS).forEach(sens => trLignes(ss, sens).forEach(l => {
    const v = { sens, navette: l[13] }; TR_CHAMPS.forEach((c, i) => v[c] = l[2 + i]);
    (r[l[0]] = r[l[0]] || []).push(v);
  }));
  return r;
}

/* Trajets d'une délégation, ou null si le fichier est illisible : le dépôt des pièces doit rester possible. */
function trLire(id) { try { return trTous()[id] || []; } catch (e) { Logger.log('Transports illisibles : ' + e.message); return null; } }

/* Contrôle d'un trajet reçu de l'application. Renvoie le trajet nettoyé, ou une erreur. */
function trVerifier(v) {
  const t = { sens: v && v.sens };
  if (!TR_ONGLETS[t.sens]) throw new Error('Trajet illisible.');
  // Un texte qui commence par « = » serait lu comme une formule par Google Sheets.
  TR_CHAMPS.forEach(c => t[c] = String(v[c] === undefined || v[c] === null ? '' : v[c]).replace(/\s+/g, ' ').replace(/^[\s=]+/, '').trim().slice(0, c === 'remarque' ? 300 : 80));
  const nom = t.sens === 'arrivee' ? 'arrivée' : 'départ';
  if (!/^2027-05-\d\d$|^2027-06-0\d$/.test(t.date)) throw new Error(`Date à vérifier (${nom}).`);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.heure)) throw new Error(`Heure à vérifier (${nom}).`);
  if (!/^[1-9]\d?$/.test(t.personnes)) throw new Error(`Nombre de personnes à vérifier (${nom}).`);
  if (!t.lieu) throw new Error(`Lieu à préciser (${nom}).`);
  return t;
}

/* Remplace tous les trajets d'une délégation. */
function trEnregistrer(deleg, vols) {
  if (!Array.isArray(vols) || vols.length > TR_MAX) return { ok: false, erreur: `${TR_MAX} trajets au plus.` };
  let propres;
  try { propres = vols.map(trVerifier); } catch (e) { return { ok: false, erreur: e.message }; }
  const saisi = Utilities.formatDate(new Date(), TB_FUSEAU, 'dd/MM/yyyy HH:mm');
  const verrou = LockService.getScriptLock(); verrou.waitLock(30000);
  try {
    const ss = trClasseur(), cle = l => [l[2], l[3], l[5]].join('|');
    Object.keys(TR_ONGLETS).forEach(sens => {
      const toutes = trLignes(ss, sens), navettes = {};
      toutes.filter(l => l[0] === String(deleg.id)).forEach(l => navettes[cle(l)] = l[13]);
      const neuves = propres.filter(v => v.sens === sens).map(v => {
        const l = [String(deleg.id), `${deleg.etab}, ${deleg.ville}`].concat(TR_CHAMPS.map(c => v[c]), [saisi]);
        return l.concat([navettes[cle(l)] || '']);
      });
      trEcrire(ss, sens, toutes.filter(l => l[0] !== String(deleg.id)).concat(neuves));
    });
    return { ok: true, vols: trTous()[deleg.id] || [] };
  } finally { verrou.releaseLock(); }
}

function trEcrire(ss, sens, lignes) {
  const f = ss.getSheetByName(TR_ONGLETS[sens]), entetes = trEntetes(sens), n = entetes.length;
  lignes.sort((a, b) => (a[2] + a[3]).localeCompare(b[2] + b[3]));
  // Les anciennes lignes en trop sont remplacées par des lignes vides, dans la même écriture.
  const vides = Math.max(0, f.getLastRow() - 1 - lignes.length);
  const tout = [entetes].concat(lignes, Array.from({ length: vides }, () => Array(n).fill('')));
  f.getRange(1, 1, tout.length, n).setNumberFormat('@').setValues(tout);
  f.getRange(1, 1, 1, n).setFontWeight('bold').setBackground('#130d2b').setFontColor('#ffffff');
  f.setFrozenRows(1); f.setColumnWidth(2, 300);
}
