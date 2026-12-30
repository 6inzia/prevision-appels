# Prévision d'appels

Un standard téléphonique, six délégations, une question : **combien de personnes faut-il au téléphone la semaine prochaine, heure par heure ?**

**Voir la démonstration : https://6inzia.github.io/prevision-appels/** (et sa [visite animée](https://6inzia.github.io/prevision-appels/visite.html))

Projet de démonstration. **Toutes les données sont inventées** par `donnees.py`.

## Ce qu'il montre

- **Semaines passées** : appels reçus, taux de réponse, messagerie, rappels sous 48 h, et les heures où les appels se perdent
- **Semaine prochaine** : les appels attendus avec leur marge d'erreur, puis l'effectif conseillé pour chaque heure, avec un simulateur
- **Fiabilité** : la prévision est refaite sur 12 semaines passées sans voir la réponse, et comparée à deux méthodes simples

## Résultat du test

Écart moyen, en part des appels reçus :

| Méthode | Par jour et par délégation | Par jour | Par semaine |
|---|---|---|---|
| Comme la semaine dernière | 13,1 % | 7,4 % | 5,4 % |
| Moyenne de 4 semaines | 13,8 % | 11,4 % | 10,6 % |
| Niveau, jour et saison (retenue) | 10,6 % | 7,4 % | 7,3 % |

La méthode retenue est la plus juste là où on s'en sert : chaque jour, dans chaque délégation. Pour le seul total de la semaine, recopier la semaine d'avant fait mieux, et la page le dit.

## La méthode

1. Le niveau récent : six semaines, les dernières comptent davantage.
2. Le poids de chaque jour de la semaine, la saison de l'an dernier (comptée à moitié) et les jours fériés.
3. La marge : l'intervalle où sont tombés 8 jours sur 10 dans les semaines rejouées.
4. L'effectif : formule d'Erlang C, pour prendre 90 % des appels en moins de 30 secondes.

Le choix de la méthode se fait sur 12 semaines, la note finale sur les 12 suivantes.

## Lancer

Python 3.12, sans rien installer :

```
python donnees.py       # invente les appels
python prevision.py     # affiche le résultat du test
python construire.py    # fabrique index.html et visite.html
python -m unittest tests
```

La page est écrite en CSS et JavaScript sans bibliothèque. La mise en scène de la visite s'inspire de rhodeskin.com.
