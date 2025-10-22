import { body, param } from 'express-validator';

export default class MedicineValidator {
  static createMedicine() {
    return [
      body('name').isString().notEmpty(),
      body('category').isString(),
      body('unit').isString(),
      body('price').isFloat({ gt: 0 })
    ];
  }

  static updateMedicine() {
    return [
      param('id').isMongoId(),
      body('price').optional().isFloat({ gt: 0 })
    ];
  }
}