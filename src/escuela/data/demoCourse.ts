export interface LessonResource {
  label: string;
  type: 'plantilla' | 'lectura' | 'herramienta';
  url: string;
}

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  durationMin: number;
  youtubeId: string;
  objective: string;
  summary: string;
  missionTitle: string;
  missionPrompt: string;
  missionToolUrl?: string;
  missionToolLabel?: string;
  resources: LessonResource[];
}

export interface CourseModule {
  id: string;
  number: string;
  title: string;
  lessons: Lesson[];
}

export interface CourseDefinition {
  id: string;
  title: string;
  subtitle: string;
  durationDaysFree: number;
  totalDurationLabel: string;
  level: string;
  modules: CourseModule[];
}

export const DEMO_COURSE: CourseDefinition = {
  id: 'curso-piloto-cuencas-v1',
  title: 'Lectura viva de tu cuenca y veeduría comunitaria',
  subtitle:
    'Curso piloto de prueba para validar la experiencia de estudio, el reloj individual de 30 días, las misiones en territorio y la emisión de certificados.',
  durationDaysFree: 30,
  totalDurationLabel: '4 sesiones · 28 min en video',
  level: 'Abierto a juntas de acueductos, JAC y veedores',
  modules: [
    {
      id: 'mod-1',
      number: 'Módulo 01',
      title: 'La cuenca como unidad política y material',
      lessons: [
        {
          id: 'l-1-1',
          moduleId: 'mod-1',
          title: 'Por qué el agua no respeta linderos municipales',
          durationMin: 6,
          youtubeId: 'dQw4w9WgXcQ',
          objective:
            'Identificar tu subzona hidrográfica real y los municipios vecinos que comparten el mismo sistema vivo.',
          summary:
            'En esta sesión corta aterrizamos la diferencia entre ver el agua como un servicio municipal aislado y leerla como una red continua aguas arriba y aguas abajo.',
          missionTitle: 'Ubica tu subzona hidrográfica en el visor',
          missionPrompt:
            'Abre el visor principal de Somos Cuencas, busca tu municipio o vereda y escribe aquí el nombre exacto de tu subzona hidrográfica y dos municipios vecinos que compartan tu cuenca.',
          missionToolUrl: '/',
          missionToolLabel: 'Abrir visor de cuencas',
          resources: [
            {
              label: 'Guía rápida: cómo leer divisorias de aguas (PDF ejemplo)',
              type: 'plantilla',
              url: '/manifiesto.html',
            },
          ],
        },
        {
          id: 'l-1-2',
          moduleId: 'mod-1',
          title: 'De la fuente a la bocatoma: reconocer el recorrido',
          durationMin: 8,
          youtubeId: 'dQw4w9WgXcQ',
          objective:
            'Reconocer qué quebrada o río abastece tu vereda y qué presiones existen aguas arriba de la captación.',
          summary:
            'Recorremos cómo identificar nacimientos, rondas hídricas y puntos críticos donde el uso del suelo altera el caudal o la calidad del agua cruda.',
          missionTitle: 'Registra el nombre de tu cauce principal',
          missionPrompt:
            'Escribe el nombre de la quebrada o río que abastece tu acueducto o comunidad y menciona una actividad aguas arriba que merezca seguimiento comunitario.',
          missionToolUrl: '/amenazas-en-cuencas.html',
          missionToolLabel: 'Consultar mapa de amenazas',
          resources: [
            {
              label: 'Lista de chequeo para recorrido de bocatoma',
              type: 'plantilla',
              url: '/participa.html',
            },
          ],
        },
      ],
    },
    {
      id: 'mod-2',
      number: 'Módulo 02',
      title: 'Cartografía social y evidencia ciudadana',
      lessons: [
        {
          id: 'l-2-1',
          moduleId: 'mod-2',
          title: 'Cómo documentar un punto sin ponerse en riesgo',
          durationMin: 7,
          youtubeId: 'dQw4w9WgXcQ',
          objective:
            'Aplicar criterios de seguridad comunitaria, limpieza de metadatos EXIF y ubicación aproximada al mapear alertas.',
          summary:
            'Explicamos cuándo conviene usar un punto exacto (bocatomas, procesos de restauración) y cuándo activar el radio difuso de 400 metros para proteger a quien reporta.',
          missionTitle: 'Borrador de tu primer punto en Participa',
          missionPrompt:
            'Describe brevemente un sistema de cohabitación (baño seco, biofiltro, acueducto) o una alerta que podrías documentar en el módulo Participa.',
          missionToolUrl: '/participa.html',
          missionToolLabel: 'Ir al módulo Participa',
          resources: [
            {
              label: 'Protocolo básico de documentación en campo',
              type: 'lectura',
              url: '/participa.html',
            },
          ],
        },
        {
          id: 'l-2-2',
          moduleId: 'mod-2',
          title: 'Del dato local a la acción replicable',
          durationMin: 7,
          youtubeId: 'dQw4w9WgXcQ',
          objective:
            'Convertir tus hallazgos de campo en una pregunta verificable o una solicitud formal ante la autoridad competente.',
          summary:
            'Cerramos el recorrido conectando la cartografía social con herramientas concretas de veeduría ciudadana que puedan replicarse en cualquier municipio.',
          missionTitle: 'Tu compromiso de seguimiento en la cuenca',
          missionPrompt:
            'Anota un paso concreto que darás en los próximos 15 días con tu junta de acueducto, JAC o vecinos usando lo trabajado en este curso.',
          resources: [
            {
              label: 'Ensayos territoriales en Substack',
              type: 'lectura',
              url: 'https://somoscuencass.substack.com/',
            },
          ],
        },
      ],
    },
  ],
};

export function getAllLessons(course: CourseDefinition): Lesson[] {
  return course.modules.flatMap((m) => m.lessons);
}
