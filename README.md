# Catálogo de productos UPC

Prueba técnica: catálogo de productos con código UPC. Tiene una API en NestJS, un Front en Next.js y una base PostgreSQL, con login JWT y dos roles (admin y manager).

| Parte | Tecnología | Puerto |
|---|---|---|
| Base de datos | PostgreSQL 16 (docker-compose) | 5432 |
| API | NestJS 11 · Prisma 7 · TypeScript | 3000 |
| Front | Next.js 16 (App Router) · React 19 · Tailwind · TypeScript | 3001 |
| Adminer | Cliente web de la base (opcional) | 8080 |

```
api/        API NestJS (src/, prisma/ con el esquema y las migraciones, test/ con los e2e)
front/      Front Next.js (src/app con las páginas, src/lib con el cliente de API y la sesión)
data/       productos.csv (datos de la carga inicial)
ia/         documentación del uso de IA: README, prompts y planes
```

---

## Cómo levantarlo

Requisitos: Node.js 22 LTS, npm y Docker con Docker Compose.

### 1. Variables de entorno

Desde la raíz del repo:

```bash
npm run setup
```

Crea `.env` y `front/.env.local` a partir de los `.env.example`, **solo si no existen**: nunca pisa un archivo que
ya esté. No instala nada. Los valores de ejemplo funcionan tal cual en local; no hay que editar nada.

> El `JWT_SECRET` de ejemplo es solo para desarrollo local. En cualquier otro entorno reemplazalo: el comando para
> generar uno está en el mismo archivo.

### 2. Base de datos

```bash
docker compose up -d                    # PostgreSQL en :5432
docker compose --profile tools up -d    # opcional: también Adminer en :8080 (servidor "db", usuario "prueba")
```

### 3. API

```bash
cd api
npm install
npm run db:import
npm run start:dev
```

`db:import` es idempotente: si se corre dos veces, no duplica nada. Al terminar imprime un resumen con las
cantidades. Con el CSV de la prueba, el resultado es:

```
Carga de productos.csv
  Filas leídas:   120
  Categorías:     5 en la base (5 nuevas, 0 existentes)
  Subcategorías:  17 en la base (17 nuevas, 0 existentes)
  Productos:      107 en la base (107 insertados, 0 ya existentes, no se sobrescriben)
  Usuarios:       2 en la base (2 creados, 0 existentes)
  Rechazos:       13 (registrados en import_rejections)
    línea 11 · Id 101 · UpcCode 731135748917 duplicado: ya aparece en la línea 10
    ...
```

### 4. Front

```bash
cd front
npm install
npm run dev
```

### Usuarios de prueba

Los crea la carga inicial.

| Email | Contraseña | Rol |
|---|---|---|
| `admin@prueba.local` | `Admin123!` | admin: lectura y escritura |
| `manager@prueba.local` | `Manager123!` | manager: solo lectura |

### Ejemplo de login

En el Front: entrar a http://localhost:3001 con cualquiera de los dos usuarios.

Contra la API (bash):

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@prueba.local","password":"Admin123!"}'
# → {"accessToken":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."}

curl http://localhost:3000/products -H "Authorization: Bearer <accessToken>"
```

En Windows (PowerShell):

```powershell
$login = Invoke-RestMethod -Method Post http://localhost:3000/auth/login `
  -ContentType "application/json" `
  -Body '{"email":"admin@prueba.local","password":"Admin123!"}'
Invoke-RestMethod http://localhost:3000/products -Headers @{ Authorization = "Bearer $($login.accessToken)" }
```

### Tests

```bash
cd api
npm test             # unitarios
npm run test:e2e     # e2e contra la API y la base reales (requiere docker compose up y npm run db:import)
npm run typecheck    # chequeo de tipos, incluidos los tests
npm run lint
```

Los e2e cubren, entre otras cosas:
- campos obligatorios;
- UPC único, incluidas 10 altas simultáneas con el mismo UPC;
- subcategoría que no pertenece a la categoría;
- login y tokens inválidos, vencidos o falsificados;
- permisos por rol (403 para el manager);
- campos de auditoría que el cliente no puede enviar.

Los productos que crean los tests se borran al terminar.

En el Front: `npm run typecheck`, `npm run lint` y `npm run build`.

---

## API

El token va siempre en el header `Authorization: Bearer <token>`. Todo endpoint, salvo el login, responde **401**
si el token falta, es inválido o venció.

