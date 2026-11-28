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
2. **Prompt de inicio** ([prompts/00.1-prompt-inicio.md](prompts/00.1-prompt-inicio.md)). Le pedí a la IA un
   prompt para arrancar el desarrollo en una sesión nueva. Ahí quedan registradas las dudas que tuve y lo
   que decidí.
3. **Plan inicial** ([prompts/01-plan-inicial.md](prompts/01-plan-inicial.md) → [planes/01-plan-inicial.md](planes/01-plan-inicial.md)).
   El agente propuso el modelo de datos, la arquitectura y los pasos (un paso por commit). Lo revisé y lo aprobé.
4. **Implementación paso a paso.** Trabajé un paso por vez. Para cada paso el agente me avisaba qué comandos
   iba a correr, hacía los cambios, los verificaba (tests, build y pruebas contra la API real) y me proponía un
   mensaje de commit. Yo revisaba y confirmaba. Mis mensajes más importantes están en
   [prompts/02-mensajes-durante-la-implementacion.md](prompts/02-mensajes-durante-la-implementacion.md).
   - **Pasos 1 y 2 (base del repo):** el plan y los prompts en `ia/`, `.gitignore`, `.gitattributes` y un
     `.env.example` ampliado.
   - **Pasos 3 y 4 (API base):** scaffold de NestJS, configuración validada al arrancar y Prisma 7. Acá hubo
     varias correcciones de versiones (ver más abajo).
   - **Paso 5 (base de datos):** cinco tablas con sus FKs e índices, más restricciones CHECK agregadas a mano en la
     migración. Probé que la migración se puede aplicar desde cero sobre una base vacía.
   - **Pasos 6 y 7 (carga del CSV):** un validador con funciones puras y un comando idempotente
     (`npm run db:import`). De 120 filas quedan 107 productos y 13 rechazos registrados con su motivo. Si la corro
     dos veces, no duplica nada.
   - **Pasos 8 a 10 (seguridad transversal):** filtro global de errores, validación de DTOs, CORS restringido,
     login con JWT y guards globales de autenticación y roles.
   - **Pasos 11 a 13 (endpoints):** categorías, listado y detalle de productos, y alta, edición y baja con UPC
     único, auditoría asignada por el servidor y 403 para el manager.
   - **Pasos 14 a 17 (Front):** scaffold de Next.js, login y logout, listado completo, detalle y formulario de
     alta y edición.
   - **Pasos 18 y 19 (Front):** eliminar con un diálogo de confirmación y ocultar las acciones de escritura al
     manager (la API ya respondía 403).
   - **Paso 20 (README y setup):** el README del proyecto y `npm run setup`, que crea los `.env` a partir de los
     ejemplos. Lo probé desde un clone limpio siguiendo el README al pie de la letra, sin editar ningún archivo a mano.
   - Al cerrar lo obligatorio había 93 tests unitarios y 80 tests e2e contra la base real, todos en verde, también en
     el clone limpio.

## Criterio aplicado

- **No ejecutar nada sin revisar.** El paquete se revisó solo leyendo archivos. La única ejecución fue un
  script propio para leer el PDF, que autoricé de forma explícita.
- **No seguir el enunciado a ciegas.** Los requisitos inseguros se reemplazaron por alternativas seguras,
  y cada desvío está justificado en el README del proyecto.
- **Control humano.** Ningún commit ni instalación se hace sin mi confirmación. Cada paso lo reviso antes
  de aceptarlo.
- **Desconfiar también de las herramientas.** Los generadores de proyectos (los CLI de Nest y de Next) agregaron
  cosas que no pedí: telemetría, archivos con instrucciones para agentes de IA y opciones experimentales.
  Revisé lo que generaron antes de instalar o commitear.

## Qué acepté, modifiqué y descarté

### Decisiones del plan inicial

**1. Carpeta de prompts**
- *La IA propuso:* renombrar `ia/prompt/` a `ia/prompts/`, que es el nombre que pide el enunciado.
- *Decidí:* aceptarlo.
- *Por qué:* tiene que coincidir con la estructura que se evalúa.

**2. Producto con descripción vacía (Id 111)**
- *La IA propuso:* aceptarlo y guardar la descripción como `null`.
- *Decidí:* aceptarlo.
- *Por qué:* el enunciado solo marca como obligatorios el UPC, la categoría y la subcategoría. Si rechazaba la fila
  en la carga, el CSV y la API seguirían reglas distintas.

