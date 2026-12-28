/*
 * Page excerpts for the website: what fits on a sheet ("kit-…") and the same sheet in the three designs ("theme-…").
 * dev/eurooffice/website-examples.mjs makes a document of each and cuts the page down to its content.
 */

const TOWN = [
  { id: 'tower', shape: 'cylinder', radius: 1.1, height: 4.2, at: [-5.4, -1] },
  { shape: 'cone', radius: 1.5, height: 2, on: 'tower' },
  { id: 'house', shape: 'cuboid', size: [3.4, 2.4, 2.6], at: [-1.2, -0.4] },
  { shape: 'triangular_prism', size: [3.4, 1.5, 2.6], lying: true, on: 'house' },
  { id: 'highrise', shape: 'cuboid', size: [2.2, 5, 2.2], at: [3, -1.6] },
  { id: 'trunk', shape: 'cylinder', radius: 0.3, height: 1.4, at: [5.8, 0.4] },
  { shape: 'sphere', radius: 1.1, on: 'trunk' },
  { shape: 'cube', size: 1, at: [3.4, 2.2] },
];

const ANIMALS = {
  de: [['Igel', 'I|gel'], ['Eule', 'Eu|le'], ['Hase', 'Ha|se'], ['Eichhörnchen', 'Eich|hörn|chen'], ['Fuchs', 'Fuchs'], ['Rabe', 'Ra|be']],
  en: [['Igel', 'hedge|hog'], ['Eule', 'owl'], ['Hase', 'rab|bit'], ['Eichhörnchen', 'squir|rel'], ['Fuchs', 'fox'], ['Rabe', 'ra|ven']],
};

/** Six animals in two rows, the names in syllable colouring. */
function animals(language) {
  const cells = ANIMALS[language].map(([find, syllables]) => [
    { type: 'picture', find, width_cm: 3.2, align: 'center' },
    { type: 'paragraph', text: syllables, syllables: true, align: 'center', size: 'large' },
  ]);
  return [{ type: 'columns', columns: cells.slice(0, 3) }, { type: 'columns', columns: cells.slice(3) }];
}

const hedgehog = {
  de: [
    { type: 'title', text: 'Der Igel im Herbst', subject: 'Sachunterricht', grade: 'Klasse 3' },
    { type: 'name_line' },
    { type: 'task', number: '1', title: 'Lies und ergänze', instruction: 'Setze die Wörter aus dem Wortspeicher ein.', icons: ['single', 'read', 'write'], points: 4, level: 1 },
    { type: 'cloze', text: 'Der Igel ist ein [[Säugetier]]. Er frisst Käfer, Würmer und [[Schnecken]]. Im Herbst frisst er sich ein dickes [[Fettpolster]] an. Den Winter verschläft er in einem Nest aus [[Laub]].' },
    { type: 'task', number: '2', title: 'Richtig oder falsch?', instruction: 'Kreuze an.', icons: ['partner', 'speak'], points: 3, level: 2 },
    {
      type: 'true_false',
      statements: [
        { text: 'Igel halten Winterschlaf.', correct: true },
        { text: 'Igel sollen Milch trinken.', correct: false },
        { text: 'Igel sind vor allem nachts unterwegs.', correct: true },
      ],
    },
    { type: 'box', variant: 'rule', title: 'Merke', text: 'Im Winterschlaf schlägt das Herz des Igels nur noch etwa **fünfmal** in der Minute.' },
  ],
  en: [
    { type: 'title', text: 'The Hedgehog in Fall', subject: 'Science', grade: 'Grade 3' },
    { type: 'name_line' },
    { type: 'task', number: '1', title: 'Read and fill in', instruction: 'Fill in the words from the word bank.', icons: ['single', 'read', 'write'], points: 4, level: 1 },
    { type: 'cloze', text: 'The hedgehog is a [[mammal]]. It eats beetles, worms and [[slugs]]. In the fall it eats a lot to build up [[fat]]. It sleeps through the winter in a nest made of [[leaves]].' },
    { type: 'task', number: '2', title: 'True or false?', instruction: 'Check the right box.', icons: ['partner', 'speak'], points: 3, level: 2 },
    {
      type: 'true_false',
      statements: [
        { text: 'Hedgehogs hibernate.', correct: true },
        { text: 'Hedgehogs should drink milk.', correct: false },
        { text: 'Hedgehogs are mostly active at night.', correct: true },
      ],
    },
    { type: 'box', variant: 'rule', title: 'Remember', text: 'During hibernation a hedgehog’s heart beats only about **five times** a minute.' },
  ],
};

