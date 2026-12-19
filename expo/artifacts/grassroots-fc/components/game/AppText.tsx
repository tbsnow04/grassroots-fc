import React from 'react';
import { StyleSheet, Text as NativeText } from 'react-native';

type AppTextProps=React.ComponentProps<typeof NativeText>;

const numericStyle={fontFamily:'Inter_700Bold',fontWeight:'700' as const,fontVariant:['tabular-nums'] as const};
const numericPattern=/(\d+(?:[,.]\d+)*(?:%|st|nd|rd|th)?)/gi;

function plainText(node:React.ReactNode):string {
  if(typeof node==='string'||typeof node==='number')return String(node);
  if(Array.isArray(node))return node.map(plainText).join('');
  if(React.isValidElement(node))return plainText((node.props as {children?:React.ReactNode}).children);
  return '';
}

function emphasizeNumbers(node:React.ReactNode,keyPrefix='value'):React.ReactNode {
  if(typeof node==='string') {
    return node.split(numericPattern).filter(Boolean).map((part,index)=>
      /^\d/.test(part)
        ?<NativeText key={`${keyPrefix}-${index}`} style={numericStyle}>{part}</NativeText>
        :part,
    );
  }
  if(typeof node==='number')return <NativeText key={keyPrefix} style={numericStyle}>{node}</NativeText>;
  if(Array.isArray(node))return node.flatMap((child,index)=>{
    const emphasized=emphasizeNumbers(child,`${keyPrefix}-${index}`);
    return Array.isArray(emphasized)?emphasized:[emphasized];
  });
  return node;
}

/** Applies the shared Inter body face and bold tabular figures to displayed numbers. */
export function AppText({children,style,...props}:AppTextProps) {
  const flattened=StyleSheet.flatten(style);
  const fontWeight=flattened?.fontWeight;
  const weight=fontWeight==='bold'?700:Number(fontWeight??400);
  const content=plainText(children);
  const heading=Number(flattened?.fontSize??0)>=18&&weight>=600&&!/\d/.test(content);
  return <NativeText {...props}
    style={[{fontFamily:heading?'Fraunces_600SemiBold':'Inter_400Regular',fontVariant:['tabular-nums']},style]}>
    {emphasizeNumbers(children)}
  </NativeText>;
}
