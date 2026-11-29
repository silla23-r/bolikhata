import { prisma } from "./prisma";
import { ParsedVoicePayload } from "./types";
export { buildPayPageUrl, buildUpiLink, buildWhatsAppUrl } from "./paymentLinks";

let seedPromise: Promise<void> | null = null;

/**
 * Ensures database has initial demo data without cold-start race conditions.
 */
export async function ensureSeeded() {
  const existing = await prisma.merchant.findFirst();
  if (existing) return;
  if (!seedPromise) {
    seedPromise = resetAndSeedDatabase().finally(() => {
      seedPromise = null;
    });
  }
  await seedPromise;
}

/**
 * Executes a financial & inventory mutation inside an atomic Prisma transaction.
 * Uses integer paise and append-only Transaction records.
 */
export async function executeLedgerAction(params: {
  payload: ParsedVoicePayload;
  rawTranscript: string;
  customerId?: string | null;
}) {
  const { payload, rawTranscript, customerId } = params;
  const amountPaise = Math.round((payload.amount || 0) * 100);

  return prisma.$transaction(async (tx) => {
    let resolvedCustomerId = customerId || payload.customer_id || null;

    // Create new customer if merchant confirmed a new name not yet in DB
    if (
      !resolvedCustomerId &&
      payload.customer_name &&
      (payload.intent === "ADD_CREDIT" || payload.intent === "RECORD_PAYMENT")
    ) {
      const created = await tx.customer.create({
        data: {
          name: payload.customer_name,
          phone: "9876500000",
          aliases: payload.customer_name.toLowerCase(),
          cachedBalancePaise: 0,
        },
      });
      resolvedCustomerId = created.id;
    }

    const verificationToken =
      payload.intent === "ADD_CREDIT"
        ? Math.random().toString(36).substring(2, 8)
        : null;

    const createdTx = await tx.transaction.create({
      data: {
        type: payload.intent,
        customerId: resolvedCustomerId,
        amountPaise,
        rawTranscript,
        parsedJson: JSON.stringify(payload),
        confidence: payload.confidence,
        verificationStatus:
          payload.intent === "ADD_CREDIT" ? "PENDING" : "CONFIRMED",
        verificationToken,
        items: {
          create: payload.items.map((it) => ({
            inventoryItemId: it.inventoryItemId || null,
            itemNameSnapshot: it.name,
            quantity: it.quantity,
            unit: it.unit,
            lineTotalPaise: Math.round((it.estimated_price || 0) * 100),
          })),
        },
      },
      include: {
        customer: true,
        items: true,
      },
    });

    // Update customer balance atomically
    if (resolvedCustomerId && amountPaise > 0) {
      if (payload.intent === "ADD_CREDIT") {
        await tx.customer.update({
          where: { id: resolvedCustomerId },
          data: {
            cachedBalancePaise: { increment: amountPaise },
            lastTxAt: new Date(),
          },
        });
      } else if (payload.intent === "RECORD_PAYMENT") {
        await tx.customer.update({
          where: { id: resolvedCustomerId },
          data: {
            cachedBalancePaise: { decrement: amountPaise },
            lastTxAt: new Date(),
          },
        });
      }
    }

    // Update inventory quantities atomically
    for (const item of payload.items) {
      if (!item.inventoryItemId) continue;
      if (payload.intent === "RESTOCK_INVENTORY") {
        await tx.inventoryItem.update({
          where: { id: item.inventoryItemId },
          data: { stockQty: { increment: item.quantity } },
        });
      } else if (
        payload.intent === "ADD_CREDIT" ||
        payload.intent === "CASH_SALE"
      ) {
        const current = await tx.inventoryItem.findUnique({
          where: { id: item.inventoryItemId },
        });
        if (current) {
          const nextQty = Math.max(0, Number((current.stockQty - item.quantity).toFixed(2)));
          await tx.inventoryItem.update({
            where: { id: item.inventoryItemId },
            data: { stockQty: nextQty },
          });
        }
      }
    }

    return createdTx;
  });
}

/**
 * Append-only reversal of a committed transaction (1-tap Undo / Voice Undo).
 */
