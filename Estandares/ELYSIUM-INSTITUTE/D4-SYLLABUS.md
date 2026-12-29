# Syllabus del Programa
### Elysium λ Institute of Development & Research
### Documento D4 · v1.0.0 · Agosto de 2026
### Programación · Herramientas de IA · Emprendimiento · 16 semanas

> **Cómo leer este documento.** Es el contrato semanal del programa. La Parte I lo
> identifica y explica el Módulo 0. La Parte II detalla las dieciséis semanas, minuto a
> minuto, agrupadas en tres niveles de cinco semanas más la semana de defensa. La Parte
> III lo administra.
>
> **Regla de congelación** (Carta, Anexo B). No se modifica durante una generación en
> curso salvo corrección de errata, que se anota en §11.
>
> Se subordina a la Carta (D0), al Modelo Académico (D1), al Plan de Estudios (D2) y al
> Reglamento de Evaluación (D3).

---

# PARTE I · IDENTIFICACIÓN Y REGLAS

## 1 · Ficha del programa

| Campo | Valor |
|---|---|
| **Denominación** | Arquitectura de Infraestructura Digital Asistida por IA y Emprendimiento |
| **Estructura** | 16 semanas · tres niveles de cinco semanas + semana de defensa |
| **Generaciones por año** | Tres: enero–abril, mayo–agosto, septiembre–diciembre |
| **Horario** | Sábado y domingo, **15:00–17:00 UTC** |
| **Aula** | Máximo 15 estudiantes · 10 ideal · una sola aula simultánea |
| **Coste** | **Ninguno** (Carta, art. 3) |
| **Carga** | **4 h de clase + 4 h de estudio autónomo** por semana |
| **Preparación previa** | **Módulo 0**, asíncrono y autodirigido, unas 25 h (§3) |
| **Nivel de IA** | **N0 (S1–S5)** → N3 (S6–S10) → N4 (S11–S15) · **N0** siempre en quices, DAA, defensa y diseño de datos |
| **Entregable final** | Emprendimiento digital propio en producción, con marca, modelo de negocio y cumplimiento legal |

## 2 · Objetivo del programa

Al terminar la semana 16, la persona graduada tiene **publicada y en producción la
estructura base de su propio emprendimiento digital**: la plataforma funcionando, la
marca, la presencia en redes y el modelo de negocio formulado y sometido a un
experimento real.

**No la construyó sola: la dirigió.** Buena parte del código lo escribieron agentes de
inteligencia artificial bajo su especificación. Lo que sí es enteramente suyo es la
arquitectura, el modelo de datos, las decisiones y la responsabilidad, y puede
demostrarlo explicando y modificando cualquier bloque en vivo, sin asistencia.

## 3 · Módulo 0 · Preparación asíncrona

> **Por qué existe.** El programa dura dieciséis semanas y no exige experiencia previa.
> Ambas cosas sólo son compatibles si la semana 1 no empieza desde cero absoluto. El
> Módulo 0 es **gratuito, autodirigido, sin docente y sin nota**, y su única función es
> que todo el aula llegue con la misma base mínima. Quien lo complete, entra; nadie queda
> fuera por no haber programado antes, que es lo que el art. 16 de la Carta protege.

**Cuándo.** Las seis semanas anteriores al inicio de cada generación.

**Carga.** Unas 25 horas totales, al ritmo de cada persona. No hay sesiones en vivo.

```text
□ Bloque 1 · Lógica (10 h)
  Variables, tipos, condicionales, bucles y funciones, en un entorno guiado
  con verificación automática. Punto de control: 20 ejercicios resueltos.

□ Bloque 2 · Herramientas (6 h)
  Terminal básica, sistema de archivos, cuenta de GitHub, primer repositorio,
  primer commit, apertura de un Codespace.

□ Bloque 3 · Primer HTML (5 h)
  Un documento válido, con estructura mínima, publicado en una URL propia.

□ Bloque 4 · Preparación del proyecto (4 h)
  Nota de una página: «el negocio que quiero construir». No vinculante.

□ ADMINISTRATIVO
  Lectura de la Carta, Partes I y II · Firma del Compromiso λ
  Consentimiento de investigación (D6, Anexo), voluntario y revocable
  Ficha de zona horaria y prueba de audio, vídeo y compartición de pantalla
```

**Acompañamiento.** Canal asíncrono de dudas con respuesta en 48 horas laborables, y
**una sesión opcional de una hora** a mitad del módulo. No cuenta como docencia.

**Si alguien no lo completa.** No pierde la plaza. Se le ofrece pasar a la generación
siguiente, que empieza en pocas semanas, o entrar asumiendo por escrito la desventaja.

## 4 · Los tres niveles

| Nivel | Semanas | Título | IA | Cierra con |
|:---:|:---:|---|:---:|---|
| **I** | 1–5 | Fundamentos de programación y de inteligencia artificial | **N0** | Página propia accesible y desplegada, escrita a mano |
| **II** | 6–10 | Programación asistida por agentes y bases de datos | **N3** | Plataforma con datos, acceso autenticado y despliegue |
| **III** | 11–15 | Cierre del proyecto y emprendimiento | **N4** | Emprendimiento digital listo para lanzar |
| **—** | 16 | **Demo Day y sustentación** | **N0** | Graduación |

**Los niveles no son certificables por separado.** Son la estructura interna de un único
programa (Carta, art. 48).

> ### La regla que gobierna el Nivel I
>
> **Cinco semanas sin ninguna asistencia de inteligencia artificial para producir
> código.** Ni autocompletado, ni chat, ni agente. La única respuesta admisible en el
> `AI-USE.md` de las semanas 1 a 5 es «Ninguna».
>
> Esto no protege al estudiante de la IA: lo **cualifica** para usarla. Quien no puede
> leer código no dirige a un agente, lo obedece. La semana 5 estudia la IA a fondo como
> **objeto**, precisamente para que en la semana 6 pueda empezar a usarla como
> **herramienta** con criterio propio.

## 5 · Cómo se lee cada semana

```text
### Semana NN · Título
> RA · Nivel de IA · Andamiaje · Entregable

Sábado · Antes (30 min)       trabajo previo obligatorio
Sábado · Durante (120 min)    20' apertura · 60' modelado en vivo · 40' pares
Sábado · Después (30 min)     quiz con 3 ítems de recuperación espaciada
Domingo · Antes (30 min)      entorno listo + predicción escrita
Domingo · Durante (120 min)   15' predicción · 90' construcción · 15' validación
Domingo · Después (60-90 min) Transferencia al proyecto propio
Criterio de aceptación        qué debe cumplirse para aprobar
```

