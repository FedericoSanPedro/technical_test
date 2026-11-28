import {
  CategoryCodeField,
  SubCategoryCodeField,
  UpcCodeField,
  UpcDescriptionField,
} from './product-fields';

/**
 * Edición parcial. Cada campo puede omitirse, pero si viene se valida igual que
 * en el alta (los obligatorios no aceptan null ni vacío). Los campos de
 * auditoría tampoco se aceptan acá.
 */
export class UpdateProductDto {
  @UpcCodeField(true)
  upcCode?: string;

  @UpcDescriptionField()
  upcDescription?: string | null;

  @CategoryCodeField(true)
  categoryCode?: string;

  @SubCategoryCodeField(true)
  subCategoryCode?: string;
}