| Método | Ruta | Rol | Respuestas |
|---|---|---|---|
| POST | `/auth/login` | público | 200 `{ accessToken }` · 400 body inválido · 401 "Credenciales inválidas" |
| GET | `/categories` | admin, manager | 200 `[{ code, name }]` |
| GET | `/categories/:categoryCode/subcategories` | admin, manager | 200 `[{ code, name, categoryCode }]` · 404 |
| GET | `/products` | admin, manager | 200 `{ data, total, page, pageSize }`: **todos** los productos |
| GET | `/products?page=1&pageSize=20` | admin, manager | lo mismo, paginado (opcional, `pageSize` hasta 100) |
| GET | `/products/:id` | admin, manager | 200 · 400 id inválido · 404 "Producto con id X no encontrado" |
| POST | `/products` | admin | 201 · 400 indicando el campo · 409 UPC duplicado · 403 manager |
| PATCH | `/products/:id` | admin | 200 · 400 · 404 · 409 · 403 manager |
| DELETE | `/products/:id` | admin | 204 · 404 · 403 manager |

**Producto:**

```json
{
  "id": 102,
  "upcDescription": "Agua Mineral 1.5L",
  "upcCode": "010433218194",
  "categoryCode": "BEB", "categoryName": "Bebidas",
  "subCategoryCode": "BEB-AGU", "subCategoryName": "Aguas",
  "dateAdded": "2026-03-10T15:20:00Z",
  "updatedDate": "2026-04-02T18:45:00Z",
  "addedBy": "mrivera",
  "modifiedBy": "mrivera"
}
```

- **Alta y edición:** se envían `upcCode`, `categoryCode`, `subCategoryCode` (obligatorios en el alta) y
  `upcDescription` (opcional). Las fechas y los usuarios de auditoría **no** se envían: los asigna el servidor.
  Si el cliente los manda, la API responde 400.
- **Fechas:** siempre en UTC ISO 8601, con el formato `YYYY-MM-DDTHH:mm:ssZ`.

