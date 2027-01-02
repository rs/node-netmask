function long2ip(long: number): string {
    const a = (long & (0xff << 24)) >>> 24;
    const b = (long & (0xff << 16)) >>> 16;
    const c = (long & (0xff << 8)) >>> 8;
    const d = long & 0xff;
    return [a, b, c, d].join('.');
}

const chr0 = '0'.charCodeAt(0);
const chra = 'a'.charCodeAt(0);
const chrA = 'A'.charCodeAt(0);

function parseNum(s: string): [number, number] {
    let n = 0;
    let base = 10;
    let dmax = '9';
    let i = 0;
    if (s.length > 1 && s[i] === '0') {
        if (s[i + 1] === 'x' || s[i + 1] === 'X') {
            i += 2;
            base = 16;
        } else if ('0' <= s[i + 1] && s[i + 1] <= '9') {
            i++;
            base = 8;
            dmax = '7';
        }
    }
    const start = i;
    while (i < s.length) {
        // Keep the full integer while scanning. Truncating with `>>> 0` on
        // every digit wraps modulo 2^32, so the range check below never sees
        // a value above 0xFFFFFFFF.
        if ('0' <= s[i] && s[i] <= dmax) {
            n = n * base + (s.charCodeAt(i) - chr0);
        } else if (base === 16) {
            if ('a' <= s[i] && s[i] <= 'f') {
                n = n * base + (10 + s.charCodeAt(i) - chra);
            } else if ('A' <= s[i] && s[i] <= 'F') {
                n = n * base + (10 + s.charCodeAt(i) - chrA);
            } else {
                break;
            }
        } else {
            break;
        }
        if (n > 0xFFFFFFFF) {
            throw new Error('too large');
        }
        i++;
    }
    if (i === start) {
        throw new Error('empty octet');
    }
    return [n >>> 0, i];
}

// Prefix lengths must be plain decimal integers. parseInt() would accept
// '24abc' as 24, '0x10' as 0 and 0.1 as 0. NaN makes the caller throw.
// -0 is a real zero prefix; normalize it so bitmask is 0 rather than -0.
function parsePrefixLength(value: string | number): number {
    if (typeof value === 'number') {
        if (!Number.isInteger(value)) {
            return NaN;
        }
        return value === 0 ? 0 : value;
    }
    return /^[0-9]+$/.test(value) ? parseInt(value, 10) : NaN;
}

function ip2long(ip: string): number {
    const b: number[] = [];
    for (let i = 0; i <= 3; i++) {
        if (ip.length === 0) {
            break;
        }
        if (i > 0) {
            if (ip[0] !== '.') {
                throw new Error('Invalid IP');
            }
            ip = ip.substring(1);
        }
        const [n, c] = parseNum(ip);
        ip = ip.substring(c);
        b.push(n);
    }
    if (ip.length !== 0) {
        throw new Error('Invalid IP');
    }
    switch (b.length) {
        case 1:
            if (b[0] > 0xFFFFFFFF) {
                throw new Error('Invalid IP');
            }
            return b[0] >>> 0;
        case 2:
            if (b[0] > 0xFF || b[1] > 0xFFFFFF) {
                throw new Error('Invalid IP');
            }
            return (b[0] << 24 | b[1]) >>> 0;
        case 3:
            if (b[0] > 0xFF || b[1] > 0xFF || b[2] > 0xFFFF) {
                throw new Error('Invalid IP');
            }
            return (b[0] << 24 | b[1] << 16 | b[2]) >>> 0;
        case 4:
            if (b[0] > 0xFF || b[1] > 0xFF || b[2] > 0xFF || b[3] > 0xFF) {
                throw new Error('Invalid IP');
            }
            return (b[0] << 24 | b[1] << 16 | b[2] << 8 | b[3]) >>> 0;
        default:
            throw new Error('Invalid IP');
    }
}

