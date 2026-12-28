#!/usr/bin/env python3
"""Makes update/latest.json for Folio' own updates (Options menu >
Folio > Updates, the editor's update button).

The PS5 reads this file from the repo (raw.githubusercontent.com), checks its
Ed25519 signature with the public key built into Folio
(src/source/shellui/src/folio_update.cpp, kUpdateKey) and then downloads the
release's Folio.elf, checking its size and SHA-256.

Usage (needs the openssl command, 3.0 or newer):
  python3 scripts/make_update_manifest.py --elf release/Folio.elf \
      --version 0.1.7 --key /path/to/update_ed25519.pem \
      --notes "One line about what changed"

Writes update/latest.json. Publish the release (tag v<version>, asset
Folio.elf) FIRST, then commit and push latest.json: consoles start
downloading as soon as the file is on GitHub.

The private key never goes into the repo.
"""
import argparse
import base64
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile

REPO = 'SuitedTom/Folio'
HERE = os.path.dirname(os.path.abspath(__file__))


def signed_text(m):
    """the same text as signed_text() in folio_update.cpp"""
    return '\n'.join(['Folio-update', m['version'], str(m['build']), str(m['size']), m['sha256'],
                      m['url'], m['notes']])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--elf', required=True)
    ap.add_argument('--version', required=True, help='public version, e.g. 0.1.7 (the tag is v<version>)')
    ap.add_argument('--build', type=int, help='build number of that ELF (default: 452 + the last part of --version)')
    ap.add_argument('--key', required=True, help='Ed25519 private key (PEM)')
    ap.add_argument('--notes', default='', help='one short line (at most 600 characters)')
    ap.add_argument('--out', default=os.path.join(HERE, '..', 'update', 'latest.json'))
    a = ap.parse_args()

    build = a.build
    if not build:
        last = a.version.rsplit('.', 1)[-1]
        if not last.isdigit():
            sys.exit('version must end in the workflow run number, e.g. 0.1.7')
        build = 452 + int(last)
    data = open(a.elf, 'rb').read()
    if data[:4] != b'\x7fELF':
        sys.exit('not an ELF: ' + a.elf)
    if '\n' in a.notes or len(a.notes) > 600:
        sys.exit('notes: one line, at most 600 characters')
    if not re.fullmatch(r'[0-9A-Za-z.\-]{1,40}', a.version):
        sys.exit('version: letters, digits, . and - only')
    m = {
        'version': a.version,
        'build': build,
        'url': 'https://github.com/%s/releases/download/v%s/Folio.elf' % (REPO, a.version),
        'size': len(data),
        'sha256': hashlib.sha256(data).hexdigest(),
        'notes': a.notes,
    }
    with tempfile.TemporaryDirectory() as tmp:
        msg = os.path.join(tmp, 'msg')
        sig = os.path.join(tmp, 'sig')
        pub = os.path.join(tmp, 'pub.pem')
        open(msg, 'wb').write(signed_text(m).encode('utf-8'))
        subprocess.run(['openssl', 'pkeyutl', '-sign', '-inkey', a.key, '-rawin', '-in', msg, '-out', sig], check=True)
        subprocess.run(['openssl', 'pkey', '-in', a.key, '-pubout', '-out', pub], check=True)
        subprocess.run(['openssl', 'pkeyutl', '-verify', '-pubin', '-inkey', pub, '-rawin', '-in', msg,
                        '-sigfile', sig], check=True, stdout=subprocess.DEVNULL)
        m['sig'] = base64.b64encode(open(sig, 'rb').read()).decode()
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(m, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print('wrote %s: %s (build %d), %d bytes, sha256 %s' % (a.out, m['version'], build, m['size'], m['sha256']))


if __name__ == '__main__':
    main()
