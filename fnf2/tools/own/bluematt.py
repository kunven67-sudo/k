"""VS BLUE MATT (+ RED MATT) (Ghost1977037, GameBanana 370963, on the Wii Engine = Psych Engine 0.5) for FNF 2 -
PRIVATE build only. Reads the mod's own folder and writes the FNF 2 mod pack build/mods/bluematt (git-ignored, never
the repo; credits in fnf2/private/CREDITS-mods.txt).

  weeks       VS BLUE MATT (Causin Ruckus, Kurutta, Burkhan) + VS RED MATT (Red, Hull, Duo of Chaos)
  bonus       Machigai (freeplay)
  stages      the boxing ring (boxma), the Wii arena with the crowd (arenabg), space (Burkhan)
  characters  Blue Matt, angry Blue Matt, God Matt, Red Matt, both Matts at once (Duo of Chaos), flying BF + the
              floating GF of Burkhan, and the mod's own BF + GF (its Psych spots + offsets fit them)

The Psych parts (characters, charts, events, stage layout) go through the same code as VS Impostor (impostor.py),
with this mod's names: pictures under shared/images/bluematt/, characters + stages 'bm-<id>'.

  python3 tools/own/bluematt.py [the mod's 'Wii Engine 0.1.1' folder]
"""
import glob, json, os, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
SRC = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('BLUEMATT', '/home/user/ref/mods/bluematt/x/VS Blue Matt/Wii Engine 0.1.1')
STAGING = os.path.join(ROOT, 'build', 'ref', 'bluematt')       # the mod in one Psych-style tree (data/, images/, songs/)

import impostor as I
I.NS = 'bluematt'; I.P = 'bm-'


def staging():
    """mods/ + the engine's own BF/GF, in one tree, with the picture names fixed (the mod's jsons say 'characters/Matt',
    the file is matt.png: Windows doesn't care, a browser does)."""
    S = STAGING
    if os.path.isdir(S): shutil.rmtree(S)
    shutil.copytree(os.path.join(SRC, 'mods'), S)
    os.makedirs(os.path.join(S, 'data', 'characters'), exist_ok=True)
    for f in glob.glob(os.path.join(S, 'characters', '*.json')): shutil.move(f, os.path.join(S, 'data', 'characters', os.path.basename(f)))
    A = os.path.join(SRC, 'assets')
    for c in ('bf', 'gf'): shutil.copyfile(os.path.join(A, 'characters', c + '.json'), os.path.join(S, 'data', 'characters', c + '.json'))
    for f in ('BOYFRIEND', 'GF_assets'):
        for e in ('.png', '.xml'): shutil.copyfile(os.path.join(A, 'shared', 'images', 'characters', f + e), os.path.join(S, 'images', 'characters', f + e))
    for f in ('icon-bf.png', 'icon-gf.png'): shutil.copyfile(os.path.join(A, 'images', 'icons', f), os.path.join(S, 'images', 'icons', f))
    real = {os.path.splitext(f)[0].lower(): os.path.splitext(f)[0] for f in os.listdir(os.path.join(S, 'images', 'characters')) if f.endswith('.png')}
    for p in glob.glob(os.path.join(S, 'data', 'characters', '*.json')):
        cj = I.json5(p); name = cj['image'].split('/', 1)[1]
        cj['image'] = 'characters/' + real.get(name.lower(), name)
        json.dump(cj, open(p, 'w'), indent=1)
    I.MOD = S


# the stage scripts' onCreate (stages/*.lua) + stages/*.json, as FNF 2 props
def stages():
    pr = I.prop
    I.STAGES.update({
        'boxma': {'zoom': 0.85, 'bf': (970, 70), 'gf': (400, 80), 'dad': (100, 50),
                  'back': [pr('boxback', 'bg_boxn', -750, -430, (0.9, 0.9)), pr('boxbackalt', 'bg_boxr', -750, -430, (0.9, 0.9))]},
        'arenabg': {'zoom': 0.9, 'bf': (1700, 900), 'gf': (1079, 900), 'dad': (720, 930),
                    'back': [pr('Arena', 'arena-bg', 0, 500), pr('people', 'arena-characters', 0, 864, anims=[('bounce', 'bg-characters', 24, True)], start='bounce'),
                             pr('railingpeople', 'railing', 0, 1020)]},
        'space': {'zoom': 0.9, 'bf': (770, 100), 'gf': (400, 130), 'dad': (100, 100),
                  'back': [pr('space', 'space', -500, -300, (0.9, 0.9))]},
    })


