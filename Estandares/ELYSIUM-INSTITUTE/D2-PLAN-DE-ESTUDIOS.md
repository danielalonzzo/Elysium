# Plan de Estudios
### Elysium λ Institute of Development & Research
### Documento D2 · v1.0.0 · Agosto de 2026
### Programa: Arquitectura de Infraestructura Digital Asistida por IA y Emprendimiento

> **Cómo leer este documento.** Aquí está el **qué** se enseña, ordenado y trazable. La
> Parte I identifica el programa y sus perfiles. La Parte II declara los 32 resultados
> de aprendizaje con **su nivel de logro**, que es el contrato: nada se evalúa si no
> está aquí, y nada se certifica por encima del nivel que aquí se le asigna. La Parte
> III es el mapa de las dieciséis semanas y sus dependencias. La Parte IV justifica el
> conjunto tecnológico y lo enlaza con el estándar técnico de la empresa.
>
> Se subordina a la Carta (D0) y al Modelo Académico (D1). Se detalla en el syllabus (D4).

---

# PARTE I · IDENTIFICACIÓN

## 1 · Ficha del programa

| Campo | Valor |
|---|---|
| **Denominación** | Arquitectura de Infraestructura Digital Asistida por IA y Emprendimiento |
| **Institución** | Elysium λ Institute of Development & Research |
| **Modalidad** | Telemática síncrona con trabajo asíncrono estructurado |
| **Lengua de docencia** | Español |
| **Lengua del código** | Inglés (identificadores, comentarios, mensajes de *commit*) |
| **Duración** | **16 semanas** · tres niveles de cinco semanas + semana de defensa |
| **Preparación previa** | Módulo 0 asíncrono de unas 25 h (Carta, art. 42) |
| **Régimen** | Sábado y domingo, 2 h síncronas cada día · **15:00–17:00 UTC** |
| **Carga total** | **173 h** de trabajo del estudiante (§7) |
| **Equivalencia estimada** | 6 a 7 ECTS · descriptores de nivel 4 del MEC/EQF |
| **Generaciones por año** | **Tres** · enero–abril, mayo–agosto, septiembre–diciembre |
| **Aula** | Máximo 15 estudiantes · 10 como número ideal · una sola aula simultánea |
| **Coste para el estudiante** | **Ninguno** (Carta, art. 3) |
| **Credencial** | Certificado privado de formación profesional (Carta, art. 9) |
| **Requisito previo de programación** | Ninguno |

## 2 · Perfil de ingreso

Persona de 16 años o más, hispanohablante de nivel B2 o superior, con ordenador propio
y conexión estable, **sin experiencia previa exigida en programación**, que dispone de
ocho horas semanales sostenidas durante cuatro meses más unas 25 horas de preparación en
el Módulo 0, y que quiere **montar un emprendimiento digital propio**.

El programa está diseñado para tres situaciones:

- Quien trabaja de lunes a viernes y no puede abandonar su empleo para formarse.
- Quien vive fuera de los centros urbanos donde existe oferta presencial.
- Quien ya tiene un micronegocio y necesita construir su propia infraestructura en lugar
  de alquilarla.

## 3 · Perfil de egreso

> **Lo que este programa forma, dicho sin rodeos.** No forma programadores expertos.
> Forma **arquitectos de infraestructura digital asistida por IA**: personas capaces de
> **especificar, dirigir, auditar y responder** por un sistema construido en gran medida
> con agentes de inteligencia artificial, y de llevarlo al mercado.

Es un perfil profesional distinto del de desarrollador, y conviene no confundirlos. El
desarrollador escribe el código. El arquitecto **decide qué debe existir, con qué
estructura de datos, bajo qué restricciones, y comprueba que lo entregado las cumple**.

### 3.1 · Las cuatro capacidades del egresado

