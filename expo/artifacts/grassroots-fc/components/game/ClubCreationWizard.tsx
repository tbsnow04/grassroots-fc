import React, { useMemo, useRef, useState } from 'react';
import { Image as ExpoImage } from 'expo-image';
import {
  Image, KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { G, Path, Rect, Svg, SvgXml, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import colors, { compact } from '@/constants/colors';
import { createGame } from '@/game/game';
import { emblemTileBackground } from '@/game/colorMath';
import { DIVISIONS } from '@/game/league';
import {
  BACKGROUND_LABELS, BADGE_BACKGROUNDS, BADGE_EMBLEM_CATEGORIES, BADGE_EMBLEM_CATEGORY_LABELS,
  BADGE_EMBLEMS, BADGE_SHAPES, COLLAR_LABELS, COLLARS, COLOURS, PATTERN_LABELS, PATTERNS,
  shirtSvg,
} from '@/game/clubIdentity';
import type { Badge, BadgeEmblemCategory, Collar, ColourId, Kit } from '@/game/clubIdentity';
import {
  CLUB_ENDINGS, CLUB_REGIONS,
  ENGLISH_TOWNS, GROUND_STYLES, STARTING_SQUADS, clubNameFor, derbyNameFor,
  badgeEstText, defaultClubSetup, nicknameSuggestions, rivalryDistance,
} from '@/game/clubCreation';
import type { ClubSetup } from '@/game/clubCreation';
import type { Club, GroundStyle, StartingSquad } from '@/game/types';
import { AppText as Text } from './AppText';
import { BadgeArtwork } from './BadgeArtwork';
import { ClubBadge } from './ClubBadge';
import { badgeEmblemImageSource } from './emblemAssets';
import { RealisticKitPreview } from './RealisticKitPreview';
import { stadiumImage, tallStadiumImage } from './stadiumAssets';
import { StadiumZoomViewer } from './StadiumZoomViewer';
import { Button, Note, PillChip, money, s } from './UI';

const c=colors.light;
const colorEntries=Object.entries(COLOURS) as [ColourId,string][];
const contrastColor=(value:string,against:string)=>value===against
  ?against===COLOURS.white?COLOURS.navy:COLOURS.white
  :value;
type ShirtColourKey='main'|'second'|'trim';
function kitWithShirtColour(kit:Kit,key:ShirtColourKey,value:string):Kit {
  const next={...kit,[key]:value};
  if(key==='main') {
    if(kit.shortsFollowShirt)next.shorts=value;
    if(kit.socksFollowShirt)next.socks=value;
  }
  if(key==='second')next.sockBand=value;
  return next;
}
const quickEmblems=['lion-rampant','castle','stag','fox','oak-tree','anchor']
  .map(name=>BADGE_EMBLEMS.find(emblem=>emblem.name===name)!)
  .filter(Boolean);
const EMBLEM_FILTERS=['All',...BADGE_EMBLEM_CATEGORIES] as const;
type EmblemFilter=typeof EMBLEM_FILTERS[number];

function freshDraft():ClubSetup {
  return defaultClubSetup();
}
function Label({children}:{children:React.ReactNode}) {
  const content=typeof children==='string'?children.toLocaleUpperCase('en-GB'):children;
  return <Text style={styles.label}>{content}</Text>;
}
function ColorSwatches({selected,onSelect,idPrefix}:{selected:string;onSelect:(value:string)=>void;idPrefix:string}) {
  return <View style={styles.swatches}>
    {colorEntries.map(([key,value])=><Pressable key={key} testID={`${idPrefix}-${key}`} hitSlop={13}
      accessibilityRole="radio" accessibilityLabel={`${key} colour${selected===value?', selected':''}`}
      accessibilityState={{selected:selected===value,checked:selected===value}} onPress={()=>onSelect(value)}
      style={[styles.swatch,{backgroundColor:value,borderColor:selected===value?c.primary:c.border,
        borderWidth:selected===value?3:1}]}/>)}
  </View>;
}
function EmblemTile({emblem,selected,onPress,id,color=COLOURS.navy,field=COLOURS.white}:{
  emblem:(typeof BADGE_EMBLEMS)[number];selected?:boolean;onPress?:()=>void;id?:string;color?:string;field?:string;
}) {
  const source=badgeEmblemImageSource(emblem.id);
  const tileBackground=emblemTileBackground(field,color,COLOURS.navy,COLOURS.white);
  return <Pressable testID={id} disabled={!onPress} accessibilityRole={onPress?'button':undefined}
    accessibilityLabel={emblem.label} accessibilityState={selected===undefined?undefined:{selected}}
    onPress={onPress} style={[styles.symbolCell,selected&&styles.selectedCell]}>
     <View testID={id?`${id}-art`:undefined} style={[styles.symbolArt,{backgroundColor:tileBackground}]}>
       {source&&<Image source={source} resizeMode="contain"
       style={[styles.emblemTileImage,{tintColor:color}]}/>}</View>
    <Text numberOfLines={1} style={styles.symbolLabel}>{emblem.label}</Text>
  </Pressable>;
}
function SectionChips<T extends string>({values,selected,onSelect,idPrefix,label}:{values:readonly T[];selected:T;
  onSelect:(value:T)=>void;idPrefix:string;label:(value:T)=>string}) {
  return <View style={styles.chipWrap}>{values.map(value=><PillChip key={value} id={`${idPrefix}-${value.toLowerCase().replaceAll(' ','-')}`}
    title={label(value)} selected={selected===value} onPress={()=>onSelect(value)}/>)}</View>;
}
function GroundIllustration({style}:{style:GroundStyle}) {
  const grass=COLOURS.green,sky=COLOURS.sky,navy=COLOURS.navy,brick=COLOURS.claret,metal=COLOURS.black;
  return <Svg width={compact(120)} height={compact(52)} viewBox="0 0 120 52">
    <Rect x="0" y="0" width="120" height="43" fill={sky} opacity=".24"/>
    <Rect x="0" y="43" width="120" height="9" fill={grass}/>
    {style==='Traditional'&&<G fill={brick}>
      <Path d="M5 29h28v14H5zM3 29l16-8 16 8zM38 23h50v20H38zM35 23l28-13 28 13zM92 30h22v13H92zM90 30l13-7 13 7z"/>
      <Path d="M10 34h4v5h-4zm10 0h4v5h-4zm26 2h7v7h-7zm14 0h7v7h-7zm14 0h7v7h-7zm22-2h4v5h-4z" fill={COLOURS.amber}/>
    </G>}
    {style==='Industrial'&&<G fill={metal}>
      <Path d="M3 28h35v15H3zM38 24h48v19H38zM86 31h30v12H86zM8 18h5v12H8zM93 10h5v22h-5z"/>
      <Path d="M0 27h40M36 22h53M82 30h36" stroke={navy} strokeWidth="2"/>
    </G>}
    {style==='Modern'&&<G fill="none" stroke={COLOURS.white} strokeWidth="4">
      <Path d="M5 35Q60 2 115 35M13 39Q60 12 107 39"/>
      <Path d="M8 39h104M15 32v11m22-17v17m23-23v23m23-17v17m22-11v11" stroke={navy} strokeWidth="2"/>
    </G>}
    {style==='Coastal'&&<G>
      <Rect x="0" y="37" width="120" height="6" fill={COLOURS.royal}/>
      <Rect x="10" y="28" width="18" height="9" fill={COLOURS.white}/>
      <Rect x="35" y="24" width="27" height="13" fill={COLOURS.white}/>
      <Rect x="70" y="29" width="15" height="8" fill={COLOURS.white}/>
      <Path d="M92 29V9m0 0 9 4-9 4" stroke={brick} strokeWidth="2"/>
      <Path d="M108 29V13m0 0 8 4-8 4" stroke={navy} strokeWidth="2"/>
    </G>}
    {style==='Parkland'&&<G>
      <Circle cx="14" cy="27" r="11" fill={grass}/><Circle cx="106" cy="25" r="13" fill={grass}/>
      <Circle cx="25" cy="33" r="8" fill={COLOURS.green}/><Circle cx="96" cy="33" r="9" fill={COLOURS.green}/>
      <Path d="M45 31h33v12H45zM42 31l19-12 20 12z" fill={brick}/>
    </G>}
  </Svg>;
}
function ProgressDots({count}:{count:number}) {
  return <View style={styles.dots}>{Array.from({length:5},(_,index)=><View key={index}
    style={[styles.dot,index<count&&styles.dotActive]}/>)}</View>;
}
function ReviewRow({label,value,onPress,testID}:{label:string;value:string;onPress:()=>void;testID:string}) {
  return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={styles.reviewRow}>
    <Text style={styles.reviewLabel}>{label}</Text><Text numberOfLines={1} style={styles.reviewValue}>{value}</Text>
  </Pressable>;
}
function IdentityStripeCard({children}:{children:React.ReactNode}) {
  return <View style={styles.identityCard}>
    <View pointerEvents="none" style={styles.identityStripes}>
      {Array.from({length:16},(_,index)=><View key={index} style={styles.identityStripe}/>)}
    </View>{children}
  </View>;
}

export function ClubCreationWizard({onCreate,onSaveIdentity,onCancel,canCancel=false,mode='create',
  initialIdentity,displayName}:{
  onCreate?:(setup:ClubSetup)=>void;
  onSaveIdentity?:(identity:ClubSetup['identity'])=>void;
  onCancel:()=>void;canCancel?:boolean;mode?:'create'|'edit';
  initialIdentity?:ClubSetup['identity'];displayName?:string;
}) {
  const insets=useSafeAreaInsets();
  const previewGame=useMemo(()=>createGame(20261202),[]);
  const [draft,setDraft]=useState<ClubSetup>(()=> {
    const initial=freshDraft();
    return initialIdentity?{...initial,identity:{
      home:{...initialIdentity.home},away:{...initialIdentity.away},badge:{...initialIdentity.badge},
    }}:initial;
  });
  const [step,setStep]=useState(mode==='edit'?2:1);
  const [townFocused,setTownFocused]=useState(false);
  const [nicknameEditing,setNicknameEditing]=useState(false);
  const [kitSide,setKitSide]=useState<'Home'|'Away'>('Home');
  const [badgeColorTarget,setBadgeColorTarget]=useState<'field'|'second'|'metal'>('field');
  const [symbolGrid,setSymbolGrid]=useState(false);
  const [symbolCategory,setSymbolCategory]=useState<EmblemFilter>('All');
  const [homeKitColorsEdited,setHomeKitColorsEdited]=useState(mode==='edit'||Boolean(initialIdentity));
  const clubName=displayName??clubNameFor(draft.town,draft.ending);
  const badge={...draft.identity.badge,name:clubName.toLocaleUpperCase('en-GB')};
  const identity={...draft.identity,badge};
  const candidates=previewGame.clubs.filter(club=>club.id!==previewGame.ownClubId&&club.region===draft.region).slice(0,4);
  const selectedRival=candidates.find(club=>club.id===draft.rivalId)??candidates[0];
  const openRivalStep=()=>{
    if(selectedRival) {
      const rivalIndex=candidates.findIndex(club=>club.id===selectedRival.id);
      setDraft(current=>({...current,rivalId:selectedRival.id,
        rivalDistanceMiles:rivalryDistance(current.town,selectedRival.id),
        derbyName:derbyNameFor(Math.max(0,rivalIndex))}));
    }
    setStep(6);
  };
  const currentKitKey=kitSide==='Home'?'home':'away';
  const currentKit=draft.identity[currentKitKey];
  const excludedTowns=new Set(previewGame.clubs.filter(club=>club.id!==previewGame.ownClubId)
    .map(club=>club.town?.toLocaleLowerCase('en-GB')).filter((town):town is string=>Boolean(town)));
  const query=draft.town.trim().toLocaleLowerCase('en-GB');
  const townSuggestions=ENGLISH_TOWNS.filter(town=>!excludedTowns.has(town.name.toLocaleLowerCase('en-GB'))
    &&(!query||town.name.toLocaleLowerCase('en-GB').includes(query))).slice(0,5);
  const matchingNicknames=nicknameSuggestions(draft.town);
  const customNickname=!matchingNicknames.includes(draft.nickname);
  const filteredEmblems=symbolCategory==='All'
    ?BADGE_EMBLEMS
    :BADGE_EMBLEMS.filter(emblem=>emblem.category===symbolCategory);
  const initializeHomeKitFromBadge=()=>{
    if(homeKitColorsEdited)return;
    setDraft(current=>{
      const {field,second,metal}=current.identity.badge;
      const home={...current.identity.home,main:field,second,trim:metal,shorts:field,socks:field,
        sockBand:second,shortsFollowShirt:true,socksFollowShirt:true};
      const away={...current.identity.away};
      if(away.main===home.main) {
        away.main=contrastColor(away.main,home.main);
        if(away.shortsFollowShirt)away.shorts=away.main;
        if(away.socksFollowShirt)away.socks=away.main;
      }
      return {...current,identity:{...current.identity,home,away}};
    });
  };
  const scroll=(
    <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive" showsVerticalScrollIndicator={false}>
      {symbolGrid?<>
        <View style={styles.symbolGridTitleRow}>
          <Text style={styles.screenTitle}>Choose an emblem</Text>
           <Pressable testID="creation-emblem-grid-close" accessibilityRole="button" accessibilityLabel="Back to badge design"
             onPress={()=>setSymbolGrid(false)} style={styles.touchLink}><Text style={styles.closeText}>×</Text></Pressable>
        </View>
        <View style={styles.chipWrap}>{EMBLEM_FILTERS.map(category=><PillChip key={category}
          title={category==='All'?'All':BADGE_EMBLEM_CATEGORY_LABELS[category as BadgeEmblemCategory]}
          id={`creation-emblem-category-${category}`} selected={symbolCategory===category}
          onPress={()=>setSymbolCategory(category)}/>)}</View>
        {EMBLEM_FILTERS.filter(category=>category!=='All'&&(symbolCategory==='All'||symbolCategory===category))
          .map(category=>{
            const rows=filteredEmblems.filter(emblem=>emblem.category===category);
            return rows.length?<View key={category} style={styles.symbolGroup}>
              <View style={styles.symbolGroupHead}><Text style={styles.label}>{BADGE_EMBLEM_CATEGORY_LABELS[category as BadgeEmblemCategory]}</Text>
                <Text style={s.note}>{rows.length}</Text></View>
              <View style={styles.symbolGrid}>{rows.map(emblem=><EmblemTile key={emblem.id} emblem={emblem}
                selected={badge.symbol===emblem.id} color={badge.metal} field={badge.field} id={`creation-emblem-${emblem.name}`}
                onPress={()=>{setDraft(current=>({...current,identity:{...current.identity,badge:{
                  ...current.identity.badge,symbol:emblem.id,
                }}}));setSymbolGrid(false);}}/>)}</View>
            </View>:null;
        })}
        <Note>Every emblem can be tinted and works with every badge shape and colour.</Note>
      </>:<>
        {step===1&&<View style={styles.stepContent}>
          <Text style={styles.screenTitle}>Name your club</Text>
          <Text style={styles.intro}>Your home town sets your region, your nearby rivals and what the crowd sings.</Text>
          <Label>Home town</Label>
          <TextInput testID="creation-town-input" value={draft.town} onChangeText={value=>{
            const match=ENGLISH_TOWNS.find(town=>town.name.toLocaleLowerCase('en-GB')===value.trim().toLocaleLowerCase('en-GB'));
            const region=match?.region??draft.region;
            const options=previewGame.clubs.filter(club=>club.id!==previewGame.ownClubId&&club.region===region).slice(0,4);
            const rival=options.find(club=>club.id===draft.rivalId)??options[0];
            setDraft(current=>({...current,town:value,region,rivalId:rival?.id??'',rivalDistanceMiles:rival?rivalryDistance(value,rival.id):0,
              derbyName:rival?derbyNameFor(options.indexOf(rival)):''}));
          }} onFocus={()=>setTownFocused(true)} onBlur={()=>setTownFocused(false)}
            placeholder="Enter a home town" returnKeyType="done" maxLength={28}
            style={styles.input} accessibilityLabel="Home town"/>
          <Note>Pick from 120 English towns, or type your own.</Note>
          {townFocused&&townSuggestions.length>0&&<View style={styles.suggestionList}>
            {townSuggestions.map(town=><Pressable key={town.name} testID={`town-suggestion-${town.name}`}
              style={styles.suggestionOption}
              onPress={()=>{const options=previewGame.clubs.filter(club=>club.id!==previewGame.ownClubId&&club.region===town.region).slice(0,4);
                const rival=options[0];setDraft(current=>({...current,town:town.name,region:town.region,
                  rivalId:rival?.id??'',rivalDistanceMiles:rival?rivalryDistance(town.name,rival.id):0,
                  derbyName:rival?derbyNameFor(0):''}));setTownFocused(false);}}>
              <Text style={styles.suggestionText}>{town.name}<Text style={s.note}> · {town.region}</Text></Text>
            </Pressable>)}
          </View>}
          <Label>Region</Label>
          <View style={styles.chipWrap}>{CLUB_REGIONS.map(region=><PillChip key={region}
            title={region} selected={draft.region===region} id={`creation-region-${region.toLowerCase().replaceAll(' ','-')}`}
            onPress={()=>{
              const options=previewGame.clubs.filter(club=>club.id!==previewGame.ownClubId&&club.region===region).slice(0,4);
              const rival=options.find(club=>club.id===draft.rivalId)??options[0];
              setDraft(current=>({...current,region,rivalId:rival?.id??'',rivalDistanceMiles:rival?rivalryDistance(current.town,rival.id):0,
                derbyName:rival?derbyNameFor(options.indexOf(rival)):''}));
            }}/>)}</View>
          <Label>Club name</Label>
          <View style={styles.chipWrap}>{CLUB_ENDINGS.map(ending=><PillChip key={ending}
            title={ending} selected={draft.ending===ending} id={`creation-ending-${ending.toLowerCase().replaceAll(' ','-')}`}
            onPress={()=>setDraft(current=>({...current,ending}))}/>)}</View>
          <View style={styles.nicknameHeading}><Label>Nickname</Label>
             <Pressable testID="creation-nickname-custom" onPress={()=>setNicknameEditing(!nicknameEditing)} style={styles.touchLink}>
              <Text style={styles.linkText}>{nicknameEditing?'Suggestions':'Type your own'}</Text>
            </Pressable>
          </View>
          {nicknameEditing
            ?<TextInput testID="creation-nickname-input" value={draft.nickname} onChangeText={nickname=>setDraft(current=>({...current,nickname}))}
              placeholder="Your club nickname" maxLength={24} style={styles.input}/>
            :<View style={styles.chipWrap}>{matchingNicknames.map(nickname=><PillChip key={nickname}
              title={nickname} selected={draft.nickname===nickname} id={`creation-nickname-${nickname.toLowerCase().replaceAll(' ','-')}`}
              onPress={()=>setDraft(current=>({...current,nickname}))}/>)}</View>}
          <IdentityStripeCard>
            <Text style={styles.heroKicker}>{draft.region.toLocaleUpperCase('en-GB')} · DIVISION TWO</Text>
            <Text numberOfLines={1} style={styles.heroTitle}>{clubName}</Text>
            <Text style={styles.heroSub}>“{draft.nickname||'Your club'}” · founded 2026</Text>
          </IdentityStripeCard>
        </View>}

        {step===3&&<View style={styles.stepContent}>
          <Text style={styles.screenTitle}>Design your kits</Text>
          <View style={styles.segmentTrack}>{(['Home','Away'] as const).map(value=><Pressable key={value}
            testID={`creation-kit-${value.toLowerCase()}`} accessibilityRole="tab" accessibilityState={{selected:kitSide===value}}
            onPress={()=>setKitSide(value)} style={[styles.segment,kitSide===value&&styles.segmentSelected]}>
            <Text style={[styles.segmentText,kitSide===value&&styles.segmentTextSelected]}>{value}</Text>
          </Pressable>)}</View>
          <View style={styles.kitStage}>
            <View style={styles.shirtLarge}>
              <RealisticKitPreview
                kit={currentKit}
                badge={identity.badge}
                piece="shirt"
                sponsorText="SPONSOR"
                testID={`creation-${kitSide.toLowerCase()}-shirt-preview`}
              />
            </View>
            <View style={styles.kitSideDetails}>
              <RealisticKitPreview
                kit={currentKit}
                badge={identity.badge}
                piece="shortsocks"
                testID={`creation-${kitSide.toLowerCase()}-shortsocks-preview`}
              />
            </View>
          </View>
          <Text style={styles.kitCaption}>{clubName} · {kitSide} · {currentKit.main===COLOURS.navy?'navy and amber stripes':`${kitSide.toLocaleLowerCase()} colours`}</Text>
          <Label>Pattern</Label>
          <View style={styles.patternGrid}>{PATTERNS.map(pattern=><Pressable key={pattern}
            testID={`creation-pattern-${pattern}`} accessibilityRole="button" accessibilityState={{selected:currentKit.pattern===pattern}}
            onPress={()=>setDraft(prev=>({...prev,identity:{...prev.identity,[currentKitKey]:{...prev.identity[currentKitKey],pattern}}}))}
            style={[styles.patternCell,currentKit.pattern===pattern&&styles.selectedCell]}>
             <SvgXml xml={shirtSvg({...currentKit,pattern})} width={compact(42)} height={compact(40)}/>
            <Text numberOfLines={1} style={styles.patternText}>{PATTERN_LABELS[pattern]}</Text>
          </Pressable>)}</View>
          <Label>Colours</Label>
          {(['main','second','trim'] as const).map(key=><View key={key} style={styles.colorRow}>
            <Text style={styles.colorLabel}>{key[0]!.toUpperCase()+key.slice(1)}</Text>
            <ColorSwatches idPrefix={`creation-kit-${kitSide.toLowerCase()}-${key}`}
              selected={currentKit[key]} onSelect={value=>{
                if(currentKitKey==='home')setHomeKitColorsEdited(true);
                setDraft(prev=>{
                  let home=prev.identity.home,away=prev.identity.away;
                  if(currentKitKey==='home') {
                    home=kitWithShirtColour(home,key,value);
                    if(key==='main')away=kitWithShirtColour(away,'main',contrastColor(away.main,home.main));
                  } else {
                    const effective=key==='main'?contrastColor(value,home.main):value;
                    away=kitWithShirtColour(away,key,effective);
                  }
                  return {...prev,identity:{...prev.identity,home,away}};
                });
              }}/>
          </View>)}
          <View style={styles.lowerKitHeading}>
            <Label>Shorts and socks</Label>
            <Pressable
              testID={`creation-kit-${kitSide.toLowerCase()}-match-shirt`}
              accessibilityRole="button"
              accessibilityLabel={`Match ${kitSide.toLowerCase()} shorts and socks to the shirt`}
              onPress={()=>{
                if(currentKitKey==='home')setHomeKitColorsEdited(true);
                setDraft(prev=>{
                  const matched={...prev.identity[currentKitKey],shorts:prev.identity[currentKitKey].main,
                    socks:prev.identity[currentKitKey].main,sockBand:prev.identity[currentKitKey].second,
                    shortsFollowShirt:true,socksFollowShirt:true};
                  return {...prev,identity:{...prev.identity,[currentKitKey]:matched}};
                });
              }}
              style={styles.matchShirtButton}
            >
              <Text style={styles.matchShirtText}>Match shirt</Text>
            </Pressable>
          </View>
          {(['shorts','socks'] as const).map(key=><View key={key} style={styles.colorRow}>
            <Text style={styles.colorLabel}>{key[0]!.toUpperCase()+key.slice(1)}</Text>
            <ColorSwatches idPrefix={`creation-kit-${kitSide.toLowerCase()}-${key}`}
              selected={currentKit[key]} onSelect={value=>{
                if(currentKitKey==='home')setHomeKitColorsEdited(true);
                setDraft(prev=>({...prev,identity:{...prev.identity,[currentKitKey]:{
                  ...prev.identity[currentKitKey],[key]:value,
                  ...(key==='shorts'?{shortsFollowShirt:false}:{socksFollowShirt:false}),
                }}}));
              }}/>
          </View>)}
          <Note>The away shirt keeps a different main colour from your home shirt.</Note>
          <Label>Collar</Label>
          <SectionChips values={COLLARS} selected={currentKit.collar} idPrefix={`creation-collar-${kitSide.toLowerCase()}`}
            label={value=>COLLAR_LABELS[value]} onSelect={(collar:Collar)=>setDraft(prev=>({...prev,identity:{
              ...prev.identity,[currentKitKey]:{...prev.identity[currentKitKey],collar},
            }}))}/>
        </View>}

        {step===2&&<View style={styles.stepContent}>
          <Text style={styles.screenTitle}>Design your badge</Text>
          <Text style={styles.intro}>Choose your badge first. Your home shirt starts with these colours.</Text>
          <View style={styles.badgeStage}><BadgeArtwork badge={badge} width={compact(174)} height={compact(203)}
            testID="creation-badge-preview"/></View>
          <Label>Shape</Label>
          <View style={styles.badgeShapeRow}>{BADGE_SHAPES.map(shape=>{
            const shapeBadge={...badge,shape};
            return <Pressable key={shape} testID={`creation-badge-shape-${shape}`}
              accessibilityRole="button" accessibilityState={{selected:badge.shape===shape}}
              onPress={()=>setDraft(prev=>{
                const nextBadge={...prev.identity.badge,shape};
                if(nextBadge.est)nextBadge.est=badgeEstText(shape,nextBadge.est.replace(/^EST\.\s*/,''));
                return {...prev,identity:{...prev.identity,badge:nextBadge}};
              })}
              style={[styles.shapeCard,badge.shape===shape&&styles.selectedCell]}>
              <BadgeArtwork badge={shapeBadge} small width={compact(42)} height={compact(50)}/>
              <Text style={styles.shapeLabel}>{shape[0]!.toUpperCase()+shape.slice(1)}</Text>
            </Pressable>;
          })}</View>
          <View style={styles.symbolHeader}><Label>Symbol</Label>
             <Pressable testID="creation-open-emblem-grid" accessibilityRole="button" onPress={()=>setSymbolGrid(true)} style={styles.touchLink}>
              <Text style={styles.linkText}>All {BADGE_EMBLEMS.length} emblems</Text>
            </Pressable>
          </View>
          <View style={styles.quickSymbols}>{quickEmblems.map(emblem=><EmblemTile key={emblem.id} emblem={emblem}
            id={`creation-quick-emblem-${emblem.name}`} selected={badge.symbol===emblem.id} color={badge.metal} field={badge.field}
            onPress={()=>setDraft(prev=>({...prev,identity:{...prev.identity,badge:{...prev.identity.badge,symbol:emblem.id}}}))}/>)}</View>
          <Label>Background</Label>
          <View style={styles.chipWrap}>{BADGE_BACKGROUNDS.map(background=><PillChip key={background}
            title={BACKGROUND_LABELS[background]} selected={badge.background===background}
            id={`creation-badge-background-${background}`} onPress={()=>setDraft(prev=>({...prev,identity:{
              ...prev.identity,badge:{...prev.identity.badge,background},
            }}))}/>)}</View>
          <Label>Badge colours · {badgeColorTarget}</Label>
          <View style={styles.chipWrap}>{(['field','second','metal'] as const).map(target=><PillChip key={target}
            title={target[0]!.toUpperCase()+target.slice(1)} selected={badgeColorTarget===target}
            id={`creation-badge-color-target-${target}`} onPress={()=>setBadgeColorTarget(target)}/>)}</View>
          <ColorSwatches idPrefix={`creation-badge-color-${badgeColorTarget}`} selected={badge[badgeColorTarget]}
            onSelect={value=>{
              setDraft(prev=>({...prev,identity:{...prev.identity,badge:{
                ...prev.identity.badge,[badgeColorTarget]:value,
              }}}));
            }}/>
          <View style={styles.wordingCard}>
            <View style={styles.reviewRow}><Text style={styles.reviewLabel}>Name</Text><Text style={styles.reviewValue}>{clubName.toLocaleUpperCase('en-GB')}</Text></View>
            <View style={styles.reviewRow}><Text style={styles.reviewLabel}>Show founding year</Text>
              <Switch testID="creation-badge-year-toggle" value={Boolean(badge.est)}
                onValueChange={value=>setDraft(prev=>({...prev,identity:{...prev.identity,badge:{
                  ...prev.identity.badge,est:value?badgeEstText(prev.identity.badge.shape):undefined,
                }}}))} trackColor={{false:c.border,true:c.primary}} thumbColor={c.card}/>
            </View>
          </View>
        </View>}

        {step===5&&<View style={styles.stepContent}>
          <Text style={styles.screenTitle}>Name your ground</Text>
          <Text style={styles.intro}>Give your new home a name. You can change it before you start your club.</Text>
          <View style={styles.groundNamePreview}>
            <ExpoImage source={tallStadiumImage(draft.groundStyle,5) as number} contentFit="contain"
              style={styles.groundNameImage} accessibilityLabel={`${draft.groundStyle} stage five ground`}/>
          </View>
          <Label>Ground name</Label>
          <TextInput testID="creation-ground-name-input" value={draft.groundName}
            onChangeText={groundName=>setDraft(current=>({...current,groundName}))}
            maxLength={30} placeholder="Name your ground" returnKeyType="done"
            accessibilityLabel="Ground name" style={styles.input}/>
          <Note>Your chosen {draft.groundStyle.toLocaleLowerCase('en-GB')} style stays with this club.</Note>
        </View>}

        {step===6&&<View style={styles.stepContent}>
          <Text style={styles.screenTitle}>Pick your local rival</Text>
          <Text style={styles.intro}>Clubs near {draft.town}. You can only have one, and it never changes.</Text>
          <View style={styles.rivalList}>{candidates.map((club,index)=>{
            const distance=rivalryDistance(draft.town,club.id),derby=derbyNameFor(index);
            return <Pressable key={club.id} testID={`creation-rival-${club.id}`}
              accessibilityRole="button" accessibilityState={{selected:draft.rivalId===club.id}}
              onPress={()=>setDraft(current=>({...current,rivalId:club.id,rivalDistanceMiles:distance,derbyName:derby}))}
              style={[styles.rivalCard,draft.rivalId===club.id&&styles.rivalSelected]}>
              <ClubBadge club={club} size={34}/>
              <View style={styles.rivalText}>
                <Text style={styles.rivalName}>{club.name}</Text>
                <Text style={styles.rivalMeta}>{DIVISIONS[club.division]!.name} · {distance} miles</Text>
                <Text style={styles.rivalDerby}>{derby}</Text>
              </View>
              <View style={[styles.radio,draft.rivalId===club.id&&styles.radioSelected]}>
                {draft.rivalId===club.id&&<View style={styles.radioDot}/>}
              </View>
            </Pressable>;
          })}</View>
          <Note>Not in the same division? The derby happens whenever you end up in the same league.</Note>
          <Label>What a derby changes</Label>
          <View style={styles.derbyInfo}>
            <View style={styles.derbyInfoLine}>
              <Ionicons testID="derby-crowd-icon" name="headset-outline" size={compact(20)} color={c.primary}/>
              <Text style={styles.derbyInfoText}>Derby fixtures are marked on matchday</Text>
            </View>
            <View style={styles.derbyInfoLine}>
              <Ionicons testID="derby-rivalry-icon" name="trending-up-outline" size={compact(20)} color={c.primary}/>
              <Text style={styles.derbyInfoText}>A permanent local rivalry against one club</Text>
            </View>
            <View style={styles.derbyInfoLine}>
              <Ionicons testID="derby-record-icon" name="book-outline" size={compact(20)} color={c.primary}/>
              <Text style={styles.derbyInfoText}>A head-to-head record in your club history</Text>
            </View>
          </View>
        </View>}

        {step===7&&<View style={styles.stepContent}>
          <Text style={styles.screenTitle}>You and your squad</Text>
          <Label>Your name (manager)</Label>
          <TextInput testID="creation-manager-input" value={draft.managerName}
            onChangeText={managerName=>setDraft(current=>({...current,managerName}))}
            placeholder="Manager name" maxLength={28} returnKeyType="done" style={styles.input}/>
          <Label>Starting squad</Label>
          <View style={styles.squadChoices}>{STARTING_SQUADS.map(squad=>{
            const selected=draft.startingSquad===squad;
            const levels=squad==='Young and hungry'?{now:2,future:5,wages:'£'}:
              squad==='Experienced'?{now:4,future:1,wages:'£££'}:{now:3,future:3,wages:'££'};
            return <Pressable key={squad} testID={`creation-squad-${squad.toLowerCase().replaceAll(' ','-')}`}
              accessibilityRole="button" accessibilityState={{selected}}
              onPress={()=>setDraft(current=>({...current,startingSquad:squad}))}
              style={[styles.squadCard,selected&&styles.squadCardSelected]}>
              <View style={styles.squadCardTitle}><Text style={styles.squadTitle}>{squad}</Text>
                <View style={[styles.radio,selected&&styles.radioSelected]}>{selected&&<View style={styles.radioDot}/>}</View></View>
              <Text style={styles.squadDescription}>{squadDescription(squad)}</Text>
              <View style={styles.squadMetrics}>
                <Text style={styles.metricLabel}>Now</Text><ProgressDots count={levels.now}/>
                <Text style={styles.metricLabel}>Future</Text><ProgressDots count={levels.future}/>
                <Text style={styles.metricLabel}>Wages {levels.wages}</Text>
              </View>
            </Pressable>;
          })}</View>
          <View style={styles.wordingCard}>
            <View style={styles.reviewRow}><Text style={styles.reviewLabel}>Players</Text><Text style={styles.reviewValue}>18 · 2 keepers</Text></View>
            <View style={styles.reviewRow}><Text style={styles.reviewLabel}>Wonderkids</Text><Text style={styles.reviewValue}>None. Find them with scouting</Text></View>
            <View style={styles.reviewRow}><Text style={styles.reviewLabel}>Starting cash</Text><Text style={styles.reviewValue}>Same for every club</Text></View>
          </View>
        </View>}

        {step===8&&<View style={styles.stepContent}>
          <Text style={styles.screenTitle}>Check your club</Text>
          <IdentityStripeCard>
            <View style={styles.reviewHeroTop}>
              <ClubBadge club={reviewClub(draft,previewGame.clubs[0]!)} size={68}/>
              <View style={styles.reviewHeroText}>
                <Text style={styles.heroKicker}>EST. 2026 · DIVISION TWO</Text>
                <Text numberOfLines={2} style={styles.heroTitle}>{clubName}</Text>
                <Text style={styles.heroSub}>“{draft.nickname}”</Text>
              </View>
            </View>
            <View style={styles.kitReview}>
              <View style={styles.kitReviewItem} testID="creation-review-home-kit">
                <View style={styles.reviewKitArt}>
                  <View style={styles.reviewKitShirt}>
                    <RealisticKitPreview
                      testID="creation-review-home-shirt"
                      kit={draft.identity.home}
                      badge={badge}
                      piece="shirt"
                    />
                  </View>
                  <View style={styles.reviewKitShortsocks}>
                    <RealisticKitPreview
                      testID="creation-review-home-shortsocks"
                      kit={draft.identity.home}
                      badge={badge}
                      piece="shortsocks"
                    />
                  </View>
                </View>
                <Text style={styles.kitReviewLabel}>Home</Text>
              </View>
              <View style={styles.kitReviewItem} testID="creation-review-away-kit">
                <View style={styles.reviewKitArt}>
                  <View style={styles.reviewKitShirt}>
                    <RealisticKitPreview
                      testID="creation-review-away-shirt"
                      kit={draft.identity.away}
                      badge={badge}
                      piece="shirt"
                    />
                  </View>
                  <View style={styles.reviewKitShortsocks}>
                    <RealisticKitPreview
                      testID="creation-review-away-shortsocks"
                      kit={draft.identity.away}
                      badge={badge}
                      piece="shortsocks"
                    />
                  </View>
                </View>
                <Text style={styles.kitReviewLabel}>Away</Text>
              </View>
            </View>
          </IdentityStripeCard>
          <View style={styles.reviewRows}>
            <ReviewRow label="Ground" value={`${draft.groundName} · ${draft.groundStyle}`}
              onPress={()=>setStep(4)} testID="review-ground"/>
            <ReviewRow label="Local rival" value={`${selectedRival?.name??'Choose a rival'} · ${selectedRival?rivalryDistance(draft.town,selectedRival.id):0} miles`}
              onPress={openRivalStep} testID="review-rival"/>
            <ReviewRow label="Manager" value={draft.managerName} onPress={()=>setStep(7)} testID="review-manager"/>
            <ReviewRow label="Squad" value={squadReview(draft.startingSquad)} onPress={()=>setStep(7)} testID="review-squad"/>
            <ReviewRow label="Starting cash" value={`${money(80_000)} · same for every new club`}
              onPress={()=>setStep(7)} testID="review-cash"/>
          </View>
          <Note>Tap any row to change it. Your kits and badge can be refreshed later; the ground’s style is for good.</Note>
        </View>}
      </>}
    </ScrollView>
  );
  const keyboardBody=Platform.OS==='web'
    ?scroll
    :<KeyboardAwareScrollView style={styles.body} contentContainerStyle={styles.bodyContent}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" bottomOffset={90}
      showsVerticalScrollIndicator={false}>
      {scroll.props.children}
    </KeyboardAwareScrollView>;
  if(mode==='create'&&step===4&&!symbolGrid) {
    return <GroundStylePicker style={draft.groundStyle} topInset={Platform.OS==='web'?8:insets.top+8}
      bottomInset={Math.max(insets.bottom,12)} onBack={()=>setStep(3)}
      onSelect={groundStyle=>setDraft(current=>({...current,groundStyle}))} onChoose={()=>setStep(5)}/>;
  }
  const content=<>
    <View style={[styles.header,{paddingTop:Platform.OS==='web'?'env(safe-area-inset-top, 0px)':insets.top}]}>
      {(step>1||canCancel)&&<Pressable testID="creation-back" accessibilityRole="button"
        accessibilityLabel={mode==='edit'&&step===2?'Cancel club look':step>1?'Back to previous step':'Cancel club creation'}
        onPress={()=>mode==='edit'?(step>2?setStep(2):onCancel()):step===7?openRivalStep():step>1?setStep(step-1):onCancel()}
        style={styles.backButton}>
        <Text style={styles.backArrow}>‹</Text>
      </Pressable>}
      <View style={{flex:1}}>
        <Text style={styles.stepLabel}>{symbolGrid
          ?`${mode==='edit'?'EDIT CLUB LOOK':'FOUND YOUR CLUB'} · BADGE EMBLEMS`
          :mode==='edit'?`EDIT CLUB LOOK · STEP ${step===2?1:2} OF 2`:`FOUND YOUR CLUB · STEP ${step} OF 8`}</Text>
      </View>
    </View>
    <View style={styles.bodyFrame}>{keyboardBody}</View>
    {!symbolGrid&&<View style={[styles.footer,{paddingBottom:Math.max(insets.bottom,10)}]}>
      {mode==='edit'
        ?step===2
          ?<Button title="Next: your kits" id="identity-edit-next-kits" onPress={()=>setStep(3)}/>
          :<Button title="Save club look" id="identity-edit-save" onPress={()=>onSaveIdentity?.({
            ...draft.identity,badge,
          })}/>
        :step<8
        ?<Button title={`Next: ${['','your badge','your kits','your ground','ground name','local rival','you and your squad','check your club'][step]}`}
          id={`creation-next-${step}`} disabled={step===7&&!draft.managerName.trim()}
          onPress={()=>{
            if(step===5) {
              openRivalStep();
              return;
            }
            if(step===2)initializeHomeKitFromBadge();
            setStep(step+1);
          }}/>
        :<Button title={`Found ${clubName}`} id="creation-found-club"
          onPress={()=>onCreate?.({...draft,identity:{...draft.identity,badge},rivalId:selectedRival?.id??draft.rivalId,
            rivalDistanceMiles:selectedRival?rivalryDistance(draft.town,selectedRival.id):0,
            derbyName:selectedRival?derbyNameFor(candidates.indexOf(selectedRival)):draft.derbyName})}/>}
      {(mode==='edit'||canCancel)&&<Pressable testID={mode==='edit'?'identity-edit-cancel':'creation-cancel'}
        accessibilityRole="button" onPress={onCancel} style={styles.touchLink}>
        <Text style={styles.cancelLink}>{mode==='edit'?'Cancel':'Keep my current club'}</Text>
      </Pressable>}
    </View>}
  </>;
  return Platform.OS==='web'
    ?<View style={styles.screen}>{content}</View>
    :<KeyboardAvoidingView style={styles.screen} behavior="padding" keyboardVerticalOffset={0}>{content}</KeyboardAvoidingView>;
}

function GroundStylePicker({style,topInset,bottomInset,onBack,onSelect,onChoose}:{
  style:GroundStyle;topInset:number;bottomInset:number;onBack:()=>void;
  onSelect:(style:GroundStyle)=>void;onChoose:()=>void;
}) {
  const [zoomOpen,setZoomOpen]=useState(false);
  const [zoomStage,setZoomStage]=useState(5);
  const styleRef=useRef(style);
  const didSwipe=useRef(false);
  const currentIndex=GROUND_STYLES.indexOf(style);
  styleRef.current=style;
  const swipeResponder=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onPanResponderGrant:()=>{didSwipe.current=false;},
    onPanResponderMove:(_,gesture)=>{
      if(Math.abs(gesture.dx)>18||Math.abs(gesture.dy)>18)didSwipe.current=true;
    },
    onPanResponderRelease:(_,gesture)=>{
      const wasGesture=didSwipe.current;
      didSwipe.current=false;
      if(Math.abs(gesture.dx)>42&&Math.abs(gesture.dx)>Math.abs(gesture.dy)) {
        const nextIndex=Math.max(0,Math.min(GROUND_STYLES.length-1,
          GROUND_STYLES.indexOf(styleRef.current)+(gesture.dx<0?1:-1)));
        const next=GROUND_STYLES[nextIndex];
        if(next)onSelect(next);
      } else if(!wasGesture) {
        setZoomStage(5);
        setZoomOpen(true);
      }
    },
    onPanResponderTerminationRequest:()=>false,
  }),[onSelect]);
  return <View testID="creation-ground-style-screen" style={styles.groundStyleScreen}>
    <View testID="creation-ground-preview" style={StyleSheet.absoluteFill}>
      <View testID="creation-ground-swipe-surface" accessible accessibilityRole="button"
        accessibilityLabel={`${style}, tap to view full size, swipe to change style`}
        style={StyleSheet.absoluteFill} {...swipeResponder.panHandlers}>
          <ExpoImage testID="creation-ground-preview-stage5" pointerEvents="none"
            source={tallStadiumImage(style,5) as number}
          contentFit="contain" style={styles.groundStyleMainImage}
          accessibilityLabel={`${style} ground at stage five`}/>
      </View>
    </View>
    <LinearGradient pointerEvents="none" colors={['rgba(8,14,24,0)','rgba(8,14,24,.12)','rgba(8,14,24,.94)']}
      locations={[0,.38,1]} start={{x:0,y:0}} end={{x:0,y:1}} style={styles.groundStyleFade}/>
    <View style={[styles.groundStyleTop,{paddingTop:topInset}]}>
      <Pressable testID="creation-back" accessibilityRole="button" accessibilityLabel="Back to previous step"
        onPress={onBack} style={styles.groundStyleBack}><Text style={styles.groundStyleBackText}>‹</Text></Pressable>
      <Text style={styles.groundStyleStep}>STEP 4 OF 8 · YOUR GROUND</Text>
      <View style={styles.groundStyleTopSpacer}/>
    </View>
    <Pressable testID="creation-ground-starting-inset" accessibilityRole="button"
      accessibilityLabel={`${style} where you start`} onPress={()=>{setZoomStage(1);setZoomOpen(true);}}
      style={[styles.groundStyleInset,{top:topInset+58}]}>
      <ExpoImage source={tallStadiumImage(style,1) as number} contentFit="contain" style={styles.groundStyleInsetImage}/>
      <Text style={styles.groundStyleInsetLabel}>WHERE YOU START</Text>
    </Pressable>
    <View style={[styles.groundStyleBottom,{paddingBottom:bottomInset}]}>
      <Text style={styles.groundStyleKicker}>{currentIndex+1} OF {GROUND_STYLES.length} · SWIPE FOR MORE STYLES</Text>
      <Text testID="creation-ground-style-title" style={styles.groundStyleTitle}>{style}</Text>
      <Text style={styles.groundStyleDescription}>{groundDescription(style)}</Text>
      <View style={styles.groundStyleDots}>{GROUND_STYLES.map((option,index)=><Pressable key={option}
        testID={`creation-ground-style-dot-${index+1}`} accessibilityRole="button"
        accessibilityLabel={`Choose ${option}`} accessibilityState={{selected:style===option}}
        onPress={()=>onSelect(option)} style={styles.groundStyleDotHit}>
        <View style={[styles.groundStyleDot,style===option&&styles.groundStyleDotActive]}/>
      </Pressable>)}</View>
      <Pressable testID="creation-choose-ground" accessibilityRole="button" onPress={onChoose}
        style={styles.groundStyleChoose}>
        <Text style={styles.groundStyleChooseText}>Choose {style}</Text>
      </Pressable>
    </View>
    <StadiumZoomViewer visible={zoomOpen} source={stadiumImage(style,zoomStage) as number}
      label={`${style} ground · stage ${zoomStage}`} onClose={()=>setZoomOpen(false)}/>
  </View>;
}

