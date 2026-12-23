import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import colors, { compact } from '@/constants/colors';
import { useGame } from '@/context/GameContext';
import { clubTheme } from './clubTheme';
const c=colors.light;
export const money=(n:number) => `${n<0?'-':''}£${Math.abs(Math.round(n)).toLocaleString('en-GB')}`;
export function AnimatedCount({value,format,style,testID}:{value:number;format?:(value:number)=>string;style?:StyleProp<TextStyle>;testID?:string}) {
  const reduceMotion=useReducedMotion();
  const [shown,setShown]=useState(reduceMotion?value:0);
  const progress=useSharedValue(reduceMotion?1:0);
  useEffect(()=>{
    if(reduceMotion){progress.value=1;setShown(value);return;}
    progress.value=0;
    progress.value=withTiming(1,{duration:480});
  },[progress,reduceMotion,value]);
  useAnimatedReaction(()=>Math.round(progress.value*value),current=>runOnJS(setShown)(current),[value]);
  return <Text testID={testID} style={style}>{format?format(shown):String(shown)}</Text>;
}
export function AnimatedProgress({progress,color,trackColor,style,testID}:{progress:number;color:string;trackColor:string;style?:StyleProp<ViewStyle>;testID?:string}) {
  const reduceMotion=useReducedMotion();
  const value=useSharedValue(reduceMotion?Math.max(0,Math.min(1,progress)):0);
  useEffect(()=>{
    const target=Math.max(0,Math.min(1,progress));
    value.value=reduceMotion?target:withTiming(target,{duration:500});
  },[progress,reduceMotion,value]);
  const fillStyle=useAnimatedStyle(()=>({width:`${value.value*100}%`}));
  return <View testID={testID} style={[{height:compact(7),borderRadius:compact(8),backgroundColor:trackColor,overflow:'hidden'},style]}>
    <Animated.View style={[{height:'100%',backgroundColor:color},fillStyle]}/>
  </View>;
}
export function Button({title,onPress,disabled=false,secondary=false,id}:{title:string;onPress:()=>void;disabled?:boolean;secondary?:boolean;id?:string}) {
  const {game}=useGame();
  const theme=clubTheme(game?.clubs.find(club=>club.id===game.ownClubId));
  return <Pressable testID={id} accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
    style={({pressed})=>[s.button,secondary&&s.secondary,{backgroundColor:secondary?'#efeee9':theme.primary,opacity:disabled?.4:pressed?.7:1}]}>
    <Text style={[s.buttonText,{color:secondary?theme.primary:theme.onPrimary}]}>{title}</Text>
  </Pressable>;
}
export function Panel({title,children,testID}:{title?:string;children:React.ReactNode;testID?:string}) {
  const {game}=useGame();
  const theme=clubTheme(game?.clubs.find(club=>club.id===game.ownClubId));
  return <View testID={testID} style={[s.panel,{borderColor:theme.border,backgroundColor:theme.card}]}>
    {title&&<Text style={[s.heading,{color:theme.text}]}>{title}</Text>}{children}</View>;
}
export function Line({label,value,onPress}:{label:React.ReactNode;value:React.ReactNode;onPress?:()=>void}) {
  const contents=<><Text style={[s.text,{flex:1}]}>{label}</Text><Text style={s.value}>{value}</Text></>;
  return onPress
     ?<Pressable accessibilityRole="button" accessibilityHint="Opens player profile" onPress={onPress}
       style={[s.line,compactStyles.interactiveLine]}>{contents}</Pressable>
    :<View style={s.line}>{contents}</View>;
}
export function Note({children}:{children:React.ReactNode}) {return <Text style={s.note}>{children}</Text>;}
export function SegmentedControl({id,options,value,onChange}:{
  id:string;options:readonly {value:string;label:string}[];value:string;onChange:(value:string)=>void;
}) {
  const {game}=useGame();
  const theme=clubTheme(game?.clubs.find(club=>club.id===game.ownClubId));
  return <View style={compactStyles.segmentTrack} accessibilityRole="tablist">
    {options.map(option=><Pressable key={option.value} testID={`${id}-${option.value.toLowerCase().replaceAll(' ','-')}`}
      accessibilityRole="tab" accessibilityState={{selected:value===option.value}} onPress={()=>onChange(option.value)}
      style={({pressed})=>[compactStyles.segment,value===option.value&&compactStyles.segmentSelected,
        pressed&&compactStyles.segmentPressed]}>
      <Text numberOfLines={1} style={[compactStyles.segmentText,value===option.value&&compactStyles.segmentTextSelected,
        value===option.value&&{color:theme.primary}]}>
        {option.label}
      </Text>
    </Pressable>)}
  </View>;
}
export function PillChip({id,title,selected,onPress,hint}:{
  id:string;title:string;selected:boolean;onPress:()=>void;hint?:string;
}) {
  const {game}=useGame();
  const theme=clubTheme(game?.clubs.find(club=>club.id===game.ownClubId));
  return <Pressable testID={id} accessibilityRole="button" accessibilityState={{selected}}
    accessibilityHint={hint} onPress={onPress}
    style={({pressed})=>[compactStyles.pillChip,selected&&compactStyles.pillChipSelected,
      selected&&{backgroundColor:theme.primary,borderColor:theme.primary},
      pressed&&compactStyles.segmentPressed]}>
    <Text style={[compactStyles.pillText,selected&&compactStyles.pillTextSelected,
      selected&&{color:theme.onPrimary}]}>{title}</Text>
  </Pressable>;
}
export type CompactAction={
  id:string;title:string;onPress:()=>void;disabled?:boolean;secondary?:boolean;hint?:string;danger?:boolean;
};
export type CompactDetail={label:string;value:string|number};
export function CompactPlayerRow({id,name,position,age,overall,status,onPress,presentation='default',weeklyWage,value,statusTone='muted'}:{
  id:string;name:string;position:string;age:number;overall:number;status?:string;onPress:()=>void;
  presentation?:'default'|'hub';weeklyWage?:number;value?:number;statusTone?:'muted'|'amber'|'blue'|'red';
}) {
  const hint=`${position} · age ${age}${status?` · ${status}`:''}`;
  const positionTone=['GK','DEF','MID','FWD'].includes(position)
    ?position as 'GK'|'DEF'|'MID'|'FWD'
    :null;
  return <Pressable
    testID={id}
    accessibilityRole="button"
    accessibilityLabel={presentation==='hub'
      ?`${name}, ${position}, age ${age}, ${money(weeklyWage??0)} per week, ${money(value??0)}, ${status??''}`
      :`${name}, ${hint} · ${overall} OVR`}
    accessibilityHint="Opens player actions"
    onPress={onPress}
    style={({pressed})=>[compactStyles.playerRow,presentation==='hub'&&compactStyles.hubPlayerRow,{opacity:pressed?.72:1}]}
  >
    {presentation==='hub'&&<RatingTile overall={overall} size="small"/>}
    {presentation!=='hub'&&positionTone&&<View style={[compactStyles.positionBadge,{backgroundColor:colors.position[positionTone]}]}>
      <Text style={[compactStyles.positionBadgeText,{color:colors.positionForeground[positionTone]}]}>{positionTone}</Text>
    </View>}
    <View style={compactStyles.playerCopy}>
      <Text numberOfLines={1} style={compactStyles.playerName}>{name}</Text>
      <Text numberOfLines={1} style={compactStyles.playerMeta}>{presentation==='hub'
        ?`${position} · ${age} · ${money(weeklyWage??0)}/wk`
        :`Age ${age}${status?` · ${status}`:''}`}</Text>
    </View>
    {presentation==='hub'
      ?<View style={compactStyles.hubRight}>
        <Text style={compactStyles.hubValue}>{money(value??0)}</Text>
        <Text numberOfLines={1} style={[compactStyles.hubStatus,{
          color:statusTone==='red'?c.destructive:statusTone==='amber'?c.yellow:
            statusTone==='blue'?c.primary:c.mutedForeground,
        }]}>{status}</Text>
      </View>
      :<>
        <Text style={compactStyles.playerOverall}>{overall} OVR</Text>
        <Text accessibilityElementsHidden style={compactStyles.chevron}>›</Text>
      </>}
  </Pressable>;
}
export function MarketPlayerRow({id,name,position,age,club,overall,price,contract,onPress,statusTone='muted'}:{
  id:string;name:string;position:string;age:number;club:string;overall:number;price:number;contract:string;
  onPress:()=>void;statusTone?:'muted'|'amber';
}) {
  return <Pressable testID={id} accessibilityRole="button"
    accessibilityLabel={`${name}, ${position}, age ${age}, ${club}, ${price?money(price):'free'}, ${contract}`}
    accessibilityHint="Opens the player market profile" onPress={onPress}
    style={({pressed})=>[compactStyles.marketRow,{opacity:pressed?.72:1}]}>
    <RatingTile overall={overall} size="small"/>
    <View style={compactStyles.playerCopy}>
      <Text numberOfLines={1} style={compactStyles.playerName}>{name}</Text>
      <Text numberOfLines={1} style={compactStyles.playerMeta}>{position} · {age} · {club}</Text>
    </View>
    <View style={compactStyles.hubRight}>
      <Text style={compactStyles.hubValue}>{price?money(price):'Free'}</Text>
      <Text numberOfLines={1} style={[compactStyles.hubStatus,{color:statusTone==='amber'?c.yellow:c.mutedForeground}]}>
        {contract}
      </Text>
    </View>
  </Pressable>;
}
function RatingTile({overall,size='regular'}:{overall:number;size?:'small'|'regular'}) {
  const {game}=useGame();
  const theme=clubTheme(game?.clubs.find(club=>club.id===game.ownClubId));
  return <View style={[compactStyles.ratingTile,size==='small'&&compactStyles.ratingTileSmall,
    {backgroundColor:theme.primary}]}>
    <Text style={[compactStyles.ratingText,{color:theme.onPrimary}]}>{overall}</Text>
  </View>;
}
export function CompactActionSheet({visible,title,description,details=[],actions,onClose,actionStyle='buttons',ratingOverall}:{
  visible:boolean;title:string;description?:string;details?:CompactDetail[];actions:CompactAction[];onClose:()=>void;
  actionStyle?:'buttons'|'list';ratingOverall?:number;
}) {
  return <Modal transparent visible={visible} animationType={Platform.OS==='web'?'none':'slide'} onRequestClose={onClose}>
    <View style={compactStyles.overlay}>
      <Pressable
        testID="compact-action-backdrop"
        accessibilityRole="button"
        accessibilityLabel="Close player actions"
        style={StyleSheet.absoluteFill}
        onPress={onClose}
      />
      <View testID="compact-action-sheet" accessibilityViewIsModal style={compactStyles.sheet}>
        <View style={compactStyles.grabber}/>
        <View style={compactStyles.sheetHeader}>
          {actionStyle==='list'&&ratingOverall!==undefined&&<RatingTile overall={ratingOverall}/>}
          <View style={compactStyles.sheetTitleCopy}>
            <Text numberOfLines={2} style={compactStyles.sheetTitle}>{title}</Text>
            {actionStyle==='list'&&!!description&&<Text numberOfLines={1} style={s.note}>{description}</Text>}
          </View>
          {actionStyle==='list'
            ?<Pressable testID="compact-action-close" accessibilityRole="button" accessibilityLabel="Close player actions"
              onPress={onClose} style={compactStyles.closeIcon}><Text style={compactStyles.closeIconText}>×</Text></Pressable>
            :<Button title="Close" secondary id="compact-action-close" onPress={onClose}/>}
        </View>
        <ScrollView style={compactStyles.sheetScroll} contentContainerStyle={compactStyles.sheetContent}
          keyboardShouldPersistTaps="handled">
          {actionStyle!=='list'&&!!description&&<Text style={s.note}>{description}</Text>}
          {!!details.length&&<View style={compactStyles.detailList}>
            {details.map(detail=><View key={detail.label} style={compactStyles.detailRow}>
              <Text style={compactStyles.detailLabel}>{detail.label}</Text>
              <Text style={compactStyles.detailValue}>{detail.value}</Text>
            </View>)}
          </View>}
          {!actions.length&&<Note>No actions available.</Note>}
          {actions.map(action=>actionStyle==='list'
            ?<Pressable key={action.id} testID={action.id} accessibilityRole="button"
              accessibilityState={{disabled:Boolean(action.disabled)}} disabled={action.disabled}
              onPress={()=>{onClose();action.onPress();}}
              style={({pressed})=>[compactStyles.actionListRow,action.danger&&compactStyles.actionDanger,
                {opacity:action.disabled?.4:pressed?.68:1}]}>
              <Text style={[compactStyles.actionListText,action.danger&&compactStyles.actionDangerText]}>
                {action.title}
              </Text>
              {!!action.hint&&<Text numberOfLines={1} style={compactStyles.actionHint}>{action.hint}</Text>}
            </Pressable>
            :<Button key={action.id} title={action.title} secondary={action.secondary} disabled={action.disabled}
              id={action.id} onPress={()=>{onClose();action.onPress();}}/>)}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
export const s=StyleSheet.create({
  panel:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,borderRadius:colors.radius,padding:colors.space[2],gap:colors.space[1],
    shadowColor:'#26324a',shadowOpacity:.045,shadowRadius:compact(8),shadowOffset:{width:0,height:compact(3)},elevation:1},
  heading:{fontFamily:'Fraunces_600SemiBold',fontSize:colors.text.lg,fontWeight:'600',color:c.foreground},
  text:{fontFamily:'Inter_400Regular',fontSize:colors.text.md,lineHeight:colors.lineHeight.body,color:c.foreground,fontVariant:['tabular-nums']},
  note:{fontFamily:'Inter_400Regular',fontSize:colors.text.sm,lineHeight:colors.lineHeight.compact,color:c.mutedForeground,fontVariant:['tabular-nums']},
  value:{fontFamily:'Inter_700Bold',fontSize:colors.text.md,fontWeight:'700',color:c.foreground,textAlign:'right',flexShrink:1,fontVariant:['tabular-nums']},
  line:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2],paddingVertical:colors.space[1]},
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:colors.space[1]},
  separator:{borderBottomWidth:1,borderColor:c.border,paddingVertical:colors.space[1],gap:colors.space[1]},
  button:{minHeight:44,backgroundColor:c.primary,borderRadius:colors.radius,paddingHorizontal:colors.space[2],paddingVertical:colors.space[2],justifyContent:'center',alignItems:'center'},
  secondary:{backgroundColor:c.secondary},
  buttonText:{fontFamily:'Inter_600SemiBold',fontSize:colors.text.md,fontWeight:'600',color:c.primaryForeground},
});
const compactStyles=StyleSheet.create({
   segmentTrack:{minHeight:44,flexDirection:'row',alignItems:'center',padding:compact(3),gap:compact(2),
    backgroundColor:c.secondary,borderRadius:compact(12)},
   segment:{minHeight:44,flex:1,minWidth:0,justifyContent:'center',alignItems:'center',paddingHorizontal:compact(4),borderRadius:compact(10)},
  segmentSelected:{backgroundColor:c.card,borderWidth:1,borderColor:c.border},
  segmentText:{fontFamily:'Inter_500Medium',fontSize:colors.text.sm,color:c.mutedForeground,fontWeight:'500',fontVariant:['tabular-nums']},
  segmentTextSelected:{color:c.primary,fontWeight:'700'},
  segmentPressed:{opacity:.68},
  interactiveLine:{minHeight:44},
   pillChip:{minHeight:44,paddingHorizontal:compact(10),justifyContent:'center',alignItems:'center',
    borderWidth:1,borderColor:c.border,borderRadius:colors.radiusPill,backgroundColor:c.card},
  pillChipSelected:{backgroundColor:c.primary,borderColor:c.primary},
  pillText:{fontFamily:'Inter_600SemiBold',fontSize:colors.text.sm,color:c.foreground,fontWeight:'600'},
  pillTextSelected:{color:c.primaryForeground},
  playerRow:{
      minHeight:45,flexDirection:'row',alignItems:'center',gap:colors.space[2],
    borderBottomWidth:1,borderColor:c.border,paddingHorizontal:colors.space[1],paddingVertical:colors.space[1],
  },
   hubPlayerRow:{minHeight:44,paddingHorizontal:0,gap:colors.space[1]},
   marketRow:{minHeight:44,flexDirection:'row',alignItems:'center',gap:colors.space[1],
    borderBottomWidth:1,borderColor:c.border,paddingHorizontal:colors.space[1],paddingVertical:colors.space[1]},
   positionBadge:{minWidth:compact(36),height:compact(28),paddingHorizontal:compact(6),borderRadius:compact(8),alignItems:'center',justifyContent:'center'},
   positionBadgeText:{fontFamily:'Inter_700Bold',fontSize:compact(10),fontWeight:'700'},
  playerCopy:{flex:1,minWidth:0,gap:compact(2)},
  playerName:{fontFamily:'Inter_700Bold',fontSize:colors.text.md,fontWeight:'700',color:c.foreground},
  playerMeta:{fontFamily:'Inter_400Regular',fontSize:colors.text.xs,color:c.mutedForeground,fontVariant:['tabular-nums']},
  playerOverall:{fontFamily:'Inter_700Bold',fontSize:colors.text.md,fontWeight:'700',color:c.foreground,fontVariant:['tabular-nums']},
  chevron:{fontSize:colors.text.xl,lineHeight:colors.lineHeight.tight,color:c.mutedForeground},
  ratingTile:{width:compact(56),height:compact(56),justifyContent:'center',alignItems:'center',borderRadius:colors.radius,
    backgroundColor:c.primary},
  ratingTileSmall:{width:44,height:44},
  ratingText:{fontFamily:'Inter_700Bold',fontSize:colors.text.lg,fontWeight:'800',color:c.primaryForeground,fontVariant:['tabular-nums']},
  hubRight:{width:compact(94),alignItems:'flex-end',gap:compact(3)},
  hubValue:{fontFamily:'Inter_700Bold',fontSize:colors.text.md,fontWeight:'800',color:c.foreground,fontVariant:['tabular-nums']},
  hubStatus:{fontFamily:'Inter_700Bold',maxWidth:'100%',fontSize:colors.text.xs,fontWeight:'700',fontVariant:['tabular-nums']},
  overlay:{position:'absolute',top:0,right:0,bottom:0,left:0,flex:1,justifyContent:'flex-end',backgroundColor:c.shadow},
  sheet:{
    width:'100%',maxWidth:compact(560),maxHeight:'82%',alignSelf:'center',
    backgroundColor:c.card,borderTopLeftRadius:colors.radiusLarge,borderTopRightRadius:colors.radiusLarge,
    paddingHorizontal:colors.space[3],paddingTop:colors.space[1],paddingBottom:colors.space[2],gap:colors.space[1],
  },
  grabber:{width:compact(36),height:compact(4),alignSelf:'center',borderRadius:colors.radiusPill,backgroundColor:c.border},
  sheetHeader:{minHeight:compact(52,44),flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2]},
  sheetTitleCopy:{flex:1,minWidth:0,gap:compact(2)},
  sheetTitle:{fontFamily:'Fraunces_600SemiBold',fontSize:colors.text.lg,fontWeight:'700',color:c.foreground},
  closeIcon:{width:44,height:44,borderRadius:colors.radiusPill,justifyContent:'center',alignItems:'center',
    backgroundColor:c.secondary},
  closeIconText:{fontFamily:'Inter_400Regular',fontSize:colors.text.xl,lineHeight:colors.lineHeight.tight,color:c.foreground},
  sheetScroll:{flexShrink:1,minHeight:0},
  sheetContent:{gap:colors.space[1],paddingBottom:colors.space[1]},
  detailList:{borderTopWidth:1,borderBottomWidth:1,borderColor:c.border,paddingVertical:colors.space[1],gap:compact(2)},
  detailRow:{minHeight:compact(24),flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:colors.space[2]},
  detailLabel:{fontFamily:'Inter_400Regular',flex:1,fontSize:colors.text.sm,color:c.mutedForeground,fontVariant:['tabular-nums']},
  detailValue:{fontFamily:'Inter_700Bold',fontSize:colors.text.sm,fontWeight:'700',color:c.foreground,textAlign:'right',fontVariant:['tabular-nums']},
  actionListRow:{minHeight:compact(52,44),flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2],
    paddingHorizontal:colors.space[1],borderBottomWidth:1,borderColor:c.border},
  actionListText:{fontFamily:'Inter_600SemiBold',flexShrink:1,fontSize:colors.text.md,fontWeight:'600',color:c.foreground},
  actionHint:{fontFamily:'Inter_400Regular',flexShrink:0,fontSize:colors.text.sm,color:c.mutedForeground,textAlign:'right',fontVariant:['tabular-nums']},
  actionDanger:{borderBottomWidth:0},
  actionDangerText:{color:c.destructive},
});