| Capacidad | Qué significa en concreto |
|---|---|
| **Leer y juzgar** | Entiende el código que un agente le entrega lo suficiente para detectar cuándo está mal, cuándo es innecesariamente complejo y cuándo hace algo que nadie pidió. No lo escribe desde cero, pero **no lo acepta a ciegas**. |
| **Decidir la estructura** | Diseña el modelo de datos y las reglas de acceso **sin asistencia** (nivel N0), porque son las decisiones que un agente no puede tomar sin comprometer todo lo demás. |
| **Dirigir y auditar** | Especifica tareas a agentes avanzados, revisa lo devuelto línea a línea, declara qué aceptó y qué rechazó, y somete el resultado a umbrales objetivos de accesibilidad, rendimiento y seguridad. |
| **Lanzar** | Termina con la plataforma en producción, la marca, la presencia en redes, el cumplimiento legal básico y un modelo de negocio formulado y sometido a un experimento real. |

### 3.2 · Qué sabe hacer, en términos verificables

1. Construye interfaces conformes a **WCAG 2.2 nivel AA** y lo comprueba con herramienta
   automática y con prueba manual de teclado y lector de pantalla.
2. **Lee, modifica y corrige** JavaScript ES6+ y explica en vivo qué hace cada bloque de
   su proyecto, sin asistencia de ningún tipo.
3. **Diseña** un modelo de datos documental y sus reglas de seguridad, y demuestra que
   funcionan con una batería de casos negativos.
4. **Dirige agentes de IA avanzados** en el editor, declarando por escrito cada
   aceptación y cada rechazo.
5. Despliega de forma continua con una **compuerta de calidad bloqueante**.
6. Formula un modelo de negocio, una identidad de marca y una presencia digital, y los
   sostiene ante un panel.
7. Cumple los requisitos básicos de **RGPD** y **Ley n.º 8968** para los datos que su
   plataforma trata.
8. Distingue con precisión qué domina y qué sólo conoce, porque su certificado lo declara
   (§5.9) y su defensa lo comprobó.

### 3.3 · Lo que el egresado **no** es

No es desarrollador profesional contratable como tal. No escribe pruebas automatizadas
desde cero. No domina ningún marco de trabajo. No optimiza rendimiento a nivel experto.
No es asesor jurídico ni fiscal. **Ninguna pieza de difusión puede insinuar lo
contrario** (Carta, arts. 20 y 21).

## 4 · Referencia a marcos de competencias

El programa se describe, sin reclamar reconocimiento formal (Carta, art. 9), en términos
de los marcos siguientes:

| Marco | Uso en este plan |
|---|---|
| **MEC/EQF** | Los resultados se redactan con los descriptores de conocimientos, destrezas y responsabilidad del nivel 4. |
| **e-CF (EN 16234-1)** | Correspondencia con A.6 Diseño de aplicaciones, B.1 Desarrollo, B.3 Pruebas, D.11 Identificación de necesidades, E.8 Gestión de la seguridad de la información. |
| **DigComp 2.2** | Áreas 3 (creación de contenidos digitales) y 4 (seguridad), con el añadido explícito de alfabetización en IA. |
| **Microcredenciales UE** | Formato del certificado conforme a la Recomendación del Consejo de 16-VI-2022. |
| **EN 301 549 / Directiva (UE) 2019/882** | Norma técnica de referencia del hilo de accesibilidad. |

---

# PARTE II · RESULTADOS DE APRENDIZAJE

## 5 · Catálogo de los 32 resultados

Notación: `RA-<Dominio><n>`. **SOLO** indica el verbo cognitivo más alto exigido según la
taxonomía SOLO (M = multiestructural, R = relacional, A = abstracto ampliado).

### Dominio A · Interfaz accesible y rendimiento

| Código | Resultado de aprendizaje | SOLO | Semanas |
|---|---|:---:|:---:|
| **RA-A1** | Construir documentos HTML5 semánticos cuyo árbol de accesibilidad refleje fielmente la estructura de la información, y justificar la elección de cada elemento frente a alternativas. | R | 1–2 |
| **RA-A2** | Aplicar CSS3 mediante un sistema de propiedades personalizadas, con cascada controlada y especificidad justificada, evitando la anulación por fuerza bruta. | R | 3 |
| **RA-A3** | Producir interfaces responsivas con enfoque *mobile-first* operables sin pérdida de contenido ni funcionalidad entre 320 px y 2560 px. | R | 3 |
| **RA-A4** | Verificar y corregir la conformidad WCAG 2.2 nivel AA combinando análisis automático, recorrido por teclado y prueba con lector de pantalla, y distinguir qué criterios la herramienta automática **no** puede detectar. | A | 2–12 |
| **RA-A5** | Diagnosticar y optimizar las métricas de Core Web Vitals hasta los umbrales de la Auditoría Técnica Elysium. | A | 12 |

