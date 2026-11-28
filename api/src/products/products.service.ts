import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_PAGE_SIZE, ListProductsQuery } from './dto/list-products.query';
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
    if (!product) {
      throw new NotFoundException(`Producto con id ${id} no encontrado`);
    }
    return toProductResponse(product);
  }
}
