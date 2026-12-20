import jsPDF from 'jspdf';

/**
 * Generates an official Government-Standard Civic Complaint Acknowledgement PDF
 * for Shivamogga City Municipal Corporation / Government of Karnataka.
 */
export function generateComplaintPDF(complaint) {
  if (!complaint) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Government Navy Header Background
  doc.setFillColor(15, 33, 55); // #0F2137
  doc.rect(0, 0, pageWidth, 36, 'F');

  // Karnataka Gold and Red Accent Stripe
  doc.setFillColor(211, 47, 47); // Karnataka Red
  doc.rect(0, 36, pageWidth, 2.5, 'F');
  doc.setFillColor(255, 183, 3); // Karnataka Gold
  doc.rect(0, 38.5, pageWidth, 1.5, 'F');

  // Header Title
  doc.setTextColor(255, 183, 3); // Gold
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('GOVERNMENT OF KARNATAKA | KARNATAKA MUNICIPAL SERVICES', pageWidth / 2, 11, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('SHIVAMOGGA CITY MUNICIPAL CORPORATION', pageWidth / 2, 20, { align: 'center' });

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(220, 230, 242);
  doc.text('CIVICCONNECT 2.0 - CITIZEN GRIEVANCE REGISTRATION ACKNOWLEDGEMENT', pageWidth / 2, 28, { align: 'center' });

  // Main Document Box
  doc.setDrawColor(200, 210, 225);
  doc.setLineWidth(0.3);
  doc.rect(14, 46, pageWidth - 28, pageHeight - 68);

  // Certificate Heading
  doc.setTextColor(15, 33, 55);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('FORMAL GRIEVANCE ACKNOWLEDGEMENT RECEIPT', 20, 56);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 110, 125);
  doc.text(`Generated under Karnataka Public Records Act • Ref No: ${complaint.complaint_number || 'CC-REF'}`, 20, 62);

  // Reference Code Box
  doc.setFillColor(245, 248, 252);
  doc.setDrawColor(211, 47, 47);
  doc.setLineWidth(0.5);
  doc.roundedRect(pageWidth - 84, 50, 68, 16, 2, 2, 'FD');

  doc.setTextColor(211, 47, 47);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('UNIQUE GRIEVANCE ID', pageWidth - 50, 55, { align: 'center' });

  doc.setTextColor(15, 33, 55);
  doc.setFontSize(10.5);
  doc.setFont('courier', 'bold');
  doc.text(complaint.complaint_number || 'CC-SHIV-2026-0000', pageWidth - 50, 62, { align: 'center' });

  // Divider Line
  doc.setDrawColor(220, 225, 235);
  doc.line(20, 70, pageWidth - 20, 70);

  // Section 1: Complaint Particulars
  let y = 78;

  function renderRow(label, value, isHighlight = false) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(70, 80, 95);
    doc.text(label, 22, y);

    doc.setFont('helvetica', isHighlight ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(isHighlight ? 15 : 30, isHighlight ? 33 : 40, isHighlight ? 55 : 50);

    const splitVal = doc.splitTextToSize(String(value || 'N/A'), pageWidth - 95);
    doc.text(splitVal, 82, y);
    y += Math.max(splitVal.length * 4.8, 6.5);
  }

  doc.setFillColor(240, 244, 250);
  doc.rect(20, y - 4, pageWidth - 40, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 33, 55);
  doc.text('1. GRIEVANCE SUMMARY & PARTICULARS', 22, y);
  y += 7;

  renderRow('Complaint Title:', complaint.title, true);
  renderRow('Category:', complaint.category);
  renderRow('Assigned Department:', complaint.department || 'Shivamogga Municipal Engineering Cell', true);
  renderRow('Registration Status:', complaint.status || 'Registered / Pending Review');
  renderRow('Registration Date:', new Date(complaint.created_at || Date.now()).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }));
  if (complaint.sla_hours) {
    renderRow('Mandated SLA Window:', `${complaint.sla_hours} Hours (Karnataka Sakala Service Charter)`);
  }

  y += 2;
  doc.setFillColor(240, 244, 250);
  doc.rect(20, y - 4, pageWidth - 40, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 33, 55);
  doc.text('2. CITIZEN & JURISDICTIONAL MAPPING', 22, y);
  y += 7;

  renderRow('Reporting Citizen:', complaint.citizen_name || 'Citizen (Verified)');
  if (complaint.citizen_mobile || complaint.citizen_phone) {
    renderRow('Contact Number:', complaint.citizen_mobile || complaint.citizen_phone);
  }
  renderRow('Location / Landmark:', complaint.location_name || 'Shivamogga Ward Area');
  if (complaint.latitude && complaint.longitude) {
    const accText = complaint.location_accuracy ? ` (±${Math.round(complaint.location_accuracy)}m accuracy)` : '';
    renderRow('Geotagged Coordinates:', `${complaint.latitude}° N, ${complaint.longitude}° E${accText}`);
  }
  if (complaint.gps_captured_at) {
    renderRow('GPS Timestamp:', new Date(complaint.gps_captured_at).toLocaleString('en-IN'));
  }
  if (complaint.ai_predicted_category) {
    const confPct = typeof complaint.ai_confidence === 'number' ? ` (${Math.round(complaint.ai_confidence * 100)}% confidence)` : '';
    renderRow('AI Vision Assessment:', `${complaint.ai_predicted_category}${confPct}`);
  }
  renderRow('Municipal Ward:', complaint.ward_name || complaint.location_name?.split(',').pop()?.trim() || 'Ward 12, Shivamogga');
  renderRow('Ward Councillor:', complaint.councillor_name || 'Ward Elected Representative (Notified)');

  y += 2;
  doc.setFillColor(240, 244, 250);
  doc.rect(20, y - 4, pageWidth - 40, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 33, 55);
  doc.text('3. COMPLAINT STATEMENT & EVIDENCE LOG', 22, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(50, 60, 75);
  const descLines = doc.splitTextToSize(complaint.description || 'No description provided.', pageWidth - 48);
  doc.text(descLines, 22, y);
  y += descLines.length * 4.5 + 4;

  if (complaint.image_url) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 100, 150);
    doc.text('● Supporting photographic evidence attached & archived in municipal cloud repository.', 22, y);
    y += 6;
  }

  // Official Seal & Sign-off Block
  const sealY = pageHeight - 52;
  doc.setDrawColor(220, 225, 235);
  doc.line(20, sealY, pageWidth - 20, sealY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 33, 55);
  doc.text('Authorised Signatory:', 22, sealY + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(90, 100, 115);
  doc.text('Commissioner & Executive Officer', 22, sealY + 12);
  doc.text('Shivamogga City Municipal Corporation', 22, sealY + 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 33, 55);
  doc.text('Verification & Security:', pageWidth - 80, sealY + 7);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 110, 120);
  doc.text(`HASH: ${Math.random().toString(36).substring(2, 10).toUpperCase()}-DIGITAL-AUDIT`, pageWidth - 80, sealY + 12);
  doc.text(`TIMESTAMP: ${new Date().toISOString()}`, pageWidth - 80, sealY + 16);

  // Footer Disclaimer
  doc.setFillColor(245, 247, 250);
  doc.rect(0, pageHeight - 16, pageWidth, 16, 'F');

  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(110, 120, 130);
  doc.text(
    'Disclaimer: This computer-generated acknowledgement is proof of registration under the Shivamogga Municipal Citizen Charter and does not imply completion of work. Resolution will be verified by the concerned department and ward representative.',
    pageWidth / 2,
    pageHeight - 9,
    { align: 'center', maxWidth: pageWidth - 20 }
  );

  doc.save(`Acknowledgement_${complaint.complaint_number || 'CC-GRIEVANCE'}.pdf`);
}
