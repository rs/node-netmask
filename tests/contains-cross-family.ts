import * as assert from 'assert';
import { Netmask } from '../dist/netmask';

// Regression tests for #62: contains() must return a boolean for a
// validly-formatted address of the other family instead of throwing a
// low-level parser error.
describe('Netmask contains cross-family', () => {
    it('IPv4 range does not contain an IPv4-mapped IPv6 address', () => {
        const block = new Netmask('0.0.0.0/8');
        assert.strictEqual(block.contains('::ffff:127.0.0.1'), false);
    });

    it('IPv6 range does not contain an IPv4 address', () => {
        const block = new Netmask('fc00::/7');
        assert.strictEqual(block.contains('10.0.0.1'), false);
    });

    it('IPv4 range still contains a same-family IPv4 address', () => {
        const block = new Netmask('10.0.0.0/8');
        assert.strictEqual(block.contains('10.0.0.1'), true);
    });

    it('IPv6 range still contains a same-family IPv6 address', () => {
        const block = new Netmask('fc00::/7');
        assert.strictEqual(block.contains('fc00::1'), true);
    });
});

// Regression tests for #69: IPv4 ranges must unwrap IPv4-mapped IPv6
// addresses (::ffff:0:0/96), which Node.js reports for IPv4 peers on
// dual-stack sockets.
describe('Netmask contains IPv4-mapped IPv6', () => {
    it('contains an IPv4-mapped IPv6 address in dotted form', () => {
        assert.strictEqual(new Netmask('10.0.0.0/8').contains('::ffff:10.0.0.7'), true);
        assert.strictEqual(new Netmask('127.0.0.0/8').contains('::ffff:127.0.0.1'), true);
    });

    it('contains an IPv4-mapped IPv6 address in hex form', () => {
        assert.strictEqual(new Netmask('10.0.0.0/8').contains('::ffff:a00:7'), true);
    });

    it('does not contain an IPv4-mapped IPv6 address outside the range', () => {
        assert.strictEqual(new Netmask('10.0.0.0/8').contains('::ffff:11.0.0.7'), false);
        assert.strictEqual(new Netmask('10.0.0.0/8').contains('::ffff:b00:7'), false);
    });

    it('does not unwrap other IPv6 addresses or throw on malformed ones', () => {
        assert.strictEqual(new Netmask('10.0.0.0/8').contains('2001:db8::1'), false);
        assert.strictEqual(new Netmask('10.0.0.0/8').contains('::ffff:not-an-ip'), false);
    });
});
