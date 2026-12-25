import io, os, subprocess

BASE = 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/'
IMG = {
    'banner1': 'S47mbCcqMoTgjcxnhhlclPqvnoJ',
    'banner2': 'YFm2b8L0DoqQWXxH7JYcRdrQn4e',
    'p1': 'CzoNbiimooK7rrxbZIQcY4KYnee',
    'p2': 'Xp2Xbce9yoZTTMx5U59c9kqanKg',
    'p3': 'IGpyb0kIpoGRmLxPlGfcol2Ynzg',
    'p4': 'OiTHbKTDbo5E4ZxGVlUcBm0Qnsc',
    'av1': 'Fh2Fb99Lxox14uxbKs8cQhSPnQh',
    'av2': 'Gi2rb1Pxfou9enxWyE2ceQgRnne',
    'av3': 'JjxrbIVEyofTeIx12TEcMAdfngc',
    'av4': 'ShrNbrBE2oEH1ExgKBuch0nKnke',
    'e1': 'S3DwbGVJaoZNTtxuFB5cDqJan2d',
    'e2': 'LdOfbfoFuovL5AxIovFcmfvVnGb',
    'e3': 'LTtibJsUzoSg1hxM8kKc8HpEn7f',
    'e4': 'HAOnbrm3uoUi66xu9CmcqEhTnDh',
}


def fetch(name, token):
    path = 'img/%s.jpg' % name
    if os.path.exists(path) and os.path.getsize(path) > 512:
        print('keep', path, os.path.getsize(path))
        return True
    url = BASE + token
    for i in range(3):
        r = subprocess.run(['curl', '-fsSL', '--max-time', '25', '-o', path, url])
        if r.returncode == 0 and os.path.exists(path) and os.path.getsize(path) > 512:
            print('saved', path, os.path.getsize(path))
            return True
    print('FAIL', path)
    return False


os.makedirs('img', exist_ok=True)
s = io.open('index.html', encoding='utf-8').read()
for name, token in IMG.items():
    s = s.replace(BASE + token, 'img/%s.jpg' % name)
    fetch(name, token)
io.open('index.html', 'w', encoding='utf-8').write(s)
print('remaining remote refs:', s.count(BASE))
