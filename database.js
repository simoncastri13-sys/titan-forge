(function (global) {
  'use strict';

  const CATEGORIES = [
    { id: 'todos', label: 'Todos' },
    { id: 'calistenia', label: 'Calistenia en Pieza' },
    { id: 'movilidad', label: 'Movilidad' },
    { id: 'pierna', label: 'Piernas y Cadera' },
    { id: 'espalda', label: 'Espalda' },
    { id: 'pecho', label: 'Pecho' },
    { id: 'brazos_hombros', label: 'Hombros y Brazos' },
    { id: 'abdomen', label: 'Abdomen' },
    { id: 'cardio', label: 'Cardio y Cuerda' },
    { id: 'estiramiento', label: 'Estiramiento' }
  ];

  // Catálogo completo mapeando los 48 archivos reales en ./assets/exercises/ (case-sensitive)
  const EXERCISES = [
    // 1. angeles-pared.jpg
    {
      id: 'mov_angeles_pared',
      name: 'Ángeles de espalda apoyado en la pared',
      category: 'movilidad',
      muscle: 'Hombros y postura erguida',
      equipment: 'Pared libre',
      mediaUrl: './assets/exercises/angeles-pared.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 40,
      defaultSets: 1,
      defaultReps: 8,
      restSeconds: 20,
      loadHint: 'Movimiento suave con tu propio cuerpo',
      cues: 'Apoya espalda y cabeza en la pared. Desliza los brazos hacia arriba despacio respirando profundo.',
      softAlternativeId: 'est_pecho_hombro'
    },
    // 2. caminadora-calentamiento.jpeg
    {
      id: 'cardio_caminadora_suave',
      name: 'Caminata suave de entrada en calor',
      category: 'movilidad',
      muscle: 'Corazón y articulaciones',
      equipment: 'Caminadora BH Fitness',
      mediaUrl: './assets/exercises/caminadora-calentamiento.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: true,
      isTreadmill: true,
      treadmillSegments: [
        { seconds: 60, level: 2, cue: 'Inicia en Nivel 2 con paso tranquilo y hombros sueltos.' },
        { seconds: 60, level: 3, cue: 'Sube a Nivel 3 acompañando con movimiento natural de brazos.' },
        { seconds: 60, level: 4, cue: 'Mantén Nivel 4 respirando por la nariz con postura alta.' },
        { seconds: 60, level: 2, cue: 'Nivel 2: baja las pulsaciones poco a poco antes de ir al piso.' }
      ],
      defaultSeconds: 240,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 25,
      loadHint: 'Programa P0-MANUAL en niveles enteros 2 a 4',
      cues: 'Camina erguido mirando al frente sin colgarte de los pasamanos.',
      softAlternativeId: 'mov_angeles_pared'
    },
    // 3. caminadora-hiit.mp4
    {
      id: 'cardio_caminadora_intervalos',
      name: 'Caminata activa por niveles en caminadora',
      category: 'cardio',
      muscle: 'Salud del corazón y energía diaria',
      equipment: 'Caminadora BH Fitness (P0-MANUAL)',
      mediaUrl: './assets/exercises/caminadora-hiit.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 6,
      isTimed: true,
      isTreadmill: true,
      treadmillSegments: [
        { seconds: 60, level: 3, cue: 'Nivel 3: toma ritmo cómodo y constante.' },
        { seconds: 60, level: 6, cue: 'Nivel 6: paso alegre activando bien las piernas.' },
        { seconds: 60, level: 4, cue: 'Nivel 4: recupera el aire sin detener la marcha.' },
        { seconds: 60, level: 7, cue: 'Nivel 7: marcha firme manteniendo el pecho amplio.' },
        { seconds: 60, level: 5, cue: 'Nivel 5: ritmo estable y respiración tranquila.' },
        { seconds: 60, level: 2, cue: 'Nivel 2: baja las pulsaciones poco a poco.' }
      ],
      treadmillSegmentsSoft: [
        { seconds: 60, level: 2, cue: 'Nivel 2: paso suave y seguro.' },
        { seconds: 60, level: 4, cue: 'Nivel 4: caminata constante sin prisa.' },
        { seconds: 60, level: 3, cue: 'Nivel 3: respira profundo por la nariz.' },
        { seconds: 60, level: 4, cue: 'Nivel 4: paso cómodo cuidando tu postura.' },
        { seconds: 60, level: 2, cue: 'Nivel 2: regreso gradual a la calma.' }
      ],
      defaultSeconds: 360,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 40,
      loadHint: 'Programa P0-MANUAL con niveles enteros de 0 a 14',
      cues: 'Sigue los avisos de voz 5 segundos antes de cada cambio de nivel entero.',
      softAlternativeId: 'cardio_caminadora_suave'
    },
    // 4. crunch-ab-perfect.jpeg
    {
      id: 'abd_encogimiento_asistido',
      name: 'Abdominales cómodos con soporte de espalda',
      category: 'abdomen',
      muscle: 'Abdomen firme cuidando el cuello',
      equipment: 'Asiento abdominal con soporte y colchoneta',
      mediaUrl: './assets/exercises/crunch-ab-perfect.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 0,
      isTimed: true,
      isDirectFixedTimed: true,
      isAbdomen: true,
      phase1Prescription: { sets: 2, seconds: 24, restSeconds: 35 },
      phase2Prescription: { sets: 3, seconds: 30, restSeconds: 35 },
      defaultSeconds: 24,
      defaultSets: 2,
      defaultReps: 10,
      restSeconds: 35,
      loadHint: 'Unas 10 a 12 repeticiones tranquilas sin exprimirte al final',
      cues: 'Bota el aire al subir con calma; el tiempo está medido justo para terminar sin forzar el estómago.',
      softAlternativeId: 'abd_plancha_colchoneta'
    },
    // 5. curl-femoral-maquina.jpg
    {
      id: 'pie_flexion_maquina',
      name: 'Flexión de pierna hacia atrás en máquina',
      category: 'pierna',
      muscle: 'Parte trasera del muslo',
      equipment: 'Estación inferior de máquina multifuerza',
      mediaUrl: './assets/exercises/curl-femoral-maquina.jpg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 45,
      loadHint: 'Placa ligera a moderada en máquina',
      cues: 'Lleva el talón hacia el glúteo con el tronco firme y baja controlando el peso.',
      softAlternativeId: 'pie_puente_gluteo'
    },
    // 6. curl-martillo-mancuernas.mp4
    {
      id: 'bra_flexion_martillo',
      name: 'Flexión de brazos con mancuernas en agarre neutro',
      category: 'brazos_hombros',
      muscle: 'Brazos y firmeza de antebrazos',
      equipment: 'Par de mancuernas',
      mediaUrl: './assets/exercises/curl-martillo-mancuernas.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 4,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 45,
      loadHint: 'Mancuernas cómodas de 3.6 a 8 kg',
      cues: 'Con las palmas mirándose entre sí, dobla los codos sin balancear la espalda.',
      softAlternativeId: 'bra_flexion_apoyado'
    },
    // 7. curl-predicador.jpeg
    {
      id: 'bra_flexion_apoyado',
      name: 'Flexión de brazos con codos apoyados en cojín',
      category: 'brazos_hombros',
      muscle: 'Frente de los brazos',
      equipment: 'Cojín de apoyo en máquina o mancuernas',
      mediaUrl: './assets/exercises/curl-predicador.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 45,
      loadHint: 'Carga suave para cuidar los codos',
      cues: 'Apoya bien la parte alta de los brazos, sube con calma y estira casi por completo al bajar.',
      softAlternativeId: 'bra_flexion_martillo'
    },
    // 8. descompresion-colgado-barra.jpg
    {
      id: 'des_colgado_suave',
      name: 'Alivio de espalda sujeto de la barra con pies apoyados',
      category: 'estiramiento',
      muscle: 'Descompresión de columna y hombros',
      equipment: 'Barra superior de estación con apoyo en peldaños',
      mediaUrl: './assets/exercises/descompresion-colgado-barra.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: true,
      defaultSeconds: 35,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 20,
      loadHint: 'Deja parte del peso en los pies para sentir alivio cómodo',
      cues: 'Sujeta la barra, apoya suavemente las puntas de los pies y deja que tu espalda se alargue respirando hondo.',
      softAlternativeId: 'est_postura_nino'
    },
    // 9. dominadas-negativas.mp4
    {
      id: 'esp_bajada_controlada_barra',
      name: 'Bajada lenta y controlada en barra de estación',
      category: 'espalda',
      muscle: 'Espalda alta, brazos y centro',
      equipment: 'Estación vertical con peldaños',
      mediaUrl: './assets/exercises/dominadas-negativas.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 5,
      restSeconds: 60,
      loadHint: 'Sube usando los escalones y baja despacio',
      cues: 'Ayúdate con los pies para subir y desciende contando lento con los hombros lejos de las orejas.',
      softAlternativeId: 'esp_jalon_abierto'
    },
    // 10. elevacion-rodillas-torre.jpg
    {
      id: 'abd_rodillas_estacion',
      name: 'Elevación suave de rodillas con espalda apoyada',
      category: 'abdomen',
      muscle: 'Abdomen bajo y cintura estable',
      equipment: 'Respaldo y apoyabrazos de estación',
      mediaUrl: './assets/exercises/elevacion-rodillas-torre.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 0,
      isTimed: true,
      isDirectFixedTimed: true,
      isAbdomen: true,
      phase1Prescription: { sets: 2, seconds: 24, restSeconds: 40 },
      phase2Prescription: { sets: 3, seconds: 30, restSeconds: 40 },
      defaultSeconds: 24,
      defaultSets: 2,
      defaultReps: 8,
      restSeconds: 40,
      loadHint: 'Peso propio con espalda apoyada y respiración fluida',
      cues: 'Apoya firme espalda y antebrazos; eleva las rodillas unas 8 a 10 veces sin apurarte hasta el aviso.',
      softAlternativeId: 'abd_encogimiento_asistido'
    },
    // 11. elevaciones-laterales.mp4
    {
      id: 'hom_elevacion_lateral',
      name: 'Elevación lateral de brazos con pesas ligeras',
      category: 'brazos_hombros',
      muscle: 'Costado de los hombros',
      equipment: 'Mancuernas ligeras de 3.6 kg',
      mediaUrl: './assets/exercises/elevaciones-laterales.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 4,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 45,
      loadHint: 'Pesas livianas para movimiento limpio',
      cues: 'Sube los brazos a los lados hasta la altura de los hombros con codos ligeramente doblados.',
      softAlternativeId: 'mov_angeles_pared'
    },
    // 12. estiramiento-biceps.jpeg
    {
      id: 'est_frente_brazo',
      name: 'Estiramiento amplio de brazos y pecho',
      category: 'estiramiento',
      muscle: 'Frente de brazos y muñecas',
      equipment: 'Pared o poste de estación',
      mediaUrl: './assets/exercises/estiramiento-biceps.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 30,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Estiramiento suave sin dolor',
      cues: 'Extiende los brazos con suavidad abriendo el pecho y suelta el aire lento.',
      softAlternativeId: 'est_pecho_hombro'
    },
    // 13. estiramiento-cobra.jpeg
    {
      id: 'est_extension_suave',
      name: 'Estiramiento suave de abdomen boca abajo',
      category: 'estiramiento',
      muscle: 'Abdomen y apertura del pecho',
      equipment: 'Colchoneta gris',
      mediaUrl: './assets/exercises/estiramiento-cobra.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 35,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Apóyate sobre los antebrazos cómodamente',
      cues: 'Eleva suavemente el pecho apoyando antebrazos en la colchoneta con los hombros abajo.',
      softAlternativeId: 'est_postura_nino'
    },
    // 14. estiramiento-cuadriceps.jpeg
    {
      id: 'est_muslo_frontal',
      name: 'Estiramiento de muslo de pie con mano en apoyo',
      category: 'estiramiento',
      muscle: 'Parte frontal del muslo',
      equipment: 'Apoyo seguro en estación o pared',
      mediaUrl: './assets/exercises/estiramiento-cuadriceps.jpeg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 25,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Sujétate siempre para mantener equilibrio',
      cues: 'Sostén tu pie atrás manteniendo las dos rodillas juntas y la espalda derecha.',
      softAlternativeId: 'est_piernas_pared'
    },
    // 15. estiramiento-cuello.jpg
    {
      id: 'est_cuello',
      name: 'Estiramiento lateral suave de cuello y hombros',
      category: 'estiramiento',
      muscle: 'Cuello y alivio de tensión diaria',
      equipment: 'De pie o sentado cómodo',
      mediaUrl: './assets/exercises/estiramiento-cuello.jpg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 25,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Sin jalar fuerte la cabeza',
      cues: 'Inclina la oreja hacia el hombro dejando caer el brazo contrario bien relajado.',
      softAlternativeId: 'est_postura_nino'
    },
    // 16. estiramiento-cuello-chin-tuck.jpeg
    {
      id: 'mov_cuello_alineado',
      name: 'Alineación suave de cuello y postura alta',
      category: 'movilidad',
      muscle: 'Cuello profundo y nuca',
      equipment: 'De pie o frente a pared',
      mediaUrl: './assets/exercises/estiramiento-cuello-chin-tuck.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 35,
      defaultSets: 1,
      defaultReps: 8,
      restSeconds: 15,
      loadHint: 'Movimiento corto y gentil',
      cues: 'Lleva suavemente la barbilla hacia atrás alargando la nuca durante 3 segundos y relaja.',
      softAlternativeId: 'est_cuello'
    },
    // 17. estiramiento-espalda-psoas.jpeg
    {
      id: 'est_cadera_adelante',
      name: 'Estiramiento de cadera con rodilla en colchoneta',
      category: 'estiramiento',
      muscle: 'Cadera frontal y descanso lumbar',
      equipment: 'Colchoneta gris',
      mediaUrl: './assets/exercises/estiramiento-espalda-psoas.jpeg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 30,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Coloca la rodilla sobre la colchoneta acolchada',
      cues: 'Adelanta suavemente la pelvis con el tronco erguido sintiendo alivio al frente de la cadera.',
      softAlternativeId: 'est_gluteo_acostado'
    },
    // 18. estiramiento-gluteo-piriforme.jpeg
    {
      id: 'est_gluteo_acostado',
      name: 'Estiramiento de glúteo y cadera boca arriba',
      category: 'estiramiento',
      muscle: 'Glúteos y espalda baja',
      equipment: 'Colchoneta gris',
      mediaUrl: './assets/exercises/estiramiento-gluteo-piriforme.jpeg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 30,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Cabeza descansando sobre la colchoneta',
      cues: 'Cruza un tobillo sobre la rodilla opuesta y acerca el muslo con suavidad mientras exhalas.',
      softAlternativeId: 'est_piernas_pared'
    },
    // 19. estiramiento-isquiotibiales.jpg
    {
      id: 'est_muslo_trasero',
      name: 'Estiramiento suave de la parte trasera de la pierna',
      category: 'estiramiento',
      muscle: 'Parte posterior del muslo',
      equipment: 'Colchoneta o silla firme',
      mediaUrl: './assets/exercises/estiramiento-isquiotibiales.jpg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 30,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Mantén la espalda alargada sin forzar',
      cues: 'Extiende una pierna al frente e inclina un poco el pecho hacia adelante respirando calmado.',
      softAlternativeId: 'est_piernas_pared'
    },
    // 20. estiramiento-pantorrillas.jpeg
    {
      id: 'est_pantorrillas',
      name: 'Estiramiento de pantorrillas y tobillos en pared',
      category: 'estiramiento',
      muscle: 'Pantorrillas y descanso de pies',
      equipment: 'Pared o columna de estación',
      mediaUrl: './assets/exercises/estiramiento-pantorrillas.jpeg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 25,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Talón trasero pegado al piso',
      cues: 'Apoya las manos al frente, da un paso atrás y mantén el talón en el suelo sintiendo alivio en la pantorrilla.',
      softAlternativeId: 'est_piernas_pared'
    },
    // 21. estiramiento-pecho-hombro.jpeg
    {
      id: 'est_pecho_hombro',
      name: 'Apertura de pecho apoyando el brazo en marco',
      category: 'estiramiento',
      muscle: 'Pecho y hombros abiertos',
      equipment: 'Columna de estación o pared',
      mediaUrl: './assets/exercises/estiramiento-pecho-hombro.jpeg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 25,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Giro muy suave del tronco',
      cues: 'Apoya el antebrazo en la estructura y abre el pecho despacio respirando amplio.',
      softAlternativeId: 'est_postura_nino'
    },
    // 22. estiramiento-triceps-hombro.jpeg
    {
      id: 'est_brazo_hombro',
      name: 'Estiramiento suave de brazo y hombro',
      category: 'estiramiento',
      muscle: 'Parte trasera del brazo y hombro',
      equipment: 'De pie o sentado',
      mediaUrl: './assets/exercises/estiramiento-triceps-hombro.jpeg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 25,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Mantén el cuello libre y recto',
      cues: 'Lleva tu mano detrás del hombro y acompaña el codo con suavidad.',
      softAlternativeId: 'est_pecho_hombro'
    },
    // 23. extension-cuadriceps.jpeg
    {
      id: 'pie_extension_maquina',
      name: 'Extensión de piernas sentado en máquina',
      category: 'pierna',
      muscle: 'Frente de los muslos y firmeza de rodilla',
      equipment: 'Estación de piernas en máquina multifuerza',
      mediaUrl: './assets/exercises/extension-cuadriceps.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 50,
      loadHint: 'Placa cómoda que permita estirar completo',
      cues: 'Extiende las piernas hacia arriba sosteniendo 1 segundo y baja sin soltar el peso de golpe.',
      softAlternativeId: 'pie_sentadilla_silla'
    },
    // 24. extension-triceps-polea.mp4
    {
      id: 'bra_extension_polea',
      name: 'Empuje hacia abajo en polea alta para brazos',
      category: 'brazos_hombros',
      muscle: 'Parte trasera de los brazos',
      equipment: 'Polea alta de máquina multifuerza',
      mediaUrl: './assets/exercises/extension-triceps-polea.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 45,
      loadHint: 'Placa ligera a media con codos pegados al cuerpo',
      cues: 'Mantén los codos fijos a los costados y estira los brazos por completo hacia abajo.',
      softAlternativeId: 'bra_extension_suelo'
    },
    // 25. face-pull-polea-alta.jpeg
    {
      id: 'hom_jalon_rostro',
      name: 'Tracción alta hacia la frente para buena postura',
      category: 'brazos_hombros',
      muscle: 'Hombros posteriores y espalda alta',
      equipment: 'Polea alta de máquina multifuerza',
      mediaUrl: './assets/exercises/face-pull-polea-alta.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 45,
      loadHint: 'Placa liviana priorizando juntar omóplatos',
      cues: 'Lleva el agarre hacia la frente separando los codos y abriendo el pecho.',
      softAlternativeId: 'mov_angeles_pared'
    },
    // 26. Fondos-torre.jpg
    {
      id: 'pec_apoyo_paralelas',
      name: 'Empuje en barras paralelas con apoyo de pies',
      category: 'pecho',
      muscle: 'Pecho, hombros y brazos firmes',
      equipment: 'Barras paralelas de estación con peldaños',
      mediaUrl: './assets/exercises/Fondos-torre.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 8,
      restSeconds: 60,
      loadHint: 'Apoya las puntas de los pies en el peldaño si necesitas ayuda',
      cues: 'Baja solo hasta donde tus hombros se sientan cómodos y empuja firme hacia arriba.',
      softAlternativeId: 'pec_empuje_sentado'
    },
    // 27. jalon-polea-alta-prono.mp4
    {
      id: 'esp_jalon_abierto',
      name: 'Jalón al pecho sentado en polea alta',
      category: 'espalda',
      muscle: 'Espalda amplia y postura derecha',
      equipment: 'Polea alta de máquina multifuerza',
      mediaUrl: './assets/exercises/jalon-polea-alta-prono.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 55,
      loadHint: 'Placa cómoda que puedas bajar al pecho sin balancearte',
      cues: 'Saca pecho, baja los hombros y lleva la barra hacia la parte alta del pecho con suavidad.',
      softAlternativeId: 'esp_remo_sentado'
    },
    // 28. jalon-polea-alta-supino.mp4
    {
      id: 'esp_jalon_cerrado',
      name: 'Jalón al pecho con palmas mirando hacia ti',
      category: 'espalda',
      muscle: 'Espalda media y frente de los brazos',
      equipment: 'Polea alta de máquina multifuerza',
      mediaUrl: './assets/exercises/jalon-polea-alta-supino.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 55,
      loadHint: 'Agarre al ancho de tus hombros',
      cues: 'Baja los codos pegados al cuerpo hacia las costillas y regresa estirando los brazos con calma.',
      softAlternativeId: 'esp_remo_sentado'
    },
    // 29. mariposa-pec-deck.jpeg
    {
      id: 'pec_mariposa_sentado',
      name: 'Cierre de brazos sentado en máquina de pecho',
      category: 'pecho',
      muscle: 'Pecho tonificado',
      equipment: 'Brazos laterales de máquina multifuerza',
      mediaUrl: './assets/exercises/mariposa-pec-deck.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 50,
      loadHint: 'Placa suave a moderada',
      cues: 'Con la espalda bien apoyada, junta los brazos al centro como dando un abrazo amplio.',
      softAlternativeId: 'pec_empuje_suelo'
    },
    // 30. movilidad-gato-vaca.jpeg
    {
      id: 'mov_gato_vaca',
      name: 'Movilidad suave de columna sobre colchoneta',
      category: 'movilidad',
      muscle: 'Espalda flexible y cintura libre',
      equipment: 'Colchoneta gris',
      mediaUrl: './assets/exercises/movilidad-gato-vaca.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 45,
      defaultSets: 1,
      defaultReps: 8,
      restSeconds: 20,
      loadHint: 'Sobre manos y rodillas a tu propio ritmo',
      cues: 'Bota el aire redondeando suave la espalda hacia arriba y toma aire abriendo el pecho al frente.',
      softAlternativeId: 'est_postura_nino'
    },
    // 31. pajaros-posteriores.mp4
    {
      id: 'hom_apertura_posterior',
      name: 'Aperturas suaves inclinado para espalda alta',
      category: 'brazos_hombros',
      muscle: 'Hombros posteriores y cuello descansado',
      equipment: 'Mancuernas ligeras de 3.6 kg',
      mediaUrl: './assets/exercises/pajaros-posteriores.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 4,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 45,
      loadHint: 'Pesas livianas de 3.6 kg',
      cues: 'Inclina un poco el tronco con espalda recta y abre los brazos a los lados juntando omóplatos.',
      softAlternativeId: 'hom_jalon_rostro'
    },
    // 32. peso-muerto-rumano.mp4
    {
      id: 'pie_bisagra_cadera',
      name: 'Inclinación de cadera con pesas rozando los muslos',
      category: 'pierna',
      muscle: 'Parte trasera de piernas y glúteos',
      equipment: 'Barra o par de mancuernas',
      mediaUrl: './assets/exercises/peso-muerto-rumano.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 60,
      loadHint: 'Mancuernas de 6 a 10 kg o barra cómoda',
      cues: 'Lleva la cadera hacia atrás con rodillas semidobladas y espalda derechita hasta mitad de espinilla.',
      softAlternativeId: 'pie_puente_gluteo'
    },
    // 33. piernas-en-pared.jpg
    {
      id: 'est_piernas_pared',
      name: 'Descanso reparador con piernas elevadas en la pared',
      category: 'estiramiento',
      muscle: 'Circulación de piernas y calma profunda',
      equipment: 'Colchoneta gris junto a la pared',
      mediaUrl: './assets/exercises/piernas-en-pared.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: true,
      defaultSeconds: 60,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Cierre relajante para salir renovado',
      cues: 'Recuéstate cómodo, apoya las piernas en la pared, suelta los hombros y respira lento.',
      softAlternativeId: 'est_postura_nino'
    },
    // 34. plancha-abdomen-mat.jpeg
    {
      id: 'abd_plancha_colchoneta',
      name: 'Plancha estable sobre antebrazos en colchoneta',
      category: 'abdomen',
      muscle: 'Centro del cuerpo y protección lumbar',
      equipment: 'Colchoneta gris',
      mediaUrl: './assets/exercises/plancha-abdomen-mat.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 0,
      isTimed: true,
      isDirectFixedTimed: true,
      isAbdomen: true,
      phase1Prescription: { sets: 2, seconds: 23, restSeconds: 35 },
      phase2Prescription: { sets: 3, seconds: 30, restSeconds: 35 },
      defaultSeconds: 23,
      defaultSets: 2,
      defaultReps: 1,
      restSeconds: 35,
      loadHint: 'Puedes apoyar rodillas si deseas hacerlo más suave',
      cues: 'Apoya antebrazos, mantén el cuerpo alineado y respira constante sin apretar el estómago en exceso.',
      softAlternativeId: 'abd_encogimiento_asistido'
    },
    // 35. postura-nino.jpg
    {
      id: 'est_postura_nino',
      name: 'Descanso profundo de espalda sobre colchoneta',
      category: 'estiramiento',
      muscle: 'Alivio lumbar, cadera y hombros',
      equipment: 'Colchoneta gris',
      mediaUrl: './assets/exercises/postura-nino.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 4,
      isTimed: true,
      defaultSeconds: 45,
      defaultSets: 1,
      defaultReps: 1,
      restSeconds: 15,
      loadHint: 'Postura de descanso total',
      cues: 'Lleva la cadera hacia los talones, alarga los brazos al frente en la colchoneta y suelta toda tensión.',
      softAlternativeId: 'est_piernas_pared'
    },
    // 36. press-arnold-kettlebell.jpeg
    {
      id: 'hom_giro_pesa_rusa',
      name: 'Empuje suave de hombro con pesa de asa',
      category: 'brazos_hombros',
      muscle: 'Hombros fuertes y estables',
      equipment: 'Pesa rusa de 6 kg o mancuerna',
      mediaUrl: './assets/exercises/press-arnold-kettlebell.jpeg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 4,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 50,
      loadHint: 'Pesa de 6 kg o mancuerna ligera',
      cues: 'Con el abdomen firme, empuja la pesa hacia el techo de forma fluida y baja a la altura del hombro.',
      softAlternativeId: 'hom_elevacion_lateral'
    },
    // 37. press-frances-suelo.jpeg
    {
      id: 'bra_extension_suelo',
      name: 'Extensión de brazos acostado en colchoneta',
      category: 'brazos_hombros',
      muscle: 'Parte trasera de los brazos',
      equipment: 'Mancuernas ligeras y colchoneta gris',
      mediaUrl: './assets/exercises/press-frances-suelo.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 4,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 45,
      loadHint: 'Mancuernas de 3.6 a 6 kg',
      cues: 'Acostado boca arriba, dobla solo los codos bajando las pesas al lado de la cabeza y extiende arriba.',
      softAlternativeId: 'bra_extension_polea'
    },
    // 38. press-hombro-sentado-suelo.jpeg
    {
      id: 'hom_empuje_vertical',
      name: 'Empuje de hombros sentado con mancuernas',
      category: 'brazos_hombros',
      muscle: 'Hombros y brazos',
      equipment: 'Par de mancuernas y asiento o colchoneta',
      mediaUrl: './assets/exercises/press-hombro-sentado-suelo.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 4,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 55,
      loadHint: 'Mancuernas cómodas de 3.6 a 8 kg',
      cues: 'Sentado erguido, sube las mancuernas por encima de la cabeza sin arquear la cintura.',
      softAlternativeId: 'hom_elevacion_lateral'
    },
    // 39. press-pecho-sentado.jpeg
    {
      id: 'pec_empuje_sentado',
      name: 'Empuje de pecho sentado en máquina',
      category: 'pecho',
      muscle: 'Pecho, frente de hombros y brazos',
      equipment: 'Estación de empuje en máquina multifuerza',
      mediaUrl: './assets/exercises/press-pecho-sentado.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 55,
      loadHint: 'Placa moderada con hombros pegados al respaldo',
      cues: 'Apoya bien la espalda en el respaldo, empuja al frente exhalando y vuelve despacio.',
      softAlternativeId: 'pec_mariposa_sentado'
    },
    // 40. press-suelo-mancuernas-barra.jpeg
    {
      id: 'pec_empuje_suelo',
      name: 'Empuje de pecho acostado en colchoneta',
      category: 'pecho',
      muscle: 'Pecho firme cuidando los hombros',
      equipment: 'Mancuernas o barra sobre colchoneta gris',
      mediaUrl: './assets/exercises/press-suelo-mancuernas-barra.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 55,
      loadHint: 'El suelo protege tus hombros dándote un tope seguro',
      cues: 'Baja hasta que tus codos toquen suavemente la colchoneta y empuja hacia arriba.',
      softAlternativeId: 'pec_mariposa_sentado'
    },
    // 41. puente-gluteo-hip-thrust.mp4
    {
      id: 'pie_puente_gluteo',
      name: 'Elevación de cadera boca arriba en colchoneta',
      category: 'pierna',
      muscle: 'Glúteos fuertes y soporte de cintura',
      equipment: 'Colchoneta gris (con o sin pesa sobre cadera)',
      mediaUrl: './assets/exercises/puente-gluteo-hip-thrust.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 4,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 45,
      loadHint: 'Peso propio o una pesa cómoda sobre la cadera',
      cues: 'Empuja el piso con los talones, sube la cadera apretando glúteos 1 segundo arriba y baja suave.',
      softAlternativeId: 'pie_sentadilla_silla'
    },
    // 42. Pullover-polea-alta.jpeg
    {
      id: 'esp_pullover_polea',
      name: 'Bajada con brazos extendidos en polea alta',
      category: 'espalda',
      muscle: 'Costados de la espalda y postura',
      equipment: 'Polea alta de máquina multifuerza',
      mediaUrl: './assets/exercises/Pullover-polea-alta.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 50,
      loadHint: 'Placa ligera sintiendo el trabajo bajo las axilas',
      cues: 'De pie e inclinado levemente, lleva la barra desde arriba hasta tus muslos con brazos casi rectos.',
      softAlternativeId: 'esp_remo_sentado'
    },
    // 43. Remo-inclinado-torre.jpeg
    {
      id: 'esp_remo_inclinado_torre',
      name: 'Tracción de espalda inclinada sujetando la estación',
      category: 'espalda',
      muscle: 'Espalda media y brazos',
      equipment: 'Agarre de estación vertical con pies en el suelo',
      mediaUrl: './assets/exercises/Remo-inclinado-torre.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 50,
      loadHint: 'Acércate menos para hacerlo más suave o más para mayor reto',
      cues: 'Con los pies firmes en el piso, acerca tu pecho hacia las barras juntando los omóplatos.',
      softAlternativeId: 'esp_remo_sentado'
    },
    // 44. Remo-sentado-polea-baja.jpeg
    {
      id: 'esp_remo_sentado',
      name: 'Remo sentado en polea baja',
      category: 'espalda',
      muscle: 'Espalda firme y hombros atrás',
      equipment: 'Polea baja de máquina multifuerza',
      mediaUrl: './assets/exercises/Remo-sentado-polea-baja.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 55,
      loadHint: 'Placa cómoda manteniendo la columna alta',
      cues: 'Siéntate derecho, lleva el agarre hacia el abdomen juntando la espalda y estira controlado.',
      softAlternativeId: 'esp_pullover_polea'
    },
    // 45. Remo-unilateral-mancuerna.mp4
    {
      id: 'esp_remo_una_mano',
      name: 'Remo a una mano con apoyo firme',
      category: 'espalda',
      muscle: 'Espalda lateral y centro estable',
      equipment: 'Mancuerna y apoyo en estación',
      mediaUrl: './assets/exercises/Remo-unilateral-mancuerna.mp4',
      mediaType: 'video',
      unilateral: true,
      setupBuffer: 4,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 50,
      loadHint: 'Mancuerna de 6 a 10 kg apoyando la mano libre',
      cues: 'Apoya tu mano libre en la estación y lleva la pesa hacia el bolsillo de tu cadera sin girar el tronco.',
      softAlternativeId: 'esp_remo_sentado'
    },
    // 46. sentadilla-bulgara.jpeg
    {
      id: 'pie_sentadilla_unilateral',
      name: 'Sentadilla a una pierna con apoyo atrás',
      category: 'pierna',
      muscle: 'Piernas fuertes y estabilidad de cadera',
      equipment: 'Peldaño bajo de estación (con o sin mancuernas)',
      mediaUrl: './assets/exercises/sentadilla-bulgara.jpeg',
      mediaType: 'image',
      unilateral: true,
      setupBuffer: 6,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 8,
      restSeconds: 60,
      loadHint: 'Peso corporal o mancuernas ligeras',
      cues: 'Apoya el pie trasero en el soporte bajo y desciende despacio manteniendo la rodilla delantera estable.',
      softAlternativeId: 'pie_sentadilla_silla'
    },
    // 47. sentadilla-goblet.mp4
    {
      id: 'pie_sentadilla_copa',
      name: 'Sentadilla sosteniendo pesa pegada al pecho',
      category: 'pierna',
      muscle: 'Muslos, glúteos y abdomen',
      equipment: 'Mancuerna o pesa rusa de 6 a 10 kg',
      mediaUrl: './assets/exercises/sentadilla-goblet.mp4',
      mediaType: 'video',
      unilateral: false,
      setupBuffer: 4,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 10,
      restSeconds: 55,
      loadHint: 'Pesa de 6 a 10 kg abrazada frente al pecho',
      cues: 'Con los talones bien plantados, baja como sentándote en una silla manteniendo el pecho erguido.',
      softAlternativeId: 'pie_sentadilla_silla'
    },
    // 48. sentadilla-silla-suave.jpeg
    {
      id: 'pie_sentadilla_silla',
      name: 'Sentadilla segura tocando silla o asiento',
      category: 'pierna',
      muscle: 'Piernas y glúteos cuidando las rodillas',
      equipment: 'Asiento firme de máquina o silla',
      mediaUrl: './assets/exercises/sentadilla-silla-suave.jpeg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 4,
      isTimed: false,
      defaultSets: 3,
      defaultReps: 12,
      restSeconds: 45,
      loadHint: 'Con tu propio peso o una pesa liviana al pecho',
      cues: 'Siéntate suavemente hasta rozar el asiento y ponte de pie empujando el suelo con toda la planta.',
      softAlternativeId: 'pie_puente_gluteo'
    },
    // 49. flexiones-inclinadas.jpg (Calistenia en pieza)
    {
      id: 'cal_flexion_inclinada',
      name: 'Flexiones apoyado en cama o escritorio',
      category: 'calistenia',
      muscle: 'Pecho, brazos y centro firme',
      equipment: 'Solo tu cuerpo (borde de cama o escritorio)',
      mediaUrl: './assets/exercises/flexiones-inclinadas.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 3,
      isTimed: true,
      defaultSets: 1,
      defaultSeconds: 25,
      restSeconds: 15,
      loadHint: 'Ritmo cómodo sin llegar al agotamiento',
      cues: 'Apoya las manos firmes en el borde del escritorio o cama, cuerpo recto y baja controlado sin forzar hombros.',
      softAlternativeId: 'mov_angeles_pared'
    },
    // 50. flexiones-suelo.jpg (Calistenia en pieza)
    {
      id: 'cal_flexion_suelo',
      name: 'Flexiones clásicas en el suelo',
      category: 'calistenia',
      muscle: 'Pecho, hombros, tríceps y abdomen',
      equipment: 'Solo tu cuerpo',
      mediaUrl: './assets/exercises/flexiones-suelo.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 3,
      isTimed: true,
      defaultSets: 1,
      defaultSeconds: 30,
      restSeconds: 15,
      loadHint: 'Deja 3 repeticiones de margen (puedes apoyar rodillas)',
      cues: 'Manos bajo los hombros, abdomen firme como una tabla y codos ligeramente hacia atrás al bajar.',
      softAlternativeId: 'cal_flexion_inclinada'
    },
    // 51. sentadilla-aire.jpg (Calistenia en pieza)
    {
      id: 'cal_sentadilla_aire',
      name: 'Sentadillas libres con tu propio peso',
      category: 'calistenia',
      muscle: 'Piernas, glúteos y circulación activa',
      equipment: 'Solo tu cuerpo',
      mediaUrl: './assets/exercises/sentadilla-aire.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 3,
      isTimed: true,
      defaultSets: 1,
      defaultSeconds: 30,
      restSeconds: 15,
      loadHint: 'Fluido y constante, sin rebotar',
      cues: 'Pies al ancho de hombros, lleva la cadera atrás y abajo con el pecho erguido y brazos al frente.',
      softAlternativeId: 'pie_sentadilla_silla'
    },
    // 52. zancadas-aire.jpg (Calistenia en pieza)
    {
      id: 'cal_zancadas_aire',
      name: 'Zancadas alternas en el puesto',
      category: 'calistenia',
      muscle: 'Piernas, glúteos y equilibrio',
      equipment: 'Solo tu cuerpo',
      mediaUrl: './assets/exercises/zancadas-aire.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 3,
      isTimed: true,
      defaultSets: 1,
      defaultSeconds: 30,
      restSeconds: 15,
      loadHint: 'Alterna una pierna y luego la otra sin prisa',
      cues: 'Da un paso cómodo al frente, flexiona ambas rodillas manteniendo el tronco derecho y vuelve al centro.',
      softAlternativeId: 'cal_sentadilla_aire'
    },
    // 53. marcha-rodillas.jpg (Calistenia en pieza)
    {
      id: 'cal_marcha_rodillas',
      name: 'Marcha ágil subiendo rodillas',
      category: 'calistenia',
      muscle: 'Activación cardíaca sin impacto',
      equipment: 'Solo tu cuerpo',
      mediaUrl: './assets/exercises/marcha-rodillas.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 2,
      isTimed: true,
      defaultSets: 1,
      defaultSeconds: 30,
      restSeconds: 15,
      loadHint: 'Paso vivo sin saltar, ideal en la pieza',
      cues: 'Eleva una rodilla y luego la otra a buen ritmo acompañando con el braceo natural y respirando fluido.',
      softAlternativeId: 'mov_gato_vaca'
    },
    // 54. jumping-jacks.jpg (Calistenia en pieza)
    {
      id: 'cal_jumping_jacks',
      name: 'Saltos de tijera abriendo brazos',
      category: 'calistenia',
      muscle: 'Cardio rápido y energía total',
      equipment: 'Solo tu cuerpo',
      mediaUrl: './assets/exercises/jumping-jacks.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 2,
      isTimed: true,
      defaultSets: 1,
      defaultSeconds: 30,
      restSeconds: 15,
      loadHint: 'Aterriza suave sobre la punta de los pies',
      cues: 'Abre piernas y sube brazos al mismo tiempo con caída suave; si no quieres hacer ruido, hazlo dando pasos laterales.',
      softAlternativeId: 'cal_marcha_rodillas'
    },
    // 55. escaladores-suelo.jpg (Calistenia en pieza)
    {
      id: 'cal_escaladores',
      name: 'Escaladores controlados en el suelo',
      category: 'calistenia',
      muscle: 'Abdomen, hombros y gasto calórico',
      equipment: 'Solo tu cuerpo',
      mediaUrl: './assets/exercises/escaladores-suelo.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 3,
      isTimed: true,
      defaultSets: 1,
      defaultSeconds: 28,
      restSeconds: 15,
      loadHint: 'Ritmo controlado manteniendo la cadera estable',
      cues: 'En posición de plancha alta con manos firmes, lleva una rodilla al pecho y alterna sin subir demasiado la cadera.',
      softAlternativeId: 'abd_plancha_colchoneta'
    },
    // 56. cuerda-saltar.jpg (Cuerda para saltar: Calentamiento y Cardio)
    {
      id: 'cardio_cuerda_saltar',
      name: 'Saltos suaves con cuerda',
      category: 'cardio',
      muscle: 'Entrada en calor, corazón y agilidad',
      equipment: 'Cuerda para saltar con mangos de espuma',
      media: './assets/exercises/cuerda-saltar.jpg',
      mediaUrl: './assets/exercises/cuerda-saltar.jpg',
      mediaType: 'image',
      unilateral: false,
      setupBuffer: 0,
      isTimed: true,
      isDirectFixedTimed: true,
      isJumpRope: true,
      phase1Prescription: { sets: 1, seconds: 48, restSeconds: 25 },
      phase2Prescription: { sets: 2, seconds: 52, restSeconds: 25 },
      defaultSets: 1,
      defaultSeconds: 48,
      defaultReps: 100,
      restSeconds: 25,
      loadHint: 'Unos 100 saltos suaves (~45 a 50 s) aterrizando en la punta de los pies',
      cues: 'Codos cerca de las costillas, gira la cuerda con las muñecas y haz rebotes bajitos buscando unos 100 saltos fluidos.',
      softAlternativeId: 'cal_marcha_rodillas'
    }
  ];

  const EXERCISES_BY_ID = {};
  EXERCISES.forEach(function (ex) {
    EXERCISES_BY_ID[ex.id] = ex;
  });

  // Cola circular de 3 sesiones Full-Body: next = (last + 1) % 3
  // Con variantes A y B que rotan automáticamente cada 16 sesiones (~4 semanas)
  const WORKOUT_QUEUE = [
    {
      index: 0,
      badge: 'Sesión 1 de tu ciclo',
      title: 'Cuerpo Completo: Empuje, Piernas y Postura',
      durationLabel: '45 a 55 min • Manos libres',
      muscles: ['Piernas', 'Pecho', 'Espalda', 'Hombros', 'Abdomen'],
      warmup: ['cardio_cuerda_saltar', 'cal_sentadilla_aire', 'mov_cuello_alineado', 'mov_angeles_pared'],
      warmupSoft: ['cal_marcha_rodillas', 'cal_sentadilla_aire', 'mov_cuello_alineado', 'mov_angeles_pared'],
      mobility: ['mov_cuello_alineado', 'mov_angeles_pared', 'mov_gato_vaca'],
      strengthVariants: [
        ['pie_sentadilla_copa', 'pec_empuje_sentado', 'esp_jalon_abierto', 'hom_empuje_vertical', 'abd_encogimiento_asistido'],
        ['pie_extension_maquina', 'pec_empuje_suelo', 'esp_jalon_cerrado', 'hom_giro_pesa_rusa', 'abd_plancha_colchoneta']
      ],
      strengthSoft: [
        'pie_sentadilla_silla',
        'pec_mariposa_sentado',
        'esp_remo_sentado',
        'hom_elevacion_lateral',
        'abd_encogimiento_asistido'
      ],
      shortStrength: ['pie_sentadilla_copa', 'pec_empuje_sentado', 'esp_jalon_abierto'],
      shortStrengthSoft: ['pie_sentadilla_silla', 'pec_empuje_sentado', 'esp_remo_sentado'],
      cardio: ['cardio_caminadora_intervalos'],
      cardioShort: ['cardio_caminadora_suave'],
      cooldown: [
        'des_colgado_suave',
        'est_pecho_hombro',
        'est_muslo_frontal',
        'est_postura_nino',
        'est_piernas_pared'
      ],
      cooldownShort: ['est_pecho_hombro', 'est_postura_nino', 'est_piernas_pared']
    },
    {
      index: 1,
      badge: 'Sesión 2 de tu ciclo',
      title: 'Cuerpo Completo: Espalda, Cadera y Brazos',
      durationLabel: '45 a 55 min • Manos libres',
      muscles: ['Cadera y Glúteos', 'Espalda', 'Brazos', 'Postura'],
      warmup: ['cardio_cuerda_saltar', 'cal_sentadilla_aire', 'mov_gato_vaca', 'mov_cuello_alineado'],
      warmupSoft: ['cal_marcha_rodillas', 'cal_sentadilla_aire', 'mov_gato_vaca', 'mov_cuello_alineado'],
      mobility: ['mov_gato_vaca', 'mov_cuello_alineado', 'mov_angeles_pared'],
      strengthVariants: [
        ['pie_bisagra_cadera', 'esp_remo_sentado', 'pec_mariposa_sentado', 'hom_jalon_rostro', 'bra_flexion_martillo', 'abd_plancha_colchoneta'],
        ['pie_flexion_maquina', 'esp_remo_una_mano', 'pec_apoyo_paralelas', 'hom_apertura_posterior', 'bra_flexion_apoyado', 'abd_rodillas_estacion']
      ],
      strengthSoft: [
        'pie_puente_gluteo',
        'esp_remo_sentado',
        'pec_mariposa_sentado',
        'hom_jalon_rostro',
        'bra_flexion_apoyado',
        'abd_encogimiento_asistido'
      ],
      shortStrength: ['pie_bisagra_cadera', 'esp_remo_sentado', 'pec_mariposa_sentado'],
      shortStrengthSoft: ['pie_puente_gluteo', 'esp_remo_sentado', 'pec_mariposa_sentado'],
      cardio: ['cardio_caminadora_intervalos'],
      cardioShort: ['cardio_caminadora_suave'],
      cooldown: [
        'est_cadera_adelante',
        'est_muslo_trasero',
        'est_frente_brazo',
        'est_cuello',
        'est_piernas_pared'
      ],
      cooldownShort: ['est_cadera_adelante', 'est_cuello', 'est_piernas_pared']
    },
    {
      index: 2,
      badge: 'Sesión 3 de tu ciclo',
      title: 'Cuerpo Completo: Vitalidad, Fuerza y Equilibrio',
      durationLabel: '45 a 55 min • Manos libres',
      muscles: ['Glúteos y Piernas', 'Espalda', 'Pecho', 'Hombros', 'Centro'],
      warmup: ['cardio_cuerda_saltar', 'cal_sentadilla_aire', 'mov_angeles_pared', 'mov_gato_vaca'],
      warmupSoft: ['cal_marcha_rodillas', 'cal_sentadilla_aire', 'mov_angeles_pared', 'mov_gato_vaca'],
      mobility: ['mov_angeles_pared', 'mov_gato_vaca', 'mov_cuello_alineado'],
      strengthVariants: [
        ['pie_sentadilla_unilateral', 'pie_puente_gluteo', 'esp_pullover_polea', 'pec_empuje_suelo', 'bra_extension_polea', 'abd_rodillas_estacion'],
        ['pie_sentadilla_copa', 'esp_bajada_controlada_barra', 'esp_remo_inclinado_torre', 'hom_elevacion_lateral', 'bra_extension_suelo', 'abd_encogimiento_asistido']
      ],
      strengthSoft: [
        'pie_sentadilla_silla',
        'pie_puente_gluteo',
        'esp_pullover_polea',
        'pec_empuje_suelo',
        'bra_extension_suelo',
        'abd_encogimiento_asistido'
      ],
      shortStrength: ['pie_puente_gluteo', 'esp_pullover_polea', 'pec_empuje_suelo'],
      shortStrengthSoft: ['pie_sentadilla_silla', 'pie_puente_gluteo', 'pec_empuje_suelo'],
      cardio: ['cardio_caminadora_intervalos'],
      cardioShort: ['cardio_caminadora_suave'],
      cooldown: [
        'est_gluteo_acostado',
        'est_pantorrillas',
        'est_brazo_hombro',
        'est_extension_suave',
        'est_postura_nino',
        'est_piernas_pared'
      ],
      cooldownShort: ['est_gluteo_acostado', 'est_postura_nino', 'est_piernas_pared']
    }
  ];

  const MICRO_COMEBACK_SESSION = {
    badge: 'Regreso amable • 5 minutos',
    title: 'Despertar Suave de Cuerpo y Espalda',
    durationLabel: '5 min • Sin prisa',
    muscles: ['Cuello', 'Espalda', 'Respiración', 'Piernas descansadas'],
    blocks: [
      {
        label: 'Movilidad suave',
        exerciseIds: ['mov_cuello_alineado', 'mov_gato_vaca', 'mov_angeles_pared']
      },
      {
        label: 'Alivio y calma final',
        exerciseIds: ['est_postura_nino', 'est_piernas_pared']
      }
    ]
  };

  const ALAYA_DEFAULT_PLAN = {
    desayuno:
      '1 Grasa · 4 Proteína suplementaria · 1 Carbohidrato · 1 Fruta · 1 Semilla',
    almuerzo:
      '1 Grasa · 1 Carbohidrato · 100 g de Verduras · 1 Semilla · 2 Carnes · 3 Nueces',
    cena:
      '1 Grasa · 2 Proteína suplementaria · 1 Carbohidrato · 1 Carne',
    note:
      'Plan por porciones de Alaya Nutrición. Las nueces y semillas pueden pasarse como snack de media tarde. Hidratación: 2 a 2.5 L de agua al día y bebidas sin azúcar.'
  };

  const ALAYA_GROUPS = [
    { id: 'todos', label: 'Todos (9 grupos)' },
    { id: 'proteinas', label: 'Proteínas' },
    { id: 'carbohidratos', label: 'Harinas y Energía' },
    { id: 'leguminosas', label: 'Granos' },
    { id: 'verduras', label: 'Verduras' },
    { id: 'frutas', label: 'Frutas' },
    { id: 'grasas', label: 'Grasas Buenas' },
    { id: 'lacteos', label: 'Lácteos' },
    { id: 'hidratacion', label: 'Bebidas' },
    { id: 'condimentos', label: 'Sabor Natural' }
  ];

  const ALAYA_EQUIVALENCIAS = [
    // 1. Proteínas
    { group: 'proteinas', food: 'Pechuga de pollo o pavo sin piel', measure: '1 palma abierta de tu mano (120 g cocido)' },
    { group: 'proteinas', food: 'Filete de pescado blanco o salmón', measure: '1 palma extendida (130 g cocido)' },
    { group: 'proteinas', food: 'Huevos de gallina', measure: '2 unidades enteras medianas' },
    { group: 'proteinas', food: 'Atún al natural en agua', measure: '1 lata mediana escurrida (media taza)' },
    { group: 'proteinas', food: 'Carne magra de res o lomo de cerdo', measure: '1 palma de tu mano sin dedos (110 g)' },
    { group: 'proteinas', food: 'Queso campesino o cuajada baja en grasa', measure: '2 tajadas del grosor de un dedo (60 g)' },
    // 2. Carbohidratos / Harinas y energía
    { group: 'carbohidratos', food: 'Arroz blanco o integral cocido', measure: 'Media taza casera (aprox. 5 cucharadas soperas)' },
    { group: 'carbohidratos', food: 'Arepa de maíz blanco o amarillo asada', measure: '1 unidad mediana delgada (tamaño de la palma)' },
    { group: 'carbohidratos', food: 'Papa común o criolla cocida al vapor', measure: '1 papa mediana o 4 papas criollas pequeñas' },
    { group: 'carbohidratos', food: 'Avena en hojuelas tradicional', measure: '3 a 4 cucharadas soperas colmadas en crudo' },
    { group: 'carbohidratos', food: 'Plátano maduro o verde asado/cocido', measure: 'Un tercio de unidad mediana' },
    { group: 'carbohidratos', food: 'Pan integral artesanal', measure: '1 a 2 tajadas delgadas' },
    // 3. Leguminosas / Granos
    { group: 'leguminosas', food: 'Lentejas guisadas caseras', measure: 'Media taza servida (1 cucharón mediano)' },
    { group: 'leguminosas', food: 'Fríjoles rojos o negros cocidos', measure: 'Media taza cocida sin embutidos pesados' },
    { group: 'leguminosas', food: 'Garbanzos cocidos o en ensalada', measure: 'Media taza rasa' },
    // 4. Verduras
    { group: 'verduras', food: 'Hojas verdes (espinaca, lechuga, rúgula)', measure: '2 manos abiertas llenas (libre en almuerzo y cena)' },
    { group: 'verduras', food: 'Brócoli, coliflor o habichuelas al vapor', measure: '1 taza completa (tamaño de un puño grande)' },
    { group: 'verduras', food: 'Tomate, pepino, pimentón y calabacín', measure: '1 taza picada fresca' },
    { group: 'verduras', food: 'Zanahoria o ahuyama cocida', measure: 'Media taza picada' },
    // 5. Frutas
    { group: 'frutas', food: 'Papaya, melón o piña picada', measure: '1 taza casera sin azúcar añadida' },
    { group: 'frutas', food: 'Manzana, pera, durazno o guayaba', measure: '1 unidad mediana entera con cáscara' },
    { group: 'frutas', food: 'Mandarina o naranja entera (no en jugo)', measure: '1 a 2 unidades pequeñas con toda su fibra' },
    { group: 'frutas', food: 'Fresas, moras o arándanos enteros', measure: '1 taza completa (10 a 12 fresas medianas)' },
    { group: 'frutas', food: 'Banano común', measure: 'Media unidad grande o 1 banano bocadillo' },
    // 6. Grasas buenas
    { group: 'grasas', food: 'Aguacate Hass o papelillo', measure: 'Un cuarto de unidad mediana (2 cucharadas)' },
    { group: 'grasas', food: 'Aceite de oliva extra virgen (en crudo)', measure: '1 cucharada sopera sobre la ensalada' },
    { group: 'grasas', food: 'Almendras, nueces o marañones naturales', measure: '1 puñado pequeño cerrado (8 a 10 unidades)' },
    { group: 'grasas', food: 'Semillas de chía o linaza molida', measure: '1 cucharada sopera para yogur o fruta' },
    // 7. Lácteos
    { group: 'lacteos', food: 'Yogur griego natural sin azúcar añadida', measure: '1 vaso pequeño o media taza (150 g)' },
    { group: 'lacteos', food: 'Leche descremada, deslactosada o bebida de almendras', measure: '1 pocillo mediano (200 ml)' },
    // 8. Hidratación
    { group: 'hidratacion', food: 'Agua pura a temperatura ambiente o fresca', measure: '6 a 8 vasos repartidos durante el día' },
    { group: 'hidratacion', food: 'Infusiones naturales (manzanilla, hierbabuena, flor de jamaica)', measure: 'Libre sin azúcar ni miel añadida' },
    // 9. Condimentos y sabor natural
    { group: 'condimentos', food: 'Limón, vinagre de manzana, ajo, cúrcuma, orégano, canela', measure: 'Al gusto para realzar sabor reduciendo la sal' }
  ];

  const WILDCARDS_CATALOG = [
    {
      id: 'wc_una_serie_menos',
      title: 'Día Ligero (1 serie menos)',
      description: 'Hoy cada ejercicio de fuerza tendrá una serie menos para cuidar tu energía.',
      cost: 25,
      badge: '🌿 Comodín activo: 1 serie menos en fuerza'
    },
    {
      id: 'wc_aire_extra',
      title: 'Aire Extra (+15 s de descanso)',
      description: 'Suma 15 segundos de recuperación tranquila entre cada serie de tu sesión de hoy.',
      cost: 20,
      badge: '🌬️ Comodín activo: +15 s de descanso extra'
    },
    {
      id: 'wc_modo_suave',
      title: 'Sesión Amable para Articulaciones',
      description: 'Usa hoy todas las variantes suaves de silla, colchoneta y caminadora tranquila.',
      cost: 30,
      badge: '💚 Comodín activo: Variantes suaves hoy'
    }
  ];

  const REWARDS_CATALOG = [
    {
      id: 'rw_cafe_paseo',
      title: 'Tarde de café o té favorito y paseo tranquilo',
      description: 'Un rato desconectado de pantallas para disfrutar tu constancia.',
      cost: 60
    },
    {
      id: 'rw_pelicula_familia',
      title: 'Noche de película y descanso en casa',
      description: 'Elige tu película favorita y celebra tus semanas activas.',
      cost: 80
    },
    {
      id: 'rw_comida_especial',
      title: 'Comida especial de celebración en familia',
      description: 'Disfruta tu plato favorito con calma y buena compañía.',
      cost: 120
    },
    {
      id: 'rw_detalle_personal',
      title: 'Detalle personal de bienestar o ropa cómoda',
      description: 'Un premio merecido por cuidar tu cuerpo semana tras semana.',
      cost: 200
    }
  ];

  const HABITS_META = {
    agua: { label: 'Tomé mis vasos de agua hoy', points: 5 },
    fibra: { label: 'Incluí verduras y fruta entera', points: 5 },
    cara_lavar: { label: 'Lavé mi rostro mañana y noche', points: 5 },
    cara_productos: { label: 'Apliqué mis productos de cuidado facial', points: 5 }
  };

  function resolveTrainingPhase(completedTotal) {
    return (Number(completedTotal) || 0) >= 8 ? 2 : 1;
  }

  function buildWorkoutPlan(options) {
    const opts = options || {};
    const lastIndex = typeof opts.lastSessionIndex === 'number' ? opts.lastSessionIndex : -1;
    const completedTotal = Number(opts.completedTotal) || 0;
    const trainingPhase = resolveTrainingPhase(completedTotal);
    const focus = opts.focus || 'activo';
    const mode = opts.mode || 'completa'; // 'completa' | 'corta' | 'micro5m'
    const activeWildcard = opts.activeWildcard || null;

    if (mode === 'micro5m') {
      return {
        sessionIndex: (lastIndex + 1 + WORKOUT_QUEUE.length) % WORKOUT_QUEUE.length,
        mode: 'micro5m',
        trainingPhase: trainingPhase,
        badge: MICRO_COMEBACK_SESSION.badge,
        title: MICRO_COMEBACK_SESSION.title,
        durationLabel: MICRO_COMEBACK_SESSION.durationLabel,
        muscles: MICRO_COMEBACK_SESSION.muscles.slice(),
        blocks: MICRO_COMEBACK_SESSION.blocks.map(function (b) {
          return {
            label: b.label,
            exerciseIds: b.exerciseIds.slice()
          };
        })
      };
    }

    const nextIndex = (lastIndex + 1 + WORKOUT_QUEUE.length) % WORKOUT_QUEUE.length;
    const template = WORKOUT_QUEUE[nextIndex] || WORKOUT_QUEUE[0];
    const variantCycle = Math.floor(completedTotal / 16) % template.strengthVariants.length;
    const useSoft = focus === 'suave' || activeWildcard === 'wc_modo_suave';
    const warmupFull = (useSoft ? template.warmupSoft : template.warmup) || template.mobility;
    const warmupShort = [
      useSoft ? 'cal_marcha_rodillas' : 'cardio_cuerda_saltar',
      'cal_sentadilla_aire',
      template.mobility[0]
    ];

    if (mode === 'corta') {
      const strengthPick = useSoft
        ? template.shortStrengthSoft.slice()
        : template.shortStrength.slice();
      return {
        sessionIndex: nextIndex,
        mode: 'corta',
        trainingPhase: trainingPhase,
        badge: 'Versión de 20 minutos • ' + template.badge,
        title: template.title,
        durationLabel: '20 min • Directo y efectivo',
        muscles: template.muscles.slice(),
        blocks: [
          { label: 'Calentamiento activo rápido', exerciseIds: warmupShort },
          { label: 'Fuerza esencial', exerciseIds: strengthPick },
          { label: 'Caminadora activa', exerciseIds: template.cardioShort.slice() },
          { label: 'Estiramiento y alivio', exerciseIds: template.cooldownShort.slice() }
        ]
      };
    }

    const mainStrength = useSoft
      ? template.strengthSoft.slice()
      : template.strengthVariants[variantCycle].slice();
    const phaseSuffix = trainingPhase === 2 ? ' • Fase 2 Activa' : '';

    return {
      sessionIndex: nextIndex,
      mode: 'completa',
      trainingPhase: trainingPhase,
      badge: template.badge + phaseSuffix + (variantCycle === 1 ? ' • Ciclo renovado' : ''),
      title: template.title,
      durationLabel: template.durationLabel,
      muscles: template.muscles.slice(),
      blocks: [
        { label: 'Calentamiento activo (4 min)', exerciseIds: warmupFull.slice() },
        { label: 'Fuerza de cuerpo completo', exerciseIds: mainStrength },
        { label: 'Caminadora BH Fitness', exerciseIds: useSoft ? template.cardioShort.slice() : template.cardio.slice() },
        { label: 'Estiramiento y descompresión', exerciseIds: template.cooldown.slice() }
      ]
    };
  }

  // ==========================================================
  // PAUSAS ACTIVAS EN LA PIEZA (100% CALISTENIA SIN MÁQUINAS)
  // ==========================================================
  const ROOM_BREAK_LEVELS = {
    1: {
      level: 1,
      shortName: 'Nivel 1',
      label: 'Nivel 1 · Arranque sin dolor',
      workSec: 25,
      restSec: 15,
      roundsShort: 2,
      roundsLong: 3
    },
    2: {
      level: 2,
      shortName: 'Nivel 2',
      label: 'Nivel 2 · Ritmo constante',
      workSec: 28,
      restSec: 14,
      roundsShort: 2,
      roundsLong: 3
    },
    3: {
      level: 3,
      shortName: 'Nivel 3',
      label: 'Nivel 3 · Calistenia activa',
      workSec: 32,
      restSec: 10,
      roundsShort: 2,
      roundsLong: 3
    }
  };

  const ROOM_BREAK_CIRCUITS = [
    {
      index: 0,
      id: 'empuje_centro',
      shortLabel: 'Pecho y Abdomen',
      title: 'Pausa en Pieza: Pecho, Brazos y Centro',
      muscles: ['Pecho', 'Brazos', 'Abdomen', 'Postura'],
      levels: {
        1: ['cal_flexion_inclinada', 'abd_plancha_colchoneta', 'cal_marcha_rodillas', 'est_pecho_hombro'],
        2: ['cal_flexion_suelo', 'abd_plancha_colchoneta', 'cal_escaladores', 'est_pecho_hombro'],
        3: ['cal_flexion_suelo', 'cal_escaladores', 'abd_plancha_colchoneta', 'cal_jumping_jacks']
      }
    },
    {
      index: 1,
      id: 'piernas_cardio',
      shortLabel: 'Piernas y Energía',
      title: 'Pausa en Pieza: Piernas y Corazón Activo',
      muscles: ['Piernas', 'Glúteos', 'Energía', 'Circulación'],
      levels: {
        1: ['cal_sentadilla_aire', 'cal_marcha_rodillas', 'cal_flexion_inclinada', 'est_cadera_adelante'],
        2: ['cal_sentadilla_aire', 'cal_jumping_jacks', 'cal_zancadas_aire', 'est_cadera_adelante'],
        3: ['cal_sentadilla_aire', 'cal_zancadas_aire', 'cal_jumping_jacks', 'cal_escaladores']
      }
    },
    {
      index: 2,
      id: 'postura_gamer',
      shortLabel: 'Postura y Alivio',
      title: 'Pausa en Pieza: Desentumecer Cuello y Cuerpo',
      muscles: ['Cuello y Espalda', 'Hombros', 'Piernas suaves', 'Energía'],
      levels: {
        1: ['mov_cuello_alineado', 'mov_angeles_pared', 'cal_sentadilla_aire', 'cal_marcha_rodillas'],
        2: ['mov_cuello_alineado', 'mov_angeles_pared', 'cal_flexion_inclinada', 'cal_sentadilla_aire'],
        3: ['mov_angeles_pared', 'cal_flexion_inclinada', 'cal_sentadilla_aire', 'cal_jumping_jacks']
      }
    }
  ];

  function resolveRoomBreakLevel(roomBreaksTotal, manualSetting) {
    const manualNum = Number(manualSetting);
    if (manualNum === 1 || manualNum === 2 || manualNum === 3) {
      return manualNum;
    }
    const total = Number(roomBreaksTotal) || 0;
    if (total >= 25) return 3;
    if (total >= 10) return 2;
    return 1;
  }

  function buildRoomBreakPlan(options) {
    const opts = options || {};
    const roomBreaksTotal = Number(opts.roomBreaksTotal) || 0;
    const levelNum = resolveRoomBreakLevel(roomBreaksTotal, opts.roomBreakLevel);
    const levelCfg = ROOM_BREAK_LEVELS[levelNum] || ROOM_BREAK_LEVELS[1];
    const durationMode = opts.durationMode === 'larga' ? 'larga' : 'corta';
    const rounds = durationMode === 'larga' ? levelCfg.roundsLong : levelCfg.roundsShort;

    let circuitIndex;
    if (typeof opts.circuitIndex === 'number' && opts.circuitIndex >= 0 && opts.circuitIndex < ROOM_BREAK_CIRCUITS.length) {
      circuitIndex = opts.circuitIndex;
    } else if (opts.trainedMainToday) {
      // Si hoy ya entrenó la sesión principal, sugerimos por defecto Postura y Alivio
      circuitIndex = 2;
    } else {
      const lastIdx = typeof opts.lastRoomBreakIndex === 'number' ? opts.lastRoomBreakIndex : -1;
      circuitIndex = (lastIdx + 1 + ROOM_BREAK_CIRCUITS.length) % ROOM_BREAK_CIRCUITS.length;
    }

    const circuit = ROOM_BREAK_CIRCUITS[circuitIndex] || ROOM_BREAK_CIRCUITS[0];
    const baseExIds = (circuit.levels[levelNum] || circuit.levels[1]).slice();

    const blocks = [];
    for (let r = 0; r < rounds; r += 1) {
      blocks.push({
        label: 'Vuelta ' + (r + 1) + ' de ' + rounds + ' · Solo tu cuerpo',
        exerciseIds: baseExIds.slice()
      });
    }

    const totalMovements = baseExIds.length * rounds;
    const totalSec = totalMovements * levelCfg.workSec + Math.max(0, totalMovements - 1) * levelCfg.restSec;
    const estMinutes = Math.max(3, Math.round(totalSec / 60));

    return {
      mode: 'pieza',
      circuitIndex: circuitIndex,
      circuitId: circuit.id,
      circuitShortLabel: circuit.shortLabel,
      level: levelNum,
      levelLabel: levelCfg.label,
      workSec: levelCfg.workSec,
      restSec: levelCfg.restSec,
      rounds: rounds,
      durationMode: durationMode,
      estimatedMinutes: estMinutes,
      badge: '🎮 Pausa en pieza • ' + levelCfg.shortName,
      title: circuit.title,
      durationLabel: estMinutes + ' min • 100% sin máquinas',
      muscles: circuit.muscles.slice(),
      blocks: blocks
    };
  }

  global.TitanData = {
    CATEGORIES: CATEGORIES,
    EXERCISES: EXERCISES,
    EXERCISES_BY_ID: EXERCISES_BY_ID,
    WORKOUT_QUEUE: WORKOUT_QUEUE,
    MICRO_COMEBACK_SESSION: MICRO_COMEBACK_SESSION,
    ROOM_BREAK_LEVELS: ROOM_BREAK_LEVELS,
    ROOM_BREAK_CIRCUITS: ROOM_BREAK_CIRCUITS,
    resolveRoomBreakLevel: resolveRoomBreakLevel,
    buildRoomBreakPlan: buildRoomBreakPlan,
    ALAYA_DEFAULT_PLAN: ALAYA_DEFAULT_PLAN,
    ALAYA_GROUPS: ALAYA_GROUPS,
    ALAYA_EQUIVALENCIAS: ALAYA_EQUIVALENCIAS,
    WILDCARDS_CATALOG: WILDCARDS_CATALOG,
    REWARDS_CATALOG: REWARDS_CATALOG,
    HABITS_META: HABITS_META,
    resolveTrainingPhase: resolveTrainingPhase,
    buildWorkoutPlan: buildWorkoutPlan,
    getExerciseById: function (id) {
      return EXERCISES_BY_ID[id] || null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
