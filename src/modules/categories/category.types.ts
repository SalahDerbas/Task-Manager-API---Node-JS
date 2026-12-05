export interface CreateCategoryInput {
  name: string;
  color?: string | undefined;
}

export interface UpdateCategoryInput {
  name?: string | undefined;
  color?: string | null | undefined;
}
