import React, { useMemo, useRef, useState } from 'react';
import {
  Modal, PanResponder, Pressable, StyleSheet, View,
} from 'react-native';
import type { GestureResponderEvent, PanResponderGestureState } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText as Text } from './AppText';

type Point={x:number;y:number};
type ZoomState={scale:number;offset:Point};
const initialZoom:ZoomState={scale:1,offset:{x:0,y:0}};
const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,value));
function touchDistance(event:GestureResponderEvent):number {
  const touches=(event.nativeEvent as typeof event.nativeEvent&{
    touches?:Array<{pageX:number;pageY:number}>;
  }).touches??[];
  if(touches.length<2)return 0;
  return Math.hypot(touches[1]!.pageX-touches[0]!.pageX,touches[1]!.pageY-touches[0]!.pageY);
}

export function StadiumZoomViewer({visible,source,label,onClose}:{
  visible:boolean;source:number;label:string;onClose:()=>void;
}) {
  const insets=useSafeAreaInsets();
  const [zoom,setZoom]=useState(initialZoom);
  const zoomRef=useRef(initialZoom),pinchStart=useRef<{distance:number;scale:number}|null>(null);
  const panStart=useRef<Point|null>(null);
  const updateZoom=(next:ZoomState)=>{
    zoomRef.current=next;
    setZoom(next);
  };
  const reset=()=>updateZoom(initialZoom);
  const panResponder=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onMoveShouldSetPanResponder:(event:GestureResponderEvent,gesture:PanResponderGestureState)=>
      touchDistance(event)>0||zoomRef.current.scale>1.02||Math.abs(gesture.dx)>5||Math.abs(gesture.dy)>5,
    onPanResponderGrant:(event:GestureResponderEvent)=>{
      const distance=touchDistance(event);
      pinchStart.current=distance>0?{distance,scale:zoomRef.current.scale}:null;
      panStart.current={...zoomRef.current.offset};
    },
    onPanResponderMove:(event:GestureResponderEvent,gesture:PanResponderGestureState)=>{
      const distance=touchDistance(event);
      if(distance>0) {
        if(!pinchStart.current) {
          pinchStart.current={distance,scale:zoomRef.current.scale};
          return;
        }
        const scale=clamp(pinchStart.current.scale*distance/pinchStart.current.distance,1,4);
        updateZoom({scale,offset:scale<=1.02?{x:0,y:0}:zoomRef.current.offset});
      } else if(zoomRef.current.scale>1.02) {
        if(!panStart.current)panStart.current={...zoomRef.current.offset};
        updateZoom({
          scale:zoomRef.current.scale,
          offset:{x:panStart.current.x+gesture.dx,y:panStart.current.y+gesture.dy},
        });
      }
    },
    onPanResponderRelease:()=>{
      pinchStart.current=null;
      panStart.current=null;
      if(zoomRef.current.scale<=1.02)reset();
    },
    onPanResponderTerminationRequest:()=>false,
  }),[]);
  return <Modal visible={visible} transparent animationType="fade" statusBarTranslucent
    onRequestClose={()=>{reset();onClose();}}>
    <View testID="stadium-zoom-viewer" style={styles.backdrop}>
      <View style={[styles.topBar,{paddingTop:Math.max(insets.top,12)}]}>
        <Text numberOfLines={1} style={styles.title}>{label}</Text>
        <Pressable testID="stadium-zoom-close" accessibilityRole="button" accessibilityLabel="Close image viewer"
          onPress={()=>{reset();onClose();}} style={styles.closeButton}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      </View>
      <View testID="stadium-zoom-image-frame" style={styles.imageFrame} {...panResponder.panHandlers}>
        <ExpoImage source={source} contentFit="contain" style={[styles.image,{
          transform:[
            {translateX:zoom.offset.x},{translateY:zoom.offset.y},{scale:zoom.scale},
          ],
        }]} accessibilityLabel={label}/>
      </View>
      <View style={[styles.bottomBar,{paddingBottom:Math.max(insets.bottom,12)}]}>
        <Text style={styles.hint}>{zoom.scale>1.02?'Drag to move · Pinch to zoom':'Pinch to zoom'}</Text>
        {zoom.scale>1.02&&<Pressable accessibilityRole="button" onPress={reset} style={styles.resetButton}>
          <Text style={styles.resetText}>Reset view</Text>
        </Pressable>}
      </View>
    </View>
  </Modal>;
}

const styles=StyleSheet.create({
  backdrop:{flex:1,backgroundColor:'#101726'},
  topBar:{minHeight:compactSize(58),paddingHorizontal:16,flexDirection:'row',alignItems:'center',gap:12},
  title:{flex:1,color:'#ffffff',fontSize:14,fontWeight:'700'},
  closeButton:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:22,backgroundColor:'rgba(255,255,255,.14)'},
  closeText:{color:'#ffffff',fontSize:30,lineHeight:32,fontWeight:'300'},
  imageFrame:{flex:1,overflow:'hidden',alignItems:'center',justifyContent:'center'},
  image:{width:'100%',height:'100%'},
  bottomBar:{minHeight:50,alignItems:'center',justifyContent:'center',paddingHorizontal:16,gap:8},
  hint:{color:'rgba(255,255,255,.78)',fontSize:12},
  resetButton:{minHeight:44,justifyContent:'center',paddingHorizontal:14},
  resetText:{color:'#ffffff',fontSize:13,fontWeight:'700'},
});
function compactSize(value:number):number {
  return Math.max(44,value);
}