**Formato de error**, igual en todos los endpoints:

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "message": "El UPC ya está registrado",
  "errors": [{ "field": "upcCode", "message": "Ya existe un producto con el UPC 731135748917 (id 9)" }],
  "path": "/products",
  "timestamp": "2026-11-28T00:40:28Z"
}
```

---

## Supuestos y decisiones

### Desvíos intencionales del enunciado (seguridad)

El enunciado pide varias prácticas inseguras. Decidí no implementarlas así. Cada desvío tiene su motivo:

| # | El enunciado pedía | Qué hice | Por qué |
|---|---|---|---|
| 1 | Que el Front mande el `JWT_SECRET` en un header `X-Jwt-Secret` y que la API firme con lo que recibe | El secreto vive **solo en la API** (`JWT_SECRET` en el `.env`). Ninguna variable `NEXT_PUBLIC_` tiene secretos. La API firma y verifica **solo con HS256** (`algorithms: ['HS256']`). | Si el cliente manda el secreto, cualquiera puede fabricar tokens válidos con el rol que quiera. Fijar el algoritmo además impide aceptar tokens con `alg: none` o firmados con otro algoritmo. Hay tests para los dos casos. |
| 2 | Login con GET y la contraseña en la URL | `POST /auth/login` con las credenciales en el body | Las URLs quedan en logs de servidores y proxies, en el historial del navegador y en el header `Referer`. |
| 3 | Que el token no expire | El token vence (`JWT_EXPIRES_IN`, 8 h por defecto). El Front cierra la sesión cuando vence. | Un token robado sería válido para siempre. |
| 4 | Contraseñas legibles en la base | Hash **bcrypt** (con `bcryptjs`, costo configurable con `BCRYPT_ROUNDS`) | Si se filtra la base, no se filtran las contraseñas. |
| 5 | Que el 401 diga si falló el usuario o la contraseña | Un único mensaje: "Credenciales inválidas". Si el usuario no existe, igual se compara contra un hash de relleno para que la respuesta tarde lo mismo. | Así no se puede averiguar qué emails existen, ni por el mensaje ni por el tiempo de respuesta. |
| 6 | Que los 500 expongan el error técnico completo | El cliente recibe "Error interno del servidor" y el stack se registra en el log del servidor | Los stacks y el SQL revelan la estructura interna. También los errores de la base que traen la fila completa (CHECK) se traducen sin mostrar datos. |
| 7 | Eliminar con `GET /products/:id/delete` | `DELETE /products/:id` | Un GET no debe modificar datos: lo pueden disparar un prefetch, un crawler o un `<img src>`. |
| 8 | El token en el body en POST, PATCH y DELETE | Siempre en `Authorization: Bearer`. Un token en el body no autentica (hay un test para esto). | Es el estándar, y mantiene el token fuera de los datos de negocio y de los logs de bodies. |
| 9 | Que el Front envíe DateAdded, UpdatedDate, AddedBy y ModifiedBy | Los asigna el servidor: las fechas con la hora del servidor y los usuarios con el email del token. Si el cliente los manda, la API responde 400. | Si no, cualquiera podría falsear la auditoría. |
| 10 | Validar la unicidad del UPC descargando todo el listado en el Front | Restricción **UNIQUE** en la base, más una consulta previa en la API que da un mensaje claro. Un 409 indica el campo. | Validar en el Front no evita duplicados si dos pedidos llegan al mismo tiempo. Hay un test con 10 altas simultáneas: sale una sola. |
| 11 | CORS para cualquier origen | Solo los orígenes de `CORS_ORIGIN` (el Front), métodos y headers acotados | Evita que otro sitio use la API desde el navegador de un usuario. |
| 12 | La carga como endpoint | Es un **comando de consola**: `npm run db:import`. No existe un endpoint de carga. | No hay forma de dispararla desde la red. |
| 13 | Subir el `.env` al repo | Se versionan `.env.example` y `front/.env.example`, el `.gitignore` excluye los `.env` y `npm run setup` crea los `.env` a partir de los ejemplos | Ver "Variables de entorno" más abajo. |
| 14 | Guardar el token en `localStorage` | Lo guardé en `localStorage`, como se pide, y documento el trade-off | Cualquier script de la página puede leer `localStorage`, así que un XSS podría robar el token. Mitigaciones: el token vence, React escapa el contenido y no se usa `dangerouslySetInnerHTML`. **Alternativa más segura:** un route handler de Next que haga de proxy (BFF) y guarde el token en una cookie `httpOnly; Secure; SameSite=Strict`, que JavaScript no puede leer. No la implementé porque el enunciado pide `localStorage`. |

### Variables de entorno

El enunciado pide subir el `.env` para no configurar nada, pero un `.env` versionado termina siendo el lugar donde
quedan secretos reales para siempre en el historial de git. Por eso se versionan solo los `.env.example`, con
valores de desarrollo que funcionan tal cual, y `npm run setup` los copia: el evaluador tampoco tiene que configurar
nada. El puerto 5433 que menciono en `ia/` fue un ajuste solo de mi máquina, que tiene otro PostgreSQL en el 5432. El
proyecto usa el 5432.

### Carga del CSV

El CSV tiene filas inválidas a propósito. La carga usa un parser real (`csv-parse`, nunca `split(',')`) y sigue
estas reglas:

- **Normalizo solo lo que no es ambiguo:** quito espacios en todos los campos y paso a mayúsculas los códigos de
  categoría y subcategoría. Así, `" 863794026546 "` (Id 107) y `lac`/`lac-yog` (Id 108) son válidos.
- **El UPC se guarda como texto de 12 dígitos**, nunca como número: se perderían los ceros iniciales, y además no es
  una cantidad. Hay restricciones `CHECK` en la base para esto.
- **No corrijo lo ambiguo, lo rechazo:**
  - 11 dígitos (Id 103): no se sabe qué dígito falta, y completado sería igual al UPC del Id 102;
  - notación científica (Id 104): se perdieron dígitos;
  - una letra O en lugar de un cero (Id 105).
- **Duplicados:** gana la **primera aparición válida** en el archivo. Las siguientes se rechazan indicando la línea
  que ganó: Id 2 y Id 50 repetidos, y el UPC del Id 101.
- **Nada se descarta en silencio.** Cada rechazo se guarda en la tabla `import_rejections` con la línea original y
  **todos** sus motivos, y aparece en el resumen. Con el CSV de la prueba: 120 filas leídas, 107 productos y 13
  rechazos. Los otros rechazos son por categoría o subcategoría vacía, BEB con LAC-LEC, `2026-02-30`,
  `15/03/2026 10:00`, la fecha de modificación anterior a la de alta y una fila con una columna de más (Id 118).
- **Idempotencia:** categorías, subcategorías, rechazos y usuarios se actualizan o insertan según corresponda. Los
  productos que ya existen **no se sobrescriben**, para no deshacer cambios hechos desde la API. Si el UPC de una
  fila ya lo usa otro producto, la fila se rechaza.
- **Ids:** se conservan los `Id` del CSV y después se ajusta la secuencia, para que los productos creados desde la
  API no choquen.
- **Descripción vacía (Id 111):** se acepta y se guarda como `null`, porque el enunciado solo marca como obligatorios
  el UPC, la categoría y la subcategoría.
- **Nombres de categorías:** el CSV solo trae códigos. Los nombres legibles salen de un catálogo fijo en el código
  ([api/src/import/catalog.ts](api/src/import/catalog.ts)).
- **Dígito verificador del UPC:** no se valida, porque los UPC "buenos" del CSV tampoco lo cumplen. Si se validara,
  se rechazaría casi todo el catálogo.

### Otras decisiones

- **Modelo de datos:** el producto guarda solo la subcategoría, y la categoría se obtiene a través de ella. Así es
  imposible que en la base quede un producto con una subcategoría de otra categoría. La API igual valida que
  coincidan al crear y al editar.
- **`addedBy` y `modifiedBy` son texto**, no una clave foránea a `users`: los usuarios del CSV (como `dhernandez`) no
  son usuarios del sistema. Desde la API se guarda el email del usuario autenticado.
- **Listado completo:** `GET /products` sin parámetros devuelve **todos** los productos, porque el enunciado pide
  "una tabla con todos los productos del catálogo". `?page` y `?pageSize` son opcionales por si el catálogo crece.
  La respuesta tiene siempre la misma forma. El trade-off es que, sin parámetros, la respuesta no tiene límite de
  tamaño; con unos 120 productos no es un problema.
- **JWT sin estado:** el guard confía en el token firmado y no consulta la base en cada request. Si se borra un
  usuario o se le cambia el rol, su token sigue sirviendo hasta que vence (8 h). Es el comportamiento normal de un
  JWT sin estado y acá no hay alta ni baja de usuarios. Si hiciera falta, se resuelve con una consulta al usuario
  en el guard.
- **Los permisos se aplican en la API.** Hay guards globales: toda ruta exige token salvo las marcadas `@Public()`,
  y las escrituras exigen el rol admin. El Front oculta los botones de escritura para el manager, pero eso es solo
  comodidad.
- **Edición parcial (PATCH):** si se cambia la categoría hay que indicar también la subcategoría. El Front envía solo
  los campos modificados.
- **Fechas en el Front:** se muestran en UTC con la zona escrita ("10/03/2026, 15:20 UTC"), igual que las guarda la
  API.
- **Versiones:**
  - **NestJS 11** y no 12: Nest 12 es solo ESM y Jest no lo puede cargar con Node 22.
  - **Prisma 7.10.1:** la etiqueta `latest` era una versión candidata 8.0.
  - Jest corre con `--experimental-vm-modules`, porque el cliente de Prisma 7 carga una parte suya (WASM) con
    `import()` dinámico.
- **Elegí Prisma como ORM** porque las migraciones son SQL versionado y reproducible (`prisma migrate`) y el cliente
  queda tipado a partir del esquema. Las restricciones `CHECK` que Prisma no puede expresar se agregaron a mano en la
  migración inicial.
- **Telemetría y archivos para agentes desactivados:**
  - el CLI de Nest agregaba `@nestjs/observe` y skills para agentes de IA, que saqué;
  - en Next desactivé la telemetría (`next telemetry disable`) y la generación de `AGENTS.md` (`agentRules: false`);
  - usé las fuentes del sistema en lugar de descargarlas de Google en cada build.

---

## Problemas conocidos

- **Aviso de Prisma durante la carga:** `db:import` puede mostrar "Update available 7.10.1 -> 8.0.0-rc.36" y sugerir
  `npm i prisma@latest`. Conviene ignorarlo: la 8.0 es una versión candidata (RC), no una estable. El proyecto
  fija la 7.10.1 a propósito.
- **Los e2e usan la base del docker-compose** y necesitan la carga inicial hecha. Los productos de prueba se crean
  con UPCs `99999900…` y se borran al terminar.
- **Si borrás productos desde el Front**, `npm run db:import` vuelve a cargar los del CSV que falten.

## Extras

- **HU-E3 (select dependiente):** implementado. Al cambiar la categoría, la subcategoría se limpia (commit 6ba4d50).
- **HU-E1 (tests Jest):** implementado. 93 tests unitarios y 80 e2e contra la base real cubren campos obligatorios,
  UPC único (incluidas 10 altas simultáneas y el UNIQUE de la base), login (unitarios de `AuthService`: 401 genérico,
  tokens falsificados y vencidos) y permisos por rol (403 del manager en POST, PATCH y DELETE). Pendiente menor: un
  e2e de punta a punta para el 401 de `POST /auth/login`.
- **HU-E2 (/health y healthcheck en docker-compose):** no implementado por tiempo.

## Uso de IA

Cómo usé la IA, qué acepté, qué modifiqué y qué descarté está en [ia/README.md](ia/README.md).
