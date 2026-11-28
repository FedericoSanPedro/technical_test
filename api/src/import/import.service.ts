import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash } from 'bcryptjs';
import { EnvironmentVariables } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { buildCatalogIndex, CATEGORIES, SUBCATEGORIES } from './catalog';
import { analyzeCsv, RejectedRow, ValidProductRow } from './csv-row.validator';
import { ImportSummary } from './import-summary';
import { SEED_USERS } from './seed-users';

/**
 * Carga idempotente del CSV: correrla dos veces no duplica nada.
 *
 * - Categorías y subcategorías: upsert por código desde el catálogo maestro.
 * - Productos: se insertan los que no existen (por id). Los que ya existen
 *   NO se sobrescriben, para no deshacer ediciones hechas por la API.
 * - Rechazos: upsert por (archivo, línea); la tabla refleja la última carga.
 * - Usuarios: se crean si no existen; nunca se re-hashea uno existente.
 * Todo en una transacción: o se aplica la carga completa o nada.
 */
@Injectable()
export class ImportService {
  private readonly logger = new Logger(ImportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async importCsv(filePath: string): Promise<ImportSummary> {
    const sourceFile = basename(filePath);
    const analysis = analyzeCsv(readFileSync(filePath), buildCatalogIndex());

    // El hash es lento a propósito: se calcula fuera de la transacción.
    const rounds = this.config.get('BCRYPT_ROUNDS', { infer: true });
    const users = await Promise.all(
      SEED_USERS.map(async (u) => ({
        email: u.email.toLowerCase(),
        role: u.role,
        passwordHash: await hash(u.password, rounds),
      })),
    );

    return this.prisma.$transaction(
      async (tx) => {
        // --- Catálogo -------------------------------------------------------
        const existingCategories = new Set(
          (await tx.category.findMany({ select: { code: true } })).map((c) => c.code),
        );
        for (const c of CATEGORIES) {
          await tx.category.upsert({
            where: { code: c.code },
            create: c,
            update: { name: c.name },
          });
        }

        const existingSubcategories = new Set(
          (await tx.subcategory.findMany({ select: { code: true } })).map((s) => s.code),
        );
        for (const s of SUBCATEGORIES) {
          await tx.subcategory.upsert({
            where: { code: s.code },
            create: s,
            update: { name: s.name, categoryCode: s.categoryCode },
          });
        }

        // --- Productos ------------------------------------------------------
        const ids = analysis.valid.map((v) => v.id);
        const upcs = analysis.valid.map((v) => v.upcCode);
        const existingIds = new Set(
          (
            await tx.product.findMany({ where: { id: { in: ids } }, select: { id: true } })
          ).map((p) => p.id),
        );
        const upcOwner = new Map(
          (
            await tx.product.findMany({
              where: { upcCode: { in: upcs } },
              select: { id: true, upcCode: true },
            })
          ).map((p) => [p.upcCode, p.id]),
        );

        const toInsert: ValidProductRow[] = [];
        const dbRejections: RejectedRow[] = [];
        let alreadyThere = 0;

        for (const row of analysis.valid) {
          if (existingIds.has(row.id)) {
            alreadyThere++;
            continue;
          }
          const owner = upcOwner.get(row.upcCode);
          if (owner !== undefined) {
            // El UPC ya lo usa otro producto (por ejemplo, creado por la API).
            dbRejections.push({
              lineNumber: row.lineNumber,
              rawLine: row.rawLine,
              rawId: String(row.id),
              reasons: [
                `UpcCode ${row.upcCode} ya pertenece al producto id ${owner} en la base`,
              ],
            });
            continue;
          }
          toInsert.push(row);
        }

        const inserted = await tx.product.createMany({
          data: toInsert.map((r) => ({
            id: r.id,
            upcCode: r.upcCode,
            upcDescription: r.upcDescription,
            subCategoryCode: r.subCategoryCode,
            dateAdded: r.dateAdded,
            updatedDate: r.updatedDate,
            addedBy: r.addedBy,
            modifiedBy: r.modifiedBy,
          })),
          skipDuplicates: true,
        });

        // Los ids del CSV se insertaron explícitamente: la secuencia tiene que
        // seguir desde el máximo para que las altas por API no choquen.
        await tx.$executeRaw`
          SELECT setval(
            pg_get_serial_sequence('products', 'id'),
            COALESCE((SELECT MAX(id) FROM products), 0) + 1,
            false
          )`;

        // --- Rechazos -------------------------------------------------------
        const rejections = [...analysis.rejected, ...dbRejections].sort(
          (a, b) => a.lineNumber - b.lineNumber,
        );
        for (const r of rejections) {
          await tx.importRejection.upsert({
            where: {
              sourceFile_lineNumber: { sourceFile, lineNumber: r.lineNumber },
            },
            create: { sourceFile, lineNumber: r.lineNumber, rawLine: r.rawLine, reasons: r.reasons },
            update: { rawLine: r.rawLine, reasons: r.reasons },
          });
        }
        // Si el archivo cambió, se borran los rechazos de líneas que ya no fallan.
        await tx.importRejection.deleteMany({
          where: {
            sourceFile,
            lineNumber: { notIn: rejections.map((r) => r.lineNumber) },
          },
        });

        // --- Usuarios -------------------------------------------------------
        const existingUsers = new Set(
          (
            await tx.user.findMany({
              where: { email: { in: users.map((u) => u.email) } },
              select: { email: true },
            })
          ).map((u) => u.email),
        );
        const newUsers = users.filter((u) => !existingUsers.has(u.email));
        await tx.user.createMany({ data: newUsers, skipDuplicates: true });

        const summary: ImportSummary = {
          sourceFile,
          totalRows: analysis.totalRows,
          categories: {
            created: CATEGORIES.filter((c) => !existingCategories.has(c.code)).length,
            existing: CATEGORIES.filter((c) => existingCategories.has(c.code)).length,
            total: await tx.category.count(),
          },
          subcategories: {
            created: SUBCATEGORIES.filter((s) => !existingSubcategories.has(s.code)).length,
            existing: SUBCATEGORIES.filter((s) => existingSubcategories.has(s.code)).length,
            total: await tx.subcategory.count(),
          },
          products: {
            created: inserted.count,
            existing: alreadyThere,
            total: await tx.product.count(),
          },
          users: {
            created: newUsers.length,
            existing: existingUsers.size,
            total: await tx.user.count(),
          },
          rejections,
        };

        this.logger.log(
          `Carga completa: ${inserted.count} productos insertados, ${rejections.length} rechazos`,
        );
        return summary;
      },
      { timeout: 30_000 },
    );
  }
}
