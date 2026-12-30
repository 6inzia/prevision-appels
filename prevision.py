"""Prévoit les appels de la semaine suivante, puis dit combien de personnes prévoir au téléphone.

La règle du test : pour prévoir une semaine, le calcul ne voit que les semaines d'avant.
Trois méthodes sont comparées. La gagnante est choisie sur 12 semaines, puis notée
sur les 12 suivantes, qu'elle n'a jamais vues.
"""
import csv
import math
from collections import defaultdict
from datetime import date, timedelta

from donnees import FICHIER, HEURES, feries

DUREE_APPEL = 240            # secondes
ATTENTE = 30                 # secondes : au-delà, l'appelant attend trop
OBJECTIF = 0.90              # part des appels pris avant ATTENTE
SEMAINES_TEST = 12


def lire(fichier=FICHIER):
    """{délégation: {jour: [une ligne par heure]}}"""
    appels = defaultdict(lambda: defaultdict(list))
    with open(fichier, encoding="utf-8") as f:
        for l in csv.DictReader(f):
            appels[l["delegation"]][date.fromisoformat(l["jour"])].append(
                [int(l[c]) for c in ("appels", "repondus", "messagerie", "rappeles_48h")])
    return appels


def par_jour(appels):
    return {d: {j: sum(h[0] for h in heures) for j, heures in jours.items()} for d, jours in appels.items()}


def ouvert(jour):
    return jour not in feries(jour.year)


def semaine(lundi):
    return [lundi + timedelta(i) for i in range(5)]


def moyenne(valeurs, defaut=0.0):
    valeurs = list(valeurs)
    return sum(valeurs) / len(valeurs) if valeurs else defaut


# ---------- les trois méthodes : (nombre d'appels par jour, lundi à prévoir) -> 5 nombres ----------

def comme_la_semaine_derniere(serie, lundi):
    """La même chose que la semaine d'avant."""
    prevu = []
    for j in semaine(lundi):
        avant = j - timedelta(7)
        while not ouvert(avant):
            avant -= timedelta(7)
        prevu.append(serie[avant] if ouvert(j) else 0)
    return prevu


def moyenne_de_quatre_semaines(serie, lundi):
    """Pour un mardi, la moyenne des quatre derniers mardis."""
    return [moyenne(serie[j - timedelta(7 * s)] for s in range(1, 5) if ouvert(j - timedelta(7 * s))) if ouvert(j) else 0
            for j in semaine(lundi)]


