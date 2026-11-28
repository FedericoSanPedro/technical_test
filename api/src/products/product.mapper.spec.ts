import { ProductWithRelations, toProductResponse } from './product.mapper';

describe('toProductResponse', () => {
  const product: ProductWithRelations = {
    id: 102,
    upcCode: '010433218194',
    upcDescription: 'Agua Mineral 1.5L',
    subCategoryCode: 'BEB-AGU',
    dateAdded: new Date('2026-03-10T15:20:00.000Z'),
    updatedDate: new Date('2026-04-02T18:45:00.500Z'),
    addedBy: 'mrivera',
    modifiedBy: 'mrivera',
    subcategory: {
      code: 'BEB-AGU',
      categoryCode: 'BEB',
      name: 'Aguas',
      category: { code: 'BEB', name: 'Bebidas' },
    },
  };

  it('arma la respuesta pública con categoría vía subcategoría y fechas ISO sin ms', () => {
    expect(toProductResponse(product)).toEqual({
      id: 102,
      upcDescription: 'Agua Mineral 1.5L',
      upcCode: '010433218194',
      categoryCode: 'BEB',
      categoryName: 'Bebidas',
      subCategoryCode: 'BEB-AGU',
      subCategoryName: 'Aguas',
      dateAdded: '2026-03-10T15:20:00Z',
      updatedDate: '2026-04-02T18:45:00Z',
      addedBy: 'mrivera',
      modifiedBy: 'mrivera',
    });
  });
});
