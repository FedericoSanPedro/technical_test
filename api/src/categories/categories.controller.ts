import { Controller, Get, Param } from '@nestjs/common';
import {
  CategoriesService,
  CategoryResponse,
  SubcategoryResponse,
} from './categories.service';

/** Lectura del catálogo: cualquier usuario autenticado (admin o manager). */
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  /** GET /categories → [{ code, name }] */
  @Get()
  findAll(): Promise<CategoryResponse[]> {
    return this.categories.findAll();
  }

  /** GET /categories/:categoryCode/subcategories → [{ code, name, categoryCode }] · 404 si no existe */
  @Get(':categoryCode/subcategories')
  findSubcategories(
    @Param('categoryCode') categoryCode: string,
  ): Promise<SubcategoryResponse[]> {
    return this.categories.findSubcategories(categoryCode);
  }
}
