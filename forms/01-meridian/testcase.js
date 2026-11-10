// One test case shared by every supplier onboarding payload. It validates the
// fixed four-page form, checks that every control sits inside a marked field,
// and returns the field geometry for app integration.

const pages = doc.querySelectorAll('main.page');
const firstPage = doc.querySelector('main.page');
const fieldNodes = doc.querySelectorAll('[data-field-id]');
const controls = doc.querySelectorAll('input, select, textarea');
const headers = doc.querySelectorAll('.form-header');
const footers = doc.querySelectorAll('.form-footer');
const signatureFields = doc.querySelectorAll('[data-field-type="signature"]');
const dateFields = doc.querySelectorAll('[data-field-type="date"]');
const checkboxFields = doc.querySelectorAll('[data-field-type="checkbox"]');

const pageWidth =
  firstPage && firstPage.geometry ? firstPage.geometry.width : 0;
const pageHeight =
  firstPage && firstPage.geometry ? firstPage.geometry.height : 0;
const declaredTotalPages =
  firstPage && firstPage.attributes
    ? parseInt(firstPage.attributes['data-total-pages'], 10)
    : 0;
const pageBudget =
  firstPage && firstPage.attributes
    ? parseInt(firstPage.attributes['data-page-budget'], 10)
    : 0;

function round(value, digits) {
  return Number(value.toFixed(digits));
}

function pageNumberForNode(node) {
  let current = node;
  while (current) {
    if (current.attributes && current.attributes['data-page']) {
      return parseInt(current.attributes['data-page'], 10);
    }
    current = current.parentNode;
  }
  return null;
}

function fieldAncestor(node) {
  let current = node;
  while (current) {
    if (current.attributes && current.attributes['data-field-id']) {
      return current;
    }
    current = current.parentNode;
  }
  return null;
}

function fieldMapEntry(node) {
  const geometry = node.geometry;
  const page = pageNumberForNode(node);
  const top = pageHeight - geometry.y - geometry.height;

  return {
    id: node.attributes['data-field-id'],
    type: node.attributes['data-field-type'],
    label: node.attributes['data-field-label'] || '',
    required: node.attributes['data-required'] === 'true',
    page: page,
    box: {
      x: round(geometry.x, 2),
      y: round(top, 2),
      width: round(geometry.width, 2),
      height: round(geometry.height, 2),
    },
    normalized: {
      x: round(geometry.x / pageWidth, 4),
      y: round(top / pageHeight, 4),
      width: round(geometry.width / pageWidth, 4),
      height: round(geometry.height / pageHeight, 4),
    },
  };
}

const actualTotalPages =
  Math.max(
    ...doc.nodes.flatMap((node) => node.pages || []),
    -1
  ) + 1;

const problems = [];

if (!pages.length) {
  return { success: false, reason: 'No form pages were rendered' };
}

if (actualTotalPages !== declaredTotalPages) {
  problems.push('Rendered page count does not match the form plan');
}

if (actualTotalPages > pageBudget) {
  problems.push('Form exceeds its page budget');
}

if (headers.length !== pages.length) {
  problems.push('A form page is missing its header');
}

if (footers.length !== pages.length) {
  problems.push('A form page is missing its footer');
}

if (!pageWidth || !pageHeight) {
  problems.push('Page size is unavailable');
}

if (!fieldNodes.length) {
  problems.push('No form field markers were found');
}

if (signatureFields.length !== 1) {
  problems.push('Expected one signature field');
}

if (dateFields.length !== 3) {
  problems.push('Expected three date fields');
}

if (!checkboxFields.length) {
  problems.push('No checkbox fields were found');
}

const fields = [];
const fieldIds = {};

for (let i = 0; i < fieldNodes.length; i += 1) {
  const node = fieldNodes[i];
  const id = node.attributes['data-field-id'] || String(i);

  if (fieldIds[id]) {
    problems.push('Duplicate field id: ' + id);
    break;
  }
  fieldIds[id] = true;

  if (!node.geometry) {
    problems.push('Field ' + id + ' has no geometry');
    break;
  }

  if (node.pages.length !== 1) {
    problems.push('Field ' + id + ' spans pages');
    break;
  }

  const page = pageNumberForNode(node);
  if (!page) {
    problems.push('Field ' + id + ' has no page number');
    break;
  }

  const geometry = node.geometry;
  const top = pageHeight - geometry.y - geometry.height;
  if (geometry.width <= 0 || geometry.height <= 0) {
    problems.push('Field ' + id + ' has an empty box');
    break;
  }

  if (
    geometry.x < -0.5 ||
    top < -0.5 ||
    geometry.x + geometry.width > pageWidth + 0.5 ||
    top + geometry.height > pageHeight + 0.5
  ) {
    problems.push('Field ' + id + ' is outside the page');
    break;
  }

  fields.push(fieldMapEntry(node));
}

for (let i = 0; i < controls.length; i += 1) {
  if (!fieldAncestor(controls[i])) {
    problems.push('A form control is missing its field marker');
    break;
  }
}

for (let i = 0; i < fields.length; i += 1) {
  for (let j = i + 1; j < fields.length; j += 1) {
    if (fields[i].page !== fields[j].page) continue;
    const a = fields[i].box;
    const b = fields[j].box;
    const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
    const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    if (overlapX > 1 && overlapY > 1) {
      problems.push('Fields overlap: ' + fields[i].id + ' / ' + fields[j].id);
      i = fields.length;
      break;
    }
  }
}

const signaturePage = fields.find((field) => field.type === 'signature');
if (!signaturePage || signaturePage.page !== declaredTotalPages) {
  problems.push('Signature field is not on the final page');
}

fields.sort((a, b) => {
  return a.page - b.page || a.box.y - b.box.y || a.box.x - b.box.x;
});

if (problems.length) {
  return {
    success: false,
    reason:
      problems[0] +
      '; pages=' +
      actualTotalPages +
      '; fields=' +
      fields.length,
  };
}

return {
  success: true,
  pageBudget: pageBudget,
  totalPages: actualTotalPages,
  fields: fields.length,
  requiredFields: fields.filter((field) => field.required).length,
  fieldMap: {
    coordinateSystem: 'top-left',
    pageSize: [round(pageWidth, 2), round(pageHeight, 2)],
    pageCount: actualTotalPages,
    // Compact rows keep testResults under the API's 8 KB limit:
    // [id, type, page, x, y, width, height, required]
    fields: fields.map((field) => [
      field.id,
      field.type,
      field.page,
      field.box.x,
      field.box.y,
      field.box.width,
      field.box.height,
      field.required ? 1 : 0,
    ]),
  },
};