function groundDescription(style:GroundStyle):string {
  switch(style) {
    case 'Traditional':return 'Red brick, pitched roofs, terraces close to the pitch.';
    case 'Industrial':return 'Steel and concrete by the docks, cranes on the skyline.';
    case 'Modern':return 'Glass and a sweeping white roof. Built to impress.';
    case 'Coastal':return 'Low white stands by the sea, flags snapping in the wind.';
    case 'Parkland':return 'Tree-lined, a grass bank and a timber stand. A ground in a park.';
    case 'City':return 'A towering city skyline sits behind the ground.';
    case 'Hills':return 'A hillside setting wraps around the terraces.';
  }
}
function squadDescription(squad:StartingSquad):string {
  if(squad==='Young and hungry')return 'Average age 22. Weaker now, will grow. Cheap wages.';
  if(squad==='Experienced')return 'Average age 29. Ready now, but will fade. Higher wages.';
  return 'Average age 25. A mix of steady pros and prospects.';
}
function squadReview(squad:StartingSquad):string {
  if(squad==='Young and hungry')return 'Young and hungry · avg age 22';
  if(squad==='Experienced')return 'Experienced · avg age 29';
  return 'Balanced · avg age 25';
}
function reviewClub(draft:ClubSetup,base:Club):Club {
  return {...base,name:clubNameFor(draft.town,draft.ending),identity:{...draft.identity,badge:{
    ...draft.identity.badge,name:clubNameFor(draft.town,draft.ending).toLocaleUpperCase('en-GB'),
  }}};
}

