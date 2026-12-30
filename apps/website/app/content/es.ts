import type { SiteContent } from './types'

const es: SiteContent = {
  name: 'Asistente de fichas',
  meta: {
    title: 'Asistente de fichas: fichas con IA, directamente en tu documento',
    description:
      'El Asistente de fichas conecta tu IA con Euro-Office, Nextcloud y Microsoft Word. Los ejercicios, textos con huecos, pasatiempos, imágenes, diagramas y partituras aparecen en tu documento, listos para imprimir. Con ejemplos para descargar.'
  },
  nav: { examples: 'Ejemplos', how: 'Cómo funciona', programs: 'Programas', download: 'Descargar', faq: 'Preguntas', server: 'Para centros', language: 'Idioma' },
  hero: {
    title: 'Fichas con IA, directamente en tu documento',
    before: 'Hazme una ficha sobre',
    between: 'para',
    after: '.',
    bank: 'Banco de palabras',
    bankHint: 'Elige un tema para ver su ficha.',
    text: 'Con una petición así basta. El asistente conecta tu IA con Euro-Office, Nextcloud o Word, y la ficha aparece en tu documento, ya maquetada. Tú cambias lo que quieras y la imprimes.',
    download: 'Descargar la aplicación',
    more: 'Ver todos los ejemplos'
  },
  connection: {
    title: 'La conexión entre tu IA y tu programa de oficina',
    text: 'El Asistente de fichas no es una IA ni un programa de oficina. Las dos cosas las pones tú, y él las conecta.',
    ai: { title: 'Tu IA', names: 'Claude, ChatGPT y otras', text: 'Le escribes lo que necesitas. Ella piensa los ejercicios.' },
    reply: 'Listo. La ficha está en tu documento.',
    assistant: 'Permite que la IA lea tu documento y coloca en él los ejercicios, ya maquetados.',
    office: { title: 'Tu programa de oficina', names: 'Euro-Office, Nextcloud Office o Microsoft Word', text: 'Aquí está la ficha. La cambias y la imprimes como cualquier otro documento.' }
  },
  examples: {
    title: 'Nueve fichas para ver y descargar',
    text: 'Las ha escrito una IA con el asistente en Euro-Office. Te llevas exactamente el archivo que ves aquí y puedes seguir trabajando con él en Word o en Euro-Office. Debajo de cada ficha hay una petición para conseguir una parecida. Estas fichas están en inglés, pero la IA escribe en el idioma en que se lo pidas.',
    pageAlt: 'Ficha «{title}», página {page}',
    view: 'Ver',
    word: 'Archivo de Word',
    pdf: 'PDF',
    request: 'Así podrías pedir una ficha parecida',
    pages: 'páginas',
    items: {
      'hedgehog': {
        title: 'The Hedgehog in Fall', subject: 'Ciencias Naturales', topic: 'el erizo en otoño', grade: '3.º de Primaria',
        request: 'Una ficha de Ciencias Naturales para 3.º de Primaria sobre el erizo en otoño: un texto corto con huecos y una imagen, verdadero o falso, un recuadro de «Recuerda» y líneas para escribir. Al final, una autoevaluación para los niños.'
      },
      'solids': {
        title: 'Geometric Solids', subject: 'Matemáticas', topic: 'los cuerpos geométricos', grade: '4.º de Primaria',
        request: 'Cuerpos geométricos para 4.º de Primaria: seis cuerpos a los que hay que poner nombre, una tabla de caras, aristas y vértices, y una ciudad hecha de cuerpos geométricos para colorear.'
      },
      'fable': {
        title: 'The Fox and the Grapes', subject: 'Inglés', topic: 'la fábula de la zorra y las uvas', grade: '6.º de Primaria',
        request: 'Cuenta en inglés la fábula de la zorra y las uvas para 6.º de Primaria, con las líneas numeradas. Añade tres preguntas tipo test, una explicación de qué es una fábula y dos ejercicios de escritura con líneas.'
      },
      'water-cycle': {
        title: 'The Water Cycle', subject: 'Geografía', topic: 'el ciclo del agua', grade: '5.º de Primaria',
        request: 'Crea una ficha sobre el ciclo del agua para 5.º de Primaria: un texto con huecos, términos para relacionar, un recuadro de «Recuerda» y una pregunta en la que haya que explicar algo. Con hoja de soluciones, por favor.'
      },
      'negative-numbers': {
        title: 'Negative Numbers', subject: 'Matemáticas', topic: 'los números negativos', grade: '6.º de Primaria',
        request: 'Números negativos para 6.º de Primaria: una recta numérica con huecos, un gráfico con las temperaturas de un día de invierno y preguntas sobre él, números para comparar y puntos para leer en unos ejes de coordenadas.'
      },
      'school-day': {
        title: 'My school day', subject: 'Inglés', topic: 'la rutina escolar en inglés', grade: '5.º de Primaria',
        request: 'Inglés, 5.º de Primaria: una ficha sobre un día de colegio en present simple. Un texto con huecos para los verbos, la regla de la s, preguntas y respuestas para relacionar y, después, una entrevista corta. Con soluciones.'
      },
      'ohms-law': {
        title: 'Ohm’s Law', subject: 'Física y Química', topic: 'la ley de Ohm', grade: '2.º de ESO',
        request: 'Una ficha en blanco y negro para analizar un experimento sobre la ley de Ohm en 2.º de ESO: las medidas en una tabla, unos ejes de coordenadas vacíos, la fórmula y un problema con papel cuadriculado para calcular.'
      },
      'class-diagram': {
        title: 'Classes and Inheritance', subject: 'Informática', topic: 'los diagramas de clases', grade: '1.º de Bachillerato',
        request: 'Informática, 1.º de Bachillerato: el diagrama de clases de una biblioteca, con huecos para completar y una herencia que falta. Añade una pregunta sobre los conceptos y espacio para escribir código en Java. Con la solución, por favor.'
      },
      'ode-to-joy': {
        title: 'Ode to Joy', subject: 'Música', topic: 'el Himno a la alegría', grade: '5.º de Primaria',
        request: 'Música en 5.º de Primaria: el Himno a la alegría con la partitura y la letra original en alemán para cantar, un ejercicio sobre los nombres de las notas, cuatro frases de verdadero o falso y pentagramas vacíos para inventar una melodía.'
      }
    }
  },
  how: {
    title: 'Tu primera ficha en tres pasos',
    need: 'Necesitas Euro-Office, Nextcloud Office o Microsoft Word en tu ordenador. Abre el programa una vez antes de empezar. ¿Todavía no tienes ninguno?',
    get: 'Descargar Nextcloud Office gratis',
    steps: [
      { title: 'Instala la aplicación', text: 'Descarga la aplicación para tu ordenador y ábrela. Ella sola añade el asistente a Euro-Office y Nextcloud Office. Para Word, haz clic una vez en **Einrichten** (configurar).' },
      { title: 'Conecta tu IA', text: 'En la aplicación, haz clic en **Verbinden** (conectar) junto a tu programa de IA. No necesitas ninguna clave especial ni ningún contrato con nosotros.' },
      { title: 'Deja que escriba', text: 'Abre un documento y, dentro de él, el asistente: en Euro-Office está en **Extensiones** y en Word, en **Inicio**. Después dile a tu IA lo que necesitas. La ficha va apareciendo ante tus ojos y con Ctrl+Z puedes deshacerlo todo.' }
    ],
    alts: [
      'La aplicación Worksheet Assistant, página «Übersicht» (resumen): el procesador de textos y la IA están conectados',
      'La aplicación, página «KI verbinden» (conectar la IA): una lista de programas de IA con un botón para conectar cada uno',
      'Euro-Office con una ficha sobre el ciclo del agua y, al lado, el asistente'
    ],
    note: 'De momento, la aplicación está en alemán. El asistente del documento está en alemán y en inglés, y tu IA escribe fichas en cualquier idioma.'
  },
  programs: {
    title: 'Funciona donde tú escribes',
    text: 'Con uno de estos programas basta.',
    head: ['Tu programa', 'Qué necesitas', 'Cómo hablas con la IA'],
    rows: [
      ['Euro-Office o Nextcloud Office en tu ordenador', 'La aplicación para Windows, macOS o Linux.', 'En tu programa de IA.'],
      ['Microsoft Word', 'La aplicación para Windows o macOS y Word 2021 o posterior, también el de Microsoft 365.', 'En tu programa de IA.'],
      ['Nextcloud en el navegador', 'No hay que instalar nada: tu centro configura el asistente una vez y tú inicias sesión con tu cuenta de Nextcloud.', 'En el chat que aparece junto al documento o en tu programa de IA.']
    ],
    ai: 'Se conectan con un clic, como programas en tu ordenador:',
    aiOther: 'Para otros programas de IA que pueden conectarse a herramientas (MCP) hay una dirección que solo tienes que copiar.'
  },
  kit: {
    title: 'Todo lo que cabe en una ficha',
    text: 'Más de 40 elementos que la IA combina según lo que le pidas. Los textos, las tablas y las fórmulas los cambias directamente en el documento; las imágenes, los diagramas y las partituras, con el asistente.',
    groups: {
      tasks: {
        label: 'Ejercicios y pasatiempos',
        text: 'Textos con huecos y banco de palabras, preguntas tipo test, verdadero o falso, ejercicios de relacionar, lecturas con líneas numeradas, líneas para escribir, recuadros de «Recuerda», tarjetas con pistas y tablas de puntos y notas. Los crucigramas y las sopas de letras se calculan, así que siempre tienen solución.',
        alt: 'Ejercicios de una ficha: un crucigrama con sus pistas y una sopa de letras con la lista de palabras'
      },
      graphics: {
        label: 'Matemáticas y dibujo',
        text: 'Rectas numéricas, ejes de coordenadas, gráficos de barras, de líneas y de sectores, mapas mentales, papel cuadriculado y fórmulas de verdad. Los ejes y los valores son correctos porque se dibujan a partir de los números.',
        alt: 'Ejercicios de matemáticas: una recta numérica con huecos, un gráfico de barras, unos ejes de coordenadas con un triángulo y una fórmula'
      },
      solids: {
        label: 'Cuerpos geométricos',
        text: 'Cubos, ortoedros, esferas, cilindros, conos, pirámides y prismas, sueltos o formando toda una ciudad. Para colorear, a color o en perspectiva caballera con las aristas ocultas en línea discontinua.',
        alt: 'Una ciudad de cuerpos geométricos, arriba a color y debajo para colorear'
      },
      pictures: {
        label: 'Imágenes',
        text: 'Dibujos sencillos para Primaria y Educación Especial, fotos de uso libre e imágenes de tu propia carpeta. El autor aparece automáticamente debajo de cada imagen.',
        alt: 'Ficha «Animals in the forest» con imágenes de seis animales y sus nombres con las sílabas en colores'
      },
      diagrams: {
        label: 'Informática',
        text: 'Diagramas de clases, de secuencia, de estados y de actividades, autómatas, diagramas de Nassi-Shneiderman, diagramas de flujo y diagramas entidad-relación. Todos, también con huecos para completar y con solución.',
        alt: 'Diagrama de clases de unas cuentas bancarias con huecos para completar y, debajo, un diagrama de Nassi-Shneiderman'
      },
      music: {
        label: 'Música',
        text: 'Melodías con letra y pentagramas vacíos. También puedes escribir música sin ninguna IA, con plantillas y vista previa.',
        alt: 'El canon «Are you sleeping» (Frère Jacques) en cuatro pentagramas con letra y, debajo, un pentagrama vacío'
      }
    }
  },
  designs: {
    title: 'Una ficha, tres diseños',
    text: 'Los tipos de letra, los colores y los espacios siempre combinan, aunque añadas ejercicios más tarde.',
    themes: [
      { title: 'Clásico', text: 'En blanco y negro y con poco gasto de tóner, para fotocopias y exámenes.' },
      { title: 'Moderno', text: 'Letra clara con detalles en azul, para Secundaria.' },
      { title: 'Primaria', text: 'Letra grande, mucho espacio y colores alegres.' }
    ],
    alt: 'La ficha «The Hedgehog in Fall» con el diseño «{theme}»'
  },
  data: {
    title: 'Qué pasa con tus textos',
    items: [
      { title: 'El asistente funciona en tu ordenador', text: 'No necesita ninguna cuenta y no nos envía nada. Solo se conecta a internet para ver si hay una versión nueva y cuando la IA busca imágenes. En Word carga además un componente de Microsoft. Con Nextcloud en el navegador funciona en el servidor de tu centro.' },
      { title: 'Tu IA lee el documento abierto', text: 'Solo así puede modificarlo. Se aplican las condiciones de tu proveedor de IA. Por eso, no pongas en el documento nombres ni notas de tu alumnado.' },
      { title: 'También funciona sin una IA en internet', text: 'Con un modelo de IA en tu propio ordenador, por ejemplo en LM Studio, tus textos se quedan en el equipo. Solo las palabras para buscar imágenes salen a internet, y eso lo puedes desactivar en la aplicación.' }
    ]
  },
  download: {
    title: 'Descarga la aplicación',
    text: 'Gratis y de código abierto. Versión {version}.',
    appleChip: 'Chip de Apple',
    intel: 'Procesador Intel',
    windowsHint: 'La primera vez que la abres, Windows muestra un aviso porque la aplicación todavía no tiene firma digital. Haz clic en **Más información** y luego en **Ejecutar de todas formas**.',
    macHint: 'La mayoría de los Mac desde finales de 2020 tienen un chip de Apple. Puedes comprobarlo en el menú Apple, en **Acerca de este Mac**.',
    linuxHint: 'Haz ejecutable el AppImage antes de abrirlo por primera vez.',
    arm: 'Para procesadores ARM:',
    notes: [
      'En la lista de programas, la aplicación se llama **Worksheet Assistant**.',
      'La aplicación te avisa cuando hay una versión nueva y la instala con un clic. Solo los paquetes para Debian y Ubuntu hay que descargarlos de nuevo.'
    ],
    server: '¿Quieres configurar el asistente para todo un centro en Nextcloud? Aquí te explicamos cómo.'
  },
  faq: {
    title: 'Preguntas frecuentes',
    items: [
      {
        label: '¿Cuánto cuesta?',
        content: 'El asistente es gratis. El programa de IA lo pones tú. Que tu plan permita conectar herramientas depende del proveedor.'
      },
      {
        label: '¿Puedo cambiar una ficha ya terminada?',
        content: 'Sí, como cualquier otro documento. O le dices a la IA qué quieres cambiar: «Reformula el ejercicio 1 para 3.º de Primaria» o «Convierte el ejercicio 2 en un texto con huecos». Entonces cambia solo esa parte. Los diagramas, los cuerpos geométricos y los pentagramas también se pueden modificar así más adelante.'
      },
      {
        label: '¿Hay también una hoja de soluciones?',
        content: 'Sí, si la pides. La solución va en una página aparte con la misma presentación, para textos con huecos, pasatiempos, preguntas tipo test y diagramas.'
      },
      {
        label: '¿Puedo usar las imágenes?',
        content: 'Los dibujos de ARASAAC se pueden usar libremente sin fines comerciales, también en clase. Las fotos de Wikimedia Commons tienen licencias libres. El nombre del autor y la licencia aparecen automáticamente debajo de la imagen. De las imágenes de tu propia carpeta te encargas tú.'
      },
      {
        label: 'El botón de Word ha desaparecido. ¿Qué hago?',
        content: 'Algunas versiones de Word dejan de mostrarlo después de reiniciar. Lo encuentras de nuevo en **Inicio** y luego en **Complementos**. Allí el asistente se llama **Worksheet Assistant**. La aplicación tiene que estar en marcha.'
      },
      {
        label: '¿Con qué se ha probado?',
        content: 'En el Euro-Office real, en un ordenador con Linux y en el navegador con Nextcloud. Además, la aplicación se genera y se comprueba automáticamente para Windows y macOS. Microsoft Word es una novedad y hasta ahora solo se ha probado en una simulación. Si algo no funciona bien ahí, avísanos en GitHub, por favor.'
      },
      {
        label: '¿Quién está detrás?',
        content: 'Un proyecto de código abierto con licencia MIT. El código fuente está en GitHub.'
      }
    ]
  },
  server: {
    meta: {
      title: 'Asistente de fichas para centros educativos: instalación en Nextcloud',
      description: 'Cómo configurar el Asistente de fichas para todo un centro en Nextcloud: un pequeño servidor, un comando para el plugin e inicio de sesión con la cuenta de Nextcloud.'
    },
    title: 'Para todo el centro en Nextcloud',
    text: 'Esta página es para quienes administran Nextcloud. Cuando todo está listo, cada docente abre un documento en el navegador, hace clic en **Sign in with Nextcloud** (iniciar sesión con Nextcloud) y se pone a trabajar.',
    nextcloud: {
      title: 'Nextcloud AIO',
      text: 'Necesitas un Nextcloud con Euro-Office, un nombre para el servidor (por ejemplo, `worksheets.example.org`) y, si quieres tener el chat en el documento, una clave de un proveedor de IA.',
      steps: [
        { title: 'Inicia el servidor', text: 'Guarda la clave de IA, busca imágenes y conecta los programas de IA con los documentos. Con `AUTH_MODE=nextcloud`, todo el mundo inicia sesión con su cuenta de Nextcloud. Haz que el servidor sea accesible por HTTPS, también para WebSockets. Si no quieres el chat, pon `LLM_PROVIDER=none`; de lo contrario, no arranca sin una clave.', codeLabel: 'En el servidor' },
        { title: 'Instala el plugin', text: 'El script copia el plugin en el contenedor de Euro-Office. Con `--watch` lo vuelve a instalar después de cada actualización de Nextcloud AIO. Con `--server` la dirección ya queda configurada y nadie tiene que saberla.', codeLabel: 'En el servidor de AIO' },
        { title: 'Pruébalo', text: 'Abre un documento y ve a **Extensiones**, **Asistente de fichas** y **Sign in with Nextcloud**. Cada docente guarda sus propias imágenes en la carpeta `Arbeitsblatt-Bilder` de su Nextcloud.' }
      ]
    },
    own: {
      title: 'Tu propio Document Server',
      text: 'Sin Nextcloud AIO, inicias Euro-Office y el servidor juntos. También funciona sin Nextcloud, con un código de acceso compartido.',
      steps: [
        { title: 'Compila el plugin', text: 'Así la dirección de tu servidor queda escrita en el plugin. Repite este paso con cada versión nueva.', codeLabel: 'Terminal' },
        { title: 'Inicia Euro-Office y el servidor', text: 'La carpeta `deploy/` contiene las dos cosas. Haz que las dos direcciones sean accesibles por HTTPS, también para WebSockets. Después, añade el Document Server en Nextcloud como servidor externo, con el mismo `JWT_SECRET`.', codeLabel: 'Terminal' },
        { title: 'Inicia sesión', text: 'Con Nextcloud, igual que arriba. Sin Nextcloud, el plugin pide una sola vez el código de acceso que has definido como `PROXY_TOKEN` (al menos 16 caracteres).' }
      ]
    },
    assistants: {
      title: 'Tu propia IA en lugar del chat',
      text: 'Cada docente puede conectar su programa de IA con los documentos de Nextcloud. Las instrucciones están en el documento, en **Own AI** (IA propia).',
      steps: [
        { title: 'Autorízalo una vez', text: 'En los ajustes de administración de Nextcloud, en **Seguridad**, crea un cliente OAuth 2.0 con la dirección de redirección `https://worksheets.example.org/oauth/callback`. Escribe su ID y su secreto en el archivo `.env` como `NEXTCLOUD_OAUTH_CLIENT_ID` y `NEXTCLOUD_OAUTH_CLIENT_SECRET`, y ejecuta otra vez el último comando para iniciar el servidor.' },
        { title: 'Claude, ChatGPT y Le Chat', text: 'Añade la dirección que se muestra allí como conector personalizado e inicia sesión con la cuenta de Nextcloud. Cada persona accede solo a los documentos que ella misma tiene abiertos.' },
        { title: 'Claude Code y otros programas con MCP', text: 'La misma dirección, con la cuenta de Nextcloud. Sin la configuración del paso 1 sirve una contraseña de aplicación; consulta el README.', codeLabel: 'Claude Code' }
      ]
    },
    faq: {
      title: 'Preguntas sobre la instalación',
      items: [
        {
          label: '¿Qué IA puede usar el chat del documento?',
          content: 'Mistral como proveedor de la UE (la opción predeterminada), OpenAI, Anthropic, cualquier interfaz compatible con OpenAI o un modelo propio con Ollama. O ninguna (`LLM_PROVIDER=none`): en ese caso, cada docente trabaja con su propio programa de IA.'
        },
        {
          label: '¿Qué datos se envían a la IA?',
          content: 'Con cada petición en el chat, la conversación hasta ese momento y la estructura del documento con sus textos. El servidor no guarda ni conversaciones ni documentos. Si no puede salir nada del centro, usa un modelo propio.'
        },
        {
          label: '¿Cómo se le quita el acceso a un programa?',
          content: 'En Nextcloud, en **Ajustes**, **Seguridad**, **Dispositivos y sesiones**. Además, el acceso de los programas de IA se puede desactivar en el documento en cualquier momento.'
        },
        {
          label: '¿Qué necesita el servidor?',
          content: 'Muy poco: funciona como contenedor de Docker con unos 30 MB de memoria.'
        },
        {
          label: '¿Se ha probado la conexión con programas de IA en la nube?',
          content: 'El inicio de sesión y todas las herramientas se prueban automáticamente. Claude, ChatGPT y Le Chat en el navegador todavía no se han probado con una instalación accesible desde internet.'
        }
      ]
    },
    readme: 'Todos los ajustes en el README'
  },
  footer: {
    license: 'Asistente de fichas, licencia MIT.',
    uses: 'Incluye abcjs, dagre y qrcode-generator (MIT) y el SDK de plugins de ONLYOFFICE (AGPL-3.0).',
    pictures: 'Dibujos: Sergio Palao, ARASAAC, CC BY-NC-SA.',
    source: 'Código fuente en GitHub',
    releases: 'Todas las versiones',
    changes: 'Novedades',
    imprint: 'Aviso legal',
    privacy: 'Privacidad',
    copy: 'Copiar',
    copied: 'Copiado'
  }
}

export default es
