# Plan inicial – Catálogo de productos UPC

> Estado: **aprobado** (2026-11-27), con las 5 propuestas de la sección 8 aceptadas.

## 1. Decisiones de base

| Tema | Decisión | Por qué |
|---|---|---|
| ORM | **Prisma** | El esquema declarativo (`schema.prisma`) genera migraciones SQL versionadas (`prisma migrate`), que son reproducibles con `migrate deploy`. El cliente sale tipado del esquema, sin duplicar entidades a mano. Además el seed/import queda simple. TypeORM se integra mejor con los decoradores de Nest, pero sus migraciones autogeneradas son menos confiables y hay que mantener las entidades a mano. Las restricciones que Prisma no expresa (CHECK) se agregan editando el SQL de la migración. |
| Versión de Prisma | **7.10.1** (versiones exactas) | `latest` apuntaba a una RC (`8.0.0-rc.36`), y una RC no se usa en una prueba técnica. En la 7 se usa el generador `prisma-client` (`moduleFormat = "cjs"`, `output` en `src/generated/prisma`, ignorado en git), la URL va en `prisma.config.ts` y se conecta con el driver adapter `@prisma/adapter-pg`. `@prisma/client` 7 exporta una variante CommonJS. |
| Node | 22 LTS (instalado: v22.23.2) | Pedido del enunciado. |
| NestJS | **11.2.12** (CommonJS + Jest) | El scaffold se generó con el CLI 12. Por defecto ese CLI arma un proyecto ESM con Vitest, registra `@nestjs/observe` (telemetría hacia un servicio externo) e instala skills y un `AGENTS.md` para agentes de IA. Todo eso se descartó y se regeneró con `--type cjs`. Después se comprobó que los paquetes de Nest 12 son **solo ESM**: en runtime funcionan desde CommonJS (`require(esm)`), pero Jest solo los carga con Node 24.9 o más. Para cumplir *Node 22 + Jest* (HU-E1) se bajó a Nest 11.2.12, que es CommonJS nativo. |
| Repo | `api/` y `front/` con su propio `package.json`, sin workspaces | Simple. Cada app se levanta sola. |
| Variables de entorno | `.env` en la raíz (DB + API), que lee el `docker-compose` y la API. `front/.env.local` solo con `NEXT_PUBLIC_API_URL` (no es secreto) | Next solo carga env de su propia carpeta. Ningún secreto lleva `NEXT_PUBLIC_`. |
| Auth | `@nestjs/jwt` 11.0.2 con guards propios (sin passport), `bcryptjs` 3.0.3 | Es el enfoque de la documentación oficial de Nest y suma tres dependencias menos. Se firma y se verifica **solo** con HS256 (`algorithms: ['HS256']`), con `exp` configurable (`JWT_EXPIRES_IN=8h`). `bcryptjs` genera el mismo formato que `bcrypt`, pero en JS puro: no compila código nativo en Windows ni en Docker. |
| Tests con Prisma 7 | Jest con `--experimental-vm-modules` | El cliente generado carga su compilador de queries (WASM) con un `import()` dinámico, que Jest solo permite con ese flag. El proyecto sigue siendo CommonJS. |
| Validación | `class-validator` + `class-transformer` con `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`) | Lo pide el enunciado. Sirve para rechazar campos que el cliente no debe mandar (fechas y usuarios de auditoría). |
| CSV | `csv-parse` (sync, `relax_column_count: true`, `raw: true`, `bom: true`) | Parser real. `relax_column_count` deja detectar la fila 118 y rechazarla en vez de abortar la carga, y `raw` guarda la línea original para `import_rejections`. |
| Front | Next.js (App Router) + TypeScript, Tailwind (viene con `create-next-app`), `react-hook-form` + `zod` para formularios | Validación declarativa en el cliente que replica las reglas de la API. |
| Scaffold del Front | **Next.js 16.4.6** con `--no-agents-md --no-agent-feedback --disable-git --skip-install` | Antes de generar se revisó `--help`, y antes de instalar, el `package.json`. Se desactivaron Cache Components y Partial Prefetching (los activa el CLI por defecto; este Front renderiza del lado del cliente) y `poweredByHeader`. Se cambió `next/font/google` por fuentes del sistema, para no descargar fuentes en cada build. Se desactivó la telemetría (`next telemetry disable`). Se puso **`agentRules: false`**: sin esa opción, `next dev` crea un `AGENTS.md` cuando detecta un agente de IA en la sesión, aunque se haya usado `--no-agents-md`. |

