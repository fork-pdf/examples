# Northline Express — shipping label

**Exact-size HTML-to-PDF shipping label** built with **Nunjucks** and the [ForkPDF API](https://forkpdf.com).

Part of the [ForkPDF HTML-to-PDF examples](../../README.md) · [Logistics examples](../README.md).

One Nunjucks template rendered through the **ForkPDF API** at an exact
**100 × 150 mm** page size. Each payload generates a Code 128 barcode from its
tracking number; the test case verifies barcode loading, quiet zones, page
bounds, and returns label geometry as JSON.

![Northline 100 × 150 mm shipping label PDF](output/northline-domestic-preview.png)

## Structure

```text
01-northline/
├── label.njk                    # the only Nunjucks template
├── styles.css                   # merged into the template by the API
├── data.domestic.json
├── data.international.json
├── data.multi-parcel.json
├── data.stress.json
├── testcase.js                  # size, barcode, and label geometry test
├── render.ts                    # barcode generation + typed SDK render
├── tsconfig.json
├── .env.example
├── fonts/                       # Space Grotesk + Inter
└── output/
    ├── northline-domestic.pdf
    ├── northline-domestic-label.json
    ├── northline-domestic-preview.png
    ├── northline-international.pdf
    ├── northline-international-label.json
    ├── northline-international-preview.png
    ├── northline-multi-parcel.pdf
    ├── northline-multi-parcel-label.json
    ├── northline-multi-parcel-preview.png
    ├── northline-stress.pdf
    ├── northline-stress-label.json
    └── northline-stress-preview.png
```

Only PDFs, label-map JSON, and selected previews are kept in `output/`. No
`spatial` output is requested, so no `data.pb` is created.

## Render

```bash
npm install
cp .env.example .env
# Fill in FORKPDF_API_KEY and FORKPDF_PROJECT_ID, then:
set -a && . ./.env && set +a
npm run render

# Render one payload
npm run render -- domestic

# Optional type check
npm run check
```

`render.ts` generates the barcode with `bwip-js` and injects it as a PNG data
URI. The render uses:

```ts
width: '100mm',
height: '150mm',
preferCSSPageSize: true
```

## Payloads

| Payload | Service | Route | Parcel | Tracking |
|---|---|---|---|---|
| `data.domestic.json` | EXPRESS 24 | London → Manchester | 1 of 1 | NLX 4821 9067 3314 |
| `data.international.json` | EXPRESS EU | London → Hamburg | 1 of 1 | NLX 7754 2208 1963 |
| `data.multi-parcel.json` | MULTI-PARCEL | London → Leeds | 2 of 3 | NLX 3312 8845 0076 |
| `data.stress.json` | FREIGHT 48 | London → Newcastle | 4 of 4 | NLX 9008 4471 2255 |

All four render in one attempt, on one page.

## Page size

- Target: **100 × 150 mm**
- PDF media box: **282.96 × 425.04 pt** (within 0.2 mm)
- Spatial geometry: **283.46 × 425.20 pt**

The label is intentionally monochrome and thermal-printer friendly.

## Barcode

The barcode is a Code 128 image generated from `shipment.barcodeValue`:

```ts
await bwip.toBuffer({
  bcid: 'code128',
  text: value,
  scale: 4,
  height: 10,
  backgroundcolor: 'FFFFFF',
  barcolor: '000000'
});
```

It is embedded as a data URI, so the PDF render has no external image request.
The white frame around the image is the scanner quiet zone.

## Label map

Each PDF has a JSON companion, for example
`northline-domestic-label.json`:

```json
{
  "carrier": "Northline Express",
  "tracking": "NLX 4821 9067 3314",
  "sourcePdf": "northline-domestic.pdf",
  "coordinateSystem": "top-left",
  "unit": "pt",
  "pageSize": {
    "width": 283.46,
    "height": 425.2
  },
  "pageCount": 1,
  "elements": [
    {
      "id": "barcode",
      "type": "barcode",
      "page": 1,
      "box": {
        "x": 16.5,
        "y": 56.25,
        "width": 250.47,
        "height": 74.24
      },
      "normalized": {
        "x": 0.0582,
        "y": 0.1323,
        "width": 0.8836,
        "height": 0.1746
      }
    }
  ],
  "barcode": {
    "value": "NLX482190673314",
    "loaded": true,
    "imageBox": {
      "x": 26.25,
      "y": 61.5,
      "width": 230.97,
      "height": 64.49
    },
    "quietZone": {
      "top": 5.25,
      "right": 9.75,
      "bottom": 4.5,
      "left": 9.75
    }
  }
}
```

The map includes 11 elements, including barcode, tracking, destination, postcode,
delivery instructions, sort code, sender, weight, dimensions, parcel count, and
order reference.

### Using the map

- `page` is 1-based.
- `box` uses PDF points and a top-left origin.
- `normalized` scales directly to a web preview.
- PDF libraries using bottom-left coordinates need:

```js
const pdfY = pageSize.height - element.box.y - element.box.height;
```

## Test case

The test verifies:

- exactly one page is rendered;
- the page is 100 × 150 mm within print tolerance;
- every marked element has geometry and stays inside the label;
- the barcode image loaded successfully;
- the barcode has visible quiet-zone padding on every side;
- the barcode is wide enough for reliable scanning;
- the tracking number is present.

The test does not perform optical barcode decoding. It validates the generated
barcode’s placement, load state, and quiet zone.

## Design behavior

- 100 × 150 mm label, no A4 scaling.
- Black/white thermal-friendly output.
- Wide Code 128 barcode with a white quiet-zone frame.
- Large destination postcode.
- Sort/hub block, sender block, and parcel detail grid.
- Delivery instructions anchored at the bottom of the destination block.
- Shared header/footer across all payloads.

## Fonts

Space Grotesk and Inter are bundled under the SIL Open Font License; see
`fonts/OFL-*.txt`. `render.ts` converts both WOFF2 files into data URIs before
passing the CSS to the API.

`bwip-js` is MIT licensed and is included as a runtime dependency.

## License

MIT for the example. Bundled fonts retain their OFL licenses.
