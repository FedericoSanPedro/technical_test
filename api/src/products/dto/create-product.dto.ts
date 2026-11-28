import {
  CategoryCodeField,
  SubCategoryCodeField,
  UpcCodeField,
  UpcDescriptionField,
} from './product-fields';

/**
 * Alta de producto. No incluye dateAdded, updatedDate, addedBy ni modifiedBy:
 * los asigna el servidor a partir del usuario autenticado. Si el cliente los
 * manda, el ValidationPipe (forbidNonWhitelisted) responde 400.
 */
export class CreateProductDto {
  @UpcCodeField()
  upcCode: string;

  @UpcDescriptionField()
  upcDescription?: string | null;

  @CategoryCodeField()
  categoryCode: string;

  @SubCategoryCodeField()
  subCategoryCode: string;
}
