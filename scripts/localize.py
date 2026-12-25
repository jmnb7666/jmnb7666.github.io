import io, os, urllib.request

BASE = 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/'
IMG = {
    'banner1': 'GFbzbVrZgo6CC7xYugjcuh04nEc',
    'banner2': 'O7c3boJBMoC8rQxtvZzcuvIyn1e',
    'p1': 'KmQ9btfr7on0gqxUFUIcPNwpnIe',
    'p2': 'HaiWbR1p6oeGPgxFRAXcjNTbnif',
    'p3': 'FNU3brnzZowYpLxELCBczRwcnB1',
    'p4': 'DAGkbLZxUoWcGAxcL0DckOTOnpc',
    'av1': 'GO9mb4KlhoiBuWxfWiTcnVQEnsb',
    'av2': 'Km3mbCrZeoMxQ1xP6Srcm2MCn8f',
    'av3': 'MylPbMQmeoH8tixuYELcSoO2nNb',
    'av4': 'XSiqbOMWDoM5QfxWVcFc77CDnbg',
}

os.makedirs('img', exist_ok=True)
s = io.open('index.html', encoding='utf-8').read()
for name, token in IMG.items():
    s = s.replace(BASE + token, 'img/%s.jpg' % name)
    path = 'img/%s.jpg' % name
    if not os.path.exists(path):
        urllib.request.urlretrieve(BASE + token, path)
        print('downloaded', path, os.path.getsize(path))
io.open('index.html', 'w', encoding='utf-8').write(s)
print('remaining remote refs:', s.count(BASE))
