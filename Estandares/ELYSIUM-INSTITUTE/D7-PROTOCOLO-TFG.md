# Protocolo del Trabajo Final de Graduación
### Elysium λ Institute of Development & Research
### Documento D7 · v1.0.0 · Agosto de 2026

> **Cómo leer este documento.** Describe el recorrido completo del Trabajo Final de
> Graduación, que empieza en la semana 1 y termina en la 16. La Parte I fija su naturaleza
> y las reglas de elección del proyecto. La Parte II detalla las cuatro fases y sus
> compuertas. La Parte III contiene las rúbricas. La Parte IV especifica la memoria y la
> defensa. La Parte V trata propiedad intelectual y casos especiales.
>
> **La regla que gobierna todo el protocolo.** El proyecto no es una práctica de curso: es
> **la estructura base de un emprendimiento digital real**, y se construye desde el primer
> domingo con la misma calidad que tendría un proyecto de producción de Elysium λ. El
> código no sabe que es un ejercicio; para él, ya es el sitio del cliente.

---

# PARTE I · NATURALEZA Y ELECCIÓN

## 1 · Qué es el TFG Elysium λ

Un **emprendimiento digital en producción**, propiedad del estudiante, construido durante
16 semanas mediante la Transferencia dominical, auditado bajo los umbrales de la Auditoría
Técnica Elysium, con su marca, su modelo de negocio y su cumplimiento legal, acompañado de
una memoria técnica y defendido ante un panel con auditor externo.

No es una tesis. No es un prototipo. No es una demostración. Es un sistema que funciona,
que cumple la normativa aplicable y que alguien puede usar el lunes siguiente a la
graduación.

## 2 · Los cinco principios

1. **Un solo proyecto durante las 16 semanas.** Cambiar de proyecto reinicia el reloj y
   sólo se autoriza en las condiciones del §16.
2. **Cliente identificado.** Real o plausible, pero con nombre, contexto y problema
   concreto. Un proyecto «para pymes en general» no es admisible: no se puede diseñar para
   todo el mundo.
3. **Construcción incremental y continua.** Cada domingo el proyecto avanza. No hay semanas
   de acumulación seguidas de esfuerzos heroicos.
4. **Calidad de producción desde el primer archivo.** Sin carpetas llamadas «prueba», sin
   código muerto, sin datos de ejemplo incrustados, sin `console.log` de depuración.
5. **Autoría demostrable.** El estudiante puede explicar y modificar en vivo cualquier
   línea, en cualquier momento (Carta, art. 12).

## 3 · Los cinco arquetipos admisibles

Para que el currículo se aplique íntegro, el proyecto debe encajar en uno de estos
arquetipos. La restricción no limita la creatividad: canaliza el dominio de negocio hacia
una arquitectura que el programa enseña de verdad.

| # | Arquetipo | Ejemplos | Qué ejercita |
|:---:|---|---|---|
| **1** | **Servicio con cita previa** | Fisioterapia, peluquería, taller mecánico, clases particulares | Agenda, área privada, recordatorios |
| **2** | **Catálogo con pedido** | Comercio local, artesanía, alimentación, floristería | Catálogo, pedido, seguimiento |
| **3** | **Formación o contenido con acceso restringido** | Academia, taller, escuela de música, membresía | Matrícula, área privada, progreso |
| **4** | **Directorio o intermediación local** | Guía de comercios, asociación sectorial, bolsa de servicios | Fichas, búsqueda, contacto, moderación |
| **5** | **Gestión interna de una micro-organización** | Asociación, cooperativa, clínica pequeña, club deportivo | Panel con roles, registros, informes |

## 4 · Criterios de admisibilidad

| # | Requisito | Por qué |
|:---:|---|---|
| 1 | Requiere **autenticación** de al menos dos roles distintos | Sin ello no se ejercita el dominio D |
| 2 | Requiere **datos persistentes** en Firestore con operaciones completas | Sin ello no se ejercita el dominio C |
| 3 | Incluye al menos una **transacción**: reserva, pedido, matrícula o alta | Es el núcleo de la semana 11 |
| 4 | Tiene un **cliente identificable** con nombre y contexto | Principio 2 |
| 5 | Es **legal** en la jurisdicción del estudiante | Se verifica en G1 |
| 6 | **No trata datos de categoría especial** salvo con salvaguardas expresas | Ver §5 |
| 7 | Puede construirse dentro de las **capas gratuitas** de los servicios | Equidad de acceso (Carta, art. 16) |

