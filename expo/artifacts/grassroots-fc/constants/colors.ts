// Shared club-dashboard palette. The screen theme is further derived from each
// saved club identity in components/game/clubTheme.ts.
export type TextScale='xs'|'sm'|'md'|'lg'|'xl'|'display'|'score'|'hero'|'lineup';
export type SpaceScale=1|2|3|4|5;
export type LineHeightScale='tight'|'small'|'compact'|'body'|'large'|'display';
export type TrackingScale='compact'|'normal'|'wide'|'display';
const text:Record<TextScale,number>={xs:10,sm:12,md:14,lg:18,xl:24,display:28,score:36,hero:40,lineup:22};
const space:Record<SpaceScale,number>={1:4,2:8,3:12,4:16,5:20};
const lineHeight:Record<LineHeightScale,number>={tight:11,small:14,compact:17,body:20,large:24,display:28};
const tracking:Record<TrackingScale,number>={compact:.3,normal:.5,wide:.8,display:1.1};
const colors={
  light:{
    text:'#202943',tint:'#1c2f5e',background:'#f8f7f3',foreground:'#202943',
    card:'#ffffff',cardForeground:'#202943',primary:'#1c2f5e',primaryForeground:'#ffffff',
    secondary:'#efeee9',secondaryForeground:'#202943',muted:'#efeee9',mutedForeground:'#555c69',
    accent:'#e8a93a',accentForeground:'#1c2f5e',destructive:'#a02f2f',destructiveForeground:'#ffffff',
    border:'#e8e6df',input:'#e8e6df',placeholder:'#c6c4bd',warning:'#a02f2f',warningForeground:'#ffffff',
    yellow:'#8a5b00',
     promoted:'#e5efe1',relegated:'#f8e5e3',
     pitch:'#2f6c46',pitchStripeA:'#34734b',pitchStripeB:'#2f6c46',
    pitchBorder:'#d8e8d9',pitchLine:'rgba(255,255,255,.38)',pitchGoal:'rgba(255,255,255,.52)',
    pitchMarker:'#ffffff',pitchEmpty:'rgba(247,248,245,.12)',pitchSelected:'#fff2bc',
    lineupSelected:'#e2bd39',lineupUnavailable:'#a02f2f',
    pitchTextShadow:'rgba(0,0,0,.48)',pitchTextShadowStrong:'rgba(0,0,0,.5)',shadow:'rgba(0,0,0,.16)',
    ratingHigh:'#155b3b',ratingOlive:'#526216',ratingAmber:'#754700',ratingRust:'#8c3b30',
  },
  fit:{Poor:'#a02f2f',OK:'#8a6d1d',Good:'#427547',Great:'#24583c'},
  fitSurface:{Poor:'#f8e5e3',OK:'#f5efd7',Good:'#e5efe1',Great:'#e1eee6'},
  position:{GK:'#e1ad31',DEF:'#2861b2',MID:'#24764b',FWD:'#bb2939'},
  positionForeground:{GK:'#1c2f5e',DEF:'#ffffff',MID:'#ffffff',FWD:'#ffffff'},
  radius:16,
  radiusLarge:18,radiusPill:999,
  layout:{pitchHeight:448,pitchStripeHeight:32,playerMarkerSize:40,ratingBubbleWidth:22,ratingBubbleHeight:18},
  text,space,lineHeight,tracking,
};
export default colors;
