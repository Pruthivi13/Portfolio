import { normalizeCollectionItems } from './media';

export const DEFAULT_PROJECT_CATEGORY = 'All';

/**
 * Derive ordered unique filter categories from projects data, starting with "All".
 */
export function getProjectCategories(projectsData) {
  const projects = normalizeCollectionItems(projectsData);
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
export function filterProjects(projectsData, category) {
  const projects = normalizeCollectionItems(projectsData);
  if (!category || category === DEFAULT_PROJECT_CATEGORY) {
    return projects;
  }
  return projects.filter((project) => project?.category === category);
}
