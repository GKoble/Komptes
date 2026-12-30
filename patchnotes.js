// Versions du logiciel, de la plus récente à la plus ancienne.
// Numéro X.Y : X = version majeure, Y = version mineure de correctifs.
window.PATCH_NOTES = [
  {
    version: '0.8',
    date: '30 décembre 2026',
    title: 'Dépenses prévues sans mois',
    notes: [
      'Une dépense prévue peut rester sans mois précis. Komptes cherche alors le premier mois où elle devient possible.',
      "Le bouton « C'est fait » l'ajoute aux sorties du mois en cours."
    ]
  },
  {
    version: '0.7',
    date: '30 décembre 2026',
    title: 'Prévisionnel et bilan annuel',
    notes: [
      "Case « Prévisionnelle » pour les entrées et sorties mensuelles et pour l'épargne. Ces montants comptent dans les totaux et sont signalés dans les bilans.",
      "L'année complète compte seulement le mois en cours et les mois passés.",
      "L'état de la synchronisation est affiché dans les réglages, plus dans la barre de gauche."
    ]
  },
  {
    version: '0.6',
    date: '30 décembre 2026',
    title: 'Années en couleurs',
    notes: [
      'Chaque année a sa couleur, sur 9 couleurs en arc-en-ciel. Elles se changent dans les réglages.',
      "Dans la liste des années, les années passées n'apparaissent que si elles contiennent quelque chose.",
      "Un clic à côté d'une fenêtre d'ajout, de modification ou de suppression la ferme."
    ]
  },
  {
    version: '0.5',
    date: '30 décembre 2026',
    title: 'Champs de saisie',
    notes: [
      'Le champ « Nom » devient « Libellé », pour que les gestionnaires de mots de passe ne le prennent plus pour un champ de contact.'
    ]
  },
  {
    version: '0.4',
    date: '29 décembre 2026',
    title: 'Synchronisation avec Google',
    notes: [
      'Connexion avec ton compte Google, depuis les réglages.',
      'Les données et les couleurs se synchronisent toutes seules entre tes appareils.',
      'Hors ligne, les changements sont gardés puis envoyés au retour de la connexion.',
      'À la première connexion, tu choisis quelles données garder si tu en as des deux côtés.'
    ]
  },
  {
    version: '0.3',
    date: '24 décembre 2026',
    title: 'Dépenses prévues et version web',
    notes: [
      'Nouvel onglet « Dépenses prévues » : prix total, reste des mois, épargne et estimation de ce qui est faisable.',
      "Une dépense prévue s'ajoute depuis un mois (« Ajouter une sortie », puis « Dépense prévue ») ou depuis son onglet.",
      "Une dépense prévue ne compte pas dans le solde. Une fois faite, un bouton la transforme en sortie d'argent.",
      'Komptes devient une appli web, utilisable aussi sur téléphone. Les données restent dans le navigateur.',
      "Les sauvegardes exportées depuis la version PC peuvent être importées."
    ]
  },
  {
    version: '0.2',
    date: '24 décembre 2026',
    title: 'Montants mensuels et couleurs',
    notes: [
      "Modifier une opération mensuelle change son montant pour le mois affiché et tous les suivants. L'ancien montant est indiqué sur le mois du changement.",
      "L'épargne est mensuelle par défaut. Elle peut toujours être ponctuelle.",
      'Réglages : choix des couleurs de chaque élément, avec retour aux couleurs d’origine.',
      "L'année passe en bleu, ainsi que les boutons de validation."
    ]
  },
  {
    version: '0.1',
    date: '24 décembre 2026',
    title: 'Première version',
    notes: [
      "Choix de l'année, puis un onglet pour chacun des 12 mois.",
      "Trois catégories : entrées, sorties et épargne, avec un nom libre.",
      'Deux types : ponctuelle (un seul mois) ou mensuelle (répétée chaque mois).',
      'Modification et suppression pour un seul mois, pour les suivants ou pour tous.',
      'Statistiques du mois : solde, entrées, sorties, épargne, total épargné et répartition des sorties.',
      'Onglet « Année complète » : graphiques des 12 mois et de l’épargne, tableau détaillé.',
      'Réglages : devise, export et import d’une sauvegarde.',
      'Page « Patch notes ».'
    ]
  }
];