### Dominio B · Lógica, lenguaje y estructura de programas

| Código | Resultado de aprendizaje | SOLO | Semanas |
|---|---|:---:|:---:|
| **RA-B1** | Modelar información con los tipos primitivos y compuestos de JavaScript ES6+, y razonar correctamente sobre coerción, igualdad, alcance y mutabilidad. | R | 4 |
| **RA-B2** | Expresar algoritmos mediante control de flujo, iteración y funciones, y argumentar su corrección con casos límite antes de ejecutarlos. | R | 4 |
| **RA-B3** | Manipular el DOM y gestionar eventos con la API estándar de la plataforma, sin bibliotecas intermedias. | R | 5 |
| **RA-B4** | Programar operaciones asíncronas con promesas y `async`/`await`, y explicar el orden de ejecución resultante del bucle de eventos. | M | 7 |
| **RA-B5** | Ejecutar e interpretar una batería de pruebas automatizadas, y actuar sobre sus fallos. | M | 4–15 |
| **RA-B6** | Leer una traza de error, formular una hipótesis causal, y confirmarla o refutarla con el depurador antes de modificar una sola línea. | A | 6 |

### Dominio C · Datos, servicios y despliegue

| Código | Resultado de aprendizaje | SOLO | Semanas |
|---|---|:---:|:---:|
| **RA-C1** | Consumir servicios HTTP con la Fetch API, gestionando de forma explícita los estados de carga, éxito, vacío y error. | R | 7 |
| **RA-C2** | Diseñar un modelo de datos documental **sin asistencia de IA**, justificando cada decisión de desnormalización en función de los patrones de consulta previstos. | A | 8 |
| **RA-C3** | Implementar en **Firebase Cloud Firestore** las operaciones de creación, lectura, actualización y borrado, incluida la sincronización en tiempo real. | R | 8–9 |
| **RA-C4** | Establecer despliegue continuo desde el repositorio con una compuerta de calidad que bloquee la publicación cuando los umbrales no se cumplen. | R | 10 |
| **RA-C5** | Implementar lógica de servidor en funciones sin servidor para aquello que, por seguridad o por coste, no puede residir en el cliente. | M | 11 |

### Dominio D · Seguridad, privacidad y cumplimiento

| Código | Resultado de aprendizaje | SOLO | Semanas |
|---|---|:---:|:---:|
| **RA-D1** | Escribir reglas de seguridad de datos que denieguen por defecto, y demostrar su corrección con una batería de **casos negativos** que deben fallar. | A | 10 |
| **RA-D2** | Implementar autenticación y control de acceso basado en roles con **Firebase Authentication**, distinguiendo autenticación de autorización. | R | 10 |
| **RA-D3** | Aplicar las políticas de seguridad de la plataforma web (CSP, HSTS, control de orígenes) y explicar qué ataque previene cada una. | M | 12 |
| **RA-D4** | Diseñar el tratamiento de datos personales declarando base legal, minimización, plazo de retención y vía de ejercicio de derechos, conforme al RGPD y a la Ley n.º 8968. | M | 15 |

### Dominio E · Inteligencia artificial

| Código | Resultado de aprendizaje | SOLO | Semanas |
|---|---|:---:|:---:|
| **RA-E1** | Explicar la anatomía funcional de un modelo de lenguaje grande: tokenización, mecanismo de atención, ventana de contexto y coste de inferencia. | R | 5 |
| **RA-E2** | Estimar de forma empírica el coste, la latencia y los límites de una integración concreta de modelo de lenguaje. | M | 5 |
| **RA-E3** | Detectar, documentar y mitigar alucinaciones y sesgos, y decidir de forma argumentada **cuándo no debe usarse** un modelo. | A | 5 |
| **RA-E4** | Dirigir agentes generativos en el editor en tareas de varios pasos, revisando y justificando por escrito cada aceptación y cada rechazo. | A | 6–12 |
| **RA-E5** | Diseñar y auditar un agente que **actúe sobre sistemas reales** desde el servidor, con supervisión humana registrada y carta de límites publicada. | M | 11 |