## 5 · La regla de los datos sensibles

Varios arquetipos rozan datos de salud: una agenda de fisioterapia, una clínica pequeña, un
club deportivo. El Reglamento (UE) 2016/679 trata los datos de salud como **categoría
especial** y su tratamiento exige salvaguardas que exceden el alcance formativo del
programa.

**Regla dura.** Un TFG puede gestionar **metadatos de la cita** (quién, cuándo, qué
servicio, duración, precio, estado). **No puede almacenar contenido clínico**:
diagnósticos, historiales, notas de evolución ni datos de salud de ningún tipo. Si el
negocio real los necesita, se documenta en la memoria como funcionalidad **fuera de
alcance** con su justificación normativa, lo cual es en sí mismo un ejercicio profesional
valioso.

La misma regla se aplica a datos de menores, datos biométricos, datos financieros completos
y datos de afiliación sindical, religiosa o política.

---

# PARTE II · LAS CUATRO FASES

## 6 · Vista general

| Fase | Semanas | Qué produce | Compuerta |
|:---:|:---:|---|---|
| **F0 · Preparación** | Módulo 0 | Idea preliminar y entorno listo | — |
| **F1 · Anteproyecto** | 1–2 | Nicho, cliente, problema, propuesta de valor | **G1** (S02) |
| **F2 · Construcción** | 3–12 | Interfaz accesible, lógica, datos, acceso, transacción, auditoría | **G2** (S08) · **G3** (S12) |
| **F3 · Negocio y cumplimiento** | 13–15 | Modelo de negocio validado, marca, expediente legal, memoria | **G4** (S15) |
| **F4 · Defensa** | 16 | Demo Day y sustentación | **H** (S16) |

## 7 · Fase por fase

### F0 · Preparación · Módulo 0

Trabajo asíncrono sin evaluación. Se entrega la nota de una página *«el negocio que quiero
construir»*. No es vinculante: su función es que la semana 1 empiece con material sobre el
que conversar.

### F1 · Anteproyecto · Semanas 1 y 2

| Semana | Actividad | Producto |
|:---:|---|---|
| 1 | Repositorio personal con la idea declarada en cinco líneas | `README.md` inicial |
| 2 | Investigación de nicho, cliente concreto identificado, redacción de la Carta | **Carta de Anteproyecto** |

> **⚑ G1 · Carta de Anteproyecto.** Vence el domingo de la semana 2 a las 23:59 UTC.
> **Bloquea todas las Transferencias posteriores.** Plantilla en el Anexo I; rúbrica en
> §11.1.

### F2 · Construcción · Semanas 3 a 12

Las Transferencias `T03` a `T12` levantan la plataforma: sistema de tokens y responsividad,
modelo de dominio, validación accesible, capa de datos, colecciones en Firestore,
operaciones completas, panel de administración, autenticación y reglas, despliegue continuo,
la transacción del negocio, el agente supervisado y el endurecimiento.

> **⚑ G2 · Modelo de datos.** Semana 8. Se **defiende oralmente a nivel N0**: la
> arquitectura de datos no se delega. Rúbrica en §11.2.
>
> **⚑ G3 · Auditoría Técnica del producto.** Semana 12. **Sin hallazgos críticos.**
> **Congelación de funcionalidad: a partir de aquí no se añaden funciones nuevas.**
> Rúbrica en el D3 §11.

### F3 · Negocio y cumplimiento · Semanas 13 a 15

Lienzo Lean con el supuesto más peligroso identificado y un experimento real de validación;
economía unitaria con números propios; manual de marca, perfiles sociales y plan de
contenido; descubrimiento técnico; expediente legal completo; y memoria técnica.

> **⚑ G4 · Cumplimiento y memoria.** Semana 15. **Bloquea la defensa.** Rúbrica en §11.3.

### F4 · Defensa · Semana 16

Demo Day público el sábado y sustentación técnica el domingo, ante panel con auditor externo
(Carta, art. 26).

> **⚑ H · Graduación.** Rúbrica en §11.4.