**3. UPC de 11 dígitos (Id 103)**
- *La IA propuso:* rechazarlo y no completarlo con un 0 adelante.
- *Decidí:* aceptarlo.
- *Por qué:* no se sabe qué dígito falta. Además, completado quedaría igual al UPC del Id 102, así que sería un
  duplicado. Corregir datos adivinando es peor que rechazarlos y dejarlos registrados.

**4. Cookie httpOnly**
- *La IA propuso:* solo documentarla como alternativa al localStorage.
- *Decidí:* aceptarlo.
- *Por qué:* el enunciado pide localStorage. La cookie es más segura frente a XSS, pero obliga a armar un proxy en
  Next y no era prioritaria. El trade-off va documentado en el README.

**5. Paginación**
- *La IA propuso:* paginar `GET /products` por defecto.
- *Decidí:* aceptarlo en el plan, pero en el paso 12 lo corregí (ver más abajo).

### Herramientas y versiones

**Ajustes al CLI de Nest (paso 3)**
- *Qué pasó:* el CLI de Nest 12 generó por defecto un proyecto ESM con Vitest y le agregó `@nestjs/observe`
  (telemetría a un servicio externo), "skills" y un `AGENTS.md` para agentes de IA. Además falló el `npm install`.
  La salida del CLI pedía correr `npx @nestjs/observe link`; la IA no lo hizo y me avisó.
- *Decidí:* regenerar limpio con `--type cjs --no-observe --skip-skills --skip-install`. También sacamos
  `@nestjs/mau` (deploy al cloud de Nest) y el `AGENTS.md`.
- *Por qué:* la prueba no necesita telemetría ni instrucciones de terceros. Y el enunciado pide tests con Jest, que
  viene con CommonJS.

**Bajar a Nest 11 (paso 4)**
- *Qué pasó:* aun en CommonJS, Nest 12 es solo ESM, y Jest no puede cargarlo con Node 22 (necesita Node 24.9 o más).
- *La IA propuso:* bajar a Nest 11.2.12, que es CommonJS nativo. Las alternativas eran Vitest, Node 24 o transformar
  los paquetes de `node_modules`.
- *Decidí:* bajar a Nest 11, en un commit `fix(api)` separado para que quede en el historial.
- *Por qué:* cumple las tres cosas que pide el enunciado (Node 22, Jest y NestJS) sin trucos.

**Prisma 7.10.1 (paso 4)**
- *Qué pasó:* la etiqueta `latest` de Prisma apuntaba a una versión RC (`8.0.0-rc.36`).
- *La IA propuso:* usar la última estable, 7.10.1, y verificar que funcionara en CommonJS antes de seguir.
- *Decidí:* aceptarlo.
- *Por qué:* no quiero una RC en una prueba técnica. La verificación confirmó que funciona.

**`bcryptjs` en lugar de `bcrypt` (paso 7)**
- *La IA propuso:* `bcryptjs`.
- *Decidí:* aceptarlo.
- *Por qué:* genera el mismo formato de hash, pero está escrito en JavaScript puro, así que no compila código nativo
  en Windows ni en Docker. Una dificultad menos para quien levante el proyecto.

**Sin passport y solo HS256 (pasos 9 y 10)**
- *La IA propuso:* usar solo `@nestjs/jwt` con guards propios, sin `@nestjs/passport` ni `passport-jwt`, y verificar
  los tokens con `algorithms: ['HS256']`.
- *Decidí:* aceptarlo.
- *Por qué:* son tres dependencias menos y es el enfoque de la documentación oficial de Nest. Fijar el algoritmo
  impide que se acepte un token con `alg: none` o firmado con otro algoritmo, que es justo el tipo de falla que
  quería evitar al no mandar el secreto desde el Front. Lo probamos con tests.

**`--experimental-vm-modules` en Jest (paso 10)**
- *Qué pasó:* el cliente de Prisma 7 carga una parte suya (WASM) con un `import()` dinámico, y Jest no lo permite
  sin ese flag. Los tests e2e fallaban al conectarse a la base.
- *Decidí:* aceptar el flag en los scripts de test, sin el aviso de "experimental".
- *Por qué:* el proyecto sigue siendo CommonJS y la API en ejecución no lo necesita. Solo afecta cómo corre Jest.

**Script `typecheck` (pasos 6 y 14)**
- *Qué pasó:* en el paso 6 los tests pasaban, pero `nest build` falló por un error de tipos: `ts-jest` no chequea
  tipos.
- *La IA propuso:* un script `npm run typecheck` (`tsc --noEmit`, incluyendo los tests). En el Front, el mismo script
  corre antes `next typegen`, para que funcione en un clone limpio.
