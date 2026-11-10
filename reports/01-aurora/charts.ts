export const CHART_COLORS = {
  forest: '#1f4d3f',
  forestLight: '#6f8f82',
  copper: '#b46b3f',
  sand: '#d8c6a3',
  line: '#e5dfd4',
  paper: '#ffffff',
};

function svgShell(content: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 260" role="img">${content}</svg>`;
}

export function barChart(values: number[], color = CHART_COLORS.forest): string {
  const width = 640;
  const height = 260;
  const left = 28;
  const right = 24;
  const top = 28;
  const bottom = 38;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const max = Math.max(...values) * 1.14 || 1;
  const gap = plotWidth / values.length;
  const barWidth = gap * 0.56;
  const baseline = top + plotHeight;

  const grid = [0.25, 0.5, 0.75, 1]
    .map((fraction) => {
      const y = top + plotHeight * (1 - fraction);
      return `<line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" stroke="${CHART_COLORS.line}" stroke-width="1"/>`;
    })
    .join('');

  const bars = values
    .map((value, index) => {
      const barHeight = (value / max) * plotHeight;
      const x = left + gap * index + (gap - barWidth) / 2;
      const y = baseline - barHeight;
      return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${barHeight.toFixed(2)}" fill="${index === values.length - 1 ? CHART_COLORS.copper : color}"/>`;
    })
    .join('');

  return svgShell(
    `<rect width="${width}" height="${height}" fill="${CHART_COLORS.paper}"/>` +
      grid +
      bars +
      `<line x1="${left}" y1="${baseline}" x2="${width - right}" y2="${baseline}" stroke="${CHART_COLORS.forest}" stroke-width="1.5"/>`
  );
}

export function lineChart(values: number[], color = CHART_COLORS.forest): string {
  const width = 640;
  const height = 260;
  const left = 28;
  const right = 24;
  const top = 28;
  const bottom = 38;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min || 1;
  const paddedMin = min - spread * 0.18;
  const paddedMax = max + spread * 0.18;
  const range = paddedMax - paddedMin;
  const baseline = top + plotHeight;

  const points = values.map((value, index) => {
    const x = left + (plotWidth * index) / Math.max(values.length - 1, 1);
    const y = top + plotHeight - ((value - paddedMin) / range) * plotHeight;
    return { x, y };
  });

  const grid = [0.25, 0.5, 0.75, 1]
    .map((fraction) => {
      const y = top + plotHeight * (1 - fraction);
      return `<line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" stroke="${CHART_COLORS.line}" stroke-width="1"/>`;
    })
    .join('');

  const line = points
    .map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`)
    .join(' ');

  const area = `${left},${baseline} ${line} ${width - right},${baseline}`;

  const dots = points
    .map(
      (point) =>
        `<circle cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="4.2" fill="${CHART_COLORS.paper}" stroke="${color}" stroke-width="2.4"/>`
    )
    .join('');

  return svgShell(
    `<rect width="${width}" height="${height}" fill="${CHART_COLORS.paper}"/>` +
      grid +
      `<polygon points="${area}" fill="${CHART_COLORS.sand}" opacity="0.5"/>` +
      `<polyline points="${line}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
      dots +
      `<line x1="${left}" y1="${baseline}" x2="${width - right}" y2="${baseline}" stroke="${CHART_COLORS.forest}" stroke-width="1.5"/>`
  );
}

export function donutChart(values: number[], colors: string[]): string {
  const width = 640;
  const height = 260;
  const cx = 320;
  const cy = 130;
  const radius = 84;
  const strokeWidth = 38;
  const circumference = 2 * Math.PI * radius;
  const total = values.reduce((sum, value) => sum + value, 0) || 1;
  let offset = 0;

  const segments = values
    .map((value, index) => {
      const length = (value / total) * circumference;
      const dash = `${length} ${circumference - length}`;
      const segment =
        `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${colors[index % colors.length]}" stroke-width="${strokeWidth}" ` +
        `stroke-dasharray="${dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"/>`;
      offset += length;
      return segment;
    })
    .join('');

  return svgShell(
    `<rect width="${width}" height="${height}" fill="${CHART_COLORS.paper}"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${CHART_COLORS.line}" stroke-width="${strokeWidth}"/>` +
      segments +
      `<circle cx="${cx}" cy="${cy}" r="55" fill="${CHART_COLORS.paper}"/>`
  );
}

export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}
