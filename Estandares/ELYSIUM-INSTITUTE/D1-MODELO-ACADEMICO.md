# Modelo Académico
### Elysium λ Institute of Development & Research
### Documento D1 · v1.0.0 · Agosto de 2026

> **Cómo leer este documento.** Aquí se explica **por qué** el Instituto enseña como
> enseña. La Parte I fija la fundamentación científica: cada decisión de diseño se
> declara junto a la evidencia que la sostiene, para que pueda discutirse y, si
> procede, refutarse. La Parte II describe la maquinaria concreta del Ciclo λ, minuto a
> minuto. La Parte III regula el uso de la inteligencia artificial, que es la parte más
> delicada del modelo. La Parte IV trata la comunidad y la permanencia. La Parte V es
> el aseguramiento de la calidad docente.
>
> Se subordina a la Carta (D0) y gobierna el plan de estudios (D2), el reglamento de
> evaluación (D3) y el syllabus (D4).
>
> **Nota epistemológica.** Las referencias citadas son el estado del conocimiento tal
> como el Instituto lo entiende. Ninguna es dogma. El art. 18 de la Carta obliga a
> medir el propio desempeño; si los datos contradicen alguna decisión de la Parte I, se
> reforma la decisión, no se ocultan los datos.

---

# PARTE I · FUNDAMENTACIÓN CIENTÍFICA

## 1 · El problema que este modelo resuelve

El programa dispone de **cuatro horas síncronas por semana** y de estudiantes que
trabajan o estudian de lunes a viernes, repartidos en catorce husos horarios, con
conectividad desigual y sin experiencia previa de programación. En esas condiciones,
tres modos de enseñanza fracasan de forma predecible:

1. **La clase magistral en directo.** Consume la única hora en que el docente está
   disponible en aquello que el estudiante puede hacer solo: escuchar.
2. **El curso grabado autoadministrado.** La ausencia de presencia docente y de
   compromiso social produce abandonos masivos. La motivación no es un rasgo del
   estudiante: es un producto del diseño.
3. **El bootcamp de inmersión total.** Excluye por definición a quien no puede dejar de
   trabajar, es decir, a la mayoría del público al que el art. 16 de la Carta obliga a
   servir.

El modelo responde con una tesis: **la hora síncrona se reserva para lo que sólo puede
ocurrir en compañía**, esto es, la producción con corrección inmediata, la discusión de
decisiones de diseño y la articulación en voz alta del propio razonamiento. Todo lo
demás se desplaza fuera de ella, antes y después.

## 2 · Los once mecanismos y sus decisiones de diseño

Cada fila declara el mecanismo, la evidencia que lo respalda, la decisión que el
Instituto adopta y el lugar donde esa decisión se observa. Las decisiones son
verificables: si una no se cumple en el syllabus, el syllabus está mal.

### 2.1 · Aula invertida sin recorte de tiempo síncrono

| | |
|---|---|
| **Mecanismo** | Trasladar la exposición inicial fuera del aula libera el tiempo compartido para práctica y discusión. |
| **Evidencia** | El metaanálisis de van Alten, Phielix, Janssen y Kester (2019, *Educational Research Review* 28, k = 114) encuentra un efecto positivo pequeño sobre los resultados y ninguno sobre la satisfacción. Sus análisis de moderadores son lo informativo: el efecto es **mayor cuando el tiempo presencial no se reduce** y **mayor cuando se añaden cuestionarios**. |
| **Decisión λ** | Se invierte el aula **sin recortar un minuto** de las cuatro horas síncronas, y se añade **un cuestionario obligatorio** al cierre de cada sesión teórica. El trabajo previo no sustituye a la clase: la habilita. |
| **Dónde se ve** | §4 y D4, bloques *Antes* y quices `Q01`–`Q15`. |

> **Consecuencia que el Instituto acepta.** El mismo metaanálisis indica que invertir el
> aula **no mejora la satisfacción**. El modelo puede resultar más exigente y menos
> cómodo que un curso grabado, y así se comunica en la convocatoria. No se vende
> comodidad.

### 2.2 · Práctica de recuperación y espaciamiento

| | |
|---|---|
| **Mecanismo** | Recuperar información de la memoria consolida más que releerla; distribuir la práctica consolida más que concentrarla. |
| **Evidencia** | Roediger y Karpicke (2006) sobre el efecto de examen; Dunlosky, Rawson, Marsh, Nathan y Willingham (2013, *Psychological Science in the Public Interest* 14-1) clasifican **práctica de recuperación** y **práctica distribuida** como las dos únicas técnicas de **utilidad alta** entre diez evaluadas. |
| **Decisión λ** | Quiz de recuperación al cierre de cada sábado, de **producción** y no de opción única. Cada quiz incluye **tres ítems de semanas anteriores** con espaciamiento creciente. Ninguna sesión repasa: recupera. |
| **Dónde se ve** | D3 §5 y campo *espaciado* de cada quiz en D4. |