- *Decidí:* aceptarlo.
- *Por qué:* un error de tipos no puede pasar desapercibido solo porque los tests den verde.

**Ajustes al CLI de Next (paso 14)**
- *Qué pasó:* antes de generar, la IA revisó el `--help` y usó `--no-agents-md --no-agent-feedback --skip-install`.
  Aun así, el CLI activó por su cuenta Cache Components y Partial Prefetching (modos de renderizado nuevos), usaba
  fuentes de Google que se descargan en cada build y su `.gitignore` ignoraba también el `.env.example`.
- *Decidí:* desactivar esos dos modos y `x-powered-by`, usar las fuentes del sistema, corregir el `.gitignore` y
  desactivar la telemetría de Next.
- *Por qué:* el Front trabaja del lado del cliente y no necesita esas opciones. No quiero depender de la red para
  compilar, y el `.env.example` sí tiene que versionarse.

**El `AGENTS.md` que creó `next dev` (paso 14)**
- *Qué pasó:* aunque usamos `--no-agents-md`, al levantar `next dev` apareció un `front/AGENTS.md`. El archivo decía
  que había que commitearlo. La IA no lo commiteó: leyó el código de Next que lo genera y vio que se crea cuando Next
  detecta un agente de IA en la sesión. También encontró la opción oficial para desactivarlo.
- *Decidí:* `agentRules: false` en `next.config.ts` y borrar el archivo. Comprobamos que no se vuelve a crear.
- *Por qué:* es un archivo de instrucciones para agentes que no pedí. Que una herramienta diga "commiteame" no
  alcanza: primero hay que entender qué hace.

### Entorno y archivos

**Puerto 5433 para la base (paso 4)**
- *Qué pasó:* la API no podía autenticarse contra la base. La IA notó que el mensaje de error venía en español, algo
  que la imagen de Docker no hace, y descubrió que en mi máquina hay un PostgreSQL 16 nativo de Windows ocupando el
  5432.
- *La IA propuso:* no tocar ese servicio y, solo en mi `.env` local (que no se versiona), mover el contenedor al 5433.
- *Decidí:* aceptarlo solo para mi entorno. El `.env.example` sigue en 5432, como pide el enunciado. En el paso 20
  la IA lo había puesto en el README como "problema conocido", con la solución; lo saqué y dejé solo una línea que
  aclara que el 5433 fue un ajuste de mi máquina.
- *Por qué:* es un problema de mi máquina, no del proyecto. Quien evalúe usa el 5432 de los ejemplos.

**Fin de línea CRLF (pasos 2 y 6)**
- *Qué pasó:* en el paso 2 Git avisaba que iba a convertir LF a CRLF, porque en mi Windows `core.autocrlf` está
  activado.
- *La IA propuso:* un `.gitattributes` con `eol=lf`, después de comprobar que todo lo versionado ya estaba en LF, así
  no cambiaba ningún archivo existente. En el paso 6, un test encontró que en un CSV con CRLF la "fila original" que
  se guarda en los rechazos conservaba un `\r` al final; también se corrigió.
- *Decidí:* aceptar los dos cambios.
- *Por qué:* evitan diferencias invisibles según el sistema operativo de quien clone el repo.

### Cambios que pedí yo

**Paginación: la corregí yo (paso 12)**
- *Qué pasó:* la API paginaba por defecto (20 por página, con un máximo de 100), así que no había forma de pedir todos
  los productos en un solo request. Le pregunté a la IA cómo había quedado, porque el enunciado dice "veo una tabla
  con todos los productos del catálogo" y "Lista todos los productos". Si el evaluador ve 20, puede pensar que
  faltan productos.
- *La IA propuso:* reconoció que la decisión del plan no había tenido en cuenta esa frase y recomendó que, sin
  parámetros, la API devuelva todos los productos. `?page` y `?pageSize` quedan opcionales y la respuesta tiene
  siempre la misma forma.
- *Decidí:* "la más recomendable", o sea esa.
- *Por qué:* es lo que pide el enunciado, y con unos 120 productos es lo más simple. El trade-off (sin parámetros, la
  respuesta no tiene límite de tamaño) queda documentado.

**Que se probara el UPC único en la base, la subcategoría al editar y la auditoría (paso 13)**
- *Qué pasó:* le pedí a la IA que me asegurara cuatro cosas: que el 409 salga también del UNIQUE de la base y no
  solo de la consulta previa, que la subcategoría se valide también al editar, que `addedBy`/`modifiedBy` salgan del
  token y que el DTO rechace los campos de auditoría.
