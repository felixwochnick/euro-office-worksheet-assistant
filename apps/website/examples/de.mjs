/*
 * The example worksheets of the website (German set). Every entry is what an AI program sends to the assistant:
 * the page set-up and the blocks. dev/eurooffice/website-examples.mjs inserts them in the real editor and saves the
 * files offered on the website.
 */
const lines = (count, style) => ({ type: 'lines', count, ...(style ? { style } : {}) });

export default [
  {
    id: 'fable',
    file: 'Der Fuchs und die Trauben',
    theme: 'modern',
    blocks: [
      { type: 'title', text: 'Der Fuchs und die Trauben', subtitle: 'Eine Fabel nach Äsop', subject: 'Deutsch', grade: 'Klasse 6' },
      { type: 'name_line' },
      { type: 'task', number: '1', title: 'Lesen', instruction: 'Lies die Fabel. Unterstreiche, was der Fuchs sagt.', icons: ['single', 'read'], points: 2, level: 1 },
      {
        type: 'reading_text',
        text:
          'An einem heißen Nachmittag lief ein Fuchs hungrig durch einen Weinberg. Da entdeckte er hoch oben an einer Mauer dicke, blaue Trauben. „Die kommen mir gerade recht“, dachte er und leckte sich das Maul.\n' +
          'Er nahm Anlauf und sprang. Seine Schnauze schnappte ins Leere. Er versuchte es ein zweites und ein drittes Mal, doch die Trauben hingen zu hoch.\n' +
          'Auf der Mauer saß ein Spatz und sah ihm zu. „Na, Fuchs“, zwitscherte er, „willst du es nicht noch einmal versuchen?“\n' +
          'Der Fuchs rümpfte die Nase, hob den Kopf und sagte laut: „Ach was! Sie sind mir viel zu sauer.“ Dann ging er mit erhobenem Schwanz in den Wald zurück.',
      },
      { type: 'task', number: '2', title: 'Verstehen', instruction: 'Kreuze die richtige Antwort an.', icons: ['single'], points: 3, level: 1 },
      {
        type: 'multiple_choice',
        questions: [
          { question: 'Warum bekommt der Fuchs die Trauben nicht?', options: ['Sie hängen zu hoch.', 'Der Spatz verjagt ihn.', 'Sie sind noch nicht reif.'], correct: [0] },
          { question: 'Warum sagt der Fuchs, die Trauben seien sauer?', options: ['Er hat eine probiert.', 'Er will nicht zugeben, dass er es nicht schafft.', 'Der Spatz hat es ihm erzählt.'], correct: [1] },
          { question: 'Für welche menschliche Eigenschaft steht der Fuchs hier?', options: ['Mut', 'Geduld', 'Eitelkeit'], correct: [2] },
        ],
      },
      { type: 'box', variant: 'definition', title: 'Fabel', text: 'Eine Fabel ist eine kurze Erzählung, in der Tiere wie Menschen denken, sprechen und handeln. Am Ende steckt darin eine **Lehre**.' },
      { type: 'task', number: '3', title: 'Die Lehre', instruction: 'Was können Menschen aus dieser Fabel lernen? Schreibe die Lehre in ein bis zwei Sätzen auf.', icons: ['partner', 'write'], points: 4, level: 2 },
      lines(3),
      { type: 'task', number: '4', title: 'Weiterschreiben', instruction: 'Am nächsten Tag trifft der Fuchs den Spatz wieder. Schreibe das Gespräch der beiden auf. Denke an die Anführungszeichen.', icons: ['single', 'write'], points: 6, level: 3 },
      lines(6),
    ],
  },
  {
    id: 'solids',
    file: 'Geometrische Körper',
    theme: 'primary',
    blocks: [
      { type: 'title', text: 'Geometrische Körper', subject: 'Mathematik', grade: 'Klasse 4' },
      { type: 'name_line' },
      { type: 'task', number: '1', title: 'Wie heißen sie?', instruction: 'Schreibe die Namen der Körper auf.', icons: ['single', 'write'], points: 6, level: 1 },
      {
        type: 'scene_3d',
        style: 'colored',
        view: 'front',
        elevation: 'low',
        ground: false,
        width_cm: 16,
        bodies: [
          { shape: 'cube', size: 2, at: [-8, 0], label: '1' },
          { shape: 'sphere', radius: 1.1, at: [-4.8, 0], label: '2' },
          { shape: 'cylinder', radius: 1, height: 2.4, at: [-1.7, 0], label: '3' },
          { shape: 'cone', radius: 1.15, height: 2.6, at: [1.5, 0], label: '4' },
          { shape: 'pyramid', size: [2.2, 2.5, 2.2], at: [4.8, 0], label: '5' },
          { shape: 'cuboid', size: [2.8, 1.5, 1.8], at: [8.4, 0], label: '6' },
        ],
      },
      {
        type: 'table',
        header: false,
        rows: [['1  ____________________', '2  ____________________', '3  ____________________'], ['4  ____________________', '5  ____________________', '6  ____________________']],
        row_height_cm: 1.1,
      },
      { type: 'task', number: '2', title: 'Zählen', instruction: 'Wie viele Flächen, Kanten und Ecken hat jeder Körper?', icons: ['partner', 'calculate'], points: 9, level: 2 },
      {
        type: 'table',
        rows: [['Körper', 'Flächen', 'Kanten', 'Ecken'], ['Würfel', '', '', ''], ['Quader', '', '', ''], ['Pyramide', '', '', '']],
        header_column: true,
        row_height_cm: 0.95,
        align: 'center',
      },
      { type: 'task', number: '3', title: 'Körper in der Stadt', instruction: 'Male alle Quader blau, alle Zylinder grün, alle Kegel orange und alle Kugeln gelb an.', icons: ['single', 'draw'], points: 4, level: 1 },
      {
        type: 'scene_3d',
        style: 'outline',
        width_cm: 15,
        bodies: [
          { id: 'turm', shape: 'cylinder', radius: 1.1, height: 4.2, at: [-6, -1] },
          { shape: 'cone', radius: 1.5, height: 2, on: 'turm' },
          { id: 'haus', shape: 'cuboid', size: [3.4, 2.4, 2.6], at: [-1.6, -0.6] },
          { shape: 'triangular_prism', size: [3.4, 1.5, 2.6], lying: true, on: 'haus' },
          { id: 'hochhaus', shape: 'cuboid', size: [2.2, 5, 2.2], at: [2.8, -1.6] },
          { id: 'stamm', shape: 'cylinder', radius: 0.3, height: 1.4, at: [6, 0.4] },
          { shape: 'sphere', radius: 1.1, on: 'stamm' },
          { shape: 'cube', size: 1, at: [3.6, 2.2] },
        ],
      },
    ],
  },
  {
    id: 'negative-numbers',
    file: 'Negative Zahlen',
    theme: 'modern',
    blocks: [
      { type: 'title', text: 'Negative Zahlen', subject: 'Mathematik', grade: 'Klasse 6' },
      { type: 'name_line' },
      { type: 'task', number: '1', title: 'Zahlengerade', instruction: 'Trage die fehlenden Zahlen ein.', icons: ['single', 'write'], points: 4, level: 1 },
      { type: 'number_line', from: -6, to: 6, step: 1, blanks: [-5, -2, 1, 4] },
      { type: 'task', number: '2', title: 'Ein Wintertag', instruction: 'Lies die Temperaturen aus dem Diagramm ab und beantworte die Fragen.', icons: ['partner', 'read'], points: 5, level: 2 },
      {
        type: 'chart', chart_type: 'line', title: 'Temperatur am 14. Januar', width_cm: 13,
        labels: ['0 Uhr', '4 Uhr', '8 Uhr', '12 Uhr', '16 Uhr', '20 Uhr'],
        series: [{ name: 'Temperatur', values: [-4, -7, -5, 2, 3, -1] }], y_label: '°C',
      },
      { type: 'list', style: 'letters', items: ['Wann war es am kältesten? ____________', 'Um wie viel Grad stieg die Temperatur von 8 Uhr bis 12 Uhr? ____________', 'Zu welchen Uhrzeiten lag die Temperatur unter 0 °C? ________________________'] },
      { type: 'box', variant: 'rule', title: 'Merke', text: 'Auf der Zahlengeraden steht die kleinere Zahl immer weiter **links**: −5 < −2.' },
      { type: 'task', number: '3', title: 'Vergleichen', instruction: 'Setze < oder > ein.', icons: ['single', 'calculate'], points: 4, level: 1 },
      { type: 'table', header: false, align: 'center', row_height_cm: 0.9, rows: [['−3  ____  2', '−8  ____  −4', '0  ____  −1', '−6  ____  −7']] },
      { type: 'task', number: '4', title: 'Punkte im Koordinatensystem', instruction: 'Lies die Koordinaten von A, B und C ab. Zeichne dann den Punkt D so ein, dass ein Rechteck entsteht.', icons: ['single', 'draw'], points: 5, level: 3 },
      {
        type: 'columns', widths: [3, 2],
        columns: [
          [{ type: 'coordinate_system', x_min: -5, x_max: 5, y_min: -4, y_max: 4, grid: true, points: [{ x: -3, y: 2, label: 'A' }, { x: 4, y: 2, label: 'B' }, { x: 4, y: -3, label: 'C' }] }],
          [{ type: 'paragraph', text: 'A ( ____ | ____ )' }, { type: 'paragraph', text: 'B ( ____ | ____ )' }, { type: 'paragraph', text: 'C ( ____ | ____ )' }, { type: 'paragraph', text: 'D ( ____ | ____ )' }],
        ],
      },
    ],
  },
  {
    id: 'school-day',
    file: 'My school day',
    theme: 'modern',
    lang: 'en',
    solution: 'Solutions',
    blocks: [
      { type: 'title', text: 'My school day', subject: 'Englisch', grade: 'Klasse 5' },
      { type: 'name_line' },
      { type: 'task', number: '1', title: 'Fill in the gaps', instruction: 'Read the text about Ben and use the verbs from the word bank.', icons: ['single', 'write'], points: 7, level: 1 },
      {
        type: 'cloze',
        text: 'Ben [[gets up]] at half past six. He [[has]] breakfast with his sister. Then he [[takes]] the bus to school. School [[starts]] at eight o’clock. At break he [[plays]] football with his friends. In the afternoon he [[does]] his homework. He [[goes]] to bed at nine.',
      },
      { type: 'box', variant: 'rule', title: 'Remember', text: 'He, she, it: the **s** must fit!\nI play – he play**s**, I go – she go**es**, I have – he **has**' },
      { type: 'task', number: '2', title: 'Questions and answers', instruction: 'Match the questions and the answers.', icons: ['partner', 'speak'], points: 4, level: 2 },
      {
        type: 'matching',
        pairs: [
          { left: 'When does Ben get up?', right: 'At half past six.' },
          { left: 'How does he get to school?', right: 'By bus.' },
          { left: 'What does he do at break?', right: 'He plays football.' },
          { left: 'When does he go to bed?', right: 'At nine o’clock.' },
        ],
      },
      { type: 'task', number: '3', title: 'Your day', instruction: 'Ask your partner about their day. Then write four sentences about him or her.', icons: ['partner', 'write'], points: 8, level: 3 },
      lines(4),
    ],
  },
  {
    id: 'hedgehog',
    file: 'Der Igel im Herbst',
    theme: 'primary',
    blocks: [
      { type: 'title', text: 'Der Igel im Herbst', subject: 'Sachunterricht', grade: 'Klasse 3' },
      { type: 'name_line' },
      { type: 'task', number: '1', title: 'Lies und ergänze', instruction: 'Setze die Wörter ein.', icons: ['single', 'read', 'write'], points: 5, level: 1 },
      {
        type: 'columns', widths: [2, 1],
        columns: [
          [{ type: 'cloze', text: 'Der Igel ist ein [[Säugetier]]. Auf dem Rücken trägt er etwa 6000 [[Stacheln]]. Nachts sucht er Käfer, Würmer und [[Schnecken]]. Im Herbst frisst er sich ein dickes [[Fettpolster]] an. Den Winter verschläft er in einem Nest aus [[Laub]].' }],
          [{ type: 'picture', find: 'Igel', width_cm: 5, align: 'center' }],
        ],
      },
      { type: 'task', number: '2', title: 'Richtig oder falsch?', instruction: 'Kreuze an.', icons: ['partner', 'speak'], points: 4, level: 2 },
      {
        type: 'true_false',
        statements: [
          { text: 'Igel halten Winterschlaf.', correct: true },
          { text: 'Igel sollen Milch trinken.', correct: false },
          { text: 'Igel sind vor allem nachts unterwegs.', correct: true },
          { text: 'Ein Laubhaufen im Garten hilft dem Igel.', correct: true },
        ],
      },
      { type: 'page_break' },
      { type: 'box', variant: 'rule', title: 'Merke', text: 'Im Winterschlaf schlägt das Herz des Igels nur noch etwa **fünfmal** in der Minute. So spart er Kraft.' },
      { type: 'task', number: '3', title: 'Hilfe für den Igel', instruction: 'Was kannst du im Garten für den Igel tun? Schreibe zwei Sätze.', icons: ['single', 'write'], points: 4, level: 2 },
      lines(3, 'school3'),
      { type: 'self_assessment', statements: ['Ich kann erklären, was ein Igel frisst.', 'Ich weiß, wie der Igel den Winter verbringt.'] },
    ],
  },
  {
    id: 'water-cycle',
    file: 'Der Wasserkreislauf',
    theme: 'modern',
    solution: 'Lösungen',
    blocks: [
      { type: 'title', text: 'Der Wasserkreislauf', subject: 'Erdkunde', grade: 'Klasse 5' },
      { type: 'name_line' },
      { type: 'task', number: '1', title: 'Lies und ergänze', instruction: 'Lies den Text und setze die Wörter aus dem Wortspeicher ein.', icons: ['single', 'read', 'write'], points: 5, level: 1 },
      { type: 'cloze', text: 'Die Sonne erwärmt das Wasser im Meer. Es [[verdunstet]] und steigt als Wasserdampf auf. In der Höhe kühlt der Dampf ab und es bilden sich [[Wolken]]. Werden die Tropfen zu schwer, fällt [[Niederschlag]] als Regen oder Schnee. Das Wasser fließt in Bächen und [[Flüssen]] zurück ins Meer oder versickert und wird zu [[Grundwasser]].' },
      { type: 'task', number: '2', title: 'Ordne zu', instruction: 'Verbinde jeden Begriff mit der passenden Erklärung.', icons: ['partner', 'draw'], points: 4, level: 2 },
      {
        type: 'matching',
        pairs: [
          { left: 'Verdunstung', right: 'Wasser wird zu Wasserdampf.' },
          { left: 'Kondensation', right: 'Wasserdampf kühlt ab und bildet Tropfen.' },
          { left: 'Niederschlag', right: 'Regen, Schnee oder Hagel fällt zur Erde.' },
          { left: 'Versickerung', right: 'Wasser dringt in den Boden ein.' },
        ],
      },
      { type: 'box', variant: 'rule', title: 'Merke', text: 'Das Wasser auf der Erde ist ständig unterwegs: Es verdunstet, bildet Wolken, fällt als Niederschlag und fließt zurück ins Meer. Diesen Weg nennt man **Wasserkreislauf**.' },
      { type: 'task', number: '3', title: 'Erkläre', instruction: 'Warum wird das Meer nicht leer, obwohl dort ständig Wasser verdunstet?', icons: ['single', 'write'], points: 3, level: 3 },
      lines(3),
    ],
  },
  {
    id: 'ohms-law',
    file: 'Das ohmsche Gesetz',
    theme: 'classic',
    blocks: [
      { type: 'title', text: 'Das ohmsche Gesetz', subject: 'Physik', grade: 'Klasse 8' },
      { type: 'name_line' },
      { type: 'paragraph', text: 'An einen Widerstand wurden verschiedene Spannungen angelegt und jeweils die Stromstärke gemessen.' },
      { type: 'task', number: '1', title: 'Auswerten', instruction: 'Berechne den Quotienten aus Spannung und Stromstärke. Was fällt dir auf?', icons: ['single', 'calculate'], points: 5, level: 1 },
      {
        type: 'table', header_column: true, header: false, align: 'center', row_height_cm: 0.9, widths: [2, 1, 1, 1, 1, 1],
        rows: [['Spannung U in V', '2', '4', '6', '8', '10'], ['Stromstärke I in A', '0,1', '0,2', '0,3', '0,4', '0,5'], ['U : I in V/A', '', '', '', '', '']],
      },
      lines(1),
      { type: 'task', number: '2', title: 'Darstellen', instruction: 'Trage die Messwerte ein (x-Achse: U in V, y-Achse: I in 0,1 A). Verbinde die Punkte.', icons: ['single', 'draw'], points: 4, level: 2 },
      { type: 'coordinate_system', x_min: 0, x_max: 12, y_min: 0, y_max: 6, grid: true, unit_mm: 9 },
      { type: 'box', variant: 'definition', title: 'Elektrischer Widerstand', text: 'Der Widerstand gibt an, wie viel Spannung für eine bestimmte Stromstärke nötig ist. Seine Einheit ist das Ohm (Ω).' },
      { type: 'formula', latex: 'R = \\frac{U}{I}' },
      { type: 'task', number: '3', title: 'Anwenden', instruction: 'Ein Heizlüfter hat einen Widerstand von \\( R = 46\\ \\Omega \\). Er wird an \\( U = 230\\ \\mathrm{V} \\) angeschlossen. Berechne die Stromstärke.', icons: ['single', 'calculate'], points: 4, level: 2 },
      { type: 'lines', count: 3, style: 'grid5' },
    ],
  },
  {
    id: 'class-diagram',
    file: 'Klassen und Vererbung',
    theme: 'modern',
    solution: 'Lösungen',
    blocks: [
      { type: 'title', text: 'Klassen und Vererbung', subject: 'Informatik', grade: 'Klasse 11' },
      { type: 'name_line' },
      { type: 'box', variant: 'info', title: 'Die Stadtbibliothek', text: 'Eine Bibliothek verleiht **Medien**. Jedes Medium hat einen Titel und eine Signatur und kann ausgeliehen werden. **Bücher** haben zusätzlich einen Autor und eine Seitenzahl, **Hörbücher** eine Spieldauer in Minuten. Ein **Kunde** kann beliebig viele Medien ausleihen.' },
      { type: 'task', number: '1', title: 'Klassendiagramm', instruction: 'Vervollständige das Diagramm: Trage die fehlenden Angaben ein und zeichne die zweite Vererbung.', icons: ['single', 'draw'], points: 8, level: 2 },
      {
        type: 'class_diagram',
        classes: [
          { name: 'Kunde', attributes: ['- name: String'], methods: ['+ getName(): String'] },
          { name: 'Medium', kind: 'abstract', attributes: ['- titel: String', '[[- signatur: String]]'], methods: ['+ ausleihen(k: Kunde)', '+ istVerfuegbar(): [[boolean]]'] },
          { name: 'Buch', attributes: ['[[- autor: String]]', '[[- seiten: int]]'], methods: ['+ getAutor(): String'] },
          { name: 'Hoerbuch', attributes: ['[[- dauer: int]]'], methods: ['+ getDauer(): int'] },
        ],
        relations: [
          { from: 'Kunde', to: 'Medium', kind: 'association', label: 'leiht aus', from_mult: '0..1', to_mult: '[[0..*]]', directed: true },
          { from: 'Buch', to: 'Medium', kind: 'inheritance' },
          { from: 'Hoerbuch', to: 'Medium', kind: 'inheritance', blank: true },
        ],
      },
      { type: 'task', number: '2', title: 'Begriffe', instruction: 'Kreuze alle richtigen Aussagen an.', icons: ['partner', 'speak'], points: 3, level: 2 },
      {
        type: 'multiple_choice',
        questions: [{ question: 'Was gilt für die abstrakte Klasse „Medium“?', options: ['Von ihr kann man keine Objekte erzeugen.', 'Sie vererbt ihre Attribute an Buch und Hörbuch.', 'Sie darf keine Methoden haben.'], correct: [0, 1] }],
      },
      { type: 'task', number: '3', title: 'Vom Diagramm zum Programm', instruction: 'Schreibe die Klasse „Buch“ mit einem passenden Konstruktor in Java auf.', icons: ['single', 'write'], points: 6, level: 3 },
      { type: 'lines', count: 5, style: 'grid5' },
    ],
  },
  {
    id: 'ode-to-joy',
    file: 'Freude, schöner Götterfunken',
    theme: 'modern',
    blocks: [
      { type: 'title', text: 'Freude, schöner Götterfunken', subtitle: 'Ludwig van Beethoven, 9. Sinfonie (1824)', subject: 'Musik', grade: 'Klasse 5' },
      { type: 'name_line' },
      { type: 'task', number: '1', title: 'Singen und zeigen', instruction: 'Singt die Melodie gemeinsam. Zeigt beim Singen auf die Noten.', icons: ['class', 'music'], level: 1 },
      { type: 'staff', abc: 'X:1\nM:4/4\nL:1/4\nK:D clef=treble\nF F G A | A G F E | D D E F | F3/2 E/2 E2 |\nw: Freu-de, schö-ner Göt-ter-fun-ken, Toch-ter aus E-ly-si-um,\nF F G A | A G F E | D D E F | E3/2 D/2 D2 |]\nw: wir be-tre-ten feu-er-trun-ken, Himm-li-sche, dein Hei-lig-tum!' },
      { type: 'task', number: '2', title: 'Notennamen', instruction: 'Schreibe die Notennamen unter die Noten.', icons: ['single', 'write'], level: 1 },
      { type: 'staff', abc: 'X:1\nM:none\nL:1/4\nK:C clef=treble\nE G D A | F c B d |]' },
      { type: 'lines', count: 1 },
      { type: 'task', number: '3', title: 'Genau hinhören', instruction: 'Richtig oder falsch? Kreuze an.', icons: ['partner', 'listen'], level: 2 },
      {
        type: 'true_false',
        statements: [
          { text: 'Die Melodie steht im Viervierteltakt.', correct: true },
          { text: 'Die Melodie macht große Sprünge.', correct: false },
          { text: 'Eine punktierte Viertelnote kommt zweimal vor.', correct: true },
          { text: 'Der letzte Ton ist der höchste.', correct: false },
        ],
      },
      { type: 'task', number: '4', title: 'Komponieren', instruction: 'Erfinde vier Takte, die zur Melodie passen. Benutze nur die Töne d, e, fis, g und a.', icons: ['single', 'write', 'music'], level: 3 },
      { type: 'empty_staves', clef: 'treble', count: 2, measures: 2 },
    ],
  },
];