### 2.3 · Carga cognitiva y ejemplos resueltos con desvanecimiento

| | |
|---|---|
| **Mecanismo** | La memoria de trabajo del novato se satura si se le pide resolver antes de haber visto resolver. El andamiaje debe retirarse a medida que crece la pericia, porque mantenerlo perjudica al experto. |
| **Evidencia** | Teoría de la carga cognitiva de Sweller; efecto del ejemplo resuelto; efecto de reversión por pericia (Kalyuga y cols., 2003); modelo 4C/ID de van Merriënboer y Kirschner. |
| **Decisión λ** | Secuencia de desvanecimiento en cuatro pasos: ejemplo completo → ejemplo con huecos → problema de completar → problema abierto. En el Nivel I el 60 % de la práctica es de los dos primeros tipos; en el Nivel III lo es el 10 %. |
| **Dónde se ve** | §5.2 y campo *Andamiaje* de cada semana en D4. |

### 2.4 · Leer código antes de escribirlo: PRIMM

| | |
|---|---|
| **Mecanismo** | El novato que escribe antes de saber leer programa por imitación superficial. Predecir, ejecutar e investigar código ajeno antes de modificarlo construye el modelo mental de la máquina. |
| **Evidencia** | Marco **PRIMM** (Predict–Run–Investigate–Modify–Make) de Sentance y Waite, con base sociocultural vygotskiana, y su evaluación con profesorado (SIGCSE 2019). |
| **Decisión λ** | Todo laboratorio empieza con **predicción escrita** sobre código no ejecutado. La predicción se registra: es espejo metacognitivo para el estudiante y dato para la investigación del profesorado. |
| **Dónde se ve** | D4, bloque `00:00–00:15` de cada domingo. |

> **Por qué PRIMM importa más aquí que en un curso convencional.** Este programa forma a
> quien **dirigirá agentes**, no a quien escribirá el código a mano. La destreza central
> del egresado es exactamente la primera letra de PRIMM: **leer código ajeno y predecir
> qué hace**. El código que tendrá delante durante el resto de su vida profesional lo
> habrá escrito una máquina.

### 2.5 · Problemas de Parsons como evaluación de bajo coste

| | |
|---|---|
| **Mecanismo** | Ordenar bloques desordenados evalúa la comprensión de la estructura sin el coste cognitivo de la sintaxis. |
| **Evidencia** | Informe del grupo de trabajo ITiCSE 2022 *Parsons Problems and Beyond*: se resuelven en menos tiempo que escribir código desde cero **sin sacrificar el aprendizaje** y permiten calificación más fiable. Las variantes con desvanecimiento mejoran la instrucción de patrones. |
| **Decisión λ** | Los quices usan **problemas de Parsons con desvanecimiento** como formato principal. Reservan el tiempo escaso del estudiante para pensar, no para pelear con puntos y comas. |
| **Dónde se ve** | D3 §5. |

### 2.6 · Aprendizaje cognitivo: hacer visible el pensamiento del experto

| | |
|---|---|
| **Mecanismo** | La programación es un oficio cuyo trabajo real ocurre dentro de la cabeza del experto. El aprendizaje cognitivo lo externaliza mediante modelado, entrenamiento, andamiaje, articulación, reflexión y exploración. |
| **Evidencia** | Collins, Brown y Newman (1989), *Cognitive Apprenticeship*. |
| **Decisión λ** | El docente programa en vivo **incluyendo sus errores** y verbalizando sus dudas; prohibido pegar código pre-escrito. El estudiante narra su razonamiento en voz alta durante los laboratorios en parejas. El error del docente en directo es material didáctico, no un accidente. |
| **Dónde se ve** | §4.2 y Anexo A. |

### 2.7 · Instrucción entre pares

| | |
|---|---|
| **Mecanismo** | Ante una pregunta conceptual difícil, discutir con un par que sostiene otra respuesta produce más aprendizaje que escuchar la explicación correcta. |
| **Evidencia** | Peer Instruction de Mazur; su replicación en informática por Porter, Bailey Lee y Simon, con reducción documentada de tasas de fracaso en cursos introductorios. |
| **Decisión λ** | Los 40 minutos finales del sábado son instrucción entre pares con protocolo fijo: voto individual → discusión en parejas → segundo voto → cierre. Se registran ambos votos: el desplazamiento entre uno y otro mide la calidad de la pregunta. |
| **Dónde se ve** | §4.2 y bloque de pares de cada sábado en D4. |

