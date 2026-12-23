import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { GROUND_STYLES } from '../game/clubCreation';
import { WIDE_GROUND_COORDINATES, tallYToWide, wideYToTall } from '../game/groundCoordinates';

test('all tall stadium hotspots use the supplied wide-image coordinates and manifest bands',()=>{
  for(const style of GROUND_STYLES) {
    const placements=WIDE_GROUND_COORDINATES[style];
    for(const point of Object.values(placements)) {
      const tallY=wideYToTall(style,point.y);
      assert.ok(tallY>0&&tallY<100,`${style} hotspot must remain inside the tall image`);
      assert.ok(Math.abs(tallYToWide(style,tallY)-point.y)<1e-8,
        `${style} hotspot should round-trip to its wide-image coordinate`);
    }
  }
  assert.deepEqual(WIDE_GROUND_COORDINATES.Traditional,{
    trainingPitch:{x:72,y:22},academy:{x:82,y:57},indoorTraining:{x:64,y:20},
  });
  assert.deepEqual(WIDE_GROUND_COORDINATES.Hills,{
    trainingPitch:{x:80,y:42},academy:{x:65,y:43},indoorTraining:{x:75,y:36},
  });
});

test('the tall stadium image pack contains and maps all 42 stage images',()=>{
  const filenames=readdirSync(new URL('../assets/stadiums-tall/',import.meta.url))
    .filter(filename=>filename.endsWith('.jpg')).sort();
  const source=readFileSync(new URL('../components/game/stadiumAssets.ts',import.meta.url),'utf8');
  const mapped=[...source.matchAll(/assets\/stadiums-tall\/([a-z]+-\d\.jpg)/g)]
    .map(match=>match[1]!).sort();
  assert.equal(filenames.length,42);
  assert.equal(new Set(mapped).size,42);
  assert.deepEqual(mapped,filenames);
  const manifest=JSON.parse(readFileSync(new URL('../assets/stadiums-tall/manifest.json',import.meta.url),'utf8')) as {
    styles:Record<string,{bandTopPct:number;bandBottomPct:number}>;
  };
  assert.equal(Object.keys(manifest.styles).length,GROUND_STYLES.length);
  assert.ok(Object.values(manifest.styles).every(value=>value.bandTopPct<value.bandBottomPct));
});