### Dominio F · Ingeniería, proceso y calidad

| Código | Resultado de aprendizaje | SOLO | Semanas |
|---|---|:---:|:---:|
| **RA-F1** | Operar Git y GitHub con historial legible, versionado semántico Elysium y participación efectiva en revisión de código ajeno. | R | 1–10 |
| **RA-F2** | Someter un artefacto propio a la Auditoría Técnica Elysium, interpretar sus hallazgos y remediarlos en orden de severidad. | A | 12–15 |
| **RA-F3** | Escribir documentación técnica que permita a una persona ajena instalar, ejecutar y entender el proyecto sin preguntar nada al autor. | M | 15 |

### Dominio G · Negocio, marca y comunicación

| Código | Resultado de aprendizaje | SOLO | Semanas |
|---|---|:---:|:---:|
| **RA-G1** | Formular una propuesta de valor y un modelo de negocio verificables, y someterlos a un experimento con criterio numérico de refutación. | A | 2, 13 |
| **RA-G2** | Producir identidad de marca, presencia en redes sociales y contenido de captación coherentes con la interfaz y con la promesa del negocio. | R | 14 |
| **RA-G3** | Identificar los requisitos legales y fiscales de la puesta en marcha en su propia jurisdicción. | M | 15 |
| **RA-G4** | Sostener una defensa técnica y una presentación comercial ante un panel, respondiendo a preguntas adversas sin perder rigor. | A | 16 |

## 5.9 · Clasificación por nivel de logro

> **Por qué existe esta tabla.** Los 32 resultados no se alcanzan todos a la misma
> profundidad en 128 horas. El art. 11 de la Carta prohíbe certificar lo que no se
> demostró, de modo que el certificado debe distinguir entre lo que la persona **dominó**
> y lo que sólo se le **introdujo**. Esta tabla es la fuente de esa distinción y se
> transcribe literalmente en el certificado.

**Dominado** significa: practicado varias semanas, evaluado con artefacto propio,
sometido a la Auditoría Técnica y defendible en la Defensa Aleatoria de Autoría.
**Introducido** significa: visto, practicado una vez con andamiaje, y **no certificado
como competencia**.

| Nivel de logro | Resultados de aprendizaje |
|---|---|
| **DOMINADO** (22) | RA-A1, RA-A2, RA-A3, RA-A4 · RA-B1, RA-B2, RA-B3, RA-B6 · RA-C1, RA-C2, RA-C3, RA-C4 · RA-D1, RA-D2 · RA-E1, RA-E3, RA-E4 · RA-F1, RA-F2 · RA-G1, RA-G2, RA-G4 |
| **INTRODUCIDO** (10) | RA-A5 · RA-B4 · RA-B5 · RA-C5 · RA-D3 · RA-D4 · RA-E2 · RA-E5 · RA-F3 · RA-G3 |

**Regla de honestidad en la difusión.** Ninguna pieza de comunicación puede enumerar un
resultado *introducido* sin esa etiqueta. Decir «aprenderás a escribir tus propias
pruebas automatizadas» sería falso: en dieciséis semanas se aprende a **ejecutarlas e
interpretarlas**, y eso es lo que se puede prometer.

## 6 · Matriz de alineamiento constructivo

Cada `RA` debe tener al menos una actividad y al menos un instrumento. Los números de
semana remiten al syllabus (D4).

