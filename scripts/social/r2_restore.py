"""Recreate only the reviewed photo objects into a NEW directory. Offline, stdlib only."""
import argparse
import hashlib
import json
import re
from pathlib import Path

def need(condition):
    if not condition:
        raise ValueError("Unsupported or mismatched photo. No release allowed.")


def jpeg(b):
    need(b[:2] == b'\xff\xd8')
    out = bytearray(b[:2])
    i, scan = 2, False
    while i < len(b):
        start = i
        need(b[i] == 255)
        while b[i] == 255:
            i += 1
        kind = b[i]
        i += 1
        if kind == 217:
            need(scan and i == len(b))
            return bytes(out + b[start:i])
        size = int.from_bytes(b[i:i+2], 'big')
        need(2 <= size <= len(b)-i)
        i += size
        if 224 <= kind <= 239 or kind == 254:
            continue
        need(kind in (192,193,194,196,218,219,221))
        if kind == 218:
            scan = True
            while i < len(b):
                if b[i] != 255:
                    i += 1
                elif b[i+1] == 0 or 208 <= b[i+1] <= 215:
                    i += 2
                else:
                    break
        out.extend(b[start:i])
    raise ValueError('No JPEG end marker')


def webp(b):
    need(b[:4] == b'RIFF' and b[8:12] == b'WEBP' and int.from_bytes(b[4:8],'little') + 8 == len(b))
    out = bytearray(b[:12])
    i, frames = 12, 0
    while i < len(b):
        kind = b[i:i+4]
        size = int.from_bytes(b[i+4:i+8],'little')
        end = i + 8 + size + size % 2
        need(end <= len(b))
        if kind not in (b'EXIF', b'XMP '):
            need(kind in (b'VP8X',b'VP8 ',b'VP8L',b'ALPH'))
            chunk = bytearray(b[i:end])
            if kind == b'VP8X':
                need(size == 10)
                chunk[8] &= 0xf3
            frames += kind in (b'VP8 ',b'VP8L')
            out.extend(chunk)
        i = end
    need(frames == 1)
    out[4:8] = (len(out)-8).to_bytes(4,'little')
    return bytes(out)


def restore(source, manifest, destination):
    entries = json.loads(manifest.read_bytes())
    need(entries and isinstance(entries,list))
    destination.mkdir(exist_ok=False)
    for entry in entries:
        name, key = entry['src'], entry['object_key']
        need(re.fullmatch(r'(?:assets/images/articles|articles)/[\w-]+/[\w.-]+\.(jpg|webp)',name))
        need(re.fullmatch(r'(?:(?:photos-v[1-9][0-9]*/)?v1-[a-f0-9]{64}|p-[a-f0-9]{24})\.(jpg|webp)',key))
        f = source/name
        need(f.resolve().is_relative_to(source.resolve()) and not f.is_symlink())
        raw = f.read_bytes()
        need(hashlib.sha256(raw).hexdigest() == entry['source_sha256'])
        data = jpeg(raw) if name.endswith('.jpg') else webp(raw)
        digest = hashlib.sha256(data).hexdigest()
        need(digest == entry['sha256'] and len(data) == entry['bytes'])
        need(Path(key).name in ('v1-'+digest+f.suffix,'p-'+digest[:24]+f.suffix))
        target = destination/key
        target.parent.mkdir(exist_ok=True)
        need(target.resolve().is_relative_to(destination.resolve()))
        with target.open('xb') as fp:
            fp.write(data)
        need(target.read_bytes() == data)
    return len(entries)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path)
    cli.add_argument('destination',type=Path)
    cli.add_argument('--manifest',type=Path,default=Path(__file__).with_name('r2_photos.json'))
    args = cli.parse_args()
    print('Verified objects:',restore(args.source,args.manifest,args.destination))