export async function reverseTransaction(transactionId: string) {
  return prisma.$transaction(async (tx) => {
    const original = await tx.transaction.findUnique({
      where: { id: transactionId },
      include: { items: true, customer: true },
    });

    if (!original) {
      throw new Error("Transaction not found");
    }
    if (original.isReversed || original.type === "REVERSAL") {
      throw new Error("Transaction is already reversed");
    }

    // Mark original as reversed
    await tx.transaction.update({
      where: { id: original.id },
      data: { isReversed: true },
    });

    // Reverse customer balance
    if (original.customerId && original.amountPaise > 0) {
      if (original.type === "ADD_CREDIT") {
        await tx.customer.update({
          where: { id: original.customerId },
          data: { cachedBalancePaise: { decrement: original.amountPaise } },
        });
      } else if (original.type === "RECORD_PAYMENT") {
        await tx.customer.update({
          where: { id: original.customerId },
          data: { cachedBalancePaise: { increment: original.amountPaise } },
        });
      }
    }

    // Reverse inventory stock
    for (const item of original.items) {
      if (!item.inventoryItemId) continue;
      if (original.type === "ADD_CREDIT" || original.type === "CASH_SALE") {
        await tx.inventoryItem.update({
          where: { id: item.inventoryItemId },
          data: { stockQty: { increment: item.quantity } },
        });
      } else if (original.type === "RESTOCK_INVENTORY") {
        const inv = await tx.inventoryItem.findUnique({
          where: { id: item.inventoryItemId },
        });
        if (inv) {
          await tx.inventoryItem.update({
            where: { id: item.inventoryItemId },
            data: { stockQty: Math.max(0, inv.stockQty - item.quantity) },
          });
        }
      }
    }

    // Create append-only REVERSAL record
    const reversal = await tx.transaction.create({
      data: {
        type: "REVERSAL",
        customerId: original.customerId,
        amountPaise: original.amountPaise,
        rawTranscript: `UNDO: ${original.rawTranscript}`,
        parsedJson: JSON.stringify({
          reversedTransactionId: original.id,
          originalType: original.type,
        }),
        confidence: 1.0,
        reversedTxId: original.id,
      },
    });

    return { original, reversal };
  });
}

/**
 * Seeds or resets the database to a crisp, investor-ready Indian Kirana state.
 */
