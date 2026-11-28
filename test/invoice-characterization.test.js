'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');

var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

test('invoice uses the HSN GST slab used to bill the order', function () {
  var items = [{ id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 1000, qty: 1 }];
  var ledgerTotals = pricing.computeTotals(items, '');
  var order = {
    id: 1001,
    date: '28/11/2026',
    customer: 'Walk-in',
    items: items,
    subtotal: ledgerTotals.subtotal,
    discount: ledgerTotals.discount,
    tax: ledgerTotals.tax,
    total: ledgerTotals.total
  };

  var invoiceFigures = invoice.computeInvoiceFigures(order);

  assert.equal(ledgerTotals.tax, 50);
  assert.equal(ledgerTotals.total, 1050);
  assert.equal(invoiceFigures.rows[0].gstPercent, 5);
  assert.equal(invoiceFigures.rows[0].lineTax, ledgerTotals.lines[0].tax);
  assert.equal(invoiceFigures.tax, ledgerTotals.tax);
  assert.equal(invoiceFigures.total, ledgerTotals.total);
});

test('invoice applies the same capped coupon and post-discount GST as the order', function () {
  var items = [{ id: 2, name: 'Coffee', sku: 'BEV-002', hsn: '0901', price: 3000, qty: 1 }];
  var ledgerTotals = pricing.computeTotals(items, 'SAVE10');
  var order = {
    id: 1002,
    date: '28/11/2026',
    customer: 'Walk-in',
    items: items,
    coupon: 'SAVE10',
    subtotal: ledgerTotals.subtotal,
    discount: ledgerTotals.discount,
    tax: ledgerTotals.tax,
    total: ledgerTotals.total
  };

  var invoiceFigures = invoice.computeInvoiceFigures(order);

  assert.equal(ledgerTotals.discount, 150); // configured maximum
  assert.equal(ledgerTotals.tax, 513); // GST is calculated after the ledger discount
  assert.equal(ledgerTotals.total, 3363);
  assert.equal(invoiceFigures.discount, ledgerTotals.discount);
  assert.equal(invoiceFigures.tax, ledgerTotals.tax);
  assert.equal(invoiceFigures.rows[0].lineTax, ledgerTotals.lines[0].tax);
  assert.equal(invoiceFigures.cgst, ledgerTotals.cgst);
  assert.equal(invoiceFigures.sgst, ledgerTotals.sgst);
  assert.equal(invoiceFigures.total, ledgerTotals.total);
});

test('GST reconciliation matches the invoice figures to the billed figures', function () {
  var items = [{ id: 3, name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 1000, qty: 1 }];
  var totals = pricing.computeTotals(items, '');
  var order = {
    id: 1003,
    date: '28/11/2026',
    customer: 'Walk-in',
    items: items,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };

  var reconciliation = reports.getGstReconciliation({ orders: [order] });

  assert.equal(reconciliation.totalChecked, 1);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.rows[0].ledgerTax, 50);
  assert.equal(reconciliation.rows[0].invoiceTax, 50);
  assert.equal(reconciliation.rows[0].delta, 0);
  assert.equal(reconciliation.rows[0].matched, true);
});