class Netmask4Impl {
    maskLong: number;
    bitmask: number;
    netLong: number;
    size: number;
    base: string;
    mask: string;
    hostmask: string;
    first: string;
    last: string;
    broadcast: string | undefined;

    constructor(net: string, mask?: string | number) {
        if (typeof net !== 'string') {
            throw new Error("Missing `net' parameter");
        }
        // Only null and undefined mean "no mask was given". A truthiness
        // check also swallows 0, -0, NaN, and "", so a numeric /0 became
        // /32 and an empty or NaN mask was silently defaulted.
        let maskStr: string | number;
        if (mask === undefined || mask === null) {
            // split('/', 2) would silently drop everything after a second
            // slash, so '10.0.0.0/24/1' was accepted as '10.0.0.0/24'. The
            // IPv6 parser already rejects a second slash segment.
            const parts = net.split('/', 3);
            if (parts.length > 2) {
                throw new Error("Invalid mask: " + net.substring(net.indexOf('/') + 1));
            }
            net = parts[0];
            maskStr = parts[1] === undefined ? 32 : parts[1];
        } else {
            maskStr = mask;
        }
        if (typeof maskStr === 'string' && maskStr.indexOf('.') > -1) {
            try {
                this.maskLong = ip2long(maskStr);
            } catch (error) {
                throw new Error("Invalid mask: " + maskStr);
            }
            this.bitmask = NaN;
            for (let i = 32; i >= 0; i--) {
                if (this.maskLong === (0xffffffff << (32 - i)) >>> 0) {
                    this.bitmask = i;
                    break;
                }
            }
        } else if (maskStr === '') {
            throw new Error("Invalid mask: empty");
        } else {
            this.bitmask = parsePrefixLength(maskStr);
            this.maskLong = 0;
            if (this.bitmask > 0) {
                this.maskLong = (0xffffffff << (32 - this.bitmask)) >>> 0;
            }
        }

        if (isNaN(this.bitmask) || this.bitmask < 0 || this.bitmask > 32) {
            throw new Error("Invalid mask for ip4: " + maskStr);
        }

        try {
            this.netLong = (ip2long(net) & this.maskLong) >>> 0;
        } catch (error) {
            throw new Error("Invalid net address: " + net);
        }

        this.size = Math.pow(2, 32 - this.bitmask);
        this.base = long2ip(this.netLong);
        this.mask = long2ip(this.maskLong);
        this.hostmask = long2ip(~this.maskLong);
        this.first = this.bitmask <= 30 ? long2ip(this.netLong + 1) : this.base;
        this.last = this.bitmask <= 30 ? long2ip(this.netLong + this.size - 2) : long2ip(this.netLong + this.size - 1);
        this.broadcast = this.bitmask <= 30 ? long2ip(this.netLong + this.size - 1) : undefined;
    }

    contains(ip: string | Netmask4Impl): boolean {
        if (typeof ip === 'string' && (ip.indexOf('/') > 0 || ip.split('.').length !== 4)) {
            ip = new Netmask4Impl(ip);
        }
        if (ip instanceof Netmask4Impl) {
            return this.contains(ip.base) && this.contains((ip.broadcast || ip.last));
        } else {
            return (ip2long(ip as string) & this.maskLong) >>> 0 === (this.netLong & this.maskLong) >>> 0;
        }
    }

    next(count: number = 1): Netmask4Impl {
        return new Netmask4Impl(long2ip(this.netLong + (this.size * count)), this.mask);
    }

    forEach(fn: (ip: string, long: number, index: number) => void): void {
        let long = ip2long(this.first);
        const lastLong = ip2long(this.last);
        let index = 0;
        while (long <= lastLong) {
            fn(long2ip(long), long, index);
            index++;
            long++;
        }
    }

    toString(): string {
        return this.base + "/" + this.bitmask;
    }
}

export { ip2long, long2ip, parsePrefixLength, Netmask4Impl };
