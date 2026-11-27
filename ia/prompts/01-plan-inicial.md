# Prompt 01 – Plan inicial

Prompt usado para pedir el plan de trabajo. El resultado está en
[`ia/planes/01-plan-inicial.md`](../planes/01-plan-inicial.md).

---

# Contexto

Estoy haciendo una prueba técnica: un catálogo de productos con código UPC. Este repositorio
ya tiene un primer commit con: `docker-compose.yml` (PostgreSQL 16 + Adminer opcional),
`.env.example` y `data/productos.csv`. Leé esos archivos antes de empezar.

**Stack obligatorio (no negociable):** API en Node.js con NestJS, Front en ReactJS con Next.js,
PostgreSQL usando el docker-compose dado. ORM a elección (preferencia: Prisma o TypeORM, decidí
y justificá). TypeScript en todo. Node 20/22 LTS.

Puertos: 5432 (DB), 3000 (API), 3001 (Front), 8080 (Adminer).

# Estructura del repositorio

```
api/        # NestJS
front/      # Next.js
data/       # productos.csv (ya está)
ia/         # documentación del uso de IA (obligatoria): README.md, prompts/, planes/
docker-compose.yml, .env.example, README.md
```

# Requisitos funcionales (obligatorios, en este orden de prioridad)

**HU-01 – Modelo y carga inicial**
- Modelo: Categoría 1–N SubCategoría 1–N Producto. Un producto pertenece a una sola
  SubCategoría, y esa SubCategoría pertenece a la Categoría indicada.
- Columnas del CSV: Id, UpcDescription, UpcCode, CategoryCode, SubCategoryCode, DateAdded,
  UpdatedDate, AddedBy, ModifiedBy. Fechas en UTC ISO 8601 (YYYY-MM-DDTHH:mm:ssZ), y la API
  recibe y devuelve fechas en ese formato.
- Modelo creado con migraciones reproducibles.
- La carga se ejecuta con un comando documentado, es idempotente (correrla dos veces no
  duplica nada) e imprime un resumen con las cantidades de categorías, subcategorías y
  productos cargados.
- La carga crea dos usuarios: admin@prueba.local / Admin123! (rol admin) y
  manager@prueba.local / Manager123! (rol manager).

**HU-02 – CRUD de productos (API + Front)**
- Listado con UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta y fecha de
  modificación. También detalle, crear, editar y eliminar (con confirmación en el Front).
- upcCode, categoryCode y subCategoryCode son obligatorios: se validan en el Front y en la
  API (400 indicando el campo).
- El UPC es único en todo el catálogo: si se repite, error claro.
- Un id inexistente devuelve 404 con un mensaje claro.
- Categoría y SubCategoría se eligen de listas, y la SubCategoría debe pertenecer a la Categoría.
- El nombre del campo en la API es `upcDescription`.

**HU-03 – Autenticación JWT**
- Login devuelve `{ accessToken }`, JWT HS256 con el rol incluido. 401 sin token o con token inválido.
- Front: pantalla de login y logout (el logout descarta el token y vuelve al login).

**HU-04 – Rol manager de solo lectura**
- El manager solo puede hacer GET. Crear, editar o eliminar devuelve 403 en la API, y el
  Front oculta esos botones.
- Los permisos se aplican en la API, no solo en el Front.

**Endpoints mínimos:** login, GET /products, GET /products/:id, POST /products,
PATCH /products/:id, eliminar producto, GET /categories,
GET /categories/:categoryCode/subcategories.

**Extras (solo si lo obligatorio está completo):** HU-E1 tests Jest (campos obligatorios,
UPC único, login, permisos por rol). HU-E2 endpoint /health (API + DB), usado como
healthcheck en docker-compose. HU-E3 select dependiente Categoría → SubCategoría que limpia
la selección al cambiar.

# Decisiones de seguridad (desvíos intencionales del enunciado)

El enunciado original pide varias prácticas inseguras. Decidí NO implementarlas así. Cada
desvío tiene que quedar justificado en la sección "Supuestos y decisiones" del README:

1. El JWT_SECRET vive solo en la API (variable de entorno). El enunciado pedía que el Front
   lo mandara en un header `X-Jwt-Secret` y que la API firmara con lo recibido; eso permite
   falsificar tokens. No uses NEXT_PUBLIC para secretos.
