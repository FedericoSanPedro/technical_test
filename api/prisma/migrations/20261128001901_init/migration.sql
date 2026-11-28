-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('admin', 'manager');

-- CreateTable
CREATE TABLE "categories" (
    "code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(100) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "subcategories" (
    "code" VARCHAR(20) NOT NULL,
    "category_code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(100) NOT NULL,

    CONSTRAINT "subcategories_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "upc_code" VARCHAR(12) NOT NULL,
    "upc_description" VARCHAR(255),
    "subcategory_code" VARCHAR(20) NOT NULL,
    "date_added" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_date" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "added_by" VARCHAR(100) NOT NULL,
    "modified_by" VARCHAR(100) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "user_role" NOT NULL,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_rejections" (
    "id" SERIAL NOT NULL,
    "source_file" VARCHAR(255) NOT NULL,
    "line_number" INTEGER NOT NULL,
    "raw_line" TEXT NOT NULL,
    "reasons" TEXT[],
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_rejections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "subcategories_category_code_idx" ON "subcategories"("category_code");

-- CreateIndex
CREATE UNIQUE INDEX "products_upc_code_key" ON "products"("upc_code");

-- CreateIndex
CREATE INDEX "products_subcategory_code_idx" ON "products"("subcategory_code");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "import_rejections_source_file_line_number_key" ON "import_rejections"("source_file", "line_number");

-- AddForeignKey
ALTER TABLE "subcategories" ADD CONSTRAINT "subcategories_category_code_fkey" FOREIGN KEY ("category_code") REFERENCES "categories"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_subcategory_code_fkey" FOREIGN KEY ("subcategory_code") REFERENCES "subcategories"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Restricciones agregadas a mano (Prisma no puede expresar CHECK en el schema).
-- Son la última línea de defensa: la API y la carga validan lo mismo antes.
-- ---------------------------------------------------------------------------

-- UPC: exactamente 12 dígitos (texto, conserva ceros iniciales).
ALTER TABLE "products" ADD CONSTRAINT "products_upc_code_format_chk"
  CHECK ("upc_code" ~ '^[0-9]{12}$');

-- La modificación no puede ser anterior al alta.
ALTER TABLE "products" ADD CONSTRAINT "products_dates_order_chk"
  CHECK ("updated_date" >= "date_added");

-- Códigos normalizados: en mayúsculas y sin espacios en los extremos.
ALTER TABLE "categories" ADD CONSTRAINT "categories_code_format_chk"
  CHECK ("code" = upper(btrim("code")) AND "code" <> '');
ALTER TABLE "subcategories" ADD CONSTRAINT "subcategories_code_format_chk"
  CHECK ("code" = upper(btrim("code")) AND "code" <> '');

-- Emails en minúsculas, para que el UNIQUE no dependa de mayúsculas.
ALTER TABLE "users" ADD CONSTRAINT "users_email_lowercase_chk"
  CHECK ("email" = lower("email"));

-- Todo rechazo tiene al menos un motivo.
ALTER TABLE "import_rejections" ADD CONSTRAINT "import_rejections_reasons_chk"
  CHECK ("reasons" IS NOT NULL AND cardinality("reasons") > 0);
