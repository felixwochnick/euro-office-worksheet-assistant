import type { SiteContent } from './types'

const fr: SiteContent = {
  name: 'Assistant fiches de travail',
  meta: {
    title: 'Assistant fiches de travail : des fiches d’exercices avec l’IA, dans votre document',
    description:
      'L’Assistant fiches de travail relie votre IA à Euro-Office, Nextcloud et Microsoft Word. Exercices, textes à trous, jeux, images, diagrammes et partitions apparaissent dans votre document, prêts à imprimer. Avec des exemples à télécharger.'
  },
  nav: { examples: 'Exemples', how: 'Mode d’emploi', programs: 'Logiciels', download: 'Télécharger', faq: 'Questions', server: 'Établissements', language: 'Langue' },
  hero: {
    title: 'Des fiches d’exercices avec l’IA, directement dans votre document',
    before: 'Fais-moi une fiche d’exercices sur',
    between: 'pour mes élèves de',
    after: '.',
    bank: 'Banque de mots',
    bankHint: 'Choisissez un thème pour voir la fiche correspondante.',
    text: 'Une demande comme celle-ci suffit. L’assistant relie votre IA à Euro-Office, Nextcloud ou Word, et la fiche apparaît dans votre document, déjà mise en page. Vous changez ce que vous voulez, puis vous imprimez.',
    download: 'Télécharger l’application',
    more: 'Voir tous les exemples'
  },
  connection: {
    title: 'Le lien entre votre IA et votre logiciel de bureautique',
    text: 'L’Assistant fiches de travail n’est ni une IA ni un logiciel de bureautique. Vous avez déjà les deux, il les relie.',
    ai: { title: 'Votre IA', names: 'Claude, ChatGPT et d’autres', text: 'Vous lui écrivez ce qu’il vous faut. Elle imagine les exercices.' },
    reply: 'C’est fait. La fiche est dans votre document.',
    assistant: 'Permet à l’IA de lire votre document et y place ses exercices, déjà mis en page.',
    office: { title: 'Votre logiciel de bureautique', names: 'Euro-Office, Nextcloud Office ou Microsoft Word', text: 'C’est là que se trouve la fiche. Vous la modifiez et l’imprimez comme n’importe quel document.' }
  },
  examples: {
    title: 'Neuf fiches à regarder et à télécharger',
    text: 'Une IA les a écrites avec l’assistant, dans Euro-Office. Vous recevez exactement le fichier que vous voyez ici et vous pouvez le retravailler dans Word ou Euro-Office. Sous chaque fiche, une demande vous permet d’en obtenir une semblable. Les fiches montrées ici sont en anglais, mais l’IA écrit dans la langue de votre demande.',
    pageAlt: 'Fiche « {title} », page {page}',
    view: 'Voir',
    word: 'Fichier Word',
    pdf: 'PDF',
    request: 'Une demande pour obtenir une fiche semblable',
    pages: 'pages',
    items: {
      'hedgehog': {
        title: 'The Hedgehog in Fall', subject: 'Sciences', topic: 'le hérisson en automne', grade: 'CE2',
        request: 'Une fiche de sciences pour mes CE2 sur le hérisson en automne : un petit texte à trous avec une image, un vrai ou faux, un encadré avec ce qu’il faut retenir et des lignes pour écrire. À la fin, les élèves s’autoévaluent.'
      },
      'solids': {
        title: 'Geometric Solids', subject: 'Mathématiques', topic: 'les solides', grade: 'CM1',
        request: 'Les solides en CM1 : six solides à nommer, un tableau pour les faces, les arêtes et les sommets, et une ville faite de solides à colorier.'
      },
      'fable': {
        title: 'The Fox and the Grapes', subject: 'Anglais', topic: 'la fable du renard', grade: '6e',
        request: 'Réécris en anglais la fable du renard et des raisins pour mes 6e, avec des lignes numérotées. Ajoute trois questions à choix multiple, une explication de ce qu’est une fable et deux exercices d’écriture avec des lignes.'
      },
      'water-cycle': {
        title: 'The Water Cycle', subject: 'Géographie', topic: 'le cycle de l’eau', grade: 'CM2',
        request: 'Crée une fiche sur le cycle de l’eau pour mes CM2 : un texte à trous, des mots à relier à leur définition, un encadré avec ce qu’il faut retenir et une question qui demande une explication. Avec un corrigé, s’il te plaît.'
      },
      'negative-numbers': {
        title: 'Negative Numbers', subject: 'Mathématiques', topic: 'les nombres négatifs', grade: '6e',
        request: 'Les nombres négatifs en 6e : une droite graduée à compléter, la courbe des températures d’une journée d’hiver avec des questions, des nombres à comparer et des points à lire dans un repère.'
      },
      'school-day': {
        title: 'My school day', subject: 'Anglais', topic: 'la journée d’école en anglais', grade: 'CM2',
        request: 'Anglais, CM2, niveau débutant : une fiche sur la journée d’école au présent simple. Un texte à trous avec les verbes, la règle du s à la troisième personne, des questions et des réponses à relier, puis une petite interview. Avec le corrigé.'
      },
      'ohms-law': {
        title: 'Ohm’s Law', subject: 'Physique-chimie', topic: 'la loi d’Ohm', grade: '4e',
        request: 'Une fiche d’exploitation de mesures sur la loi d’Ohm pour mes 4e, en noir et blanc : les mesures dans un tableau, un repère vide, la formule et un calcul à faire sur du papier quadrillé.'
      },
      'class-diagram': {
        title: 'Classes and Inheritance', subject: 'Informatique', topic: 'les diagrammes de classes', grade: '1re',
        request: 'Pour la spécialité NSI en 1re : le diagramme de classes d’une bibliothèque municipale, avec des trous à compléter et un héritage manquant. Ajoute une question sur les notions et de la place pour du code Java. Avec le corrigé, s’il te plaît.'
      },
      'ode-to-joy': {
        title: 'Ode to Joy', subject: 'Éducation musicale', topic: 'l’Hymne à la joie', grade: 'CM2',
        request: 'Éducation musicale en CM2 : l’Hymne à la joie avec les notes et les paroles allemandes d’origine pour le chanter, un exercice sur le nom des notes, quatre affirmations (vrai ou faux) et des portées vides pour inventer une mélodie.'
      }
    }
  },
  how: {
    title: 'Votre première fiche en trois étapes',
    need: 'Il vous faut Euro-Office, Nextcloud Office ou Microsoft Word sur votre ordinateur. Ouvrez ce logiciel une fois avant de commencer. Vous n’en avez encore aucun ?',
    get: 'Télécharger Nextcloud Office gratuitement',
    steps: [
      { title: 'Installer l’application', text: 'Téléchargez l’application pour votre ordinateur et ouvrez-la. Elle ajoute toute seule l’assistant à Euro-Office et à Nextcloud Office. Pour Word, cliquez une fois sur **Einrichten** (configurer).' },
      { title: 'Connecter votre IA', text: 'Dans l’application, cliquez sur **Verbinden** (connecter) à côté de votre programme d’IA. Vous n’avez besoin ni d’une clé spéciale ni d’un contrat avec nous.' },
      { title: 'Laisser l’IA écrire', text: 'Ouvrez un document, puis l’assistant : dans Euro-Office sous **Modules complémentaires**, dans Word sous **Accueil**. Dites ensuite à votre IA ce qu’il vous faut. La fiche se construit sous vos yeux, et vous pouvez tout annuler avec Ctrl+Z.' }
    ],
    alts: [
      'L’application Assistant fiches de travail, page « Übersicht » (vue d’ensemble) : le logiciel de bureautique et l’IA sont connectés',
      'L’application, page « KI verbinden » (connecter l’IA) : une liste de programmes d’IA, avec un bouton pour connecter chacun d’eux',
      'Euro-Office avec une fiche sur le cycle de l’eau et, à côté, l’assistant'
    ],
    note: 'Pour l’instant, l’application est en allemand. L’assistant dans le document parle allemand et anglais, et votre IA écrit des fiches dans toutes les langues.'
  },
  programs: {
    title: 'L’assistant fonctionne là où vous écrivez',
    text: 'Un seul de ces logiciels suffit.',
    head: ['Votre logiciel', 'Ce qu’il vous faut', 'Où vous parlez à l’IA'],
    rows: [
      ['Euro-Office ou Nextcloud Office sur votre ordinateur', 'L’application pour Windows, macOS ou Linux.', 'Dans votre programme d’IA.'],
      ['Microsoft Word', 'L’application pour Windows ou macOS et Word 2021 ou une version plus récente, y compris avec Microsoft 365.', 'Dans votre programme d’IA.'],
      ['Nextcloud dans le navigateur', 'Rien à installer : votre établissement met l’assistant en place une fois pour toutes, et vous vous connectez avec votre compte Nextcloud.', 'Dans la fenêtre de discussion à côté du document ou dans votre programme d’IA.']
    ],
    ai: 'Connectés en un clic, comme programmes sur votre ordinateur :',
    aiOther: 'Pour les autres programmes d’IA qui savent utiliser des outils (MCP), il y a une adresse à copier.'
  },
  kit: {
    title: 'Tout ce qui tient sur une fiche',
    text: 'Plus de 40 éléments que l’IA assemble selon votre demande. Vous modifiez les textes, les tableaux et les formules directement dans le document, les images, les diagrammes et les partitions avec l’assistant.',
    groups: {
      tasks: {
        label: 'Exercices et jeux',
        text: 'Textes à trous avec banque de mots, QCM, vrai ou faux, exercices à relier, textes à lire avec lignes numérotées, lignes pour écrire, encadrés à retenir, cartes « coup de pouce » et barèmes. Les mots croisés et les mots mêlés sont calculés : ils ont donc toujours une solution.',
        alt: 'Exercices sur une fiche : des mots croisés avec leurs définitions et une grille de mots mêlés avec la liste des mots'
      },
      graphics: {
        label: 'Calculs et tracés',
        text: 'Droites graduées, repères, diagrammes en barres, courbes, diagrammes circulaires, cartes mentales, papier quadrillé et vraies formules. Les axes et les valeurs sont justes, car ils sont tracés à partir des nombres.',
        alt: 'Exercices de maths : une droite graduée à compléter, un diagramme en barres, un repère avec un triangle et une formule'
      },
      solids: {
        label: 'Solides',
        text: 'Cubes, pavés droits, boules, cylindres, cônes, pyramides et prismes, un par un ou réunis en une ville entière. À colorier, en couleur ou en perspective cavalière avec les arêtes cachées en pointillés.',
        alt: 'Une ville faite de solides, en couleur en haut et à colorier en bas'
      },
      pictures: {
        label: 'Images',
        text: 'Des dessins simples pour l’école primaire et l’enseignement spécialisé, des photos sous licence libre et les images de votre propre dossier. L’auteur de l’image est indiqué automatiquement en dessous.',
        alt: 'Fiche « Animals in the forest » (les animaux de la forêt) avec les images de six animaux et leurs noms en syllabes colorées'
      },
      diagrams: {
        label: 'Informatique',
        text: 'Diagrammes de classes, de séquence, d’états et d’activité, automates, structogrammes, algorigrammes et diagrammes entité-association. Tous existent aussi en version à compléter et avec un corrigé.',
        alt: 'Diagramme de classes sur des comptes bancaires, avec des trous à compléter et, en dessous, un structogramme'
      },
      music: {
        label: 'Musique',
        text: 'Des mélodies avec paroles et des portées vides. Vous pouvez aussi écrire de la musique sans IA, avec des modèles et un aperçu.',
        alt: 'Le canon « Are you sleeping » (Frère Jacques) sur quatre portées avec les paroles et, en dessous, une portée vide'
      }
    }
  },
  designs: {
    title: 'Une fiche, trois présentations',
    text: 'Les polices, les couleurs et les espacements vont toujours ensemble, même si vous ajoutez des exercices plus tard.',
    themes: [
      { title: 'Classique', text: 'En noir et blanc, économe en toner, pour les photocopies et les évaluations.' },
      { title: 'Moderne', text: 'Une écriture claire avec une touche de bleu, pour le collège et le lycée.' },
      { title: 'École primaire', text: 'De grandes lettres, beaucoup d’espace et des couleurs gaies.' }
    ],
    alt: 'La fiche « The Hedgehog in Fall » dans la présentation « {theme} »'
  },
  data: {
    title: 'Ce que deviennent vos textes',
    items: [
      { title: 'L’assistant fonctionne sur votre ordinateur', text: 'Il ne demande pas de compte et ne nous envoie rien. Il ne va sur Internet que pour voir s’il existe une nouvelle version et quand l’IA cherche des images. Dans Word, il charge aussi un composant de Microsoft. Avec Nextcloud dans le navigateur, il fonctionne sur le serveur de votre établissement.' },
      { title: 'Votre IA lit le document ouvert', text: 'Sans cela, elle ne pourrait pas le modifier. Les règles de votre fournisseur d’IA s’appliquent. Ne mettez donc ni les noms ni les notes de vos élèves dans le document.' },
      { title: 'Il fonctionne aussi sans IA en ligne', text: 'Avec un modèle d’IA installé sur votre ordinateur, par exemple dans LM Studio, vos textes restent sur l’appareil. Seuls les mots de recherche pour les images passent par Internet, et vous pouvez désactiver cela dans l’application.' }
    ]
  },
  download: {
    title: 'Télécharger l’application',
    text: 'Gratuite et open source. Version {version}.',
    appleChip: 'Puce Apple',
    intel: 'Processeur Intel',
    windowsHint: 'Windows affiche un avertissement au premier démarrage, car l’application n’est pas encore signée. Cliquez sur **Informations complémentaires**, puis sur **Exécuter quand même**.',
    macHint: 'La plupart des Mac à partir de fin 2020 ont une puce Apple. Vous pouvez le vérifier dans le menu Pomme, sous **À propos de ce Mac**.',
    linuxHint: 'Rendez l’AppImage exécutable avant le premier démarrage.',
    arm: 'Pour les processeurs ARM :',
    notes: [
      'Dans la liste des programmes, l’application s’appelle **Worksheet Assistant**.',
      'L’application vous signale les nouvelles versions et les installe en un clic. Seuls les paquets pour Debian et Ubuntu sont à télécharger de nouveau.'
    ],
    server: 'Vous voulez installer l’assistant pour tout un établissement dans Nextcloud ? Voici comment faire.'
  },
  faq: {
    title: 'Questions fréquentes',
    items: [
      {
        label: 'Combien ça coûte ?',
        content: 'L’assistant est gratuit. Vous utilisez votre propre programme d’IA. C’est son fournisseur qui décide si votre abonnement permet d’y connecter des outils.'
      },
      {
        label: 'Puis-je encore modifier une fiche terminée ?',
        content: 'Oui, comme n’importe quel document. Ou bien vous dites à l’IA ce qui doit changer : « Reformule l’exercice 1 pour des CE2 » ou « Transforme l’exercice 2 en texte à trous ». Elle ne modifie alors que cette partie. Les diagrammes, les solides et les portées se modifient de la même façon.'
      },
      {
        label: 'Puis-je avoir un corrigé ?',
        content: 'Oui, si vous le demandez. Il se trouve alors sur une page à part, avec la même mise en page que la fiche. Cela vaut pour les textes à trous, les jeux, les QCM et les diagrammes.'
      },
      {
        label: 'Ai-je le droit d’utiliser les images ?',
        content: 'Les dessins d’ARASAAC sont libres pour un usage non commercial, donc aussi pour vos cours. Les photos de Wikimedia Commons sont sous licence libre. Le nom de l’auteur et la licence sont indiqués automatiquement sous l’image. Pour les images de votre propre dossier, c’est à vous de vérifier les droits.'
      },
      {
        label: 'Le bouton a disparu dans Word. Que faire ?',
        content: 'Certaines versions de Word ne l’affichent plus après un redémarrage. Vous retrouvez l’assistant sous **Accueil**, puis **Compléments**. Il s’y appelle **Worksheet Assistant**. L’application doit être lancée.'
      },
      {
        label: 'Avec quoi l’assistant a-t-il été testé ?',
        content: 'Dans le vrai Euro-Office, sur un ordinateur sous Linux et dans le navigateur avec Nextcloud. L’application est aussi compilée et vérifiée automatiquement pour Windows et macOS. Microsoft Word vient de s’ajouter et n’a été testé pour l’instant que dans une simulation. Si vous y remarquez un problème, merci de le signaler sur GitHub.'
      },
      {
        label: 'Qui est derrière ce projet ?',
        content: 'C’est un projet open source sous licence MIT. Le code source se trouve sur GitHub.'
      }
    ]
  },
  server: {
    meta: {
      title: 'Assistant fiches de travail pour les établissements : installation dans Nextcloud',
      description: 'Comment installer l’Assistant fiches de travail pour tout un établissement dans Nextcloud : un petit serveur, une commande pour le plugin, la connexion avec le compte Nextcloud.'
    },
    title: 'Pour tout l’établissement, dans Nextcloud',
    text: 'Cette page s’adresse aux personnes qui gèrent Nextcloud. Une fois l’installation faite, les enseignants ouvrent un document dans le navigateur, cliquent sur **Sign in with Nextcloud** (se connecter avec Nextcloud) et peuvent commencer.',
    nextcloud: {
      title: 'Nextcloud AIO',
      text: 'Il vous faut un Nextcloud avec Euro-Office, un nom pour le serveur (par exemple `worksheets.example.org`) et, si vous voulez le chat dans le document, une clé d’un fournisseur d’IA.',
      steps: [
        { title: 'Démarrer le serveur', text: 'Il conserve la clé d’IA, cherche les images et relie les programmes d’IA aux documents. Avec `AUTH_MODE=nextcloud`, chacun se connecte avec son compte Nextcloud. Rendez le serveur accessible en HTTPS, WebSockets compris. Si vous ne voulez pas de chat, indiquez `LLM_PROVIDER=none` ; sinon, il ne démarre pas sans clé.', codeLabel: 'Sur le serveur' },
        { title: 'Installer le plugin', text: 'Le script copie le plugin dans le conteneur Euro-Office. Avec `--watch`, il le remet en place après chaque mise à jour de Nextcloud AIO. Avec `--server`, l’adresse est déjà renseignée et personne n’a besoin de la connaître.', codeLabel: 'Sur le serveur AIO' },
        { title: 'Essayer', text: 'Ouvrez un document, puis **Modules complémentaires**, **Assistant fiches de travail** et **Sign in with Nextcloud**. Les enseignants déposent leurs propres images dans le dossier `Arbeitsblatt-Bilder` de leur Nextcloud.' }
      ]
    },
    own: {
      title: 'Votre propre Document Server',
      text: 'Sans Nextcloud AIO, vous démarrez Euro-Office et le serveur ensemble. Cela fonctionne aussi sans aucun Nextcloud, avec un code d’accès commun.',
      steps: [
        { title: 'Construire le plugin', text: 'L’adresse de votre serveur est alors inscrite dans le plugin. Répétez cette étape pour chaque nouvelle version.', codeLabel: 'Terminal' },
        { title: 'Démarrer Euro-Office et le serveur', text: 'Le dossier `deploy/` contient les deux. Rendez les deux adresses accessibles en HTTPS, WebSockets compris. Déclarez ensuite le Document Server dans Nextcloud comme serveur externe, avec le même `JWT_SECRET`.', codeLabel: 'Terminal' },
        { title: 'Se connecter', text: 'Avec Nextcloud, comme ci-dessus. Sans Nextcloud, le plugin demande une seule fois le code d’accès que vous avez défini dans `PROXY_TOKEN` (au moins 16 caractères).' }
      ]
    },
    assistants: {
      title: 'Votre propre IA à la place du chat',
      text: 'Les enseignants peuvent relier leur programme d’IA aux documents dans Nextcloud. Le mode d’emploi se trouve dans le document, sous **Own AI** (votre propre IA).',
      steps: [
        { title: 'Autoriser une fois', text: 'Dans les paramètres d’administration de Nextcloud, sous **Sécurité**, créez un client OAuth 2.0 avec l’adresse de redirection `https://worksheets.example.org/oauth/callback`. Inscrivez son identifiant et son secret dans le fichier `.env` sous `NEXTCLOUD_OAUTH_CLIENT_ID` et `NEXTCLOUD_OAUTH_CLIENT_SECRET`, puis exécutez de nouveau la dernière commande de démarrage du serveur.' },
        { title: 'Claude, ChatGPT et Le Chat', text: 'Ajoutez-y l’adresse affichée comme connecteur personnalisé et connectez-vous avec le compte Nextcloud. Chacun n’accède qu’à ses propres documents ouverts.' },
        { title: 'Claude Code et autres programmes avec MCP', text: 'La même adresse, en se connectant avec le compte Nextcloud. Sans la configuration de l’étape 1, un mot de passe d’application convient aussi (voir le README).', codeLabel: 'Claude Code' }
      ]
    },
    faq: {
      title: 'Questions sur l’installation',
      items: [
        {
          label: 'Quelle IA le chat du document peut-il utiliser ?',
          content: 'Mistral, un fournisseur de l’UE (par défaut), OpenAI, Anthropic, toute interface compatible avec OpenAI ou votre propre modèle avec Ollama. Ou aucune (`LLM_PROVIDER=none`) : les enseignants travaillent alors avec leur propre programme d’IA.'
        },
        {
          label: 'Quelles données sont envoyées à l’IA ?',
          content: 'À chaque demande dans le chat : la conversation en cours et le plan du document avec ses textes. Le serveur n’enregistre ni les conversations ni les documents. Si rien ne doit sortir de l’établissement, utilisez votre propre modèle.'
        },
        {
          label: 'Comment retirer l’accès à un programme ?',
          content: 'Dans Nextcloud, sous **Paramètres**, **Sécurité**, **Appareils & sessions**. L’accès des programmes d’IA peut aussi être désactivé à tout moment dans le document.'
        },
        {
          label: 'De quoi le serveur a-t-il besoin ?',
          content: 'De très peu : c’est un conteneur Docker qui utilise environ 30 Mo de mémoire.'
        },
        {
          label: 'La liaison avec les programmes d’IA en ligne a-t-elle été testée ?',
          content: 'L’authentification et tous les outils sont testés automatiquement. Claude, ChatGPT et Le Chat dans le navigateur n’ont pas encore été testés avec une installation accessible depuis Internet.'
        }
      ]
    },
    readme: 'Tous les réglages dans le README'
  },
  footer: {
    license: 'Assistant fiches de travail, licence MIT.',
    uses: 'Contient abcjs, dagre et qrcode-generator (MIT) ainsi que le SDK de plugins ONLYOFFICE (AGPL-3.0).',
    pictures: 'Dessins : Sergio Palao, ARASAAC, CC BY-NC-SA.',
    source: 'Code source sur GitHub',
    releases: 'Toutes les versions',
    changes: 'Quoi de neuf ?',
    imprint: 'Mentions légales',
    privacy: 'Confidentialité',
    copy: 'Copier',
    copied: 'Copié'
  }
}

export default fr
