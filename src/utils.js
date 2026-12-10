export function fmtDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function fmtINR(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN')}`;
}

export function todayInput() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysInput(dateStr, days) {
  const d = new Date(dateStr || todayInput());
  d.setDate(d.getDate() + Number(days));
  return d.toISOString().slice(0, 10);
}

export function addMonthsInput(dateStr, months) {
  const d = new Date(dateStr || todayInput());
  d.setMonth(d.getMonth() + Number(months));
  return d.toISOString().slice(0, 10);
}

export function fmtHour(h) {
  const hr = ((Number(h) % 24) + 24) % 24;
  if (hr === 0) return '12 AM';
  if (hr === 12) return '12 PM';
  return hr < 12 ? `${hr} AM` : `${hr - 12} PM`;
}

export function slotLabel(s) {
  if (Number(s.duration_hours) >= 24) return '24 hrs (Full Day)';
  return `${fmtHour(s.start_hour)} – ${fmtHour(Number(s.start_hour) + Number(s.duration_hours))} (${s.duration_hours}h)`;
}

export function freeStarts(hours, duration) {
  const dur = Number(duration);
  if (dur >= 24) return hours.every((h) => !h) ? [0] : [];
  const res = [];
  for (let start = 0; start < 24; start++) {
    let ok = true;
    for (let i = 0; i < dur; i++) {
      if (hours[(start + i) % 24]) {
        ok = false;
        break;
      }
    }
    if (ok) res.push(start);
  }
  return res;
}

export function calculateLateFine(student, library) {
  if (!student?.expiry_date || student.is_demo) return 0;
  const fineAmt = Number(library?.late_fee_amount || 0);
  if (fineAmt <= 0) return 0;
  const grace = Number(library?.late_fee_grace_days ?? 5);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const exp = new Date(student.expiry_date);
  const expDay = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate());
  const overdueDays = Math.round((today - expDay) / (24 * 60 * 60 * 1000));
  return overdueDays > grace ? fineAmt : 0;
}

export function applyOffer(baseTotal, offer) {
  if (!offer) return { total: baseTotal, discount: 0 };
  if (offer.type === 'percent') {
    const discount = Math.round((baseTotal * Number(offer.value || 0)) / 100);
    return { total: Math.max(0, baseTotal - discount), discount };
  }
  if (offer.type === 'flat') {
    const discount = Math.min(baseTotal, Number(offer.value || 0));
    return { total: Math.max(0, baseTotal - discount), discount };
  }
  if (offer.type === 'fixed') {
    const fixed = Number(offer.value || 0);
    return { total: fixed, discount: Math.max(0, baseTotal - fixed) };
  }
  return { total: baseTotal, discount: 0 };
}

export function waStatusLink(student, library, payment = null) {
  const clean = String(student?.phone || student?.student_phone || '').replace(/\D/g, '').slice(-10);
  const name = student?.name || student?.student_name || 'Student';
  const seatText =
    student?.seat_type === 'non_reserved'
      ? 'Non-Reserved'
      : `Seat #${student?.seat_number || '-'}`;
  const fine = calculateLateFine(student, library);

  const text = payment
    ? [
        `*${library?.name || 'ReadFlix'}* — Payment Receipt`,
        payment.receipt_no ? `Receipt: *${payment.receipt_no}*` : null,
        `Name: *${name}* (${seatText})`,
        `Paid: *${fmtINR(payment.amount)}* (${payment.payment_mode})`,
        payment.join_date ? `Join: ${fmtDate(payment.join_date)}` : null,
        payment.expiry_date ? `Valid Till: *${fmtDate(payment.expiry_date)}*` : null,
      ]
        .filter(Boolean)
        .join('\n')
    : [
        `Namaste *${name}*,`,
        `*${library?.name || 'ReadFlix'}* — Membership Status:`,
        `Allocation: ${seatText}`,
        `Valid Till: *${fmtDate(student?.expiry_date)}*`,
        fine > 0 ? `Late Fee Applicable: *₹${fine}*` : null,
        library?.upi_id ? `UPI ID: *${library.upi_id}*` : null,
      ]
        .filter(Boolean)
        .join('\n');

  return `https://wa.me/91${clean}?text=${encodeURIComponent(text)}`;
}

export function spaceLabels(businessType) {
  if (businessType === 'hostel') {
    return { org: 'Hostel', unit: 'Bed', units: 'Beds', hall: 'Rooms & Beds', member: 'Resident', members: 'Residents' };
  }
  if (businessType === 'coaching') {
    return { org: 'Coaching', unit: 'Batch Seat', units: 'Batch Seats', hall: 'Classrooms', member: 'Student', members: 'Students' };
  }
  return { org: 'Library', unit: 'Seat', units: 'Seats', hall: 'Reading Hall', member: 'Student', members: 'Students' };
}
