import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { MAPBOX_PUBLIC_TOKEN } from '@daloa/config';
import { colors } from '@daloa/ui';

type Coords = { lat: number; lng: number };

interface LiveTrackingMapProps {
  /** Position du livreur, mise à jour en direct. */
  driver: Coords | null;
  /** Lieu de livraison (point GPS posé par l'acheteur). */
  home: Coords | null;
}

/** Centre de Daloa : cadrage de départ quand aucun point n'est encore connu. */
const DALOA = { lat: 6.8773, lng: -6.4502 };

/**
 * Carte de suivi en lecture seule. Le HTML est chargé une seule fois ; on ne
 * pousse ensuite que les nouvelles positions, pour que la carte ne clignote pas
 * et que le zoom choisi par l'utilisateur soit gardé. Le cadrage se fait au
 * premier point connu, puis seulement si le livreur sort de l'écran.
 */
export const LiveTrackingMap: React.FC<LiveTrackingMapProps> = ({ driver, home }) => {
  const webRef = useRef<WebView>(null);
  const iframeRef = useRef<any>(null);
  const readyRef = useRef(false);

  const html = useMemo(() => {
    const start = home || driver || DALOA;
    const tileUrl = MAPBOX_PUBLIC_TOKEN
      ? `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/256/{z}/{x}/{y}@2x?access_token=${MAPBOX_PUBLIC_TOKEN}`
      : 'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png';
    const orange = colors.primary.DEFAULT;
    const blue = colors.secondary.DEFAULT;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no"/><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><style>*{margin:0;padding:0;box-sizing:border-box;}body,html,#map{width:100%;height:100%;background:#E5E7EB;}
.pin{display:flex;align-items:center;justify-content:center;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.25);}
.drv{width:34px;height:34px;background:${orange};}
.home{width:22px;height:22px;background:${blue};}
.halo{position:absolute;width:34px;height:34px;border-radius:50%;background:${orange};opacity:.35;animation:p 1.8s ease-out infinite;}
@keyframes p{from{transform:scale(1);opacity:.4}to{transform:scale(2.4);opacity:0}}
</style></head><body><div id="map"></div><script>
var map=L.map('map',{zoomControl:false,attributionControl:false,minZoom:11}).setView([${start.lat},${start.lng}],14);
L.tileLayer('${tileUrl}',{maxZoom:19}).addTo(map);
var moto='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h3l3 7.5M5.5 17.5 9 10h6l3.5 7.5"/></svg>';
var drvIcon=L.divIcon({className:'',iconSize:[34,34],iconAnchor:[17,17],html:'<div class="halo"></div><div class="pin drv">'+moto+'</div>'});
var homeIcon=L.divIcon({className:'',iconSize:[22,22],iconAnchor:[11,11],html:'<div class="pin home"></div>'});
var drv=null,home=null,framed=false;
function frame(){var pts=[];if(drv)pts.push(drv.getLatLng());if(home)pts.push(home.getLatLng());if(!pts.length)return;
 if(pts.length>1){map.fitBounds(L.latLngBounds(pts),{padding:[40,40],maxZoom:16});}else{map.setView(pts[0],15);}framed=true;}
window.__update=function(d){
 if(d.home){if(!home){home=L.marker([d.home.lat,d.home.lng],{icon:homeIcon}).addTo(map);}else{home.setLatLng([d.home.lat,d.home.lng]);}}
 if(d.driver){if(!drv){drv=L.marker([d.driver.lat,d.driver.lng],{icon:drvIcon,zIndexOffset:1000}).addTo(map);}else{drv.setLatLng([d.driver.lat,d.driver.lng]);}}
 if(!framed){frame();}else if(drv&&!map.getBounds().pad(-0.1).contains(drv.getLatLng())){map.panTo(drv.getLatLng());}
};
function send(o){var m=JSON.stringify(o);if(window.ReactNativeWebView&&window.ReactNativeWebView.postMessage){window.ReactNativeWebView.postMessage(m);}else if(window.parent){window.parent.postMessage(m,'*');}}
window.addEventListener('message',function(e){try{var d=typeof e.data==='string'?JSON.parse(e.data):e.data;if(d&&d.type==='UPDATE')window.__update(d);}catch(err){}});
send({type:'READY'});
</script></body></html>`;
    // Le HTML n'est jamais régénéré : les positions arrivent par __update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const push = () => {
    if (!readyRef.current) return;
    const payload = { type: 'UPDATE', driver, home };
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(JSON.stringify(payload), '*');
    } else {
      webRef.current?.injectJavaScript(`window.__update(${JSON.stringify(payload)});true;`);
    }
  };

  const key = `${driver?.lat},${driver?.lng}|${home?.lat},${home?.lng}`;
  useEffect(() => {
    push();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const handleMessage = (raw: string) => {
    try {
      if (JSON.parse(raw)?.type === 'READY') {
        readyRef.current = true;
        push();
      }
    } catch {
      // message non JSON : ignoré
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const listener = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      handleMessage(typeof event.data === 'string' ? event.data : JSON.stringify(event.data));
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  });

  if (Platform.OS === 'web') {
    return (
      <View style={styles.fill}>
        {/* @ts-ignore iframe DOM sur le web */}
        <iframe ref={iframeRef} srcDoc={html} style={styles.iframe} title="Position du livreur" />
      </View>
    );
  }

  return (
    <WebView
      ref={webRef}
      originWhitelist={['*']}
      source={{ html }}
      style={styles.fill}
      javaScriptEnabled
      domStorageEnabled
      setSupportMultipleWindows={false}
      nestedScrollEnabled
      scrollEnabled={false}
      overScrollMode="never"
      onMessage={(event) => handleMessage(event.nativeEvent.data)}
    />
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: 'transparent' },
  iframe: { width: '100%', height: '100%', border: 'none' } as any,
});