export async function resetAndSeedDatabase() {
  await prisma.$transaction(async (tx) => {
    await tx.transactionItem.deleteMany();
    await tx.transaction.deleteMany();
    await tx.voiceLog.deleteMany();
    await tx.inventoryItem.deleteMany();
    await tx.customer.deleteMany();
    await tx.merchant.deleteMany();

    await tx.merchant.create({
      data: {
        shopName: "Gupta Kirana & General Store",
        ownerName: "Rajesh Gupta",
        upiVpa: "guptakirana@okaxis",
        phone: "9811223344",
        distributorName: "Mahaveer Wholesale Traders",
        distributorPhone: "9899112233",
        preferredLang: "hinglish",
      },
    });

    const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);

    // 6 customers — realistic repayment timelines + duplicate "Ramesh" for ambiguity demo!
    const sharma = await tx.customer.create({
      data: {
        name: "Sharma Ji",
        phone: "9810112233",
        aliases: "sharma,sarma,sharmaji",
        cachedBalancePaise: 52000, // ₹520
        lastTxAt: daysAgo(2),
      },
    });
    const rameshK = await tx.customer.create({
      data: {
        name: "Ramesh Kumar",
        phone: "9820223344",
        aliases: "ramesh kumar,ramesh k",
        cachedBalancePaise: 78000, // ₹780
        lastTxAt: daysAgo(16), // HIGH RISK Overdue 16d
      },
    });
    const rameshY = await tx.customer.create({
      data: {
        name: "Ramesh Yadav",
        phone: "9830334455",
        aliases: "ramesh yadav,ramesh y",
        cachedBalancePaise: 24000, // ₹240
        lastTxAt: daysAgo(4),
      },
    });
    const anita = await tx.customer.create({
      data: {
        name: "Anita Verma",
        phone: "9840445566",
        aliases: "anita,anita ji,verma ji",
        cachedBalancePaise: 41000, // ₹410
        lastTxAt: daysAgo(9), // WATCH
      },
    });
    const suresh = await tx.customer.create({
      data: {
        name: "Suresh Bhai",
        phone: "9850556677",
        aliases: "suresh,sureshbhai",
        cachedBalancePaise: 15000, // ₹150
        lastTxAt: daysAgo(21), // HIGH RISK Overdue 21d
      },
    });
    await tx.customer.create({
      data: {
        name: "Meena Devi",
        phone: "9860667788",
        aliases: "meena,meenaji",
        cachedBalancePaise: 0,
        lastTxAt: daysAgo(1),
      },
    });

    // 8 staple kirana items (2 already in Low Stock < 5!)
    const aata = await tx.inventoryItem.create({
      data: {
        name: "Aata",
        aliases: "aata,atta,wheat,flour,gehu",
        unit: "kg",
        stockQty: 28,
        lowStockThreshold: 5,
        pricePerUnitPaise: 4200, // ₹42/kg
      },
    });
    const chini = await tx.inventoryItem.create({
      data: {
        name: "Chini",
        aliases: "chini,sugar,sakkar,cheeni",
        unit: "kg",
        stockQty: 18,
        lowStockThreshold: 5,
        pricePerUnitPaise: 4800, // ₹48/kg
      },
    });
    const dal = await tx.inventoryItem.create({
      data: {
        name: "Toor Dal",
        aliases: "toor dal,dal,daal,arhar",
        unit: "kg",
        stockQty: 12,
        lowStockThreshold: 5,
        pricePerUnitPaise: 14500, // ₹145/kg
      },
    });
    const oil = await tx.inventoryItem.create({
      data: {
        name: "Mustard Oil",
        aliases: "mustard oil,oil,tel,tail,sarson",
        unit: "litre",
        stockQty: 9,
        lowStockThreshold: 5,
        pricePerUnitPaise: 16500, // ₹165/litre
      },
    });
    const chai = await tx.inventoryItem.create({
      data: {
        name: "Chai Patti",
        aliases: "chai patti,chai,tea,patti",
        unit: "packet",
        stockQty: 3, // LOW STOCK!
        lowStockThreshold: 5,
        pricePerUnitPaise: 11000, // ₹110/packet
      },
    });
    const doodh = await tx.inventoryItem.create({
      data: {
        name: "Doodh",
        aliases: "doodh,dudh,milk",
        unit: "packet",
        stockQty: 4, // LOW STOCK!
        lowStockThreshold: 5,
        pricePerUnitPaise: 3200, // ₹32/packet
      },
    });
    const rice = await tx.inventoryItem.create({
      data: {
        name: "Basmati Rice",
        aliases: "rice,chawal,chaval,basmati",
        unit: "kg",
        stockQty: 22,
        lowStockThreshold: 5,
        pricePerUnitPaise: 9500, // ₹95/kg
      },
    });
    const biscuit = await tx.inventoryItem.create({
      data: {
        name: "Parle-G Biscuit",
        aliases: "biscuit,parle,biskut",
        unit: "packet",
        stockQty: 25,
        lowStockThreshold: 5,
        pricePerUnitPaise: 1000, // ₹10/packet
      },
    });

    // 6 initial transactions
    await tx.transaction.create({
      data: {
        type: "ADD_CREDIT",
        customerId: sharma.id,
        amountPaise: 52000,
        rawTranscript: "Sharma ji ke khaate mein 520 rupaye likh do, 4 kilo aata aur 2 kilo chini",
        parsedJson: JSON.stringify({ intent: "ADD_CREDIT", customer_name: "Sharma Ji", amount: 520 }),
        confidence: 0.96,
        verificationStatus: "PENDING",
        verificationToken: "sharma520",
        items: {
          create: [
            { inventoryItemId: aata.id, itemNameSnapshot: "Aata", quantity: 4, unit: "kg", lineTotalPaise: 16800 },
            { inventoryItemId: chini.id, itemNameSnapshot: "Chini", quantity: 2, unit: "kg", lineTotalPaise: 9600 },
          ],
        },
      },
    });

    await tx.transaction.create({
      data: {
        type: "ADD_CREDIT",
        customerId: rameshK.id,
        amountPaise: 78000,
        rawTranscript: "Ramesh Kumar ke khaate mein 780 rupaye, 2 kilo toor dal aur 2 litre tel",
        parsedJson: JSON.stringify({ intent: "ADD_CREDIT", customer_name: "Ramesh Kumar", amount: 780 }),
        confidence: 0.94,
        verificationStatus: "CONFIRMED",
        verifiedAt: daysAgo(15),
        items: {
          create: [
            { inventoryItemId: dal.id, itemNameSnapshot: "Toor Dal", quantity: 2, unit: "kg", lineTotalPaise: 29000 },
            { inventoryItemId: oil.id, itemNameSnapshot: "Mustard Oil", quantity: 2, unit: "litre", lineTotalPaise: 33000 },
          ],
        },
      },
    });

    await tx.transaction.create({
      data: {
        type: "ADD_CREDIT",
        customerId: rameshY.id,
        amountPaise: 24000,
        rawTranscript: "Ramesh Yadav ke khaate mein 240 rupaye, 2 kilo chawal aur 5 biscuit",
        parsedJson: JSON.stringify({ intent: "ADD_CREDIT", customer_name: "Ramesh Yadav", amount: 240 }),
        confidence: 0.91,
        items: {
          create: [
            { inventoryItemId: rice.id, itemNameSnapshot: "Basmati Rice", quantity: 2, unit: "kg", lineTotalPaise: 19000 },
            { inventoryItemId: biscuit.id, itemNameSnapshot: "Parle-G Biscuit", quantity: 5, unit: "packet", lineTotalPaise: 5000 },
          ],
        },
      },
    });

    await tx.transaction.create({
      data: {
        type: "ADD_CREDIT",
        customerId: anita.id,
        amountPaise: 41000,
        rawTranscript: "Anita ji ke khaate mein 410 rupaye, 2 chai patti aur 5 doodh",
        parsedJson: JSON.stringify({ intent: "ADD_CREDIT", customer_name: "Anita Verma", amount: 410 }),
        confidence: 0.95,
        items: {
          create: [
            { inventoryItemId: chai.id, itemNameSnapshot: "Chai Patti", quantity: 2, unit: "packet", lineTotalPaise: 22000 },
            { inventoryItemId: doodh.id, itemNameSnapshot: "Doodh", quantity: 5, unit: "packet", lineTotalPaise: 16000 },
          ],
        },
      },
    });

    await tx.transaction.create({
      data: {
        type: "ADD_CREDIT",
        customerId: suresh.id,
        amountPaise: 15000,
        rawTranscript: "Suresh bhai ke khaate mein 150 rupaye likh do",
        parsedJson: JSON.stringify({ intent: "ADD_CREDIT", customer_name: "Suresh Bhai", amount: 150 }),
        confidence: 0.93,
      },
    });

    await tx.transaction.create({
      data: {
        type: "CASH_SALE",
        customerId: null,
        amountPaise: 19000,
        rawTranscript: "2 kilo basmati chawal cash bikri",
        parsedJson: JSON.stringify({ intent: "CASH_SALE", amount: 190 }),
        confidence: 0.97,
        items: {
          create: [
            { inventoryItemId: rice.id, itemNameSnapshot: "Basmati Rice", quantity: 2, unit: "kg", lineTotalPaise: 19000 },
          ],
        },
      },
    });

    // Initial VoiceLog telemetry entries so Investor Drawer looks active immediately
    await tx.voiceLog.createMany({
      data: [
        {
          inputSource: "WISPR_FLOW",
          rawTranscript: "Sharma ji ke khaate mein 520 rupaye likh do, 4 kilo aata aur 2 kilo chini",
          aiPredictionJson: JSON.stringify({ intent: "ADD_CREDIT", customer_name: "Sharma Ji", amount: 520 }),
          confidence: 0.96,
          resolutionStatus: "AUTO_COMMITTED",
          finalJson: JSON.stringify({ intent: "ADD_CREDIT", customer_name: "Sharma Ji", amount: 520 }),
          latencyMs: 420,
          estimatedCostInr: 0.012,
        },
        {
          inputSource: "MIC_AUDIO",
          rawTranscript: "Sarma ji ka 1 kilo dal",
          aiPredictionJson: JSON.stringify({ intent: "ADD_CREDIT", customer_name: "Sarma ji", amount: 145 }),
          confidence: 0.79,
          resolutionStatus: "USER_EDITED",
          finalJson: JSON.stringify({ intent: "ADD_CREDIT", customer_name: "Sharma Ji", amount: 145 }),
          latencyMs: 580,
          estimatedCostInr: 0.012,
        },
      ],
    });
  });
}
