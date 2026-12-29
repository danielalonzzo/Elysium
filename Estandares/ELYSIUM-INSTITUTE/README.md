# Elysium λ Institute of Development & Research
### Paquete Fundacional · v1.0.0 · Agosto de 2026

> *Abstrahere, aedificare, probare.* Abstraer, construir, demostrar.

**Qué es, en una frase.** Un programa de **extensión social gratuito** de cuatro meses que
enseña **programación, herramientas modernas de inteligencia artificial y emprendimiento**
a diez personas, tres veces al año, para que salgan con la estructura base de su propio
emprendimiento digital funcionando.

**Qué forma.** No programadores. **Arquitectos de infraestructura digital asistida por
IA**: personas que saben lo suficiente de programación para leer, juzgar y corregir lo que
un agente les entrega; lo suficiente de datos para decidir la estructura; y lo suficiente
de negocio para lanzarlo. El código lo escribe en gran parte la máquina; la arquitectura,
el criterio y la responsabilidad son de la persona.

> **Cómo NO se nombra.** Nunca «curso de IA» (Carta, art. 21). La IA es la herramienta, no
> el objeto. Y nunca «saldrás siendo desarrollador»: el D2 §3.3 declara con precisión lo
> que el egresado no es.

---

## Los documentos

| Cód. | Documento | Qué responde |
|:---:|---|---|
| **D0** | [**Carta Constitutiva**](D0-CARTA-CONSTITUTIVA.md) | Qué es el Instituto, qué principios lo rigen, quién manda, qué derechos hay |
| **D1** | [**Modelo Académico**](D1-MODELO-ACADEMICO.md) | Por qué se enseña así, con su evidencia, y cómo se regula la IA |
| **D2** | [**Plan de Estudios**](D2-PLAN-DE-ESTUDIOS.md) | Qué se enseña: 32 resultados con su **nivel de logro declarado** |
| **D3** | [**Reglamento de Evaluación**](D3-REGLAMENTO-DE-EVALUACION.md) | Cómo se mide, con qué rúbricas y qué umbrales objetivos |
| **D4** | [**Syllabus del Programa**](D4-SYLLABUS.md) | Las 16 semanas, minuto a minuto |
| **D5** | [**Manual de Operación**](D5-MANUAL-DE-OPERACION.md) | A quién sirve, a qué hora, qué cuesta, quién lo paga y cómo se selecciona |
| **D6** | [**Protocolo de Investigación**](D6-PROTOCOLO-DE-INVESTIGACION.md) | Las tres líneas de investigación del profesorado, con carga cero para el aula |
| **D7** | [**Protocolo del TFG**](D7-PROTOCOLO-TFG.md) | De la idea de la semana 1 al emprendimiento de la semana 16 |
| — | [**Marco de Organización Personal**](MARCO-PERSONAL.md) | Documento personal: universidad, empresa e instituto a la vez |
| — | [`horario.py`](horario.py) | El programa que resuelve la franja síncrona óptima |

**Jerarquía.** En caso de contradicción prevalece el documento de menor número (Carta,
art. 79). [`ELYSIUM-STANDARDS.md`](../ELYSIUM-STANDARDS.md) y
[`ELYSIUM-PROTOTYPING.md`](../ELYSIUM-PROTOTYPING.md) son fuente técnica vinculante para el
contenido de la enseñanza y ceden ante la Carta en materia académica.

---

## El programa en una página

**16 semanas** · sábados y domingos, **15:00–17:00 UTC** · **una sola aula de 10 a 15
personas** · **gratuito en su totalidad** · sin experiencia previa exigida · **tres
generaciones al año**.

