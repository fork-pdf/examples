// One test case shared by every contract payload. The template owns the cover,
// contents, body page plan, signature page, schedules, and page numbering.
// This test measures prose blocks, patches only the body page plan, and can
// return signature/date/initials geometry when the field-map mode is enabled.

const firstPageNode = doc.querySelector('main.page');
const firstBodyPage = doc.querySelector('.page--body');
const bodyPages = doc.querySelectorAll('.page--body');
const bodyNodes = doc.querySelectorAll('.contract-body');
const blocks = doc.querySelectorAll('[data-block]');
const headings = doc.querySelectorAll('[data-block-kind="heading"]');
const totals = doc.querySelector('[data-testid="signature"]');
const schedules = doc.querySelectorAll('main.page--schedule');
const signatureBody = doc.querySelector('.signature-body');
const scheduleBodies = doc.querySelectorAll('.schedule-body');
const tocEntries = doc.querySelectorAll('[data-toc-entry]');
const initials = doc.querySelectorAll('[data-testid="initials"]');
const footers = doc.querySelectorAll('.page-footer');
const fieldNodes = doc.querySelectorAll('[data-field-id]');

const pageWidth =
  firstPageNode && firstPageNode.geometry
    ? firstPageNode.geometry.width
    : doc.pageWidth || 0;
const pageHeight =
  firstPageNode && firstPageNode.geometry
    ? firstPageNode.geometry.height
    : doc.pageHeight || 0;
const fieldMapMode =
  firstPageNode &&
  firstPageNode.attributes &&
  firstPageNode.attributes['data-field-map'] === 'true';

const pageSizes =
  firstBodyPage && firstBodyPage.attributes
    ? firstBodyPage.attributes['data-page-sizes'].split(',').map(Number)
    : [];
const measurePass =
  firstBodyPage && firstBodyPage.attributes
    ? parseInt(firstBodyPage.attributes['data-measure-pass'], 10)
    : 0;
const pageBudget =
  firstPageNode && firstPageNode.attributes
    ? parseInt(firstPageNode.attributes['data-page-budget'], 10)
    : 0;
const declaredTotalPages =
  firstPageNode && firstPageNode.attributes
    ? parseInt(firstPageNode.attributes['data-total-pages'], 10)
    : 0;

function sameSizes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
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

function round(value, digits) {
  return Number(value.toFixed(digits));
}