const themes = (language) => ['classic', 'modern', 'primary'].map((theme) => ({ id: `theme-${theme}`, theme, blocks: hedgehog[language] }));

export default {
  de: [
    {
      id: 'kit-tasks',
      theme: 'modern',
      blocks: [
        { type: 'task', number: '1', title: 'Kreuzworträtsel', instruction: 'Löse das Rätsel. Die Lösungen sind Tiere des Waldes.', icons: ['single', 'write'], points: 6, level: 2 },
        {
          type: 'crossword',
          entries: [
            { answer: 'FUCHS', clue: 'Er hat einen buschigen Schwanz und gilt als schlau.' },
            { answer: 'IGEL', clue: 'Er rollt sich bei Gefahr zu einer Stachelkugel.' },
            { answer: 'EULE', clue: 'Sie jagt nachts und kann ihren Kopf weit drehen.' },
            { answer: 'SPECHT', clue: 'Er klopft Löcher in Baumstämme.' },
            { answer: 'DACHS', clue: 'Er gräbt einen Bau und hat einen schwarz-weißen Kopf.' },
            { answer: 'HIRSCH', clue: 'Das Männchen trägt ein Geweih.' },
          ],
        },
        { type: 'task', number: '2', title: 'Suchsel', instruction: 'Finde die sechs Tiere im Buchstabengitter und kreise sie ein.', icons: ['single', 'read'], points: 6, level: 1 },
        { type: 'word_search', words: ['FUCHS', 'IGEL', 'EULE', 'SPECHT', 'DACHS', 'HIRSCH'], difficulty: 'easy' },
      ],
    },
    {
      id: 'kit-graphics',
      theme: 'modern',
      blocks: [
        { type: 'task', number: '1', title: 'Zahlengerade', instruction: 'Trage die fehlenden Zahlen ein.', icons: ['single', 'write'], points: 3, level: 1 },
        { type: 'number_line', from: -5, to: 5, step: 1, blanks: [-3, 1, 4] },
        { type: 'task', number: '2', title: 'Daten und Figuren', instruction: 'Lies das Diagramm ab und zeichne das Dreieck ABC nach.', icons: ['partner', 'calculate'], points: 6, level: 2 },
        {
          type: 'columns',
          columns: [
            [{ type: 'chart', chart_type: 'column', title: 'Lieblingsfächer der 7b', labels: ['Mathe', 'Deutsch', 'Sport', 'Kunst'], series: [{ name: 'Stimmen', values: [8, 5, 9, 4] }], y_label: 'Stimmen' }],
            [{ type: 'coordinate_system', x_min: -1, x_max: 6, y_min: -1, y_max: 5, grid: true, points: [{ x: 1, y: 1, label: 'A' }, { x: 5, y: 1, label: 'B' }, { x: 3, y: 4, label: 'C' }], polygons: [{ points: [[1, 1], [5, 1], [3, 4]] }] }],
          ],
        },
        { type: 'task', number: '3', title: 'Flächeninhalt', instruction: 'Berechne den Flächeninhalt des Dreiecks ABC.', icons: ['single', 'calculate'], points: 2, level: 2 },
        { type: 'formula', latex: 'A = \\frac{g \\cdot h}{2}' },
      ],
    },
    { id: 'kit-solids', theme: 'primary', blocks: [
      { type: 'task', number: '1', title: 'Die Stadt aus Körpern', instruction: 'Welche Körper erkennst du? Male die untere Stadt genauso an.', icons: ['single', 'draw'], level: 1 },
      { type: 'scene_3d', style: 'colored', width_cm: 13, bodies: TOWN },
      { type: 'scene_3d', style: 'outline', width_cm: 13, bodies: TOWN },
    ] },
    { id: 'kit-pictures', theme: 'primary', blocks: [
      { type: 'title', text: 'Tiere im Wald', subject: 'Deutsch', grade: 'Klasse 1' },
      { type: 'task', number: '1', title: 'Lies die Wörter', instruction: 'Lies laut. Kreise das Tier ein, das du am liebsten magst.', icons: ['single', 'read'], level: 1 },
      ...animals('de'),
    ] },
    {
      id: 'kit-diagrams',
      theme: 'modern',
      blocks: [
        {
          type: 'class_diagram',
          classes: [
            { name: 'Kunde', attributes: ['- name: String', '- kundennummer: int'], methods: ['+ getName(): String'] },
            { name: 'Konto', kind: 'abstract', attributes: ['- kontonummer: String', '[[- kontostand: double]]'], methods: ['+ einzahlen(betrag: double)', '+ abheben(betrag: double): boolean'] },
            { name: 'Girokonto', attributes: ['- dispo: double'], methods: ['+ ueberweisen(ziel: Konto, betrag: double)'] },
            { name: 'Sparkonto', attributes: ['- zinssatz: double'], methods: 1 },
          ],
          relations: [
            { from: 'Kunde', to: 'Konto', kind: 'association', label: 'besitzt', from_mult: '1', to_mult: '1..*', directed: true },
            { from: 'Girokonto', to: 'Konto', kind: 'inheritance' },
            { from: 'Sparkonto', to: 'Konto', kind: 'inheritance', blank: true },
          ],
        },
        {
          type: 'structogram',
          title: 'ggT(a, b)',
          steps: ['Eingabe: a, b', { if: 'a < b', then: ['tausche a und b'], else: [] }, { while: 'b ≠ 0', do: ['r := a mod b', 'a := b', 'b := r'] }, 'Ausgabe: a'],
        },
      ],
    },
    { id: 'kit-music', theme: 'modern', blocks: [
      { type: 'task', number: '1', title: 'Singt im Kanon', instruction: 'Die zweite Gruppe beginnt, wenn die erste bei Zeile 2 ist.', icons: ['group', 'music'], level: 1 },
      { type: 'staff', abc: 'X:1\nM:4/4\nL:1/4\nK:F clef=treble\nF G A F | F G A F | A B c2 | A B c2 |\nw: Bru-der Ja-kob, Bru-der Ja-kob, schläfst du noch? Schläfst du noch?\nc/2d/2c/2B/2 A F | c/2d/2c/2B/2 A F | F C F2 | F C F2 |]\nw: Hörst du nicht die Glo-cken? Hörst du nicht die Glo-cken? Ding, dang, dong, ding, dang, dong.' },
      { type: 'task', number: '2', title: 'Eine eigene Zeile', instruction: 'Erfinde eine Antwort mit den Tönen f, g, a, b und c.', icons: ['single', 'write'], level: 3 },
      { type: 'empty_staves', clef: 'treble', count: 1, measures: 4 },
    ] },
    ...themes('de'),
  ],

  en: [
    {
      id: 'kit-tasks',
      theme: 'modern',
      blocks: [
        { type: 'task', number: '1', title: 'Crossword', instruction: 'Solve the puzzle. The answers are animals of the forest.', icons: ['single', 'write'], points: 6, level: 2 },
        {
          type: 'crossword',
          entries: [
            { answer: 'FOX', clue: 'It has a bushy tail and is said to be clever.' },
            { answer: 'HEDGEHOG', clue: 'It rolls up into a ball of spines when in danger.' },
            { answer: 'OWL', clue: 'It hunts at night and can turn its head very far.' },
            { answer: 'BADGER', clue: 'It digs a den and has a black and white head.' },
            { answer: 'DEER', clue: 'The male has antlers.' },
            { answer: 'WOODPECKER', clue: 'It knocks holes in tree trunks.' },
          ],
        },
        { type: 'task', number: '2', title: 'Word search', instruction: 'Find the six animals in the grid and circle them.', icons: ['single', 'read'], points: 6, level: 1 },
        { type: 'word_search', words: ['FOX', 'HEDGEHOG', 'OWL', 'BADGER', 'DEER', 'RAVEN'], difficulty: 'easy' },
      ],
    },
    {
      id: 'kit-graphics',
      theme: 'modern',
      blocks: [
        { type: 'task', number: '1', title: 'Number line', instruction: 'Fill in the missing numbers.', icons: ['single', 'write'], points: 3, level: 1 },
        { type: 'number_line', from: -5, to: 5, step: 1, blanks: [-3, 1, 4] },
        { type: 'task', number: '2', title: 'Data and shapes', instruction: 'Read the chart. Then trace the triangle ABC.', icons: ['partner', 'calculate'], points: 6, level: 2 },
        {
          type: 'columns',
          columns: [
            [{ type: 'chart', chart_type: 'column', title: 'Favorite subjects in 7b', labels: ['Math', 'English', 'PE', 'Art'], series: [{ name: 'Votes', values: [8, 5, 9, 4] }], y_label: 'Votes' }],
            [{ type: 'coordinate_system', x_min: -1, x_max: 6, y_min: -1, y_max: 5, grid: true, points: [{ x: 1, y: 1, label: 'A' }, { x: 5, y: 1, label: 'B' }, { x: 3, y: 4, label: 'C' }], polygons: [{ points: [[1, 1], [5, 1], [3, 4]] }] }],
          ],
        },
        { type: 'task', number: '3', title: 'Area', instruction: 'Calculate the area of the triangle ABC.', icons: ['single', 'calculate'], points: 2, level: 2 },
        { type: 'formula', latex: 'A = \\frac{b \\cdot h}{2}' },
      ],
    },
    { id: 'kit-solids', theme: 'primary', blocks: [
      { type: 'task', number: '1', title: 'A town of solids', instruction: 'Which solids do you see? Color the town below in the same way.', icons: ['single', 'draw'], level: 1 },
      { type: 'scene_3d', style: 'colored', width_cm: 13, bodies: TOWN },
      { type: 'scene_3d', style: 'outline', width_cm: 13, bodies: TOWN },
    ] },
    { id: 'kit-pictures', theme: 'primary', blocks: [
      { type: 'title', text: 'Animals in the forest', subject: 'Reading', grade: 'Grade 1' },
      { type: 'task', number: '1', title: 'Read the words', instruction: 'Read aloud. Circle the animal you like best.', icons: ['single', 'read'], level: 1 },
      ...animals('en'),
    ] },
    {
      id: 'kit-diagrams',
      theme: 'modern',
      blocks: [
        {
          type: 'class_diagram',
          classes: [
            { name: 'Customer', attributes: ['- name: String', '- number: int'], methods: ['+ getName(): String'] },
            { name: 'Account', kind: 'abstract', attributes: ['- iban: String', '[[- balance: double]]'], methods: ['+ deposit(amount: double)', '+ withdraw(amount: double): boolean'] },
            { name: 'CheckingAccount', attributes: ['- overdraft: double'], methods: ['+ transfer(to: Account, amount: double)'] },
            { name: 'SavingsAccount', attributes: ['- interestRate: double'], methods: 1 },
          ],
          relations: [
            { from: 'Customer', to: 'Account', kind: 'association', label: 'owns', from_mult: '1', to_mult: '1..*', directed: true },
            { from: 'CheckingAccount', to: 'Account', kind: 'inheritance' },
            { from: 'SavingsAccount', to: 'Account', kind: 'inheritance', blank: true },
          ],
        },
        {
          type: 'structogram',
          title: 'gcd(a, b)',
          steps: ['Input: a, b', { if: 'a < b', then: ['swap a and b'], else: [] }, { while: 'b ≠ 0', do: ['r := a mod b', 'a := b', 'b := r'] }, 'Output: a'],
        },
      ],
    },
    { id: 'kit-music', theme: 'modern', blocks: [
      { type: 'task', number: '1', title: 'Sing it as a round', instruction: 'The second group starts when the first one reaches line 2.', icons: ['group', 'music'], level: 1 },
      { type: 'staff', abc: 'X:1\nM:4/4\nL:1/4\nK:F clef=treble\nF G A F | F G A F | A B c2 | A B c2 |\nw: Are you sleep-ing, are you sleep-ing, Bro-ther John? Bro-ther John?\nc/2d/2c/2B/2 A F | c/2d/2c/2B/2 A F | F C F2 | F C F2 |]\nw: Mor-ning bells are ring-ing, mor-ning bells are ring-ing. Ding, dang, dong, ding, dang, dong.' },
      { type: 'task', number: '2', title: 'A line of your own', instruction: 'Make up an answer with the notes F, G, A, B♭ and C.', icons: ['single', 'write'], level: 3 },
      { type: 'empty_staves', clef: 'treble', count: 1, measures: 4 },
    ] },
    ...themes('en'),
  ],
};