| RA | Semanas | Instrumento que lo mide | Logro |
|---|:---:|---|:---:|
| RA-A1 | 1, 2 | Batería `axe` + revisión del árbol de accesibilidad | Dominado |
| RA-A2 | 3 | Revisión de código + prueba del sistema de tokens | Dominado |
| RA-A3 | 3 | Prueba de viewport a 320, 768, 1440 y 2560 px | Dominado |
| RA-A4 | 2, 5, 9, 12 | ATE-A: cero violaciones + recorrido manual con lector de pantalla | Dominado |
| RA-A5 | 12 | ATE-P (Lighthouse ≥ 95, LCP, CLS, INP) | Introducido |
| RA-B1, RA-B2 | 4 | Quices de Parsons + arnés de pruebas provisto · **todo a N0** | Dominado |
| RA-B3 | 5 | Validación accesible y renderizado dinámico · **a N0** | Dominado |
| RA-B4 | 7 | Prueba de orden de ejecución | Introducido |
| RA-B5 | 4–15 | Ejecución e interpretación de las pruebas provistas | Introducido |
| RA-B6 | 6 | **Bitácora de depuración con hipótesis previa** | Dominado |
| RA-C1 | 7 | Los cuatro estados de interfaz, anunciados | Dominado |
| RA-C2 | 8 | **Compuerta G2 con defensa oral a N0** | Dominado |
| RA-C3 | 8, 9 | Operaciones completas en Firestore + panel en tiempo real | Dominado |
| RA-C4 | 10 | Evidencia de publicación bloqueada y corregida | Dominado |
| RA-C5 | 11 | Función de servidor desplegada | Introducido |
| RA-D1 | 10 | **Batería de casos negativos: cero que pasen** | Dominado |
| RA-D2 | 10 | Prueba de acceso no autorizado desde consola | Dominado |
| RA-D3 | 12 | Cabeceras verificadas | Introducido |
| RA-D4 | 15 | Registro de actividades de tratamiento (ATE-C) | Introducido |
| RA-E1, RA-E3 | 5 | Quiz + informe de alucinaciones provocadas | Dominado |
| RA-E2 | 5 | Estimación de contexto y coste | Introducido |
| RA-E4 | 6–12 | Auditoría de `AI-USE.md` (rechazos justificados) + **DAA** | Dominado |
| RA-E5 | 11 | Carta de límites + cero envíos sin aprobación | Introducido |
| RA-F1 | 1, 10 | Historial de Git legible + revisión de pares | Dominado |
| RA-F2 | 12, 15 | Informe ATE con hallazgos remediados (**G3**, **G4**) | Dominado |
| RA-F3 | 15 | `README` ejecutable por un tercero + memoria | Introducido |
| RA-G1 | 2, 13 | **G1** + lienzo con experimento de criterio numérico | Dominado |
| RA-G2 | 14 | Manual de marca + perfiles + plan de contenido sostenible | Dominado |
| RA-G3 | 15 | Ficha de ruta de formalización con fuentes oficiales | Introducido |
| RA-G4 | 16 | Pitch en Demo Day + sustentación ante panel externo | Dominado |

---

# PARTE III · MAPA CURRICULAR

## 7 · Carga de trabajo

| Concepto | Por semana | Total |
|---|---:|---:|
| Sesión síncrona sábado | 2,0 h | 32 h |
| Sesión síncrona domingo | 2,0 h | 32 h |
| *Antes* del sábado (micro-guía y predicciones) | 0,5 h | 8 h |
| *Después* del sábado (quiz de recuperación) | 0,5 h | 8 h |
| *Antes* del domingo (entorno y predicción) | 0,5 h | 8 h |
| *Después* del domingo (Transferencia al proyecto) | 1,25 h | 20 h |
| Revisión de código entre pares | 0,25 h | 4 h |
| **Subtotal lectivo (16 semanas)** | **8,0 h** | **112 h** |
| Compuertas y auditorías | — | 16 h |
| Memoria y preparación de la defensa | — | 20 h |
| **Subtotal del programa** | | **148 h** |
| **Módulo 0** (seis semanas previas, asíncrono) | ~4 h | **25 h** |
| **TOTAL** | | **≈ 173 h** |

Equivalencia: a razón de 25 a 30 horas de trabajo por crédito, 173 h corresponden a **6 o
7 ECTS estimados**, siempre como estimación de carga y nunca como crédito emitido
(Carta, art. 9.2).

> **Lectura correcta de esta tabla.** Las **cuatro horas de clase** son las dos filas
> superiores: es todo el tiempo que el Instituto imparte. Las otras cuatro las pone el
> estudiante y **no son opcionales**.

## 8 · Los tres niveles y los tres hilos

