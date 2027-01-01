Netmask
=======

The Netmask class parses and understands IPv4 and IPv6 CIDR blocks so they can be explored and compared. This module is highly inspired by Perl [Net::Netmask](http://search.cpan.org/dist/Net-Netmask/) module.

Synopsis
--------

### IPv4

```js
var Netmask = require('netmask').Netmask

var block = new Netmask('10.0.0.0/12');
block.base;                     // 10.0.0.0
block.mask;                     // 255.240.0.0
block.bitmask;                  // 12
block.hostmask;                 // 0.15.255.255
block.broadcast;                // 10.15.255.255
block.size;                     // 1048576
block.first;                    // 10.0.0.1
block.last;                     // 10.15.255.254

block.contains('10.0.8.10');    // true
block.contains('10.8.0.10');    // true
block.contains('192.168.1.20'); // false

block.next()                    // Netmask('10.16.0.0/12')
```

### IPv6

```js
var Netmask = require('netmask').Netmask

var block = new Netmask('2001:db8::/32');
block.base;                     // 2001:db8::
block.bitmask;                  // 32
block.first;                    // 2001:db8::
block.last;                     // 2001:db8:ffff:ffff:ffff:ffff:ffff:ffff

block.contains('2001:db8::1');  // true
block.contains('2001:db9::1');  // false

block.next()                    // Netmask('2001:db9::/32')
```

Constructing
------------

Netmask objects are created with an IP address and optionally a mask. The IP version is detected automatically. There are many forms that are recognized:

### IPv4

```
'216.240.32.0/24'               // The preferred form.
'216.240.32.0/255.255.255.0'
'216.240.32.0', '255.255.255.0'
'216.240.32.0', 0xffffff00
'216.240.32.4'                  // A /32 block.
'0330.0360.040.04'              // Octal form
'0xd8.0xf0.0x20.0x4'           // Hex form
```

### IPv6

```
'2001:db8::/32'                 // The preferred form.
'2001:db8::', 32
'::1'                           // A /128 block.
'::ffff:192.168.1.1/120'       // Mixed IPv4-mapped form.
'fe80::1%eth0'                  // Zone IDs are stripped.
```

API
---

- `.base`: The base address of the network block as a string (eg: 216.240.32.0 or 2001:db8::). Base does not give an indication of the size of the network block.
- `.mask`: The netmask as a string (eg: 255.255.255.0 or ffff:ffff::).
- `.hostmask`: The host mask which is the opposite of the netmask (eg: 0.0.0.255).
- `.bitmask`: The netmask as a number of bits in the network portion of the address for this block (eg: 24).
- `.size`: The number of IP addresses in a block (eg: 256).
- `.maskLong`: **Deprecated.** The netmask as an unsigned 32-bit integer. Only meaningful for IPv4; returns `0` for IPv6.
- `.netLong`: **Deprecated.** The base address as an unsigned 32-bit integer. Only meaningful for IPv4; returns `0` for IPv6.
- `.broadcast`: The blocks broadcast address (eg: 192.168.1.0/24 => 192.168.1.255). Always `undefined` for IPv6.
- `.first`, `.last`: First and last useable address.
- `.contains(ip or block)`: Returns a true if the IP number `ip` is part of the network. That is, a true value is returned if `ip` is between `base` and `broadcast`. If a Netmask object or a block is given, it returns true only of the given block fits inside the network.
- `.next(count)`: Without a `count`, return the next block of the same size after the current one. With a count, return the Nth block after the current one. A count of -1 returns the previous block. Undef will be returned if out of legal address space.
- `.toString()`: The netmask in base/bitmask format (e.g., '216.240.32.0/24')

### Cross-family containment

`.contains()` accepts plain addresses, CIDR strings, and `Netmask` objects.

- IPv4 blocks contain plain IPv4 addresses and IPv4-mapped IPv6 addresses in `::ffff:0:0/96` (dotted or hex spelling, e.g. `::ffff:10.0.0.7` or `::ffff:a00:7`). The mapped address is unwrapped to IPv4 before the range check. A mapped CIDR string or `Netmask` object is contained only when the whole block lies inside both the IPv4 block and the mapped range; blocks that extend outside `::ffff:0:0/96` or outside the IPv4 block return `false`.
- IPv6 blocks match IPv6 input only. They do not accept plain IPv4 addresses, and IPv4-mapped IPv6 addresses are treated as ordinary IPv6 addresses (not unwrapped).
- Only the `::ffff:0:0/96` mapped range is unwrapped. Other embedded-IPv4 forms such as IPv4-compatible, SIIT, or NAT64 addresses are not unwrapped.
- Zone identifiers (`%zone`) are validated together with the IPv6 address. Valid native scoped addresses remain supported (for example `fe80::1%eth0` or `fe80::1%eth0/64`). On the mapped-address path, a valid zone suffix (non-empty, using letters, digits, `.`, `_`, `~`, `:`, or `-`) is stripped before unwrapping; empty, repeated, whitespace, or otherwise malformed zone suffixes return `false`.
- Inputs of the other address family return `false` instead of throwing. On the mapped-address path, the complete IPv6 input (including any zone suffix) is strictly validated and invalid input (for example malformed hex groups, non-decimal or shorthand mixed-address suffixes, or trailing characters) returns `false`. Malformed same-family input to an IPv4 or IPv6 block throws.

Installation
------------

    $ npm install netmask

Run all tests
-------------

    $ npm test

License
-------

(The MIT License)

Copyright (c) 2011 Olivier Poitrey <rs@rhapsodyk.net>

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the 'Software'), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED 'AS IS', WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Releasing to npm

GitHub Actions builds from TypeScript and tests the compiled JavaScript on
pushes and pull requests. `npm pack` also rebuilds `dist/` from scratch.

Bump `package.json` and `package-lock.json` together (for example,
`npm version patch --no-git-tag-version`). Once that commit is on `master`,
push a tag matching the version (for example, `2.1.3` or `v2.1.3`). CI checks
the tag, tests the build, verifies the packed files, then publishes that exact
tarball to npm. Use only one tag per version.

One-time setup: in the npm settings for `netmask`, configure a GitHub Actions
trusted publisher for owner `rs`, repository `node-netmask`, workflow
`release.yml`, and environment `npm`, with permission to publish. The workflow
uses OIDC, so no npm token is required.