## 2. Modelo de datos (PostgreSQL)

```
categories 1──N subcategories 1──N products
users            (independiente)
import_rejections (independiente)
```

### `categories`
| Columna | Tipo | Notas |
|---|---|---|
| `code` | `varchar(10)` **PK** | Ej. `BEB`. Clave natural estable que expone la API. |
| `name` | `varchar(100)` NOT NULL | Ej. "Bebidas". |

### `subcategories`
| Columna | Tipo | Notas |
|---|---|---|
| `code` | `varchar(20)` **PK** | Ej. `BEB-JUG`. |
| `category_code` | `varchar(10)` NOT NULL, **FK** → `categories.code` ON DELETE RESTRICT | |
| `name` | `varchar(100)` NOT NULL | |
| Índice | `(category_code)` | Para `GET /categories/:code/subcategories`. |

### `products`
| Columna | Tipo | Notas |
|---|---|---|
| `id` | `integer` **PK** autoincremental | La carga inserta el `Id` del CSV de forma explícita y al final ajusta la secuencia (`setval`) para que los altas por API no choquen. |
| `upc_code` | `varchar(12)` NOT NULL **UNIQUE** + `CHECK (upc_code ~ '^[0-9]{12}$')` | Texto, nunca número: así se conservan los ceros iniciales, y un UPC no es una cantidad. |
| `upc_description` | `varchar(255)` NULL | El enunciado no lo pide como obligatorio. |
| `subcategory_code` | `varchar(20)` NOT NULL, **FK** → `subcategories.code` ON DELETE RESTRICT | La categoría se obtiene **a través** de la subcategoría (normalizado). Así, en la DB es imposible que un producto quede con una subcategoría que no pertenece a su categoría. |
| `date_added` | `timestamptz(0)` NOT NULL | UTC, sin milisegundos. |
| `updated_date` | `timestamptz(0)` NOT NULL + `CHECK (updated_date >= date_added)` | |
| `added_by` | `varchar(100)` NOT NULL | Texto libre (los usuarios del CSV, como `dhernandez`, no existen en `users`). Por API se guarda el email del usuario autenticado. |
| `modified_by` | `varchar(100)` NOT NULL | Ídem. |
| Índices | UNIQUE `(upc_code)`, `(subcategory_code)` | |

### `users`
| Columna | Tipo | Notas |
|---|---|---|
| `id` | `serial` PK | |
| `email` | `varchar(255)` UNIQUE NOT NULL | Se guarda en minúsculas. |
| `password_hash` | `varchar(255)` NOT NULL | bcrypt (cost 10). |
| `role` | enum `user_role` (`admin`, `manager`) NOT NULL | |
| `created_at` | `timestamptz(0)` default `now()` | |

### `import_rejections`
| Columna | Tipo | Notas |
|---|---|---|
| `id` | `serial` PK | |
| `source_file` | `varchar(255)` NOT NULL | Ej. `productos.csv`. |
| `line_number` | `integer` NOT NULL | Línea física del archivo (header = 1). |
| `raw_line` | `text` NOT NULL | Fila original tal cual. |
| `reasons` | `text[]` NOT NULL | Se juntan **todos** los motivos de la fila, no solo el primero. |
| `created_at` | `timestamptz(0)` default `now()` | |
| Restricción | UNIQUE `(source_file, line_number)` | Para que la carga sea idempotente: se hace upsert. |

### Catálogo de categorías
El CSV solo trae códigos, no nombres. Propongo un **catálogo maestro versionado** (`api/src/import/catalog.ts`) con los 5 códigos de categoría y los 17 de subcategoría que aparecen en las filas válidas, cada uno con un nombre legible (BEB = Bebidas, BEB-JUG = Jugos, …). La carga lo upsertea. Una fila del CSV cuya subcategoría no esté en el catálogo, o que no pertenezca a la categoría indicada, se rechaza.

