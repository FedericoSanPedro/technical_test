import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { UserRole } from '../generated/prisma/client';
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsQuery } from './dto/list-products.query';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductResponse } from './product.mapper';
import { ProductPage, ProductsService } from './products.service';

/**
 * Productos. Lectura: cualquier usuario autenticado (admin o manager).
 * Escritura: solo admin (el manager recibe 403; lo aplica RolesGuard en la API).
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

  /** POST /products → 201 · 400 (indica el campo) · 409 UPC duplicado · 403 manager */
  @Roles(UserRole.admin)
  @Post()
  create(@Body() dto: CreateProductDto, @CurrentUser() user: AuthUser): Promise<ProductResponse> {
    return this.products.create(dto, user);
  }

  /** PATCH /products/:id → 200 · 400 · 404 · 409 · 403 manager */
  @Roles(UserRole.admin)
  @Patch(':id')
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ProductResponse> {
    return this.products.update(id, dto, user);
  }

  /** DELETE /products/:id → 204 · 404 · 403 manager */
  @Roles(UserRole.admin)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    return this.products.remove(id);
  }
}