WEEKS = {
    'bluematt': {'title': 'VS BLUE MATT', 'pic': 'bluematt', 'color': '#00A8F3', 'songs': ['causin-ruckus', 'kurutta', 'burkhan']},
    'redmatt': {'title': 'VS RED MATT', 'pic': 'redmatt', 'color': '#C8202F', 'songs': ['red', 'hull', 'duo-of-chaos']},
    'bluematt-bonus': {'title': 'MACHIGAI', 'pic': None, 'color': '#00A8F3', 'songs': ['machigai'], 'hidden': True},
}
NAMES = {'causin-ruckus': 'Causin Ruckus', 'kurutta': 'Kurutta', 'burkhan': 'Burkhan', 'red': 'Red', 'hull': 'Hull',
         'duo-of-chaos': 'Duo of Chaos', 'machigai': 'Machigai'}


def clean_char(pack, cid):
    """impostor.character writes an 'impostor' block (VS Impostor's afterimages etc.): not this mod's."""
    p = os.path.join(pack.root, 'preload', 'data', 'characters', I.P + cid + '.json')
    d = json.load(open(p)); d.pop('impostor', None)
    d['name'] = {'matt': 'Blue Matt', 'angrymatt': 'Blue Matt', 'mattduo': 'Blue Matt', 'godmatt': 'God Matt', 'redmatt': 'Red Matt',
                 'redmattduo': 'Red Matt', 'bf': 'Boyfriend', 'bffly': 'Boyfriend', 'gf': 'Girlfriend', 'nogf': 'Girlfriend'}.get(cid, cid)   # (death counter, menus)
    json.dump(d, open(p, 'w'), indent=1)


def song(pack, sid):
    M = I.M
    s = I.chart(M('data', sid, sid + '-hard.json'))
    extra = [I.chart(M('data', sid, 'events.json'))] if os.path.exists(M('data', sid, 'events.json')) else []
    hard, cam, tc, old_ev = I.notes_of(s)
    evs = []
    for e in I.events_of(s, *extra):
        if e['e'].startswith('Imp '): e['e'] = {'Imp Add Zoom': 'Add Camera Zoom', 'Imp Set Zoom': 'Set Cam Zoom', 'Imp Play Anim': 'Play Animation'}[e['e']]
        evs.append(e)
    events = sorted(cam + evs, key=lambda e: e['t'])
    def ch(cid):
        if not cid: return ''
        r = I.character(pack, cid)
        if r: clean_char(pack, cid)
        return r or ''
    player, opp = ch(s.get('player1') or 'bf'), ch(s.get('player2') or 'matt')
    gfid = ch(s.get('gfVersion') or s.get('player3') or 'gf')
    notes = {'easy': I.easier(hard, tc, 'easy'), 'normal': I.easier(hard, tc, 'normal'), 'hard': hard}
    sp = s.get('speed', 2.5)
    pack.put(M('songs', sid, 'Inst.ogg'), 'songs', 'bm-' + sid, 'Inst.ogg')
    pack.put(M('songs', sid, 'Voices.ogg'), 'songs', 'bm-' + sid, 'Voices-%s.ogg' % opp)
    sid2 = 'bm-' + sid                        # (the mod's 'red' would clash with VS Impostor's / any other mod's)
    meta = {'version': '2.2.4', 'songName': NAMES[sid], 'artist': 'Ghost1977037', 'charter': 'Ghost1977037', 'offsets': {},
            'playData': {'difficulties': ['easy', 'normal', 'hard'],
                         'characters': {'player': player, 'girlfriend': gfid, 'opponent': opp, 'playerVocals': [], 'opponentVocals': [opp]},
                         'stage': 'bm-' + s.get('stage', 'boxma'), 'noteStyle': 'funkin', 'ratings': {'easy': 3, 'normal': 5, 'hard': 8},
                         'previewStart': 20000, 'previewEnd': 35000},
            'timeChanges': tc, 'generatedBy': 'FNF 2 - tools/own/bluematt.py (VS Blue Matt)'}
    pack.dump(meta, 'preload', 'data', 'songs', sid2, sid2 + '-metadata.json')
    pack.dump({'version': '2.0.0', 'scrollSpeed': {'default': sp, 'easy': round(sp * 0.85, 2), 'normal': round(sp * 0.92, 2), 'hard': sp},
               'events': events, 'notes': notes, 'generatedBy': meta['generatedBy']}, 'preload', 'data', 'songs', sid2, sid2 + '-chart.json')
    print('  ', sid2, [c['bpm'] for c in tc], 'bpm, your notes', {k: sum(1 for q in v if q['d'] < 4) for k, v in notes.items()},
          'speed', sp, ',', len(events), 'events, chars', player, opp, gfid)
    return sid2


