import type { TaskId } from '../types';

/**
 * Definición de las cinco tareas.
 *
 * - `internalTitle` es el nombre de trabajo del equipo y PUEDE revelar la solución:
 *   nunca se muestra al participante.
 * - `scenario` e `instruction` son lo único que ve el participante. Se redactan
 *   sin indicar dónde está la opción ni cómo resolver la tarea (ver tests/tasks.test.ts).
 * - Los tiempos objetivo/límite se conservan del instrumento HTML original.
 */
export interface TaskDefinition {
  id: TaskId;
  internalTitle: string;
  shortTitle: string;
  /** Mejora UX/UI evaluada (documento "5 Mejoras de Mercado Libre", auditoría heurística del 06/11/2026). */
  improvement: {
    number: number;
    finding: string;
    heuristic: string;
    title: string;
    severity: string;
    priority: 'Alta' | 'Media' | 'Baja';
    problem: string;
    proposal: string;
    /** Criterio de verificación propuesto en el documento. */
    verification: string;
  };
  scenario: string;
  instruction: string;
  successCriterion: string;
  /** Respuesta esperada, solo para el moderador. */
  answerKey: string;
  targetSeconds: number;
  limitSeconds: number;
  /** Pantalla con la que inicia la maqueta (para el protocolo). */
  startScreen: string;
  /** Qué detecta la maqueta automáticamente. */
  autoDetection: string;
  /** Condiciones especiales de aplicación. */
  conditions?: string;
  /** Pregunta que ve el participante al terminar (respuesta escrita). */
  answerPrompt?: string;
}

