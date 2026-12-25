// Public config only. Never bundle reviewer credentials or upload tokens.
module.exports = ({config}) => {
  const {EXPO_PUBLIC_RELAY_API:api, EXPO_PUBLIC_SENTRY_DSN:dsn,
    SENTRY_ORG:organization, SENTRY_PROJECT:project, EAS_PROJECT_ID:projectId} = process.env;
  if(api){
    const url = new URL(api);
    if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)
      throw Error('Set EXPO_PUBLIC_RELAY_API to an HTTPS base URL without credentials');
  }
  const plugins = [...config.plugins, 'expo-secure-store'];
  if(dsn&&organization&&project)plugins.push(['@sentry/react-native/expo',{organization,project}]);
  if(process.env.EAS_BUILD_PROFILE==='production'&&!(api&&dsn&&organization&&project&&projectId)){
    throw Error('Missing production API, monitoring or EAS configuration');
  }
  return {...config,plugins,version:'1.1.0',extra:projectId?{eas:{projectId}}:{}};
};
