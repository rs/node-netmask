import { ip2long, long2ip, Netmask4Impl } from './netmask4';
import { ip6bigint, bigint2ip6, Netmask6Impl } from './netmask6';

type NetmaskImpl = Netmask4Impl | Netmask6Impl;

class Netmask {
    base: string;
    mask: string;
    hostmask: string;
    bitmask: number;
    maskLong: number;
    netLong: number;
    size: number;
    first: string;
    last: string;
    broadcast: string | undefined;

    private _impl: NetmaskImpl;

    constructor(net: string, mask?: string | number) {
        if (typeof net !== 'string') {
            throw new Error("Missing `net' parameter");
        }

        // Detect IPv6: check the address part (before any /) for ':'
        const addrPart = net.indexOf('/') !== -1 ? net.substring(0, net.indexOf('/')) : net;
        if (addrPart.indexOf(':') !== -1) {
            this._impl = new Netmask6Impl(net, mask as number | undefined);
        } else {
            this._impl = new Netmask4Impl(net, mask);
        }

        this.base = this._impl.base;
        this.mask = this._impl.mask;
        this.hostmask = this._impl.hostmask;
        this.bitmask = this._impl.bitmask;
        this.size = this._impl.size;
        this.first = this._impl.first;
        this.last = this._impl.last;
        this.broadcast = this._impl.broadcast;

        if (this._impl instanceof Netmask4Impl) {
            this.maskLong = this._impl.maskLong;
            this.netLong = this._impl.netLong;
        } else {
            this.maskLong = 0;
            this.netLong = 0;
        }
    }

    /**
     * Check whether an address or block is contained in this block.
     *
     * IPv4 blocks accept plain IPv4 addresses and IPv4-mapped IPv6 addresses
     * in the `::ffff:0:0/96` range (dotted or hex form) by unwrapping them to
     * IPv4. A mapped CIDR string or Netmask object is contained only when the
     * entire block lies inside both this IPv4 block and the mapped range.
     * IPv6 blocks match IPv6 input only and never accept plain IPv4 addresses.
     * Zone identifiers are validated and stripped; valid native scoped
     * addresses are supported, and a valid zone suffix on a mapped address is
     * stripped before unwrapping. Other cross-family input, and invalid IPv6
     * input on the mapped path (including malformed zone suffixes), returns
     * false; malformed same-family input throws.
     */
    contains(ip: string | Netmask): boolean {
        const rangeIsV6 = this._impl instanceof Netmask6Impl;
        if (typeof ip === 'string') {
            const slashIdx = ip.indexOf('/');
            const addrPart = slashIdx !== -1 ? ip.substring(0, slashIdx) : ip;
            const inputIsV6 = addrPart.indexOf(':') !== -1;
            const crossFamily = inputIsV6 !== rangeIsV6;

            // If it has a '/', it's a CIDR block — wrap it
            if (slashIdx > 0) {
                try {
                    ip = new Netmask(ip);
                } catch (error) {
                    if (crossFamily) {
                        return false;
                    }
                    throw error;
                }
            }
            // IPv4 shorthand (fewer than 4 octets, no colons) — wrap it
            else if (ip.indexOf(':') === -1 && ip.split('.').length !== 4) {
                try {
                    ip = new Netmask(ip);
                } catch (error) {
                    if (crossFamily) {
                        return false;
                    }
                    throw error;
                }
            }
        }
        if (ip instanceof Netmask) {
            // Checking both endpoints also requires a cross-family mapped block
            // to lie entirely inside the ::ffff:0:0/96 mapped range.
            return this.contains(ip.base) && this.contains(ip.broadcast || ip.last);
        }
        // Plain IP string. Reject a different-family address before delegating:
        // the impl parser throws on an other-family address instead of returning a
        // boolean, which would crash callers using contains() as a predicate (#62).
        // Detect the address family the same way the constructor does — a ':' means
        // IPv6.
        const addrIsV6 = (ip as string).indexOf(':') !== -1;
        if (addrIsV6 !== rangeIsV6) {
            if (!rangeIsV6) {
                // Unwrap IPv4-mapped IPv6 addresses (::ffff:0:0/96) to IPv4.
                // Dual-stack servers report IPv4 peers in this form (#69).
                // ip6bigint strictly validates the complete IPv6 input; any
                // invalid group or mixed-address suffix is rejected here.
                let addr: bigint;
                try {
                    addr = ip6bigint(ip as string);
                } catch (error) {
                    return false;
                }
                if ((addr >> 32n) !== 0xffffn) {
                    return false;
                }
                return this._impl.contains(long2ip(Number(addr & 0xffffffffn)));
            }
            return false;
        }
        // Same-family plain IP string — delegate to impl
        return this._impl.contains(ip as string);
    }

    next(count: number = 1): Netmask {
        const nextImpl = this._impl.next(count);
        const result = new Netmask(nextImpl.base, nextImpl.bitmask);
        return result;
    }

    /** @deprecated */
    forEach(fn: (ip: string, long: number, index: number) => void): void {
        this._impl.forEach(fn);
    }

    toString(): string {
        return this._impl.toString();
    }
}

export { Netmask, ip2long, long2ip };
