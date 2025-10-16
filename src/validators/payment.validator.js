import { body, param } from 'express-validator';
export const createPayment = [
  body('invoice_id').isMongoId(),
  body('method').isString(),
  body('amount').isFloat({ gt: 0 }),
  body('date').isISO8601().toDate()
];

export const updatePayment = [
  param('id').isMongoId(),
  body('amount').optional().isFloat({ gt: 0 })
];
