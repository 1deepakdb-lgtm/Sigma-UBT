import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstituteOrAdmin, requireInstituteAdmin } from '@/lib/rbac';
import { reduceStockInternal } from './products/route';
import { calculateCollectionsLedger, getKathmanduDateStr } from '@/lib/collectionsLedgerEngine';

export const dynamic = 'force-dynamic';

let isMigrationChecked = false;
async function ensureBillingColumns() {
  if (isMigrationChecked) return;
  const queries = [
    `ALTER TABLE BillRecord ADD COLUMN nextPaymentDate TEXT;`,
    `ALTER TABLE BillRecord ADD COLUMN nextPaymentDays INTEGER;`,
    `ALTER TABLE BillRecord ADD COLUMN admittedDate TEXT;`,
    `ALTER TABLE BillRecord ADD COLUMN classTime TEXT;`,
    `ALTER TABLE BillRecord ADD COLUMN parentName TEXT;`,
    `ALTER TABLE BillRecord ADD COLUMN billingSection TEXT;`
  ];
  for (const q of queries) {
    try {
      await prisma.$executeRawUnsafe(q);
    } catch (e) {
      // Column already exists or schema busy
    }
  }
  isMigrationChecked = true;
}

function computeNextDate(baseDateStr, days) {
  if (!days || isNaN(days) || Number(days) <= 0) return null;
  try {
    const d = new Date(baseDateStr || new Date().toISOString().split('T')[0]);
    d.setDate(d.getDate() + Number(days));
    return d.toISOString().split('T')[0];
  } catch (e) {
    return null;
  }
}

