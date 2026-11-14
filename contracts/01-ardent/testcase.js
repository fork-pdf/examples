// One test case shared by every contract payload. The template owns the cover,
// contents, body page plan, signature page, schedules, and page numbering.
// This test measures prose blocks, patches only the body page plan, and can
// return signature/date/initials geometry when the field-map mode is enabled.

// Build one index instead of re-scanning every node for each selector. This is
// the difference between a 500-block contract fitting the test-script budget
// and timing out.
const index = {
  pages: [],
  bodyPages: [],
  bodyNodes: [],
  blocks: [],
  headings: [],
  totals: [],
  schedules: [],
  signatureBodies: [],
  scheduleBodies: [],
  tocEntries: [],
  initials: [],
  footers: [],
  fieldNodes: []
};

for (let i = 0; i < doc.nodes.length; i += 1) {
  const node = doc.nodes[i];
  const attrs = node.attributes || {};
  const className = attrs.class ? String(attrs.class) : '';
  const classes = className ? className.split(/\s+/) : [];

  if (node.tag_name === 'main' && classes.indexOf('page') !== -1) {
    index.pages.push(node);
  }
  if (node.tag_name === 'main' && classes.indexOf('page--body') !== -1) {
    index.bodyPages.push(node);
  }
  if (classes.indexOf('contract-body') !== -1) {
    index.bodyNodes.push(node);
  }
  if (attrs['data-block'] !== undefined) {
    index.blocks.push(node);
  }
  if (attrs['data-block-kind'] === 'heading') {
    index.headings.push(node);
  }
  if (attrs['data-testid'] === 'signature') {
    index.totals.push(node);
  }
  if (node.tag_name === 'main' && classes.indexOf('page--schedule') !== -1) {
    index.schedules.push(node);
  }
  if (classes.indexOf('signature-body') !== -1) {
    index.signatureBodies.push(node);
  }
  if (classes.indexOf('schedule-body') !== -1) {
    index.scheduleBodies.push(node);
  }
  if (attrs['data-toc-entry'] !== undefined) {
    index.tocEntries.push(node);
  }
  if (attrs['data-testid'] === 'initials') {
    index.initials.push(node);
  }
  if (classes.indexOf('page-footer') !== -1) {
    index.footers.push(node);
  }
  if (attrs['data-field-id'] !== undefined) {
    index.fieldNodes.push(node);
  }
}