def niveau_jour_saison(serie, lundi):
    """Le niveau récent, corrigé par le jour de la semaine, la saison et les jours fériés."""
    passe = [j for j in serie if j < lundi and ouvert(j)]
    normaux = [j for j in passe if ouvert(j - timedelta(1))]
    # 1. le poids de chaque jour : un lundi compte plus qu'un vendredi
    recents = [j for j in normaux if j >= lundi - timedelta(26 * 7)]
    poids = [moyenne(serie[j] for j in recents if j.weekday() == n) for n in range(5)]
    poids = [p / moyenne(poids) for p in poids]
    # 2. le niveau des six dernières semaines, les plus récentes comptent davantage
    vus = [(0.75 ** ((lundi - j).days // 7), serie[j] / poids[j.weekday()]) for j in normaux if j >= lundi - timedelta(42)]
    niveau = sum(p * v for p, v in vus) / sum(p for p, _ in vus)
    # 3. la saison : l'an dernier, ces semaines-là étaient-elles plus chargées que les précédentes ? (effet compté à moitié)
    an_dernier = lundi - timedelta(364)

    def plat(debut, fin):
        return moyenne(serie[j] / poids[j.weekday()] for j in normaux if debut <= j < fin)
    avant, autour = plat(an_dernier - timedelta(28), an_dernier), plat(an_dernier - timedelta(7), an_dernier + timedelta(14))
    saison = 1 + 0.5 * (autour / avant - 1) if avant and autour else 1
    # 4. le lendemain d'un jour férié, on rappelle
    lendemains = [serie[j] / poids[j.weekday()] / moyenne((serie[k] / poids[k.weekday()] for k in normaux if abs((k - j).days) <= 10), 1)
                  for j in passe if not ouvert(j - timedelta(1))]
    rattrapage = moyenne(lendemains, 1)
    return [niveau * saison * poids[j.weekday()] * (1 if ouvert(j - timedelta(1)) else rattrapage) if ouvert(j) else 0
            for j in semaine(lundi)]


METHODES = {"Comme la semaine dernière": comme_la_semaine_derniere,
            "Moyenne de 4 semaines": moyenne_de_quatre_semaines,
            "Niveau, jour et saison": niveau_jour_saison}


# ---------- le test sur le passé ----------

def rejouer(series, lundis, methode):
    """Refait les prévisions du passé. Rend des lignes (délégation, jour, réel, prévu)."""
    return [(d, j, s[j], p) for l in lundis for d, s in series.items()
            for j, p in zip(semaine(l), methode(s, l)) if ouvert(j)]


def erreur(lignes):
    """Écart moyen, en part des appels reçus : 0,08 = on se trompe de 8 appels sur 100."""
    return sum(abs(r - p) for *_, r, p in lignes) / sum(r for *_, r, _ in lignes)


def total(lignes, cle):
    """Regroupe les lignes, par jour ou par semaine, toutes délégations ensemble."""
    t = defaultdict(lambda: [0, 0])
    for d, j, r, p in lignes:
        t[cle(j)][0] += r
        t[cle(j)][1] += p
    return [("", k, r, p) for k, (r, p) in sorted(t.items())]


def marges(lignes):
    """Entre quelles limites tombent 8 jours sur 10 : (bas, haut), en part de la prévision."""
    ecarts = sorted(r / p - 1 for *_, r, p in lignes if p)
    return ecarts[int(0.1 * len(ecarts))], ecarts[min(len(ecarts) - 1, int(0.9 * len(ecarts)))]


# ---------- combien de personnes ? (formule d'Erlang C) ----------

def pris_a_temps(appels_heure, personnes, duree=DUREE_APPEL, attente=ATTENTE):
    """Part des appels pris en moins de `attente` secondes, avec ce nombre de personnes."""
    charge = appels_heure * duree / 3600
    if charge == 0:
        return 1.0
    if personnes <= charge:
        return 0.0                                          # la file grandit sans fin
    libre = 1.0                                             # formule d'Erlang B, calculée pas à pas
    for n in range(1, personnes + 1):
        libre = charge * libre / (n + charge * libre)
    attendre = libre / (1 - charge / personnes * (1 - libre))
    return 1 - attendre * math.exp(-(personnes - charge) * attente / duree)


def personnes_utiles(appels_heure, objectif=OBJECTIF):
    n = 0 if appels_heure == 0 else 1
    while pris_a_temps(appels_heure, n) < objectif:
        n += 1
    return n


def profil_horaire(jours, lundi):
    """Comment les appels d'un jour se répartissent dans la journée (8 dernières semaines)."""
    recents = [h for j, h in jours.items() if lundi - timedelta(56) <= j < lundi and ouvert(j)]
    par_heure = [sum(j[i][0] for j in recents) for i in range(len(HEURES))]
    return [n / sum(par_heure) for n in par_heure]


def tout_calculer(appels):
    series = par_jour(appels)
    dernier = max(next(iter(series.values())))
    prochain = dernier + timedelta(7 - dernier.weekday())
    choix = [prochain - timedelta(7 * s) for s in range(2 * SEMAINES_TEST, SEMAINES_TEST, -1)]
    test = [prochain - timedelta(7 * s) for s in range(SEMAINES_TEST, 0, -1)]
    avant = {n: rejouer(series, choix, m) for n, m in METHODES.items()}
    apres = {n: rejouer(series, test, m) for n, m in METHODES.items()}
    gagnante = min(avant, key=lambda n: erreur(avant[n]))

    def jour(j): return j
    def lundi(j): return j - timedelta(j.weekday())
    lignes = apres[gagnante]
    bornes = {d: marges([l for l in avant[gagnante] if l[0] == d]) for d in series}
    dedans = [p * (1 + bornes[d][0]) <= r <= p * (1 + bornes[d][1]) for d, _, r, p in lignes]
    toutes = avant[gagnante] + lignes                        # marges finales : les 24 semaines rejouées
    finales = {d: marges([l for l in toutes if l[0] == d]) for d in series}
    finales["Toutes"] = marges(total(toutes, jour))
    return {
        "prochain": prochain, "gagnante": gagnante, "test": test, "marges": finales, "couverture": moyenne(dedans),
        "methodes": [{"nom": n, "choix": erreur(avant[n]), "jour": erreur(apres[n]), "jour_total": erreur(total(apres[n], jour)),
                      "semaine_total": erreur(total(apres[n], lundi))} for n in METHODES],
        "semaines": {**{d: total([l for l in lignes if l[0] == d], lundi) for d in series}, "Toutes": total(lignes, lundi)},
        "prevu": {d: METHODES[gagnante](s, prochain) for d, s in series.items()},
        "profil": {d: profil_horaire(j, prochain) for d, j in appels.items()},
    }


if __name__ == "__main__":
    r = tout_calculer(lire())
    print(f"Semaine prévue : à partir du {r['prochain']:%d/%m/%Y}. Méthode retenue : {r['gagnante']}")
    for m in r["methodes"]:
        print(f"  {m['nom']:28} choix {m['choix']:6.1%} | test : par jour et délégation {m['jour']:6.1%}, "
              f"par jour {m['jour_total']:6.1%}, par semaine {m['semaine_total']:6.1%}")
    print(f"  Jours tombés dans la marge annoncée (8 sur 10 attendus) : {r['couverture']:.0%}")
