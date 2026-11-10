// One test case shared by every payload. The template owns pagination and
// carry-forward values, so this checks the rendered layout, not fixture counts.

const page = doc.querySelector('.page');
const pageBudget =
  page && page.attributes && page.attributes['data-page-budget']
    ? parseInt(page.attributes['data-page-budget'], 10)
    : 1;
const pageSizes =
  page && page.attributes && page.attributes['data-page-sizes']
    ? page.attributes['data-page-sizes'].split(',').map(Number)
    : [];
const measurePass =
  page && page.attributes && page.attributes['data-measure-pass']
    ? parseInt(page.attributes['data-measure-pass'], 10)
    : 0;
const rows = doc.querySelectorAll('tbody tr.sov-row');
const carried = doc.querySelectorAll('[data-role="carried-forward"]');
const brought = doc.querySelectorAll('[data-role="brought-forward"]');
const totals = doc.querySelector('[data-testid="totals"]');
const approval = doc.querySelector('[data-testid="approval"]');
const footers = doc.querySelectorAll('.footer');
const footer = footers[footers.length - 1];
const lastRow = rows[rows.length - 1];

function sameSizes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

let measureError = '';

function measurePageSizes() {
  measureError = '';
  const pageNodes = doc.querySelectorAll('main.page');
  const itemsSections = doc.querySelectorAll('section.items');
  const fullHeader = doc.querySelector('.invoice-header');
  const continuationHeader = doc.querySelector('.continuation-header');
  const pageIntro = doc.querySelector('.page-intro');

  if (
    !pageNodes.length ||
    !itemsSections.length ||
    !fullHeader ||
    !continuationHeader ||
    !pageIntro ||
    !totals ||
    !approval
  ) {
    measureError = 'missing measure anchors';
    return null;
  }

  const lastPageNode = pageNodes[pageNodes.length - 1];
  const lastPageNumber = parseInt(lastPageNode.attributes['data-page'], 10);
  const lastItems = itemsSections[itemsSections.length - 1];

  function pageNumberForRow(row) {
    let node = row;
    while (node) {
      if (node.attributes && node.attributes['data-page']) {
        return parseInt(node.attributes['data-page'], 10);
      }
      node = node.parentNode;
    }
    return null;
  }

  const lastRows = rows.filter(
    (row) => pageNumberForRow(row) === lastPageNumber
  );

  if (
    !lastRows.length ||
    !lastRows[0].geometry ||
    !lastItems.geometry ||
    !totals.geometry ||
    !approval.geometry ||
    !fullHeader.geometry ||
    !continuationHeader.geometry ||
    !pageIntro.geometry
  ) {
    measureError = 'missing last page geometry';
    return null;
  }

  const lastFirstTop = lastRows[0].geometry.y + lastRows[0].geometry.height;
  const availableMiddle = lastFirstTop - lastItems.geometry.y;
  const summaryHeight = totals.geometry.height + approval.geometry.height;
  const availableLast = availableMiddle - summaryHeight;

  const broughtHeight =
    brought[0] && brought[0].geometry ? brought[0].geometry.height : 0;
  const carryHeight =
    carried[0] && carried[0].geometry ? carried[0].geometry.height : 0;
  const headerDelta =
    fullHeader.geometry.height - continuationHeader.geometry.height;
  const introHeight = pageIntro.geometry.height;

  const availableFirst =
    availableMiddle + broughtHeight - headerDelta - introHeight;
  // Print tolerance in PDF points for rounded row heights and borders.
  const SAFETY_POINTS = 8;

  const rowHeights = [];
  for (let i = 0; i < rows.length; i += 1) {
    if (!rows[i].geometry || !rows[i].geometry.height) {
      measureError = 'missing row geometry';
      return null;
    }
    rowHeights.push(rows[i].geometry.height);
  }

  let firstCapacity = availableFirst - carryHeight - SAFETY_POINTS;
  const middleCapacity = availableMiddle - carryHeight - SAFETY_POINTS;
  const lastCapacity = availableLast - SAFETY_POINTS;
  const singleCapacity = availableLast - headerDelta - introHeight - SAFETY_POINTS;

  // If page 1 did not overflow, measure its body area directly instead of
  // deriving it from a continuation page. This avoids under-estimating the
  // first-page capacity when the last page is only lightly filled.
  const firstPageNode = pageNodes[0];
  const firstItems = itemsSections[0];
  const firstPageRow = rows.find((row) => pageNumberForRow(row) === 1);
  if (
    firstPageNode &&
    firstPageNode.pages.length === 1 &&
    firstPageRow &&
    firstPageRow.geometry &&
    firstItems &&
    firstItems.geometry
  ) {
    // This page already fits, so its capacity is exact. SAFETY_POINTS is only
    // used for capacities derived from a different page.
    const firstRowTop =
      firstPageRow.geometry.y + firstPageRow.geometry.height;
    firstCapacity =
      firstRowTop - firstItems.geometry.y - carryHeight;
  }

  function capacitiesFor(pageCount) {
    const capacities = [];
    for (let p = 0; p < pageCount; p += 1) {
      if (pageCount === 1) {
        capacities.push(singleCapacity);
      } else if (p === 0) {
        capacities.push(firstCapacity);
      } else if (p === pageCount - 1) {
        capacities.push(lastCapacity);
      } else {
        capacities.push(middleCapacity);
      }
    }
    return capacities;
  }

  function greedySplit(pageCount) {
    const capacities = capacitiesFor(pageCount);

    function solve(rowIndex, pageIndex) {
      if (pageIndex === pageCount) {
        return rowIndex === rowHeights.length ? [] : null;
      }

      const remainingPages = pageCount - pageIndex;
      const maxCount = rowHeights.length - rowIndex - (remainingPages - 1);
      const candidates = [];
      let used = 0;

      for (let count = 1; count <= maxCount; count += 1) {
        used += rowHeights[rowIndex + count - 1];
        if (used > capacities[pageIndex]) break;
        candidates.push(count);
      }

      for (let i = candidates.length - 1; i >= 0; i -= 1) {
        const count = candidates[i];
        const rest = solve(rowIndex + count, pageIndex + 1);
        if (rest) return [count].concat(rest);
      }

      return null;
    }

    return solve(0, 0);
  }

  for (let pageCount = 1; pageCount <= rowHeights.length; pageCount += 1) {
    const greedy = greedySplit(pageCount);
    if (greedy) return greedy;
  }

  measureError = 'no split found';
  return null;
}

