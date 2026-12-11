import type { AnalysisResult } from '../analysis/types';
import { buildDisplay, type ViewState } from './viewModel';

export function toText(r: AnalysisResult, s: ViewState, title: string): string {
  const d = buildDisplay(r, s);
  const lines: string[] = [title, `Tone: ${d.keyName} | Tempo: ${d.bpmText} | Nhịp: ${d.meter}`];
  if (s.capo !== null) {
    const real = s.showSounding ? ' (đang ghi hợp âm thật)' : '';
    lines.push(`Capo ${s.capo} · bấm thế ${d.shapeKeySymbol}${real}`);
  }
  for (const sec of d.sections) {
    lines.push('', `[${sec.label}]`);
    for (let i = 0; i < sec.bars.length; i += 4) {
      const row = sec.bars.slice(i, i + 4).map(b => b.labels.map(l => `[${l}]`).join(' '));
      lines.push(`| ${row.join(' | ')} |`);
    }
  }
  return lines.join('\n') + '\n';
}
