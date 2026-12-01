import { normalizeText } from '../utils/geo';

export interface MacroBasinPedagogy {
  key: string;
  codAh: string;
  nombre: string;
  color: string;
  tagline: string;
  gradienteHidrico: string;
  porQueImporta: string;
  tensionesSocioambientales: string;
  lecturaEscala: {
    alta: string;
    media: string;
    baja: string;
  };
  preguntasVeeduria: string[];
}

export const MACRO_BASINS_PEDAGOGY: Record<string, MacroBasinPedagogy> = {
  'magdalena cauca': {
    key: 'magdalena cauca',
    codAh: '2',
    nombre: 'Magdalena–Cauca',
    color: '#647759',
    tagline:
      'El sistema andino e interandino que articula los páramos de tres cordilleras con los valles centrales y las ciénagas del Caribe.',
    gradienteHidrico:
      'Nace en el Macizo Colombiano y recibe el agua capturada por páramos y bosques altoandinos de las cordilleras Oriental, Central y Occidental. Sus quebradas descienden por laderas escarpadas hacia los valles del Magdalena y del Cauca, y terminan amortiguándose en grandes complejos cenagosos antes de llegar al mar.',
    porQueImporta:
      'Sostiene el abastecimiento de la mayoría de acueductos comunitarios, veredales y urbanos del país. Su equilibrio depende de que las zonas altas conserven su efecto esponja y de que las ciénagas bajas puedan expandirse en temporada de lluvias sin ser rellenadas ni desecadas.',
    tensionesSocioambientales:
      'Titulación minera en zonas de recarga hídrica, deforestación de rondas de quebradas, vertimientos urbanos y agroindustriales sin tratamiento, y desecación de humedales y ciénagas que regulan crecientes.',
    lecturaEscala: {
      alta: 'En páramos y bosques de niebla el suelo regula el caudal base que mantiene vivas las quebradas durante los meses secos.',
      media: 'En laderas cafeteras y campesinas las microcuencas surten acueductos comunitarios y conectan veredas aguas arriba y aguas abajo.',
      baja: 'En planicies aluviales y ciénagas el río desacelera, deposita sedimentos fértiles y amortigua inundaciones.',
    },
    preguntasVeeduria: [
      '¿Qué coberturas vegetales y qué actividades productivas o extractivas ocupan hoy las zonas altas donde nacen las quebradas de esta subzona?',
      '¿Cómo dialogan los acueductos comunitarios de la parte media con las decisiones de uso del suelo tomadas en las cabeceras municipales?',
      '¿Qué calidad recibe la comunidad ubicada inmediatamente aguas abajo después de que el agua atraviesa este territorio?',
    ],
  },
  caribe: {
    key: 'caribe',
    codAh: '1',
    nombre: 'Caribe',
    color: '#2B7A9B',
    tagline:
      'Cuencas que enlazan macizos costeros, serranías y piedemontes con sabanas secas, ciénagas y estuarios marino-costeros.',
    gradienteHidrico:
      'Reúne ríos que descienden de sistemas montañosos como la Sierra Nevada de Santa Marta, la serranía del Perijá, el nudo de Paramillo y los Montes de María, atravesando planicies con marcados contrastes entre temporadas secas y lluvias intensas hasta desembocar en el mar Caribe.',
    porQueImporta:
      'Aquí la vida cotidiana gira alrededor de los pulsos del agua: las ciénagas, playones y bosques secos almacenan humedad en épocas de estiaje, sostienen la pesca artesanal y protegen la franja costera frente a la intrusión salina.',
    tensionesSocioambientales:
      'Acaparamiento y desvío de cauces para monocultivos agroindustriales, minería de carbón a gran escala en valles fluviales, desecación de playones comunales y salinización de acuíferos costeros.',
    lecturaEscala: {
      alta: 'En serranías y macizos costeros la niebla y el bosque húmedo condensan el agua que alimenta ríos cortos de alta pendiente.',
      media: 'En piedemontes y sabanas los caños y arroyos estacionales recargan acuíferos subterráneos indispensables en verano.',
      baja: 'En ciénagas, deltas y manglares se encuentran el agua dulce y el mar, sosteniendo la reproducción pesquera y la defensa costera.',
    },
    preguntasVeeduria: [
      '¿Existen trinchos, jarillones o derivaciones privadas que interrumpan el flujo natural entre los caños, los playones y las ciénagas?',
      '¿Cómo se protegen las zonas de recarga de los acuíferos subterráneos de los que dependen los pozos comunitarios en época seca?',
      '¿Qué ocurre con los sedimentos y descargas que llegan a los manglares y estuarios en la desembocadura?',
    ],
  },
  orinoco: {
    key: 'orinoco',
    codAh: '3',
    nombre: 'Orinoco',
    color: '#A67542',
    tagline:
      'El puente hídrico entre los páramos de la cordillera Oriental, el piedemonte llanero, los morichales y las sabanas inundables.',
    gradienteHidrico:
      'Nace en los grandes complejos de páramo de la vertiente oriental de los Andes —como Sumapaz, Chingaza, Pisba y El Cocuy— y desciende abruptamente hacia el piedemonte para desplegarse luego en ríos trenzados, esteros y sabanas inundables que fluyen hacia el río Orinoco.',
    porQueImporta:
      'Demuestra con claridad que la llanura depende de la montaña: los bosques de galería, morichales y sabanas inundables funcionan como grandes reservorios estacionales que regulan el ciclo hídrico regional y sostienen una biodiversidad única.',
    tensionesSocioambientales:
      'Expansión de hidrocarburos y agroindustria intensiva sobre sabanas inundables y altillanura, transformación de morichales y pérdida de bosques altoandinos en el piedemonte cordillerano.',
    lecturaEscala: {
      alta: 'En los páramos orientales se captura la humedad atlántica que da origen a los ríos caudalosos del piedemonte.',
      media: 'En el piedemonte y los abanicos aluviales los ríos transportan alta carga de sedimentos y recargan acuíferos profundos.',
      baja: 'En las sabanas inundables y morichales el agua se expande horizontalmente durante meses, sosteniendo fauna y pesca local.',
    },
    preguntasVeeduria: [
      '¿Cómo se están protegiendo los morichales y bosques de galería frente al avance de cultivos extensivos o infraestructura vial?',
      '¿Qué efectos tienen las intervenciones en el piedemonte sobre la dinámica de crecientes y sedimentación aguas abajo?',
      '¿Qué acuerdos existen entre habitantes de montaña y de sabana alrededor de los ríos que comparten?',
    ],
  },
  amazonas: {
    key: 'amazonas',
    codAh: '4',
    nombre: 'Amazonas',
    color: '#4B7B5B',
    tagline:
      'Una red de ríos de aguas blancas, claras y negras que recicla humedad continental y sostiene territorios ancestrales.',
    gradienteHidrico:
      'Combina ríos andino-amazónicos cargados de sedimentos que bajan desde el Macizo Colombiano y la cordillera Oriental con ríos de origen selvático de aguas oscuras o cristalinas, conectados por planicies inundables y bosques húmedos de baja pendiente.',
    porQueImporta:
      'Sus bosques transpiran millones de toneladas de agua hacia la atmósfera formando los llamados “ríos voladores” que alimentan las lluvias de los Andes. Además, alberga pueblos indígenas cuyos sistemas de conocimiento y cuidado mantienen viva la integridad de los cauces.',
    tensionesSocioambientales:
      'Deforestación en el arco andino-amazónico, minería aluvial con uso de mercurio, apertura de carreteras sin ordenamiento hídrico y contaminación de quebradas periurbanas.',
    lecturaEscala: {
      alta: 'En el piedemonte andino-amazónico las lluvias intensas sobre laderas empinadas exigen cobertura boscosa continua para evitar deslizamientos.',
      media: 'En las selvas de tierra firme las quebradas de aguas claras y negras sostienen redes finas de conectividad ecológica.',
      baja: 'En las vegas inundables (várzeas e igapós) los pulsos de creciente fertilizan los suelos y articulan la vida ribereña.',
    },
    preguntasVeeduria: [
      '¿Cómo afecta la pérdida de bosque en el piedemonte a la estabilidad de las laderas y al régimen de crecientes de los ríos locales?',
      '¿Qué monitoreo comunitario existe frente a la contaminación por mercurio, hidrocarburos o vertimientos urbanos en los caños y ríos?',
      '¿De qué manera se reconocen los ordenamientos territoriales indígenas y campesinos en las decisiones sobre el agua?',
    ],
  },
  pacifico: {
    key: 'pacifico',
    codAh: '5',
    nombre: 'Pacífico',
    color: '#3D6B82',
    tagline:
      'Cuencas cortas, caudalosas y de fuerte pendiente donde la selva húmeda, los esteros y los manglares dialogan con las mareas.',
    gradienteHidrico:
      'Desciende rápidamente desde la vertiente occidental de la cordillera Occidental y la serranía del Baudó hacia una franja costera de altísima pluviosidad, formando ríos cortos pero muy caudalosos que se abren en deltas, esteros y manglares.',
    porQueImporta:
      'Registra algunas de las mayores precipitaciones del planeta. La selva pluvial retiene los suelos frente a lluvias torrenciales y los manglares amortiguan las mareas, sosteniendo los medios de vida de comunidades negras e indígenas.',
    tensionesSocioambientales:
      'Minería mecanizada en lechos y riberas de ríos, deforestación de bosques húmedos de cabecera, sedimentación acelerada de bocanas y vertimientos sin tratamiento en centros poblados ribereños.',
    lecturaEscala: {
      alta: 'En los farallones y bosques de niebla occidentales la vegetación frena la erosión en pendientes muy pronunciadas.',
      media: 'En los tramos medios de selva húmeda los ríos funcionan como ejes de movilidad, alimento y memoria colectiva.',
      baja: 'En esteros y manglares el pulso diario de la marea mezcla agua dulce y salada, creando salas cuna para peces y moluscos.',
    },
    preguntasVeeduria: [
      '¿Qué alteraciones presentan el cauce y las orillas del río por extracción mecanizada de oro o materiales de arrastre?',
      '¿Cómo se conservan los manglares y esteros frente a la sedimentación excesiva proveniente de la parte alta y media?',
      '¿Cómo se garantiza el acceso a agua segura para consumo humano en comunidades ribereñas y costeras?',
    ],
  },
};

export function getMacroBasinPedagogy(nomAh: string): MacroBasinPedagogy | null {
  const norm = normalizeText(nomAh);
  if (norm === 'magdalena-cauca') return MACRO_BASINS_PEDAGOGY['magdalena cauca'];
  return MACRO_BASINS_PEDAGOGY[norm] ?? null;
}