def main():
    staging()
    stages()
    pack = I.pack_of('bluematt')
    for sid in ('boxma', 'arenabg', 'space'):
        I.stage(pack, sid)
        p = os.path.join(pack.root, 'preload', 'data', 'stages', 'bm-' + sid + '.json')
        d = json.load(open(p)); d.pop('impostor', None); d['name'] = 'VS Blue Matt: ' + sid
        # Psych's camera: the middle of the singer, opponent +150,-100, BF -100,-100 (his camera offset turned around)
        C = d['characters']; C['dad']['camMid'] = [150, -100]; C['bf']['camMid'] = [-100, -100]; C['bf']['camSign'] = -1; C['gf']['camMid'] = [0, 0]
        json.dump(d, open(p, 'w'), indent=1)
    # Matt on the story menu banner: the mod's own black-line Matt (menucharacters/matt.json: scale 0.75), cut out of
    # its big shared sheet (8192 px: phones can't hold that) into its own small one
    from repack_sparrow import repack
    base = pack.path('preload', 'images', 'storymenu', 'props', 'bm-matt')
    pack.wrote.update(os.path.normpath(base + e) for e in ('.png', '.xml'))
    MC = I.M('images', 'menucharacters', 'campaign_menu_UI_characters')
    repack(MC + '.png', MC + '.xml', base, keep=['matt idle'], scale=0.75)
    matt = {'assetPath': 'storymenu/props/bm-matt', 'scale': 1.0, 'offsets': [100, 60], 'animations': [{'name': 'idle', 'prefix': 'matt idle', 'frameRate': 24}]}
    for wid, W in WEEKS.items():
        ids = [song(pack, s) for s in W['songs']]
        props = [matt,{'assetPath': 'storymenu/props/bf', 'scale': 1.0, 'offsets': [150, 80], 'animations': [{'name': 'idle', 'prefix': 'idle0', 'frameRate': 24}, {'name': 'confirm', 'prefix': 'confirm0', 'frameRate': 24}]},
                 {'assetPath': 'storymenu/props/gf', 'scale': 1.0, 'offsets': [200, 80], 'animations': [{'name': 'danceLeft', 'prefix': 'idle0', 'frameIndices': [30, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]},
                                                                                                         {'name': 'danceRight', 'prefix': 'idle0', 'frameIndices': list(range(15, 30))}]}]
        lv = {'version': '1.0.0', 'name': W['title'], 'visible': not W.get('hidden'), 'props': props, 'background': W['color'], 'songs': ids,
              'capsule': {'name': 'BLUE MATT'}}
        if W['pic']:
            pack.put(I.M('images', 'storymenu', W['pic'] + '.png'), 'preload', 'images', 'storymenu', 'titles', 'bm-' + wid + '.png')   # (the mod's own week title)
            lv['titleAsset'] = 'storymenu/titles/bm-' + wid
        else:
            I.title_png(pack, 'bm-' + wid, W['title']); lv['titleAsset'] = 'storymenu/titles/bm-' + wid
        pack.dump(lv, 'preload', 'data', 'levels', 'bm-' + wid + '.json')
    pack.prune()
    print('bluematt:', pack.n, 'files')


if __name__ == '__main__':
    main()
