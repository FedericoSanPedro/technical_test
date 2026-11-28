import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  const findUnique = jest.fn();
  const findMany = jest.fn();
  const prisma = { category: { findUnique, findMany } } as unknown as PrismaService;
  const service = new CategoriesService(prisma);

  beforeEach(() => jest.resetAllMocks());

  it('normaliza el código (trim + mayúsculas) antes de buscar', async () => {
    findUnique.mockResolvedValue({ subcategories: [] });
    await service.findSubcategories(' beb ');
    expect(findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { code: 'BEB' } }));
  });

  it('devuelve las subcategorías de la categoría', async () => {
    const subs = [{ code: 'BEB-JUG', name: 'Jugos y néctares', categoryCode: 'BEB' }];
    findUnique.mockResolvedValue({ subcategories: subs });
    await expect(service.findSubcategories('BEB')).resolves.toEqual(subs);
  });

  it('categoría inexistente → 404 con mensaje claro', async () => {
    findUnique.mockResolvedValue(null);
    await expect(service.findSubcategories('xxx')).rejects.toThrow(
      new NotFoundException('La categoría XXX no existe'),
    );
  });
});