### 2.8 · Fracaso productivo antes de la instrucción

| | |
|---|---|
| **Mecanismo** | Intentar y fallar en un problema antes de recibir la explicación prepara el terreno conceptual y mejora la transferencia, aunque el intento no llegue a la solución. |
| **Evidencia** | Programa de investigación de Kapur sobre *productive failure*. |
| **Decisión λ** | Se usa **de forma selectiva y no como norma**: sólo en los cuatro puntos donde el concepto tiene una intuición previa errónea documentada. El fracaso productivo con carga cognitiva alta y novatos absolutos es contraproducente, y el Instituto lo acota. |
| **Dónde se ve** | Semanas **4, 7, 10 y 11** del D4. |

### 2.9 · Dominio con reintento, no promedio con arrastre

| | |
|---|---|
| **Mecanismo** | Si la unidad *n+1* depende de la *n*, aprobar la *n* con 71 arrastra una deuda que se acumula hasta el colapso. |
| **Evidencia** | Bloom (1984) sobre el problema de las dos sigmas y la tradición de *mastery learning* de Guskey. El Instituto adopta el mecanismo **sin suscribir la magnitud del efecto**: la cifra de dos desviaciones típicas no ha sido replicada de forma robusta y no se usa como argumento de difusión (Carta, art. 20). |
| **Decisión λ** | Todo laboratorio admite **reintento hasta alcanzar el criterio**, con techo decreciente (100 / 85 / 70) y fecha límite dura. Las **compuertas** no admiten arrastre. |
| **Dónde se ve** | D3 §14 y D7 §6. |

### 2.10 · Alineamiento constructivo

| | |
|---|---|
| **Mecanismo** | Resultados de aprendizaje, actividades y evaluación deben apuntar al mismo verbo y al mismo nivel cognitivo. |
| **Evidencia** | Biggs, alineamiento constructivo; taxonomía SOLO. |
| **Decisión λ** | Cada semana declara sus códigos `RA`, y la matriz del D2 §6 cruza cada uno con la actividad que lo desarrolla, el instrumento que lo mide y **su nivel de logro**. Ningún `RA` queda sin instrumento; ningún instrumento mide lo que ningún `RA` declara. |
| **Dónde se ve** | D2 §5.9 y §6. |

### 2.11 · Retroalimentación que alimenta hacia adelante

| | |
|---|---|
| **Mecanismo** | La retroalimentación sólo produce aprendizaje si el estudiante puede actuar sobre ella en la tarea siguiente. Una nota al final del curso no es retroalimentación: es un veredicto. |
| **Evidencia** | Hattie y Timperley (2007), modelo de las tres preguntas; Nicol y Macfarlane-Dick (2006), principios de la evaluación formativa que sostiene la autorregulación. |
| **Decisión λ** | Toda retroalimentación se emite en **siete días naturales** y en formato de tres campos obligatorios: *qué cumple el criterio*, *qué no lo cumple y por qué*, *qué acción concreta lo corregiría*. Prohibidas las valoraciones sin acción. |
| **Dónde se ve** | D3, Anexo I. |

## 3 · Lo que este modelo deliberadamente no hace

Declarar los límites es parte del rigor.

- **No promete personalización algorítmica.** No hay motor adaptativo. La adaptación la
  hace un docente humano que conoce a diez personas y su código.
- **No usa gamificación por puntos, insignias ni rachas.** Compiten con la motivación
  autónoma que el §8 busca construir.
- **No aplica vigilancia algorítmica de exámenes** (Carta, art. 64.3). La integridad se
  resuelve con defensa oral, que además es formativa.
- **No enseña un marco de trabajo de moda como eje.** El eje es la plataforma web y el
  criterio de arquitectura. Los marcos son herramienta subordinada y sustituible.
- **No asegura empleo.** Asegura artefacto, auditoría y emprendimiento lanzado.
- **No escala, y no pretende hacerlo.** Diez personas por generación y una sola aula
  simultánea (Carta, art. 46). Un modelo que depende de que el docente conozca el código
  de cada estudiante no se convierte en masivo sin dejar de ser lo que es.

---

# PARTE II · LA MAQUINARIA: EL CICLO λ

## 4 · Estructura de la semana

### 4.1 · Las cuatro horas de clase y las cuatro de estudio

Conviene dejarlo escrito sin ambigüedad, porque es la fuente de malentendido más
frecuente al describir el programa:

> **El Instituto imparte cuatro horas de clase a la semana.** Dos el sábado y dos el
> domingo, en directo, con el docente presente. Ésa es la totalidad del tiempo lectivo
> síncrono y no hay más.
>
> **El estudiante dedica otras cuatro horas por su cuenta.** Media hora antes de cada
> sesión, media hora de quiz el sábado, y entre una y dos horas el domingo para llevar
> lo aprendido a su propio proyecto. Ese tiempo **no es opcional ni es tarea**: es la
> mitad del método.

```text
        ANTES (asíncrono)        DURANTE (síncrono)         DESPUÉS (asíncrono)
        ─────────────────        ──────────────────         ───────────────────
SÁBADO  30 min · micro-guía  →   120 min · concepto     →   30 min · quiz de
        + 3 predicciones         20' dudas                  recuperación con
                                 60' modelado en vivo       ítems espaciados
                                 40' instrucción entre pares

DOMINGO 30 min · entorno     →   120 min · laboratorio  →   60–90 min ·
        listo + predicción       15' reto y predicción      TRANSFERENCIA al
        escrita del código       90' construcción           proyecto propio
                                 15' validación y entrega   + empuje al repositorio
```

Si el trabajo asíncrono se suprimiera y quedaran sólo las cuatro horas de clase, el
Ciclo λ dejaría de funcionar: no habría predicciones que abrir el sábado, no habría
recuperación espaciada y, sobre todo, **no habría Transferencia**, que es el mecanismo
por el que quince domingos producen un emprendimiento real en lugar de quince
ejercicios sueltos.

### 4.2 · Sábado · sesión conceptual (120 minutos)

| Tramo | Duración | Qué ocurre | Regla dura |
|---|---|---|---|
| **S-1 · Apertura y dudas** | 20 min | Se resuelven las dudas del *Antes*. El docente abre con las tres predicciones erróneas más frecuentes. | Nunca se empieza explicando: se empieza escuchando. |
| **S-2 · Modelado en vivo** | 60 min | Programación o diagramación en directo, con errores reales, verbalizando el razonamiento y las alternativas descartadas. | Prohibido pegar código pre-escrito. En el Nivel I, prohibido todo asistente en la pantalla de proyección. |
| **S-3 · Instrucción entre pares** | 40 min | Pregunta conceptual difícil → voto individual → 5 min en parejas → segundo voto → cierre. | Se registran ambos votos. Si el primer voto acierta por encima del 80 %, la pregunta era mala y se sustituye. |

**Cierre.** El docente enuncia en una frase el criterio de éxito del laboratorio del día
siguiente. Los estudiantes salen sabiendo qué van a construir.

### 4.3 · Domingo · laboratorio (120 minutos)

| Tramo | Duración | Qué ocurre | Regla dura |
|---|---|---|---|
| **L-1 · Reto y predicción** | 15 min | Se presenta el reto y el código de partida. Cada estudiante escribe su **predicción** antes de ejecutarlo. | Nadie ejecuta antes de predecir. La predicción se envía y queda registrada. |
| **L-2 · Construcción** | 90 min | Producción activa. El docente circula por salas, entrena, no resuelve. Parejas con rotación de rol cada 20 min. | El docente **no toca el teclado del estudiante**. Pregunta, no dicta. |
| **L-3 · Validación y entrega** | 15 min | Ejecución de la batería: pruebas automatizadas, `axe`, Lighthouse, navegación por teclado. Entrega inicial al repositorio. | No se entrega nada que no pase la batería. Un laboratorio rojo se reintenta. |

**Cierre.** Enunciado explícito de la **Transferencia**: qué parte exacta del proyecto
propio se toca esta semana y con qué criterio de aceptación.

### 4.4 · La Transferencia como columna vertebral

Es el mecanismo que convierte quince laboratorios sueltos en un emprendimiento real. Su
regla no admite excepción:

> **Lo que se aprende el domingo se aplica el domingo al proyecto propio, no a un
> ejercicio de juguete.**

El laboratorio usa un dominio neutro común para que el reto sea comparable entre
estudiantes y evaluable con la misma batería. La Transferencia lo traslada al dominio
real de cada persona. La diferencia entre ambos es el espacio donde ocurre la
transferencia de aprendizaje, y por eso se evalúa por separado (D3 §7).

## 5 · Secuenciación didáctica

### 5.1 · La secuencia PRIMM-λ

| Fase | Minutos | Actividad |
|---|---|---|
| **P · Predecir** | 15 | Predicción escrita sobre código no ejecutado. |
| **R · Ejecutar** | 10 | Ejecución y contraste con la predicción. Se nombra la discrepancia. |
| **I · Investigar** | 20 | Trazado, anotación, identificación de la línea responsable, uso del depurador. |
| **M · Modificar** | 30 | Cambios dirigidos con objetivo declarado, de menor a mayor alcance. |
| **M · Crear** | 45 | Construcción propia del artefacto de la semana. |