---

# PARTE II · LAS DIECISÉIS SEMANAS

## NIVEL I · Fundamentos de programación y de inteligencia artificial · Semanas 1 a 5

> **Nivel de IA: N0 en todas las semanas.** Sin excepción y sin matices.

### Semana 01 · La web como sistema, el DOM y el entorno

> **RA** RA-A1 · RA-F1 **·** **IA** **N0** **·** **Andamiaje** A1 **·** **Entrega** `L01`

**Sábado · Antes (30 min).** Micro-guía *«Qué ocurre cuando escribo una dirección y pulso
Intro»*. Tres predicciones escritas: ¿quién guarda el archivo que veo?, ¿el navegador
recibe la página ya dibujada?, ¿qué diferencia hay entre lo que escribí y lo que el
navegador tiene en memoria?

**Sábado · Durante (120 min).**
- `00:00–00:20` · Apertura con las tres predicciones erróneas más frecuentes, y puesta en
  común de cómo fue el Módulo 0. Lectura en voz alta del Compromiso λ.
- `00:20–01:20` · Modelado en vivo: recorrido completo de una petición y construcción del
  árbol del documento. Se modifica un nodo en directo desde las herramientas del navegador
  para mostrar que el DOM y el archivo HTML no son la misma cosa.
- `01:20–02:00` · Instrucción entre pares: *si edito el DOM desde el navegador y recargo,
  ¿por qué desaparece mi cambio?*

**Sábado · Después (30 min).** `Q01`, sin ítems espaciados.

**Domingo · Antes (30 min).** Abrir el Codespace de `elysium-lab`. Leer el HTML de partida
**sin ejecutarlo** y escribir la predicción de qué se verá.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Contraste predicción / realidad.
- `00:15–01:45` · Documento HTML válido y publicado: estructura, metadatos, `lang`, título;
  `git add`, `commit`, `push`; publicación estática y comprobación de la URL.
- `01:45–02:00` · Validación con el validador del W3C y prueba desde el teléfono.

**Domingo · Después.** `T01` · Repositorio personal del proyecto con un `README` que declara
en cinco líneas qué negocio va a construir, para quién y qué problema resuelve.

**Criterio de aceptación.** Documento válido y desplegado en URL pública; repositorio
creado; al menos tres *commits* con mensajes comprensibles.

---

### Semana 02 · Semántica, accesibilidad y formularios

> **RA** RA-A1 · RA-A4 · RA-G1 **·** **IA** **N0** **·** **Andamiaje** A1 **·** **Entrega** `L02` **·** **COMPUERTA G1**

**Sábado · Antes (30 min).** Micro-guía *«Un `div` no significa nada»*. Predicción: ¿cómo
sabe un lector de pantalla que un bloque es la navegación principal?

**Sábado · Durante (120 min).**
- `00:00–00:20` · Apertura y dudas.
- `00:20–01:20` · Modelado con **demostración comparativa**: la misma página con
  contenedores genéricos y con elementos semánticos, recorridas ambas con lector de
  pantalla en directo. Árbol de accesibilidad. Los cuatro principios de WCAG, el nivel
  **AA de WCAG 2.2**, y por qué desde el 28 de junio de 2025 esto es exigible en la Unión
  Europea: Directiva (UE) 2019/882 y norma EN 301 549. Formularios accesibles: etiqueta
  programática por control, agrupaciones con leyenda, ayuda asociada, error anunciado.
- `01:20–02:00` · Instrucción entre pares: *¿cuál de estas cuatro maquetaciones de
  formulario es accesible y por qué las otras tres no?*

**Sábado · Después (30 min).** `Q02` · espaciado: S01.

**Domingo · Antes (30 min).** Instalar `axe DevTools`. Predecir cuántas violaciones
encontrará en el código de partida y de qué tipo.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Predicción y primera ejecución de `axe`.
- `00:15–01:45` · Esqueleto semántico completo (regiones, jerarquía de encabezados sin
  saltos, listas reales) y formulario de contacto accesible. Reconstruye **F05 ·
  Information System** del estándar.
- `01:45–02:00` · Validación: cero violaciones serias o críticas; recorrido íntegro por
  teclado sin trampa de foco.

**Domingo · Después.** `T02` · Esqueleto semántico del proyecto propio con su formulario.

> ### ⚑ Compuerta G1 · Carta de Anteproyecto
> **Vence:** domingo de la semana 2, 23:59 UTC. **Bloquea todas las Transferencias
> posteriores**, porque sin proyecto definido no hay destino para lo que se aprende. Dos
> páginas según la plantilla del D7, Anexo I: nicho, cliente concreto con nombre y
> contexto, problema, propuesta de valor en una frase, tres competidores, y qué hará la
> plataforma que hoy no ocurre.
>
> **Por qué en la semana 2 y no más tarde.** En un programa de dieciséis semanas, cada
> domingo sin destino es un 7 % de la Transferencia perdida. Se pide antes y se admite
> más imperfecta: se corrige en la tutoría de la semana 4.

**Criterio de aceptación.** Cero violaciones serias o críticas; todo control con etiqueta
programática; G1 aprobada.

---

### Semana 03 · CSS: cascada, tokens y diseño responsivo

> **RA** RA-A2 · RA-A3 **·** **IA** **N0** **·** **Andamiaje** A2 **·** **Entrega** `L03`

**Sábado · Antes (30 min).** Micro-guía *«Por qué su regla CSS no se aplica»*. Predicción
sobre tres pares de selectores en conflicto.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Apertura.
- `00:20–01:20` · Modelado: origen y orden de la cascada, herencia, cálculo de
  especificidad, modelo de caja, unidades relativas, y **propiedades personalizadas como
  sistema de diseño**. Después: enfoque *mobile-first*, consultas de medio ascendentes,
  ejes de Flexbox, áreas de Grid y tipografía fluida con `clamp()`. Se muestra
  `!important` como antipatrón y por qué siempre se paga.
- `01:20–02:00` · Instrucción entre pares: *dadas estas cuatro reglas en conflicto, ¿qué
  color tendrá el elemento?* y *¿esto es Flexbox o Grid?*

