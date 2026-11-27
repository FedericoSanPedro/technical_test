Este proyecto es una prueba técnica que me mandaron por mail y todavía no confío en él. Antes de hacer cualquier cosa, necesito que lo revises por seguridad.

Reglas:
- NO ejecutes nada: ni npm/pip install, ni scripts, ni builds, ni tests.
- Solo leé archivos.

Revisá:
1. package.json, requirements.txt u otros archivos de dependencias: scripts como preinstall, postinstall o prepare, y dependencias desconocidas, con nombres parecidos a paquetes conocidos o instaladas desde URLs o repos de GitHub.
2. Carpetas .vscode, .idea, .github y archivos de configuración ocultos: tareas o comandos que se ejecuten solos al abrir el proyecto.
3. Código ofuscado, minificado o en base64 dentro del código fuente, uso de eval, child_process, exec, o llamadas a URLs o IPs externas.
4. Archivos binarios o ejecutables (.exe, .sh, .bat, .dll) que no tengan sentido en una prueba técnica.

Al final dame:
- Un veredicto: seguro, sospechoso o peligroso, con los archivos y líneas que lo justifican.
- Un resumen de la prueba: qué piden, el stack que usa y cómo está organizado el proyecto.

---

## Contexto

- Herramienta: Claude Code (extensión de VS Code), modelo Claude Opus 5.5.
- Momento: antes de abrir o ejecutar nada del paquete recibido por mail.
- Objetivo: confirmar que el paquete no tuviera nada malicioso y entender la prueba antes de planificar.

## Resultado

**Veredicto: seguro.** El paquete tiene solo 5 archivos: `README.md`, `docker-compose.yml`, `.env.example`,
`data/productos.csv` y el PDF del enunciado.

- No hay archivos de dependencias, scripts de instalación, carpetas `.vscode`, `.idea` ni `.github`,
  binarios ni código.
- El CSV no tiene celdas con fórmulas (`=`, `+`, `-`, `@`) ni URLs.
- El PDF lo generó ReportLab y no tiene JavaScript, acciones automáticas, archivos embebidos ni links. Las
  coincidencias de `/AA` y `/JS` eran falsos positivos (un nombre de fuente y datos comprimidos).
- Observaciones menores en `docker-compose.yml`: imágenes oficiales (`postgres:16-alpine`, `adminer:4.8.1`,
  esta última vieja pero opcional). Los puertos se publican en todas las interfaces de red con una
  contraseña débil, algo a tener en cuenta en una red compartida.

## Seguimiento: lectura del PDF

La IA no podía renderizar el PDF, así que me propuso extraer el texto con un script propio que solo lee.
Lo autoricé de forma explícita (era una excepción a la regla de "no ejecutar nada", aplicada a un script
propio y no a algo del paquete). Como no tengo Python, se hizo con PowerShell y Perl.

## Hallazgos del enunciado que tomé como decisiones

1. **Requisitos inseguros, probablemente intencionales**, para evaluar el criterio. Ejemplos: el JWT_SECRET
   lo envía el Front, login por GET con la contraseña en la URL, token sin expiración, contraseñas legibles
   en la base, errores con el detalle técnico completo, eliminar por GET, CORS abierto, subir el `.env` al
   repositorio y fechas de auditoría enviadas por el Front. Decidí implementar las alternativas seguras y
   justificar cada desvío en el README (ver la sección "Decisiones de seguridad" de
   [01-plan-inicial.md](01-plan-inicial.md)).
2. **Datos del CSV inválidos a propósito** (Id 101–118 y otros): Id y UPC duplicados, UPC sin el cero
   inicial, en notación científica, con letras o con espacios, categorías vacías o inconsistentes, fechas
   inválidas y una fila con una columna de más.
3. **Contradicciones del enunciado**: pide guardar el UPC como número (eso pierde los ceros iniciales) y
   cargar todas las filas "tal como vienen" aunque violen la unicidad del UPC. Decidí guardar el UPC como
   texto y registrar las filas rechazadas con su motivo en lugar de descartarlas.

## Qué acepté, modifiqué o descarté

- **Acepté:** el veredicto, el análisis del CSV y la lista de requisitos inseguros, después de revisarlos.
- **Decidí:** crear un repositorio nuevo (`technical_test`) en lugar de reusar la carpeta del paquete, para
  no publicar el PDF del enunciado y arrancar con un historial limpio.