const styles=StyleSheet.create({
  screen:{flex:1,backgroundColor:c.background},
  header:{minHeight:compact(58,44),flexDirection:'row',alignItems:'center',gap:colors.space[2],paddingHorizontal:colors.space[3],paddingBottom:colors.space[1]},
  backButton:{width:44,height:44,alignItems:'flex-start',justifyContent:'center'},
  backArrow:{fontSize:compact(34),lineHeight:compact(36),color:c.foreground,fontWeight:'300'},
  stepLabel:{fontSize:colors.text.xs,fontWeight:'700',letterSpacing:colors.tracking.wide,color:c.mutedForeground},
  bodyFrame:{flex:1,minHeight:0},
  body:{flex:1},
  bodyContent:{paddingHorizontal:colors.space[3],paddingTop:colors.space[2],paddingBottom:colors.space[3],gap:colors.space[2]},
  stepContent:{gap:colors.space[2]},
  screenTitle:{fontSize:colors.text.display,fontWeight:'700',lineHeight:colors.lineHeight.display,color:c.foreground},
  intro:{fontSize:colors.text.md,lineHeight:colors.lineHeight.body,color:c.mutedForeground,marginTop:-colors.space[1]},
  label:{fontSize:colors.text.sm,fontWeight:'700',letterSpacing:colors.tracking.wide,color:c.mutedForeground},
  input:{minHeight:44,borderWidth:1,borderColor:c.border,borderRadius:colors.radiusLarge,backgroundColor:c.card,
    paddingHorizontal:colors.space[3],fontSize:colors.text.lg,color:c.foreground},
  suggestionList:{borderWidth:1,borderColor:c.border,borderRadius:colors.radius,backgroundColor:c.card,overflow:'hidden'},
  suggestionOption:{minHeight:44,justifyContent:'center'},
  suggestionText:{padding:colors.space[2],fontSize:colors.text.md,color:c.foreground,borderBottomWidth:1,borderBottomColor:c.border},
  chipWrap:{flexDirection:'row',flexWrap:'wrap',gap:colors.space[1],alignItems:'center'},
  nicknameHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  linkText:{fontSize:colors.text.sm,fontWeight:'700',color:c.primary},
  touchLink:{minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center'},
  identityCard:{minHeight:compact(138),overflow:'hidden',borderRadius:colors.radiusLarge,backgroundColor:COLOURS.navy,padding:colors.space[3],justifyContent:'center'},
  identityStripes:{position:'absolute',top:0,right:0,bottom:0,left:0,flexDirection:'row',justifyContent:'space-around'},
  identityStripe:{height:'100%',width:compact(12),backgroundColor:c.card,opacity:.045},
  heroKicker:{fontSize:colors.text.sm,fontWeight:'700',letterSpacing:colors.tracking.wide,color:COLOURS.amber},
  heroTitle:{fontSize:colors.text.display,fontWeight:'700',lineHeight:colors.lineHeight.display,color:COLOURS.white},
  heroSub:{fontSize:colors.text.md,color:COLOURS.white,opacity:.86,marginTop:colors.space[1]},
  footer:{paddingHorizontal:colors.space[3],paddingTop:colors.space[2],gap:colors.space[1],backgroundColor:c.background},
  cancelLink:{paddingVertical:colors.space[1],textAlign:'center',fontSize:colors.text.sm,color:c.mutedForeground},
  segmentTrack:{flexDirection:'row',backgroundColor:c.secondary,borderRadius:colors.radiusLarge,padding:compact(3)},
  segment:{flex:1,minHeight:44,justifyContent:'center',alignItems:'center',borderRadius:colors.radius},
  segmentSelected:{backgroundColor:c.card},
  segmentText:{fontSize:colors.text.md,color:c.mutedForeground,fontWeight:'500'},
  segmentTextSelected:{color:c.foreground,fontWeight:'700'},
  kitStage:{minHeight:compact(220),flexDirection:'row',alignItems:'center',justifyContent:'space-around',padding:colors.space[2],
    backgroundColor:c.muted,borderWidth:1,borderColor:c.border,borderRadius:colors.radiusLarge},
  shirtLarge:{flex:1,height:compact(210),justifyContent:'center',alignItems:'center'},
  kitSideDetails:{width:compact(94),height:compact(210),alignItems:'center',justifyContent:'center',gap:colors.space[1]},
  kitCaption:{fontSize:colors.text.sm,color:c.mutedForeground},
  patternGrid:{flexDirection:'row',flexWrap:'wrap',gap:colors.space[1]},
  patternCell:{width:'15.5%',minWidth:compact(50),minHeight:44,alignItems:'center',justifyContent:'center',
    backgroundColor:c.card,borderWidth:1,borderColor:c.border,borderRadius:colors.radius,padding:compact(3)},
  patternText:{fontSize:compact(9),color:c.foreground,textAlign:'center'},
  colorRow:{flexDirection:'row',alignItems:'center',gap:colors.space[1]},
  colorLabel:{width:compact(46),fontSize:colors.text.sm,color:c.mutedForeground},
  swatches:{flex:1,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:compact(3)},
  swatch:{width:compact(22),height:compact(22),borderRadius:colors.radiusPill},
  lowerKitHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[1]},
  matchShirtButton:{minHeight:44,minWidth:compact(96),alignItems:'center',justifyContent:'center',
    paddingHorizontal:colors.space[2],borderRadius:colors.radius,backgroundColor:c.secondary},
  matchShirtText:{fontSize:colors.text.sm,fontWeight:'700',color:c.primary},
  badgeStage:{height:compact(218),alignItems:'center',justifyContent:'center',backgroundColor:c.muted,
    borderWidth:1,borderColor:c.border,borderRadius:colors.radiusLarge},
  badgeShapeRow:{flexDirection:'row',justifyContent:'space-between',gap:compact(4)},
  shapeCard:{flex:1,minHeight:compact(78,44),alignItems:'center',justifyContent:'center',backgroundColor:c.card,
    borderWidth:1,borderColor:c.border,borderRadius:colors.radius,paddingVertical:colors.space[1]},
  shapeLabel:{fontSize:compact(10),color:c.foreground},
  selectedCell:{borderColor:c.primary,borderWidth:3,backgroundColor:c.secondary},
  symbolHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  quickSymbols:{flexDirection:'row',justifyContent:'space-between',gap:compact(4)},
  symbolCell:{width:'13.7%',minHeight:44,alignItems:'center',justifyContent:'center',backgroundColor:c.card,
    borderWidth:1,borderColor:c.border,borderRadius:colors.radius,padding:compact(2)},
  symbolArt:{width:compact(36),height:compact(36),alignItems:'center',justifyContent:'center'},
  emblemTileImage:{width:compact(30),height:compact(30)},
  symbolLabel:{fontSize:compact(9),color:c.foreground},
  wordingCard:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,borderRadius:colors.radiusLarge,overflow:'hidden'},
  reviewRow:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2],
    paddingHorizontal:colors.space[2],borderBottomWidth:1,borderColor:c.border},
  reviewLabel:{fontSize:colors.text.md,color:c.mutedForeground},
  reviewValue:{flex:1,fontSize:colors.text.md,fontWeight:'600',color:c.foreground,textAlign:'right'},
  groundStyleScreen:{flex:1,overflow:'hidden',backgroundColor:'#101726'},
  groundStyleFade:{position:'absolute',left:0,right:0,bottom:0,height:compact(310)},
  groundStyleMainImage:{...StyleSheet.absoluteFill},
  groundStyleTop:{position:'absolute',top:0,left:0,right:0,minHeight:compact(62,44),paddingHorizontal:colors.space[2],
    flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2]},
  groundStyleBack:{width:44,height:44,borderRadius:colors.radiusPill,alignItems:'center',justifyContent:'center',
    backgroundColor:'rgba(20,26,36,.42)'},
  groundStyleBackText:{fontSize:compact(28),lineHeight:compact(32),color:'#ffffff'},
  groundStyleStep:{flex:1,textAlign:'center',fontSize:colors.text.xs,fontWeight:'800',letterSpacing:colors.tracking.wide,
    color:'#ffffff',textShadowColor:'rgba(0,0,0,.5)',textShadowRadius:4},
  groundStyleTopSpacer:{width:44,height:44},
  groundStyleInset:{position:'absolute',left:colors.space[2],width:compact(102),height:compact(144),overflow:'hidden',
    backgroundColor:'rgba(23,38,64,.94)',borderRadius:colors.radius, borderWidth:1.5,borderColor:'#ffffff'},
  groundStyleInsetImage:{width:'100%',height:'100%'},
  groundStyleInsetLabel:{position:'absolute',left:0,right:0,bottom:0,minHeight:compact(28),paddingVertical:compact(5),
    backgroundColor:'rgba(12,25,47,.84)',color:'#ffffff',fontSize:compact(8),fontWeight:'800',letterSpacing:.5,textAlign:'center'},
  groundStyleBottom:{position:'absolute',left:0,right:0,bottom:0,paddingHorizontal:colors.space[2],
    paddingTop:compact(12),gap:compact(5)},
  groundStyleKicker:{fontSize:colors.text.xs,fontWeight:'800',letterSpacing:colors.tracking.wide,color:COLOURS.amber},
  groundStyleTitle:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(34),lineHeight:compact(40),
    color:'#ffffff',fontWeight:'600'},
  groundStyleDescription:{fontSize:colors.text.md,lineHeight:colors.lineHeight.body,color:'#ffffff',maxWidth:compact(360)},
  groundStyleDots:{height:44,flexDirection:'row',alignItems:'center',justifyContent:'center'},
  groundStyleDotHit:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  groundStyleDot:{width:compact(7),height:compact(7),borderRadius:colors.radiusPill,backgroundColor:'rgba(255,255,255,.55)'},
  groundStyleDotActive:{width:compact(20),backgroundColor:'#ffffff'},
  groundStyleChoose:{minHeight:compact(52,44),borderRadius:colors.radiusLarge,alignItems:'center',justifyContent:'center',
    paddingHorizontal:colors.space[3],backgroundColor:COLOURS.amber},
  groundStyleChooseText:{fontSize:colors.text.lg,fontWeight:'800',color:COLOURS.navy},
  groundNamePreview:{width:compact(120),height:compact(214),alignSelf:'center',overflow:'hidden',
    borderRadius:colors.radiusLarge,backgroundColor:c.muted,borderWidth:1,borderColor:c.border},
  groundNameImage:{width:'100%',height:'100%'},
  groundPreview:{height:compact(206),minHeight:180,position:'relative',overflow:'hidden',borderRadius:colors.radiusLarge,
    backgroundColor:c.primary,borderWidth:1,borderColor:c.border},
  groundPreviewLarge:{position:'absolute',top:0,right:0,bottom:0,left:0,width:'100%',height:'100%'},
  groundPreviewShade:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'rgba(15,29,54,.3)'},
  groundPreviewCaption:{position:'absolute',left:compact(12),right:compact(88),bottom:compact(12),gap:compact(2)},
  groundPreviewKicker:{fontSize:compact(9),fontWeight:'800',letterSpacing:1,color:'#f1d28b'},
  groundPreviewName:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(22),fontWeight:'600',color:'#ffffff'},
  groundPreviewMeta:{fontSize:compact(10),fontWeight:'700',color:'rgba(255,255,255,.9)'},
  groundInsetFrame:{position:'absolute',right:compact(10),top:compact(10),width:compact(80),height:compact(72),
    padding:compact(3),backgroundColor:c.card,borderRadius:compact(9),borderWidth:1,borderColor:'rgba(255,255,255,.8)'},
  groundInsetImage:{width:'100%',height:'100%',borderRadius:compact(6)},
  groundInsetLabel:{position:'absolute',left:compact(3),right:compact(3),bottom:compact(3),paddingVertical:compact(2),
    backgroundColor:'rgba(24,42,73,.86)',borderBottomLeftRadius:compact(5),borderBottomRightRadius:compact(5),
    color:'#ffffff',fontSize:compact(7),fontWeight:'800',letterSpacing:.5,textAlign:'center'},
   groundChoices:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:colors.space[2]},
   groundCard:{width:'48%',height:compact(88),minHeight:64,justifyContent:'flex-end',padding:compact(8),
     backgroundColor:c.primary,borderWidth:2,borderColor:'transparent',borderRadius:colors.radiusLarge,overflow:'hidden'},
   groundCardSelected:{borderColor:c.accent,borderWidth:3},
   groundChoiceImage:{position:'absolute',top:0,right:0,bottom:0,left:0,width:'100%',height:'100%',backgroundColor:c.secondary},
   groundChoiceShade:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'rgba(10,22,42,.34)'},
   groundTitle:{fontSize:colors.text.md,fontWeight:'700',color:'#ffffff',textShadowColor:'rgba(0,0,0,.55)',textShadowRadius:3},
   radio:{position:'absolute',top:compact(6),right:compact(6),width:22,height:22,borderRadius:colors.radiusPill,
     borderWidth:2,borderColor:'#ffffff',backgroundColor:'rgba(18,35,65,.65)',alignItems:'center',justifyContent:'center'},
  radioSelected:{borderColor:c.primary},
  radioDot:{width:compact(10),height:compact(10),borderRadius:colors.radiusPill,backgroundColor:c.primary},
  rivalList:{gap:colors.space[1]},
  rivalCard:{minHeight:compact(76,44),flexDirection:'row',alignItems:'center',gap:colors.space[2],padding:colors.space[2],
    backgroundColor:c.card,borderWidth:1,borderColor:c.border,borderRadius:colors.radiusLarge},
  rivalSelected:{borderColor:c.primary,borderWidth:2},
  rivalText:{flex:1,gap:compact(2)},
  rivalName:{fontSize:colors.text.md,fontWeight:'700',color:c.foreground},
  rivalMeta:{fontSize:colors.text.sm,color:c.mutedForeground},
  rivalDerby:{fontSize:colors.text.sm,fontWeight:'600',color:c.primary},
  derbyInfo:{padding:colors.space[2],gap:colors.space[2],backgroundColor:c.card,borderWidth:1,borderColor:c.border,
    borderRadius:colors.radiusLarge},
  derbyInfoLine:{flexDirection:'row',alignItems:'flex-start',gap:colors.space[2]},
  derbyInfoText:{flex:1,fontSize:colors.text.md,lineHeight:colors.lineHeight.body,color:c.foreground},
  squadChoices:{gap:colors.space[2]},
  squadCard:{minHeight:compact(100),padding:colors.space[2],gap:colors.space[1],backgroundColor:c.card,borderWidth:1,
    borderColor:c.border,borderRadius:colors.radiusLarge},
  squadCardSelected:{borderColor:c.primary,borderWidth:2},
  squadCardTitle:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  squadTitle:{fontSize:colors.text.lg,fontWeight:'700',color:c.foreground},
  squadDescription:{fontSize:colors.text.sm,color:c.mutedForeground},
  squadMetrics:{flexDirection:'row',alignItems:'center',gap:colors.space[1],flexWrap:'wrap'},
  metricLabel:{fontSize:colors.text.xs,color:c.mutedForeground},
  dots:{flexDirection:'row',gap:compact(3)},
  dot:{width:compact(7),height:compact(7),borderRadius:colors.radiusPill,backgroundColor:c.border},
  dotActive:{backgroundColor:c.primary},
  reviewHeroTop:{flexDirection:'row',alignItems:'center',gap:colors.space[3],minHeight:compact(96)},
  reviewHeroText:{flex:1,gap:compact(3)},
  kitReview:{flexDirection:'row',justifyContent:'center',gap:colors.space[5],backgroundColor:c.muted,
    borderRadius:colors.radius},
  kitReviewItem:{alignItems:'center',gap:compact(2),flex:1,minWidth:compact(140)},
  reviewKitArt:{width:'100%',height:compact(120),flexDirection:'row',alignItems:'center',justifyContent:'center',gap:compact(2)},
  reviewKitShirt:{width:'70%',height:'100%'},
  reviewKitShortsocks:{width:'28%',height:'88%'},
  kitReviewLabel:{fontSize:colors.text.sm,color:c.mutedForeground},
  reviewRows:{borderWidth:1,borderColor:c.border,borderRadius:colors.radiusLarge,overflow:'hidden',backgroundColor:c.card},
  symbolGridTitleRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  closeText:{fontSize:compact(32),color:c.foreground},
  symbolGroup:{gap:colors.space[1]},
  symbolGroupHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  symbolGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-start',gap:colors.space[1]},
});
