import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import colors, { compact } from '@/constants/colors';
import type { Formation, PlayStyle } from '@/game/types';
import type { FitLabel } from '@/game/tactics';
import { AppText as Text } from './AppText';

const c=colors.light;
const formations:Formation[]=['4-4-2','4-3-3','5-3-2'];
const stylesList:PlayStyle[]=['Possession','Counter-attack','High press'];

export function LineupControls({
  formation,style,fitLabel,onFormationChange,onStyleChange,onAutoPick,prefix='lineup',
}:{
  formation:Formation;style:PlayStyle;fitLabel:FitLabel;
  onFormationChange:(formation:Formation)=>void;
  onStyleChange:(style:PlayStyle)=>void;
  onAutoPick?:()=>void;
  prefix?:string;
}) {
  const [menuOpen,setMenuOpen]=useState(false);
  return <View style={styles.controls}>
    <View style={styles.segmentTrack} accessibilityRole="tablist">
      {formations.map(item=><Pressable key={item} testID={`${prefix}-formation-${item}`}
        accessibilityRole="tab" accessibilityState={{selected:formation===item}}
        onPress={()=>onFormationChange(item)}
        style={({pressed})=>[styles.segment,formation===item&&styles.segmentSelected,pressed&&styles.pressed]}>
        <Text style={[styles.segmentText,formation===item&&styles.segmentTextSelected]}>{item}</Text>
      </Pressable>)}
    </View>
    <View style={styles.optionRow}>
      <View style={styles.dropdownAnchor}>
        <Pressable testID={`${prefix}-style-dropdown`} accessibilityRole="button"
          accessibilityLabel={`Playing style: ${style}`} accessibilityState={{expanded:menuOpen}}
          onPress={()=>setMenuOpen(open=>!open)} style={({pressed})=>[styles.styleButton,pressed&&styles.pressed]}>
          <Text numberOfLines={1} style={styles.styleText}>{style}</Text>
          <Feather name={menuOpen?'chevron-up':'chevron-down'} size={compact(16)} color={c.mutedForeground}/>
        </Pressable>
        {menuOpen&&<View style={styles.menu}>
          {stylesList.map(item=><Pressable key={item} testID={`${prefix}-style-${item.toLowerCase().replaceAll(' ','-')}`}
            accessibilityRole="button" accessibilityState={{selected:style===item}}
            onPress={()=>{onStyleChange(item);setMenuOpen(false);}}
            style={({pressed})=>[styles.menuOption,style===item&&styles.menuOptionSelected,pressed&&styles.pressed]}>
            <Text style={[styles.menuText,style===item&&styles.menuTextSelected]}>{item}</Text>
          </Pressable>)}
        </View>}
      </View>
      <View style={[styles.fitPill,{backgroundColor:colors.fitSurface[fitLabel]}]} accessibilityLabel={`${fitLabel} fit`}>
        <Text style={[styles.fitText,{color:colors.fit[fitLabel]}]}>{fitLabel} fit</Text>
      </View>
      {onAutoPick&&<Pressable testID={`${prefix}-auto-pick`} accessibilityRole="button"
        onPress={onAutoPick} style={({pressed})=>[styles.autoPick,pressed&&styles.pressed]}>
        <Text style={styles.autoPickText}>Auto-pick</Text>
      </Pressable>}
    </View>
  </View>;
}

const styles=StyleSheet.create({
  controls:{gap:colors.space[2],zIndex:5},
  segmentTrack:{minHeight:44,flexDirection:'row',alignItems:'center',padding:compact(3),gap:compact(2),
    backgroundColor:c.secondary,borderRadius:compact(12)},
  segment:{minHeight:44,flex:1,justifyContent:'center',alignItems:'center',borderRadius:compact(10)},
  segmentSelected:{backgroundColor:c.card,borderWidth:1,borderColor:c.border},
  segmentText:{fontSize:colors.text.md,color:c.mutedForeground,fontWeight:'500'},
  segmentTextSelected:{color:c.primary,fontWeight:'700'},
  optionRow:{minHeight:44,flexDirection:'row',alignItems:'center',gap:colors.space[2]},
  dropdownAnchor:{zIndex:10,flex:1,maxWidth:compact(150),minWidth:compact(124),position:'relative'},
  styleButton:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between',
    paddingHorizontal:colors.space[2],borderWidth:1,borderColor:c.border,borderRadius:compact(10),backgroundColor:c.card},
  styleText:{flex:1,fontSize:colors.text.md,color:c.foreground,fontWeight:'500'},
  menu:{position:'absolute',top:44,left:0,right:0,zIndex:20,padding:colors.space[1],
    borderWidth:1,borderColor:c.border,borderRadius:compact(10),backgroundColor:c.card,
    shadowColor:c.shadow,shadowOpacity:.16,shadowRadius:compact(8),shadowOffset:{width:0,height:compact(4)},elevation:8},
  menuOption:{minHeight:44,justifyContent:'center',paddingHorizontal:colors.space[2],borderRadius:compact(8)},
  menuOptionSelected:{backgroundColor:c.accent},
  menuText:{fontSize:colors.text.sm,color:c.foreground},
  menuTextSelected:{color:c.primary,fontWeight:'700'},
  fitPill:{minHeight:compact(30),paddingHorizontal:colors.space[2],borderRadius:colors.radiusPill,justifyContent:'center',alignItems:'center'},
  fitText:{fontSize:colors.text.sm,fontWeight:'700'},
  autoPick:{minHeight:44,justifyContent:'center',paddingHorizontal:colors.space[1],marginLeft:'auto'},
  autoPickText:{fontSize:colors.text.md,color:c.primary,fontWeight:'700'},
  pressed:{opacity:.7},
});
