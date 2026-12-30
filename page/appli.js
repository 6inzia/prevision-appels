(function () {
  const D = JSON.parse(document.getElementById('donnees').textContent), page = document.getElementById('page'), bulle = document.getElementById('bulle');
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'], NIV = ['n0', 'n1', 'n2', 'n3', 'n4'];
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const etat = {d: 'Toutes', s: D.semaines.length - 1, case: null, n: null};
  const nb = x => Math.round(x).toLocaleString('fr-FR'), pc = (x, c = 0) => (x * 100).toLocaleString('fr-FR', {minimumFractionDigits: c, maximumFractionDigits: c}) + ' %';
  const jourMois = iso => new Date(iso + 'T12:00').toLocaleDateString('fr-FR', {day: 'numeric', month: 'long'}).replace(/^1 /, '1er ');
  const court = iso => iso.slice(8) + '/' + iso.slice(5, 7), somme = t => t.reduce((a, b) => a + b, 0);
  const nomD = d => d === 'Toutes' ? 'Toutes les délégations' : d, pers = n => n + (n > 1 ? ' personnes' : ' personne');
  const evol = (a, b, unite) => { const e = unite === 'pts' ? (a - b) * 100 : (a / b - 1) * 100, t = Math.abs(Math.round(e));
    return t ? `${e > 0 ? '+' : '−'}${t}${unite === 'pts' ? (t > 1 ? ' points' : ' point') : ' %'} sur une semaine` : 'stable sur une semaine'; };

  // la largeur réelle d'une carte : les graphiques sont dessinés à cette taille, leurs textes gardent donc la même taille partout
  const largeur = demi => { const tel = innerWidth <= 900, w = page.clientWidth - (tel ? 32 : 76); return Math.max(260, (demi && innerWidth > 1180 ? (w - 18) / 2.35 : w) - (tel ? 32 : 44)); };

  // ---------- les briques ----------
  const tete = (sur, titre, sous, choixSemaine) => `<div class="tete"><div><div class="surtitre">${sur}</div><h1>${titre}</h1><p class="sous">${sous}</p></div>
    <div class="choix"><label>Délégation<select id="ch-d">${['Toutes', ...D.delegations].map(d => `<option value="${d}"${d === etat.d ? ' selected' : ''}>${d}</option>`).join('')}</select></label>
    ${choixSemaine ? `<label>Semaine du<select id="ch-s">${D.semaines.map((s, i) => `<option value="${i}"${i === etat.s ? ' selected' : ''}>${jourMois(s.lundi)}</option>`).reverse().join('')}</select></label>` : ''}</div></div>`;
  const kpis = l => `<div class="kpis">${l.map(([lib, val, mini]) => `<div class="carte kpi"><div class="lib">${lib}</div><div class="val">${val}</div><div class="mini">${mini}</div></div>`).join('')}</div>`;
  const pied = `<div class="pied"><p class="geant">cinzia</p><p>Tous les appels sont inventés. Données arrêtées au ${jourMois(D.dernier)} ${D.dernier.slice(0, 4)}.</p></div>`;
  const tableau = (titres, lignes) => `<details class="chiffres"><summary>Voir les chiffres</summary><div><table><thead><tr>${titres.map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${lignes.map(l => `<tr>${l.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;

  // une grille jours × heures ; valeur(j, h) rend null si le jour est férié
  function grille(valeur, bulleDe, unite, choisie) {
    const v = JOURS.map((_, j) => D.heures.map((_, h) => valeur(j, h))), maxi = Math.max(...v.flat().map(x => x || 0), 1);
    return `<table class="grille"><thead><tr><th></th>${JOURS.map(j => `<th scope="col"><abbr title="${j}" style="text-decoration:none">${j.slice(0, 3)}</abbr></th>`).join('')}</tr></thead><tbody>${D.heures.map((H, h) => `<tr><th scope="row">${H} h</th>${JOURS.map((J, j) => v[j][h] === null
      ? '<td><span class="ferme">férié</span></td>' : `<td><button type="button" class="${NIV[Math.min(4, Math.floor(v[j][h] / maxi * 4.99))]}" style="--i:${h + j}" data-c="${j},${h}" data-b="${bulleDe(j, h)}" aria-label="${J} ${H} h : ${v[j][h]} ${unite}"${choisie ? ` aria-pressed="${choisie === j + ',' + h}"` : ''}>${v[j][h]}</button></td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="echelle">moins${NIV.map(n => `<i class="${n}"></i>`).join('')}plus</div>`;
  }

  // des courbes : series = [{nom, couleur, tirets, v:[…]}] ; une seule échelle, qui part de zéro
  function courbes(noms, series, unite, demi) {
    const L = largeur(demi), etroit = L < 520, H = etroit ? 210 : 260, g = 44, dr = 14, b = 28, h = 14, tout = series.flatMap(s => s.v).filter(x => x !== null);
    const brut = Math.max(...tout) * 1.05, p10 = 10 ** Math.floor(Math.log10(brut / 4)), pas = [1, 2, 2.5, 5, 10].map(k => k * p10).find(p => p * 4 >= brut), n = Math.ceil(brut / pas), haut = pas * n;
    const x = i => g + i * (L - g - dr) / (noms.length - 1), y = v => H - b - v / haut * (H - b - h), saut = Math.ceil(noms.length / (etroit ? 5 : 9));
    const chemin = v => v.map((k, i) => k === null ? '' : `${i && v[i - 1] !== null ? 'L' : 'M'}${x(i).toFixed(1)} ${y(k).toFixed(1)}`).join('');
    const code = encodeURIComponent(JSON.stringify({noms, unite, g, pas: (L - g - dr) / (noms.length - 1), L, s: series.map(s => [s.nom, s.v])}));
    return `<div class="graphe" data-courbe="${code}">${series.length > 1 ? `<div class="legende">${series.map(s => `<span><i style="--c:${s.couleur}"></i>${s.nom}</span>`).join('')}</div>` : ''}
      <svg viewBox="0 0 ${L} ${H}" role="img" aria-label="${series.map(s => s.nom).join(' et ')}, ${unite}">
      ${Array.from({length: n + 1}, (_, i) => `<line class="axe" x1="${g}" x2="${L - dr}" y1="${y(pas * i)}" y2="${y(pas * i)}"/><text x="${g - 8}" y="${y(pas * i) + 4}" text-anchor="end">${nb(pas * i)}</text>`).join('')}
      ${noms.map((t, i) => (noms.length - 1 - i) % saut ? '' : `<text x="${x(i)}" y="${H - 6}" text-anchor="${i === noms.length - 1 ? 'end' : 'middle'}">${t}</text>`).join('')}
      <line class="viseur" y1="${h}" y2="${H - b}"/>
      ${series.map(s => `<path class="${s.tirets ? '' : 'trace'}" ${s.tirets ? 'stroke-dasharray="6 5"' : 'pathLength="1"'} d="${chemin(s.v)}" fill="none" stroke="${s.couleur}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(s.v.length - 1)}" cy="${y(s.v.at(-1))}" r="4.5" fill="${s.couleur}" stroke="#fff" stroke-width="2"/>`).join('')}</svg></div>`;
  }

  // ---------- page 1 : la semaine passée ----------
  function passee() {
    const S = D.semaines[etat.s], c = S.d[etat.d], T = D.totaux[etat.d], k = T.length - D.semaines.length + etat.s, [a, r, m, p] = T[k], [a0, r0, m0, p0] = T[k - 1];
    const perdu = (j, h) => c[j][h][0] - c[j][h][1], noms = D.lundis.slice(-26), f = T.slice(-26);
    const pire = JOURS.flatMap((J, j) => S.ferme[j] ? [] : D.heures.map((H, h) => [perdu(j, h), `${J.toLowerCase()} ${H} h`])).sort((u, v) => v[0] - u[0])[0];
    return tete(nomD(etat.d), `Semaine du ${jourMois(S.lundi)}`, 'Combien d’appels, combien de personnes jointes, et à quels moments le téléphone a sonné dans le vide.', true)
      + kpis([['Appels reçus', nb(a), evol(a, a0)], ['Taux de réponse humaine', pc(r / a), evol(r / a, r0 / a0, 'pts')],
              ['Arrivés sur la messagerie', nb(m), evol(m, m0)], ['Rappelés sous 48 h', pc(p / m), evol(p / m, p0 / m0, 'pts')]])
      + `<div class="deux"><section class="carte"><h2>Quand les appels se perdent</h2><p class="sous">Nombre d’appels où personne n’a répondu. Le moment le plus difficile : <b>${pire[1]}</b>, avec ${nb(pire[0])} appels manqués.</p>
        ${grille((j, h) => S.ferme[j] ? null : perdu(j, h), (j, h) => `${JOURS[j]} ${D.heures[h]} h|${c[j][h][0]} appels reçus|${c[j][h][1]} pris par une personne|${perdu(j, h)} manqués`, 'appels manqués')}</section>
        <div><section class="carte"><h2>Les appels sur six mois</h2><p class="sous">Total de chaque semaine. Le creux correspond au mois d’août.</p>
        ${courbes(noms.map(court), [{nom: 'Appels reçus', couleur: '#a87b6a', v: f.map(t => t[0])}], 'appels par semaine', true)}
        ${tableau(['Semaine du', 'Appels', 'Pris', 'Messagerie', 'Rappelés'], f.map((t, i) => [court(noms[i]), ...t.map(nb)]).reverse())}</section>
        <section class="carte"><h2>Le taux de réponse par délégation</h2><p class="sous">Part des appels pris par une personne, cette semaine-là.</p>
        <div class="paires">${D.delegations.map(d => { const t = somme(S.d[d].flat().map(x => x[1])) / somme(S.d[d].flat().map(x => x[0])); return `<div class="meth${etat.d === 'Toutes' || etat.d === d ? ' gagne' : ''}"><div class="t"><span>${d}</span><b>${pc(t)}</b></div><div class="p"><span style="width:${t * 100}%"></span></div></div>`; }).join('')}</div></section></div></div>` + pied;
  }

  // ---------- page 2 : la semaine prochaine ----------
  const parD = () => etat.d === 'Toutes' ? D.delegations : [etat.d];
  const prevuH = (j, h) => somme(parD().map(d => D.prevu[d][j] * D.profil[d][h])), utile = (d, j, h) => D.utile[d][j][h];
  function barres(v, avant, [bas, haut]) {
    const L = largeur(), etroit = L < 520, H = 270, sol = 226, maxi = Math.max(...v.map(x => x * (1 + haut)), ...avant) * 1.04, y = x => sol - x / maxi * (sol - 10), pas = L / 5, l = Math.min(64, pas * .4);
    const barre = (x, haute, couleur, j) => `<path class="monte" style="--i:${j}" d="M${x} ${sol}V${y(haute) + 4}q0-4 4-4h${l - 8}q4 0 4 4V${sol}z" fill="${couleur}"/>`;
    return `<div class="graphe"><div class="legende"><span><i class="bloc" style="--c:#c9c4bb"></i>Semaine passée</span><span><i class="bloc" style="--c:#a87b6a"></i>Prévision</span><span><i class="trait" style="--c:#4b4642"></i>Marge : 8 jours sur 10</span></div>
      <svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Appels prévus par jour"><line class="axe" x1="0" x2="${L}" y1="${sol}" y2="${sol}"/>${v.map((x, j) => { const c = pas * (j + .5), m = c + 1 + l / 2;
        return `<g data-b="${JOURS[j]}|${nb(x)} appels prévus|entre ${nb(x * (1 + bas))} et ${nb(x * (1 + haut))} huit fois sur dix|${nb(avant[j])} la semaine passée" tabindex="0"><rect x="${c - pas / 2}" y="0" width="${pas}" height="${sol}" fill="transparent"/>
        ${avant[j] ? barre(c - 1 - l, avant[j], '#c9c4bb', j) : ''}${x ? barre(c + 1, x, '#a87b6a', j) : ''}<line x1="${m}" x2="${m}" y1="${y(x * (1 + haut))}" y2="${y(x * (1 + bas))}" stroke="#4b4642" stroke-width="2.5" stroke-linecap="round"/>
        <text class="fort" x="${c}" y="${sol + 19}" text-anchor="middle">${nb(x)}</text><text x="${c}" y="${sol + 36}" text-anchor="middle">${etroit ? JOURS[j].slice(0, 3) : JOURS[j]}</text></g>`; }).join('')}</svg></div>`;
  }
  function simulateur() {
    if (!etat.case) return '';
    const [j, h] = etat.case.split(',').map(Number), quand = `${JOURS[j]}, ${D.heures[h]} h`, a = prevuH(j, h);
    if (etat.d === 'Toutes') return `<h2>${quand}</h2><p class="sous">${nb(a)} appels prévus sur l’heure. Choisissez une délégation en haut de la page pour essayer d’autres effectifs.</p>
      <ul class="par-d">${D.delegations.map(d => `<li>${d}<span>${nb(D.prevu[d][j] * D.profil[d][h])} appels · <b>${pers(utile(d, j, h))}</b></span></li>`).join('')}</ul>`;
    const u = utile(etat.d, j, h), n = etat.n ?? u, t = D.pris[etat.d][j][h][n - 1], maxi = D.pris[etat.d][j][h].length;
    const mot = t < D.objectif ? ['non', n === u - 1 ? 'Il manque une personne pour tenir l’objectif.' : `Il manque ${u - n} personnes pour tenir l’objectif.`]
      : n === u ? ['ok', 'C’est l’effectif juste : assez pour répondre, sans personne en trop.'] : ['plus', `L’objectif est tenu avec ${pers(u)} : ${n - u === 1 ? 'une peut' : n - u + ' peuvent'} faire autre chose.`];
    return `<h2>${quand}</h2><p class="sous">${nb(a)} appels prévus sur l’heure. Et si on changeait le nombre de personnes ?</p>
      <div class="gros">${pc(Math.min(t, .99))}</div><p class="sous" style="margin-bottom:0">des appels pris en moins de ${D.attente} secondes</p><div class="jauge"><span style="width:${t * 100}%"></span><em></em></div>
      <div class="ligne"><button class="rond" type="button" data-n="${n - 1}" aria-label="Une personne de moins"${n <= 1 ? ' disabled' : ''}>−</button><b>${pers(n)}</b><button class="rond" type="button" data-n="${n + 1}" aria-label="Une personne de plus"${n >= maxi ? ' disabled' : ''}>+</button></div>
      <div class="verdict ${mot[0]}">${mot[1]}</div>`;
  }
  function prochaine() {
    const v = JOURS.map((_, j) => somme(parD().map(d => D.prevu[d][j]))), der = D.semaines.at(-1).d[etat.d], avant = der.map(j => somme(j.map(h => h[0])));
    const cases = JOURS.flatMap((J, j) => D.heures.map((H, h) => [prevuH(j, h), j, h])).sort((a, b) => b[0] - a[0]), [x, pj, ph] = cases[0], besoin = (j, h) => somme(parD().map(d => utile(d, j, h)));
    if (!etat.case) etat.case = `${pj},${ph}`;
    const jm = v.indexOf(Math.max(...v)), bmax = Math.max(...cases.map(c => besoin(c[1], c[2])));
    return tete(nomD(etat.d), `Semaine du ${jourMois(D.prochain)}`, 'Combien d’appels attendre, et combien de personnes prévoir au téléphone, heure par heure.')
      + kpis([['Appels prévus', nb(somme(v)), evol(somme(v), somme(avant))], ['Jour le plus chargé', JOURS[jm], `${nb(v[jm])} appels prévus`],
              ['Heure de pointe', `${JOURS[pj].slice(0, 3)}. ${D.heures[ph]} h`, `${nb(x)} appels sur l’heure`], ['Personnes à l’heure de pointe', bmax, etat.d === 'Toutes' ? 'toutes délégations réunies' : 'au téléphone en même temps']])
      + `<section class="carte"><h2>Les appels attendus</h2><p class="sous">Le chiffre est la prévision du jour. Le trait vertical montre la marge d’erreur, mesurée sur les 24 dernières semaines.</p>${barres(v, avant, D.marges[etat.d])}
        ${tableau(['Jour', 'Prévision', 'Au moins', 'Au plus', 'Semaine passée'], v.map((k, j) => [JOURS[j], nb(k), nb(k * (1 + D.marges[etat.d][0])), nb(k * (1 + D.marges[etat.d][1])), nb(avant[j])]))}</section>
        <div class="deux"><section class="carte"><h2>Combien de personnes au téléphone</h2><p class="sous">Pour prendre ${pc(D.objectif)} des appels en moins de ${D.attente} secondes, avec ${D.duree / 60} minutes par appel. <b>Cliquez sur une case</b> pour essayer un autre effectif.</p>
        ${grille(besoin, (j, h) => `${JOURS[j]} ${D.heures[h]} h|${nb(prevuH(j, h))} appels prévus|${pers(besoin(j, h))}`, 'personnes', etat.case)}</section>
        <section class="carte simu" id="simu" aria-live="polite">${simulateur()}</section></div>` + pied;
  }

  // ---------- page 3 : la fiabilité ----------
  function fiabilite() {
    const M = D.methodes, g = M.find(m => m.nom === D.gagnante), naif = M[0], s = D.test[etat.d], maxi = Math.max(...M.map(m => m.jour));
    return tete('Le test', 'Peut-on s’y fier ?', 'Pour chaque semaine passée, on refait la prévision sans montrer la réponse au calcul, puis on compare.')
      + kpis([['Écart moyen', pc(g.jour, 1), 'par jour et par délégation'], ['Écart sur un jour entier', pc(g.jour_total, 1), 'toutes délégations réunies'],
              ['Jours dans la marge', pc(D.couverture), '80 % étaient attendus'], ['Semaines testées', D.nb_test, 'jamais vues par le calcul']])
      + `<section class="carte"><h2>Prévu et reçu, semaine après semaine</h2><p class="sous">${nomD(etat.d)}. Chaque point prévu a été calculé avec les seules semaines d’avant.</p>
        ${courbes(s.map(l => court(l[0])), [{nom: 'Appels reçus', couleur: '#67645e', v: s.map(l => l[1])}, {nom: 'Appels prévus', couleur: '#a87b6a', tirets: true, v: s.map(l => l[2])}], 'appels par semaine')}
        ${tableau(['Semaine du', 'Reçus', 'Prévus', 'Écart'], s.map(l => [court(l[0]), nb(l[1]), nb(l[2]), (l[2] > l[1] ? '+' : '−') + pc(Math.abs(l[2] / l[1] - 1), 1)]).reverse())}</section>
        <div class="deux"><section class="carte"><h2>Trois méthodes comparées</h2><p class="sous">Écart moyen par jour et par délégation : plus la barre est courte, mieux c’est.</p>
        ${M.map(m => `<div class="meth${m === g ? ' gagne' : ''}"><div class="t"><span>${m.nom}${m === g ? ' (retenue)' : ''}</span><b>${pc(m.jour, 1)}</b></div><div class="p"><span style="width:${m.jour / maxi * 100}%"></span></div></div>`).join('')}
        <p class="note">${naif.semaine_total < g.semaine_total ? `<b>Elle ne gagne pas partout.</b> Pour le seul total de la semaine, toutes délégations réunies, recopier la semaine d’avant se trompe moins (${pc(naif.semaine_total, 1)} contre ${pc(g.semaine_total, 1)}). La méthode retenue est utile là où on en a besoin : pour organiser chaque jour, dans chaque délégation.` : `Pour le total de la semaine, elle se trompe de ${pc(g.semaine_total, 1)}, contre ${pc(naif.semaine_total, 1)} en recopiant la semaine d’avant.`}</p>
        ${tableau(['Méthode', 'Jour et délégation', 'Jour', 'Semaine'], M.map(m => [m.nom, pc(m.jour, 1), pc(m.jour_total, 1), pc(m.semaine_total, 1)]))}</section>
        <section class="carte"><h2>Ce que le calcul ne sait pas</h2><p class="sous">Une prévision aide à décider, elle ne remplace pas ce que savent les équipes.</p><ul class="points">
        <li>Un <b>courrier envoyé à tous</b> fait sonner le téléphone : il faut l’annoncer, le passé ne le dit pas.</li><li>Un <b>pont</b> ou une grève peuvent vider une journée.</li>
        <li>L’effectif suppose des appels de <b>${D.duree / 60} minutes</b> en moyenne et des personnes qui ne font que répondre.</li><li>Les données sont <b>inventées</b> : ce sont la méthode et le test qui comptent, pas ces chiffres.</li></ul></section></div>` + pied;
  }

  // ---------- affichage ----------
  const pages = {passee, prochaine, fiabilite}, titres = {passee: 'Semaines passées', prochaine: 'Semaine prochaine', fiabilite: 'Fiabilité'};
  const ici = () => pages[location.hash.slice(1)] ? location.hash.slice(1) : 'passee';
  let vue = null;
  function afficher(id) {                                   // id = l'élément à garder sous le doigt après un simple réglage
    const nom = ici(), neuve = nom !== vue;
    page.className = neuve ? '' : 'deja'; page.innerHTML = pages[nom](); bulle.style.opacity = 0;
    if (id) document.querySelector(id)?.focus({preventScroll: true});
    if (!neuve) return;
    document.title = titres[nom] + ' · Prévision d’appels'; scrollTo({top: 0, behavior: 'instant'});
    const nav = document.querySelector('.nav'), a = nav.querySelector(`a[href="#${nom}"]`), vieux = nav.querySelector('.actif');
    nav.querySelectorAll('a').forEach(l => { l.classList.toggle('actif', l === a); l === a ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current'); });
    let p = nav.querySelector('.pastille'); if (!p) { p = document.createElement('i'); p.className = 'pastille'; nav.prepend(p); }
    p.style.cssText = `top:${a.offsetTop}px;height:${a.offsetHeight}px`;
    if (vieux && vieux !== a && !calme) p.animate([{transform: `translateY(${vieux.offsetTop - a.offsetTop}px)`}, {transform: 'none'}], {duration: 550, easing: 'cubic-bezier(.6,0,.2,1)'});
    vue = nom;
  }
  addEventListener('hashchange', () => afficher());
  let large = innerWidth, attente = 0; addEventListener('resize', () => { if (large === innerWidth) return; large = innerWidth; clearTimeout(attente); attente = setTimeout(() => afficher(), 150); });
  page.addEventListener('change', e => {
    if (e.target.id === 'ch-d') { etat.d = e.target.value; etat.case = etat.n = null; } else if (e.target.id === 'ch-s') etat.s = +e.target.value; else return;
    afficher('#' + e.target.id);
  });
  page.addEventListener('click', e => {
    const c = e.target.closest('[data-c]'), n = e.target.closest('[data-n]'), simu = document.getElementById('simu');
    if (!simu || !(c || n)) return;
    if (c) { etat.case = c.dataset.c; etat.n = null; page.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b === c)); }
    else etat.n = +n.dataset.n;
    const avant = simu.querySelector('.jauge span')?.style.width, plus = n && n.textContent === '+'; simu.innerHTML = simulateur();
    const j = simu.querySelector('.jauge span'); if (j && avant && !calme) j.animate([{width: avant}, {width: j.style.width}], {duration: 500, easing: 'cubic-bezier(.2,.8,.2,1)'});
    if (n) { const b = simu.querySelectorAll('.rond'); (b[+plus].disabled ? b[+!plus] : b[+plus]).focus({preventScroll: true}); }
    else if (innerWidth <= 1180) simu.scrollIntoView({behavior: calme ? 'auto' : 'smooth', block: 'center'});
  });

  // la bulle : au survol, au toucher ou au clavier
  const montrer = (lignes, x, y) => { bulle.innerHTML = lignes.map((l, i) => i ? `<div>${l}</div>` : `<b>${l}</b>`).join(''); const r = bulle.getBoundingClientRect();
    bulle.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + 'px'; bulle.style.top = (y - r.height - 14 < 8 ? y + 18 : y - r.height - 14) + 'px'; bulle.style.opacity = 1; };
  const cacher = () => { bulle.style.opacity = 0; page.querySelectorAll('.viseur').forEach(v => v.style.opacity = 0); };
  page.addEventListener('pointermove', e => {
    const b = e.target.closest('[data-b]'), g = e.target.closest('[data-courbe]');
    if (b) return montrer(b.dataset.b.split('|'), e.clientX, e.clientY);
    if (!g) return cacher();
    const k = JSON.parse(decodeURIComponent(g.dataset.courbe)), r = g.querySelector('svg').getBoundingClientRect(), i = Math.max(0, Math.min(k.noms.length - 1, Math.round(((e.clientX - r.left) / r.width * k.L - k.g) / k.pas)));
    const v = g.querySelector('.viseur'); v.setAttribute('x1', k.g + i * k.pas); v.setAttribute('x2', k.g + i * k.pas); v.style.opacity = 1;
    montrer(['Semaine du ' + k.noms[i], ...k.s.map(s => `${s[0]} : ${nb(s[1][i])}`)], r.left + (k.g + i * k.pas) / k.L * r.width, e.clientY);
  });
  page.addEventListener('pointerleave', cacher); addEventListener('scroll', cacher, {passive: true});
  page.addEventListener('focusin', e => { const b = e.target.closest('[data-b]'); if (b && b.matches(':focus-visible')) { const r = b.getBoundingClientRect(); montrer(b.dataset.b.split('|'), r.left + r.width / 2, r.top); } });
  page.addEventListener('focusout', cacher);
  afficher();
})();
