import { Controller, Get, Param, Query } from '@nestjs/common';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { ListProductsQuery } from './dto/list-products.query';
import { ProductResponse } from './product.mapper';
import { ProductPage, ProductsService } from './products.service';

/**
 * Productos. Lectura: cualquier usuario autenticado (admin o manager).
 * Escritura (paso siguiente): solo admin.
 */
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  /** GET /products → todos · ?page&pageSize → paginado · siempre { data, total, page, pageSize } */
  @Get()
  findAll(@Query() query: ListProductsQuery): Promise<ProductPage> {
    return this.products.findAll(query);
  }

  /** GET /products/:id → 200 · 400 id inválido · 404 inexistente */
  @Get(':id')
  findOne(@Param('id', ParseIdPipe) id: number): Promise<ProductResponse> {
    return this.products.findOne(id);
  }
}