const firstPageNode = index.pages[0];
const firstBodyPage = index.bodyPages[0];
const bodyPages = index.bodyPages;
const bodyNodes = index.bodyNodes;
const blocks = index.blocks;
const headings = index.headings;
const totals = index.totals[0];
const schedules = index.schedules;
const signatureBody = index.signatureBodies[0];
const scheduleBodies = index.scheduleBodies;
const tocEntries = index.tocEntries;
const initials = index.initials;
const footers = index.footers;
const fieldNodes = index.fieldNodes;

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
const probePass =
  firstBodyPage && firstBodyPage.attributes
    ? parseInt(firstBodyPage.attributes['data-probe-pass'], 10)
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

  // Measure the body area from a body section that fits on one physical page.
  // The page wrapper can span a page boundary even when its body does not, so
  // use the .contract-body node itself for the capacity measurement.
  let fitBody = null;
  for (let i = 0; i < bodyNodes.length; i += 1) {
    if (bodyNodes[i].pages && bodyNodes[i].pages.length === 1) {
      fitBody = bodyNodes[i];
      break;
    }
  }

  if (!fitBody) {
    measureError = 'no fitting body page';
    return null;
  }

  const fitPageNumber = pageNumberForNode(fitBody);
  const fitBlock = blocks.find(
    (block) => pageNumberForNode(block) === fitPageNumber
  );

  if (
    !fitBody ||
    !fitBody.geometry ||
    !fitBlock ||
    !fitBlock.geometry ||
    !fitBlock.geometry.height
  ) {
    measureError = 'missing fitting body geometry';
    return null;
  }

  // Spatial geometry uses a bottom-left origin, so the top edge of a node is
  // y + height. The body section includes its top padding; remove that offset
  // so block heights can be packed directly into the available body area.
  const bodyTop = fitBody.geometry.y + fitBody.geometry.height;
  const firstBlockTop = fitBlock.geometry.y + fitBlock.geometry.height;
  const paddingTop = Math.max(0, bodyTop - firstBlockTop);
  const capacity = fitBody.geometry.height - paddingTop;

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

  // Keep every heading with its first following block. The unit is atomic, so
  // a page can never end on an orphaned clause heading.
  const units = [];
  for (let i = 0; i < blocks.length; i += 1) {
    if (isHeading(i)) {
      if (i + 1 >= blocks.length || isHeading(i + 1)) {
        measureError = 'heading has no following block';
        return null;
      }
      units.push({ height: blockHeights[i] + blockHeights[i + 1], blocks: 2 });
      i += 1;
    } else {
      units.push({ height: blockHeights[i], blocks: 1 });
    }
  }

  if (units.some((unit) => unit.height > capacity)) {
    measureError = 'a block is taller than the body page';
    return null;
  }

  function splitUnitPages(pageCount) {
    const totalUnits = units.length;
    const sizes = new Array(pageCount).fill(0);

    if (pageCount === 1) {
      let used = 0;
      for (let i = 0; i < totalUnits; i += 1) {
        used += units[i].height;
      }
      if (used > capacity) return null;
      sizes[0] = totalUnits;
      return sizes;
    }

    // minIndex[r] is the earliest unit that fits in the last r pages.
    const minIndex = new Array(pageCount).fill(totalUnits);
    let index = totalUnits;
    for (let r = 1; r <= pageCount; r += 1) {
      let used = 0;
      const start = index;
      while (index > 0) {
        const next = used + units[index - 1].height;
        if (next > capacity) break;
        used = next;
        index -= 1;
      }
      if (index === start) return null;
      minIndex[r] = index;
    }

    // Fill forward. Earlier pages get as many units as possible while still
    // leaving a suffix that fits in the remaining pages.
    let current = 0;
    for (let p = 0; p < pageCount - 1; p += 1) {
      const remainingPages = pageCount - 1 - p;
      let used = 0;
      let count = 0;
      while (current + count < totalUnits - remainingPages) {
        const next = used + units[current + count].height;
        if (next > capacity) break;
        used = next;
        count += 1;
      }
      if (count === 0 || current + count < minIndex[remainingPages]) {
        return null;
      }
      sizes[p] = count;
      current += count;
    }

    const lastCount = totalUnits - current;
    if (lastCount <= 0) return null;
    let used = 0;
    for (let i = current; i < totalUnits; i += 1) {
      used += units[i].height;
    }
    if (used > capacity) return null;
    sizes[pageCount - 1] = lastCount;
    return sizes;
  }

  for (let pageCount = 1; pageCount <= units.length; pageCount += 1) {
    const measuredSizes = splitUnitPages(pageCount);
    if (!measuredSizes) continue;
    const unitSizes = measuredSizes;

    const blockSizes = [];
    let unitIndex = 0;
    for (let p = 0; p < unitSizes.length; p += 1) {
      let blocksOnPage = 0;
      for (let k = 0; k < unitSizes[p]; k += 1) {
        blocksOnPage += units[unitIndex].blocks;
        unitIndex += 1;
      }
      blockSizes.push(blocksOnPage);
    }
    return blockSizes;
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

const overBudget = pageBudget > 0 && actualTotalPages > pageBudget;
const broken = problems.length > 0 || overBudget;

// A single-page body that overflows has no second body page to measure. Make
// one probe render, then calculate every body page in one patch.
if (
  broken &&
  bodyPages.length === 1 &&
  blocks.length > 1 &&
  measurePass === 0 &&
  probePass === 0
) {
  return {
    reason: 'Forcing a second body page for one measurement',
    patch: {
      pageSizes: [1, blocks.length - 1],
      probePass: 1,
    },
  };
}

// A single body page that already fits needs no patch.
if (
  !broken &&
  bodyPages.length === 1 &&
  measurePass === 0 &&
  probePass === 0
) {
  return {
    success: true,
    pageBudget: pageBudget > 0 ? pageBudget : actualTotalPages,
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
}

if ((measurePass === 0 && probePass === 0) || probePass === 1) {
  const measured = measurePageSizes();

  if (!measured) {
    return {
      success: false,
      reason:
        'Measured pagination failed: ' +
        measureError +
        '; pageSizes=' +
        pageSizes.join(',') +
        '; bodyPages=' +
        bodyPages.length +
        '; measurePass=' +
        measurePass +
        '; probePass=' +
        probePass,
    };
  }

  if (!sameSizes(measured, pageSizes)) {
    return {
      reason:
        probePass === 1
          ? 'Applied final body plan after probe'
          : 'Calculated all body page sizes in one measurement',
      patch: {
        pageSizes: measured,
        measurePass: 1,
        probePass: 0,
      },
    };
  }
}

if (broken) {
  return {
    success: false,
    reason:
      (measureError
        ? 'Measured pagination failed: ' + measureError
        : problems.length
          ? problems[0] + ' after measured patch'
          : 'Contract still exceeds its page budget after measured patch') +
      '; pageSizes=' +
      pageSizes.join(',') +
      '; bodyPages=' +
      bodyPages.length +
      '; measurePass=' +
      measurePass +
      '; probePass=' +
      probePass,
  };
}

return {
  success: true,
  pageBudget: pageBudget > 0 ? pageBudget : actualTotalPages,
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
