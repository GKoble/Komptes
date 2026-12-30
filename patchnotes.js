// Versions du logiciel, de la plus récente à la plus ancienne.
// Numéro X.Y : X = version majeure, Y = version mineure. Chaque mise à jour augmente Y (0.11, 0.12…) ;
// X ne change que sur demande. Une entrée = version, date, titre court, puis une phrase simple par changement.
window.PATCH_NOTES = [
  {
    version: '0.16',
    date: '30 décembre 2026',
    title: 'Dépenses prévues à part',
    notes: [
      "Dans un mois, les dépenses prévues ont leur propre cadre, séparé des sorties d'argent.",
      'La faisabilité de chaque dépense prévue est estimée seule, sans tenir compte des autres.'
    ]
  },
  {
    version: '0.15',
    date: '30 décembre 2026',
    title: 'Dépenses prévues validées',
    notes: [
      "Une dépense prévue validée garde l'étiquette « Dépense prévue » dans les sorties d'argent.",
      'Une flèche la remet dans les dépenses prévues si elle a été validée par erreur.',
      'Le crayon permet aussi de transformer une sortie ponctuelle en dépense prévue.'
    ]
  },
  {
    version: '0.14',
    date: '30 décembre 2026',
    title: 'Montant réel dès maintenant',
    notes: [
      'Dans une opération prévisionnelle, une case permet de compter le montant réel sans attendre la fin du mois.',
      'Elle vaut pour le mois affiché et peut être décochée à tout moment.'
    ]
  },
  {
    version: '0.13',
    date: '30 décembre 2026',
    title: 'Version affichée',
    notes: [
      'Le numéro de version est affiché à droite du nom Komptes.'
    ]
  },
  {
    version: '0.12',
    date: '30 décembre 2026',
    title: 'Mois terminés au montant réel',
    notes: [
      'Une fois le mois terminé, une opération prévisionnelle compte pour la somme de ses montants réels, même si elle est inférieure au prévu.',
      "Si aucun montant réel n'a été saisi, le montant prévu reste compté et signalé comme prévisionnel."
    ]
  },
  {
    version: '0.11',
    date: '30 décembre 2026',
    title: 'Montants réels',
    notes: [
      "Dans une opération prévisionnelle, le crayon permet d'ajouter un ou plusieurs montants réels pour le mois affiché.",
      'Leur somme remplace le montant prévu seulement si elle le dépasse. Le montant prévu reste affiché.',
      'Dans les bilans, seule la partie pas encore réelle est signalée comme prévisionnelle.'
    ]
  },
  {
    version: '0.10',
    date: '30 décembre 2026',
    title: 'Dépenses prévues dans tous les mois',
    notes: [
      "Les dépenses prévues n'ont plus de mois. Elles s'affichent avec les sorties du mois en cours et de tous les mois à venir.",
      'Chaque mois indique si la dépense y est faisable. Elle ne compte pas dans le solde tant qu’elle n’est pas faite.',
      "Dans un mois, le bouton « C'est fait » (coche) l'ajoute aux sorties de ce mois."
    ]
  },
  {
    version: '0.9',
    date: '30 décembre 2026',
    title: 'Prévisionnel pour les opérations ponctuelles',
    notes: [
      'La case « Prévisionnelle » est aussi disponible pour les entrées et sorties ponctuelles.'
    ]
  },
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