### 5.2 · Escalera de andamiaje y su desvanecimiento

| Nivel | Formato de la práctica | Nivel I | Nivel II | Nivel III |
|---|:---:|:---:|:---:|:---:|
| **A1** | Ejemplo resuelto completo, anotado | 35 % | 10 % | 0 % |
| **A2** | Ejemplo con huecos | 25 % | 20 % | 5 % |
| **A3** | Problema de Parsons con desvanecimiento | 20 % | 15 % | 5 % |
| **A4** | Problema con especificación y pruebas dadas | 15 % | 40 % | 40 % |
| **A5** | Problema abierto con especificación propia | 5 % | 15 % | 50 % |

La retirada del andamiaje es **una decisión con calendario**, no una consecuencia de que
el docente se canse de dar ejemplos. La columna del Nivel III con 50 % en A5 es lo que
hace que el trabajo final sea genuinamente del estudiante.

### 5.3 · Entrelazado de los hilos

Los tres hilos del programa (interfaz y lógica, datos e IA, negocio) **no se enseñan en
bloques estancos**. El caso más deliberado es la **semana 5**: el sábado se estudia la
anatomía de un modelo de lenguaje y el domingo se construye un analizador de tokens en
JavaScript puro, sin asistencia. La teoría de la IA nunca ocupa un domingo entero,
porque una semana sin programar en un curso de quince produce decaimiento medible de una
destreza recién adquirida.

---

# PARTE III · LA INTELIGENCIA ARTIFICIAL EN EL APRENDIZAJE

## 6 · La Escalera de Uso de IA

### 6.1 · Por qué existe

La evidencia disponible sobre modelos generativos y programadores novatos converge en un
hallazgo incómodo: **el efecto no es uniforme, es divergente**. El trabajo de Prather y
colaboradores (*The Widening Gap: The Benefits and Harms of Generative AI for Novice
Programmers*, ICER 2024) documenta que los estudiantes con buena regulación
metacognitiva mejoran su desempeño con asistencia generativa, mientras que los que
tienen dificultades metacognitivas resultan perjudicados: sobreestiman su desempeño y
terminan la tarea con **ilusión de competencia**. La literatura posterior ha nombrado el
fenómeno como *deuda epistémica* y ha documentado descarga cognitiva, pereza
metacognitiva y dependencia. Los estudios sobre asistentes en el editor sitúan la
aceptación de sugerencias por parte de novatos en un rango amplio, aproximadamente del
10 % al 53 %, lo que indica una relación con la herramienta muy poco regulada.

De ahí la posición del Instituto, que no es ni prohibicionista ni entusiasta:

> La IA es la herramienta central del oficio que enseñamos y por eso hay que enseñarla
> en serio. Enseñarla en serio significa que **el estudiante primero construye el
> criterio que le permitirá dirigir y juzgar la salida del modelo**, y sólo entonces se
> le entrega el modelo.

### 6.2 · La escalera no restringe: habilita

De la formulación depende cómo se entiende el programa entero. El **Nivel I es de nivel
N0: cinco semanas sin ninguna asistencia de IA para producir código**. Eso no existe
para proteger al estudiante de la IA: existe para **cualificarlo** para usarla a fondo.

El perfil que este programa forma no es el de quien escribe código, sino el de quien
**especifica, dirige, audita y responde** por un sistema construido en gran parte por
agentes (D2 §3). Ese perfil exige exactamente tres cosas, y las tres se construyen antes
de abrir la herramienta:

| Lo que hace falta | Por qué no se puede delegar | Dónde se construye |
|---|---|---|
| **Leer código y detectar que está mal** | Quien no puede leerlo acepta cualquier cosa, y entonces no dirige: obedece. | Semanas 1 a 5, a nivel **N0** |
| **Saber cómo piensa el modelo** | Sin entender tokenización, ventana de contexto y alucinación, no se sabe cuándo desconfiar. | Semana 5 |
| **Decidir la estructura de datos** | Es la decisión de la que dependen todas las demás, y un agente la toma sin conocer el negocio. | Semana 8, a nivel **N0** |

### 6.3 · Los cinco niveles

