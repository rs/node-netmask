import * as assert from 'assert';
import { Netmask } from '../dist/netmask';

describe('Netmask IPv6 parsing', () => {
    it('parses CIDR notation', () => {
        const block = new Netmask('2001:db8::/32');
        assert.strictEqual(block.bitmask, 32);
        assert.strictEqual(block.base, '2001:db8::');
    });
    it('defaults to /128 without prefix', () => {
        const block = new Netmask('::1');
        assert.strictEqual(block.bitmask, 128);
        assert.strictEqual(block.base, '::1');
    });
    it('accepts mask as second argument', () => {
        const block = new Netmask('2001:db8::', 32);
        assert.strictEqual(block.bitmask, 32);
    });
    it('accepts a numeric 0 prefix', () => {
        const block = new Netmask('2001:db8::', 0);
        assert.strictEqual(block.toString(), '::/0');
        assert.strictEqual(block.bitmask, 0);
    });
    it('treats -0 as prefix 0', () => {
        const block = new Netmask('2001:db8::', -0);
        assert.strictEqual(block.toString(), '::/0');
        assert.strictEqual(block.bitmask, 0);
    });
    it('throws on invalid address', () => {
        assert.throws(() => new Netmask('garbage::/64'), Error);
    });
    it('throws on a group with trailing non-hex characters', () => {
        assert.throws(() => new Netmask('2001:db8::1g'), /Invalid IPv6/);
    });
    it('throws on a signed or spaced group', () => {
        assert.throws(() => new Netmask('2001:db8::+1'), /Invalid IPv6/);
        assert.throws(() => new Netmask('2001:db8::-0'), /Invalid IPv6/);
        assert.throws(() => new Netmask('2001:db8:: 1'), /Invalid IPv6/);
        assert.throws(() => new Netmask('2001:db8::1 '), /Invalid IPv6/);
    });
    it('throws on a 0x-prefixed group', () => {
        assert.throws(() => new Netmask('2001:db8::0x1'), /Invalid IPv6/);
    });
    it('still accepts plain hexadecimal groups', () => {
        assert.strictEqual(new Netmask('2001:db8::1').base, '2001:db8::1');
        assert.strictEqual(new Netmask('2001:DB8::ABCD').base, '2001:db8::abcd');
        assert.strictEqual(new Netmask('::ffff:192.168.1.1').base, '::ffff:c0a8:101');
    });
    it('throws on bitmask > 128', () => {
        assert.throws(() => new Netmask('::1/129'), Error);
    });
    it('throws on negative bitmask', () => {
        assert.throws(() => new Netmask('::1', -1), Error);
    });
    it('requires well-formed compression to stand for at least one group', () => {
        assert.strictEqual(new Netmask('::').base, '::');
        assert.strictEqual(new Netmask('::1').base, '::1');
        assert.strictEqual(new Netmask('2001:db8::1').base, '2001:db8::1');

        assert.throws(() => new Netmask('2001:db8:::/32'), /Invalid IPv6/);
        assert.throws(() => new Netmask(':::1'), /Invalid IPv6/);
        assert.throws(() => new Netmask('2001:::1'), /Invalid IPv6/);
        assert.throws(() => new Netmask('2001::db8::1'), /Invalid IPv6/);
        assert.throws(() => new Netmask('1:2:3:4:5:6:7:8::'), /Invalid IPv6/);
        assert.throws(() => new Netmask('1:2:3:4:5:6:7:8::/64'), /Invalid IPv6/);
        assert.throws(() => new Netmask('::ffff:10.0.0.7::'), /Invalid IPv6/);
        assert.throws(() => new Netmask('::ffff:10.0.0.7::/128'), /Invalid IPv6/);
    });

    describe('mixed-address suffix validation', () => {
        const invalid = [
            '::ffff:a00g:7',
            '::ffff:10.0.0',
            '::ffff:012.0.0.7',
            '::ffff:0x0a.0.0.7',
            '::ffff:10.0.0.010',
            '::ffff:10.0.0.007',
            '::ffff:10.0.0.7.8',
            '::ffff:10.0.0.7:1',
            '::ffff:10.0.0.7::',
            '::ffff:10.0.0.7garbage',
            '::ffff:10.0.0.256',
        ];
        invalid.forEach((addr) => {
            it(`rejects '${addr}'`, () => {
                assert.throws(() => new Netmask(addr), /Invalid IPv6/);
            });
        });

        it('accepts valid hex groups and dotted mixed forms', () => {
            assert.strictEqual(new Netmask('::ffff:a00:7').base, '::ffff:a00:7');
            assert.strictEqual(new Netmask('::ffff:10.0.0.7').base, '::ffff:a00:7');
            assert.strictEqual(new Netmask('0:0:0:0:0:ffff:10.0.0.7').base, '::ffff:a00:7');
        });
    });

    describe('zone identifiers', () => {
        it('strips valid zone identifiers from native IPv6 addresses', () => {
            assert.strictEqual(new Netmask('fe80::1%eth0').base, 'fe80::1');
            assert.strictEqual(new Netmask('fe80::1%eth0/64').base, 'fe80::');
            assert.strictEqual(new Netmask('fe80::1%1').base, 'fe80::1');
        });

        it('supports valid native zones in contains()', () => {
            const block = new Netmask('fe80::/10');
            assert.strictEqual(block.contains('fe80::1%eth0'), true);
            assert.throws(() => block.contains('fe80::1%'), /Invalid IPv6/);
        });

        const invalidZones = [
            'fe80::1%',
            'fe80::1%eth0%extra',
            'fe80::1%eth 0',
            'fe80::1%eth0 ',
            'fe80::1%[eth0]',
        ];
        invalidZones.forEach((addr) => {
            it(`rejects malformed zone '${addr}'`, () => {
                assert.throws(() => new Netmask(addr), /Invalid IPv6/);
            });
        });
    });
});