**Sábado · Después (30 min).** `Q03` · espaciado: S02, S01.

**Domingo · Antes (30 min).** Señalar las tres reglas de la hoja de partida que **no**
surtirán efecto.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Predicción y contraste.
- `00:15–01:45` · Sistema de tokens (color, escala tipográfica, espaciado, radios) y
  maquetación responsiva completa, con cabecera móvil primero operable por teclado y
  cierre con `Escape`. Reconstruye **F02 · Header Mobile-First** y, si da tiempo, el tema
  claro y oscuro (**F13** y **F14**).
- `01:45–02:00` · Validación en 320, 768, 1440 y 2560 px, sin desbordamiento horizontal;
  contraste ≥ 4.5:1; cero valores de color fuera del sistema de tokens.

**Domingo · Después.** `T03` · Tokens y responsividad aplicados al proyecto propio.

**Criterio de aceptación.** Sin desplazamiento horizontal en ningún ancho; texto legible al
200 % de zoom; cero `!important`.

---

### Semana 04 · JavaScript: datos, decisiones, iteración y funciones

> **RA** RA-B1 · RA-B2 · RA-B5 **·** **IA** **N0** **·** **Andamiaje** A2 **·** **Entrega** `L04` **·** **DAA-1** **·** **Fracaso productivo**

**Sábado · Antes (30 min).** **Fracaso productivo dirigido**: resolver ocho comparaciones
(`0 == ''`, `[] == false`, `NaN === NaN`…) y anotar la predicción. Se entrega el acierto y
el error. Nadie corrige nada todavía.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Apertura sobre los patrones de error del grupo, sin nombres.
- `00:20–01:20` · Modelado: tipos primitivos y de referencia; `const` y `let`; coerción e
  igualdad estricta; mutabilidad y copia; arreglos y objetos. Condicionales y cláusulas de
  guarda frente al anidamiento profundo. Iteración con `for…of` y transformación con `map`,
  `filter` y `reduce`. Funciones con retorno explícito, funciones puras y módulos ES.
- `01:20–02:00` · Instrucción entre pares con **problemas de Parsons**: ordenar los bloques
  de una función de filtrado y otra de agregación.

**Sábado · Después (30 min).** `Q04` · espaciado: S03, S02.

**Domingo · Antes (30 min).** Preparar el arnés de pruebas (`npm install`) y predecir la
salida del código de partida.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Predicción y contraste.
- `00:15–01:45` · Modelado del dominio del negocio en JavaScript (servicios con nombre,
  precio, duración, disponibilidad) y las funciones que operan sobre él, organizadas en
  módulos. Se hace pasar cada prueba una a una.
- `01:45–02:00` · Validación: `npm test` en verde; ninguna función supera 25 líneas.

**Domingo · Después.** `T04` · Datos reales del negocio propio modelados en un módulo.

> **DAA-1 · Primera Defensa Aleatoria de Autoría.** Ventana de esta semana. Examina código
> escrito **sin ninguna asistencia**. Establece la línea base de lo que la persona sabe
> hacer sola, que es contra lo que se comparará todo lo demás.

**Criterio de aceptación.** Pruebas en verde; sin `var`; sin comparación laxa salvo
justificación escrita; `AI-USE.md` que dice «Ninguna».

---

### Semana 05 · DOM, eventos y fundamentos teóricos de la inteligencia artificial

> **RA** RA-B3 · RA-E1 · RA-E2 · RA-E3 **·** **IA** **N0** **·** **Andamiaje** A3 **·** **Entrega** `L05` **·** **Cierre del Nivel I**

**Sábado · Antes (30 min).** Dos tareas. Primera: segmentar a mano en «unidades mínimas»
tres frases en español, una con tildes y otra con emoji, y predecir cuántas contará el
modelo. Segunda: provocar deliberadamente **dos respuestas falsas** en un modelo de uso
libre sobre un tema que domine, y guardar las transcripciones. *Es la única semana del
Nivel I en que se abre un modelo, y se abre para estudiarlo, no para usarlo.*

**Sábado · Durante (120 min) · La sesión de teoría de IA.**
- `00:00–00:20` · Contraste de las segmentaciones con el conteo real y puesta en común de
  las falsedades recogidas.
- `00:20–01:20` · Modelado conceptual: qué es un modelo de lenguaje grande y qué significa
  predecir el siguiente token; representación vectorial del significado; el mecanismo de
  atención explicado sin álgebra; ventana de contexto y su coste; latencia de inferencia;
  familias propietarias y abiertas y **dónde acaban los datos del cliente**; por qué el
  modelo produce contenido falso con seguridad aparente; sesgo en los datos y en la
  alineación; y la lista de casos en los que **no debe usarse**: decisiones jurídicas,
  médicas, financieras, y todo aquello cuyo error no se detecta sin ser ya experto.
- `01:20–02:00` · Instrucción entre pares con casos de decisión profesional real.

**Sábado · Después (30 min).** `Q05` · espaciado: S04, S02.

**Domingo · Antes (30 min).** Predicción sobre el comportamiento del formulario de partida
al enviarlo vacío.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Predicción y contraste.
- `00:15–01:45` · API del DOM y eventos: `querySelector`, `addEventListener`, el objeto del
  evento, `preventDefault`. Validación de formulario en cliente con mensajes asociados al
  control, anuncio en región activa y foco al primer error. Y **el analizador de tokens**:
  una pequeña herramienta en JavaScript puro que segmenta texto, lo pinta con un color por
  unidad y compara el conteo propio con el de referencia, haciendo visible el coste
  desigual del español frente al inglés.
- `01:45–02:00` · Validación: prueba con teclado y con lector de pantalla; `npm test`.

**Domingo · Después.** `T05` · Validación accesible en el proyecto propio y análisis de sus
textos reales con el analizador construido. **Cierre del Nivel I.**

**Criterio de aceptación.** Un error de validación es percibido por alguien que navega sólo
con teclado y lector de pantalla, sin ver la pantalla. El analizador funciona con texto en
español con tildes, con emoji y con código, y el estudiante explica la diferencia de coste.

---

## NIVEL II · Programación asistida por agentes y bases de datos · Semanas 6 a 10

