"""Lancer : python -m unittest tests"""
import unittest
from datetime import date, timedelta

import donnees
import prevision as p

APPELS = p.lire()
SERIES = p.par_jour(APPELS)
LUNDI = date(2026, 10, 5)


class Donnees(unittest.TestCase):
    def test_le_fichier_se_refait_a_l_identique(self):
        lignes = [[str(c) for c in l] for l in donnees.inventer()]
        with open(donnees.FICHIER, encoding="utf-8") as f:
            self.assertEqual([l.strip().split(",") for l in f][1:], lignes)

    def test_jours_feries(self):
        attendus = {date(2026, 4, 6), date(2026, 5, 14), date(2026, 5, 25), date(2026, 11, 11), date(2026, 7, 14)}   # Pâques : 5 avril 2026
        self.assertLessEqual(attendus, donnees.feries(2026))
        self.assertEqual(len(donnees.feries(2026)), 11)

    def test_les_comptes_se_tiennent(self):
        for jours in APPELS.values():
            for heures in jours.values():
                for appels, repondus, messagerie, rappeles in heures:
                    self.assertTrue(0 <= rappeles <= messagerie <= appels - repondus)

    def test_personne_n_appelle_un_jour_ferie(self):
        self.assertTrue(all(s[date(2026, 11, 11)] == 0 for s in SERIES.values()))


class Prevision(unittest.TestCase):
    def test_le_calcul_ne_voit_jamais_l_avenir(self):
        """On fausse toutes les semaines à partir de LUNDI : la prévision ne doit pas bouger."""
        for nom, methode in p.METHODES.items():
            for serie in SERIES.values():
                fausse = {j: v if j < LUNDI else 99999 for j, v in serie.items()}
                self.assertEqual(methode(serie, LUNDI), methode(fausse, LUNDI), nom)

    def test_zero_appel_prevu_un_jour_ferie(self):
        for methode in p.METHODES.values():
            self.assertEqual(methode(SERIES["Délégation 1"], date(2026, 11, 9))[2], 0)

    def test_appels_toujours_pareils(self):
        """Si rien ne change jamais, toutes les méthodes doivent tomber juste."""
        serie = {date(2025, 1, 6) + timedelta(i): 100 for i in range(700) if (date(2025, 1, 6) + timedelta(i)).weekday() < 5}
        for methode in p.METHODES.values():
            for v in methode(serie, date(2026, 10, 12)):
                self.assertAlmostEqual(v, 100, places=6)

    def test_la_methode_retenue_bat_la_copie(self):
        r = p.tout_calculer(APPELS)
        ecart = {m["nom"]: m["jour"] for m in r["methodes"]}
        self.assertLess(ecart[r["gagnante"]], ecart["Comme la semaine dernière"])


class Personnes(unittest.TestCase):
    def test_formule_erlang(self):
        """Une seule personne : la part qui attend est égale à la charge (résultat connu)."""
        self.assertAlmostEqual(p.pris_a_temps(9, 1, duree=200, attente=0), 0.5)
        # 10 erlangs et 14 personnes : 17,4 % des appels attendent (table d'Erlang C)
        self.assertAlmostEqual(1 - p.pris_a_temps(180, 14, duree=200, attente=0), 0.174, places=3)

    def test_plus_de_personnes_plus_de_reponses(self):
        parts = [p.pris_a_temps(24, n) for n in range(1, 9)]
        self.assertEqual(parts, sorted(parts))

    def test_l_effectif_est_juste(self):
        for appels in (1, 8, 15, 30, 60):
            n = p.personnes_utiles(appels)
            self.assertGreaterEqual(p.pris_a_temps(appels, n), p.OBJECTIF)
            self.assertLess(p.pris_a_temps(appels, n - 1) if n > 1 else 0, p.OBJECTIF)


if __name__ == "__main__":
    unittest.main()
