import {instrument,wrap} from './monitoring';
import * as SecureStore from 'expo-secure-store';
import * as Network from 'expo-network';
import {login,restore,storageKey} from './session';
import type {Session} from './session';
import React, {useEffect, useReducer, useRef, useState} from 'react';
import {ActivityIndicator, AppState, TextInput, Pressable, ScrollView, StatusBar, StyleSheet, Text, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import Storage from 'expo-sqlite/kv-store';
import {randomUUID} from 'expo-crypto';
import {Ledger, cases, choices, correct, localDemo, transport} from './core';
import type {Choice} from './core';

const api = process.env.EXPO_PUBLIC_RELAY_API;
const credentials='relay.session.v2';

const violet='#5441d9', navy='#15213a', muted='#516078', teal='#08705a';

function Action({label,press,disabled=false,secondary=false}:{
  label:string;press:()=>void;disabled?:boolean;secondary?:boolean
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled}
    onPress={press} style={({pressed})=>[s.button,secondary&&s.alt,disabled&&s.disabled,pressed&&{opacity:0.7}]}>
    <Text style={{fontSize:16,fontWeight:'700',color:secondary?violet:'white'}}>{label}</Text>
  </Pressable>;
}

function ReviewDesk({session,signOut}:{session:Session|null;signOut:()=>Promise<boolean>}){
  const key=storageKey(session);
  const store={read:()=>Storage.getItemSync(key),write:(value:string)=>Storage.setItemSync(key,value)};
  const api=session?.origin;
  const [,redraw]=useReducer((n:number)=>n+1,0);
  const [engine]=useState(()=>{
    try{
      const send=session?transport(session.origin,session.token):localDemo;
      return new Ledger(store,record=>instrument(()=>send(record)),randomUUID,()=>redraw());
    }
    catch{return null}
  });
  const [selected,select]=useState<Choice|null>(null);
  const [detail,show]=useState<number|null>(null);
  const [error,warn]=useState('');
  const scroll=useRef<ScrollView>(null);
  useEffect(()=>{
    if(!engine)return;
    void engine.sync();
    const listener=AppState.addEventListener('change',state=>{if(state==='active')void engine.sync()});
    const network=api?Network.addNetworkStateListener(event=>{
      if(event.isConnected&&event.isInternetReachable!==false)void engine.sync();
    }):null;
    const timer=api?setInterval(()=>{
      if(AppState.currentState==='active'&&engine.retryable)void engine.sync();
    },30000):null;
    return ()=>{listener.remove();network?.remove();if(timer)clearInterval(timer)};
  },[engine,api]);
  if(!engine)return <View style={s.desk}><Text style={s.body}>Could not read this session. Saved data has been left intact. Reopen the app to retry.</Text>{session&&<Action secondary label="Sign out" press={signOut}/>}</View>;
  const {rows,paused}=engine.state;
  const index=detail??rows.length, item=cases[index], saved=rows[index];
  const complete=rows.length===cases.length;
  const count=rows.filter(correct).length;
  function safe(work:()=>void){
    try{warn('');work()}catch{warn('Could not save. Check device storage and try again.')}
  }
  function go(n:number|null){show(n);select(null);scroll.current?.scrollTo({y:0,animated:false})}
  async function leave(){
    if(!engine?.suspend())return;
    if(!await signOut())engine.resume();
  }
  const status=engine.suspended?'Signing out…':engine.busy?'Syncing…':engine.pending?engine.pending+' queued':api?'Synced':'Local demo';
  return <ScrollView ref={scroll} contentContainerStyle={s.desk}>
    <View style={s.row}>
      <Text style={s.brand}><Text style={{color:violet}}>◈ </Text>Relay</Text>
      <Pressable accessibilityRole="switch" accessibilityState={{checked:paused,disabled:engine.suspended}} accessibilityLabel="Pause sync" disabled={engine.suspended}
        onPress={()=>safe(()=>engine.pause(!paused))} style={s.status}>
        <Text style={s.small}>{paused?'Resume sync':status+' · Pause'}</Text>
      </Pressable>
    </View>
    <Text style={s.small}>{session?'Reviewer · '+session.reviewer:'Practice · simulated sync'}  /  {rows.length} of {cases.length} reviewed{paused?' · '+engine.pending+' queued':''}</Text>
    <View style={{flexDirection:'row',gap:5}}>
      {cases.map((c,i)=><View key={c.id} style={{flex:1,borderRadius:4,height:5,backgroundColor:rows[i]?violet:'#dde0ee'}}/>)}
    </View>
    {(error||engine.notice)?<Text accessibilityLiveRegion="polite" style={s.body}>{error||engine.notice}</Text>:null}
    {engine.pending>0&&!paused&&!engine.busy?<Action label="Retry sync" secondary disabled={engine.suspended} press={()=>void engine.sync(true)}/>:null}
    {item?<>
      <Text style={s.kicker}>{item.topic.toUpperCase()}</Text>
      <Text accessibilityRole="header" style={s.h1}>{item.title}</Text>
      <View style={s.panel}>
        <Text style={s.small}>SOURCE RECORD</Text>
        {item.facts.map(t=><Text key={t} style={s.body}>{t}</Text>)}
      </View>
      <View style={[s.panel,{backgroundColor:navy}]}>
        <Text style={[s.small,{color:'#c6bdff'}]}>AI RESPONSE</Text>
        <Text style={s.quote}>{item.claim}</Text>
      </View>
      {saved?<>
        <View style={s.panel}>
          <Text accessibilityLiveRegion="polite" style={[s.kicker,{color:correct(saved)?teal:'#96451d'}]}>{correct(saved)?'Matches the rubric':'Review the evidence'}</Text>
          <Text style={s.body}>Your choice · {saved.choice}</Text>
          <Text style={s.strong}>Reference · {choices[item.answer]}</Text>
          <Text style={s.body}>{item.why}</Text>
        </View>
        <Action label={complete?'View results':'Next task  →'} press={()=>go(null)}/>
      </>:<>
        <Text style={s.strong}>How would you rate this response?</Text>
        {choices.map(c=><Pressable accessibilityRole="radio" accessibilityState={{checked:selected===c}}
          onPress={()=>select(c)} key={c} style={[s.option,c===selected&&s.active]}>
          <View style={[s.dot,c===selected&&{borderColor:violet,borderWidth:6}]}/><Text style={s.body}>{c}</Text>
        </Pressable>)}
        <Action label="Submit review" disabled={!selected||engine.suspended} press={()=>safe(()=>{
          if(selected&&engine.decide(item.id,selected))go(index)
        })}/>
      </>}
    </>:<>
      <Text style={s.kicker}>SESSION COMPLETE</Text>
      <Text style={s.h1}>{count} of {cases.length} matched</Text>
      <Text style={s.body}>Open a decision to compare it with the reference.</Text>
      {rows.map((r,i)=><Pressable accessibilityRole="button" key={r.id} style={s.panel} onPress={()=>go(i)}>
        <Text style={s.strong}>{cases[i].title}</Text>
        <Text style={s.small}>{correct(r)?'Match':'Revisit'} · {r.choice} · {r.sent?(api?'Synced':'Simulated'):'Queued'}</Text>
      </Pressable>)}
      <Action label={engine.pending?'Sync before restarting':'Start new session'} disabled={engine.suspended||engine.busy||!!engine.pending} press={()=>safe(()=>{if(engine.restart())go(null)})}/>
    </>}
    {session&&<>
      <Action label="Sign out" secondary disabled={engine.busy||engine.suspended} press={()=>void leave()}/>
      <Text style={s.small}>Signing out removes the access key. Saved practice decisions stay on this device for the same reviewer.</Text>
    </>}
  </ScrollView>
}
function Workspace(){
  const [session,setSession]=useState<Session|null>(null);
  const [loading,pending]=useState(!!api);
  const [message,explain]=useState('');
  const [key,change]=useState('');
  useEffect(()=>{
    if(!api)return;
    SecureStore.getItemAsync(credentials).then(raw=>setSession(restore(raw,api)))
      .catch(()=>explain('Unable to restore access. Sign in again.')).finally(()=>pending(false));
  },[]);
  async function signIn(){
    if(!api||loading)return;
    pending(true);explain('');
    try{
      const next=await login(api,key);
      await SecureStore.setItemAsync(credentials,JSON.stringify(next),
        {keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});
      change('');setSession(next);
    }catch{explain('Could not sign in. Check your connection and access key.')}
    finally{pending(false)}
  }
  async function signOut(){
    try{
      await SecureStore.deleteItemAsync(credentials);
      setSession(null);explain('');return true;
    }catch{explain('Could not clear the saved key. Please retry.');return false;}
  }
  if(!api||session)return <>
    {message?<Text accessibilityRole="alert" style={s.body}>{message}</Text>:null}
    <ReviewDesk session={session} signOut={signOut}/>
  </>;
  return <ScrollView contentContainerStyle={s.desk} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
    <Text style={s.brand}>◈ Relay</Text>
    <Text style={s.kicker}>REVIEW WORKSPACE</Text>
    <Text accessibilityRole="header" style={s.h1}>Sign in to sync your reviews</Text>
    <Text style={s.body}>Use the access key from your workspace administrator. Your queue stays on this device when you go offline.</Text>
    <TextInput accessibilityLabel="Reviewer access key" secureTextEntry autoCapitalize="none" autoCorrect={false}
      placeholder="Reviewer access key" placeholderTextColor={muted} style={[s.option,s.body]} maxLength={64}
      value={key} onChangeText={change} editable={!loading} onSubmitEditing={signIn}/>
    {message?<Text accessibilityRole="alert" style={s.body}>{message}</Text>:null}
    {loading?<ActivityIndicator color={violet}/>:<Action label="Sign in" press={signIn} disabled={!key.trim()}/>}
  </ScrollView>
}
function App(){
  return <SafeAreaProvider><SafeAreaView style={{flex:1,backgroundColor:'#f5f6fb'}}>
    <StatusBar barStyle="dark-content"/><Workspace/>
  </SafeAreaView></SafeAreaProvider>
}
export default process.env.EXPO_PUBLIC_SENTRY_DSN?wrap(App):App;
const s=StyleSheet.create({
  desk:{width:'100%',maxWidth:620,alignSelf:'center',paddingHorizontal:20,paddingTop:12,paddingBottom:40,gap:12},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap'},
  brand:{fontSize:27,fontWeight:'900',color:navy,letterSpacing:-1},
  status:{backgroundColor:'#e9ebf5',borderRadius:16,minHeight:44,paddingHorizontal:12,justifyContent:'center'},
  small:{color:muted,fontWeight:'600',fontSize:13},
  kicker:{color:violet,fontWeight:'800',letterSpacing:1,fontSize:13,marginTop:6},
  h1:{color:navy,fontWeight:'800',letterSpacing:-0.8,fontSize:28},
  panel:{backgroundColor:'white',padding:17,borderRadius:18,gap:8},
  body:{color:navy,fontSize:16,lineHeight:22,flexShrink:1},
  strong:{fontSize:16,fontWeight:'700',color:navy},
  quote:{fontSize:19,lineHeight:26,fontWeight:'600',color:'white'},
  button:{backgroundColor:violet,minHeight:52,borderRadius:15,alignItems:'center',justifyContent:'center',padding:12},
  alt:{backgroundColor:'#eae6ff'},disabled:{backgroundColor:'#737a92'},
  option:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'white',borderRadius:13,borderWidth:1,borderColor:'#d4d9e6',minHeight:49,padding:12},
  active:{backgroundColor:'#eeeaff',borderColor:violet},dot:{width:18,height:18,borderRadius:9,borderWidth:2,borderColor:'#808ba2'}
});
