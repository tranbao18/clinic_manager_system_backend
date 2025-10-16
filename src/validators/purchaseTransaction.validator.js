import { body, param } from 'express-validator';
export const createPurchaseTransaction = [
  body('import_id').isMongoId(),
  body('payment_method').isString(),
  body('amount').isFloat({ gt: 0 }),
  body('date').isISO8601().toDate(),
  body('accountant_id').isMongoId()
];

export const updatePurchaseTransaction = [
  param('id').isMongoId(),
  body('amount').optional().isFloat({ gt: 0 })
];