```text
              NIVEL I · sin IA        NIVEL II · agentes+datos   NIVEL III · cierre+negocio  DEFENSA
Semana:   01  02  03  04  05      |   06  07  08  09  10     |   11  12  13  14  15     |     16
──────────────────────────────────────────────────────────────────────────────────────────────────
α Interfaz    ████████████████░░░░░░░░░░░░░░░░████░░░░░░░░░░░░░░░░████░░░░░░░░░░░░░░       ██
  y lógica    A1  A2 A3  B1 B2 B3                                    A4 A5

β Datos       ░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████████████████████░░░░░░░░░░░░░░       ██
  y agentes                             E4 B6 B4 C1 C2 C3 C4 D1 D2   C5 E5 D3

γ IA como     ░░░░░░░░░░░░░░░░████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░       ░░
  objeto                    E1 E2 E3

δ Negocio     ░░░░██░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████       ██
              G1 anteproyecto                                          G1 G2 G3 D4

ε TFG         ████████████████████████████████████████████████████████████████████████       ██
  (proyecto)  G1 en S02          G2 en S08          G3 en S12    G4 en S15    Hito H
```

**Regla de entrelazado.** Ningún hilo desaparece más de tres semanas seguidas. La
semana 5 mezcla DOM con anatomía de modelos de lenguaje, y la semana 15 concentra
cumplimiento, memoria y ensayo. Está declarado y es deliberado.

## 9 · Grafo de dependencias duras

Una dependencia dura significa que la semana destino es **inviable** sin la origen.

| Origen | → | Destino | Por qué |
|---|:---:|---|---|
| **Módulo 0** (lógica) | → | S04 (JavaScript) | Sin nociones previas de variable, condicional y bucle, la semana 4 es imposible al ritmo requerido. **Es la dependencia que sostiene todo el programa.** |
| S02 (semántica y formularios) | → | S09 (crear datos desde formulario) | Sin formulario accesible no hay entrada de datos. |
| S04 (lógica y funciones) | → | S05 (DOM y eventos) | Los eventos manipulan estructuras que hay que saber recorrer. |
| **S01–S05 a nivel N0** | → | S06 (dirección de agentes) | **La regla central del modelo.** Sin criterio construido sin asistencia, dirigir un agente es obedecerlo. |
| S05 (DOM) | → | S07 (renderizar respuestas) | Nada que pintar sin API del DOM. |
| S07 (asincronía) | → | S08 (Firestore) | `await` sin bucle de eventos entendido produce culto a la carga. |
| S08 (modelado, N0) | → | S09 (operaciones sobre datos) | Se modela en papel antes de crear colecciones. |
| S09 (operaciones completas) | → | S10 (reglas y autenticación) | No se escriben reglas sobre operaciones que no existen. |
| S12 (congelación del producto) | → | S13–S15 (negocio y cumplimiento) | El expediente legal describe la plataforma real; si el código sigue cambiando, la descripción es falsa. |
| S02 (**G1 aprobada**) | → | Toda Transferencia posterior | Sin proyecto definido no hay destino para la transferencia. |

## 10 · Compuertas

| Código | Compuerta | Semana | Qué se entrega | Efecto |
|---|---|:---:|---|---|
| **G1** | Carta de Anteproyecto | **02** | Nicho, cliente, problema, propuesta de valor | Bloquea toda Transferencia posterior |
| **G2** | Modelo de datos | **08** | Esquema documental con sus consultas · **defensa oral a N0** | Bloquea la compuerta G3 |
| **G3** | Auditoría Técnica del producto | **12** | ATE-A, ATE-P, ATE-S, ATE-Q, ATE-D sin hallazgos críticos · **congelación de funcionalidad** | Bloquea G4 |
| **G4** | Cumplimiento y memoria | **15** | ATE-C completo, expediente legal y memoria técnica | Bloquea la defensa |
| **H** | **Demo Day y sustentación** | **16** | Emprendimiento digital + pitch + defensa de autoría final | Graduación |

Los cierres de nivel de las semanas 5 y 10 **no son compuertas**: son puntos de control
formativos que producen retroalimentación y activan el protocolo de riesgo de abandono si
procede (D1 §8.1).

---

# PARTE IV · TECNOLOGÍA Y CANON TÉCNICO

## 11 · Conjunto tecnológico y su justificación

