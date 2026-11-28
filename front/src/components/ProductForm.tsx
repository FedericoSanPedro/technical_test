"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { ApiError } from "@/lib/api";
import { productSchema, type ProductFormValues } from "@/lib/product-schema";
import type { Category, Subcategory } from "@/lib/types";
import { useApiGet } from "@/lib/use-api";
import { ErrorMessage } from "./StatusMessage";

const FIELDS = ["upcCode", "upcDescription", "categoryCode", "subCategoryCode"] as const;
type Field = (typeof FIELDS)[number];

interface ProductFormProps {
  defaultValues: ProductFormValues;
  submitLabel: string;
  cancelHref: string;
  /** Recibe los valores validados y los campos modificados (para el PATCH). */
  onSubmit(values: ProductFormValues, dirty: Partial<Record<Field, boolean>>): Promise<void>;
}

/** Formulario compartido de alta y edición. */
export function ProductForm({ defaultValues, submitLabel, cancelHref, onSubmit }: ProductFormProps) {
  const {
    register,
    handleSubmit,
    control,
    setError,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({ resolver: zodResolver(productSchema), defaultValues });

  // HU-E3: al cambiar la categoría, la subcategoría elegida deja de ser válida
  // (pertenece a la categoría anterior), así que se limpia. Solo corre ante un
  // cambio del usuario, no con los valores iniciales de la edición.
  const categoryField = register("categoryCode", {
    onChange: () => {
      setValue("subCategoryCode", "", { shouldDirty: true });
      clearErrors("subCategoryCode");
    },
  });

  // Los selects son controlados: las opciones llegan después que el valor
  // inicial (edición), y así React lo vuelve a seleccionar cuando aparecen.
  const categoryCode = useWatch({ control, name: "categoryCode" });
  const subCategoryCode = useWatch({ control, name: "subCategoryCode" });
  const categories = useApiGet<Category[]>("/categories");
  // La lista de subcategorías depende de la categoría elegida.
  const subcategories = useApiGet<Subcategory[]>(
    categoryCode ? `/categories/${encodeURIComponent(categoryCode)}/subcategories` : null,
  );

  async function submit(values: ProductFormValues) {
    // La subcategoría tiene que pertenecer a la categoría elegida.
    if (!subcategories.data?.some((s) => s.code === values.subCategoryCode)) {
      setError("subCategoryCode", {
        message: "Elegí una subcategoría de la categoría seleccionada",
      });
      return;
    }
    try {
      await onSubmit(values, dirtyFields);
    } catch (error) {
      showApiError(error);
    }
  }

  /** Lleva los errores de la API (400 por campo, 409 por UPC) a su campo. */
  function showApiError(error: unknown) {
    if (!(error instanceof ApiError)) {
      setError("root", { message: "Error inesperado" });
      return;
    }
    let assigned = false;
    for (const e of error.errors) {
      if ((FIELDS as readonly string[]).includes(e.field)) {
        setError(e.field as Field, { message: e.message });
        assigned = true;
      }
    }
    if (!assigned) setError("root", { message: error.message });
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex max-w-xl flex-col gap-5">
      <TextField
        label="Código UPC *"
        hint="12 dígitos. Se guarda como texto, así se conservan los ceros iniciales."
        error={errors.upcCode?.message}
        inputProps={{ ...register("upcCode"), inputMode: "numeric", autoComplete: "off", maxLength: 12, className: "font-mono" }}
      />

      <TextField
        label="Descripción"
        error={errors.upcDescription?.message}
        inputProps={{ ...register("upcDescription"), maxLength: 255 }}
      />

      <SelectField label="Categoría *" error={errors.categoryCode?.message ?? categories.error?.message}>
        <select
          {...categoryField}
          value={categoryCode}
          disabled={categories.loading}
          className={selectClass}
        >
          <option value="">{categories.loading ? "Cargando…" : "Elegí una categoría"}</option>
          {categories.data?.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.code})
            </option>
          ))}
        </select>
      </SelectField>

      <SelectField
        label="Subcategoría *"
        error={errors.subCategoryCode?.message ?? subcategories.error?.message}
      >
        <select
          {...register("subCategoryCode")}
          value={subCategoryCode}
          disabled={!categoryCode || subcategories.loading}
          className={selectClass}
        >
          <option value="">
            {!categoryCode
              ? "Primero elegí una categoría"
              : subcategories.loading
                ? "Cargando…"
                : "Elegí una subcategoría"}
          </option>
          {subcategories.data?.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name} ({s.code})
            </option>
          ))}
        </select>
      </SelectField>

      {errors.root?.message && (
        <ErrorMessage error={new ApiError(0, errors.root.message)} />
      )}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {isSubmitting ? "Guardando…" : submitLabel}
        </button>
        <Link href={cancelHref} className="rounded-md border border-zinc-300 px-4 py-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
          Cancelar
        </Link>
      </div>
    </form>
  );
}

const inputClass =
  "w-full rounded-md border px-3 py-2 dark:bg-zinc-900 aria-[invalid=true]:border-red-500 border-zinc-300 dark:border-zinc-700";
const selectClass = `${inputClass} disabled:opacity-60`;

function TextField({
  label,
  hint,
  error,
  inputProps,
}: {
  label: string;
  hint?: string;
  error?: string;
  inputProps: React.InputHTMLAttributes<HTMLInputElement> & { name: string };
}) {
  const id = `field-${inputProps.name}`;
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={id} className="font-medium">{label}</label>
      <input
        id={id}
        {...inputProps}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${inputClass} ${inputProps.className ?? ""}`}
      />
      {hint && !error && <p className="text-xs text-zinc-500">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

function SelectField({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {error && <span className="text-xs text-red-600 dark:text-red-400">{error}</span>}
    </label>
  );
}
