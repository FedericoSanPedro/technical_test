# Prompt 02: mis mensajes durante la implementación (pasos 1 a 20)

Estos son mis mensajes más relevantes del chat de implementación, copiados tal cual. Antes de cada uno
agrego una línea de contexto. Los que solo decían "confirmo, commiteá y seguí con el paso N" los
resumo al final.

El prompt con el que empezó este chat está en [01-plan-inicial.md](01-plan-inicial.md).

---

## Aprobación del plan

*Contexto: la IA había propuesto el plan y me pedía confirmar 5 puntos (carpeta de prompts, Id 111,
Id 103, cookie httpOnly y paginación).*

> Aprobado, aceptá tus propuestas en los 5 puntos y arrancá

## Primer commit con mi propio mensaje

*Contexto: antes de este commit agregué yo `ia/README.md` y `ia/prompts/00.1-prompt-inicio.md`.*

> dale, commitea "docs(ia): documentar revisión de seguridad, prompt de inicio y resumen de uso de IA" y segui con el paso 2

## Elecciones en cuadros de opciones (versiones y herramientas)

*Contexto: el CLI de Nest 12 generó un proyecto ESM con Vitest, telemetría (`@nestjs/observe`) y archivos para
agentes de IA, y el `npm install` falló. Pregunta de la IA: "¿Cómo sigo?"*

> Regenerar limpio (Recommended)

*Contexto: la etiqueta `latest` de Prisma era una RC 8.0. Pregunta de la IA: "¿Qué versión de Prisma uso?"*

> 7.10.1 con verificación (Recommended)

*Contexto: con Nest 12 (solo ESM), Jest no podía correr en Node 22. Pregunta de la IA: "¿Cómo lo resuelvo?"*

> Bajar a Nest 11.2 (Recommended)

## Cerrar los procesos y aceptar el puerto 5433

*Contexto: la IA encontró un PostgreSQL nativo de Windows ocupando el 5432 y movió el contenedor al 5433, solo en
mi `.env` local. También me avisó que habían quedado dos procesos de la API abiertos de sus pruebas y que el
clasificador de permisos no la dejaba cerrarlos.*

> confirmo, cerrá los procesos, commiteá y seguí con el paso 5

## Paginación (cambió el rumbo)

*Contexto: después del paso 12, la API paginaba por defecto con 20 productos por página.*

> Revisar ahora: paginación en GET /products
> El enunciado dice "veo una tabla con todos los productos del catálogo" (HU-02) y define el endpoint como "Lista todos los productos". Si la API pagina por defecto, por ejemplo con 20 productos por página, y el Front muestra solo la primera página, el evaluador puede pensar que faltan productos.
>
> Hay dos salidas defendibles. Cualquiera de las dos sirve, pero tiene que ser una decisión consciente y documentada:
>
> Sin parámetros, la API devuelve todos los productos. ?page y ?limit quedan opcionales. Con unos 120 productos es lo más simple.
> Paginación en la tabla del Front, con controles visibles y el total de productos a la vista.
> Te pregunto cómo quedó la paginación.

*Contexto: la IA confirmó que la API paginaba por defecto, que no había forma de pedir los 107 productos de una
vez y que la decisión del plan no había tenido en cuenta esa frase del enunciado. Recomendó la primera opción.*

> hacela la mas recomendable

## Pedir pruebas de las reglas críticas del CRUD (cambió el rumbo)

*Contexto: al terminar el paso 13. Con este mensaje se agregaron las pruebas del UNIQUE de la base (concurrencia y
carrera simulada) y la de la auditoría con el token de otro admin. También salió a la luz el trade-off del JWT sin
estado.*

> entonces aseguramos que funciona todo esto?:
>
> El 409 por UPC duplicado tiene que salir también de la restricción UNIQUE de la base, no solo de una consulta previa. Así no se cuelan duplicados si dos pedidos llegan al mismo tiempo.
> La SubCategoría tiene que pertenecer a la Categoría también al editar, no solo al crear.
> AddedBy y ModifiedBy tienen que salir del usuario del token.
> El DTO tiene que rechazar las fechas y los usuarios de auditoría si el cliente los manda.

*Contexto: la IA propuso documentar el trade-off del JWT sin estado en el README en lugar de consultar la base en
cada request, y me preguntó si estaba de acuerdo.*