## 3. Reglas de la carga (HU-01)

Comando: `npm run db:import` dentro de `api/` (corre antes `prisma migrate deploy` si hace falta, y queda documentado en el README). **No** es un endpoint (desvío 12).

Pipeline por fila, en orden de archivo:

1. **Estructura**: si la cantidad de columnas ≠ 9, se rechaza (Id 118).
2. **Normalización sin ambigüedad**: `trim` en todos los campos y mayúsculas en `CategoryCode` y `SubCategoryCode`. Ejemplos: Id 107 `" 863794026546 "` → válido; Id 108 `lac` / `lac-yog` → válido.
3. **Campos obligatorios**: `UpcCode`, `CategoryCode` y `SubCategoryCode` (Id 113 y 114 se rechazan). La descripción vacía (Id 111) se **acepta** con `upcDescription = null`, para ser coherentes con la API, donde no es obligatoria.
4. **UPC**: exactamente `^\d{12}$` después del trim. **No se corrige** lo que es ambiguo:
   - `10433218194` (Id 103, 11 dígitos): no se completa con un 0 porque no se sabe si falta un dígito al principio o en otro lado. Además, completarlo lo convertiría en el UPC de la Id 102. Se rechaza.
   - `4.24E+11` (Id 104): la notación científica perdió precisión. Se rechaza.
   - `32871O122691` (Id 105): no se reemplaza la O por 0. Se rechaza.
   - El dígito verificador UPC-A **no** se valida, porque las filas "buenas" del CSV no lo cumplen (por ejemplo, `795106933306` debería terminar en 0). Queda documentado.
5. **Categoría/Subcategoría**: deben existir en el catálogo y la subcategoría tiene que pertenecer a la categoría (Id 112, BEB + LAC-LEC, se rechaza).
6. **Fechas**: formato estricto `YYYY-MM-DDTHH:mm:ssZ` más una validación de fecha real, por round-trip y sin depender del parser laxo de `Date`. Id 115 (`2026-02-30`) e Id 116 (`15/03/2026 10:00`) se rechazan. Id 117 (`UpdatedDate < DateAdded`) se rechaza.
7. **Duplicados: gana la primera aparición *válida* en el archivo.** Una fila que ya se rechazó por otro motivo no "reserva" su Id ni su UPC.
   - Id repetido: la Id 2 (repetida exacta) y la segunda Id 50 ("Té Helado") se rechazan con el motivo "Id duplicado; ya aparece en la línea N".
   - UPC repetido: Id 101 (`731135748917`, igual que la Id 9) se rechaza.
   - También se chequea contra la DB: si el UPC ya pertenece a **otro** id (por ejemplo, porque se creó por API), la fila se rechaza.
8. **Inserción idempotente**, en una sola transacción:
   - Categorías y subcategorías: upsert por `code`.
   - Productos: `INSERT … ON CONFLICT (id) DO NOTHING`. Si el producto ya existe **no se pisa**, para no deshacer ediciones hechas por API. En el resumen aparece como "ya existente".
   - Rechazos: upsert por `(source_file, line_number)`.
   - Usuarios: upsert por email. No se re-hashea si ya existe.
   - `setval` de la secuencia de `products.id` a `MAX(id)`.
9. **Resumen impreso**: filas leídas; categorías, subcategorías y productos (insertados / ya existentes / total en DB); usuarios; rechazados con una lista `línea · Id · motivos`.

Resultado esperado con el CSV actual: **120 filas → 107 productos, 13 rechazos** (Id 2 duplicado, 50 duplicado, 101, 103, 104, 105, 112, 113, 114, 115, 116, 117, 118), **5 categorías, 17 subcategorías, 2 usuarios**. En una segunda corrida se insertan 0 productos y la cantidad de rechazos no cambia.