| Nivel | Nombre | Qué se permite | Qué se prohíbe | Declaración |
|:---:|---|---|---|:---:|
| **N0** | **Cerrado** | Nada. Sin asistentes, sin autocompletado, sin chat. | Toda herramienta generativa. | No aplica |
| **N1** | **Consulta conceptual** | Preguntar por conceptos, analogías, glosario. | Pedir código, pedir la solución, pegar el enunciado. | Obligatoria |
| **N2** | **Diagnóstico asistido** | Pegar un mensaje de error y pedir su **interpretación**. | Pedir el arreglo. La corrección la escribe la persona. | Obligatoria + traza |
| **N3** | **Dirección de agentes en el editor** | Encargar a un agente avanzado tareas de varios pasos sobre el propio repositorio: construir, refactorizar, documentar. **Es el nivel donde vive la mayor parte del trabajo del programa.** | Delegar la arquitectura, el modelo de datos o la regla de negocio. Aceptar una sola línea sin haberla leído. | Obligatoria + revisión |
| **N4** | **Delegación supervisada sobre sistemas reales** | Agentes que **actúan por sí mismos**: se ejecutan en el servidor, escriben en la base de datos, se comunican con terceros. | Desplegar sin auditar. Cualquier acción con efecto externo sin aprobación humana registrada. | Obligatoria + auditoría + carta de límites |

> ### Dónde está de verdad la frontera entre N3 y N4
>
> No está en si la herramienta se llama «agente». Casi todo asistente de programación es
> hoy agéntico, y fingir lo contrario sería enseñar una realidad que no existe. La
> frontera está en **qué puede tocar el agente sin que un humano lo apruebe**:
>
> - En **N3** el agente escribe **texto en un editor** que la persona lee, acepta o
>   rechaza antes de que exista. Su radio de acción es un archivo del repositorio y su
>   peor consecuencia es un mal *commit*, que se revierte.
> - En **N4** el agente **ejecuta acciones con efecto fuera del editor**: manda un
>   correo, cobra, modifica un documento en producción. Su peor consecuencia no se
>   revierte con `git`.

### 6.4 · Progresión a lo largo del programa

| Bloque | Nivel máximo | Razón |
|---|:---:|---|
| **Nivel I · semanas 1–5** | **N0** | Cinco semanas sin ninguna asistencia. Es donde se construye el criterio. La IA se estudia como **objeto**, no se usa como herramienta. |
| **Nivel II · semanas 6–10** | **N3** | Dirección de agentes en el editor y bases de datos. Aquí vive la mayor parte del trabajo. |
| **Nivel III · semanas 11–15** | **N4** | Agentes que actúan sobre sistemas reales, con carta de límites y auditoría. |
| **Diseño del modelo de datos (semana 8)** | **N0** | Aunque ocurre en el Nivel II. Ver más abajo. |
| **Quices, Defensas de Autoría y defensa final** | **N0** | Siempre, sin excepción. |

**La excepción que sostiene el Nivel II.** Abrir el agente sería peligroso si con él se
pudiera delegar el diseño. Por eso la decisión estructural del programa, el **modelo de
datos**, se toma en papel, a nivel **N0**, y se defiende oralmente en la compuerta G2. La
regla operativa es breve: *la IA puede escribir código; no puede decidir la
arquitectura, el modelo de datos ni la regla de negocio.*

### 6.5 · Los tres contrapesos

Permitir el uso sin contrapesos es delegar. El Instituto aplica tres, inseparables de la
Escalera:

1. **Declaración obligatoria** (`AI-USE.md`). Cada entrega incluye qué modelo se usó,
   para qué, qué prompts fueron decisivos, qué se aceptó, qué se rechazó y por qué.
   Declarar no penaliza; ocultar sí (Carta, art. 57).
2. **Defensa Aleatoria de Autoría** (D3 §10). Diez minutos, sin aviso, con cámara:
   explique este bloque, cambie este comportamiento en vivo, justifique esta decisión. Es
   el único mecanismo que discrimina de verdad entre comprender y obtener, y funciona
   igual si la fuente fue un compañero, un foro o un modelo.
3. **Guion metacognitivo obligatorio antes de invocar al modelo.** Antes de cada consulta
   de nivel N2 o superior, el estudiante escribe tres líneas: *qué creo que pasa*, *qué he
   probado*, *qué espero obtener*. Las intervenciones basadas en guiones metacognitivos
   son la vía más prometedora para mitigar la deuda epistémica.

> **El muro de carga.** Cuando la mayor parte del código la escribe un agente, el único
> mecanismo que separa a un arquitecto de alguien que no entiende su propio proyecto es
> la Defensa Aleatoria de Autoría. Si ese instrumento se relaja, el título de arquitecto
> queda hueco y el programa deja de ser defendible. Es, por diseño, lo último que puede
> negociarse.

### 6.6 · Enseñar la IA como objeto de estudio

Además de usarla, el programa la estudia en la semana 5: anatomía de un modelo de
lenguaje, mecanismos de atención, tokenización y ventana de contexto, latencia y coste
de inferencia, sesgos, alucinación, límites de verificabilidad, y diferencia entre
familias propietarias y abiertas. Quien integra modelos en infraestructura de clientes
debe saber **cuándo el modelo no debe usarse**, y esa competencia no se adquiere
usándolo: se adquiere estudiándolo.

