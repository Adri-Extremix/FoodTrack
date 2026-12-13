import type { CategoryOption } from "./formatters";

interface CategoryOptionsProps {
  categories: CategoryOption[];
  showCounts?: boolean;
  includeParentOption?: boolean;
}

export function CategoryOptions({
  categories,
  showCounts = false,
  includeParentOption = false,
}: CategoryOptionsProps) {
  const byId = new Map<number, CategoryOption>();
  for (const cat of categories) {
    byId.set(cat.id, cat);
  }

  const childrenByParent = new Map<number, CategoryOption[]>();
  const topLevel: CategoryOption[] = [];

  for (const cat of categories) {
    if (cat.parentId !== null && byId.has(cat.parentId)) {
      const list = childrenByParent.get(cat.parentId) ?? [];
      list.push(cat);
      childrenByParent.set(cat.parentId, list);
    } else {
      topLevel.push(cat);
    }
  }

  const standalone: CategoryOption[] = [];
  const grouped: Array<{ parent: CategoryOption; children: CategoryOption[] }> =
    [];

  for (const cat of topLevel) {
    const children = childrenByParent.get(cat.id);
    if (children && children.length > 0) {
      grouped.push({ parent: cat, children });
    } else {
      standalone.push(cat);
    }
  }

  return (
    <>
      {grouped.map(({ parent, children }) => {
        const subtreeCount =
          parent.productCount +
          children.reduce((sum, child) => sum + child.productCount, 0);

        return (
          <optgroup key={parent.id} label={parent.name}>
            {includeParentOption && (
              <option value={parent.id}>
                Todo en {parent.name}
                {showCounts ? ` (${subtreeCount})` : ""}
              </option>
            )}
            {children.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name}
                {showCounts ? ` (${child.productCount})` : ""}
              </option>
            ))}
          </optgroup>
        );
      })}

      {standalone.length > 0 &&
        (grouped.length > 0 ? (
          <optgroup label="Otras categorías">
            {standalone.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
                {showCounts ? ` (${cat.productCount})` : ""}
              </option>
            ))}
          </optgroup>
        ) : (
          standalone.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
              {showCounts ? ` (${cat.productCount})` : ""}
            </option>
          ))
        ))}
    </>
  );
}