## 8 · Cronograma de Transferencias

| Sem. | Transferencia | Sem. | Transferencia |
|:---:|---|:---:|---|
| 01 | Repositorio e idea declarada | 09 | Formulario conectado y panel de administración |
| 02 | Esqueleto semántico y formulario · **G1** | 10 | Autenticación, reglas y despliegue con compuerta |
| 03 | Sistema de tokens y responsividad | 11 | Transacción del negocio y agente supervisado |
| 04 | Modelo de datos del negocio en JavaScript | 12 | Sin hallazgos críticos · **G3 · congelación** |
| 05 | Validación accesible y análisis de textos | 13 | Lienzo, precios y experimento en marcha |
| 06 | Componente dirigido al agente y fallo depurado | 14 | Marca, presencia y descubrimiento |
| 07 | Los cuatro estados y la capa de datos | 15 | Expediente legal y memoria · **G4** |
| 08 | Colecciones creadas y pobladas · **G2** | 16 | **Demo Day y sustentación · H** |

## 9 · Tutoría

| Momento | Formato | Duración |
|---|---|:---:|
| Semanal | Retroalimentación escrita de la Transferencia | — |
| Semanas 2, 8, 12 y 15 | Tutoría individual **obligatoria**, antes de cada compuerta | 20 min |
| Semanas 5 y 10 | Tutoría de cierre de nivel, con informe formativo | 20 min |
| A demanda | Consulta por canal asíncrono, respuesta en 48 h laborables | — |
| Riesgo detectado | Protocolo del D1 §8.1 | Según fase |

**Seis tutorías individuales obligatorias.** La ausencia injustificada a dos de ellas es
señal de riesgo y activa el protocolo de abandono. Con un aula de diez, las sesenta tutorías
del programa suman unas veinte horas, de las cuales las de cierre de nivel son delegables a
tutores pares (Carta, art. 40).

## 10 · Qué hace y qué no hace el tutor

| Sí | No |
|---|---|
| Pregunta hasta que el estudiante encuentra el error | Escribe código en el proyecto del estudiante |
| Señala qué criterio de la rúbrica no se cumple | Rediseña la solución por él |
| Propone dos caminos y sus consecuencias | Elige el camino |
| Revisa el `AI-USE.md` y pregunta por los rechazos | Acepta una entrega sin declaración |
| Detiene un proyecto inviable a tiempo | Deja avanzar diez semanas algo que no llegará |

---

# PARTE III · RÚBRICAS

> Todas usan la escala del D3 §3. Aprobación en **70**. El estudiante las conoce antes de
> empezar la fase.

## 11.1 · G1 · Carta de Anteproyecto

| Criterio | Peso | Insuficiente | Suficiente | Notable | Excelente |
|---|:---:|---|---|---|---|
| **Concreción del cliente** | 30 % | «Pymes» o «todo el mundo». | Segmento definido. | Cliente con nombre y contexto. | Cliente con nombre, contexto y una conversación real documentada. |
| **Problema** | 25 % | Enunciado como falta de web. | Problema de negocio identificado. | Problema con su coste actual estimado. | Coste estimado con evidencia o testimonio. |
| **Propuesta de valor** | 20 % | Genérica. | Clara en una frase. | Clara y diferenciada de los competidores. | Además, declara qué **no** hará. |
| **Análisis de alternativas** | 15 % | Ausente. | Tres competidores listados. | Tres analizados con fortalezas y huecos. | Además, identifica el hueco que ocupará. |
| **Encaje con un arquetipo** | 10 % | No encaja o no lo declara. | Encaja. | Encaja y justifica la elección. | Encaja y anticipa las funciones que necesitará. |

## 11.2 · G2 · Modelo de datos

| Criterio | Peso | Umbral |
|---|:---:|---|
| Cobertura de consultas | 30 % | Las ocho consultas previstas se resuelven con el esquema |
| Justificación de la desnormalización | 30 % | **Cada** decisión tiene una consulta que la motiva |
| Tipado y restricciones | 15 % | Todos los campos con tipo y obligatoriedad declarados |
| Estimación de volumen a 12 meses | 10 % | Presente y razonada |
| **Defensa oral a nivel N0** | 15 % | Explica por qué su esquema y no otro |

