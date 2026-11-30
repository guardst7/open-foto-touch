const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Core = require('../core.js');

const fixture = fs.readFileSync(path.join(__dirname, 'fixtures', 'synthetic_d5100.nef'));

test('opens a TIFF-based Nikon NEF and locates the embedded JPEG preview', () => {
  const parsed = Core.parseTiff(fixture, 0);
  assert.equal(parsed.make, 'Nikon');
  assert.equal(parsed.model, 'NIKON D5100');
  assert.ok(parsed.preview, 'preview candidate is returned');
  assert.ok(parsed.preview.bytes.length > 1000);
  assert.equal(parsed.preview.bytes[0], 0xff);
  assert.equal(parsed.preview.bytes[1], 0xd8);
});

test('reads common exposure details and Nikon MakerNote values', () => {
  const parsed = Core.parseTiff(fixture, 0);
  const fields = Object.fromEntries(parsed.metadata.map(x => [x.label, x.value]));
  assert.equal(fields.Camera, 'Nikon NIKON D5100');
  assert.equal(fields['Date taken'], '2012:06:15 14:32:08');
  assert.equal(fields.Exposure, '1/125 s');
  assert.equal(fields.Aperture, 'f/5.6');
  assert.equal(fields.ISO, '400');
  const maker = Object.fromEntries(parsed.nikonSettings.map(x => [x.name, x.value]));
  assert.equal(maker['Camera white balance'], 'Auto');
  assert.equal(maker['In-camera sharpening'], '3');
  assert.equal(maker['Image quality'], 'RAW');
  assert.equal(maker['Nikon ISO'], '400');
});

test('parses a JPEG even when it has no EXIF block', () => {
  const jpeg = fs.readFileSync(path.join(__dirname, 'fixtures', 'preview.jpg'));
  const parsed = Core.parseJpegMetadata(jpeg);
  assert.ok(parsed.preview);
  assert.equal(parsed.preview.bytes.length, jpeg.length);
  assert.equal(parsed.metadata.length, 0);
});

test('injects an EXIF APP1 segment into a newly encoded JPEG and normalizes orientation', () => {
  const jpeg = fs.readFileSync(path.join(__dirname, 'fixtures', 'preview.jpg'));
  // Small TIFF with a single Orientation=6 entry.
  const tiff = Buffer.from([
    0x49,0x49,0x2a,0x00,0x08,0x00,0x00,0x00,
    0x01,0x00,
    0x12,0x01,0x03,0x00,0x01,0x00,0x00,0x00,0x06,0x00,0x00,0x00,
    0x00,0x00,0x00,0x00
  ]);
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const length = payload.length + 2;
  const app1 = Buffer.concat([Buffer.from([0xff,0xe1,(length >> 8)&255,length&255]), payload]);
  const result = Core.injectExif(jpeg, app1);
  assert.equal(result[0], 0xff);
  assert.equal(result[1], 0xd8);
  const found = Core.findExifApp1(result);
  assert.ok(found);
  const orientPos = 2 + 10 + 8 + 2 + 8;
  assert.equal(result[orientPos], 0x01);
  assert.equal(result[orientPos + 1], 0x00);
});

test('exposure adjustment raises pixel levels while preserving alpha', () => {
  const imageData = { data: new Uint8ClampedArray([80, 100, 120, 255, 40, 50, 60, 127]) };
  Core.adjustPixels(imageData, { exposure: 1 });
  assert.deepEqual(Array.from(imageData.data), [160, 200, 240, 255, 80, 100, 120, 127]);
});

test('adjustment processing clamps values to the display range', () => {
  const imageData = { data: new Uint8ClampedArray([250, 250, 250, 255, 4, 4, 4, 255]) };
  Core.adjustPixels(imageData, { exposure: 3, brightness: 100, contrast: 100, temperature: 100, tint: -100, saturation: 100, highlights: 100, shadows: 100 });
  assert.ok(Array.from(imageData.data).every((v, i) => i % 4 === 3 || (v >= 0 && v <= 255)));
  assert.equal(imageData.data[3], 255);
  assert.equal(imageData.data[7], 255);
});

test('Monochrome tone preset produces neutral grayscale pixels', () => {
  const imageData = { data: new Uint8ClampedArray([100, 150, 200, 255]) };
  Core.adjustPixels(imageData, { pictureControl: 'Monochrome' });
  assert.equal(imageData.data[0], imageData.data[1]);
  assert.equal(imageData.data[1], imageData.data[2]);
});