export const TASKS: TaskDefinition[] = [
  {
    id: 1,
    internalTitle: 'Encontrar el botón Devolver en Mis compras',
    shortTitle: 'Devolver una compra',
    improvement: {
      number: 1, finding: 'H-02', heuristic: '6. Reconocimiento antes que recuerdo', title: 'Botón “Devolver” visible en Mis compras',
      severity: '3 (Grave)', priority: 'Alta',
      problem: 'En Mis compras, las compras entregadas no muestran la opción de devolver; el único botón visible es “Volver a comprar”, y el usuario debe entrar al detalle o a la ayuda para encontrarla.',
      proposal: 'Botón “Devolver” junto a cada compra que aún puede devolverse, con el plazo restante; desactivado y con una explicación cuando el plazo venció.',
      verification: 'Desde Mis compras, la solicitud de devolución se inicia en máximo dos clics.',
    },
    scenario:
      'Compraste unos audífonos JBL Tune 520BT. Ya los recibiste, pero no son lo que esperabas y quieres regresarlos.',
    instruction:
      'Inicia la devolución de los audífonos JBL Tune 520BT y di en voz alta hasta qué fecha puedes devolverlos.',
    successCriterion:
      'Inicia la devolución de la compra correcta (JBL Tune 520BT) en máximo dos clics e indica la fecha límite, sin ayuda.',
    answerKey: 'Botón “Devolver” de la compra JBL Tune 520BT. Fecha límite: 30 de noviembre.',
    targetSeconds: 60,
    limitSeconds: 120,
    startScreen: 'Mis compras (lista de 4 compras ficticias entregadas).',
    answerPrompt: '¿Hasta qué fecha puedes devolverlos?',
    autoDetection:
      'Objetivo: clic en “Devolver” de JBL Tune 520BT. Errores sugeridos: “Devolver” de otra compra, “Volver a comprar” de JBL Tune 520BT.',
  },
  {
    id: 2,
    internalTitle: 'Identificar el precio total de los audífonos JBL Tune 520BT',
    shortTitle: 'Precio total',
    improvement: {
      number: 2, finding: 'H-05', heuristic: '2. Correspondencia entre el sistema y el mundo real', title: 'Precio total como dato principal',
      severity: '2 (Menor)', priority: 'Media',
      problem: 'En la ficha aparecen juntos el precio tachado, el precio actual, el porcentaje de descuento, las mensualidades e “IVA incluido”; el total con envío solo se confirma en el carrito o en el pago.',
      proposal: 'Mostrar como dato principal “Total: $X (envío incluido / no incluido)”, llevar descuentos y mensualidades a un nivel secundario e indicar el costo real del envío.',
      verification: 'El total visto en la ficha coincide con el total en la pantalla de método de pago.',
    },
    scenario: 'Quieres comprar los audífonos JBL Tune 520BT y necesitas saber cuánto vas a pagar en realidad.',
    instruction: 'Indica cuánto pagarías por estos audífonos si los compraras hoy y si ese monto incluye el envío.',
    successCriterion:
      'Indica $439 con envío incluido, sin confundirlo con el precio anterior ($799) ni con las mensualidades ($26.53).',
    answerKey: 'Total: $439, envío incluido (envío gratis).',
    targetSeconds: 45,
    limitSeconds: 90,
    startScreen: 'Ficha de producto de los audífonos JBL Tune 520BT.',
    answerPrompt: '¿Cuánto pagarías en total? ¿Ese monto incluye el envío?',
    autoDetection:
      'La respuesta escrita del participante se muestra al moderador para calificarla. Registra si abre la pantalla de pago simulada.',
  },
  {
    id: 3,
    internalTitle: 'Distinguir los resultados patrocinados',
    shortTitle: 'Resultados patrocinados',
    improvement: {
      number: 3, finding: 'H-01', heuristic: '4. Consistencia y estándares', title: 'Distinguir claramente los resultados patrocinados',
      severity: '2 (Menor)', priority: 'Media',
      problem: 'Las publicaciones pagadas tienen el mismo formato que los demás resultados; solo las distingue una etiqueta pequeña, fácil de pasar por alto.',
      proposal: 'Dar a los patrocinados un fondo o borde distinto y una etiqueta “Patrocinado” más grande y contrastada arriba de la tarjeta, con el mismo tratamiento en todo el sitio.',
      verification: 'Cualquier evaluador identifica todos los resultados patrocinados de la primera página sin ayuda.',
    },
    scenario:
      'Buscaste audífonos Bluetooth y quieres elegir según la relevancia y las opiniones, no según quién pagó por aparecer.',
    instruction: 'Indica cuáles productos de esta primera página aparecen porque son anuncios pagados.',
    successCriterion: 'Identifica los 4 resultados pagados de la primera página, sin señalar ninguno que no lo sea y sin ayuda.',
    answerKey:
      'Patrocinados (4): Audífonos JBL Tune 520BT, Sony WH-CH520, Xiaomi Redmi Buds 5 y Samsung Galaxy Buds FE (7.º resultado).',
    targetSeconds: 30,
    limitSeconds: 60,
    startScreen: 'Resultados de búsqueda “audífonos bluetooth” (vista de cuadrícula, 12 resultados).',
    answerPrompt: '¿Cuáles productos aparecen porque son anuncios pagados?',
    autoDetection: 'Registra búsquedas, filtros y productos abiertos. La respuesta escrita se muestra al moderador.',
  },
  {
    id: 4,
    internalTitle: 'Consultar información de compra y verificar su legibilidad',
    shortTitle: 'Información de compra',
    improvement: {
      number: 4, finding: 'H-04', heuristic: '8. Diseño estético y minimalista', title: 'Mejor legibilidad del texto secundario en la ficha',
      severity: '2 (Menor)', priority: 'Media',
      problem: 'Datos que influyen en la compra aparecen en gris #737373 sobre blanco (contraste 4.74:1, apenas sobre el mínimo WCAG) y “IVA incluido” mide 12 px.',
      proposal: 'Oscurecer el texto secundario a #595959 (≈ 7:1), usar un mínimo de 14 px en la información de compra y agrupar vendedor, envío y devolución en un bloque con título.',
      verification: 'Todo el texto de la ficha mide al menos 7:1 y ningún texto de compra mide menos de 14 px.',
    },
    scenario: 'Antes de comprar los audífonos JBL Tune 520BT quieres conocer las condiciones de venta.',
    instruction: 'Indica quién vende el producto, cuánto cuesta el envío y cuántos días tienes para devolverlo.',
    successCriterion:
      'Identifica los tres datos con el navegador al 100 % de zoom, sin ampliar el texto ni acercarse a la pantalla, y sin ayuda.',
    answerKey: 'Vendedor: Mercado Libre (vendedor oficial). Envío: gratis (llega entre el 23 y 25 de nov.). Devolución: gratis, 30 días desde que lo recibes.',
    targetSeconds: 45,
    limitSeconds: 90,
    startScreen: 'Ficha de producto de los audífonos JBL Tune 520BT.',
    answerPrompt: '¿Quién vende el producto, cuánto cuesta el envío y cuántos días tienes para devolverlo?',
    autoDetection:
      'Detecta cambios de zoom del navegador o del sistema durante la tarea (Ctrl + rueda, Ctrl + / -, pellizco en móvil).',
    conditions: 'El navegador debe estar al 100 % de zoom al iniciar. Verificar antes de abrir la maqueta.',
  },
  {
    id: 5,
    internalTitle: 'Gestionar los avisos de ubicación y cookies',
    shortTitle: 'Avisos de cookies y ubicación',
    improvement: {
      number: 5, finding: 'H-03', heuristic: '3. Control y libertad del usuario', title: 'Avisos que no bloqueen el contenido',
      severity: '2 (Menor)', priority: 'Baja',
      problem: 'En la primera visita aparecen a la vez el aviso de ubicación, que tapa los filtros, y la barra de cookies, que tapa parte de los resultados.',
      proposal: 'Un solo aviso a la vez (primero cookies), ubicación desde un espacio fijo del encabezado, opción “No volver a mostrar” y promociones en un espacio fijo.',
      verification: 'En la primera visita, ninguna ventana cubre los filtros ni los resultados.',
    },
    scenario:
      'Es tu primera visita a la tienda. Vives en Morelia, con código postal 58000, y buscas audífonos Bluetooth que no te cobren envío.',
    instruction:
      'Configura el envío a tu código postal y muestra solo los audífonos con envío gratis. Atiende los avisos que aparezcan como lo harías normalmente.',
    successCriterion:
      'Configura el CP 58000 y aplica el filtro de envío gratis; los avisos no le impiden usar filtros ni resultados.',
    answerKey: 'CP 58000 configurado + filtro “Envío gratis” activo. Se registra cómo respondió a cada aviso.',
    targetSeconds: 60,
    limitSeconds: 120,
    startScreen: 'Resultados de búsqueda “audífonos bluetooth” en primera visita (aviso de cookies y luego aviso de ubicación).',
    autoDetection:
      'Objetivo: CP 58000 + filtro de envío gratis. Registra la respuesta a cada aviso. Error sugerido: clic accidental en la promoción.',
    conditions: 'La maqueta siempre inicia como primera visita: los avisos reaparecen en cada sesión.',
  },
];

export function getTask(id: TaskId): TaskDefinition {
  const t = TASKS.find((x) => x.id === id);
  if (!t) throw new Error(`Tarea desconocida: ${id}`);
  return t;
}