| Capa | Elección | Por qué esta y no otra |
|---|---|---|
| **Estructura** | HTML5 semántico | Es la capa de accesibilidad. No hay atajo. |
| **Presentación** | CSS3 con propiedades personalizadas, Flexbox y Grid | Sin preprocesador ni marco de utilidades: se enseña la cascada, no a esquivarla. |
| **Lógica** | JavaScript ES6+ estándar | Un marco resuelve problemas que el novato aún no tiene. Se aprende la plataforma. |
| **Entorno** | GitHub Codespaces | Elimina la desigualdad de máquinas y de conectividad. Es la decisión que hace viable la equidad del art. 16. |
| **Control de versiones** | Git y GitHub | Estándar del oficio y sustrato de la evaluación por artefacto. |
| **Pruebas** | Vitest (provistas al estudiante) | Ejecutables en Codespaces y en la compuerta de integración continua. |
| **Datos** | **Firebase Cloud Firestore** | Capa gratuita suficiente, sincronización en tiempo real, y reglas de seguridad declarativas que **enseñan** el modelo de amenaza mejor que un ORM. |
| **Identidad** | **Firebase Authentication** | Permite estudiar sesiones y testigos sin construir criptografía. |
| **Servidor** | **Firebase Cloud Functions** (Node.js) | Frontera cliente/servidor explícita, que es el concepto a enseñar. |
| **Despliegue** | Firebase Hosting o Cloudflare Pages con acción de integración continua | Compuerta de calidad bloqueante desde la semana 10. |
| **Auditoría** | `axe-core`, Lighthouse CI | Umbrales objetivos, reproducibles y públicos. |
| **Agentes de IA** | Herramientas de agente en el editor y en la terminal | Se evita atar el currículo a un proveedor. Lo que se enseña es el criterio de dirección y auditoría, no el producto. |

**Regla de sustituibilidad.** Ninguna elección es doctrinal. Si un proveedor cambia sus
condiciones o desaparece, se sustituye sin tocar los resultados de aprendizaje, porque
los `RA` están redactados sobre conceptos y no sobre productos, con la única excepción
declarada de Firebase, que se nombra por ser el conjunto que el estudiante encontrará en
el estándar técnico de la empresa (§12).

## 12 · Correspondencia con el estándar técnico de la empresa

El Instituto enseña, en versión reducida y dirigida a agentes, el mismo catálogo de
funciones que Elysium λ implementa en producción (`ELYSIUM-STANDARDS.md`, Parte II). El
estudiante no recibe el código del núcleo: lo **especifica y lo dirige**, y al hacerlo
entiende por qué el estándar es como es.

| Función del estándar | Semana | Alcance en el Instituto |
|---|:---:|---|
| **F05** Information System | 2 | Completo |
| **F02** Header Mobile-First | 3 | Completo |
| **F13** Dynamic Theme · **F14** Theme Switcher | 3 | Completo |
| **F03** Scroll Reveal · **F04** Anchor Glide | 3 | Versión reducida |
| **F01** Loading Page · **F10** Elysium Signature | 3 | Versión propia del estudiante |
| **F18** Personalized CRM · **F25** Client Records | 9 | Versión reducida |
| **F07** Security Core | 10, 12 | Completo |
| **F23** Clean URLs · **F06** System Update | 10 | Conceptual + versionado |
| **F24** Smart Booking | 11 | Versión reducida |
| **F26** Online Payments | 11 | Sólo si el arquetipo lo requiere, en modo de prueba |
| **F19** Discovery Core · **F20** SEO | 14 | Completo |
| **F08** Cookies Management | 15 | Completo |
| **F15** Multi-language · **F16** Multi-Currency · **F17** Web App Downloader · **F22** System Settings · **F27** Occupancy Reports | — | **Fuera de alcance**, y así se declara |
| **F11** Efectos de Temporada · **F12** Magic Mouse | — | **Excluidas.** Reservadas a código de producción de la empresa. |

**Advertencia de propiedad.** El kit `elysium-core/` y su código no se distribuyen a los
estudiantes. Lo que comparte el Instituto es la **especificación funcional** y los
criterios de aceptación, no la implementación propietaria. El trabajo del estudiante es
suyo (Carta, art. 60) y no incorpora código de la empresa.

