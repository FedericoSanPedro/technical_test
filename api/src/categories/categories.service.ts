import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CategoryResponse {
  code: string;
  name: string;
}

export interface SubcategoryResponse {
  code: string;
  name: string;
  categoryCode: string;
}

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<CategoryResponse[]> {
    return this.prisma.category.findMany({
      select: { code: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  /** Subcategorías de una categoría. El código se normaliza igual que en la carga. */
  async findSubcategories(categoryCode: string): Promise<SubcategoryResponse[]> {
    const code = categoryCode.trim().toUpperCase();
    const category = await this.prisma.category.findUnique({
      where: { code },
      select: {
        subcategories: {
          select: { code: true, name: true, categoryCode: true },
          orderBy: { name: 'asc' },
        },
      },
    });
    if (!category) {
      throw new NotFoundException(`La categoría ${code} no existe`);
    }
    return category.subcategories;
  }
}