## 11.3 · G4 · Cumplimiento y memoria

| Criterio | Peso | Umbral |
|---|:---:|---|
| Registro de actividades de tratamiento | 25 % | Cada tratamiento con base legal, finalidad, plazo y destinatarios |
| Política de privacidad | 25 % | Describe la aplicación **real**, no una genérica |
| Términos, aviso legal y consentimiento de cookies | 20 % | Presentes, coherentes y con consentimiento previo efectivo |
| Ficha de ruta de formalización | 10 % | Pasos, órganos, costes y plazos, con **fuentes oficiales** |
| Memoria técnica | 20 % | Las catorce secciones del §14, con la 13 escrita con honestidad |

## 11.4 · H · Graduación

| Componente | Peso |
|---|:---:|
| Auditoría Técnica completa sin hallazgos críticos (G3 y G4) | Requisito previo |
| **Producto**: emprendimiento digital completo y en producción | 35 % |
| **Memoria técnica** conforme al §14 | 25 % |
| **Sustentación técnica** ante panel (rúbrica del D3, Anexo III) | 25 % |
| **Pitch de Demo Day** | 15 % |

---

# PARTE IV · MEMORIA Y DEFENSA

## 12 · Naturaleza de la memoria

La memoria **no** es un informe académico convencional: es el **documento de entrega que
Elysium λ produce para un cliente real**, ampliado con la justificación de las decisiones.
Por eso su estructura reproduce los diez pasos del **λ Development Framework Model** de la
empresa. Quien escribe esta memoria está practicando exactamente el entregable de su vida
profesional.

## 13 · Extensión y formato

| Elemento | Especificación |
|---|---|
| Extensión | **12 a 20 páginas**, sin anexos |
| Lengua | Español; los términos técnicos en inglés cuando sea la forma canónica |
| Formato | Markdown en el repositorio, exportado a PDF accesible con estructura de encabezados y texto alternativo |
| Figuras | Diagramas propios; toda figura ajena, atribuida |
| Anexos | Sin límite: código relevante, informes de auditoría, capturas |

## 14 · Estructura obligatoria

| § | Sección | Paso λ | Se cierra en |
|:---:|---|:---:|:---:|
| **1** | Resumen y palabras clave | — | S15 |
| **2** | Entorno operativo actual: el negocio, sus flujos y su contexto | 01 | S02 |
| **3** | Estado del arte y limitaciones: qué usa hoy, qué usan las alternativas | 02 | S02 |
| **4** | Variables críticas: procesos manuales, gestión de datos, vulnerabilidades | 03 | S05 |
| **5** | Definición del problema | 04 | S05 |
| **6** | Impacto esperado: riesgo mitigado, tiempo ahorrado, presencia ganada | 05 | S13 |
| **7** | Arquitectura de la infraestructura | 06 | S08 |
| **8** | Selección tecnológica: opciones, criterios, elección y coste de la elección | 07 | S08 |
| **9** | Diseño, desarrollo y base de datos | 08 | S12 |
| **10** | Aseguramiento de calidad y auditoría: informes ATE, hallazgos, remediación | 09 | S12 |
| **11** | Entrega y operación: cómo se usa, quién la mantiene | 10 | S15 |
| **12** | Modelo de negocio, marca y economía unitaria | — | S14 |
| **13** | **Limitaciones, deuda técnica conocida y trabajo futuro** | — | S15 |
| **14** | Declaración de uso de IA a lo largo del proyecto | — | S15 |

> **La sección 13 es obligatoria y se evalúa.** Una memoria que no declara su deuda técnica
> ni sus limitaciones no es una memoria de ingeniería: es publicidad. Reconocer con
> precisión lo que no se hizo bien puntúa alto.

## 15 · Cómo se escribe una decisión de ingeniería

Formato obligatorio en las secciones 7, 8 y 9:

```markdown
### D-NN · [Decisión en una frase]
**Contexto.** [Qué situación la obligó.]
**Opciones consideradas.** [Al menos dos, descritas con justicia.]
**Criterio de decisión.** [Qué se optimizó: coste, tiempo, accesibilidad, seguridad…]
**Elección y por qué.**
**Coste de la elección.** [Qué se pierde. Toda decisión pierde algo.]
**Cuándo la revisaría.** [Condición concreta que obligaría a cambiarla.]
```

