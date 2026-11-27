# Uso de IA en esta prueba

## Herramientas

| Herramienta | Uso |
|---|---|
| Claude Code (extensión de VS Code), modelo Claude Opus 5.5 | Revisión de seguridad del paquete recibido, análisis del enunciado y redacción del prompt de inicio |
| Claude Code modelo Opus 5.5 | Plan inicial e implementación |

## Cómo la usé

1. **Revisión de seguridad antes de abrir el paquete** ([prompts/00-revision-seguridad.md](prompts/00-revision-seguridad.md)).
   Le pedí a la IA que revisara el paquete recibido por mail solo leyendo archivos, sin ejecutar nada.
   Además de confirmar que era seguro, el análisis encontró requisitos inseguros en el enunciado y datos
   inválidos en el CSV, y eso definió decisiones clave del proyecto.
2. **Prompt de inicio** ([prompts/00.1-prompt-inicio](prompts/00.1-prompt-inicio)). Le pedí a la IA un
   prompt para arrancar el desarrollo en una sesión nueva. Ahí quedan registradas las dudas que tuve y lo
   que decidí.
3. **Plan inicial** ([prompts/01-plan-inicial.md](prompts/01-plan-inicial.md) → [planes/01-plan-inicial.md](planes/01-plan-inicial.md)).
   El agente propuso el modelo de datos, la arquitectura y los pasos (un paso por commit). Lo revisé y lo aprobé.
4. **Implementación paso a paso:** _(completar a medida que avance)_.

## Criterio aplicado

- **No ejecutar nada sin revisar.** El paquete se revisó solo leyendo archivos. La única ejecución fue un
  script propio para leer el PDF, que autoricé de forma explícita.
- **No seguir el enunciado a ciegas.** Los requisitos inseguros se reemplazaron por alternativas seguras,
  y cada desvío está justificado en el README del proyecto.
- **Control humano.** Ningún commit ni instalación se hace sin mi confirmación. Cada paso lo reviso antes
  de aceptarlo.

## Qué acepté, modifiqué y descarté

_(completar con cada paso: qué propuso la IA, qué cambiaste y por qué)_