export async function GET(req) {
  try {
    await ensureBillingColumns();
    const { session, errorResponse } = await requireInstituteOrAdmin(req);
    if (errorResponse) return errorResponse;

    const { searchParams: __sp } = new URL(req.url);
    const instIdQuery = __sp.get('instId');
    const instituteId = (session.role === 'admin' && instIdQuery) ? instIdQuery : (session.instituteId || 'default-institute');
    const { searchParams } = new URL(req.url);
    const billNumber = searchParams.get('billNumber');
    const phone = searchParams.get('phone');
    const search = searchParams.get('search');

    // 1. Search by WhatsApp / Phone Number or Bill Number
    if (phone || billNumber || search) {
      const query = (phone || billNumber || search || '').trim();
      const bill = await prisma.billRecord.findFirst({
        where: {
          instituteId,
          OR: [
            { contactNumber: { contains: query } },
            { billNumber: { equals: query } },
            { studentName: { contains: query } }
          ]
        },
        orderBy: { createdAt: 'desc' }
      });

      if (!bill) {
        return NextResponse.json({ error: 'Bill not found for query: ' + query }, { status: 404 });
      }

      return NextResponse.json({ bill });
    }

    // 2. Fetch billing profile and all bills for this institute
    let profile = await prisma.billingProfile.findUnique({
      where: { instituteId }
    });

    if (!profile) {
      const inst = await prisma.institute.findUnique({ where: { id: instituteId } });
      profile = await prisma.billingProfile.create({
        data: {
          instituteId,
          companyName: inst?.name || 'EXAMJK EDUCATION KOREAN BHASA CENTER',
          companyAddress: 'Samakhushi Chowk, Kathmandu',
          contactNumber: '9768444902, 9806100148',
          email: 'examjkedu@gmail.com',
          panVatNumber: '616838513',
          logoUrl: inst?.logoUrl || '/examjk-logo.png',
          stampUrl: '',
          editCount: 0,
          isLocked: false
        }
      });
    }

    const bills = await prisma.billRecord.findMany({
      where: { instituteId },
      orderBy: { createdAt: 'desc' }
    });

    const formattedBills = bills.map(b => {
      let method = b.parentBillNumber || 'Cash';
      try {
        if (b.paymentsJson) {
          const parsed = JSON.parse(b.paymentsJson);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const last = parsed[parsed.length - 1];
            if (last && last.paymentMethod) method = last.paymentMethod;
          }
        }
      } catch (e) {}
      return {
        ...b,
        paymentMethod: method
      };
    });

    // Lifetime Google Setup Open Count from database
    const setupSetting = await prisma.systemSetting.findUnique({
      where: { key: `googleSetupOpenCount_${instituteId}` }
    });
    const googleSetupOpenCount = setupSetting ? (parseInt(setupSetting.value, 10) || 0) : 0;

    // Single Source of Truth Analytics & Collections Ledger pre-computations
    const todayStr = getKathmanduDateStr();
    const currentMonthStr = todayStr.slice(0, 7);
    const ledgerDaily = calculateCollectionsLedger(formattedBills, { timeframe: 'daily' });
    const ledgerWeekly = calculateCollectionsLedger(formattedBills, { timeframe: 'weekly' });
    const ledgerMonthly = calculateCollectionsLedger(formattedBills, { timeframe: 'monthly', targetMonth: currentMonthStr });
    const ledgerAllTime = calculateCollectionsLedger(formattedBills, { timeframe: 'all' });

    return NextResponse.json({
      profile,
      bills: formattedBills,
      googleSetupOpenCount,
      ledger: {
        daily: ledgerDaily,
        weekly: ledgerWeekly,
        monthly: ledgerMonthly,
        allTime: ledgerAllTime
      }
    });
  } catch (err) {
    console.error('Error in GET /api/institute/billing:', err);
    return NextResponse.json({ error: 'Failed to retrieve billing data' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await ensureBillingColumns();
    const { session, errorResponse } = await requireInstituteOrAdmin(req);
    if (errorResponse) return errorResponse;

    const { searchParams: __sp } = new URL(req.url);
    const instIdQuery = __sp.get('instId');
    const instituteId = (session.role === 'admin' && instIdQuery) ? instIdQuery : (session.instituteId || 'default-institute');
    const data = await req.json();

    const {
      date,
      studentName,
      address,
      contactNumber,
      parentName,
      parentNumber,
      classTime,
      courseDetail,
      coursePackage,
      paymentSystem,
      grossFee,
      discountPercent = 0,
      discountAmount = 0,
      totalFee,
      paidAmount,
      amountInWords,
      materials,
      preparedBy
    } = data;

    const cleanPhoneDigits = (contactNumber || '').replace(/\D/g, '');
    const cleanPhoneLast10 = cleanPhoneDigits.length >= 10 ? cleanPhoneDigits.slice(-10) : cleanPhoneDigits;
    const cleanPhone = cleanPhoneLast10 ? `+977-${cleanPhoneLast10}` : (contactNumber || '').trim();
    if (!cleanPhone) {
      return NextResponse.json({ error: 'WhatsApp Contact Number is required.' }, { status: 400 });
    }

    // CHECK: Does a bill already exist for this WhatsApp number in this institute?
    const existingBill = await prisma.billRecord.findFirst({
      where: {
        instituteId,
        OR: [
          { contactNumber: cleanPhone },
          ...(cleanPhoneLast10.length >= 6 ? [
            { contactNumber: cleanPhoneLast10 },
            { contactNumber: `+977${cleanPhoneLast10}` },
            { contactNumber: { contains: cleanPhoneLast10 } }
          ] : [])
        ]
      }
    });

    const now = new Date();
    const paymentDate = date || now.toISOString().split('T')[0];
    const incomingPaid = Number(paidAmount) || 0;

    const incomingNextDays = data.nextPaymentDays !== undefined ? (Number(data.nextPaymentDays) || null) : null;
    let incomingNextDate = data.nextPaymentDate || null;
    if (!incomingNextDate && incomingNextDays && incomingNextDays > 0) {
      incomingNextDate = computeNextDate(paymentDate, incomingNextDays);
    }

    // SCENARIO A: Existing student bill -> DO NOT generate a new bill number! Update existing bill!
    if (existingBill) {
      // If already fully paid, disallow next pay
      if (existingBill.dueAmount <= 0) {
        return NextResponse.json({
          error: `Payment is already complete for student with WhatsApp ${cleanPhone}. No further payments required.`,
          alreadyCompleted: true
        }, { status: 400 });
      }

      // PAYMENT CANNOT ACCEPT MORE THAN REMAINING DUE BALANCE
      if (incomingPaid > existingBill.dueAmount) {
        return NextResponse.json({
          error: `Payment amount (Rs. ${incomingPaid.toLocaleString()}) cannot exceed the remaining due balance of Rs. ${Number(existingBill.dueAmount).toLocaleString()}.`
        }, { status: 400 });
      }

      // Parse existing payments array
      let paymentsList = [];
      try {
        paymentsList = existingBill.paymentsJson ? JSON.parse(existingBill.paymentsJson) : [];
      } catch (e) {
        paymentsList = [];
      }

      // If paymentsList is empty, seed it with the original first payment
      if (paymentsList.length === 0) {
        paymentsList.push({
          installment: 1,
          amount: Number(existingBill.firstInstallment || existingBill.paidAmount || 0),
          date: existingBill.firstPaymentDate || existingBill.date,
          preparedBy: existingBill.preparedBy || '',
          paymentMethod: existingBill.parentBillNumber || 'Cash'
        });
      }

      const instNum = paymentsList.length + 1;
      const chosenMethod = (data.paymentMethod && data.paymentMethod.trim()) ? data.paymentMethod.trim() : 'Cash';

      // Append new payment entry with its OWN payment method!
      paymentsList.push({
        installment: instNum,
        amount: incomingPaid,
        date: paymentDate,
        preparedBy: (preparedBy && preparedBy.trim()) ? preparedBy.trim() : (existingBill.preparedBy || ''),
        paymentMethod: chosenMethod
      });

      // Accurately compute total paid across ALL recorded transactions
      const totalPaidSoFar = paymentsList.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      const remainingDue = Math.max(0, Number(existingBill.totalFee) - totalPaidSoFar);
      const isCompleted = remainingDue <= 0;

      let updatedFirst = existingBill.firstInstallment || paymentsList[0]?.amount || null;
      let updatedFirstDate = existingBill.firstPaymentDate || paymentsList[0]?.date || null;
      let updatedSecond = existingBill.secondInstallment;
      let updatedSecondDate = existingBill.secondPaymentDate;
      let updatedThird = existingBill.thirdInstallment;
      let updatedThirdDate = existingBill.thirdPaymentDate;

      if (instNum === 2) {
        updatedSecond = incomingPaid;
        updatedSecondDate = paymentDate;
      } else if (instNum === 3) {
        updatedThird = incomingPaid;
        updatedThirdDate = paymentDate;
      }

      let updatedBill;
      const baseUpdateData = {
        paidAmount: totalPaidSoFar,
        dueAmount: remainingDue,
        amountInWords: amountInWords || existingBill.amountInWords,
        firstInstallment: updatedFirst,
        firstPaymentDate: updatedFirstDate,
        secondInstallment: updatedSecond,
        secondPaymentDate: updatedSecondDate,
        thirdInstallment: updatedThird,
        thirdPaymentDate: updatedThirdDate,
        paymentsJson: JSON.stringify(paymentsList),
        parentBillNumber: chosenMethod,
        paymentSystem: isCompleted ? 'Full Payment' : `${instNum === 2 ? '2nd' : instNum === 3 ? '3rd' : `${instNum}th`} Installment`,
        preparedBy: (preparedBy && preparedBy.trim()) ? preparedBy.trim() : (existingBill.preparedBy || ''),
        isSyncedToSheet: false
      };

      try {
        updatedBill = await prisma.billRecord.update({
          where: { id: existingBill.id },
          data: {
            ...baseUpdateData,
            nextPaymentDate: remainingDue > 0 ? (incomingNextDate || existingBill.nextPaymentDate) : null,
            nextPaymentDays: remainingDue > 0 ? (incomingNextDays || existingBill.nextPaymentDays) : null
          }
        });
      } catch (upErr) {
        console.warn('Installment update fallback triggered:', upErr.message);
        updatedBill = await prisma.billRecord.update({
          where: { id: existingBill.id },
          data: baseUpdateData
        });
        if (remainingDue > 0 && (incomingNextDate || incomingNextDays || existingBill.nextPaymentDate)) {
          try {
            await prisma.$executeRawUnsafe(
              `UPDATE BillRecord SET nextPaymentDate = ?, nextPaymentDays = ? WHERE id = ?;`,
              incomingNextDate || existingBill.nextPaymentDate || null,
              incomingNextDays || existingBill.nextPaymentDays || null,
              existingBill.id
            );
          } catch (rawErr) {}
        }
      }

      // Background auto-sync to Google Sheet
      await triggerSheetSync(instituteId, updatedBill, materials);

      // Recompute Collections Ledger after payment recorded
      const allBillsAfterPayment = await prisma.billRecord.findMany({
        where: { instituteId },
        orderBy: { createdAt: 'desc' }
      });
      const todayStr = getKathmanduDateStr();
      const currentMonthStr = todayStr.slice(0, 7);
      const updatedLedger = {
        daily: calculateCollectionsLedger(allBillsAfterPayment, { timeframe: 'daily' }),
        weekly: calculateCollectionsLedger(allBillsAfterPayment, { timeframe: 'weekly' }),
        monthly: calculateCollectionsLedger(allBillsAfterPayment, { timeframe: 'monthly', targetMonth: currentMonthStr }),
        allTime: calculateCollectionsLedger(allBillsAfterPayment, { timeframe: 'all' })
      };

      return NextResponse.json({
        success: true,
        updated: true,
        message: isCompleted
          ? `Bill ${existingBill.billNumber} payment is now 100% COMPLETE! (Due balance: Rs. 0)`
          : `Installment #${instNum} recorded on Bill ${existingBill.billNumber}.`,
        bill: { ...updatedBill, paymentMethod: chosenMethod },
        ledger: updatedLedger
      });
    }

    // SCENARIO B: Brand New Student Bill -> Generate 1 Unique Bill Number
    if (!studentName || !courseDetail || totalFee === undefined || paidAmount === undefined) {
      return NextResponse.json({ error: 'Missing required bill information' }, { status: 400 });
    }

    const datePrefix = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const requestedBillNo = typeof data.billNumber === 'string' ? data.billNumber.trim() : '';

    const incrementBillNo = (baseStr) => {
      const m = String(baseStr || '').match(/^(.*?)(\d+)$/);
      if (m) {
        const nextVal = Number(m[2]) + 1;
        return `${m[1]}${String(nextVal).padStart(m[2].length, '0')}`;
      }
      return null;
    };

    let generatedBillNumber = '';
    if (requestedBillNo) {
      generatedBillNumber = requestedBillNo;
      while (await prisma.billRecord.findUnique({ where: { billNumber: generatedBillNumber } })) {
        const inc = incrementBillNo(generatedBillNumber);
        if (inc) {
          generatedBillNumber = inc;
        } else {
          generatedBillNumber = `${requestedBillNo}-${Date.now().toString().slice(-4)}`;
          break;
        }
      }
    } else {
      const lastOrder = await prisma.billRecord.findFirst({
        where: { instituteId },
        orderBy: { createdAt: 'desc' },
        select: { billNumber: true }
      });
      const incFromLast = lastOrder?.billNumber ? incrementBillNo(lastOrder.billNumber) : null;
      if (incFromLast) {
        generatedBillNumber = incFromLast;
      } else {
        const existingBillNumbers = await prisma.billRecord.findMany({
          select: { billNumber: true }
        });
        const maxSeq = existingBillNumbers.reduce((mx, row) => {
          const m = String(row.billNumber || '').match(/(\d+)$/);
          return m ? Math.max(mx, Number(m[1])) : mx;
        }, 0);
        generatedBillNumber = `BILL-${datePrefix}-${String(maxSeq + 1).padStart(4, '0')}`;
      }
      while (await prisma.billRecord.findUnique({ where: { billNumber: generatedBillNumber } })) {
        const inc = incrementBillNo(generatedBillNumber);
        if (inc) {
          generatedBillNumber = inc;
        } else {
          const fallbackSeq = Math.floor(Math.random() * 9000) + 1000;
          generatedBillNumber = `BILL-${datePrefix}-${fallbackSeq}`;
        }
      }
    }

    const parsedGross = Number(grossFee) || Number(totalFee);
    const parsedDiscPct = Number(discountPercent) || 0;
    const parsedDiscAmount = Number(discountAmount) || (parsedGross * (parsedDiscPct / 100));
    const finalTotalFee = Number(totalFee); // Includes 13% VAT/PAN!
    const vatAmt = finalTotalFee - (finalTotalFee / 1.13); // 13% included

    // PAYMENT CANNOT ACCEPT MORE THAN COURSE GROSS FEE OR AFTER DISCOUNT FEE
    const maxFeeAllowed = finalTotalFee > 0 ? finalTotalFee : parsedGross;
    if (incomingPaid > maxFeeAllowed) {
      return NextResponse.json({
        error: `Payment amount (Rs. ${incomingPaid.toLocaleString()}) cannot exceed the course fee after discount (Rs. ${maxFeeAllowed.toLocaleString()}).`
      }, { status: 400 });
    }

    let firstInst = null;
    let firstDate = null;
    if (paymentSystem !== 'Full Payment' || incomingPaid < finalTotalFee) {
      firstInst = incomingPaid;
      firstDate = paymentDate;
    }

    const initialDue = Math.max(0, finalTotalFee - incomingPaid);
    const chosenMethod = (data.paymentMethod && data.paymentMethod.trim()) ? data.paymentMethod.trim() : 'Cash';

    const initialPayments = [
      {
        installment: 1,
        amount: incomingPaid,
        date: paymentDate,
        preparedBy: (preparedBy && preparedBy.trim()) ? preparedBy.trim() : '',
        paymentMethod: chosenMethod
      }
    ];

    let newBill;
    const baseBillData = {
      billNumber: generatedBillNumber,
      instituteId,
      date: paymentDate,
      admittedDate: paymentDate,  // Locked: first bill date = admitted date, never changed
      studentName: studentName.trim(),
      address: address || '',
      contactNumber: cleanPhone,
      parentName: (parentName || '').trim(),
      parentNumber: (() => {
        const pDigits = (parentNumber || '').replace(/\D/g, '');
        const pLast10 = pDigits.length >= 10 ? pDigits.slice(-10) : pDigits;
        return pLast10 ? `+977-${pLast10}` : (parentNumber || '').trim();
      })(),
      classTime: (classTime || '').trim(),
      courseDetail: courseDetail.trim(),
      coursePackage: coursePackage || 'Full packages',
      paymentSystem: initialDue <= 0 ? 'Full Payment' : '1st Installment',
      grossFee: parsedGross,
      discountPercent: parsedDiscPct,
      discountAmount: parsedDiscAmount,
      totalFee: finalTotalFee, // Immutable once entered!
      vatPercent: 13,
      vatAmount: vatAmt,
      paidAmount: incomingPaid,
      dueAmount: initialDue,
      amountInWords: amountInWords || '',
      firstInstallment: firstInst,
      firstBillNo: generatedBillNumber,
      firstPaymentDate: firstDate,
      paymentsJson: JSON.stringify(initialPayments),
      parentBillNumber: chosenMethod,
      materialsJson: JSON.stringify(materials || []),
      preparedBy: (preparedBy && preparedBy.trim()) ? preparedBy.trim() : ''
    };

    try {
      newBill = await prisma.billRecord.create({
        data: {
          ...baseBillData,
          nextPaymentDate: initialDue > 0 ? incomingNextDate : null,
          nextPaymentDays: initialDue > 0 ? incomingNextDays : null
        }
      });
    } catch (createErr) {
      console.warn('BillRecord.create with nextPayment fields failed, using resilient fallback:', createErr.message);
      newBill = await prisma.billRecord.create({
        data: baseBillData
      });
      if (initialDue > 0 && (incomingNextDate || incomingNextDays)) {
        try {
          await prisma.$executeRawUnsafe(
            `UPDATE BillRecord SET nextPaymentDate = ?, nextPaymentDays = ? WHERE id = ?;`,
            incomingNextDate || null,
            incomingNextDays || null,
            newBill.id
          );
          newBill.nextPaymentDate = incomingNextDate || null;
          newBill.nextPaymentDays = incomingNextDays || null;
        } catch (rawErr) {
          console.warn('Direct raw SQL nextPayment update notice:', rawErr.message);
        }
      }
    }

    // Background auto-sync to Google Sheet
    await triggerSheetSync(instituteId, newBill, materials);

    // Auto-reduce product stock for any sold items/books
    if (Array.isArray(materials) && materials.length > 0) {
      reduceStockInternal(materials).catch((err) => console.error('Failed to auto-reduce stock on bill creation:', err));
    }

    // Recompute Collections Ledger after bill creation
    const allBillsAfterCreate = await prisma.billRecord.findMany({
      where: { instituteId },
      orderBy: { createdAt: 'desc' }
    });
    const todayStr = getKathmanduDateStr();
    const currentMonthStr = todayStr.slice(0, 7);
    const updatedLedger = {
      daily: calculateCollectionsLedger(allBillsAfterCreate, { timeframe: 'daily' }),
      weekly: calculateCollectionsLedger(allBillsAfterCreate, { timeframe: 'weekly' }),
      monthly: calculateCollectionsLedger(allBillsAfterCreate, { timeframe: 'monthly', targetMonth: currentMonthStr }),
      allTime: calculateCollectionsLedger(allBillsAfterCreate, { timeframe: 'all' })
    };

    return NextResponse.json({ success: true, bill: newBill, ledger: updatedLedger });
  } catch (err) {
    console.error('Error creating bill record:', err);
    return NextResponse.json({ error: 'Failed to create bill record: ' + err.message }, { status: 500 });
  }
}

const SIGMA_DEFAULT_WEBHOOK = 'https://script.google.com/macros/s/AKfycbxL8QJVF4_IzcCPSbIwOcQorTX19KPVgb6Y0xOMfOQOLQcmCwblhStD0nEgmXirXoreFQ/exec';

// Background Sheet Sync Helper
async function triggerSheetSync(instituteId, bill, materials) {
  try {
    let profile = await prisma.billingProfile.findUnique({ where: { instituteId } });
    if (!profile?.googleSheetUrl || !profile.googleSheetUrl.startsWith('http') || profile.googleSheetUrl === 'setup_done') {
      profile = await prisma.billingProfile.findUnique({ where: { instituteId: 'default-institute' } });
    }

    let targetUrl = (profile?.googleSheetUrl && profile.googleSheetUrl.startsWith('http') && profile.googleSheetUrl !== 'setup_done')
      ? profile.googleSheetUrl.trim()
      : '';

    // Auto-fallback to active Sigma Google Sheet webhook if pointing to decommissioned spreadsheet or empty
    if (!targetUrl || targetUrl.includes('AKfycbyMnje') || targetUrl.includes('AKfycbzrxTC') || targetUrl.includes('AKfycbwJJc')) {
      targetUrl = SIGMA_DEFAULT_WEBHOOK;
    }

    // Helper: Normalize phone number and strip +977 prefix
    const cleanPhone = (val) => {
      if (!val) return '';
      let digits = String(val).replace(/\D/g, '');
      if (digits.startsWith('977') && digits.length > 10) {
        digits = digits.slice(3);
      }
      return digits.length >= 10 ? digits.slice(-10) : digits;
    };

    // Helper: Format Nepali mobile numbers with +977- prefix for Google Sheet
    const formatNepalPhone = (val) => {
      if (!val) return '';
      const last10 = cleanPhone(val);
      return last10 ? `'+977-${last10}` : '';
    };

    // English-only Date Time for Last Updated column
    const nowEnglish = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kathmandu',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    }).format(new Date());

    const formattedBill = {
      ...bill,
      billNumber: bill.billNumber || bill.billNo || '',
      billNo: bill.billNumber || bill.billNo || '',
      ...(bill.contactNumber !== undefined ? { contactNumber: formatNepalPhone(bill.contactNumber) } : {}),
      ...(bill.parentNumber !== undefined ? { parentNumber: formatNepalPhone(bill.parentNumber) } : {}),
      lastUpdated: nowEnglish
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    try {
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'append_or_update_bill',
          bill: formattedBill,
          materials: materials || [],
          ownerEmail: profile?.ownerEmail || 'dwijbhatt8@gmail.com'
        }),
        redirect: 'follow',
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      const text = await res.text().catch(() => '');
      const isHtml = text.includes('<!DOCTYPE') || text.includes('<html') || text.includes('drive-logo');
      if (res.ok && !isHtml && !bill.isDeleted && bill.id) {
        await prisma.billRecord.update({
          where: { id: bill.id },
          data: { isSyncedToSheet: true, syncedAt: new Date() }
        }).catch(() => {});
      }
    } catch (fetchErr) {
      clearTimeout(timeoutId);
      console.warn('Google Sheet auto-sync fetch notice:', fetchErr.message);
    }
  } catch (e) {
    console.warn('Google Sheet auto-sync notice:', e.message);
  }
}

