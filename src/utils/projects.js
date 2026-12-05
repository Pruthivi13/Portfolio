export const DEFAULT_PROJECT_CATEGORY = 'All';

/**
 * Derive ordered unique filter categories from projects data, starting with "All".
 */
export function getProjectCategories(projects) {
  if (!Array.isArray(projects)) return [DEFAULT_PROJECT_CATEGORY];
  const categories = [];
  for (const project of projects) {
    if (project?.category && !categories.includes(project.category)) {
      categories.push(project.category);
    }
  }
  return [DEFAULT_PROJECT_CATEGORY, ...categories];
}

/**
 * Filter projects by selected category.
 */
export function filterProjects(projects, category) {
  if (!Array.isArray(projects)) return [];
  if (!category || category === DEFAULT_PROJECT_CATEGORY) {
    return projects;
  }
  return projects.filter((project) => project?.category === category);
}