> **Se abre el nivel N3.** A partir de aquí se permite dirigir un **agente dentro del
> editor** en tareas de varios pasos sobre el propio repositorio. Lo que no se abre es el
> agente que actúa fuera del editor: eso es N4 y llega en el Nivel III. La frontera y su
> porqué están en el D1 §6.3.
>
> **Excepción inderogable:** el diseño del modelo de datos de la semana 8 se hace a **N0**.

### Semana 06 · Instrucción técnica, dirección de agentes y depuración

> **RA** RA-E4 · RA-B6 **·** **IA** N3, salvo el diagnóstico que baja a **N2** **·** **Andamiaje** A3 **·** **Entrega** `L06`

**Sábado · Antes (30 min).** Dos tareas. Pedir a un modelo la misma función de tres maneras
(vaga, detallada, con ejemplo y restricciones) y guardar las salidas. Recibir cinco trazas
de error y escribir qué cree que ocurrió, sin ejecutar nada.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Comparación de las tres salidas: la variabilidad depende más de la
  instrucción que del modelo. Contraste de hipótesis sobre las trazas.
- `00:20–01:20` · Modelado: anatomía de una instrucción técnica útil (contexto, entrada,
  salida esperada, restricciones, criterio de éxito, formato); por qué pedir opciones con
  sus compromisos en vez de una solución; qué es un agente en el editor y en qué se
  diferencia de la sugerencia línea a línea. Después, depuración: leer una traza de abajo
  arriba, distinguir síntoma de origen, el depurador, y el método **hipótesis →
  experimento → confirmación → sólo entonces, cambio**. Se advierte sobre las tasas de
  aceptación acrítica documentadas en novatos, entre el 10 % y el 53 %, como aviso sobre la
  propia conducta.
- `01:20–02:00` · Depuración en directo de un fallo aportado por un estudiante.

**Sábado · Después (30 min).** `Q06` · espaciado: S05, S03.

**Domingo · Antes (30 min).** Configurar el agente en el editor y escribir el **guion
metacognitivo** de la primera consulta prevista (D1 §6.5).

**Domingo · Durante (120 min).**
- `00:00–00:15` · Predicción: ¿qué parte hará bien el agente y cuál mal?
- `00:15–01:45` · Dos mitades. Dirección del agente para construir un componente accesible
  con criterios dados de antemano, con la regla de leer en voz alta al par cada línea antes
  de aceptarla. Y reparación de tres defectos en código ajeno con **bitácora de depuración**
  obligatoria: hipótesis previa, prueba, resultado, conclusión. Aquí se permite pedir al
  modelo que **interprete** el error, nunca que lo arregle.
- `01:45–02:00` · Validación: pruebas en verde, `axe` limpio, `AI-USE.md` con el apartado de
  rechazos relleno y bitácora con tres entradas.

**Domingo · Después.** `T06` · Un componente del proyecto dirigido al agente y un fallo real
depurado con bitácora.

**Criterio de aceptación.** El apartado *qué rechacé y por qué* contiene al menos tres
rechazos justificados. La bitácora contiene la hipótesis **antes** del arreglo; si se
escribió después, el historial de Git lo delata.

---

### Semana 07 · Asincronía, HTTP y consumo de datos

> **RA** RA-B4 · RA-C1 **·** **IA** N3 **·** **Andamiaje** A3 **·** **Entrega** `L07` **·** **Fracaso productivo**

**Sábado · Antes (30 min).** **Fracaso productivo**: ordenar la salida esperada de un
fragmento con `console.log`, `setTimeout(…, 0)` y una promesa resuelta. Casi nadie acierta,
y ése es el objetivo.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Contraste. Se cuentan los aciertos en voz alta y se dice que ser pocos es
  lo normal.
- `00:20–01:20` · Modelado: un solo hilo, la pila, la cola de tareas y el bucle de eventos
  dibujado en pantalla; la promesa y sus tres estados; `async`/`await` como azúcar sobre lo
  mismo; `try`/`catch`. Después, HTTP: métodos, familias de códigos de estado, cabeceras,
  intercambio entre orígenes, `fetch`, y la trampa clásica de que `fetch` **no rechaza**
  ante un 404. JSON y su capa de transformación.
- `01:20–02:00` · Instrucción entre pares con fragmentos de orden de ejecución no obvio.

**Sábado · Después (30 min).** `Q07` · espaciado: S06, S04.

**Domingo · Antes (30 min).** Predecir qué devolverá la petición de partida y qué falla al
recibir datos incompletos.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Predicción y contraste con una respuesta deliberadamente sucia.
- `00:15–01:45` · Cliente HTTP encapsulado en módulo, con los **cuatro estados de interfaz**
  implementados y anunciados: cargando, éxito, vacío y error. Capa de transformación
  resistente a datos ausentes o con tipo inesperado.
- `01:45–02:00` · Validación: la interfaz no se rompe con ninguno de los seis cuerpos de
  respuesta defectuosos provistos; los cuatro estados se anuncian a lector de pantalla.

**Domingo · Después.** `T07` · Los cuatro estados y la capa de datos en el proyecto.

**Criterio de aceptación.** Los cuatro estados existen y son accesibles. Una interfaz que
sólo contempla el éxito no aprueba.

---

### Semana 08 · Modelado de datos y Firebase Cloud Firestore

> **RA** RA-C2 · RA-C3 **·** **IA** **N0 en el diseño**, N3 en el código **·** **Andamiaje** A4 **·** **Entrega** `L08` **·** **COMPUERTA G2**

**Sábado · Antes (30 min).** Dibujar **en papel**, sin ayuda de ningún tipo, cómo guardaría
los datos de su negocio. Fotografiar y entregar.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Se proyectan varios papeles anónimos y se comparan enfoques.
- `00:20–01:20` · Modelado: entidad y relación; el modelo documental y por qué invierte la
  regla; la pregunta que gobierna todo el diseño, que no es *cómo son mis datos* sino
  **cómo los voy a consultar**; desnormalización deliberada y su coste de escritura;
  colección, documento, subcolección; índices compuestos; y el modelo de facturación por
  operación de Firestore, con la advertencia de que un bucle mal escrito genera una factura.
- `01:20–02:00` · Taller: cada pareja rediseña el esquema del otro para una consulta nueva
  que no estaba prevista.

**Sábado · Después (30 min).** `Q08` · espaciado: S07, S05.

