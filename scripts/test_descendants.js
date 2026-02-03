// Copied function for testing
function getCategoryDescendants(allCategories, rootIds) {
  const descendants = new Set(rootIds.map(Number));
  let added = true;
  while (added) {
    added = false;
    for (const c of allCategories) {
      if (c.parent_id && descendants.has(c.parent_id) && !descendants.has(c.id)) {
        descendants.add(c.id);
        added = true;
      }
    }
  }
  return Array.from(descendants);
}

const allCats = [
    { id: 1, parent_id: null, name: 'Root' },
    { id: 2, parent_id: 1, name: 'Child 1' },
    { id: 3, parent_id: 1, name: 'Child 2' },
    { id: 4, parent_id: 2, name: 'Grandchild 1' },
    { id: 5, parent_id: 4, name: 'GreatGrandchild 1' },
    { id: 6, parent_id: null, name: 'Other Root' }
];

const roots = [1];
const result = getCategoryDescendants(allCats, roots);
console.log('Descendants of 1:', result);
// Expected: 1, 2, 3, 4, 5

const roots2 = [2];
const result2 = getCategoryDescendants(allCats, roots2);
console.log('Descendants of 2:', result2);
// Expected: 2, 4, 5

const roots3 = ['1']; // String input
const result3 = getCategoryDescendants(allCats, roots3);
console.log('Descendants of "1":', result3);
// Expected: 1, 2, 3, 4, 5