if (!rows.length || !lastRow || !totals || !approval || !footer) {
  return { success: false, reason: 'Missing invoice layout anchors' };
}

const problems = [];

if (carried.length !== brought.length) {
  problems.push('Carried/brought row count mismatch');
}

for (let i = 0; i < carried.length; i += 1) {
  if (carried[i].pages[0] + 1 !== brought[i].pages[0]) {
    problems.push('Carry row did not continue on the next page');
    break;
  }
}

const totalPages = Math.max(...doc.nodes.flatMap((node) => node.pages || []), -1) + 1;
const lastPage = lastRow.pages[lastRow.pages.length - 1];
const overBudget = totalPages > pageBudget;
const separated =
  totals.pages[0] !== lastPage ||
  approval.pages[0] !== lastPage ||
  footer.pages[footer.pages.length - 1] !== lastPage;
const broken = problems.length > 0 || overBudget || separated;

// Multi-page renders always get a measurement pass; a single-page render that
// fits is already the best layout. No font or spacing reduction is applied.
const continuationHeader = doc.querySelector('.continuation-header');
const shouldMeasure = broken || (totalPages > 1 && measurePass === 0);

if (shouldMeasure) {
  // A single-page seed that overflows never renders a continuation header.
  // Force a two-page probe so the next pass can expose and measure it.
  if (!continuationHeader && rows.length > 1 && measurePass === 0) {
    const half = Math.ceil(rows.length / 2);
    return {
      reason: 'Forcing a continuation page for measurement',
      patch: {
        pageSizes: [half, rows.length - half],
        measurePass: measurePass + 1
      }
    };
  }

  if (measurePass < 2) {
    const measured = measurePageSizes();
    if (measured && !sameSizes(measured, pageSizes)) {
      const addsPage = measured.length > totalPages;

      // If the current render fits, do not add a page just because the
      // conservative solver could not fit the same content. Rebalance within
      // the existing page count instead.
      if (broken || !addsPage) {
        return {
          reason:
            measurePass === 0
              ? broken
                ? 'Content overflowed; applying measured page split'
                : 'Applying measured occupancy split'
              : 'Measured split still overflowed; applying revised page split',
          patch: { pageSizes: measured, measurePass: measurePass + 1 }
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
          : overBudget
            ? 'Invoice still exceeds its page budget after measured retry'
            : 'Summary still broken after measured retry') +
      '; pageSizes=' +
      pageSizes.join(',') +
      '; totalPages=' +
      totalPages +
      '; measurePass=' +
      measurePass
  };
}

return {
  success: true,
  pageBudget: pageBudget,
  pageSizes: pageSizes,
  totalPages: totalPages,
  lineItems: rows.length,
  carriedRows: carried.length,
  broughtRows: brought.length
};