export async function PUT(req) {
  try {
    await ensureBillingColumns();
    const { session, errorResponse } = await requireInstituteOrAdmin(req);
    if (errorResponse) return errorResponse;

    const { searchParams: __sp } = new URL(req.url);
    const instIdQuery = __sp.get('instId');
    const instituteId = (session.role === 'admin' && instIdQuery) ? instIdQuery : (session.instituteId || 'default-institute');
    const body = await req.json();

    // 1. LIFETIME GOOGLE SETUP PIN OPEN COUNTER (Database Persistence for Lifetime Lock)
    if (body.action === 'increment_google_setup_count') {
      const currentSetting = await prisma.systemSetting.findUnique({
        where: { key: `googleSetupOpenCount_${instituteId}` }
      });
      const currentVal = currentSetting ? (parseInt(currentSetting.value, 10) || 0) : 0;
      const nextVal = currentVal + 1;
      await prisma.systemSetting.upsert({
        where: { key: `googleSetupOpenCount_${instituteId}` },
        create: { key: `googleSetupOpenCount_${instituteId}`, value: String(nextVal) },
        update: { value: String(nextVal) }
      });
      return NextResponse.json({ success: true, googleSetupOpenCount: nextVal });
    }

    if (body.action === 'reset_google_setup_count') {
      await prisma.systemSetting.upsert({
        where: { key: `googleSetupOpenCount_${instituteId}` },
        create: { key: `googleSetupOpenCount_${instituteId}`, value: '0' },
        update: { value: '0' }
      });
      return NextResponse.json({ success: true, googleSetupOpenCount: 0 });
    }

    // 2. ADMIN FULL EDIT OF AN EXISTING BILL RECORD
    if (body.action === 'edit_bill' && body.billId) {
      const existing = await prisma.billRecord.findUnique({ where: { id: body.billId } });
      if (!existing) {
        return NextResponse.json({ error: 'Bill record not found' }, { status: 404 });
      }
      if (session.role !== 'admin' && existing.instituteId !== instituteId) {
        return NextResponse.json({ error: 'Unauthorized to edit this bill' }, { status: 403 });
      }

      // Check if billing date is being modified
      const requestedDate = body.date ? String(body.date).trim() : null;
      const isDateChanged = requestedDate && requestedDate !== existing.date;
      if (isDateChanged && session.role !== 'admin' && session.role !== 'institute') {
        return NextResponse.json({
          error: 'Forbidden: Only Institute Admin and Main Admin have permission to edit the billing date.',
          message: 'Permission denied. Only Institute Admin and Main Admin can edit billing date.'
        }, { status: 403 });
      }

      // If Admin or Institute Admin changed the billing date, preserve actual payment dates!
      const effectiveBillDate = (isDateChanged && (session.role === 'admin' || session.role === 'institute')) ? requestedDate : existing.date;

      const gross = Number(body.grossFee) >= 0 ? Number(body.grossFee) : (Number(existing.grossFee) || Number(existing.totalFee));
      const discPct = Number(body.discountPercent) >= 0 ? Number(body.discountPercent) : (Number(existing.discountPercent) || 0);
      const discAmt = (body.discountAmount !== undefined && Number(body.discountAmount) >= 0) ? Number(body.discountAmount) : (gross * (discPct / 100));
      const total = Number(body.totalFee) >= 0 ? Number(body.totalFee) : Math.max(0, gross - discAmt);
      const paid = Number(body.paidAmount) >= 0 ? Number(body.paidAmount) : Number(existing.paidAmount || 0);

      // PAYMENT CANNOT ACCEPT MORE THAN COURSE GROSS FEE OR AFTER DISCOUNT FEE
      const maxAllowed = total > 0 ? total : gross;
      if (paid > maxAllowed) {
        return NextResponse.json({
          error: `Paid amount (Rs. ${paid.toLocaleString()}) cannot exceed course fee after discount (Rs. ${maxAllowed.toLocaleString()}).`
        }, { status: 400 });
      }

      const due = Math.max(0, total - paid);

      const editContactDigits = body.contactNumber ? body.contactNumber.replace(/\D/g, '') : '';
      const editContactLast10 = editContactDigits.length >= 10 ? editContactDigits.slice(-10) : editContactDigits;
      const editContactNumber = editContactLast10 ? `+977-${editContactLast10}` : (body.contactNumber ? body.contactNumber.trim() : existing.contactNumber);

      const editParentDigits = body.parentNumber ? body.parentNumber.replace(/\D/g, '') : '';
      const editParentLast10 = editParentDigits.length >= 10 ? editParentDigits.slice(-10) : editParentDigits;
      const editParentNumber = editParentLast10 ? `+977-${editParentLast10}` : (body.parentNumber !== undefined ? (body.parentNumber || '').trim() : existing.parentNumber);

      const cleanStr = (val) => (typeof val === 'string' ? val.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').trim() : val);

      // Parse and reconcile existing payments list so that historical transactions and PAYMENT DATES are strictly preserved
      let paymentsList = [];
      try {
        if (existing.paymentsJson) {
          paymentsList = typeof existing.paymentsJson === 'string' ? JSON.parse(existing.paymentsJson) : existing.paymentsJson;
        }
      } catch (e) {
        paymentsList = [];
      }

      if (!Array.isArray(paymentsList) || paymentsList.length === 0) {
        paymentsList = [
          {
            installment: 1,
            amount: paid,
            // Payment date preserves original payment date or original bill date - NOT the newly edited bill date
            date: existing.firstPaymentDate || existing.date,
            preparedBy: existing.preparedBy || body.preparedBy || '',
            paymentMethod: (body.paymentMethod && body.paymentMethod.trim()) ? body.paymentMethod.trim() : (existing.parentBillNumber || 'Cash')
          }
        ];
      } else if (body.paidAmount !== undefined) {
        // Synchronize payment transaction method and amount:
        // Adjust the last payment installment to match the actual received payment amount and method without destroying historical dates
        const sumPrevious = paymentsList.slice(0, -1).reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
        const lastIndex = paymentsList.length - 1;
        const adjustedLastAmount = Math.max(0, paid - sumPrevious);
        paymentsList[lastIndex] = {
          ...paymentsList[lastIndex],
          amount: adjustedLastAmount,
          date: paymentsList[lastIndex].date || existing.date, // Preserve actual payment transaction date
          paymentMethod: (body.paymentMethod && body.paymentMethod.trim()) ? body.paymentMethod.trim() : (paymentsList[lastIndex].paymentMethod || 'Cash')
        };
      }

      const totalPaidComputed = paymentsList.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
      const verifiedPaid = (totalPaidComputed > 0 && Math.abs(totalPaidComputed - paid) < 0.01) ? totalPaidComputed : paid;
      const verifiedDue = Math.max(0, total - verifiedPaid);

      let updatedBill;
      const requestedBillNumber = body.billNumber ? cleanStr(String(body.billNumber)) : existing.billNumber;
      const baseEditData = {
        billNumber: requestedBillNumber || existing.billNumber,
        date: effectiveBillDate, // Main Admin updated billing date or existing date
        studentName: body.studentName ? cleanStr(body.studentName) : existing.studentName,
        address: body.address !== undefined ? cleanStr(body.address) : existing.address,
        contactNumber: editContactNumber,
        parentName: body.parentName !== undefined ? cleanStr(body.parentName) : existing.parentName,
        parentNumber: editParentNumber,
        classTime: body.classTime !== undefined ? cleanStr(body.classTime) : existing.classTime,
        courseDetail: body.courseDetail ? cleanStr(body.courseDetail) : existing.courseDetail,
        coursePackage: body.coursePackage || existing.coursePackage,
        paymentSystem: body.paymentSystem || existing.paymentSystem,
        grossFee: gross,
        discountPercent: discPct,
        discountAmount: discAmt,
        totalFee: total,
        paidAmount: verifiedPaid,
        dueAmount: verifiedDue,
        firstInstallment: paymentsList[0] ? paymentsList[0].amount : (existing.firstInstallment || verifiedPaid),
        firstPaymentDate: existing.firstPaymentDate || paymentsList[0]?.date || existing.date, // Payment date protected
        secondInstallment: paymentsList[1] ? paymentsList[1].amount : existing.secondInstallment,
        secondPaymentDate: paymentsList[1] ? paymentsList[1].date : existing.secondPaymentDate,
        thirdInstallment: paymentsList[2] ? paymentsList[2].amount : existing.thirdInstallment,
        thirdPaymentDate: paymentsList[2] ? paymentsList[2].date : existing.thirdPaymentDate,
        paymentsJson: JSON.stringify(paymentsList),
        amountInWords: body.amountInWords ? cleanStr(body.amountInWords) : existing.amountInWords,
        materialsJson: body.materials ? JSON.stringify(body.materials) : existing.materialsJson,
        preparedBy: body.preparedBy !== undefined ? cleanStr(body.preparedBy) : existing.preparedBy,
        parentBillNumber: (body.paymentMethod && body.paymentMethod.trim()) ? body.paymentMethod.trim() : (existing.parentBillNumber || 'Cash')
      };

      try {
        updatedBill = await prisma.billRecord.update({
          where: { id: body.billId },
          data: {
            ...baseEditData,
            nextPaymentDate: due > 0 ? (body.nextPaymentDate !== undefined ? body.nextPaymentDate : existing.nextPaymentDate) : null,
            nextPaymentDays: due > 0 ? (body.nextPaymentDays !== undefined ? (Number(body.nextPaymentDays) || null) : existing.nextPaymentDays) : null
          }
        });
      } catch (upErr) {
        console.warn('Admin edit_bill update fallback triggered:', upErr.message);
        updatedBill = await prisma.billRecord.update({
          where: { id: body.billId },
          data: baseEditData
        });
        if (due > 0 && (body.nextPaymentDate !== undefined || body.nextPaymentDays !== undefined)) {
          try {
            await prisma.$executeRawUnsafe(
              `UPDATE BillRecord SET nextPaymentDate = ?, nextPaymentDays = ? WHERE id = ?;`,
              body.nextPaymentDate || existing.nextPaymentDate || null,
              Number(body.nextPaymentDays) || existing.nextPaymentDays || null,
              body.billId
            );
          } catch (rawErr) {}
        }
      }

      // Real-time background auto-sync to linked Google Sheet
      await triggerSheetSync(instituteId, updatedBill, body.materials || (existing.materialsJson ? JSON.parse(existing.materialsJson) : []));

      // Recompute Collections Ledger after bill edit for instant real-time synchronization
      const allBillsAfterEdit = await prisma.billRecord.findMany({
        where: { instituteId },
        orderBy: { createdAt: 'desc' }
      });
      const todayStr = getKathmanduDateStr();
      const currentMonthStr = todayStr.slice(0, 7);
      const updatedLedger = {
        daily: calculateCollectionsLedger(allBillsAfterEdit, { timeframe: 'daily' }),
        weekly: calculateCollectionsLedger(allBillsAfterEdit, { timeframe: 'weekly' }),
        monthly: calculateCollectionsLedger(allBillsAfterEdit, { timeframe: 'monthly', targetMonth: currentMonthStr }),
        allTime: calculateCollectionsLedger(allBillsAfterEdit, { timeframe: 'all' })
      };

      return NextResponse.json({
        success: true,
        bill: updatedBill,
        ledger: updatedLedger,
        message: 'Bill record updated successfully.'
      });
    }

    // 3. ADMIN CANCEL / RESTORE A BILL RECORD
    if (body.action === 'cancel_bill' && body.billId) {
      const existing = await prisma.billRecord.findUnique({ where: { id: body.billId } });
      if (!existing) {
        return NextResponse.json({ error: 'Bill record not found' }, { status: 404 });
      }
      if (session.role !== 'admin' && existing.instituteId !== instituteId) {
        return NextResponse.json({ error: 'Unauthorized to cancel this bill' }, { status: 403 });
      }

      const shouldCancel = body.cancel !== false; // default true
      const updatedSystem = shouldCancel ? 'CANCELLED' : (Number(existing.dueAmount) <= 0 ? 'Full Payment' : '1st Installment');

      const updatedBill = await prisma.billRecord.update({
        where: { id: body.billId },
        data: {
          paymentSystem: updatedSystem
        }
      });

      await triggerSheetSync(instituteId, updatedBill, existing.materialsJson ? JSON.parse(existing.materialsJson) : []);

      const allBillsAfterCancel = await prisma.billRecord.findMany({
        where: { instituteId },
        orderBy: { createdAt: 'desc' }
      });
      const todayStr = getKathmanduDateStr();
      const currentMonthStr = todayStr.slice(0, 7);
      const updatedLedger = {
        daily: calculateCollectionsLedger(allBillsAfterCancel, { timeframe: 'daily' }),
        weekly: calculateCollectionsLedger(allBillsAfterCancel, { timeframe: 'weekly' }),
        monthly: calculateCollectionsLedger(allBillsAfterCancel, { timeframe: 'monthly', targetMonth: currentMonthStr }),
        allTime: calculateCollectionsLedger(allBillsAfterCancel, { timeframe: 'all' })
      };

      return NextResponse.json({
        success: true,
        bill: updatedBill,
        ledger: updatedLedger,
        message: shouldCancel ? `Bill ${existing.billNumber} has been CANCELLED.` : `Bill ${existing.billNumber} has been restored.`
      });
    }

    // 4. ADMIN RECORD REFUND / REVERSAL TRANSACTION ON A BILL
    if (body.action === 'refund_bill' && body.billId) {
      const existing = await prisma.billRecord.findUnique({ where: { id: body.billId } });
      if (!existing) {
        return NextResponse.json({ error: 'Bill record not found' }, { status: 404 });
      }
      if (session.role !== 'admin' && existing.instituteId !== instituteId) {
        return NextResponse.json({ error: 'Unauthorized to process refund' }, { status: 403 });
      }

      const refundAmount = Number(body.refundAmount) || 0;
      if (refundAmount <= 0) {
        return NextResponse.json({ error: 'Refund amount must be greater than 0.' }, { status: 400 });
      }
      if (refundAmount > Number(existing.paidAmount)) {
        return NextResponse.json({
          error: `Refund amount (Rs. ${refundAmount.toLocaleString()}) cannot exceed total paid amount (Rs. ${Number(existing.paidAmount).toLocaleString()}).`
        }, { status: 400 });
      }

      let paymentsList = [];
      try {
        if (existing.paymentsJson) {
          paymentsList = typeof existing.paymentsJson === 'string' ? JSON.parse(existing.paymentsJson) : existing.paymentsJson;
        }
      } catch (e) {
        paymentsList = [];
      }

      const refundDate = body.date || getKathmanduDateStr();
      paymentsList.push({
        id: `${existing.billNumber}-refund-${Date.now()}`,
        installment: paymentsList.length + 1,
        amount: -refundAmount,
        date: refundDate,
        preparedBy: body.preparedBy || session.name || 'Admin',
        paymentMethod: body.paymentMethod || 'Cash',
        isRefund: true,
        refundReason: body.reason || 'Student refund/reversal'
      });

      const newPaid = Math.max(0, Number(existing.paidAmount) - refundAmount);
      const newDue = Math.max(0, Number(existing.totalFee) - newPaid);

      const updatedBill = await prisma.billRecord.update({
        where: { id: body.billId },
        data: {
          paidAmount: newPaid,
          dueAmount: newDue,
          paymentsJson: JSON.stringify(paymentsList),
          paymentSystem: newPaid === 0 ? 'REFUNDED' : (newDue <= 0 ? 'Full Payment' : 'Partial Payment')
        }
      });

      await triggerSheetSync(instituteId, updatedBill, existing.materialsJson ? JSON.parse(existing.materialsJson) : []);

      const allBillsAfterRefund = await prisma.billRecord.findMany({
        where: { instituteId },
        orderBy: { createdAt: 'desc' }
      });
      const todayStr = getKathmanduDateStr();
      const currentMonthStr = todayStr.slice(0, 7);
      const updatedLedger = {
        daily: calculateCollectionsLedger(allBillsAfterRefund, { timeframe: 'daily' }),
        weekly: calculateCollectionsLedger(allBillsAfterRefund, { timeframe: 'weekly' }),
        monthly: calculateCollectionsLedger(allBillsAfterRefund, { timeframe: 'monthly', targetMonth: currentMonthStr }),
        allTime: calculateCollectionsLedger(allBillsAfterRefund, { timeframe: 'all' })
      };

      return NextResponse.json({
        success: true,
        bill: updatedBill,
        ledger: updatedLedger,
        message: `Refund of Rs. ${refundAmount.toLocaleString()} recorded on Bill ${existing.billNumber}.`
      });
    }

    // 2. ADMIN EDIT COMPANY BILL PAD HEADER (Unlimited edits allowed)
    let profile = await prisma.billingProfile.findUnique({ where: { instituteId } });

    if (profile) {
      const nextEditCount = (profile.editCount || 0) + 1;

      const updated = await prisma.billingProfile.update({
        where: { instituteId },
        data: {
          companyName: body.companyName ?? profile.companyName,
          companyAddress: body.companyAddress ?? profile.companyAddress,
          contactNumber: body.contactNumber ?? profile.contactNumber,
          email: body.email ?? profile.email,
          panVatNumber: body.panVatNumber ?? profile.panVatNumber,
          logoUrl: body.logoUrl !== undefined ? body.logoUrl : profile.logoUrl,
          stampUrl: body.stampUrl !== undefined ? body.stampUrl : profile.stampUrl,
          googleSheetUrl: body.googleSheetUrl !== undefined ? body.googleSheetUrl : profile.googleSheetUrl,
          ownerEmail: body.ownerEmail !== undefined ? body.ownerEmail : profile.ownerEmail,
          editCount: nextEditCount,
          isLocked: false
        }
      });

      return NextResponse.json({
        success: true,
        profile: updated,
        message: 'Bill Pad Header updated successfully.'
      });
    } else {
      const created = await prisma.billingProfile.create({
        data: {
          instituteId,
          companyName: body.companyName || 'SIGMA EDUCATION KOREAN BHASA CENTER',
          companyAddress: body.companyAddress || 'Samakhushi Chowk, Kathmandu',
          contactNumber: body.contactNumber || '9768444902, 9806100148',
          email: body.email || 'examjkedu@gmail.com',
          panVatNumber: body.panVatNumber || '616838513',
          logoUrl: body.logoUrl || '/examjk-logo.png',
          stampUrl: body.stampUrl || '',
          googleSheetUrl: body.googleSheetUrl || '',
          ownerEmail: body.ownerEmail || '',
          editCount: 1,
          isLocked: false
        }
      });

      return NextResponse.json({
        success: true,
        profile: created,
        message: 'Bill Pad Header created successfully.'
      });
    }
  } catch (err) {
    console.error('Error updating billing profile:', err);
    return NextResponse.json({ error: 'Failed to update billing profile' }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const { session, errorResponse } = await requireInstituteAdmin(req);
    if (errorResponse) return errorResponse;

    const { searchParams: __sp } = new URL(req.url);
    const instIdQuery = __sp.get('instId');
    const instituteId = (session.role === 'admin' && instIdQuery) ? instIdQuery : (session.instituteId || 'default-institute');
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Bill ID is required' }, { status: 400 });
    }

    const bill = await prisma.billRecord.findUnique({ where: { id } });
    if (!bill) {
      return NextResponse.json({ error: 'Bill record not found' }, { status: 404 });
    }

    if (session.role !== 'admin' && bill.instituteId !== instituteId) {
      return NextResponse.json({ error: 'Unauthorized to delete this bill' }, { status: 403 });
    }

    await prisma.billRecord.delete({ where: { id } });

    // Real-time update Google Sheet on deletion
    await triggerSheetSync(instituteId, { id, billNumber: bill.billNumber, isDeleted: true }, []);

    // Recompute Collections Ledger after bill deletion
    const allBillsAfterDelete = await prisma.billRecord.findMany({
      where: { instituteId },
      orderBy: { createdAt: 'desc' }
    });
    const todayStr = getKathmanduDateStr();
    const currentMonthStr = todayStr.slice(0, 7);
    const updatedLedger = {
      daily: calculateCollectionsLedger(allBillsAfterDelete, { timeframe: 'daily' }),
      weekly: calculateCollectionsLedger(allBillsAfterDelete, { timeframe: 'weekly' }),
      monthly: calculateCollectionsLedger(allBillsAfterDelete, { timeframe: 'monthly', targetMonth: currentMonthStr }),
      allTime: calculateCollectionsLedger(allBillsAfterDelete, { timeframe: 'all' })
    };

    return NextResponse.json({
      success: true,
      deletedBillId: id,
      deletedBillNumber: bill.billNumber,
      ledger: updatedLedger,
      message: 'Bill record deleted successfully'
    });
  } catch (err) {
    console.error('Error deleting bill record:', err);
    return NextResponse.json({ error: 'Failed to delete bill record' }, { status: 500 });
  }
}