La lógica de parseo y validación de filas queda en funciones **puras** (`import/csv-row.validator.ts`, con `common/utils/iso-date.ts` y `common/utils/upc.ts`, que la API reutiliza), separada del acceso a la DB, para poder testearla sin infraestructura.

## 4. API – estructura NestJS

```
api/
  prisma/
    schema.prisma
    migrations/
  src/
    main.ts                      # ValidationPipe global, CORS (CORS_ORIGIN), filtro global, puerto 3000
    app.module.ts
    config/                      # ConfigModule + validación del env al arrancar (falla si falta JWT_SECRET, etc.)
    prisma/                      # PrismaModule / PrismaService
    common/
      filters/all-exceptions.filter.ts   # formato uniforme; 500 → mensaje genérico + log del detalle (desvío 6); Prisma P2002 → 409
      decorators/public.decorator.ts, roles.decorator.ts, current-user.decorator.ts
      utils/iso-date.ts          # formateo YYYY-MM-DDTHH:mm:ssZ (sin ms) y validación estricta
    auth/
      auth.controller.ts         # POST /auth/login
      auth.service.ts            # bcrypt.compare, firma HS256, "Credenciales inválidas" genérico
      guards/jwt-auth.guard.ts   # global (APP_GUARD); se saltea con @Public()
      guards/roles.guard.ts      # global; @Roles('admin') en las mutaciones → 403 para manager
      dto/login.dto.ts
    users/                       # UsersService (findByEmail); sin endpoints
    categories/
      categories.controller.ts   # GET /categories, GET /categories/:categoryCode/subcategories (404 si no existe)
      categories.service.ts
    products/
      products.controller.ts     # GET, GET :id, POST, PATCH :id, DELETE :id
      products.service.ts
      dto/create-product.dto.ts  # upcCode, categoryCode, subCategoryCode (requeridos), upcDescription (opcional)
      dto/update-product.dto.ts  # PartialType; si cambia category, también se exige subCategory coherente
      dto/list-products.query.ts # page, pageSize opcionales (sin ellos: todos; pageSize máx. 100)
      product.mapper.ts          # entidad → respuesta (camelCase, fechas ISO)
    import/
      catalog.ts
      csv-row.validator.ts       # funciones puras
      import.service.ts
      import.cli.ts              # entrypoint de `npm run db:import`
```

### Contrato de la API
| Método | Ruta | Rol | Respuestas |
|---|---|---|---|
| POST | `/auth/login` | público | 200 `{ accessToken }` · 400 body inválido · 401 "Credenciales inválidas" |
| GET | `/categories` | admin, manager | 200 `[{ code, name }]` |
| GET | `/categories/:categoryCode/subcategories` | admin, manager | 200 · 404 categoría inexistente |
| GET | `/products` (`?page&pageSize` opcionales) | admin, manager | 200 `{ data, total, page, pageSize }`; sin parámetros, todos los productos |
| GET | `/products/:id` | admin, manager | 200 · 400 id no numérico · 404 "Producto con id X no encontrado" |
| POST | `/products` | admin | 201 · 400 (campo indicado) · 409 UPC duplicado · 403 manager |
| PATCH | `/products/:id` | admin | 200 · 400 · 404 · 409 · 403 |
| DELETE | `/products/:id` | admin | 204 · 404 · 403 |

Sin token o con un token inválido o vencido, la respuesta es **401** en todo excepto el login.

Forma de un producto en la respuesta:
```json
{
  "id": 9, "upcDescription": "Jugo de Naranja 1L Pack 6", "upcCode": "731135748917",
  "categoryCode": "BEB", "categoryName": "Bebidas",
  "subCategoryCode": "BEB-JUG", "subCategoryName": "Jugos",
  "dateAdded": "2025-11-07T14:51:29Z", "updatedDate": "2026-02-10T20:23:29Z",
  "addedBy": "mrivera", "modifiedBy": "jlopez"
}
```

Formato de error uniforme:
```json
{ "statusCode": 400, "error": "Bad Request", "message": "Datos inválidos",
  "errors": [{ "field": "upcCode", "message": "upcCode es obligatorio" }] }
```
El UPC duplicado devuelve `409` con `errors: [{ field: "upcCode", message: "Ya existe un producto con el UPC 731135748917" }]`. La unicidad se garantiza con una **restricción UNIQUE en la DB**. El chequeo previo en el servicio es solo para dar un buen mensaje, y si hay una carrera entre dos altas, el filtro convierte el P2002 en 409 (desvío 10).

