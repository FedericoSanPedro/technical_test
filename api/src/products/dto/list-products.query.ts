import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/**
 * GET /products            → todos los productos (lo que pide el enunciado).
 * GET /products?page&pageSize → paginado, opcional, por si el catálogo crece.
 * Si viene solo `page`, pageSize vale 20; si viene solo `pageSize`, page vale 1.
 */
export class ListProductsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page debe ser un entero' })
  @Min(1, { message: 'page debe ser mayor o igual a 1' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'pageSize debe ser un entero' })
  @Min(1, { message: 'pageSize debe ser mayor o igual a 1' })
  @Max(MAX_PAGE_SIZE, { message: `pageSize no puede superar ${MAX_PAGE_SIZE}` })
  pageSize?: number;
}
