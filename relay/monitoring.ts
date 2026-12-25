import * as Sentry from '@sentry/react-native';
const dsn=process.env.EXPO_PUBLIC_SENTRY_DSN;
if(dsn){
  Sentry.init({
    dsn, sendDefaultPii:false, tracesSampleRate:0.1,
    enableAutoSessionTracking:true, enableNativeCrashHandling:true,
    beforeBreadcrumb(b){return b.category==='app.lifecycle'?b:null},
    beforeSend(event){
      delete event.request;delete event.user;delete event.extra;delete event.breadcrumbs;
      for(const ex of event.exception?.values??[])ex.value='Relay application error';
      delete event.message;
      return event;
    }
  });
}
export function instrument<T>(work:()=>Promise<T>){
  return dsn?Sentry.startSpan({op:'relay.sync',name:'Save review'},work):work();
}
export const wrap=Sentry.wrap;