## 13 · Riesgos curriculares reconocidos

| Riesgo | Prob. | Mitigación |
|---|:---:|---|
| El Módulo 0 no se completa y la semana 4 resulta inabordable. | **Alta** | Punto de control con 20 ejercicios; sesión opcional a mitad del módulo; opción de aplazarse a la generación siguiente, que empieza en pocas semanas. |
| El agente en el editor (N3) erosiona la autoría desde la semana 6. | **Alta** | Cinco semanas previas a N0; `AI-USE.md` con apartado de rechazos; **cuatro DAA**; G2 a nivel N0 con defensa oral. |
| Dispersión de proyectos: hasta 15 dominios distintos que asesorar. | Media | Laboratorio con dominio neutro común; sólo la Transferencia es individual; catálogo de cinco arquetipos en G1. |
| El bloque de emprendimiento se percibe como relleno frente al técnico. | Media | Ocupa tres de las quince semanas y pesa en la rúbrica del hito; el experimento de la semana 13 exige criterio numérico de refutación. |
| **Tres generaciones al año agotan al profesorado.** | **Alta** | Tutores pares reclutados entre graduados (Carta, art. 40); materiales escritos una vez y reutilizados tres veces al año; receso obligatorio entre generaciones. Ver D5 §20. |
| Dependencia de Firebase. | Media | Regla de sustituibilidad (§11); los `RA` describen conceptos. |

## 14 · Bibliografía de fundamentación

**Diseño instruccional**

- van Alten, D., Phielix, C., Janssen, J., Kester, L. (2019). *Effects of flipping the
  classroom on learning outcomes and satisfaction: A meta-analysis*. Educational Research
  Review, 28.
- Dunlosky, J., Rawson, K., Marsh, E., Nathan, M., Willingham, D. (2013). *Improving
  Students' Learning With Effective Learning Techniques*. PSPI, 14(1).
- Roediger, H., Karpicke, J. (2006). *Test-Enhanced Learning*.
- Collins, A., Brown, J. S., Newman, S. (1989). *Cognitive Apprenticeship*.
- Biggs, J. *Teaching for Quality Learning at University*.
- Hattie, J., Timperley, H. (2007). *The Power of Feedback*.
- Nicol, D., Macfarlane-Dick, D. (2006). *Formative assessment and self-regulated learning*.
- Garrison, D. R., Anderson, T., Archer, W. (2000). *Critical Inquiry in a Text-Based Environment*.
- van Merriënboer, J., Kirschner, P. *Ten Steps to Complex Learning* (4C/ID).
- Kalyuga, S. y cols. (2003). *The Expertise Reversal Effect*.
- Kapur, M. *Productive Failure*.
- Bloom, B. (1984). *The 2 Sigma Problem*, con la reserva del D1 §2.9.

**Educación en programación**

- Sentance, S., Waite, J. *Teaching computer programming with PRIMM*.
- ITiCSE 2022 Working Group. *Parsons Problems and Beyond*.
- Weinman, N., Fox, A., Hearst, M. (2021). *Improving Instruction of Programming Patterns
  with Faded Parsons Problems*. CHI.
- Porter, L., Bailey Lee, B., Simon, B. *Peer Instruction in Computing*.

**Inteligencia artificial generativa y aprendizaje**

- Prather, J. y cols. (2024). *The Widening Gap: The Benefits and Harms of Generative AI
  for Novice Programmers*. ICER.
- Tankelevitch, L. y cols. *The Metacognitive Demands and Opportunities of Generative AI*.
- Literatura sobre deuda epistémica y guiones metacognitivos en programación asistida
  (revisión actualizada en el D6 §3).

**Marco normativo**

- Directiva (UE) 2019/882, aplicable desde el 28-VI-2025.
- EN 301 549; W3C, *Web Content Accessibility Guidelines 2.2*.
- Reglamento (UE) 2016/679; Lei n.º 58/2019 (Portugal); Ley n.º 8968 (Costa Rica).
- Recomendación del Consejo de la UE de 16-VI-2022 sobre microcredenciales.

---

*Elysium λ Institute of Development & Research · D2 · «Abstrahere, aedificare, probare.»*
