/**
 * Cryptographic security utilities using Web Crypto API
 * Compliant with modern web standards and works seamlessly online and offline
 */

export async function hashPassword(password: string): Promise<string> {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');
  
  const enc = new TextEncoder();
  const passwordData = enc.encode(`${saltHex}:${password}`);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', passwordData);
  const hashHex = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
  
  return `${saltHex}:${hashHex}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;
  
  // If storedHash is not yet hashed (legacy seed transition), verify directly
  if (!storedHash.includes(':')) {
    return password === storedHash;
  }
  
  const [saltHex, expectedHashHex] = storedHash.split(':');
  if (!saltHex || !expectedHashHex) return false;
  
  const enc = new TextEncoder();
  const passwordData = enc.encode(`${saltHex}:${password}`);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', passwordData);
  const computedHashHex = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
  
  return computedHashHex === expectedHashHex;
}