Un documento con diez decisiones así escritas demuestra más criterio de ingeniería que
cincuenta páginas de descripción de funcionalidades.

## 16 · La defensa

| Fase | Duración | Contenido | Nivel de IA |
|---|:---:|---|:---:|
| Exposición técnica | 10 min | Arquitectura, decisiones y alternativas descartadas | — |
| **Defensa de autoría final** | 10 min | Modificación de código en vivo, pantalla compartida | **N0** |
| Preguntas del panel | 15 min | Técnicas, de negocio y de cumplimiento | — |
| Deliberación | 5 min | A puerta cerrada | — |

**Panel:** presidencia, vocalía técnica y **vocalía externa al Instituto** (Carta,
art. 26). Cámara obligatoria. La ausencia del vocal externo obliga a aplazar, no a celebrar
la defensa sin él.

---

# PARTE V · PROPIEDAD Y CASOS ESPECIALES

## 17 · Cambio de proyecto

Sólo se autoriza por el Consejo Académico y únicamente si el cliente identificado
desaparece, si el proyecto resulta ilegal en su jurisdicción, o si el análisis de la fase F1
demuestra que el problema no existe. La autorización es **imposible después de la semana
4**: a partir de ahí el proyecto se reorienta dentro del mismo dominio, no se sustituye. En
dieciséis semanas no hay margen para empezar de cero dos veces.

## 18 · Proyecto para un cliente real de terceros

Está permitido y es la mejor opción cuando existe. Requisitos adicionales:

- **Acuerdo escrito** entre estudiante y cliente sobre propiedad, alcance y datos.
- El cliente entiende que se trata de un proyecto formativo y que el Instituto no garantiza
  el resultado ni asume responsabilidad.
- El estudiante actúa como **responsable o encargado del tratamiento** de los datos de ese
  cliente y asume las obligaciones correspondientes (Carta, art. 64.4).
- Si el cliente exige confidencialidad, la memoria se anonimiza y la defensa se celebra a
  puerta cerrada, con acta reservada.

## 19 · Proyecto sin ánimo de lucro

Admisible en los arquetipos 4 o 5. La sección 12 de la memoria sustituye el modelo de
ingresos por el **modelo de sostenibilidad**: quién paga la infraestructura, quién la
mantiene y qué ocurre si la persona fundadora se retira. Es una pregunta más difícil que la
del lucro, no más fácil.

## 20 · Propiedad intelectual

El código, el diseño, la marca y el modelo de negocio **pertenecen íntegramente al
estudiante** (Carta, art. 60). El Instituto:

- **No adquiere** derecho patrimonial alguno.
- Recibe una licencia **no exclusiva, gratuita y revocable** de exhibición con atribución
  (art. 61), revocable con efecto en 30 días.
- **No incorpora** código del estudiante a sus productos comerciales.
- **No entrega** al estudiante el kit `elysium-core/` ni ningún código propietario.

## 21 · Continuidad tras la graduación

| Beneficio | Alcance |
|---|---|
| Alojamiento del proyecto | 12 meses cubiertos por el Instituto |
| Dominio propio | Coste del estudiante; el Instituto acompaña la configuración |
| Galería de la generación | Permanente, revocable |
| Acceso a las grabaciones | 24 meses (Carta, art. 64.1) |
| Comunidad de egresados | Permanente |
| **Vía de tutor par** | Convocatoria abierta a graduados con mención (Carta, art. 40) |
| Oferta comercial de la empresa | **Nunca antes de emitido el certificado**, y nunca presentada por quien evaluó (art. 73) |

> ### La salvaguarda más importante del protocolo
>
> Un instituto que evalúa a quien al mismo tiempo intenta convertir en cliente tiene un
> conflicto de interés estructural. En un programa **gratuito** ese conflicto no
> desaparece: **se agrava**, porque si nadie paga la formación, la única vía de retorno
> imaginable es convertir a los estudiantes en clientes.
>
> Por eso el art. 73 de la Carta establece tres reglas duras: ninguna oferta comercial
> llega a un estudiante mientras conserve esa condición; la oferta al graduado sólo se
> comunica **después** de emitido su certificado; y **nunca la presenta quien lo evaluó**.
> El Comité de Ética audita el cumplimiento cada año.

