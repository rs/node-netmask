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
        assert.strictEqual(new Netmask('10.0.0.0/8').contains('64:ff9b::10.0.0.7'), false);
        assert.strictEqual(new Netmask('10.0.0.0/8').contains('::10.0.0.7'), false);
        assert.strictEqual(new Netmask('10.0.0.0/8').contains('::ffff:0:10.0.0.7'), false);
        assert.strictEqual(new Netmask('10.0.0.0/8').contains('::ffff:not-an-ip'), false);
    });

    it('returns false for syntactically invalid IPv6 groups on the mapped path', () => {
        const block = new Netmask('10.0.0.0/8');
        const invalid = [
            // parseInt(..., 16) would previously truncate these to in-range values.
            '::ffff:a00g:7',
            '::ffff:a00x:7',
            '::ffff:+a00:7',
            '::ffff:a00 :7',
            '::ffff: a00:7',
            '::ffff:0x0a:7',
            '::ffff:12345:7',
            '::ffff:zzzz:7',
        ];
        invalid.forEach((input) => {
            assert.strictEqual(block.contains(input), false, input);
        });
    });

    it('returns false for invalid mixed-address suffixes on the mapped path', () => {
        const block = new Netmask('10.0.0.0/8');
        const invalid = [
            // Shorthand, octal, hex, and leading-zero IPv4 suffixes used to be
            // accepted by ip2long and could map into the range.
            '::ffff:10.0.0',
            '::ffff:012.0.0.7',
            '::ffff:0x0a.0.0.7',
            '::ffff:10.0.0.010',
            '::ffff:10.0.0.007',
            // Extra components or characters after the embedded IPv4 suffix.
            '::ffff:10.0.0.7.8',
            '::ffff:10.0.0.7:1',
            '::ffff:10.0.0.7::',
            '::ffff:10.0.0.7garbage',
            '::ffff:10.0.0.256',
        ];
        invalid.forEach((input) => {
            assert.strictEqual(block.contains(input), false, input);
        });
    });

    it('handles mapped CIDR strings inside and outside the IPv4 range', () => {
        const block = new Netmask('10.0.0.0/8');
        assert.strictEqual(block.contains('::ffff:10.1.0.0/112'), true);
        assert.strictEqual(block.contains('::ffff:10.0.0.7/128'), true);
        assert.strictEqual(block.contains('::ffff:11.0.0.0/112'), false);
        // ::ffff:10.0.0.0/103 is IPv4 10.0.0.0/7, covering 10/8 and 11/8.
        assert.strictEqual(block.contains('::ffff:10.0.0.0/103'), false);
    });

    it('handles mapped Netmask objects inside and outside the IPv4 range', () => {
        const block = new Netmask('10.0.0.0/8');
        assert.strictEqual(block.contains(new Netmask('::ffff:10.1.0.0/112')), true);
        assert.strictEqual(block.contains(new Netmask('::ffff:10.0.0.7/128')), true);
        assert.strictEqual(block.contains(new Netmask('::ffff:11.0.0.0/112')), false);
        assert.strictEqual(block.contains(new Netmask('::ffff:10.0.0.0/103')), false);
    });

    it('handles the full mapped range and blocks extending outside it', () => {
        const all = new Netmask('0.0.0.0/0');
        const block = new Netmask('10.0.0.0/8');
        // The exact mapped range maps to all IPv4 addresses.
        assert.strictEqual(all.contains('::ffff:0:0/96'), true);
        assert.strictEqual(all.contains(new Netmask('::ffff:0:0/96')), true);
        // ::ffff:0:0/95 starts at ::fffe:0:0, outside the mapped prefix.
        assert.strictEqual(all.contains('::ffff:0:0/95'), false);
        assert.strictEqual(all.contains(new Netmask('::ffff:0:0/95')), false);
        assert.strictEqual(block.contains('::ffff:0:0/95'), false);
        assert.strictEqual(block.contains(new Netmask('::ffff:0:0/95')), false);
        assert.strictEqual(block.contains('::ffff:0:0/96'), false);
        assert.strictEqual(block.contains(new Netmask('::ffff:0:0/96')), false);
    });

    it('IPv6 ranges treat mapped addresses as IPv6, not plain IPv4', () => {
        const mapped = new Netmask('::ffff:0:0/96');
        assert.strictEqual(mapped.contains('::ffff:10.0.0.7'), true);
        assert.strictEqual(mapped.contains('::ffff:10.0.0.0/104'), true);
        assert.strictEqual(mapped.contains(new Netmask('::ffff:10.0.0.0/104')), true);
        assert.strictEqual(mapped.contains('10.0.0.7'), false);
    });

    it('returns false for malformed CIDR strings of the other family', () => {
        const block = new Netmask('10.0.0.0/8');
        assert.strictEqual(block.contains('::ffff:a00g:7/128'), false);
        assert.strictEqual(block.contains('::ffff:10.0.0.7/999'), false);
        assert.strictEqual(new Netmask('fc00::/7').contains('192.168.1.0/33'), false);
        // Same-family malformed CIDR input still throws.
        assert.throws(() => block.contains('10.0.0.0/33'));
    });

    it('rejects malformed compression before mapped contains parsing', () => {
        const block = new Netmask('10.0.0.0/8');
        assert.strictEqual(block.contains(':::ffff:10.0.0.7'), false);
        assert.strictEqual(block.contains('2001:::10.0.0.7'), false);
        assert.strictEqual(block.contains(':::ffff:10.0.0.7/128'), false);

        assert.strictEqual(block.contains('::ffff:10.0.0.7'), true);
        assert.strictEqual(block.contains('::ffff:10.0.0.7/128'), true);
    });

    it('handles valid and malformed zone identifiers on mapped addresses', () => {
        const block = new Netmask('10.0.0.0/8');
        assert.strictEqual(block.contains('::ffff:10.0.0.7%eth0'), true);
        assert.strictEqual(block.contains('::ffff:10.0.0.7%1'), true);
        assert.strictEqual(block.contains('::ffff:10.0.0.7%en0.100'), true);
        assert.strictEqual(block.contains('::ffff:11.0.0.7%eth0'), false);
        assert.strictEqual(block.contains('::ffff:10.0.0.7%'), false);
        assert.strictEqual(block.contains('::ffff:10.0.0.7%eth0%extra'), false);
        assert.strictEqual(block.contains('::ffff:10.0.0.7%eth 0'), false);
        assert.strictEqual(block.contains('::ffff:10.0.0.7%eth0 '), false);
        assert.strictEqual(block.contains('::ffff:10.0.0.7%[eth0]'), false);
    });

    it('handles zone identifiers in mapped CIDR strings and Netmask objects', () => {
        const block = new Netmask('10.0.0.0/8');
        assert.strictEqual(block.contains('::ffff:10.1.0.0%eth0/112'), true);
        assert.strictEqual(block.contains('::ffff:10.1.0.0%/112'), false);
        assert.strictEqual(block.contains(new Netmask('::ffff:10.1.0.0%eth0/112')), true);
    });

    it('preserves valid native IPv6 scope usage', () => {
        assert.strictEqual(new Netmask('fe80::/10').contains('fe80::1%eth0'), true);
        assert.strictEqual(new Netmask('::ffff:0:0/96').contains('::ffff:10.0.0.7%eth0'), true);
        assert.throws(() => new Netmask('fe80::/10').contains('fe80::1%'), /Invalid IPv6/);
    });
});