Auditoría (desvío 9): el body **no** acepta `dateAdded`, `updatedDate`, `addedBy` ni `modifiedBy`. Si llegan, `forbidNonWhitelisted` devuelve 400. El servidor los asigna a partir del usuario del JWT (`sub`, `email`, `role`).

Fechas: los endpoints de productos no reciben fechas de entrada (las asigna el servidor), y todas las de salida van en `YYYY-MM-DDTHH:mm:ssZ`. El mismo validador estricto se usa en la carga.

## 5. Front – estructura Next.js (puerto 3001)

```
front/src/
  app/
    layout.tsx                 # AuthProvider + header con usuario/rol y botón Logout
    page.tsx                   # redirige a /products o /login
    login/page.tsx
    products/page.tsx          # listado completo: descripción, UPC, categoría, subcategoría, alta, modificación + total visible
    products/new/page.tsx      # solo admin
    products/[id]/page.tsx     # detalle
    products/[id]/edit/page.tsx  # solo admin
  components/
    ProductForm.tsx            # react-hook-form + zod; selects de categoría y subcategoría
    ConfirmDialog.tsx          # confirmación de borrado
    RequireAuth.tsx / RoleGate.tsx
  lib/
    api.ts                     # fetch wrapper: agrega Authorization: Bearer; si recibe 401, borra el token y va a /login
    auth.tsx                   # contexto: token en localStorage, decode del rol (solo para la UI)
    validation.ts              # esquema zod que replica las reglas de la API
```

- El rol que se decodifica en el Front se usa **solo para mostrar u ocultar** botones (HU-04). La API vuelve a validar todo.
- Los errores 400/409 de la API se muestran sobre el campo correspondiente (`errors[].field`).
- La subcategoría se carga a partir de la categoría elegida (es necesario para cumplir la regla de pertenencia). El refinamiento de HU-E3 queda en los extras.
- **localStorage vs cookie httpOnly (desvío 14)**: se implementa localStorage como pide el enunciado, y el README documenta que un XSS podría leer el token. Como alternativa propongo un *route handler* de Next (`/api/session`) que haga de BFF y guarde el JWT en una cookie `httpOnly; Secure; SameSite=Strict`, con el Front llamando a la API a través de ese proxy. Por ahora queda documentada y no implementada, salvo que quieras sumarla al final.

## 6. Cambios en archivos existentes
- `.env.example`: `JWT_EXPIRES_IN=8h`; agregar `API_PORT=3000`, `CORS_ORIGIN=http://localhost:3001`, `BCRYPT_ROUNDS=10` y un comentario que pida cambiar `JWT_SECRET`. `front/.env.example` (`NEXT_PUBLIC_API_URL=http://localhost:3000`) se crea en el paso 14, porque `create-next-app` exige una carpeta vacía.
- Nuevo `.gitignore` en la raíz (`.env`, `node_modules`, `dist`, `.next`).
- Nuevo `.gitattributes` (`* text=auto eol=lf`), para que `core.autocrlf` no genere diffs de finales de línea en Windows.
- `docker-compose.yml`: no se toca hasta el extra HU-E2.

## 7. Pasos (1 paso = 1 commit)

Antes de cada paso que instale dependencias o corra comandos, te aviso qué voy a ejecutar.

