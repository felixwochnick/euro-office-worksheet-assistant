/**
 * The certificate for https://localhost (Word only loads panels over https): a small certificate authority that exists
 * for this one certificate. Its private key is thrown away right after signing, so whoever finds the files later cannot
 * make a certificate for another website that this computer would trust.
 *
 * Node can sign, but not write certificates: the few structures needed (RFC 5280) are encoded here.
 * Limits of the systems: RSA 2048, SHA-256, a subject alternative name, serverAuth and at most 825 days
 * (https://support.apple.com/en-us/103769).
 */
import crypto from 'node:crypto';

export const CA_NAME = 'Worksheet Assistant (this computer only)';

const DAY = 24 * 60 * 60 * 1000;
/** One day less than the limit: both ends count. */
const VALID_DAYS = 824;

function der(tag: number, ...content: Buffer[]): Buffer {
  const body = Buffer.concat(content);
  if (body.length < 0x80) return Buffer.concat([Buffer.from([tag, body.length]), body]);
  const hex = body.length.toString(16);
  const length = Buffer.from(hex.padStart(hex.length + (hex.length % 2), '0'), 'hex');
  return Buffer.concat([Buffer.from([tag, 0x80 | length.length]), length, body]);
}

const sequence = (...items: Buffer[]) => der(0x30, ...items);
const octets = (content: Buffer) => der(0x04, content);
const bits = (content: Buffer, unused = 0) => der(0x03, Buffer.from([unused]), content);
const TRUE = der(0x01, Buffer.from([0xff]));

function oid(id: string): Buffer {
  const [a, b, ...rest] = id.split('.').map(Number);
  const bytes = [a * 40 + b];
  for (const n of rest) {
    const part = [n & 0x7f];
    for (let v = Math.floor(n / 128); v; v = Math.floor(v / 128)) part.unshift((v & 0x7f) | 0x80);
    bytes.push(...part);
  }
  return der(0x06, Buffer.from(bytes));
}

const SHA256_WITH_RSA = sequence(oid('1.2.840.113549.1.1.11'), der(0x05));

const name = (commonName: string) => sequence(der(0x31, sequence(oid('2.5.4.3'), der(0x0c, Buffer.from(commonName, 'utf8')))));

/** UTCTime until 2049, GeneralizedTime from 2050 on. */
function time(d: Date): Buffer {
  const full = d.toISOString().replace(/[-:T]|\.\d+/g, '');
  return d.getUTCFullYear() < 2050 ? der(0x17, Buffer.from(full.slice(2))) : der(0x18, Buffer.from(full));
}

function extension(id: string, value: Buffer, critical = false): Buffer {
  return sequence(oid(id), ...(critical ? [TRUE] : []), octets(value));
}

const basicConstraints = (value: Buffer) => extension('2.5.29.19', value, true);
const keyUsage = (value: Buffer) => extension('2.5.29.15', value, true);
const subjectKeyId = (id: Buffer) => extension('2.5.29.14', octets(id));
const authorityKeyId = (id: Buffer) => extension('2.5.29.35', sequence(der(0x80, id)));

/** SHA-1 of the public key: only a label to find the issuer, as in RFC 5280, 4.2.1.2. */
function keyId(key: crypto.KeyObject): Buffer {
  return crypto.createHash('sha1').update(key.export({ type: 'pkcs1', format: 'der' })).digest();
}

function serial(): Buffer {
  const b = crypto.randomBytes(16);
  b[0] = (b[0] & 0x7f) | 0x40; // positive, and always 16 bytes
  return der(0x02, b);
}

interface Contents {
  issuer: string;
  subject: string;
  from: Date;
  to: Date;
  publicKey: crypto.KeyObject;
  extensions: Buffer[];
}

function sign(c: Contents, issuerKey: crypto.KeyObject): string {
  const body = sequence(
    der(0xa0, der(0x02, Buffer.from([2]))), // version 3
    serial(),
    SHA256_WITH_RSA,
    name(c.issuer),
    sequence(time(c.from), time(c.to)),
    name(c.subject),
    c.publicKey.export({ type: 'spki', format: 'der' }),
    der(0xa3, sequence(...c.extensions)),
  );
  const signed = sequence(body, SHA256_WITH_RSA, bits(crypto.sign('sha256', body, issuerKey)));
  return `-----BEGIN CERTIFICATE-----\n${signed.toString('base64').replace(/(.{64})(?!$)/g, '$1\n')}\n-----END CERTIFICATE-----\n`;
}

export interface Certificate {
  /** What this computer has to trust. */
  ca: string;
  /** The certificate of https://localhost and its private key. */
  cert: string;
  key: string;
  validTo: Date;
}

export function createCertificate(now = new Date()): Certificate {
  const authority = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const server = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  // From yesterday on: the clocks of two programs may differ. Certificates know no milliseconds.
  const from = new Date(Math.floor((now.getTime() - DAY) / 1000) * 1000);
  const to = new Date(from.getTime() + VALID_DAYS * DAY);
  const ca = sign(
    {
      issuer: CA_NAME,
      subject: CA_NAME,
      from,
      to,
      publicKey: authority.publicKey,
      extensions: [
        basicConstraints(sequence(TRUE, der(0x02, Buffer.from([0])))), // may only sign end certificates
        keyUsage(bits(Buffer.from([0x06]), 1)), // keyCertSign, cRLSign
        subjectKeyId(keyId(authority.publicKey)),
      ],
    },
    authority.privateKey,
  );
  const cert = sign(
    {
      issuer: CA_NAME,
      subject: 'localhost',
      from,
      to,
      publicKey: server.publicKey,
      extensions: [
        basicConstraints(sequence()), // not an authority
        keyUsage(bits(Buffer.from([0xa0]), 5)), // digitalSignature, keyEncipherment
        extension('2.5.29.37', sequence(oid('1.3.6.1.5.5.7.3.1'))), // serverAuth
        extension('2.5.29.17', sequence(der(0x82, Buffer.from('localhost')))),
        subjectKeyId(keyId(server.publicKey)),
        authorityKeyId(keyId(authority.publicKey)),
      ],
    },
    authority.privateKey,
  );
  return { ca, cert, key: server.privateKey.export({ type: 'pkcs8', format: 'pem' }) as string, validTo: to };
}
