"""Invente les appels de six délégations, heure par heure, et les écrit dans appels.csv.

Rien n'est réel. On imite seulement ce qu'on observe dans un standard : un lundi chargé,
un pic en fin de matinée, un creux en août, des jours fériés, et des imprévus.
Le hasard est fixé (GRAINE) : relancer le programme redonne exactement les mêmes chiffres.
"""
import csv
import math
import random
from datetime import date, timedelta
from pathlib import Path

GRAINE = 7
DEBUT, FIN = date(2025, 1, 6), date(2026, 11, 27)        # un lundi, un vendredi
HEURES = range(8, 18)
FICHIER = Path(__file__).with_name("appels.csv")
COLONNES = ["jour", "heure", "delegation", "appels", "repondus", "messagerie", "rappeles_48h"]

DELEGATIONS = {"Délégation 1": 150, "Délégation 2": 118, "Délégation 3": 96,
               "Délégation 4": 132, "Délégation 5": 74, "Délégation 6": 105}      # appels d'un jour moyen
EQUIPE = {"Délégation 1": 4, "Délégation 2": 4, "Délégation 3": 3,
          "Délégation 4": 4, "Délégation 5": 3, "Délégation 6": 3}                # personnes au téléphone
JOUR = [1.24, 1.07, 0.96, 0.99, 0.74]
HEURE = [0.05, 0.12, 0.155, 0.14, 0.05, 0.06, 0.125, 0.125, 0.105, 0.07]
MOIS = [1.12, 1.04, 1.03, 0.98, 0.92, 1.00, 0.86, 0.62, 1.10, 1.12, 1.05, 0.88]


def feries(annee):
    """Les jours fériés français d'une année (Pâques par la méthode de Meeus)."""
    a, b, c = annee % 19, annee // 100, annee % 100
    d, e = divmod(b, 4)
    g = (8 * b + 13) // 25
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    m = (32 + 2 * e + 2 * i - h - k) % 7
    n = (a + 11 * h + 22 * m) // 451
    mois, jour = divmod(h + m - 7 * n + 114, 31)
    paques = date(annee, mois, jour + 1)
    fixes = [(1, 1), (5, 1), (5, 8), (7, 14), (8, 15), (11, 1), (11, 11), (12, 25)]
    return {date(annee, *f) for f in fixes} | {paques + timedelta(j) for j in (1, 39, 50)}


def saison(jour):
    """Passe en douceur d'un mois à l'autre."""
    x = jour.month - 1 + (jour.day - 15) / 30
    bas = math.floor(x)
    return MOIS[bas % 12] * (1 - x + bas) + MOIS[(bas + 1) % 12] * (x - bas)


def tirage(hasard, moyenne):
    """Un nombre d'appels autour d'une moyenne, un peu plus dispersé qu'un pur hasard."""
    return max(0, round(hasard.gauss(moyenne, math.sqrt(moyenne * 1.3)))) if moyenne > 0 else 0


def inventer():
    hasard = random.Random(GRAINE)
    fermes = feries(DEBUT.year) | feries(FIN.year)
    humeur = {d: 0.0 for d in DELEGATIONS}                # une semaine chargée en annonce souvent une autre
    imprevus = {}                                         # un courrier envoyé à tous : deux jours très chargés
    jour = DEBUT
    while jour <= FIN:
        if jour.weekday() == 0:
            commun = hasard.gauss(0, 0.03)
            humeur = {d: 0.7 * h + commun + hasard.gauss(0, 0.04) for d, h in humeur.items()}
            if hasard.random() < 0.06:
                debut = jour + timedelta(hasard.randrange(4))
                imprevus.update({debut: 1.35, debut + timedelta(1): 1.2})
        if jour.weekday() < 5:
            for d, base in DELEGATIONS.items():
                tendance = 1 + 0.06 * (jour - DEBUT).days / 365
                niveau = base * JOUR[jour.weekday()] * saison(jour) * tendance * math.exp(humeur[d]) * imprevus.get(jour, 1)
                niveau *= 0 if jour in fermes else 1.18 if jour - timedelta(1) in fermes else 1
                for heure, part in zip(HEURES, HEURE):
                    appels = tirage(hasard, niveau * part)
                    charge = appels * 4 / 60 / EQUIPE[d]  # 4 minutes par appel
                    reussite = min(0.97, max(0.35, 1.06 - 0.75 * charge + hasard.gauss(0, 0.04)))
                    repondus = sum(hasard.random() < reussite for _ in range(appels))
                    messagerie = sum(hasard.random() < 0.7 for _ in range(appels - repondus))
                    rappeles = sum(hasard.random() < 0.68 for _ in range(messagerie))
                    yield [jour.isoformat(), heure, d, appels, repondus, messagerie, rappeles]
        jour += timedelta(1)


if __name__ == "__main__":
    lignes = list(inventer())
    with FICHIER.open("w", encoding="utf-8", newline="") as f:
        ecrire = csv.writer(f, lineterminator="\n")
        ecrire.writerow(COLONNES)
        ecrire.writerows(lignes)
    print(f"{len(lignes)} lignes, {sum(l[3] for l in lignes)} appels inventés dans {FICHIER.name}")
