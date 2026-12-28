window.TIMINGS = {
 "intro": {
  "dur": 27.67,
  "marks": {
   "start": 0.12,
   "rule1": 4.74,
   "rule2": 14.88
  },
  "cues": [
   [
    0.12,
    "Chapitre cent quarante : calculs de biostatistique et lecture critique des essais cliniques."
   ],
   [
    4.74,
    "Premier réflexe au BEPC : ne sautez jamais directement à une formule. Construisez d'abord le tableau deux par deux, convertissez les effectifs en taux décimaux, puis calculez."
   ],
   [
    14.88,
    "Gardez trois repères absolus en tête : le NNT égale un sur la RAR décimale toujours arrondi à la hausse, le rapport de cotes égale a fois d divisé par b fois c, et la valeur prédictive positive dépend de la prévalence."
   ]
  ]
 },
 "risk_rates": {
  "dur": 48.71,
  "marks": {
   "rates": 0.12,
   "arr": 13.78,
   "nnt": 32.64
  },
  "cues": [
   [
    0.12,
    "Commencez toujours par les deux taux d'événements : le taux du groupe témoin, CER, et le taux du groupe expérimental, EER. Lorsque les deux groupes n'ont pas le même effectif, divisez chaque groupe par son propre dénominateur avant toute soustraction."
   ],
   [
    13.78,
    "La réduction absolue du risque, RAR, égale CER moins EER. La réduction relative du risque, RRR, divise cette RAR par le taux témoin CER. Le risque relatif, RR, égale EER divisé par CER, et un moins RR redonne la RRR."
   ],
   [
    32.64,
    "Pour le nombre de sujets à traiter, NNT, divisez un par la RAR sous forme décimale, ou cent par la RAR en pourcentage. Ne mélangez jamais les deux formes, n'utilisez jamais la RRR au dénominateur, et arrondissez toujours à l'entier supérieur : douze virgule cinq devient treize patients."
   ]
  ]
 },
 "abs_vs_rel": {
  "dur": 52.23,
  "marks": {
   "headline": 0.12,
   "rr_to_nnt": 15.86,
   "ethics": 34.16
  },
  "cues": [
   [
    0.12,
    "Les titres sensationnels citent presque toujours la réduction relative du risque. Un médicament qui fait passer une complication de deux pour mille à un pour mille affiche cinquante pour cent de réduction relative, mais seulement zéro virgule un pour cent de réduction absolue, soit un NNT de mille patients."
   ],
   [
    15.86,
    "Si l'énoncé vous donne un risque relatif ou une RRR sans les effectifs, il vous faut le risque initial du groupe témoin. La RAR égale CER fois RRR, et le nouveau risque sous traitement égale CER multiplié par un moins RRR. Par exemple, quarante pour cent de réduction sur un risque initial de quinze pour cent abaisse le risque à neuf pour cent."
   ],
   [
    34.16,
    "N'oubliez pas le contexte méthodologique et éthique : on calcule le NNT dans un essai clinique comparatif d'une intervention préventive ou thérapeutique comme la prophylaxie de la migraine, jamais sur un préjudice délibéré. Et si l'intervalle de confiance à quatre-vingt-quinze pour cent d'un RR traverse un, le résultat n'est pas statistiquement significatif."
   ]
  ]
 },
 "blanks_formules": {
  "dur": 4.43,
  "marks": {
   "start": 0.12
  },
  "cues": [
   [
    0.12,
    "Rappel éclair : vérifiez quatre calculs fondamentaux de biostatistique."
   ]
  ]
 },
 "nnh_odds": {
  "dur": 46.07,
  "marks": {
   "nnh": 0.12,
   "odds": 18.02,
   "converge": 31.84
  },
  "cues": [
   [
    0.12,
    "Lorsque le médicament augmente un effet indésirable, la mécanique est identique mais le sens s'inverse : l'augmentation absolue du risque, ARI, égale EER moins CER, et le nombre nécessaire pour nuire, NNH, égale un divisé par l'ARI. Comparez toujours NNT et NNH sur la même durée de suivi."
   ],
   [
    18.02,
    "Pour le rapport de cotes, remplissez les quatre cases du tableau deux par deux : a et c sont les événements, b et d sont les sujets sans événement obtenus par soustraction. Le rapport de cotes égale a fois d divisé par b fois c."
   ],
   [
    31.84,
    "Quand l'événement est rare, sous dix pour cent, le rapport de cotes et le risque relatif convergent. Quand l'événement est fréquent, le rapport de cotes amplifie l'effet par rapport au risque relatif. Dans une étude cas-témoins, seul le rapport de cotes peut être calculé."
   ]
  ]
 },
 "grid_biostat": {
  "dur": 5.07,
  "marks": {
   "start": 0.12
  },
  "cues": [
   [
    0.12,
    "Triage rapide : associez chaque situation clinique à la mesure biostatistique appropriée."
   ]
  ]
 },
 "diag_table": {
  "dur": 43.75,
  "marks": {
   "matrix": 0.12,
   "sens_spec": 12.26,
   "acc": 29.04
  },
  "cues": [
   [
    0.12,
    "Pour évaluer un test diagnostique, placez toujours la maladie en colonnes et le résultat du test en lignes. Les vrais positifs et vrais négatifs forment la diagonale correcte ; les faux positifs et faux négatifs forment la diagonale d'erreur."
   ],
   [
    12.26,
    "La sensibilité et la spécificité utilisent les totaux de colonnes : sensibilité égale vrais positifs divisés par tous les malades, et spécificité égale vrais négatifs divisés par tous les sujets sains. Dans un tableau étiqueté A, B, C, D, la spécificité vaut D divisé par D plus B."
   ],
   [
    29.04,
    "L'exactitude, ou précision globale, divise tous les résultats corrects — vrais positifs plus vrais négatifs — par l'effectif total testé. C'est une question classique du BEPC où il ne faut pas confondre exactitude avec sensibilité ou spécificité."
   ]
  ]
 },
 "prevalence_ppv": {
  "dur": 31.85,
  "marks": {
   "rows": 0.12,
   "prev": 13.86
  },
  "cues": [
   [
    0.12,
    "Les valeurs prédictives utilisent les totaux de lignes : la valeur prédictive positive divise les vrais positifs par tous les tests positifs, et la valeur prédictive négative divise les vrais négatifs par tous les tests négatifs. Ce sont elles qui répondent à la question du patient."
   ],
   [
    13.86,
    "Piège majeur : la sensibilité et la spécificité sont des propriétés intrinsèques du test et ne changent pas avec la prévalence. En revanche, quand la prévalence diminue dans une population de dépistage asymptomatique, les sujets sains sont beaucoup plus nombreux : les faux positifs explosent, la VPP s'effondre et la VPN augmente."
   ]
  ]
 },
 "sim_biostat": {
  "dur": 10.75,
  "marks": {
   "start": 0.12
  },
  "cues": [
   [
    0.12,
    "Utilisez le simulateur interactif pour comparer risque relatif et risque absolu, observer l'arrondi à la hausse du NNT, et voir l'effet de la prévalence sur la valeur prédictive positive."
   ]
  ]
 },
 "summary": {
  "dur": 25.13,
  "marks": {
   "recap": 0.12,
   "end": 20.02
  },
  "cues": [
   [
    0.12,
    "Voici les quatre réflexes incontournables du chapitre cent quarante : convertissez en taux décimaux avant tout calcul, arrondissez le NNT à la hausse à partir de la RAR et jamais de la RRR, construisez le tableau deux par deux pour l'OR et le NNH, et distinguez propriétés du test en colonnes des valeurs prédictives en lignes sensibles à la prévalence."
   ],
   [
    20.02,
    "Bravo, vous maîtrisez les calculs de biostatistique et la lecture critique pour le BEPC."
   ]
  ]
 }
};