**Domingo · Antes (30 min).** Listar las ocho consultas que su aplicación necesitará.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Revisión cruzada de las listas de consultas.
- `00:15–01:45` · Creación del proyecto de Firebase y de las colecciones del esquema
  aprobado; carga de datos de prueba; primera lectura desde la aplicación; primera
  suscripción en tiempo real con dos pestañas abiertas.
- `01:45–02:00` · Validación: la lectura funciona, la suscripción se cancela al desmontar, y
  no hay claves sensibles en el repositorio.

**Domingo · Después.** `T08` · Colecciones del proyecto propio creadas y pobladas.

> ### ⚑ Compuerta G2 · Modelo de datos aprobado
> **Vence:** domingo de la semana 8. **Bloquea la compuerta G3.** Esquema con cada
> colección y sus campos tipados, las ocho consultas previstas y la **justificación escrita
> de cada desnormalización**. Se defiende oralmente a nivel **N0**: la arquitectura de datos
> no se delega. Rúbrica en D7 §11.2.

**Criterio de aceptación.** Cada decisión de desnormalización tiene una consulta que la
justifica. Un esquema bonito sin consultas que lo motiven no aprueba.

---

### Semana 09 · Operaciones sobre datos y panel de administración

> **RA** RA-C3 · RA-A1 · RA-A4 **·** **IA** N3 **·** **Andamiaje** A4 **·** **Entrega** `L09` **·** **DAA-2**

**Sábado · Antes (30 min).** Micro-guía *«De un formulario accesible a un documento en la
nube»*. Buscar tres interfaces reales con confirmación de borrado y evaluar cuál protege
mejor de un error.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Apertura con los ejemplos.
- `00:20–01:20` · Modelado: el recorrido del dato desde el control del formulario hasta el
  documento persistido; validación en cliente frente a validación en servidor y por qué la
  primera nunca basta; marcas de tiempo del servidor; idempotencia y el problema del doble
  envío; actualización parcial frente a sustitución; borrado físico frente a lógico; y el
  diseño accesible de la confirmación destructiva, con foco atrapado y devuelto.
- `01:20–02:00` · Instrucción entre pares: *¿qué pasa si el usuario pulsa enviar dos veces?*
  y *¿qué ocurre con dos escrituras simultáneas?*

**Sábado · Después (30 min).** `Q09` · espaciado: S08, S06.

**Domingo · Antes (30 min).** Predecir qué ocurre al enviar el formulario sin conexión, y
bocetar el panel propio.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Predicción y contraste en modo sin red.
- `00:15–01:45` · Inserción desde el formulario accesible con bloqueo del doble envío y
  confirmación anunciada; y **panel de administración en tiempo real**: tabla accesible con
  encabezados asociados, edición, borrado con confirmación y deshacer, filtros y contador de
  pendientes. Equivalente reducido de **F18** y **F25**.
- `01:45–02:00` · Validación: la llegada de un dato nuevo mientras se lee la tabla no
  desplaza el contenido ni roba el foco; todo operable sólo con teclado.

**Domingo · Después.** `T09` · Formulario conectado y panel del proyecto propio.

> **DAA-2 · La convocatoria más importante de las cuatro.** Examina código construido
> **dirigiendo agentes**, tres semanas después de abrirse el nivel N3. Es el punto de mayor
> riesgo de erosión de la autoría en todo el programa.

**Criterio de aceptación.** El doble envío no duplica. La confirmación se percibe sin ver la
pantalla.

---

### Semana 10 · Autenticación, reglas de seguridad y despliegue continuo

> **RA** RA-D1 · RA-D2 · RA-C4 · RA-F1 **·** **IA** **N0 en el diseño de reglas**, N3 en el resto **·** **Andamiaje** A4 **·** **Entrega** `L10` **·** **Cierre del Nivel II** **·** **Fracaso productivo**

**Sábado · Antes (30 min).** **Fracaso productivo**: se entrega la URL de una aplicación de
práctica del Instituto con reglas abiertas. Intentar leer y modificar datos que no deberían
ser accesibles, y documentar lo conseguido. Es un entorno del Instituto y nada más.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Puesta en común de lo que cada quien logró leer y borrar. Ver la propia
  base de datos vaciada por un compañero no lo produce ninguna diapositiva.
- `00:20–01:20` · Modelado: identidad, autenticación y autorización como tres cosas
  distintas; por qué las contraseñas nunca se almacenan; **Firebase Authentication**, el
  testigo firmado y su caducidad; control de acceso por roles y mínimo privilegio. Después:
  el cliente **nunca** es de confianza; el lenguaje de reglas de Firestore; denegación por
  defecto; validación de forma en la propia regla; por qué **ocultar el botón no protege la
  ruta**; y la **batería de casos negativos** como única prueba aceptable. Y por último:
  ramas, revisión de código, versionado Elysium, e **integración continua que bloquea la
  publicación** cuando los umbrales no se cumplen. Secretos y variables de entorno: una
  clave en el historial ya está comprometida.
- `01:20–02:00` · Escritura colectiva de reglas, atacadas en directo por el docente.

**Sábado · Después (30 min).** `Q10` · espaciado: S09, S07.

**Domingo · Antes (30 min).** Escribir la matriz de permisos del proyecto y ocho casos
negativos: ocho cosas que **nadie** debería poder hacer.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Revisión cruzada de matrices y casos negativos entre parejas.
- `00:15–01:45` · Registro, inicio y cierre de sesión con mensajes que **no revelan si el
  correo existe**; área privada y área de administración; reglas de Firestore que reflejan
  la matriz, con batería automatizada en el emulador local; y despliegue continuo con
  compuerta activa. Se provoca a propósito un fallo de accesibilidad para **ver el bloqueo
  funcionar**, se corrige y se publica.
- `01:45–02:00` · Validación: los ocho casos negativos fallan, los cuatro positivos pasan, y
  existe evidencia de una publicación bloqueada y luego corregida.

**Domingo · Después.** `T10` · Acceso autenticado, reglas y despliegue en el proyecto propio.
**Cierre del Nivel II.**

**Criterio de aceptación.** **Cero casos negativos que pasen.** Uno solo que pase es hallazgo
crítico. Un cliente autenticado no puede leer ni un documento del área de administración,
comprobado **desde la consola** y no sólo desde la interfaz.

---

## NIVEL III · Cierre del proyecto y emprendimiento · Semanas 11 a 15

