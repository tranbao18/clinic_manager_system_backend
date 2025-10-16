import { body, param } from 'express-validator';
export const createInvoice = [
  body('patient_id').isMongoId(),
  body('appointment_id').isMongoId(),
  body('total_amount').isFloat({ gt: 0 }),
  body('status').optional().isIn(['Unpaid','Paid','Partial'])
];

export const updateInvoice = [
  param('id').isMongoId(),
  body('status').optional().isIn(['Unpaid','Paid','Partial'])
];
