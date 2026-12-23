// Oyun kapağı üretir: kare görseli 640×640 WebP yapıp assets/covers/ içine yazar.
// Kullanım: node scripts/build-covers.mjs <görsel> <ad>   (ör. kapak.png parkur-v2)
// Kapakların adresinde ?v= yoktur; değişen kapak yeni adla (-v2, -v3) eklenir ki önbellekte eskisi kalmasın.
import path from 'node:path';
import sharp from 'sharp';

const [source, name] = process.argv.slice(2);
if (!source || !/^[a-z0-9-]+$/.test(name ?? '')) throw new Error('Kullanım: node scripts/build-covers.mjs <görsel> <ad>');
const { width, height } = await sharp(source).metadata();
if (width !== height || width < 640) throw new Error(`Görsel kare ve en az 640 piksel olmalı (${width}×${height}).`);
const target = path.join(import.meta.dirname, '..', 'assets', 'covers', `${name}.webp`);
const { size } = await sharp(source).resize(640, 640).webp({ quality: 88 }).toFile(target);
console.log(`${name}.webp yazıldı (${Math.round(size / 1024)} KB).`);
