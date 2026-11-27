(function (global) {
  'use strict';

  const NOMINAL_PLATE_LB = 12.5;
  const NOMINAL_PLATE_KG = 5.67;

  const PULLEY_RATIOS = {
    high_pulley: {
      id: 'high_pulley',
      label: 'Polea Alta (1:1)',
      ratio: 1.0,
      description: 'Tracción directa 1:1 para jalones, face pulls y tríceps.'
    },
    chest_press: {
      id: 'chest_press',
      label: 'Press Sentado (1.5:1)',
      ratio: 1.5,
      description: 'Brazo de palanca multiplicador 1.5:1 en press de pecho.'
    },
    pec_deck: {
      id: 'pec_deck',
      label: 'Pec Deck (1:1)',
      ratio: 1.0,
      description: 'Leva simétrica 1:1 para aducción horizontal pectoral.'
    },
    low_pulley: {
      id: 'low_pulley',
      label: 'Polea Baja (1:1)',
      ratio: 1.0,
      description: 'Cable inferior 1:1 para remo sentado, bíceps y remo al mentón.'
    },
    leg_ext_curl: {
      id: 'leg_ext_curl',
      label: 'Extensión / Curl Pierna (1:1)',
      ratio: 1.0,
      description: 'Rodillo inferior 1:1 para cuádriceps e isquiosurales.'
    }
  };

  const GOLD_GYM_PLATES = Array.from({ length: 10 }, function (_, idx) {
    const plateNumber = idx + 1;
    const nominalLb = Number((plateNumber * NOMINAL_PLATE_LB).toFixed(1));
    const nominalKg = Number((plateNumber * NOMINAL_PLATE_KG).toFixed(1));
    return {
      plate: plateNumber,
      nominalLb: nominalLb,
      nominalKg: nominalKg,
      effectiveKg: {
        high_pulley: Number((plateNumber * NOMINAL_PLATE_KG * PULLEY_RATIOS.high_pulley.ratio).toFixed(1)),
        chest_press: Number((plateNumber * NOMINAL_PLATE_KG * PULLEY_RATIOS.chest_press.ratio).toFixed(1)),
        pec_deck: Number((plateNumber * NOMINAL_PLATE_KG * PULLEY_RATIOS.pec_deck.ratio).toFixed(1)),
        low_pulley: Number((plateNumber * NOMINAL_PLATE_KG * PULLEY_RATIOS.low_pulley.ratio).toFixed(1)),
        leg_ext_curl: Number((plateNumber * NOMINAL_PLATE_KG * PULLEY_RATIOS.leg_ext_curl.ratio).toFixed(1))
      }
    };
  });

  function getEffectiveWeightKg(plateCount, pulleyType) {
    const clamped = Math.max(1, Math.min(10, Math.round(Number(plateCount) || 1)));
    const station = PULLEY_RATIOS[pulleyType] ? pulleyType : 'high_pulley';
    const entry = GOLD_GYM_PLATES[clamped - 1];
    return entry ? entry.effectiveKg[station] : Number((clamped * NOMINAL_PLATE_KG).toFixed(1));
  }

  function getPlateForEffectiveKg(weightKg, pulleyType) {
    const station = PULLEY_RATIOS[pulleyType] ? pulleyType : 'high_pulley';
    const ratio = PULLEY_RATIOS[station].ratio;
    const rawPlate = Math.round(Number(weightKg) / (NOMINAL_PLATE_KG * ratio));
    return Math.max(1, Math.min(10, rawPlate || 1));
  }

  const CALISTHENICS_PHASES = [
    {
      phase: 0,
      name: 'Fase 0: Jalón pesado / Press sentado',
      pullTarget: 'Jalón al pecho en Multifuerza Gold\'s Gym (Placas 6 a 8, 34.0 - 45.4 kg, tempo 3-1-1-1)',
      pushTarget: 'Press sentado en Multifuerza Gold\'s Gym (Placas 5 a 7, 42.5 - 59.5 kg, tempo 3-1-1-0)',
      unlockCriteria: 'Completar 3x10 con depresión escapular limpia y RPE <= En el Punto en 2 sesiones seguidas.'
    },
    {
      phase: 1,
      name: 'Fase 1: Remos invertidos talón en suelo / Fondos pies en peldaño',
      pullTarget: 'Remo invertido o tracción asistida apoyando pies en peldaños de Training Station 900 (3x10)',
      pushTarget: 'Fondos en paralelas con punta de pies apoyada en peldaño inferior de Training Station 900 (3x10)',
      unlockCriteria: 'Control total del torso sin encoger hombros durante 3 series de 10 repeticiones.'
    },
    {
      phase: 2,
      name: 'Fase 2: Negativas excéntricas 5s con peldaño tempo 5-0-0-1',
      pullTarget: 'Subir usando los peldaños de Training Station 900 y bajar en 5 segundos exactos (4x5, tempo 5-0-0-1)',
      pushTarget: 'Subir con peldaño a bloqueo en paralelas y descender en 5 segundos hasta 90° de codo (4x6, tempo 5-0-0-1)',
      unlockCriteria: 'Mantener velocidad de bajada uniforme de 5 segundos sin caída brusca en el tramo final.'
    },
    {
      phase: 3,
      name: 'Fase 3: Isometrías 90° y tope 15-20s',
      pullTarget: 'Sostén isométrico con barbilla sobre barra (15-20s) + pausa a 90° de flexión de codo en TS 900',
      pushTarget: 'Soporte activo en paralelas con depresión escapular (20s) + isometría a 90° en fondo (15s)',
      unlockCriteria: 'Sostener 20 segundos limpios sin temblor cervical ni pérdida de retracción escapular.'
    },
    {
      phase: 4,
      name: 'Fase 4: Dominadas y fondos limpios',
      pullTarget: 'Dominadas estrictas desde colgado activo en Training Station 900 sin kipping (3x6-10, tempo 2-1-1-1)',
      pushTarget: 'Fondos estrictos en paralelas de Training Station 900 con ligera inclinación pectoral (3x8-12, tempo 2-1-1-0)',
      unlockCriteria: 'Rango completo con 1 segundo de pausa en máxima contracción.'
    }
  ];

  const EXERCISES = [
    // ESPALDA (ESP_01 a ESP_06)
    {
      id: 'ESP_01',
      name: 'Jalón al Pecho Prono en Polea Alta',
      category: 'ESP',
      muscle: 'Dorsal Ancho y Redondo Mayor',
      equipment: 'Multifuerza Gold\'s Gym (Polea Alta)',
      pulleyRatio: 'high_pulley',
      defaultWeight: 34.0,
      unit: 'kg',
      defaultReps: 10,
      minReps: 8,
      maxReps: 12,
      defaultSets: 3,
      tempo: '3-0-1-1',
      restSeconds: 90,
      cues: [
        'Inicia cada repetición deprimiendo las escápulas antes de flexionar los codos.',
        'Tracciona la barra hacia la clavícula proyectando el esternón hacia arriba.',
        'Sostén 1 segundo abajo apretando axilas y regresa en 3 segundos controlados.'
      ],
      commonMistake: 'Tirar con los bíceps encogiendo los trapecios o columpiar el torso hacia atrás.',
      svgType: 'pulley_pull',
      isCompound: true,
      alternatives: ['ESP_02', 'ESP_04']
    },
    {
      id: 'ESP_02',
      name: 'Jalón Agarre Cerrado Supino en Polea Alta',
      category: 'ESP',
      muscle: 'Dorsal Inferior y Bíceps Braquial',
      equipment: 'Multifuerza Gold\'s Gym (Polea Alta)',
      pulleyRatio: 'high_pulley',
      defaultWeight: 34.0,
      unit: 'kg',
      defaultReps: 10,
      minReps: 8,
      maxReps: 12,
      defaultSets: 3,
      tempo: '3-0-1-1',
      restSeconds: 90,
      cues: [
        'Agarra la barra con palmas hacia ti al ancho de los hombros.',
        'Lleva los codos pegados a las costillas apuntando directo hacia las caderas.',
        'Estira el dorsal por completo arriba sin perder la estabilidad del hombro.'
      ],
      commonMistake: 'Acortar el recorrido superior o despegar los glúteos del asiento.',
      svgType: 'pulley_pull',
      isCompound: true,
      alternatives: ['ESP_01', 'ESP_03']
    },
    {
      id: 'ESP_03',
      name: 'Remo Sentado en Polea Baja',
      category: 'ESP',
      muscle: 'Romboides, Trapecio Medio y Dorsal',
      equipment: 'Multifuerza Gold\'s Gym (Polea Baja)',
      pulleyRatio: 'low_pulley',
      defaultWeight: 34.0,
      unit: 'kg',
      defaultReps: 10,
      minReps: 8,
      maxReps: 12,
      defaultSets: 3,
      tempo: '2-1-1-1',
      restSeconds: 90,
      cues: [
        'Apoya los pies firmes, rodillas semiflexionadas y columna neutra vertical.',
        'Lleva el maneral hacia el abdomen bajo juntando las escápulas 1 segundo.',
        'Controla el retorno sin redondear la zona lumbar.'
      ],
      commonMistake: 'Usar inercia lumbar balanceando el tronco adelante y atrás.',
      svgType: 'low_row',
      isCompound: true,
      alternatives: ['ESP_05', 'ESP_06']
    },
    {
      id: 'ESP_04',
      name: 'Dominadas Progresivas / Negativas 5s',
      category: 'ESP',
      muscle: 'Dorsal Ancho, Core y Escápulas',
      equipment: 'Training Station 900',
      pulleyRatio: null,
      defaultWeight: 0,
      unit: 'fase',
      defaultReps: 6,
      minReps: 5,
      maxReps: 8,
      defaultSets: 3,
      tempo: '5-0-0-1',
      restSeconds: 105,
      cues: [
        'Sube asistido con los peldaños de la Training Station 900 hasta pasar la barbilla.',
        'Activa abdomen y glúteos en bloque rígido antes de soltar los pies del peldaño.',
        'Desciende en 5 segundos uniformes hasta extensión completa de brazos.'
      ],
      commonMistake: 'Dejarse caer en la segunda mitad del recorrido o adelantar el mentón.',
      svgType: 'calisthenics_pull',
      isCompound: true,
      alternatives: ['ESP_01', 'ESP_02']
    },
    {
      id: 'ESP_05',
      name: 'Remo Inclinado con Barra Sportiva',
      category: 'ESP',
      muscle: 'Espalda Alta, Dorsal y Erectores Espinales',
      equipment: 'Barra recta Sportiva + 2 discos 10kg',
      pulleyRatio: null,
      defaultWeight: 28.0,
      unit: 'kg',
      defaultReps: 10,
      minReps: 8,
      maxReps: 12,
      defaultSets: 3,
      tempo: '2-0-1-1',
      restSeconds: 90,
      cues: [
        'Haz bisagra de cadera a 45° manteniendo la espalda plana y abdomen firme.',
        'Tracciona la barra hacia el ombligo rozando los muslos.',
        'Pausa 1 segundo arriba apretando omóplatos y baja sin perder la bisagra.'
      ],
      commonMistake: 'Incorporar el torso a mitad de la serie convirtiendo el remo en encogimiento.',
      svgType: 'barbell_hinge',
      isCompound: true,
      alternatives: ['ESP_03', 'ESP_06']
    },
    {
      id: 'ESP_06',
      name: 'Remo Unilateral con Mancuerna Ajustable',
      category: 'ESP',
      muscle: 'Dorsal Ancho y Estabilizadores Oblicuos',
      equipment: 'Mancuerna ajustable 10kg + Training Station 900',
      pulleyRatio: null,
      defaultWeight: 10.0,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '2-0-1-1',
      restSeconds: 75,
      cues: [
        'Apoya la mano libre en la estructura de la Training Station 900 con torso paralelo.',
        'Tracciona en arco llevando la mancuerna hacia el bolsillo de la cadera.',
        'Evita rotar el tronco; mantén ambos hombros cuadrados respecto al suelo.'
      ],
      commonMistake: 'Llevar la mancuerna hacia el hombro en lugar de hacia la cadera.',
      svgType: 'dumbbell_row',
      isCompound: true,
      alternatives: ['ESP_03', 'ESP_05']
    },

    // PECHO (PEC_01 a PEC_04)
    {
      id: 'PEC_01',
      name: 'Press de Pecho Sentado en Multifuerza',
      category: 'PEC',
      muscle: 'Pectoral Mayor, Deltoides Anterior y Tríceps',
      equipment: 'Multifuerza Gold\'s Gym (Press Sentado 1.5:1)',
      pulleyRatio: 'chest_press',
      defaultWeight: 42.5,
      unit: 'kg',
      defaultReps: 10,
      minReps: 8,
      maxReps: 12,
      defaultSets: 3,
      tempo: '3-0-1-0',
      restSeconds: 90,
      cues: [
        'Retrae y deprime las escápulas contra el respaldo antes de empujar.',
        'Mantén los codos a 45°-60° del torso para proteger el espacio subacromial.',
        'Empuja potente y regresa en 3 segundos sin que las placas choquen.'
      ],
      commonMistake: 'Despegar los hombros del respaldo al final del empuje o abrir codos a 90°.',
      svgType: 'machine_press',
      isCompound: true,
      alternatives: ['PEC_02', 'PEC_04']
    },
    {
      id: 'PEC_02',
      name: 'Fondos en Paralelas Progresivos',
      category: 'PEC',
      muscle: 'Pectoral Inferior, Tríceps y Cintura Escapular',
      equipment: 'Training Station 900 (Paralelas)',
      pulleyRatio: null,
      defaultWeight: 0,
      unit: 'fase',
      defaultReps: 8,
      minReps: 6,
      maxReps: 10,
      defaultSets: 3,
      tempo: '3-1-1-0',
      restSeconds: 105,
      cues: [
        'Sujeta las barras paralelas de la Training Station 900 con muñecas neutras.',
        'Inclina ligeramente el torso hacia adelante y baja controlado hasta 90° de codo.',
        'Usa apoyo puntual en peldaño o negativa de 5s según tu fase de calistenia actual.'
      ],
      commonMistake: 'Hundir el cuello entre los hombros o bajar más allá de tu movilidad activa.',
      svgType: 'calisthenics_dip',
      isCompound: true,
      alternatives: ['PEC_01', 'PEC_04']
    },
    {
      id: 'PEC_03',
      name: 'Aperturas en Pec Deck',
      category: 'PEC',
      muscle: 'Pectoral Mayor (Aducción Horizontal)',
      equipment: 'Multifuerza Gold\'s Gym (Pec Deck)',
      pulleyRatio: 'pec_deck',
      defaultWeight: 22.7,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '2-1-1-2',
      restSeconds: 75,
      cues: [
        'Apoya antebrazos o manos en los brazos del Pec Deck con pecho alto.',
        'Imagina abrazar un árbol juntando los codos al centro y sostén 2 segundos.',
        'Abre solo hasta la línea del torso sin forzar la cápsula anterior del hombro.'
      ],
      commonMistake: 'Impulsar con los hombros hacia adelante perdiendo el contacto dorsal.',
      svgType: 'pec_deck',
      isCompound: false,
      alternatives: ['PEC_01', 'PEC_04']
    },
    {
      id: 'PEC_04',
      name: 'Push-ups Controlados en Peldaños / Mat',
      category: 'PEC',
      muscle: 'Pectoral Mayor, Serrato Anterior y Core',
      equipment: 'Training Station 900 + Mat gris',
      pulleyRatio: null,
      defaultWeight: 0,
      unit: 'bw',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '3-1-1-0',
      restSeconds: 75,
      cues: [
        'Manos en empuñaduras inferiores de la TS 900 o sobre el mat gris en línea de pecho.',
        'Cuerpo en tabla recta apretando glúteos y abdomen.',
        'Pausa 1 segundo abajo a 2 cm del apoyo y empuja protractando al final.'
      ],
      commonMistake: 'Dejar caer la cadera en hiperextensión lumbar.',
      svgType: 'pushup',
      isCompound: true,
      alternatives: ['PEC_01', 'PEC_02']
    },

    // HOMBROS (HOM_01 a HOM_05)
    {
      id: 'HOM_01',
      name: 'Press Militar de Pie con Mancuernas Ajustables',
      category: 'HOM',
      muscle: 'Deltoides Anterior, Lateral y Tríceps',
      equipment: '2 mancuernas ajustables (máx 10kg c/u)',
      pulleyRatio: null,
      defaultWeight: 8.0,
      unit: 'kg',
      defaultReps: 10,
      minReps: 8,
      maxReps: 12,
      defaultSets: 3,
      tempo: '2-0-1-1',
      restSeconds: 90,
      cues: [
        'De pie con pies al ancho de cadera, costillas bajas y glúteos contraídos.',
        'Empuja las mancuernas en plano escapular (30° hacia adelante) hasta bloqueo vertical.',
        'Desciende controlado hasta la altura de la barbilla.'
      ],
      commonMistake: 'Arquear la espalda baja para compensar la falta de flexión de hombro.',
      svgType: 'overhead_press',
      isCompound: true,
      alternatives: ['HOM_02', 'HOM_05']
    },
    {
      id: 'HOM_02',
      name: 'Remo al Mentón Agarre Ancho en Polea Baja',
      category: 'HOM',
      muscle: 'Deltoides Lateral y Trapecio Superior',
      equipment: 'Multifuerza Gold\'s Gym (Polea Baja)',
      pulleyRatio: 'low_pulley',
      defaultWeight: 22.7,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '2-0-1-1',
      restSeconds: 75,
      cues: [
        'Toma la barra de polea baja con un agarre ligeramente más ancho que los hombros.',
        'Eleva guiando con los codos hacia afuera y arriba solo hasta la línea del esternón.',
        'Mantén las muñecas rectas por debajo del nivel de los codos.'
      ],
      commonMistake: 'Usar agarre muy cerrado y subir por encima de los hombros provocando pinzamiento.',
      svgType: 'low_row',
      isCompound: true,
      alternatives: ['HOM_01', 'HOM_03']
    },
    {
      id: 'HOM_03',
      name: 'Elevaciones Laterales Estrictas',
      category: 'HOM',
      muscle: 'Deltoides Lateral',
      equipment: '2 mancuernas 8lb (3.6kg)',
      pulleyRatio: null,
      defaultWeight: 3.6,
      unit: 'kg',
      defaultReps: 15,
      minReps: 12,
      maxReps: 18,
      defaultSets: 3,
      tempo: '2-0-1-1',
      restSeconds: 60,
      cues: [
        'Inclina el torso 10° adelante y eleva las mancuernas de 8 lb en plano escapular.',
        'Piensa en lanzar las mancuernas lejos hacia las paredes laterales, no hacia el techo.',
        'Sostén 1 segundo a la altura del hombro y baja en 2 segundos.'
      ],
      commonMistake: 'Impulsar desde las caderas o encoger los trapecios hacia las orejas.',
      svgType: 'lateral_raise',
      isCompound: false,
      alternatives: ['HOM_02', 'HOM_04']
    },
    {
      id: 'HOM_04',
      name: 'Face Pull / Tracción Escapular en Polea Alta',
      category: 'HOM',
      muscle: 'Deltoides Posterior, Infraespinoso y Trapecio Medio',
      equipment: 'Multifuerza Gold\'s Gym (Polea Alta)',
      pulleyRatio: 'high_pulley',
      defaultWeight: 17.0,
      unit: 'kg',
      defaultReps: 15,
      minReps: 12,
      maxReps: 18,
      defaultSets: 3,
      tempo: '2-0-1-2',
      restSeconds: 60,
      cues: [
        'Da un paso atrás frente a la polea alta con torso firme.',
        'Tracciona hacia la frente rotando externamente los hombros en el punto final.',
        'Sostén 2 segundos sintiendo la parte posterior de los hombros.'
      ],
      commonMistake: 'Adelantar la cabeza para alcanzar la barra en vez de completar la retracción.',
      svgType: 'pulley_pull',
      isCompound: false,
      alternatives: ['HOM_03', 'HOM_05']
    },
    {
      id: 'HOM_05',
      name: 'Press Halo y Estabilidad Escapular con Kettlebell',
      category: 'HOM',
      muscle: 'Manguito Rotador, Deltoides y Core Torácico',
      equipment: 'Kettlebell 6kg',
      pulleyRatio: null,
      defaultWeight: 6.0,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 14,
      defaultSets: 3,
      tempo: '2-0-2-0',
      restSeconds: 60,
      cues: [
        'Sujeta la kettlebell de 6 kg por las asas invertida frente al mentón.',
        'Dibuja un círculo cerrado alrededor de la cabeza manteniendo las costillas fijas.',
        'Alterna el sentido de giro en cada repetición con control total.'
      ],
      commonMistake: 'Mover el cuello o arquear la zona lumbar mientras la pesa pasa por detrás.',
      svgType: 'overhead_press',
      isCompound: false,
      alternatives: ['HOM_01', 'HOM_04']
    },

    // PIERNAS (PIE_01 a PIE_06)
    {
      id: 'PIE_01',
      name: 'Peso Muerto Rumano (RDL) con Barra Sportiva',
      category: 'PIE',
      muscle: 'Isquiosurales, Glúteo Mayor y Erectores',
      equipment: 'Barra recta Sportiva + 2 discos 10kg',
      pulleyRatio: null,
      defaultWeight: 28.0,
      unit: 'kg',
      defaultReps: 10,
      minReps: 8,
      maxReps: 12,
      defaultSets: 3,
      tempo: '3-1-1-0',
      restSeconds: 90,
      cues: [
        'Despega la barra del suelo con espalda neutra y pies al ancho de caderas.',
        'Empuja la cadera hacia la pared trasera deslizando la barra pegada a muslos y tibias.',
        'Detén a mitad de la espinilla (1s pausa) sintiendo máxima tensión en isquios y sube.'
      ],
      commonMistake: 'Alejar la barra de las piernas o redondear la columna lumbar por bajar de más.',
      svgType: 'barbell_hinge',
      isCompound: true,
      alternatives: ['PIE_05', 'PIE_06']
    },
    {
      id: 'PIE_02',
      name: 'Sentadilla Goblet Profunda',
      category: 'PIE',
      muscle: 'Cuádriceps, Glúteos y Core Anterior',
      equipment: 'Mancuerna ajustable 10kg / 2 Kettlebells 6kg',
      pulleyRatio: null,
      defaultWeight: 10.0,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '3-1-1-0',
      restSeconds: 90,
      cues: [
        'Sostén la mancuerna de 10 kg vertical pegada al esternón con codos hacia abajo.',
        'Desciende en 3 segundos abriendo rodillas en la dirección de las puntas de los pies.',
        'Pausa 1 segundo en el fondo sin perder la lordosis neutra y empuja el suelo.'
      ],
      commonMistake: 'Despegar los talones o dejar que la carga se separe del pecho.',
      svgType: 'squat',
      isCompound: true,
      alternatives: ['PIE_03', 'PIE_04']
    },
    {
      id: 'PIE_03',
      name: 'Sentadilla Búlgara con Mancuernas Ajustables',
      category: 'PIE',
      muscle: 'Cuádriceps, Glúteo Mayor y Medio (Unilateral)',
      equipment: '2 mancuernas ajustables 10kg + peldaño TS 900',
      pulleyRatio: null,
      defaultWeight: 10.0,
      unit: 'kg',
      defaultReps: 10,
      minReps: 8,
      maxReps: 12,
      defaultSets: 3,
      tempo: '3-1-1-0',
      restSeconds: 90,
      cues: [
        'Apoya el empeine trasero en el soporte inferior de la Training Station 900.',
        'Inclina el torso 15° adelante para reclutar glúteo y cuádriceps simultáneamente.',
        'Baja vertical en 3 segundos hasta que la rodilla trasera roce el mat gris.'
      ],
      commonMistake: 'Colapsar la rodilla delantera hacia adentro (valgo dinámico).',
      svgType: 'lunge',
      isCompound: true,
      alternatives: ['PIE_02', 'PIE_04']
    },
    {
      id: 'PIE_04',
      name: 'Extensión de Cuádriceps en Multifuerza',
      category: 'PIE',
      muscle: 'Cuádriceps (Recto Femoral y Vastos)',
      equipment: 'Multifuerza Gold\'s Gym (Estación Pierna)',
      pulleyRatio: 'leg_ext_curl',
      defaultWeight: 28.4,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '2-0-1-2',
      restSeconds: 75,
      cues: [
        'Alinea la articulación de la rodilla con el eje de giro de la estación.',
        'Extiende por completo y sostén 2 segundos arriba apretando los cuádriceps.',
        'Sujétate de los laterales del asiento para mantener la pelvis pegada.'
      ],
      commonMistake: 'Patear con impulso balístico sin sostener la contracción final.',
      svgType: 'leg_machine',
      isCompound: false,
      alternatives: ['PIE_02', 'PIE_03']
    },
    {
      id: 'PIE_05',
      name: 'Curl Femoral de Pie en Estación de Pierna',
      category: 'PIE',
      muscle: 'Isquiosurales (Bíceps Femoral y Semitendinoso)',
      equipment: 'Multifuerza Gold\'s Gym (Estación Pierna)',
      pulleyRatio: 'leg_ext_curl',
      defaultWeight: 17.0,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '2-0-1-1',
      restSeconds: 75,
      cues: [
        'De pie frente al asiento, apoya el muslo contra la almohadilla y el talón bajo el rodillo.',
        'Flexiona la rodilla llevando el talón hacia el glúteo con pelvis neutra.',
        'Completa las repeticiones de una pierna y cambia inmediatamente a la otra.'
      ],
      commonMistake: 'Arquear la espalda baja o flexionar la cadera para ayudar al movimiento.',
      svgType: 'leg_machine',
      isCompound: false,
      alternatives: ['PIE_01', 'PIE_06']
    },
    {
      id: 'PIE_06',
      name: 'Puente de Glúteo en Mat con Barra Sportiva',
      category: 'PIE',
      muscle: 'Glúteo Mayor e Isquiosurales',
      equipment: 'Barra recta Sportiva + 2 discos 10kg + Mat gris',
      pulleyRatio: null,
      defaultWeight: 28.0,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '2-0-1-2',
      restSeconds: 75,
      cues: [
        'Tumbado boca arriba en el mat gris, coloca la barra sobre el pliegue de la cadera.',
        'Empuja desde los talones elevando la pelvis en retroversión hasta alinear rodilla-cadera-hombro.',
        'Aprieta los glúteos 2 segundos arriba con el mentón ligeramente recogido.'
      ],
      commonMistake: 'Empujar con la espalda baja en lugar de realizar retroversión pélvica con glúteos.',
      svgType: 'hip_bridge',
      isCompound: true,
      alternatives: ['PIE_01', 'PIE_05']
    },

    // BRAZOS (BRA_01 a BRA_04)
    {
      id: 'BRA_01',
      name: 'Extensión de Tríceps (Pushdown) en Polea Alta',
      category: 'BRA',
      muscle: 'Tríceps Braquial (Cabeza Lateral y Medial)',
      equipment: 'Multifuerza Gold\'s Gym (Polea Alta)',
      pulleyRatio: 'high_pulley',
      defaultWeight: 22.7,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '2-0-1-1',
      restSeconds: 60,
      cues: [
        'Fija los codos pegados a las costillas con ligera inclinación del torso.',
        'Extiende los antebrazos hasta bloquear el codo durante 1 segundo.',
        'Sube controlado solo hasta que el antebrazo supere ligeramente los 90°.'
      ],
      commonMistake: 'Despegar los codos hacia adelante convirtiendo el ejercicio en un jalón.',
      svgType: 'pulley_pushdown',
      isCompound: false,
      alternatives: ['PEC_02', 'BRA_02']
    },
    {
      id: 'BRA_02',
      name: 'Curl de Bíceps en Polea Baja',
      category: 'BRA',
      muscle: 'Bíceps Braquial (Tensión Constante)',
      equipment: 'Multifuerza Gold\'s Gym (Polea Baja)',
      pulleyRatio: 'low_pulley',
      defaultWeight: 17.0,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '2-0-1-1',
      restSeconds: 60,
      cues: [
        'De pie frente a la polea baja, hombros atrás y codos fijos a los costados.',
        'Flexiona el codo aprovechando la tensión continua del cable en todo el arco.',
        'Aprieta el bíceps 1 segundo arriba y desciende en 2 segundos.'
      ],
      commonMistake: 'Balancear las caderas para vencer el punto de estancamiento.',
      svgType: 'bicep_curl',
      isCompound: false,
      alternatives: ['BRA_03', 'BRA_04']
    },
    {
      id: 'BRA_03',
      name: 'Curl de Bíceps Estricto con Barra Sportiva',
      category: 'BRA',
      muscle: 'Bíceps Braquial y Braquial Anterior',
      equipment: 'Barra recta Sportiva + discos',
      pulleyRatio: null,
      defaultWeight: 18.0,
      unit: 'kg',
      defaultReps: 10,
      minReps: 8,
      maxReps: 12,
      defaultSets: 3,
      tempo: '3-0-1-1',
      restSeconds: 60,
      cues: [
        'Apoya opcionalmente la espalda alta contra el poste de la Training Station 900.',
        'Sube la barra en arco limpio sin adelantar los hombros.',
        'Controla la bajada excéntrica en 3 segundos completos.'
      ],
      commonMistake: 'Doblar las muñecas o arquear la espalda para terminar la repetición.',
      svgType: 'bicep_curl',
      isCompound: false,
      alternatives: ['BRA_02', 'BRA_04']
    },
    {
      id: 'BRA_04',
      name: 'Curl Martillo con Mancuernas Ajustables',
      category: 'BRA',
      muscle: 'Braquiorradial y Braquial Anterior',
      equipment: '2 mancuernas ajustables (máx 10kg c/u)',
      pulleyRatio: null,
      defaultWeight: 8.0,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '2-0-1-1',
      restSeconds: 60,
      cues: [
        'Mantén las palmas enfrentadas entre sí (agarre neutro) durante todo el recorrido.',
        'Sube de forma simultánea o controlada manteniendo los hombros deprimidos.',
        'Pausa 1 segundo arriba para fortalecer codo y antebrazo.'
      ],
      commonMistake: 'Acortar la mitad inferior del movimiento sin extender el brazo.',
      svgType: 'bicep_curl',
      isCompound: false,
      alternatives: ['BRA_02', 'BRA_03']
    },

    // CORE (COR_01 a COR_03)
    {
      id: 'COR_01',
      name: 'Crunch Asistido Controlado en AB Perfect Evolution',
      category: 'COR',
      muscle: 'Recto Abdominal Superior y Medio',
      equipment: 'AB Perfect Evolution + Mat gris',
      pulleyRatio: null,
      defaultWeight: 0,
      unit: 'bw',
      defaultReps: 15,
      minReps: 12,
      maxReps: 20,
      defaultSets: 3,
      tempo: '2-0-1-2',
      restSeconds: 60,
      cues: [
        'Acomoda la espalda en los rodillos del AB Perfect Evolution sobre el mat gris.',
        'Exhala vaciando las costillas mientras enrollas el tronco vértebra por vértebra.',
        'Sostén 2 segundos en contracción máxima sin dejar que los resortes te devuelvan de golpe.'
      ],
      commonMistake: 'Rebotar con la asistencia de los resortes sin tensión muscular voluntaria.',
      svgType: 'core_crunch',
      isCompound: false,
      alternatives: ['COR_02', 'COR_03']
    },
    {
      id: 'COR_02',
      name: 'Elevación de Rodillas en Silla Romana',
      category: 'COR',
      muscle: 'Recto Abdominal Inferior y Oblicuos',
      equipment: 'Training Station 900 (Silla Romana)',
      pulleyRatio: null,
      defaultWeight: 0,
      unit: 'bw',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 3,
      tempo: '2-0-1-1',
      restSeconds: 60,
      cues: [
        'Apoya antebrazos y espalda firmemente en las almohadillas de la Training Station 900.',
        'Deprime los hombros lejos de las orejas y eleva las rodillas enrollando la pelvis.',
        'Baja controlado sin que las piernas oscilen hacia atrás.'
      ],
      commonMistake: 'Subir solo hasta 90° usando el psoas sin bascular la pelvis hacia el esternón.',
      svgType: 'roman_chair',
      isCompound: true,
      alternatives: ['COR_01', 'COR_03']
    },
    {
      id: 'COR_03',
      name: 'Plancha RKC y Dead-Bug Anti-Extensión',
      category: 'COR',
      muscle: 'Transverso Abdominal, Glúteos y Oblicuos',
      equipment: 'Mat gris + Kettlebell 6kg',
      pulleyRatio: null,
      defaultWeight: 6.0,
      unit: 'kg',
      defaultReps: 12,
      minReps: 10,
      maxReps: 16,
      defaultSets: 3,
      tempo: '3-1-1-1',
      restSeconds: 60,
      cues: [
        'Tumbado en el mat gris, sostén la kettlebell de 6 kg sobre el pecho con brazos rectos.',
        'Aplasta la zona lumbar contra el mat mientras extiendes una pierna a ras del suelo.',
        'Exhala fuerte durante 3 segundos en máxima extensión y alterna de pierna.'
      ],
      commonMistake: 'Permitir que se forme un túnel debajo de la espalda lumbar.',
      svgType: 'floor_core',
      isCompound: false,
      alternatives: ['COR_01', 'COR_02']
    },

    // CARDIO (CARDIO_01 a CARDIO_03)
    {
      id: 'CARDIO_01',
      name: 'Activación Térmica en Caminadora BH Fitness',
      category: 'CARDIO',
      muscle: 'Sistema Cardiovascular y Tobillo-Cadera',
      equipment: 'Caminadora BH Fitness',
      pulleyRatio: null,
      defaultWeight: 5.2,
      unit: 'km/h',
      defaultReps: 5,
      minReps: 5,
      maxReps: 5,
      defaultSets: 1,
      tempo: 'Continuo 5 min',
      restSeconds: 30,
      cues: [
        'Inicia a 4.5 km/h durante el primer minuto soltando hombros y mandíbula.',
        'Sube progresivamente a 5.2 - 5.8 km/h con braceo natural sin sujetarte del pasamanos.',
        'Respira por la nariz elevando la temperatura articular para la sesión.'
      ],
      commonMistake: 'Caminar colgado de las barras frontales encorvando la columna dorsal.',
      svgType: 'treadmill',
      isCompound: true,
      durationSeconds: 300,
      alternatives: ['CARDIO_02']
    },
    {
      id: 'CARDIO_02',
      name: 'Marcha Energética Zona 2 en Caminadora BH Fitness',
      category: 'CARDIO',
      muscle: 'Capacidad Aeróbica Mitocondrial (Zona 2)',
      equipment: 'Caminadora BH Fitness',
      pulleyRatio: null,
      defaultWeight: 6.0,
      unit: 'km/h',
      defaultReps: 12,
      minReps: 10,
      maxReps: 15,
      defaultSets: 1,
      tempo: 'Continuo 12 min',
      restSeconds: 60,
      cues: [
        'Mantén paso firme entre 5.6 y 6.4 km/h donde puedas hablar en frases cortas.',
        'Impulsa con el dedo gordo del pie al final de cada zancada activando glúteo.',
        'Mirada al frente alineando oreja, hombro y cadera.'
      ],
      commonMistake: 'Dar zancadas excesivamente largas golpeando fuerte con el talón.',
      svgType: 'treadmill',
      isCompound: true,
      durationSeconds: 720,
      alternatives: ['CARDIO_01']
    },
    {
      id: 'CARDIO_03',
      name: 'Enfriamiento Parasimpático en Caminadora BH Fitness',
      category: 'CARDIO',
      muscle: 'Retorno Venoso y Descenso de Frecuencia Cardíaca',
      equipment: 'Caminadora BH Fitness',
      pulleyRatio: null,
      defaultWeight: 3.8,
      unit: 'km/h',
      defaultReps: 3,
      minReps: 3,
      maxReps: 5,
      defaultSets: 1,
      tempo: 'Continuo 3 min',
      restSeconds: 20,
      cues: [
        'Ajusta la caminadora a 3.5 - 4.0 km/h para desacelerar gradualmente.',
        'Inhala por la nariz en 4 segundos y exhala suave en 6 segundos.',
        'Deja que las pulsaciones bajen por debajo de 105 lpm antes de bajar.'
      ],
      commonMistake: 'Detenerse en seco inmediatamente después del último esfuerzo.',
      svgType: 'treadmill',
      isCompound: false,
      durationSeconds: 180,
      alternatives: ['POST_03']
    },

    // POSTURA Y DESCOMPRESIÓN (POST_01 a POST_05)
    {
      id: 'POST_01',
      name: 'Chin-tucks (Retracción Cervical)',
      category: 'POST',
      muscle: 'Flexores Cervicales Profundos y Suboccipitales',
      equipment: 'Training Station 900 / Poste Vertical',
      pulleyRatio: null,
      defaultWeight: 0,
      unit: 'reps',
      defaultReps: 10,
      minReps: 10,
      maxReps: 12,
      defaultSets: 1,
      tempo: '1-3-1-1',
      restSeconds: 20,
      cues: [
        'De pie con columna erguida, desliza el mentón horizontalmente hacia atrás ("doble papada").',
        'Sostén 3 segundos sintiendo elongación en la base de la nuca sin inclinar la mirada.',
        'Corrige la postura de pantalla antes de cargar peso sobre los hombros.'
      ],
      commonMistake: 'Mirar hacia el suelo o hacia el techo en vez de deslizar el cráneo horizontal.',
      svgType: 'posture_neck',
      isCompound: false,
      durationSeconds: 60,
      alternatives: ['POST_02']
    },
    {
      id: 'POST_02',
      name: 'Cat-Cow (Movilidad Torácica Gato-Camello)',
      category: 'POST',
      muscle: 'Columna Torácica, Lumbar y Escápulas',
      equipment: 'Mat gris',
      pulleyRatio: null,
      defaultWeight: 0,
      unit: 'reps',
      defaultReps: 10,
      minReps: 8,
      maxReps: 12,
      defaultSets: 1,
      tempo: '2-2-2-2',
      restSeconds: 20,
      cues: [
        'En cuadrupedia sobre el mat gris, manos bajo hombros y rodillas bajo caderas.',
        'Exhala empujando el suelo y arqueando la espalda alta hacia el techo 2 segundos.',
        'Inhala abriendo el esternón al frente y movilizando la columna torácica.'
      ],
      commonMistake: 'Mover únicamente el cuello sin articular las vértebras dorsales.',
      svgType: 'posture_catcow',
      isCompound: false,
      durationSeconds: 75,
      alternatives: ['POST_01']
    },
    {
      id: 'POST_03',
      name: 'Dead Hang en Training Station 900',
      category: 'POST',
      muscle: 'Descompresión Intervertebral, Dorsal y Agarre',
      equipment: 'Training Station 900 (Barra Dominadas)',
      pulleyRatio: null,
      defaultWeight: 0,
      unit: 'seg',
      defaultReps: 30,
      minReps: 20,
      maxReps: 45,
      defaultSets: 1,
      tempo: 'Isométrico 30s',
      restSeconds: 30,
      cues: [
        'Sujeta la barra superior de la Training Station 900 y apoya suavemente la punta de los pies si lo necesitas.',
        'Relaja el abdomen bajo y deja que el peso de la pelvis descomprima las vértebras lumbares.',
        'Respira profundo hacia las costillas posteriores durante 30 segundos.'
      ],
      commonMistake: 'Contener la respiración o soltarse saltando bruscamente al suelo.',
      svgType: 'posture_hang',
      isCompound: false,
      durationSeconds: 45,
      alternatives: ['POST_04']
    },
    {
      id: 'POST_04',
      name: 'Estiramiento Pectoral y Escapular en TS 900',
      category: 'POST',
      muscle: 'Pectoral Menor, Mayor y Fascia Anterior',
      equipment: 'Training Station 900 (Columnas Verticales)',
      pulleyRatio: null,
      defaultWeight: 0,
      unit: 'seg',
      defaultReps: 30,
      minReps: 30,
      maxReps: 45,
      defaultSets: 1,
      tempo: 'Isométrico 30s/lado',
      restSeconds: 20,
      cues: [
        'Apoya el antebrazo a 90° contra la columna vertical de la Training Station 900.',
        'Adelanta el pie del mismo lado e inclina suavemente el esternón al frente.',
        'Mantén las costillas bajas para abrir el pectoral menor y revertir hombros redondeados.'
      ],
      commonMistake: 'Empujar la cabeza hacia adelante mientras se estira el hombro.',
      svgType: 'posture_chest',
      isCompound: false,
      durationSeconds: 60,
      alternatives: ['POST_03']
    },
    {
      id: 'POST_05',
      name: 'Estiramiento Psoas e Isquios en Mat',
      category: 'POST',
      muscle: 'Psoas Ilíaco, Recto Femoral e Isquiosurales',
      equipment: 'Mat gris',
      pulleyRatio: null,
      defaultWeight: 0,
      unit: 'seg',
      defaultReps: 30,
      minReps: 30,
      maxReps: 45,
      defaultSets: 1,
      tempo: 'Isométrico 30s/lado',
      restSeconds: 20,
      cues: [
        'En posición de caballero sobre el mat gris, contrae el glúteo de la pierna trasera en retroversión.',
        'Desplaza la cadera 3 cm adelante sintiendo liberación profunda en el psoas (30s).',
        'Extiende luego la rodilla delantera con espalda recta para elongar isquiosurales.'
      ],
      commonMistake: 'Hiperextender la columna lumbar en lugar de contraer el glúteo trasero.',
      svgType: 'posture_hip',
      isCompound: false,
      durationSeconds: 60,
      alternatives: ['POST_02']
    }
  ];

  const EXERCISES_BY_ID = {};
  EXERCISES.forEach(function (ex) {
    EXERCISES_BY_ID[ex.id] = ex;
  });

  const WORKOUT_ROTATIONS = {
    A: {
      id: 'A',
      name: 'Full-Body A — Tracción Vertical & Cadena Posterior',
      subtitle: 'Dorsal Ancho, Press Sentado 1.5:1, Peso Muerto Rumano y Core en TS 900',
      warmup: ['CARDIO_01', 'POST_01', 'POST_02'],
      main: ['ESP_01', 'PEC_01', 'PIE_01', 'PIE_04', 'HOM_01', 'COR_02'],
      expressMain: ['ESP_01', 'PIE_01'],
      cooldown: ['CARDIO_03', 'POST_03', 'POST_04', 'POST_05']
    },
    B: {
      id: 'B',
      name: 'Full-Body B — Calistenia TS 900 & Pierna Unilateral',
      subtitle: 'Sentadilla Búlgara, Dominadas/Fondos Progresivos, Deltoides Posterior y Bíceps',
      warmup: ['CARDIO_01', 'POST_01', 'POST_02'],
      main: ['PIE_03', 'ESP_04', 'PEC_02', 'HOM_04', 'BRA_03', 'COR_01'],
      expressMain: ['PIE_03', 'PEC_02'],
      cooldown: ['CARDIO_03', 'POST_03', 'POST_04', 'POST_05']
    },
    C: {
      id: 'C',
      name: 'Full-Body C — Tracción Horizontal, Sentadilla & Cadena Glútea',
      subtitle: 'Remo en Polea, Goblet Squat, Hip Bridge con Barra, Pec Deck y Tríceps',
      warmup: ['CARDIO_01', 'POST_01', 'POST_02'],
      main: ['ESP_03', 'PIE_02', 'PEC_03', 'PIE_06', 'BRA_01', 'COR_03'],
      expressMain: ['ESP_03', 'PIE_02'],
      cooldown: ['CARDIO_03', 'POST_03', 'POST_04', 'POST_05']
    }
  };

  function getExerciseById(id) {
    return EXERCISES_BY_ID[id] || null;
  }

  function getExercisesByCategory(category) {
    if (!category || category === 'all') {
      return EXERCISES.slice();
    }
    return EXERCISES.filter(function (ex) {
      return ex.category === category;
    });
  }

  function getNextRotationKey(currentKey) {
    if (currentKey === 'A') return 'B';
    if (currentKey === 'B') return 'C';
    return 'A';
  }

  global.TitanDB = {
    NOMINAL_PLATE_LB: NOMINAL_PLATE_LB,
    NOMINAL_PLATE_KG: NOMINAL_PLATE_KG,
    PULLEY_RATIOS: PULLEY_RATIOS,
    GOLD_GYM_PLATES: GOLD_GYM_PLATES,
    CALISTHENICS_PHASES: CALISTHENICS_PHASES,
    EXERCISES: EXERCISES,
    EXERCISES_BY_ID: EXERCISES_BY_ID,
    WORKOUT_ROTATIONS: WORKOUT_ROTATIONS,
    getEffectiveWeightKg: getEffectiveWeightKg,
    getPlateForEffectiveKg: getPlateForEffectiveKg,
    getExerciseById: getExerciseById,
    getExercisesByCategory: getExercisesByCategory,
    getNextRotationKey: getNextRotationKey
  };
})(typeof window !== 'undefined' ? window : globalThis);
