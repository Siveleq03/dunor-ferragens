import { jsPDF } from 'jspdf';

export function drawCabecalhoDunor(doc: any, tituloPagina: string) {
  // SET DEFAULT SANS-SERIF FONT (Arial/Helvetica)
  doc.setFont('helvetica', 'normal');

  // LOGO: Caixa vermelha com "D" branco (canto superior esquerdo)
  // Let's use a 36x36 solid square to contain the size-72 letter cleanly
  const squareX = 14;
  const squareY = 10;
  const squareSize = 36;

  doc.setFillColor(211, 47, 47); // Crimson red
  doc.rect(squareX, squareY, squareSize, squareSize, 'F');

  // Draw giant centered white letter "D" with size 72
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(72);
  doc.setTextColor(255, 255, 255);
  
  const dWidth = doc.getTextWidth('D');
  const dX = squareX + (squareSize - dWidth) / 2;
  const dY = squareY + 30.5; // Visually centered vertically inside the 36mm square
  doc.text('D', dX, dY);

  // NOME DA EMPRESA E CAPTIONS on the right side of the red square
  // "DUNOR" in Crimson Bold
  doc.setTextColor(211, 47, 47);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.text('DUNOR', 54, 21);

  // "ENGENHARIA" in blue
  doc.setTextColor(30, 64, 175);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('ENGENHARIA', 54, 30);

  // "FERRAGEM EM RIBÁUÈ - Ribáuè • Nampula • Moçambique."
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.text('FERRAGEM EM RIBÁUÈ - Ribáuè • Nampula • Moçambique.', 54, 38);

  // LINHA SEPARADORA VERMELHA
  doc.setDrawColor(211, 47, 47);
  doc.setLineWidth(1.5);
  doc.line(14, 52, 196, 52);

  // TÍTULO DO DOCUMENTO (centrado)
  doc.setTextColor(30, 64, 175);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(tituloPagina.toUpperCase(), 105, 62, { align: 'center' });

  // DATA DE GERAÇÃO (canto direito)
  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  const agora = new Date().toLocaleString('pt-MZ');
  doc.text('Gerado: ' + agora, 196, 62, { align: 'right' });
}

export function drawFooterDunor(doc: any) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  const totalPaginas = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(14, 285, 196, 285);
    doc.text(
      '© 2026 DUNOR COMERCIAL SOFTWARE — Ribáuè, Nampula, Moçambique',
      14, 290
    );
    doc.text(`Pág. ${i} de ${totalPaginas}`, 196, 290, { align: 'right' });
  }
}

export const UNIFIED_TABLE_STYLES = {
  margin: { top: 74, bottom: 22 },
  headStyles: {
    fillColor: [30, 64, 175] as [number, number, number],
    textColor: [255, 255, 255] as [number, number, number],
    fontStyle: 'bold' as 'normal' | 'bold' | 'italic' | 'bolditalic',
    fontSize: 8,
    halign: 'center' as 'left' | 'center' | 'right'
  },
  alternateRowStyles: {
    fillColor: [248, 250, 252] as [number, number, number]
  },
  footStyles: {
    fillColor: [220, 38, 38] as [number, number, number],
    textColor: [255, 255, 255] as [number, number, number],
    fontStyle: 'bold' as 'normal' | 'bold' | 'italic' | 'bolditalic',
    fontSize: 9
  },
  styles: {
    fontSize: 8,
    cellPadding: 3,
    lineColor: [226, 232, 240] as [number, number, number],
    lineWidth: 0.3
  }
};
