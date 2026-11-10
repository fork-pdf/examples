// One test case shared by every Northline label payload. It validates the exact
// 100 × 150 mm page, barcode loading and quiet zone, and returns label geometry
// for downstream print or overlay integrations.

const label = doc.querySelector('.label');
const elements = doc.querySelectorAll('[data-label-id]');
const barcodeImage = doc.querySelector('img.barcode');
const barcodeFrame = doc.querySelector('[data-label-id="barcode"]');
const tracking = doc.querySelector('[data-label-id="tracking"]');

const actualPages =
  Math.max(
    ...doc.nodes.flatMap((node) => node.pages || []),
    -1
  ) + 1;

const pageWidth = label && label.geometry ? label.geometry.width : 0;
const pageHeight = label && label.geometry ? label.geometry.height : 0;

const expectedWidth = 283.46;
const expectedHeight = 425.2;
const tolerance = 2.5;

function round(value, digits) {
  return Number(value.toFixed(digits));
}

function topFor(geometry) {
  return pageHeight - geometry.y - geometry.height;
}

function mapElement(node) {
  const geometry = node.geometry;
  const top = topFor(geometry);
  return {
    id: node.attributes['data-label-id'],
    type: node.attributes['data-label-type'] || 'element',
    page: 1,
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

const problems = [];

if (!label || !label.geometry) {
  return { success: false, reason: 'Label geometry is missing' };
}

if (actualPages !== 1) {
  problems.push('Label must render on exactly one page');
}

if (
  Math.abs(pageWidth - expectedWidth) > tolerance ||
  Math.abs(pageHeight - expectedHeight) > tolerance
) {
  problems.push(
    'Page size is not 100 x 150 mm (' +
      round(pageWidth, 2) +
      ' x ' +
      round(pageHeight, 2) +
      ' pt)'
  );
}

if (!elements.length) {
  problems.push('No label elements were marked');
}

for (let i = 0; i < elements.length; i += 1) {
  const node = elements[i];
  const id = node.attributes['data-label-id'] || String(i);
  if (!node.geometry) {
    problems.push('Label element ' + id + ' has no geometry');
    break;
  }
  if (node.pages.length !== 1) {
    problems.push('Label element ' + id + ' spans pages');
    break;
  }
  const g = node.geometry;
  const top = topFor(g);
  if (
    g.width <= 0 ||
    g.height <= 0 ||
    g.x < -0.5 ||
    top < -0.5 ||
    g.x + g.width > pageWidth + 0.5 ||
    top + g.height > pageHeight + 0.5
  ) {
    problems.push('Label element ' + id + ' is outside the page');
    break;
  }
}

if (!barcodeImage || !barcodeImage.geometry) {
  problems.push('Barcode image is missing');
} else if (barcodeImage.is_image_loaded !== true) {
  problems.push('Barcode image did not load');
}

let quietZone = null;

if (barcodeFrame && barcodeFrame.geometry && barcodeImage && barcodeImage.geometry) {
  const frame = barcodeFrame.geometry;
  const image = barcodeImage.geometry;
  quietZone = {
    top: round(frame.y + frame.height - (image.y + image.height), 2),
    right: round(frame.x + frame.width - (image.x + image.width), 2),
    bottom: round(image.y - frame.y, 2),
    left: round(image.x - frame.x, 2),
  };

  if (
    quietZone.top < 2.5 ||
    quietZone.right < 2.5 ||
    quietZone.bottom < 2.5 ||
    quietZone.left < 2.5
  ) {
    problems.push('Barcode quiet zone is too small');
  }

  if (image.width < 180) {
    problems.push('Barcode is too narrow for scanner reliability');
  }
}

if (!tracking || !tracking.innerText || tracking.innerText.indexOf('NLX') === -1) {
  problems.push('Tracking number is missing from the label');
}

if (problems.length) {
  return {
    success: false,
    reason: problems[0],
  };
}

const labelElements = elements.map(mapElement);

return {
  success: true,
  pages: actualPages,
  elements: labelElements.length,
  barcodeLoaded: barcodeImage.is_image_loaded === true,
  quietZone: quietZone,
  labelMap: {
    coordinateSystem: 'top-left',
    unit: 'pt',
    pageSize: {
      width: round(pageWidth, 2),
      height: round(pageHeight, 2),
    },
    pageCount: actualPages,
    elements: labelElements,
    barcode: {
      value: barcodeImage.attributes['data-barcode-value'] || '',
      loaded: barcodeImage.is_image_loaded === true,
      imageBox: {
        x: round(barcodeImage.geometry.x, 2),
        y: round(topFor(barcodeImage.geometry), 2),
        width: round(barcodeImage.geometry.width, 2),
        height: round(barcodeImage.geometry.height, 2),
      },
      quietZone: quietZone,
    },
  },
};
