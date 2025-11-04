import { encryptField, decryptField } from '../utils/cryptoField.js';

export default function fieldEncryptPlugin(schema, options) {
  // options = { fields: ['address','phone'], getKey: () => Buffer }
  const fields = options.fields || [];
  const getKey = options.getKey; // async or sync function returning Buffer(32)

  // trước save: mã hóa các field nếu là plaintext string
  schema.pre('save', async function(next) {
    try {
      const key = await getKey();
      for (const f of fields) {
        if (!this.isModified(f)) continue;
        const val = this.get(f);
        if (val == null) continue;
        const enc = encryptField(val, key);
        // lưu dạng object để dễ lấy ra (mongodb sẽ store nested doc)
        this.set(f, enc);
      }
      next();
    } catch (err) { next(err); }
  });

  // sau find/init: giải mã tự động khi trả về app
  function decryptDoc(doc) {
    return (async () => {
      const key = await getKey();
      for (const f of fields) {
        const stored = doc.get ? doc.get(f) : doc[f];
        if (!stored || !stored.ciphertext) continue;
        try {
          const plain = decryptField(stored, key);
          if (doc.set) doc.set(f, plain);
          else doc[f] = plain;
        } catch (e) {
          // nếu giải mã thất bại, để nguyên hoặc log
          console.error('Decrypt failed for field', f, e.message);
        }
      }
    })();
  }

  schema.post('init', function() { decryptDoc(this); });
  schema.post('findOne', function(doc) { if (doc) decryptDoc(doc); });
  schema.post('find', function(docs) { docs.forEach(d => decryptDoc(d)); });
}