> **Se abre el nivel N4**, y sólo en la semana 11: agentes que actúan por sí mismos sobre
> sistemas reales, donde el peor error ya no se revierte con `git`.
>
> **Dos semanas de cierre técnico y tres de emprendimiento.** No es un nivel técnico con un
> apéndice de negocio: son dos bloques del mismo peso. Quien termine con una plataforma
> impecable y sin saber a quién se la va a ofrecer no ha terminado el programa.

### Semana 11 · La transacción del negocio y el agente supervisado

> **RA** RA-C5 · RA-E5 · RA-B2 **·** **IA** **N4** **·** **Andamiaje** A5 **·** **Entrega** `L11` **·** **Fracaso productivo**

**Sábado · Antes (30 min).** **Fracaso productivo**: escribir la función que decide si dos
reservas se solapan. Y listar tres cosas de su aplicación que **no deberían** ejecutarse en
el navegador.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Se proyectan varias soluciones y se rompen con casos límite: reservas
  contiguas, de duración cero, que cruzan la medianoche.
- `00:20–01:20` · Modelado en dos mitades. **La transacción:** tiempo universal frente a hora
  local, husos y cambios estacionales, el algoritmo correcto de solapamiento, condiciones de
  carrera, y el patrón de rejilla accesible con navegación por flechas (**F24**). **El agente
  en el servidor:** Firebase Cloud Functions, disparadores, gestión de secretos, y la regla
  dura de que toda clave de un tercero vive en el servidor. Diseño de un agente con **carta
  de límites**: qué puede hacer, qué no puede hacer nunca, qué exige confirmación humana, qué
  se registra y cómo se revierte.
- `01:20–02:00` · Instrucción entre pares: *¿qué es lo peor que puede hacer este agente si el
  modelo se equivoca?*

**Sábado · Después (30 min).** `Q11` · espaciado: S10, S08.

**Domingo · Antes (30 min).** Reglas de disponibilidad del propio negocio y **carta de
límites** del propio agente.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Revisión cruzada de las cartas de límites.
- `00:15–01:45` · La transacción del negocio (reserva, pedido o alta) con impedimento del
  doble apunte, construida dirigiendo al agente. Y una función de servidor que, ante una
  transacción nueva, genera con un modelo un **borrador de respuesta que queda pendiente de
  aprobación humana**, con bitácora de entrada, salida y decisión.
- `01:45–02:00` · Validación: **una transacción completa realizada sólo con teclado y lector
  de pantalla**; cero envíos automáticos sin aprobación.

**Domingo · Después.** `T11` · Transacción operativa y agente supervisado en el proyecto.

**Criterio de aceptación.** Una persona ciega completa la transacción de principio a fin.
**Cero envíos automáticos sin revisión humana**: un agente que puede enviar solo es hallazgo
crítico.

---

### Semana 12 · Auditoría técnica, endurecimiento y congelación

> **RA** RA-F2 · RA-A4 · RA-A5 · RA-D3 **·** **IA** N4 **·** **Entrega** `L12` **·** **COMPUERTA G3** **·** **DAA-3**

**Sábado · Antes (30 min).** Ejecutar la Auditoría Técnica Elysium completa sobre el proyecto
propio y **predecir la puntuación** antes de mirar el informe. Buscar activamente tres
formas de romper la propia plataforma.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Contraste entre puntuación esperada y obtenida. Se comenta el sesgo
  sistemático del grupo, que casi siempre se sobreestima.
- `00:20–01:20` · Modelado: lectura de un informe de rendimiento y causa raíz de cada
  métrica; presupuesto de rendimiento; la disciplina de medir antes y después de cada cambio.
  Modelo de amenaza: inyección, escalada de privilegios, exposición de secretos, dependencias
  vulnerables, limitación de tasa. Cabeceras de seguridad de la plataforma con el ataque que
  previene cada una (**F07 · Security Core**). Y el plan de respuesta ante incidente, con la
  notificación de violación de datos en 72 horas.
- `01:20–02:00` · **Ataque cruzado autorizado**: cada estudiante intenta vulnerar la
  plataforma de otro, con consentimiento escrito previo y dentro del entorno del Instituto.
  Todo hallazgo se comunica en privado a su autor antes de comentarse.

**Sábado · Después (30 min).** `Q12` · espaciado: S11, S09.

**Domingo · Antes (30 min).** Recibir el informe de quien le atacó y ordenar la remediación
por severidad.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Validación del plan de remediación con el docente.
- `00:15–01:45` · Remediación de todo hallazgo crítico y mayor, con medición antes y después,
  y un **caso negativo automatizado por cada vector encontrado**. Cabeceras configuradas y
  verificadas. Reauditoría.
- `01:45–02:00` · **Congelación de funcionalidad.**

**Domingo · Después.** `T12` · Proyecto sin hallazgos críticos y **congelado**.

> ### ⚑ Compuerta G3 · Auditoría Técnica del producto
> **Vence:** domingo de la semana 12. **Bloquea la compuerta G4.** ATE-A, ATE-P, ATE-S,
> ATE-Q y ATE-D **sin hallazgos críticos**.
>
> **A partir de aquí no se añaden funciones nuevas.** Las tres semanas siguientes son
> negocio, cumplimiento y memoria, y describen la plataforma que existe. Si el código
> siguiera cambiando, la descripción sería falsa.

> **DAA-3.** Examina el producto completo y congelado.

**Criterio de aceptación.** Cada hallazgo tiene un caso negativo que lo impide en el futuro.
Remediar sin prueba no cuenta: vuelve a ocurrir.

---

### Semana 13 · Emprendimiento I · el negocio detrás de la plataforma

> **RA** RA-G1 **·** **IA** N4 **·** **Andamiaje** A5 **·** **Entrega** `L13`

**Sábado · Antes (30 min).** Releer la Carta de Anteproyecto de la semana 2 y anotar **qué ha
resultado ser falso**. Hablar con una persona que podría ser cliente y apuntar textualmente
tres frases suyas.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Puesta en común: qué supuesto se cayó. Casi todos se caen, y decirlo en
  público es la lección.
- `00:20–01:20` · Modelado: lienzo Lean para micronegocios; segmento, problema, propuesta
  única, canales, ingresos y costes; identificación del **supuesto más peligroso** y diseño
  del experimento más barato que puede refutarlo; economía unitaria mínima, con coste de
  adquisición, valor del cliente y punto de equilibrio; y cómo se fija un precio sin adivinar.