describe('Netmask IPv6 properties', () => {
    describe('2001:db8::/32', () => {
        const block = new Netmask('2001:db8::/32');

        it('base', () => assert.strictEqual(block.base, '2001:db8::'));
        it('bitmask', () => assert.strictEqual(block.bitmask, 32));
        it('size', () => assert.strictEqual(block.size, 2 ** 96));
        it('first equals base', () => assert.strictEqual(block.first, block.base));
        it('last', () => assert.strictEqual(block.last, '2001:db8:ffff:ffff:ffff:ffff:ffff:ffff'));
        it('broadcast is undefined', () => assert.strictEqual(block.broadcast, undefined));
    });

    describe('::1/128', () => {
        const block = new Netmask('::1/128');

        it('base', () => assert.strictEqual(block.base, '::1'));
        it('size is 1', () => assert.strictEqual(block.size, 1));
        it('first equals last', () => assert.strictEqual(block.first, block.last));
    });

    describe('::/0', () => {
        const block = new Netmask('::/0');

        it('base', () => assert.strictEqual(block.base, '::'));
        it('size is 2^128', () => assert.strictEqual(block.size, 2 ** 128));
        it('last is all ones', () => assert.strictEqual(block.last, 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'));
    });

    describe('fe80::/10', () => {
        const block = new Netmask('fe80::/10');

        it('base', () => assert.strictEqual(block.base, 'fe80::'));
        it('bitmask', () => assert.strictEqual(block.bitmask, 10));
    });
});

describe('Netmask IPv6 contains', () => {
    const block = new Netmask('2001:db8::/32');

    it('contains an IP in the block', () => {
        assert.ok(block.contains('2001:db8::1'));
    });
    it('contains the base address', () => {
        assert.ok(block.contains('2001:db8::'));
    });
    it('contains the last address', () => {
        assert.ok(block.contains('2001:db8:ffff:ffff:ffff:ffff:ffff:ffff'));
    });
    it('does not contain an IP outside the block', () => {
        assert.ok(!block.contains('2001:db9::1'));
    });
    it('does not contain a different network', () => {
        assert.ok(!block.contains('fe80::1'));
    });
    it('contains a sub-block', () => {
        assert.ok(block.contains('2001:db8:1::/48'));
    });
    it('contains a sub-block as Netmask object', () => {
        const sub = new Netmask('2001:db8:abcd::/48');
        assert.ok(block.contains(sub));
    });
    it('does not contain a larger block', () => {
        assert.ok(!block.contains('2001:db8::/16'));
    });
    it('does not contain an overlapping block outside', () => {
        assert.ok(!block.contains('2001:db9::/32'));
    });
});

describe('Netmask IPv6 next', () => {
    it('returns the next block', () => {
        const block = new Netmask('2001:db8::/32');
        const next = block.next();
        assert.strictEqual(next.toString(), '2001:db9::/32');
    });
    it('returns the previous block with count=-1', () => {
        const block = new Netmask('2001:db9::/32');
        const prev = block.next(-1);
        assert.strictEqual(prev.toString(), '2001:db8::/32');
    });
    it('skips multiple blocks', () => {
        const block = new Netmask('2001:db8::/32');
        const skip = block.next(2);
        assert.strictEqual(skip.toString(), '2001:dba::/32');
    });
});

describe('Netmask IPv6 forEach', () => {
    it('iterates over a /126 block (4 addresses)', () => {
        const block = new Netmask('2001:db8::0/126');
        const collected: string[] = [];
        block.forEach((ip) => { collected.push(ip); });
        assert.strictEqual(collected.length, 4);
        assert.strictEqual(collected[0], '2001:db8::');
        assert.strictEqual(collected[3], '2001:db8::3');
    });

    it('iterates over a /128 block (1 address)', () => {
        const block = new Netmask('::1/128');
        let count = 0;
        block.forEach(() => { count++; });
        assert.strictEqual(count, 1);
    });
});

describe('Netmask IPv6 toString', () => {
    it('formats as base/bitmask', () => {
        assert.strictEqual(new Netmask('2001:db8::/32').toString(), '2001:db8::/32');
    });
    it('formats loopback', () => {
        assert.strictEqual(new Netmask('::1/128').toString(), '::1/128');
    });
});

describe('Netmask IPv6 edge cases', () => {
    it('handles IPv4-mapped addresses', () => {
        const block = new Netmask('::ffff:192.168.1.0/120');
        assert.ok(block.contains('::ffff:192.168.1.1'));
        assert.ok(!block.contains('::ffff:192.168.2.1'));
    });
    it('masks off host bits in constructor', () => {
        const block = new Netmask('2001:db8::1/32');
        assert.strictEqual(block.base, '2001:db8::');
    });
});
