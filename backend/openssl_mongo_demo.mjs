import fs from 'fs';
import crypto from 'crypto';
import mongoose from 'mongoose';

const CERTS_DIR = '/app/certs';
const MONGO_URI = process.env.MONGO_URI || 'mongodb://mongodb:27017/project_manager_db';

// Схема документа в MongoDB: храним данные и цифровую подпись
const SignedRecordSchema = new mongoose.Schema({
  payload: { type: String, required: true },
  signatureBase64: { type: String, required: true },
  algorithm: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const SignedRecord = mongoose.model('OpensslSignedRecord', SignedRecordSchema);

async function runDemo() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('[DB] Connected to MongoDB:', MONGO_URI);

    const privateKeyPem = fs.readFileSync(`${CERTS_DIR}/ec_keypair.pem`, 'utf8');
    const publicKeyPem = fs.readFileSync(`${CERTS_DIR}/ec_public_key.pem`, 'utf8');

    // 1. Данные, которые поступают в систему / базу (из аргумента командной строки или по умолчанию)
    const customInput = process.argv[2];
    const originalPayload = JSON.stringify({
      project: 'sf_project-manager',
      event: 'audit_record',
      data: customInput || 'default_test_payload',
      timestamp: new Date().toISOString()
    });
    console.log('[INPUT] Payload to sign & store:', originalPayload);

    // 2. Формируем цифровую подпись через OpenSSL/crypto (EC secp521r1 + SHA3-512)
    const signature = crypto.sign('sha3-512', Buffer.from(originalPayload, 'utf8'), privateKeyPem);
    const signatureBase64 = signature.toString('base64');

    // 3. Записываем в MongoDB
    const savedDoc = await SignedRecord.create({
      payload: originalPayload,
      signatureBase64,
      algorithm: 'EC-secp521r1 + SHA3-512'
    });
    console.log('[WRITE] Saved record ID:', savedDoc._id.toString());

    // 4. Считываем из MongoDB и валидируем подпись
    const fetchedDoc = await SignedRecord.findById(savedDoc._id).lean();
    const isValid = crypto.verify(
      'sha3-512',
      Buffer.from(fetchedDoc.payload, 'utf8'),
      publicKeyPem,
      Buffer.from(fetchedDoc.signatureBase64, 'base64')
    );
    console.log('[READ & VERIFY] Signature valid for untouched record:', isValid);

    // 5. Проверка на подмену данных (имитация изменения записи в БД)
    const tamperedPayload = fetchedDoc.payload.replace('audit_record', 'TAMPERED_record');
    const isTamperedValid = crypto.verify(
      'sha3-512',
      Buffer.from(tamperedPayload, 'utf8'),
      publicKeyPem,
      Buffer.from(fetchedDoc.signatureBase64, 'base64')
    );
    console.log('[TAMPER CHECK] Signature valid after payload modification:', isTamperedValid);
  } catch (err) {
    console.error('[ERROR]', err);
  } finally {
    await mongoose.disconnect();
    console.log('[DB] Disconnected.');
  }
}

runDemo();
