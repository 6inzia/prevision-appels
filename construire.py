"""Rassemble les chiffres et la mise en page dans deux fichiers à ouvrir directement : index.html et visite.html."""
import json
from datetime import timedelta
from pathlib import Path

from donnees import HEURES
from prevision import ATTENTE, DUREE_APPEL, OBJECTIF, lire, ouvert, personnes_utiles, pris_a_temps, semaine, tout_calculer

ICI = Path(__file__).parent
JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"]
SEMAINES_AFFICHEES, SEMAINES_COURBE, MAX_PERSONNES = 12, 30, 8


def fr(n):
    return f"{int(n + 0.5):,}".replace(",", "\u202f")


def texte(nom):
    return (ICI / "page" / nom).read_text(encoding="utf-8")


def chiffres(appels, r):
    """Tout ce dont la page a besoin, et rien de plus."""
    delegations = list(appels)
    lundis = [r["prochain"] - timedelta(7 * s) for s in range(SEMAINES_COURBE, 0, -1)]

    def heure(d, j, h):
        return [sum(appels[x][j][h][k] for x in (delegations if d == "Toutes" else [d])) for k in range(4)]
    grilles = {d: {l: [[heure(d, j, h) for h in range(len(HEURES))] for j in semaine(l)] for l in lundis} for d in ["Toutes", *delegations]}
    attendus = {d: [[p * part for part in r["profil"][d]] for p in r["prevu"][d]] for d in delegations}
    return {
        "delegations": delegations, "heures": list(HEURES), "lundis": [l.isoformat() for l in lundis],
        "dernier": (r["prochain"] - timedelta(3)).isoformat(), "prochain": r["prochain"].isoformat(),
        "semaines": [{"lundi": l.isoformat(), "ferme": [not ouvert(j) for j in semaine(l)],
                      "d": {d: [[c[:2] for c in j] for j in g[l]] for d, g in grilles.items()}} for l in lundis[-SEMAINES_AFFICHEES:]],
        "totaux": {d: [[sum(h[k] for j in g[l] for h in j) for k in range(4)] for l in lundis] for d, g in grilles.items()},
        "prevu": {d: [round(p, 1) for p in v] for d, v in r["prevu"].items()},
        "profil": {d: [round(p, 4) for p in v] for d, v in r["profil"].items()},
        "utile": {d: [[personnes_utiles(a) for a in j] for j in v] for d, v in attendus.items()},
        "pris": {d: [[[round(pris_a_temps(a, n), 3) for n in range(1, MAX_PERSONNES + 1)] for a in j] for j in v] for d, v in attendus.items()},
        "marges": {d: [round(x, 3) for x in m] for d, m in r["marges"].items()},
        "methodes": r["methodes"], "gagnante": r["gagnante"], "couverture": r["couverture"], "nb_test": len(r["test"]),
        "test": {d: [[l.isoformat(), a, round(p)] for _, l, a, p in v] for d, v in r["semaines"].items()},
        "objectif": OBJECTIF, "attente": ATTENTE, "duree": DUREE_APPEL,
    }


def mots_de_la_visite(D):
    """Les chiffres montrés dans la visite animée viennent du même calcul que la page."""
    d = D["delegations"][0]
    lundi = D["semaines"][-1]["d"][d][0]
    attendus = [[p * x for x in D["profil"][d]] for p in D["prevu"][d]]
    pj, ph = max(((j, h) for j in range(5) for h in range(len(HEURES))), key=lambda c: attendus[c[0]][c[1]])
    n = D["utile"][d][pj][ph]
    semaine_passee = [sum(h[0] for h in j) for j in D["semaines"][-1]["d"]["Toutes"]]
    prevus = [sum(D["prevu"][x][j] for x in D["delegations"]) for j in range(5)]
    ordre = sorted(range(5), key=lambda j: prevus[j])
    dernier_test = D["test"][d][-1]
    gagnante = next(m for m in D["methodes"] if m["nom"] == D["gagnante"])
    haut = max(semaine_passee)
    colonnes = "".join(
        f'<rect x="{i * 75 + 6}" y="{190 - v / haut * 160:.0f}" width="56" height="{v / haut * 160:.0f}" rx="4" fill="{"#a87b6a" if v == haut else "#d9c3b8"}"/>'
        f'<text x="{i * 75 + 34}" y="{182 - v / haut * 160:.0f}" text-anchor="middle">{fr(v)}</text><text x="{i * 75 + 34}" y="212" text-anchor="middle">{JOURS[i][:3]}</text>'
        for i, v in enumerate(semaine_passee))

    def li(gauche, droite):
        return f"<li>{gauche} <span>{droite}</span></li>"

    def rang(j, tard):
        return (f'<div class="rang{" tard" if tard else ""}"><span><b>{JOURS[j]}</b><small>{"Le jour le plus chargé" if tard else "Appels prévus"}</small></span>'
                f"<b>{fr(prevus[j])}</b></div>")
    return {
        "matin": "".join(li(f"{HEURES[h]} h", f"{lundi[h][0]} appels, {lundi[h][0] - lundi[h][1]} manqués") for h in range(1, 5)),
        "colonnes": f'<svg class="colonnes" viewBox="0 0 374 218" role="img" aria-label="Appels reçus par jour">{colonnes}</svg>',
        "test_jour": f"Semaine du {dernier_test[0][8:]}/{dernier_test[0][5:7]}", "test_reel": fr(dernier_test[1]), "test_prevu": fr(dernier_test[2]),
        "pris": str(int(D["pris"][d][pj][ph][n - 1] * 100)), "reste": str(100 - int(D["pris"][d][pj][ph][n - 1] * 100)), "attente": str(ATTENTE),
        "pic_n": str(n), "pic_jour": f"{JOURS[pj]}, délégation 1",
        "planning": "".join(li(f"{HEURES[h]} h", f"{D['utile'][d][pj][h]} personnes") for h in range(ph - 1, ph + 4)),
        "rangs": "".join(rang(j, False) for j in sorted(ordre[1:4])) + rang(ordre[-1], True),
        "delegation": "".join(li(JOURS[j], f"{fr(D['prevu'][d][j])} appels") for j in range(5)),
        "total": fr(sum(prevus)), "jour_max": JOURS[ordre[-1]].lower(), "ecart": f"{gagnante['jour'] * 100:.0f} %", "nb_test": str(D["nb_test"]),
    }


def construire():
    appels = lire()
    D = chiffres(appels, tout_calculer(appels))
    donnees = json.dumps(D, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    page = (texte("modele.html").replace("/*STYLE*/", texte("base.css") + texte("theme.css"))
            .replace("/*APPLI*/", texte("appli.js")).replace("/*DONNEES*/", donnees))
    visite = texte("visite.html").replace("/*STYLE*/", texte("visite.css")).replace("/*APPLI*/", texte("visite.js"))
    for cle, valeur in mots_de_la_visite(D).items():
        visite = visite.replace("{{" + cle + "}}", valeur)
    assert "{{" not in visite, "un mot de la visite n'est pas rempli"
    for nom, contenu in (("index.html", page), ("visite.html", visite)):
        (ICI / nom).write_text(contenu, encoding="utf-8", newline="\n")
        print(f"{nom} : {len(contenu.encode()) // 1024} Ko")


if __name__ == "__main__":
    construire()