function fieldMapEntry(node) {
  const geometry = node.geometry;
  const page = pageNumberForNode(node);
  const top = pageHeight - geometry.y - geometry.height;

  return {
    id: node.attributes['data-field-id'],
    type: node.attributes['data-field-type'],
    signer: node.attributes['data-signer'],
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

function bodyNodeForBlock(node) {
  let current = node;
  while (current) {
    if (
      current.attributes &&
      current.attributes['data-testid'] &&
      current.attributes['data-testid'].indexOf('body-') === 0
    ) {
      return current;
    }
    current = current.parentNode;
  }
  return null;
}

let measureError = '';

function measurePageSizes() {
  measureError = '';

  if (!blocks.length || !bodyNodes.length) {
    measureError = 'missing body blocks';
    return null;
  }

  const firstBody = bodyNodes[0];
  const firstBlock = blocks[0];

  if (
    !firstBody.geometry ||
    !firstBlock.geometry ||
    !firstBlock.geometry.height
  ) {
    measureError = 'missing body geometry';
    return null;
  }

  // Spatial geometry uses a bottom-left origin, so the top edge of a node is
  // y + height. The body section includes its top padding; remove that offset
  // so block heights can be packed directly into the available body area.
  const bodyTop = firstBody.geometry.y + firstBody.geometry.height;
  const firstBlockTop = firstBlock.geometry.y + firstBlock.geometry.height;
  const paddingTop = Math.max(0, bodyTop - firstBlockTop);
  const capacity = firstBody.geometry.height - paddingTop;

  if (capacity <= 0) {
    measureError = 'invalid body capacity';
    return null;
  }

  const blockHeights = [];
  for (let i = 0; i < blocks.length; i += 1) {
    if (!blocks[i].geometry || !blocks[i].geometry.height) {
      measureError = 'missing block geometry';
      return null;
    }
    blockHeights.push(blocks[i].geometry.height);
  }

  function isHeading(index) {
    return (
      blocks[index] &&
      blocks[index].attributes &&
      blocks[index].attributes['data-block-kind'] === 'heading'
    );
  }

  function greedySplit(pageCount) {
    function solve(blockIndex, pageIndex) {
      if (pageIndex === pageCount) {
        return blockIndex === blockHeights.length ? [] : null;
      }

      const remainingPages = pageCount - pageIndex;
      const maxCount = blockHeights.length - blockIndex - (remainingPages - 1);
      const candidates = [];
      let used = 0;

      for (let count = 1; count <= maxCount; count += 1) {
        used += blockHeights[blockIndex + count - 1];
        if (used > capacity) break;
        // A page may not end with a clause heading. Keep the heading with at
        // least the first following block.
        if (isHeading(blockIndex + count - 1)) continue;
        candidates.push(count);
      }

      for (let i = candidates.length - 1; i >= 0; i -= 1) {
        const count = candidates[i];
        const rest = solve(blockIndex + count, pageIndex + 1);
        if (rest) return [count].concat(rest);
      }

      return null;
    }

    return solve(0, 0);
  }

  if (blockHeights.some((height) => height > capacity)) {
    measureError = 'a block is taller than the body page';
    return null;
  }

  for (let pageCount = 1; pageCount <= blockHeights.length; pageCount += 1) {
    const greedy = greedySplit(pageCount);
    if (greedy) return greedy;
  }

  measureError = 'no block split found';
  return null;
}

const problems = [];

const actualTotalPages =
  Math.max(
    ...doc.nodes.flatMap((node) => node.pages || []),
    -1
  ) + 1;

let fieldMap = null;

if (fieldMapMode) {
  if (!pageWidth || !pageHeight) {
    problems.push('Page size is unavailable for the field map');
  }

  if (!fieldNodes.length) {
    problems.push('No signature field markers were found');
  }

  const fields = [];
  for (let i = 0; i < fieldNodes.length; i += 1) {
    const node = fieldNodes[i];
    const id = node.attributes['data-field-id'] || String(i);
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

    const g = node.geometry;
    const top = pageHeight - g.y - g.height;
    if (g.width <= 0 || g.height <= 0) {
      problems.push('Field ' + id + ' has an empty box');
      break;
    }

    if (
      g.x < -0.5 ||
      top < -0.5 ||
      g.x + g.width > pageWidth + 0.5 ||
      top + g.height > pageHeight + 0.5
    ) {
      problems.push('Field ' + id + ' is outside the page');
      break;
    }

    fields.push(fieldMapEntry(node));
  }

  const signatureFields = fields.filter((field) => field.type === 'signature');
  const dateFields = fields.filter((field) => field.type === 'date');
  const initialsFields = fields.filter((field) => field.type === 'initials');
  const signaturePage = 3 + bodyPages.length;

  if (signatureFields.length !== 2) {
    problems.push('Expected two signature fields');
  }
  if (dateFields.length !== 2) {
    problems.push('Expected two date fields');
  }
  if (signatureFields.some((field) => field.page !== signaturePage)) {
    problems.push('Signature fields are not on the execution page');
  }
  if (dateFields.some((field) => field.page !== signaturePage)) {
    problems.push('Date fields are not on the execution page');
  }
  if (initialsFields.length !== initials.length * 2) {
    problems.push('Initials fields do not match the initials footers');
  }

  fields.sort((a, b) => {
    return a.page - b.page || a.box.y - b.box.y || a.box.x - b.box.x;
  });

  fieldMap = {
    coordinateSystem: 'top-left',
    pageSize: {
      width: round(pageWidth, 2),
      height: round(pageHeight, 2),
      unit: 'pt',
    },
    pageCount: actualTotalPages,
    fields: fields,
  };
}

if (actualTotalPages !== declaredTotalPages) {
  problems.push('Rendered page count does not match the template plan');
}

if (bodyPages.length !== pageSizes.length) {
  problems.push('Body page count does not match pageSizes');
}

const pageSizeSum = pageSizes.reduce((total, size) => total + size, 0);
if (pageSizeSum !== blocks.length) {
  problems.push('pageSizes does not account for every block');
}

for (let i = 0; i < blocks.length; i += 1) {
  const block = blocks[i];
  if (!block.geometry) {
    problems.push('Block ' + (block.attributes['data-block-id'] || i) + ' has no geometry');
    break;
  }

  if (block.pages.length !== 1) {
    problems.push('Block ' + (block.attributes['data-block-id'] || i) + ' spans pages');
    break;
  }

  const body = bodyNodeForBlock(block);
  if (!body || !body.geometry) {
    problems.push('Block ' + (block.attributes['data-block-id'] || i) + ' has no body anchor');
    break;
  }

  if (block.geometry.y < body.geometry.y - 1.5) {
    problems.push('Block ' + (block.attributes['data-block-id'] || i) + ' overflows its body page');
    break;
  }
}

for (let i = 0; i < headings.length; i += 1) {
  const heading = headings[i];
  const nextBlock = blocks[blocks.indexOf(heading) + 1];
  if (
    !nextBlock ||
    pageNumberForNode(nextBlock) !== pageNumberForNode(heading)
  ) {
    problems.push('A clause heading is separated from its first paragraph');
    break;
  }
}

if (
  !totals ||
  !signatureBody ||
  signatureBody.pages.length !== 1
) {
  problems.push('Signature page is missing or split');
} else {
  const signaturePage = 3 + bodyPages.length;
  if (parseInt(totals.attributes['data-page'], 10) !== signaturePage) {
    problems.push('Signature page is not immediately after the body');
  }
}

for (let i = 0; i < schedules.length; i += 1) {
  const schedule = schedules[i];
  if (
    !scheduleBodies[i] ||
    scheduleBodies[i].pages.length !== 1
  ) {
    problems.push('A schedule spans more than one page');
    break;
  }
  if (
    parseInt(schedule.attributes['data-page'], 10) !==
    4 + bodyPages.length + i
  ) {
    problems.push('Schedules are not in sequence after the signature page');
    break;
  }
}

for (let i = 0; i < tocEntries.length; i += 1) {
  const entry = tocEntries[i];
  const section = entry.attributes['data-toc-section'];
  const tocPage = parseInt(entry.attributes['data-toc-page'], 10);
  let heading = null;
  for (let h = 0; h < headings.length; h += 1) {
    if (headings[h].attributes['data-section'] === section) {
      heading = headings[h];
      break;
    }
  }
  if (!heading || pageNumberForNode(heading) !== tocPage) {
    problems.push('Contents entry does not match the rendered clause page');
    break;
  }
}

if (initials.length < bodyPages.length) {
  problems.push('A body page is missing initials');
}

const overBudget = actualTotalPages > pageBudget;
const broken = problems.length > 0 || overBudget;

// Multi-page bodies always get one measurement pass. A single-page body that
// fits is already the best layout. No font or spacing reduction is applied.
const shouldMeasure = broken || (bodyPages.length > 1 && measurePass === 0);

if (shouldMeasure) {
  // A single-page seed that overflows never exposes a second body page.
  // Force a two-page probe so the next pass can measure the body capacity.
  if (bodyPages.length === 1 && blocks.length > 1 && measurePass === 0) {
    const half = Math.ceil(blocks.length / 2);
    return {
      reason: 'Forcing a second body page for measurement',
      patch: {
        pageSizes: [half, blocks.length - half],
        measurePass: measurePass + 1,
      },
    };
  }

  if (measurePass < 2) {
    const measured = measurePageSizes();
    if (measured && !sameSizes(measured, pageSizes)) {
      const addsPage = measured.length > bodyPages.length;

      // If the current render fits, do not add a page just because the
      // conservative solver cannot fit the same content. Rebalance within the
      // existing page count instead.
      if (broken || !addsPage) {
        return {
          reason:
            measurePass === 0
              ? broken
                ? 'Content overflowed; applying measured block split'
                : 'Applying measured occupancy split'
              : 'Measured split still overflowed; applying revised block split',
          patch: { pageSizes: measured, measurePass: measurePass + 1 },
        };
      }
    }
  }
}

if (broken) {
  return {
    success: false,
    reason:
      (measureError
        ? 'Measured pagination failed: ' + measureError
        : problems.length
          ? problems[0] + ' after measured retry'
          : 'Contract still exceeds its page budget after measured retry') +
      '; pageSizes=' +
      pageSizes.join(',') +
      '; bodyPages=' +
      bodyPages.length +
      '; measurePass=' +
      measurePass,
  };
}

return {
  success: true,
  pageBudget: pageBudget,
  pageSizes: pageSizes,
  totalPages: actualTotalPages,
  bodyPages: bodyPages.length,
  blocks: blocks.length,
  schedulePages: schedules.length,
  tocEntries: tocEntries.length,
  initialsPages: initials.length,
  footers: footers.length,
  ...(fieldMap ? { fieldMap: fieldMap } : {}),
};
