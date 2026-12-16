import { describe, expect, it } from 'vitest';

import { CanonicalizationError, canonicalJson, sha256Hex } from '../src/index.js';

describe('canonical serialization', () => {
  it('sorts the keys of an object so equal content serializes equally', () => {
    expect(canonicalJson({ b: 1, a: { d: 4, c: 3 } })).toBe('{"a":{"c":3,"d":4},"b":1}');
    expect(canonicalJson({ a: { c: 3, d: 4 }, b: 1 })).toBe(
      canonicalJson({ b: 1, a: { d: 4, c: 3 } }),
    );
  });

  it('keeps the order of the entries of an array', () => {
    expect(canonicalJson([3, 1, 2])).toBe('[3,1,2]');
  });

  it('escapes the strings the way JSON does', () => {
    expect(canonicalJson({ text: 'a"b\\c\n' })).toBe('{"text":"a\\"b\\\\c\\n"}');
  });

  it('rejects the values JSON cannot carry without loss', () => {
    const rejected: readonly unknown[] = [
      undefined,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      1n,
      () => 1,
      Symbol('value'),
    ];

    for (const value of rejected) {
      expect(() => canonicalJson({ value })).toThrow(CanonicalizationError);
    }
  });

  it('rejects a value that is not a plain object', () => {
    expect(() => canonicalJson({ when: new Date(0) })).toThrow(CanonicalizationError);
    expect(() => canonicalJson({ when: new Map() })).toThrow(CanonicalizationError);
  });

  it('names the path of the value it rejects', () => {
    let caught: unknown;

    try {
      canonicalJson({ a: { b: [1, undefined] } });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CanonicalizationError);
    expect((caught as CanonicalizationError).path).toBe('$.a.b[1]');
    expect((caught as CanonicalizationError).message).toBe(
      'Invalid canonical value at "$.a.b[1]": undefined cannot be represented, use null instead',
    );
  });

  it('rejects a circular structure', () => {
    const value: Record<string, unknown> = {};
    value['self'] = value;

    expect(() => canonicalJson(value)).toThrow(CanonicalizationError);
  });

  it('rejects a value that is neither an object nor an array', () => {
    expect(() => canonicalJson('text')).toThrow(CanonicalizationError);
    expect(() => canonicalJson(7)).toThrow(CanonicalizationError);
    expect(() => canonicalJson(null)).toThrow(CanonicalizationError);
  });
});

describe('sha-256 hashing', () => {
  it('matches the digest of the node crypto implementation', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('hashes the empty string', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('returns a new digest for every call', () => {
    expect(sha256Hex('abc')).toBe(sha256Hex('abc'));
    expect(sha256Hex('abc')).not.toBe(sha256Hex('abd'));
  });
});