> confirmo, commiteá y seguí con el paso 14

## Prueba manual en el navegador

*Contexto: la IA no tenía un navegador para automatizar la prueba y me dejó una lista de pasos para comprobar el
listado y el detalle.*

> confirmo, commiteá y seguí con el paso 17. probe el paso 16 y paso todo como dijiste.

## Documentar el uso de IA

> Antes de seguir con el paso 18, actualicemos ia/ con lo hecho hasta ahora (pasos 1 a 17):
>
> 1. En ia/README.md, sección "Qué acepté, modifiqué y descarté": una entrada por cada decisión
>    relevante, con qué propusiste, qué decidí yo y por qué. Incluí al menos: los 5 puntos
>    confirmados del plan, el puerto 5433, el fix de CRLF, el script typecheck, bcryptjs, sin
>    passport y algorithms HS256, --experimental-vm-modules, la paginación que corregí yo
>    porque el enunciado pide todos los productos, el trade-off del JWT sin estado, los ajustes
>    al CLI de Nest y de Next, y el AGENTS.md.
> 2. En ia/prompts/, un archivo con mis mensajes más relevantes de este chat (textuales), en
>    especial los que cambiaron el rumbo, como la paginación y el .env.
> 3. Completá la sección 4 de ia/README.md ("Implementación paso a paso") con un resumen breve.


## README y el `.env` (paso 20, cambió el rumbo)

*Contexto: la IA había escrito el README. Yo lo edité y respondí sobre el problema del puerto.*

> ok, ahi hice varios cambios. lo del puerto postgresql no creo que haga falta documentarlo, simplemente cuando subamos el .env al repositorio este lo tenga en el puerto que se pida.

*Contexto: la IA me advirtió que subir el `.env` deshacía el desvío 13 y me preguntó si me refería al
`.env.example`, que ya estaba en 5432. Le mostré lo que pide el PDF.*

> arregla las lineas 5 a 10.
>
> te muestro lo que pide el pdf
>
> README.md del proyecto
> • Pasos para levantar la base de datos, la API y el Front.
> • Cómo ejecutar la carga inicial.
> • Variables de entorno: incluye tu archivo .env en el repositorio para que el evaluador pueda levantar el
> proyecto sin configurar nada.
> • Credenciales de prueba y un ejemplo de login.
> • Sección breve de Supuestos y decisiones

*Contexto: la IA me ofreció opciones en un cuadro (mantener el desvío, versionar un `.env` de demo, o las dos
cosas). Lo cerré y le escribí directamente la decisión.*

> Para el paso 20: mantenemos .env fuera del repo. Para que el evaluador no tenga que configurar
> nada:
> 1. Agregá un script `npm run setup` (o equivalente documentado) que copie .env.example → .env
>    y front/.env.example → front/.env.local solo si no existen, sin pisar nada.
> 2. Verificá que los .env.example tengan valores que funcionen tal cual (puerto 5432, secreto de
>    desarrollo claramente marcado como tal).
> 3. En el README, que el primer paso de instalación sea ese comando.
> 4. En "Supuestos y decisiones", justificá en 2 o 3 líneas por qué no se versiona el .env, aunque
>    el enunciado lo pedía, y aclará que el puerto 5433 fue un ajuste solo de mi máquina.
> 5. Probalo desde un clone limpio en otra carpeta: setup, docker compose up, migraciones, carga,
>    API y Front, sin tocar ningún archivo a mano.

## Prueba en un clone limpio

*Contexto: la IA me explicó que el PostgreSQL nativo de Windows ocupaba el 5432 y que hacían falta permisos de
administrador para frenarlo.*

> como libero el puerto 5432?

> listo, lo frené. borrá el volumen, cerrá el next dev y probalo

*Contexto: la prueba pasó completa. La IA propuso dos commits y una nota sobre el aviso de actualización de Prisma.*

> confirmo, agregá lo de Prisma y hacé los dos commits. ahi tire Start-Service postgresql-x64-16

---

## El resto de los mensajes

En los demás pasos mis mensajes fueron confirmaciones del estilo "confirmo, commiteá y seguí con el paso N"
(pasos 3 a 19). Con cada uno aprobaba el commit que proponía la IA y la tanda de comandos e instalaciones del
paso siguiente, que la IA siempre detallaba antes.
