// Per-school, per-role login/admission number sequence (e.g. GVS01-TEA-0001).
// Must be called inside a transaction (`tx`) to avoid races.
export async function nextSequence(tx, schoolId, roleKey, prefix) {
  const seq = await tx.idSequence.upsert({
    where: { schoolId_roleKey: { schoolId, roleKey } },
    update: { lastNumber: { increment: 1 } },
    create: { schoolId, roleKey, lastNumber: 1, prefix },
  });
  const number = String(seq.lastNumber).padStart(4, '0');
  const usedPrefix = seq.prefix ?? prefix;
  return { number, code: `${usedPrefix}-${number}` };
}