- *La IA:* me mostró que tres estaban bien probadas, pero que el 409 de la base nunca se había ejercitado en un e2e.
  Agregó cuatro pruebas:
  - 10 altas simultáneas con el mismo UPC, que dan exactamente un 201 y nueve 409;
  - una carrera simulada, donde el UNIQUE de la base responde 409;
  - un token de otro admin, que deja su email en la auditoría;
  - el PATCH con cada campo de auditoría, uno por uno.
- *Por qué:* no me alcanzaba con que el código pareciera correcto; quería que hubiera una prueba de cada cosa.

**JWT sin estado (paso 13)**
- *Qué pasó:* al escribir esas pruebas apareció que la API acepta un token válido aunque el usuario ya no exista,
  porque no consulta la base en cada request. Si se borra un usuario o se le cambia el rol, su token sirve hasta que
  vence (8 h).
- *La IA propuso:* documentarlo en el README en lugar de agregar una consulta por request.
- *Decidí:* aceptarlo.
- *Por qué:* es el comportamiento normal de un JWT sin estado y en esta prueba no hay alta ni baja de usuarios. Si
  hiciera falta, se resuelve con una consulta en el guard.

**El `.env`: no lo subo, pero tampoco hay que configurar nada (paso 20)**
- *Qué pasó:* cuando revisé el README contra el PDF, vi que este pide incluir el `.env` en el repositorio "para que el
  evaluador pueda levantar el proyecto sin configurar nada". En un primer mensaje dije "cuando subamos el .env al
  repositorio", y la IA me frenó: eso deshacía el desvío 13 que yo mismo había definido en el prompt inicial.
- *Decidí:* mantener el `.env` fuera del repo y cubrir la intención del PDF de otra forma. Le pedí un
  `npm run setup` que copie los `.env.example` solo si no existen, ejemplos que funcionen tal cual (puerto 5432 y un
  secreto marcado como de desarrollo), que ese comando sea el primer paso del README y una justificación breve en
  "Supuestos y decisiones".
- *Por qué:* un `.env` versionado termina siendo el lugar donde quedan secretos reales para siempre en el historial.
  Con el setup, el evaluador corre un solo comando y no configura nada.

**Ejemplo de login (paso 20)**
- *Qué pasó:* al comparar con el PDF, la IA vio que pide "credenciales de prueba y un ejemplo de login", y el README
  solo tenía las credenciales.
- *Decidí:* aceptar que lo agregara, con un ejemplo en bash (`curl`) y otro en PowerShell. La IA probó el de
  PowerShell contra la API antes de dejarlo en el README.

**Prueba desde un clone limpio (paso 20)**
- *Qué pasó:* le pedí que probara la instalación desde un clone en otra carpeta, sin tocar archivos a mano. Antes de
  empezar me planteó tres obstáculos de mi máquina:
  - el PostgreSQL nativo ocupando el 5432;
  - que el `docker-compose.yml` de la prueba fija el nombre del contenedor, así que el clone comparte la base con mi
    repo;
  - mi `next dev` abierto en el 3001.
- *Decidí:* frenar yo el servicio de PostgreSQL (necesitaba permisos de administrador), borrar el volumen para que la
  carga arrancara desde cero y dejar que cerrara mi `next dev`. Como los cambios no estaban commiteados, la IA
  aplicó en el clone un parche hecho con `git diff`. La primera vez lo generó mal: PowerShell le cambió los acentos y
  el parche no se aplicó. Lo detectó, lo regeneró y verificó que los archivos del clone fueran idénticos a los míos.
- *Resultado:* todo funcionó siguiendo el README: setup, base, migración y carga (el mismo resumen que muestra el
  README), API, Front, los dos ejemplos de login y todos los tests. Al terminar, la IA cerró sus procesos y dejó la
  base y el contenedor como estaban. Después volví a arrancar mi PostgreSQL.
- *Por qué:* probar solo en mi carpeta no alcanza: ahí ya están las dependencias instaladas, el cliente de Prisma
  generado y la base cargada.

**Aviso de actualización de Prisma (paso 20)**
- *Qué pasó:* en el clone limpio, la carga mostró "Update available 7.10.1 -> 8.0.0-rc.36" con un
  `npm i prisma@latest`.
- *Decidí:* dejar una nota en el README que explica que conviene ignorarlo, porque es la versión candidata que
  descartamos en el paso 4.
- *Por qué:* un evaluador podría pensar que el proyecto está desactualizado, o directamente actualizar a una RC.