2. Login con `POST /auth/login` y credenciales en el body (el enunciado pedía GET con la
   contraseña en la URL).
3. El token expira (configurable, ej. 8h). El enunciado pedía que no expirara.
4. Contraseñas hasheadas con bcrypt o argon2 (el enunciado pedía que fueran legibles en la DB).
5. El 401 del login tiene un mensaje genérico "credenciales inválidas" (el enunciado pedía
   decir si falla el usuario o la contraseña).
6. Los errores 500 devuelven un mensaje genérico y el detalle se loguea en el servidor (el
   enunciado pedía exponer el error técnico completo).
7. Eliminar con `DELETE /products/:id` (el enunciado pedía GET /products/:id/delete).
8. El token va siempre en `Authorization: Bearer`, también en POST/PATCH/DELETE (el
   enunciado pedía mandarlo en el body).
9. Las fechas de auditoría (DateAdded, UpdatedDate) y los usuarios (AddedBy, ModifiedBy) los
   asigna el servidor a partir del usuario autenticado. El enunciado pedía que el Front los enviara.
10. La unicidad del UPC se valida en la API y con una restricción UNIQUE en la DB, no
    descargando todo el listado en el Front.
11. CORS restringido al origen del Front, configurable por variable de entorno (el
    enunciado pedía aceptar cualquier origen).
12. Si la carga se expone como endpoint, queda deshabilitada por defecto (flag de entorno)
    o se reemplaza por un comando CLI. Preferí el comando.
13. Se versiona `.env.example`, no `.env` (el enunciado pedía subir el `.env`). El README
    explica cómo levantar el proyecto copiándolo.
14. El token se guarda en localStorage como pide el enunciado, pero documentá el trade-off
    frente a XSS. Si es simple, proponé una cookie httpOnly como alternativa.

# Datos del CSV: trampas conocidas

El CSV tiene filas inválidas a propósito, sobre todo los Id 101–118: Id duplicados (2 y 50),
UPC duplicado (731135748917), UPC sin el cero inicial (`10433218194` vs `010433218194`), en
notación científica (`4.24E+11`), con una letra O (`32871O122691`) o con espacios, categorías
en minúsculas o vacías, una SubCategoría que no corresponde a su Categoría (BEB + LAC-LEC),
fecha inexistente (2026-02-30), fecha en otro formato (15/03/2026 10:00), UpdatedDate anterior
a DateAdded, campos con comas y comillas escapadas, y una fila con una columna de más (Id 118).

Reglas para la carga:
- Usá un parser CSV real (por ejemplo csv-parse), nunca split(',').
- Guardá el UPC como texto de 12 dígitos, no como número. Si fuera numérico se perderían
  los ceros iniciales, y además no es una cantidad.
- Normalizá lo que se pueda corregir sin ambigüedad: trim y mayúsculas en los códigos.
- Lo que no sea válido no se descarta en silencio. Se registra en una tabla
  `import_rejections` (fila original + motivo) y aparece en el resumen de la carga. Así
  "no se pierde ningún registro" sin romper las reglas de negocio.
- Ante un duplicado de Id o de UPC, definí una regla (por ejemplo, gana la primera
  aparición) y documentala.

# Forma de trabajo

- **Primero NO escribas código.** Proponé un plan: modelo de datos (tablas, claves,
  índices), estructura de módulos de Nest y de páginas de Next, librerías, y una lista de
  pasos pequeños donde cada paso sea un commit. Guardá el plan en `ia/planes/01-plan-inicial.md`
  y esperá mi aprobación.
- Después trabajamos paso a paso. Al terminar cada paso, mostrame qué cambió y proponé un
  mensaje de commit en Conventional Commits (feat/fix/chore/test/docs con scope, ej.
  `feat(products): ...`). No hagas commit sin que te lo confirme: el historial incremental
  se evalúa.
- Priorizá HU-01 → HU-03 → HU-02 → HU-04. Los extras van solo al final.
- Código claro y modular: DTOs con class-validator, guards para auth y roles, un filtro
  global de excepciones, servicios separados de controladores.
- No instales dependencias ni corras comandos sin avisarme antes qué vas a ejecutar.

---

**Respuesta a la propuesta:** "Aprobado, aceptá tus propuestas en los 5 puntos y arrancá".