| # | Commit propuesto | Contenido | HU |
|---|---|---|---|
| 1 | `docs(ia): agregar plan inicial y prompts` | Este plan + el prompt en `ia/prompts/` | — |
| 2 | `chore: agregar .gitignore y ampliar .env.example` | Sección 6 | — |
| 3 | `chore(api): scaffold de NestJS` | `nest new api` (strict, npm, sin git), limpieza del boilerplate, puerto 3000 | — |
| 4 | `feat(api): configuración validada y módulo de Prisma` | ConfigModule, validación del env, PrismaService | HU-01 |
| 5 | `feat(db): esquema y migración inicial` | 5 tablas, FKs, índices, CHECKs (SQL editado a mano) | HU-01 |
| 6 | `feat(import): validador de filas del CSV` | Catálogo + funciones puras de normalización/validación (+ tests unitarios del validador, ver nota) | HU-01 |
| 7 | `feat(import): comando de carga idempotente` | `npm run db:import`, transacción, upserts, usuarios con bcrypt, resumen | HU-01 |
| 8 | `feat(api): filtro global de excepciones, ValidationPipe y CORS` | Formato de error, 500 genérico + log | transversal |
| 9 | `feat(auth): login con JWT` | `POST /auth/login`, HS256, exp, mensaje genérico | HU-03 |
| 10 | `feat(auth): guards globales de JWT y roles` | `JwtAuthGuard`, `@Public`, `RolesGuard`, `@Roles` | HU-03/04 |
| 11 | `feat(categories): endpoints de categorías y subcategorías` | | HU-02 |
| 12 | `feat(products): listado y detalle` | GET de todos (paginación opcional), 404 claro | HU-02 |
| 13 | `feat(products): alta, edición y baja` | DTOs, pertenencia de la subcategoría, 409 por UPC, auditoría del servidor, `@Roles('admin')` | HU-02/04 |
| 14 | `chore(front): scaffold de Next.js` | `create-next-app` (TS, App Router, Tailwind), puerto 3001 | — |
| 15 | `feat(front): login, logout y cliente de API` | AuthProvider, manejo de 401 | HU-03 |
| 16 | `feat(front): listado y detalle de productos` | | HU-02 |
| 17 | `feat(front): formulario de alta y edición` | zod + selects, errores por campo | HU-02 |
| 18 | `feat(front): eliminar producto con confirmación` | | HU-02 |
| 19 | `feat(front): ocultar acciones de escritura al manager` | | HU-04 |
| 20 | `docs: README con instalación, supuestos y decisiones` | Cómo levantar, los 14 desvíos justificados, reglas de la carga, trade-off de localStorage | — |
| 21 | `docs(ia): README de uso de IA` | Qué se delegó, qué se revisó y qué se corrigió | — |
| **Extras** | | | |
| 22 | `test(api): tests e2e de validaciones, UPC único, login y roles` | Jest + supertest contra una DB de test | HU-E1 |
| 23 | `feat(health): endpoint /health y healthcheck en docker-compose` | `SELECT 1`, Dockerfile de la API, servicio `api` en compose con healthcheck | HU-E2 |
| 24 | `feat(front): select dependiente que limpia la subcategoría` | | HU-E3 |

Nota sobre el paso 6: los tests del validador **no** son los de HU-E1. Los propongo ahí porque es la lógica más frágil y la que más se beneficia de tests inmediatos. Si preferís respetar a rajatabla "extras al final", los muevo al paso 22.

## 8. Puntos confirmados
1. **Carpeta de prompts**: se renombró `ia/prompt/` a `ia/prompts/`, como pide el enunciado.
2. **Id 111** (descripción vacía): se acepta con `upcDescription = null`.
3. **Id 103** (UPC de 11 dígitos): se rechaza y no se completa con un 0 inicial.
4. **Cookie httpOnly**: solo se documenta como alternativa; no se implementa.
5. **Paginación** en `GET /products`: *revisado en el paso 12.* Al principio se decidió paginar por defecto (20 por página), pero eso contradice el enunciado ("veo una tabla con todos los productos", "Lista todos los productos"). Si la API o el Front mostraran solo la primera página, parecería que faltan productos. Decisión final: **sin parámetros, la API devuelve todos los productos**. `?page` y `?pageSize` quedan opcionales (con un máximo de 100) por si el catálogo crece. La respuesta tiene siempre la forma `{ data, total, page, pageSize }`; sin paginar, `page = 1` y `pageSize = total`. El Front muestra la tabla completa y el total a la vista. Trade-off: sin parámetros, la respuesta no tiene límite de tamaño, algo aceptable con unos 120 productos.