- `01:20–02:00` · Taller por pares: cada persona **ataca** el lienzo del otro.

**Sábado · Después (30 min).** `Q13` · espaciado: S12, S10.

**Domingo · Antes (30 min).** Formular por escrito el supuesto más peligroso del propio
negocio.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Revisión de supuestos.
- `00:15–01:45` · Lienzo completo, economía unitaria con números propios, y **el experimento
  de validación lanzado de verdad**: encuesta, conversaciones con cinco clientes potenciales
  o página de captación publicada.
- `01:45–02:00` · Presentación de dos minutos por persona.

**Domingo · Después.** `T13` · Lienzo, precios y experimento en marcha.

**Criterio de aceptación.** El experimento tiene un **criterio numérico** que, de no
alcanzarse, obliga a cambiar el modelo. Sin ese criterio no es un experimento, es una ilusión
con formulario.

---

### Semana 14 · Emprendimiento II · marca, redes y captación

> **RA** RA-G2 **·** **IA** N4 **·** **Andamiaje** A5 **·** **Entrega** `L14`

**Sábado · Antes (30 min).** Elegir tres marcas del propio sector y describir en una frase qué
promete cada una. Buscar el propio negocio en un buscador y en un asistente conversacional.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Apertura con los hallazgos.
- `00:20–01:20` · Modelado en tres bloques. **Marca:** identidad mínima viable, nombre, paleta
  ya validada por contraste, voz y tono, y la promesa de marca entendida como restricción de
  producto y no como adorno. **Redes y contenido:** qué red sirve a qué negocio y cuál no
  sirve a ninguno; ritmo sostenible de publicación para una persona sola; contenido que capta
  frente a contenido que entretiene; y la advertencia de que una red social es infraestructura
  alquilada mientras la plataforma propia es infraestructura poseída. **Descubrimiento:**
  metadatos, datos estructurados, mapa del sitio, previsualización enriquecida y ficheros de
  contexto para asistentes (**F19 · Discovery Core**, **F20 · SEO**).
- `01:20–02:00` · Crítica de marca entre pares con prueba ciega de promesas.

**Sábado · Después (30 min).** `Q14` · espaciado: S13, S11.

**Domingo · Antes (30 min).** Escribir la promesa de marca en una sola frase y las diez
consultas por las que quiere que le encuentren.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Prueba ciega de promesas entre pares.
- `00:15–01:45` · Manual de marca de una página; reescritura de todos los textos de la
  plataforma conforme a la voz definida; perfiles sociales creados y coherentes; plan de
  contenido de ocho semanas realista para una persona sola; y metadatos, datos estructurados y
  previsualización configurados.
- `01:45–02:00` · Validación con herramienta de resultados enriquecidos y revisión de
  coherencia entre marca, interfaz y promesa.

**Domingo · Después.** `T14` · Marca, presencia y descubrimiento del proyecto propio.

**Criterio de aceptación.** La promesa de marca, la interfaz y los perfiles sociales dicen lo
mismo. El plan de contenido es sostenible por una sola persona: si exige publicar a diario, se
rechaza por irreal.

---

### Semana 15 · Cumplimiento legal, memoria y ensayo

> **RA** RA-D4 · RA-G3 · RA-F3 **·** **IA** N4 **·** **Entrega** `L15` **·** **COMPUERTA G4**

**Sábado · Antes (30 min).** Inventariar **todos** los datos personales que su plataforma
recoge, campo por campo. Localizar la sede electrónica oficial del registro mercantil y de la
administración tributaria de su propio país.

**Sábado · Durante (120 min).**
- `00:00–00:20` · Puesta en común de los datos personales que nadie había contado, que casi
  siempre son las direcciones IP y los registros de acceso.
- `00:20–01:20` · Modelado: qué es un dato personal y cuál es sensible; bases legales;
  minimización y plazo de conservación; derechos de la persona interesada; responsable y
  encargado; transferencias fuera de la Unión; consentimiento previo de cookies (**F08**); el
  Reglamento (UE) 2016/679 junto a la Ley n.º 8968 de Costa Rica; y la ruta de formalización
  comercial, con Costa Rica y Portugal como casos trabajados y una plantilla común para el
  resto de jurisdicciones.
- `01:20–02:00` · Taller: elegir base legal para ocho tratamientos concretos, y estructura de
  la memoria técnica.

**Sábado · Después (30 min).** `Q15` · recuperación acumulativa de todo el programa.

**Domingo · Antes (30 min).** Borrador del registro de actividades de tratamiento.

**Domingo · Durante (120 min).**
- `00:00–00:15` · Revisión cruzada de registros.
- `00:15–01:30` · Expediente legal completo: política de privacidad, aviso legal, términos y
  gestión de consentimiento. Nivel N4 permitido para generar borradores, con **revisión
  obligatoria línea a línea** y verificación de que cada afirmación corresponde a lo que la
  plataforma realmente hace. Cierre de la memoria técnica.
- `01:30–02:00` · Primer ensayo cronometrado del pitch, con retorno de dos compañeros.

**Domingo · Después.** `T15` · Expediente publicado, memoria definitiva y pitch cerrado.

> ### ⚑ Compuerta G4 · Cumplimiento y memoria
> **Vence:** domingo de la semana 15. **Bloquea la defensa.** ATE-C completo sin hallazgos
> críticos, más la memoria técnica conforme al D7 §14.

**Criterio de aceptación.** Cada tratamiento del registro tiene base legal, plazo y cauce de
ejercicio de derechos. Una política de privacidad que menciona funcionalidades que la
plataforma no tiene se devuelve: es una declaración falsa.

> **Límite declarado.** Este bloque enseña a navegar el procedimiento y a saber qué
> preguntar. **No es asesoramiento jurídico ni fiscal**, y así consta en el material y en el
> certificado.

---

## SEMANA 16 · Demo Day y sustentación

> **RA** RA-G4 **·** **IA** **N0 estricto** **·** **Entrega** `H` **·** **Presencia obligatoria** **·** **DAA-final**

**Sábado · Antes.** Comprobación técnica: plataforma en producción, URL accesible, guion
listo, entorno de presentación probado.

