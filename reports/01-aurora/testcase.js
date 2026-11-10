// One test case shared by every Aurora Grid report payload. It validates the
// fixed A4 page plan, TOC targets, chart image loading, table integrity, and
// running headers/footers, then returns a compact report map.

const pages = doc.querySelectorAll('main.page');
const firstPage = doc.querySelector('main.page');
const sectionPages = doc.querySelectorAll('[data-section-id]');
const tocEntries = doc.querySelectorAll('[data-toc-section]');
const chartFrames = doc.querySelectorAll('[data-chart-id]');
const tables = doc.querySelectorAll('[data-table-id]');
const headers = doc.querySelectorAll('.page-header');
const footers = doc.querySelectorAll('.page-footer');

const pageWidth = firstPage && firstPage.geometry ? firstPage.geometry.width : 0;
const pageHeight = firstPage && firstPage.geometry ? firstPage.geometry.height : 0;
const declaredPageCount =
  firstPage && firstPage.attributes
    ? parseInt(firstPage.attributes['data-total-pages'], 10)
    : 0;

const actualPageCount =
  Math.max(
    ...doc.nodes.flatMap((node) => node.pages || []),
    -1
  ) + 1;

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

function topFor(geometry) {
  return pageHeight - geometry.y - geometry.height;
}

const problems = [];

if (!firstPage || !firstPage.geometry) {
  return { success: false, reason: 'Report page geometry is missing' };
}

if (actualPageCount !== declaredPageCount) {
  problems.push('Rendered page count does not match the report plan');
}

if (Math.abs(pageWidth - 595.28) > 2.5 || Math.abs(pageHeight - 841.94) > 2.5) {
  problems.push('Report page is not A4');
}

if (sectionPages.length !== 8) {
  problems.push('Expected eight report sections');
}

if (tocEntries.length !== sectionPages.length) {
  problems.push('Contents does not match the report sections');
}

if (headers.length !== 9) {
  problems.push('Expected a running header on contents and every report section');
}

if (footers.length !== 10) {
  problems.push('Expected a footer on every page');
}

const sectionPageById = {};

for (let i = 0; i < sectionPages.length; i += 1) {
  const node = sectionPages[i];
  const id = node.attributes['data-section-id'];
  sectionPageById[id] = pageNumberForNode(node);
}

for (let i = 0; i < tocEntries.length; i += 1) {
  const entry = tocEntries[i];
  const id = entry.attributes['data-toc-section'];
  const page = parseInt(entry.attributes['data-toc-page'], 10);
  if (sectionPageById[id] !== page) {
    problems.push('Contents entry does not match the rendered section page');
    break;
  }
}

const chartMap = [];

if (chartFrames.length !== 4) {
  problems.push('Expected four chart figures');
}

for (let i = 0; i < chartFrames.length; i += 1) {
  const frame = chartFrames[i];
  const id = frame.attributes['data-chart-id'];
  const image = doc.querySelector('img[data-chart-image="' + id + '"]');

  if (!frame.geometry || !image || !image.geometry) {
    problems.push('Chart ' + id + ' is missing geometry');
    break;
  }

  if (frame.pages.length !== 1) {
    problems.push('Chart ' + id + ' spans pages');
    break;
  }

  if (image.is_image_loaded !== true) {
    problems.push('Chart image ' + id + ' did not load');
    break;
  }

  const frameBox = frame.geometry;
  const imageBox = image.geometry;
  if (
    imageBox.x < frameBox.x - 1 ||
    imageBox.y < frameBox.y - 1 ||
    imageBox.x + imageBox.width > frameBox.x + frameBox.width + 1 ||
    imageBox.y + imageBox.height > frameBox.y + frameBox.height + 1
  ) {
    problems.push('Chart image ' + id + ' is outside its figure');
    break;
  }

  chartMap.push({
    id: id,
    page: pageNumberForNode(frame),
    loaded: true,
    box: {
      x: round(frameBox.x, 2),
      y: round(topFor(frameBox), 2),
      width: round(frameBox.width, 2),
      height: round(frameBox.height, 2),
    },
  });
}

const tableMap = [];

for (let i = 0; i < tables.length; i += 1) {
  const table = tables[i];
  const id = table.attributes['data-table-id'];
  if (table.pages.length !== 1) {
    problems.push('Table ' + id + ' spans pages');
    break;
  }
  tableMap.push({
    id: id,
    page: pageNumberForNode(table),
  });
}

if (problems.length) {
  return {
    success: false,
    reason:
      problems[0] +
      '; pages=' +
      actualPageCount +
      '; sections=' +
      sectionPages.length +
      '; charts=' +
      chartFrames.length +
      '; tables=' +
      tables.length,
  };
}

const sectionMap = Object.keys(sectionPageById).map((id) => ({
  id: id,
  page: sectionPageById[id],
}));
sectionMap.sort((a, b) => a.page - b.page);

chartMap.sort((a, b) => a.page - b.page);

return {
  success: true,
  pageCount: actualPageCount,
  sections: sectionMap.length,
  charts: chartMap.length,
  tables: tableMap.length,
  reportMap: {
    coordinateSystem: 'top-left',
    unit: 'pt',
    pageSize: {
      width: round(pageWidth, 2),
      height: round(pageHeight, 2),
    },
    pageCount: actualPageCount,
    sections: sectionMap,
    charts: chartMap,
    tables: tableMap,
  },
};
