import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { fieldErrorPayload } from '../common/errors/api-error';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { DEFAULT_PAGE_SIZE, ListProductsQuery } from './dto/list-products.query';
import { UpdateProductDto } from './dto/update-product.dto';
import { PRODUCT_INCLUDE, ProductResponse, toProductResponse } from './product.mapper';

export interface ProductPage {
  data: ProductResponse[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Sin parámetros devuelve TODOS los productos ("lista todos los productos",
   * HU-02). Con page y/o pageSize pagina. La respuesta tiene siempre la misma
   * forma; sin paginar, page = 1 y pageSize = total.
   */
  async findAll(query: ListProductsQuery): Promise<ProductPage> {
    const paginate = query.page !== undefined || query.pageSize !== undefined;
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;

    // count y datos en la misma transacción: el total corresponde a los datos.
    const [total, products] = await this.prisma.$transaction([
      this.prisma.product.count(),
      this.prisma.product.findMany({
        include: PRODUCT_INCLUDE,
        orderBy: { id: 'asc' },
        ...(paginate ? { skip: (page - 1) * pageSize, take: pageSize } : {}),
      }),
    ]);

    return {
      data: products.map(toProductResponse),
      total,
      page: paginate ? page : 1,
      pageSize: paginate ? pageSize : total,
    };
  }

  async findOne(id: number): Promise<ProductResponse> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: PRODUCT_INCLUDE,
    });
    if (!product) throw notFound(id);
    return toProductResponse(product);
  }

  /**
   * Alta. Las fechas y los usuarios de auditoría los asigna el servidor a partir
   * del usuario autenticado; el cliente no puede enviarlos.
   */
  async create(dto: CreateProductDto, user: AuthUser): Promise<ProductResponse> {
    await this.assertSubcategoryBelongs(dto.categoryCode, dto.subCategoryCode);
    await this.assertUpcAvailable(dto.upcCode);

    const now = nowWithoutMs();
    const product = await this.prisma.product.create({
      data: {
        upcCode: dto.upcCode,
        upcDescription: dto.upcDescription ?? null,
        subCategoryCode: dto.subCategoryCode,
        dateAdded: now,
        updatedDate: now,
        addedBy: user.email,
        modifiedBy: user.email,
      },
      include: PRODUCT_INCLUDE,
    });
    return toProductResponse(product);
  }

  /** Edición parcial. Actualiza updatedDate y modifiedBy; nunca dateAdded ni addedBy. */
  async update(id: number, dto: UpdateProductDto, user: AuthUser): Promise<ProductResponse> {
    const changes = Object.entries(dto).filter(([, v]) => v !== undefined);
    if (changes.length === 0) {
      throw new BadRequestException('Hay que enviar al menos un campo para modificar');
    }

    const current = await this.prisma.product.findUnique({
      where: { id },
      include: { subcategory: true },
    });
    if (!current) throw notFound(id);

    if (dto.categoryCode !== undefined || dto.subCategoryCode !== undefined) {
      const currentCategory = current.subcategory.categoryCode;
      if (
        dto.categoryCode !== undefined &&
        dto.subCategoryCode === undefined &&
        dto.categoryCode !== currentCategory
      ) {
        throw badRequest(
          'subCategoryCode',
          'Al cambiar la categoría hay que indicar también la subcategoría',
        );
      }
      await this.assertSubcategoryBelongs(
        dto.categoryCode ?? currentCategory,
        dto.subCategoryCode ?? current.subCategoryCode,
      );
    }

    if (dto.upcCode !== undefined) {
      await this.assertUpcAvailable(dto.upcCode, id);
    }

    const product = await this.prisma.product.update({
      where: { id },
      data: {
        ...(dto.upcCode !== undefined && { upcCode: dto.upcCode }),
        ...(dto.upcDescription !== undefined && { upcDescription: dto.upcDescription }),
        ...(dto.subCategoryCode !== undefined && { subCategoryCode: dto.subCategoryCode }),
        updatedDate: nowWithoutMs(),
        modifiedBy: user.email,
      },
      include: PRODUCT_INCLUDE,
    });
    return toProductResponse(product);
  }

  async remove(id: number): Promise<void> {
    // deleteMany no falla si no existe: así se distingue el 404 sin una consulta extra.
    const { count } = await this.prisma.product.deleteMany({ where: { id } });
    if (count === 0) throw notFound(id);
  }

  /** La subcategoría tiene que existir y pertenecer a la categoría indicada. */
  private async assertSubcategoryBelongs(
    categoryCode: string,
    subCategoryCode: string,
  ): Promise<void> {
    const [category, subcategory] = await Promise.all([
      this.prisma.category.findUnique({ where: { code: categoryCode } }),
      this.prisma.subcategory.findUnique({ where: { code: subCategoryCode } }),
    ]);
    if (!category) {
      throw badRequest('categoryCode', `La categoría ${categoryCode} no existe`);
    }
    if (!subcategory) {
      throw badRequest('subCategoryCode', `La subcategoría ${subCategoryCode} no existe`);
    }
    if (subcategory.categoryCode !== categoryCode) {
      throw badRequest(
        'subCategoryCode',
        `La subcategoría ${subCategoryCode} pertenece a la categoría ${subcategory.categoryCode}, no a ${categoryCode}`,
      );
    }
  }

  /**
   * UPC único en todo el catálogo. Este chequeo da un mensaje claro; la garantía
   * real es el UNIQUE de la base (si dos altas compiten, el filtro global
   * convierte el error en 409).
   */
  private async assertUpcAvailable(upcCode: string, exceptId?: number): Promise<void> {
    const owner = await this.prisma.product.findUnique({
      where: { upcCode },
      select: { id: true },
    });
    if (owner && owner.id !== exceptId) {
      throw new ConflictException(
        fieldErrorPayload('El UPC ya está registrado', [
          {
            field: 'upcCode',
            message: `Ya existe un producto con el UPC ${upcCode} (id ${owner.id})`,
          },
        ]),
      );
    }
  }
}

function notFound(id: number): NotFoundException {
  return new NotFoundException(`Producto con id ${id} no encontrado`);
}

function badRequest(field: string, message: string): BadRequestException {
  return new BadRequestException(fieldErrorPayload('Datos inválidos', [{ field, message }]));
}

/** La base guarda segundos (timestamptz(0)): se descartan los ms para no redondear. */
function nowWithoutMs(): Date {
  const now = new Date();
  now.setMilliseconds(0);
  return now;
}
