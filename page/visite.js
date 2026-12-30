
(function(){
  addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelector('.quitter').click(); });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const un = (s, d) => (d || document).querySelector(s), tous = (s, d) => [...(d || document).querySelectorAll(s)];
  const borne = (v, a, b) => Math.min(b, Math.max(a, v)), doux = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
  const visible = (el, o) => { el.style.opacity = o; el.style.visibility = o > .01 ? 'visible' : 'hidden'; };
  const A = un('#parcours'), B = un('#liste'), C = un('#regards'), D = un('#essayer');
  /* Une porte : v = hauteurs d'écran défilées depuis le début du chapitre. Fermée à 0, ouverte à 1. */
  const porte = (chap, v) => {
    const e = doux(borne((v - .05) / .9, 0, 1)) * 100, [g, d] = tous('.porte', chap), fixes = tous('.fixe', chap);
    g.style.transform = `translateX(${-e}%)`; d.style.transform = `translateX(${e}%)`;
    if (fixes.length) { fixes[0].style.transform = `translateX(${e}%)`; fixes[1].style.transform = `translateX(${-e}%)`; }
  };
  const pas = tous('.pas'), N = pas.length, PAS = .8;                            // chapitre 1 : 1 écran de porte + 5 étapes
  const rangs = tous('.rang'), K = rangs.findIndex(r => r.classList.contains('tard')), M = 3, VUE = .8;                                  // chapitre 3 : 1 écran de porte + 3 vues
  const cadran = un('#heures'), fin = +cadran.dataset.fin, maxi = +cadran.dataset.max;
  function dessiner(s){
    const h = innerHeight, v = el => (s - el.offsetTop) / h;
    // 1. le parcours
    let y = v(A); porte(A, y); visible(un('.descendre'), borne(1 - y * 6, 0, 1));
    const p = borne((y - 1) / PAS, 0, N - .001);
    pas.forEach((el, i) => {
      const t = p - i, entree = i ? borne(t / .22, 0, 1) : 1, sortie = i === N - 1 ? 0 : borne((t - .8) / .2, 0, 1);
      visible(el, i && t < 0 ? 0 : entree * (1 - sortie));
      el.firstElementChild.style.transform = `translate(-50%,-50%) translateY(${(1 - entree) * 90 - sortie * 90}px) scale(${.94 + .06 * entree - .05 * sortie})`;
    });
    const n = Math.round(fin * borne((p - 3) / .7, 0, 1));
    cadran.textContent = n + cadran.dataset.unite; un('#arc').style.strokeDashoffset = 100 - Math.min(1, n / maxi) * 100;
    un('.compte').textContent = (Math.floor(p) + 1) + ' / ' + N; un('.rail i', A).style.top = p / N * 100 * .8 / ((N - .001) / N) + '%';
    // 2. la liste : le panneau grandit, les lignes arrivent, puis le retard remonte
    y = v(B); const grand = doux(borne((y + .35) / 1.1, 0, 1)), monte = doux(borne((y - 1.35) / .7, 0, 1));
    un('.panneau').style.clipPath = `inset(${(1 - grand) * 24}% ${(1 - grand) * 19}% round ${(1 - grand) * 34}px)`;
    un('.panneau .dedans').style.transform = `scale(${.62 + .38 * grand})`;
    rangs.forEach((el, i) => {
      const arrive = doux(borne((y - .3 - i * .13) / .45, 0, 1)), place = K < 0 ? i : i === K ? K * (1 - monte) : i + monte;
      el.style.opacity = arrive; el.style.transform = `translateY(${place * 90 + (1 - arrive) * 50}px)`;
    });
    // 3. les regards
    y = v(C); porte(C, y); const q = borne((y - 1.25) / VUE, 0, M - 1), i = Math.floor(q), r = i + doux(borne((q - i - .2) / .6, 0, 1));
    un('.piste').style.transform = `translateX(${-r / M * 100}%)`; un('.rail i', C).style.left = r / M * 100 + '%';
    // 4. à vous d'essayer
    un('.flotte').style.transform = `translateY(${borne(v(D), -1, 1) * 26}vh)`;
  }
  let s = scrollY, boucle = 0, avant = 0;
  const avancer = t => { s += (scrollY - s) * (1 - Math.exp(-Math.min(120, t - avant || 16) / 110)); avant = t;   // même vitesse sur tout écran
    if (Math.abs(scrollY - s) < .4) s = scrollY; dessiner(s); boucle = s === scrollY ? 0 : requestAnimationFrame(avancer); if (!boucle) avant = 0; };
  const lancer = () => { if (!boucle) boucle = requestAnimationFrame(avancer); };
  addEventListener('scroll', lancer, {passive:true}); addEventListener('resize', () => { s = scrollY; dessiner(s); });
  // flèches : une étape (ou une vue) de plus ou de moins ; au bout, on passe au chapitre suivant
  const reglage = {parcours: {el: A, n: N, a: i => 1 + (i + .45) * PAS, ou: y => Math.floor(borne((y - 1) / PAS, 0, N - .001))},
                   regards: {el: C, n: M, a: i => 1.25 + i * VUE, ou: y => Math.round(borne((y - 1.25) / VUE, 0, M - 1))}};
  tous('[data-fil]').forEach(f => f.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = reglage[f.dataset.fil], n = k.ou((scrollY - k.el.offsetTop) / innerHeight) + +b.dataset.sens;
    scrollTo({top: n < 0 ? k.el.offsetTop : n >= k.n ? k.el.nextElementSibling.offsetTop : k.el.offsetTop + k.a(n) * innerHeight, behavior: 'smooth'});
  }));
  dessiner(s);
})();