---

# ANEXOS

## Anexo I · Carta de Anteproyecto (plantilla · máx. 2 páginas)

```markdown
# Carta de Anteproyecto · TFG · Generación ______
**Estudiante:** ____ · **Fecha:** ____ · **Arquetipo:** __ de 5

## 1. El negocio
**Nombre provisional:**
**Qué vende o qué hace, en una frase:**
**Dónde opera (país, ciudad, ámbito):**

## 2. El cliente
**Quién es, con nombre y contexto:**
**Cómo resuelve hoy el problema:**
**Conversación mantenida:** ☐ Sí, el ___  ☐ No todavía
**Qué dijo, si la hubo:**

## 3. El problema
**Enunciado:**
**Qué le cuesta hoy** (tiempo, dinero, clientes perdidos, riesgo):
**Cómo lo sé:**

## 4. La propuesta de valor
**En una frase:**
**Lo que esta plataforma NO hará:**

## 5. Alternativas actuales
| Alternativa | Qué hace bien | Qué hueco deja |
|---|---|---|

## 6. Funcionalidades previstas
| Prioridad | Funcionalidad | Semana estimada |
|---|---|---|
| Obligatoria | | |
| Deseable | | |
| Futura | | |

## 7. Datos que tratará
| Dato | ¿De quién? | ¿Categoría especial? | Base legal prevista |
|---|---|---|---|

*Si alguna fila dice «sí» en categoría especial, lea el §5 de este protocolo antes de
continuar.*

## 8. Riesgos que veo
1.
2.

**Firma:** ____
```

## Anexo II · Lista de comprobación previa a cada compuerta

```text
COMÚN A TODAS
□ Todo el trabajo está en el repositorio, con historial que refleja su construcción
□ `AI-USE.md` actualizado, con el apartado de rechazos relleno
□ `README.md` permite a un tercero ejecutar el proyecto sin preguntarme nada
□ Puedo explicar y modificar en vivo cualquier línea de lo entregado
□ Nada se llama «prueba», «demo» ni «temporal»
□ Sin `console.log` de depuración, sin código muerto, sin datos de ejemplo incrustados

DESDE LA SEMANA 5
□ `axe` sin violaciones serias ni críticas
□ Recorrido completo por teclado
□ Contraste conforme en todos los temas

DESDE LA SEMANA 10
□ Batería de casos negativos en verde
□ Ningún secreto en el historial del repositorio
□ Compuerta de despliegue activa y demostrada

DESDE LA SEMANA 12
□ Lighthouse móvil ≥ 95 en rendimiento
□ Cabeceras de seguridad verificadas
□ Carta de límites del agente publicada
□ Funcionalidad congelada

DESDE LA SEMANA 15
□ Expediente legal coherente con lo que la plataforma hace
□ Marca, perfiles y plan de contenido publicados
□ Memoria completa con las 14 secciones
□ Sección 13 (limitaciones y deuda técnica) escrita con honestidad
```

## Anexo III · Acta de defensa

```markdown
# Acta de sustentación · TFG · Generación ______
**Estudiante:** ____ · **Proyecto:** ____ · **URL:** ____
**Fecha:** ____ · **Hora:** 15:00 UTC

## Panel
| Rol | Nombre | Procedencia | Abstención (art. 30) |
|---|---|---|:---:|
| Presidencia | | | ☐ |
| Vocalía técnica | | | ☐ |
| **Vocalía externa** | | **Externa al Instituto** | ☐ |

## Resultado por componente
| Componente | Peso | Nota |
|---|:---:|:---:|
| Producto | 35 % | |
| Memoria | 25 % | |
| Sustentación | 25 % | |
| Pitch | 15 % | |
| **Nota del hito H** | | |

## Defensa de autoría final (N0)
☐ Superada  ☐ Superada con reservas  ☐ No superada
**Bloque examinado:** ____ · **Modificación solicitada:** ____
**Observación:**

## Mención propuesta
☐ Ninguna ☐ Cum laude λ ☐ Accesibilidad ☐ Ingeniería ☐ Emprendimiento

## Observaciones del panel

## Firmas
```

---

*Elysium λ Institute of Development & Research · D7 · «Abstrahere, aedificare, probare.»*