**Sábado · Durante (120 min) · DEMO DAY.** Sesión pública, retransmitida, grabada y
subtitulada, con invitados externos. Cada estudiante presenta **7 minutos** con demostración
en vivo de la plataforma funcionando y de su modelo de negocio. Sin diapositivas de relleno.

**Domingo · Durante (120 min) · SUSTENTACIÓN TÉCNICA.** En salas paralelas, ante panel de tres
personas con **al menos un auditor externo al Instituto** (Carta, art. 26):

| Fase | Duración | Contenido |
|---|:---:|---|
| Exposición técnica | 10 min | Arquitectura, decisiones y alternativas descartadas |
| **Defensa de autoría final** | 10 min | Modificación de código en vivo, a nivel **N0** |
| Preguntas del panel | 15 min | Técnicas, de negocio y de cumplimiento |
| Deliberación | 5 min | A puerta cerrada |

**Domingo · Cierre.** Acto de graduación: certificados, menciones (D3 §3.1) y publicación de
los proyectos en la galería de la generación.

**Preguntas que siempre se hacen**, y que por tanto se entrenan en la semana 15: *¿por qué
eligió esta estructura de datos?*, *¿qué parte de esto no escribió usted?*, *¿qué haría si
mañana tuviera mil usuarios?*, *¿cómo sabe que es accesible?*, *¿qué dato personal guarda y
con qué base legal?*, *¿qué es lo peor que puede hacer su agente si el modelo se equivoca?*,
*¿a quién le va a vender esto la semana que viene?*

---

# PARTE III · ADMINISTRACIÓN

## 6 · Mapa de evaluación

| Componente | Peso | Instrumentos |
|---|:---:|---|
| **A · Continua** | 40 % | `Q01`–`Q15` (12 mejores) 15 % · `L01`–`L15` 25 % |
| **B · Proyecto** | 30 % | `T01`–`T15` 12 % · G1 (4 %) + G2 (6 %) + G3 (5 %) + G4 (3 %) 18 % |
| **C · Hito final** | 30 % | Producto 35 % · memoria 25 % · sustentación 25 % · pitch 15 % |
| **Apto / no apto** | — | **4 DAA** (S4, S9, S12, S16) · asistencia ≥ 80 % · `AI-USE.md` completo |

## 7 · Estructura del calendario

Las tres generaciones del año siguen la misma estructura de dieciséis semanas consecutivas,
sin receso interno, con un fin de semana de separación entre generaciones (Carta, art. 45).
Las fechas concretas de cada generación se publican en el D5 §17.

| Semana | Nivel | Marca |
|:---:|:---:|---|
| 01 | I | Arranque · lectura del Compromiso λ |
| 02 | I | **G1 · Carta de Anteproyecto** |
| 03 | I | |
| 04 | I | **DAA-1** · fracaso productivo |
| 05 | I | Fundamentos de IA · **cierre del Nivel I** |
| 06 | II | **Apertura de N3** |
| 07 | II | Fracaso productivo |
| 08 | II | **G2 · Modelo de datos** (defensa a N0) |
| 09 | II | **DAA-2** |
| 10 | II | Fracaso productivo · **cierre del Nivel II** |
| 11 | III | **Apertura de N4** · fracaso productivo |
| 12 | III | **G3 · Auditoría del producto** · **DAA-3** · **congelación** |
| 13 | III | Emprendimiento I |
| 14 | III | Emprendimiento II |
| 15 | III | **G4 · Cumplimiento y memoria** · cierre de reintentos |
| 16 | — | **DEMO DAY y SUSTENTACIÓN** · **DAA-final** · presencia obligatoria |

**Aviso de cambio de hora.** El horario está anclado a **15:00 UTC**, de modo que **nada
cambia nunca para América Latina continental**; sólo se desplaza el reloj de pared de quienes
viven en un territorio que todavía cambia de hora. La Secretaría lo anuncia por escrito la
semana previa a cada transición.

## 8 · Qué **no** cabe en dieciséis semanas

Se declara aquí para que nadie lo descubra en la semana 9, y para que ninguna pieza de
difusión lo insinúe:

- **No** se estudian marcos de trabajo de JavaScript ni preprocesadores de CSS.
- **No** se alcanza dominio en optimización profunda de Core Web Vitals.
- **No** se escriben pruebas propias desde cero: se ejecutan y se interpretan las provistas.
- **No** hay estructura multiidioma ni multidivisa, ni aplicación instalable.
- **No** hay investigación científica a cargo del estudiante (Carta, art. 53).
- **No** se imparte asesoría jurídica, fiscal ni contable.

La lista completa de qué queda **dominado** y qué queda **introducido**, resultado por
resultado, está en el D2 §5.9 y se transcribe en el certificado.

## 9 · Recursos permanentes

| Recurso | Uso |
|---|---|
| `elysium-lab` (Codespaces) | Repositorio de laboratorios con arnés de pruebas |
| `<usuario>-tfg` | Repositorio personal del proyecto |
| MDN Web Docs | Fuente canónica de la plataforma web |
| Documentación oficial de Firebase | Firestore, Authentication, Cloud Functions |
| `axe DevTools` · Lighthouse · validador del W3C | Auditoría |
| Lector de pantalla del sistema | NVDA, VoiceOver u Orca |
| Guía rápida WCAG 2.2 (W3C) | Referencia normativa |
| `ELYSIUM-STANDARDS.md` | Canon técnico de la empresa (D2 §12) |

## 10 · Contrato de expectativas del docente

Publicar la micro-guía del sábado con 72 horas de antelación; devolver toda calificación en 7
días con los tres campos obligatorios; grabar y subtitular las 32 sesiones; **no tocar nunca
el teclado del estudiante**; **desactivar todo asistente de IA en la pantalla de proyección
durante el Nivel I**; convocar las cuatro Defensas Aleatorias de Autoría; asegurar la
presencia del auditor externo en la sustentación, cuya ausencia obliga a aplazar y no a
celebrar sin él; y anotar en §11 cualquier semana en la que menos del 60 % alcance el criterio
en primer intento, que se considerará defectuosa **por diseño** y no por el grupo (D1 §9).

## 11 · Registro de erratas y de semanas defectuosas

| Generación | Semana | Naturaleza | Corrección aplicada | Efecto sobre notas |
|---|---|---|---|---|
| *(vacío al inicio)* | | | | |

---

*Elysium λ Institute of Development & Research · D4 · «Abstrahere, aedificare, probare.»*