---

# PARTE IV · COMUNIDAD, MOTIVACIÓN Y PERMANENCIA

## 7 · Las tres presencias

El Instituto adopta el marco de **Comunidad de Indagación** de Garrison, Anderson y
Archer (2000):

| Presencia | Definición | Cómo se produce aquí |
|---|---|---|
| **Cognitiva** | Capacidad de construir significado mediante indagación sostenida. | El ciclo PRIMM-λ y la instrucción entre pares. |
| **Social** | Proyectarse como persona real ante los demás. | Aula de 10 a 15 personas, parejas rotativas semanales, revisión cruzada de proyectos, Demo Day público. Con ese tamaño el docente conoce el código de cada estudiante, que es la condición de todo lo demás. |
| **Docente** | Diseño, facilitación y dirección del proceso. | Syllabus público y congelado, retroalimentación en 7 días, presencia del docente circulando en los laboratorios. |

## 8 · Motivación y permanencia

### 8.0 · El problema propio de un programa gratuito

La gratuidad elimina la barrera económica, que es su razón de ser, pero elimina también
el compromiso financiero, que en los programas de pago actúa como un ancla poco elegante
y bastante eficaz. Un programa gratuito debe construir otra, de forma deliberada.

| Ancla | Cómo opera |
|---|---|
| **Escasez y selección** | Diez plazas adjudicadas con rúbrica pública entre muchas solicitudes. Quien entra sabe que otra persona no entró. |
| **Compromiso explícito y firmado** | El Compromiso λ se firma con nombre y se lee en voz alta en la primera sesión. Es un contrato moral, no comercial. |
| **Visibilidad del propio avance** | El proyecto es suyo y crece cada domingo. Abandonar cuesta un producto propio, no una matrícula. |
| **Deuda con el grupo** | Con diez personas, la ausencia de una se nota en la misma sesión. |
| **Horizonte corto** | Son dieciséis semanas, no doce meses. El final es visible desde el primer día. |

Las metas de retención se fijan altas (D5 §26) precisamente porque la selección es
estricta y el grupo pequeño. Si aun así la retención cae, la conclusión no será que los
estudiantes fallaron: será que estas cinco anclas no bastan, y habrá que decirlo por
escrito (Carta, art. 18).

### 8.1 · Protocolo de riesgo de abandono

Se activa cuando concurren **dos** de estas señales en una misma semana: ausencia sin
aviso, entrega no realizada, quiz por debajo de 50, o ausencia de actividad en el
repositorio durante 10 días.

| Momento | Acción | Responsable |
|---|---|---|
| **T+0** | Mensaje privado, no automatizado, sin tono de reproche. | Docente |
| **T+3 días** | Videollamada de 15 min. Se pregunta por circunstancias, no por rendimiento. | Docente |
| **T+7 días** | Plan de recuperación escrito con nuevas fechas y alcance reducido si procede. | Dirección Académica |
| **T+14 días** | Oferta formal de **traslado a la generación siguiente** sin coste ni demérito. | Secretaría |

El traslado es un resultado aceptable. El abandono silencioso no lo es. Con tres
generaciones al año, la siguiente empieza en pocas semanas, lo que convierte el traslado
en una opción real y no en una promesa vacía.

---

# PARTE V · ASEGURAMIENTO DE LA CALIDAD DOCENTE

## 9 · Instrumentos

| Instrumento | Frecuencia | Quién | Qué mide | Publicidad |
|---|---|---|---|---|
| **Encuesta de percepción λ** (12 ítems) | Semanas 8 y 16 | Estudiantes | Claridad, carga, utilidad de la retroalimentación, pertenencia | Agregada, pública |
| **Observación de aula por par** | 1 por generación | Docente par o tutor | Cumplimiento del guion de sesión (Anexo A) | Confidencial |
| **Auditoría de retroalimentación** | Mensual | Dirección Académica | Plazo de 7 días y presencia de los 3 campos | Agregada |
| **Analítica de aprendizaje** | Continua | Secretaría | Asistencia, entrega, reintentos, desplazamiento de voto en pares | Agregada, anonimizada |
| **Tasa de éxito por semana** | Continua | Dirección Académica | % que alcanza el criterio del laboratorio en primer intento | Pública |

**Umbral de intervención curricular.** Si en una semana **menos del 60 %** alcanza el
criterio en primer intento, esa semana se marca como **defectuosa por diseño**, no por
los estudiantes, y su rediseño es obligatorio antes de la generación siguiente. Con tres
generaciones al año, el ciclo de corrección es de cuatro meses en lugar de doce: es la
ventaja pedagógica más importante del calendario.

