// Cetak kunci publik (tidak rahasia) dari PLAY_SA_JSON di environment, untuk ditanam di aplikasi.
import { deriveKey } from '../src/key.js';
const sa = JSON.parse(process.env.PLAY_SA_JSON || '{}');
console.log('ENT_PUB=' + deriveKey(sa.private_key).pub);
console.log('SA_EMAIL=' + sa.client_email);