```text
        MÓDULO 0 · seis semanas antes · asíncrono, sin docente, sin nota (25 h)
        Lógica de programación · herramientas · primer HTML · idea de negocio
┌─────────────────────────────────────────────────────────────────────────────┐
│  NIVEL I · Semanas 1–5 · Fundamentos                       IA: N0 · SIN IA  │
│  Web, semántica y accesibilidad · CSS y responsividad · JavaScript · DOM     │
│  Semana 5: fundamentos teóricos de la IA, estudiada como objeto             │
│  → Página propia accesible y desplegada, escrita a mano                     │
├─────────────────────────────────────────────────────────────────────────────┤
│  NIVEL II · Semanas 6–10 · Agentes y bases de datos                 IA: N3  │
│  Dirección de agentes en el editor · depuración · asincronía                │
│  Modelado documental (a N0) · Firestore · panel · Auth · reglas · despliegue │
│  → Plataforma con datos, acceso autenticado y compuerta de calidad          │
├─────────────────────────────────────────────────────────────────────────────┤
│  NIVEL III · Semanas 11–15 · Cierre y emprendimiento                IA: N4  │
│  S11 transacción y agente supervisado · S12 auditoría y congelación          │
│  S13 modelo de negocio · S14 marca y redes · S15 legal y memoria            │
│  → Emprendimiento digital listo para lanzar                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│  SEMANA 16 · Demo Day el sábado · sustentación técnica el domingo            │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Las cuatro horas y las otras cuatro.** El Instituto **imparte cuatro horas de clase**. El
estudiante **dedica otras cuatro por su cuenta**, y no son opcionales: sin ellas no existe
la Transferencia dominical, que es lo que convierte quince laboratorios en un
emprendimiento.

**Evaluación** · 40 % continua · 30 % proyecto · 30 % hito final y sustentación. Más cuatro
requisitos de tipo apto o no apto que no promedian: asistencia del 80 %, las cuatro Defensas
Aleatorias de Autoría superadas, Auditoría Técnica sin hallazgos críticos y declaración de
uso de IA completa.

---

## Las nueve decisiones que definen este Instituto

1. **Cinco semanas iniciales sin ninguna IA.** El Nivel I es de nivel **N0**: ni
   autocompletado, ni chat, ni agente. No protege al estudiante de la IA, lo **cualifica**
   para usarla. Quien no puede leer código no dirige a un agente, lo obedece.
2. **Forma arquitectos, no programadores.** El perfil de egreso es especificar, dirigir,
   auditar y responder por un sistema construido con agentes (D2 §3).
3. **La Defensa Aleatoria de Autoría es el muro de carga.** Cuatro convocatorias por
   estudiante, sin aviso, sin asistencia. **Si se relaja, el modelo entero se cae**
   (D1 §6.5).
4. **Es gratuito, y eso es su naturaleza, no un descuento.** Nadie paga nada (Carta,
   art. 3). Se admiten donaciones bajo el art. 72, que prohíbe las de estudiantes y
   candidatos.
5. **Diez personas, una sola aula simultánea, por decisión permanente** (art. 46).
6. **Tres generaciones al año, nueve en tres años.** El ciclo de corrección del currículo
   pasa de doce meses a cuatro, que es la ventaja pedagógica más importante del calendario.
7. **El horario es 15:00–17:00 UTC, anclado a UTC todo el año.** Resultado de un modelo de
   utilidad ponderada sobre catorce husos (D5, Parte III).
8. **El certificado distingue dominado de introducido** (D2 §5.9). 22 resultados se dominan
   y 10 sólo se introducen, y decirlo es una obligación del art. 11.
9. **La investigación la hace el profesorado, no los estudiantes.** Carga cero para el
   aula: veinte minutos en todo el programa (D6). Se promete **publicar el preprint** y
   **enviar** a revista, nunca que la acepten.

---

## Calendario · las nueve primeras generaciones

| Generación | Módulo 0 se abre | Semana 1 | Semana 16 · Demo Day |
|---|---|---|---|
| **Λ27-1** | 28-XI-2026 | **9-I-2027** | **24-IV-2027** |
| **Λ27-2** | 27-III-2027 | **8-V-2027** | **21-VIII-2027** |
| **Λ27-3** | 24-VII-2027 | **4-IX-2027** | **18-XII-2027** |
| **Λ28-1** | 27-XI-2027 | **8-I-2028** | **22-IV-2028** |
| **Λ28-2** | 25-III-2028 | **6-V-2028** | **19-VIII-2028** |
| **Λ28-3** | 22-VII-2028 | **2-IX-2028** | **16-XII-2028** |
| **Λ29-1** | 2-XII-2028 | **13-I-2029** | **28-IV-2029** |
| **Λ29-2** | 31-III-2029 | **12-V-2029** | **25-VIII-2029** |
| **Λ29-3** | 28-VII-2029 | **8-IX-2029** | **22-XII-2029** |

**Convocatoria única y anual**, en octubre, de la que salen las tres generaciones del año
siguiente (D5 §17).

---

## Antes de abrir la primera convocatoria

```text
JURÍDICO Y REPUTACIONAL
□ Revisión legal del término «instituto» y del texto del certificado ← lo más urgente
□ Asesoría fiscal ANTES de abrir cualquier vía de donación (Carta, art. 72)
□ Declaración del art. 9 visible en web, convocatoria y certificado
□ Ninguna pieza de difusión dice «curso de IA» ni promete empleo (arts. 20 y 21)
□ Certificado que distingue resultados dominados de introducidos (D2 §5.9)

GOBIERNO Y CONFLICTO DE INTERÉS
□ Miembro externo del Comité de Ética, sin relación económica con la empresa
□ Auditor externo de defensas identificado y presupuestado
□ Protocolo del art. 73 operativo: ninguna oferta comercial a estudiantes en curso

ACADÉMICO
□ Módulo 0 construido y probado de principio a fin
□ Repositorio `elysium-lab` con los 15 laboratorios y su arnés de pruebas
□ Micro-guías MG01–MG15 escritas antes del arranque
□ Prueba de Disposición λ redactada y pilotada
□ Rúbrica de selección publicada ANTES de abrir la convocatoria
□ Preinscripción del protocolo de investigación (D6 §13), antes del primer dato

OPERATIVO
□ Coste de cada generación provisionado antes de abrir su Módulo 0
□ Umbral mínimo de apertura: 6 estudiantes (Carta, art. 76)
□ Tutores pares comprometidos antes de Λ27-2, o se reduce a dos generaciones (D5 §20)
□ Difusión dirigida a organizaciones de base, no sólo a comunidades de desarrollo
□ Devolución motivada al 100 % de las personas no admitidas
```

---

*Elysium λ Development & Research · Bragança, Portugal · San José, Costa Rica*
*[elysiumdr.eu](https://elysiumdr.eu)*