## 10 · Indicadores públicos

En cumplimiento del art. 18 de la Carta se publican cada año: postulaciones, admisiones,
retención, graduación, distribución de calificaciones, tasa de superación de la Auditoría
Técnica en primer intento y coste real del programa. La metodología de cálculo se publica
junto con las cifras y no cambia entre periodos sin nota explicativa.

---

# ANEXOS

## Anexo A · Guion de sesión del docente

**Sábado**

```text
□ ANTES DE ENTRAR
  □ Leer las predicciones del trabajo previo y anotar los 3 errores más frecuentes
  □ Preparar 2–3 preguntas conceptuales con distractores plausibles
  □ Desactivar todo asistente de IA en el editor de proyección
  □ Comprobar subtitulado automático y grabación

□ 00:00–00:20  APERTURA
  □ Abrir con los errores frecuentes, no con la teoría
  □ Nombrar quién preguntó qué (reconocimiento nominal)

□ 00:20–01:20  MODELADO EN VIVO
  □ Escribir desde cero, en pantalla, a velocidad legible
  □ Verbalizar: «podría hacerlo de dos formas… elijo esta porque…»
  □ Dejar vivir al menos un error real y depurarlo delante de todos
  □ Pausa de 60 s cada 15 min para preguntas por chat

□ 01:20–02:00  INSTRUCCIÓN ENTRE PARES
  □ Pregunta → voto 1 → parejas 5 min → voto 2 → cierre
  □ Registrar ambos votos
  □ Si voto 1 acierta >80 %, descartar la pregunta y anotarlo

□ CIERRE
  □ Una frase: «mañana ustedes van a construir ___ y estará bien cuando ___»
```

**Domingo**

```text
□ 00:00–00:15  RETO Y PREDICCIÓN
  □ Mostrar el código de partida SIN ejecutarlo
  □ Recoger predicciones escritas antes de la primera ejecución

□ 00:15–01:45  CONSTRUCCIÓN
  □ Rotar salas cada 10 min; rotar rol conductor/navegante cada 20 min
  □ NO tocar el teclado del estudiante. Preguntar: «¿qué esperabas que pasara?»
  □ Anotar los 3 atascos más comunes para el informe semanal

□ 01:45–02:00  VALIDACIÓN
  □ Ejecutar pruebas, axe, Lighthouse y recorrido por teclado en pantalla
  □ Confirmar entrega en repositorio de cada estudiante

□ CIERRE
  □ Enunciar la Transferencia con su criterio de aceptación
```

## Anexo B · Plantilla de micro-guía del *Antes* (máx. 900 palabras)

```markdown
# [Semana NN] · [Concepto]
**Tiempo de lectura estimado:** 20 min · **Nivel de IA permitido:** N_

## 1. La pregunta que resuelve este concepto
[Una situación concreta y reconocible donde el concepto hace falta.]

## 2. La idea en tres párrafos
[Explicación con una analogía y un contraejemplo. Sin jerga sin definir.]

## 3. Mírelo funcionando
[Fragmento de 10–20 líneas, comentado.]

## 4. Prediga (obligatorio · se entrega)
1. ¿Qué imprime la línea __ y por qué?
2. Si cambio __ por __, ¿qué ocurre?
3. ¿Qué cree que pasaría si __ no existiera?

## 5. Glosario mínimo
| Término | En una frase |

## 6. Si quiere ir más lejos (opcional, no evaluable)
```

## Anexo C · Encuesta de percepción λ (12 ítems, escala 1–5)

1. Supe con antelación qué se esperaba de mí esta semana.
2. El trabajo previo al sábado me sirvió para seguir la sesión.
3. El ritmo de la sesión teórica fue adecuado.
4. En el laboratorio produje trabajo propio la mayor parte del tiempo.
5. Cuando me atasqué, obtuve ayuda en un tiempo razonable.
6. La retroalimentación me dijo qué hacer distinto la próxima vez.
7. La carga de trabajo fue sostenible con mi vida laboral y familiar.
8. El horario de las sesiones me resulta viable.
9. Siento que formo parte de esta generación.
10. Entiendo cómo lo de esta semana avanza mi proyecto.
11. Usé la IA dentro del nivel permitido y entendí por qué ese nivel.
12. Recomendaría esta semana tal como está, sin cambios.

*Dos preguntas abiertas:* ¿qué debería mantenerse exactamente igual? ¿qué una sola cosa
cambiaría?

---

*Elysium λ Institute of Development & Research · D1 · «Abstrahere, aedificare, probare.»*
