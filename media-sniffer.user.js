// ==UserScript==
// @name         移动端媒体嗅探器
// @namespace    https://github.com/qzhengpyuan/mobile-media-sniffer
// @version      0.5.22
// @description  手机优先的网页视频嗅探、m3u8 解析、TS→MP4 合并、持久队列与批量下载
// @author       qzhengpyuan
// @match        *://*/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_setClipboard
// @grant        GM_download
// @grant        GM_registerMenuCommand
// @grant        GM_addValueChangeListener
// @connect      *
// ==/UserScript==

(function (root) {
  'use strict';

  var IS_BROWSER = typeof window !== 'undefined' && typeof document !== 'undefined';
  var IS_TOP = false;
  if (IS_BROWSER) {
    try { IS_TOP = window.top === window.self; } catch (e) { IS_TOP = false; }
  }

  var VERSION = '0.5.22';
  var WORKER_FLAG = 'mms-worker';
  var K_QUEUE = 'mms.queue.v1';
  var K_WORKER = 'mms.worker.v1';
  var K_SETTINGS = 'mms.settings.v1';
  // 删除过的 id 只存在当下这个页面里，刷新就没了，别的标签页把旧快照写回来它们又活了。
  var K_TOMB = 'mms.gone.v1';
  var DEBUG = false;

  // mux.js（Apache-2.0）只用来把 TS 重封装成 fMP4；浏览器里首次用到才求值，Node 单测环境不碰它。
  var MUX = null;
  function getMux() {
    if (MUX) return MUX;
    if (!IS_BROWSER) return null;
    try {
      var mod = { exports: {} };
      (function (module, exports, require, define) {
/*! @name mux.js @version 6.3.0 @license Apache-2.0 */
!function(t,e){"object"==typeof exports&&"undefined"!=typeof module?module.exports=e(require("global/window")):"function"==typeof define&&define.amd?define(["global/window"],e):(t="undefined"!=typeof globalThis?globalThis:t||self).muxjs=e(t.window)}(this,(function(t){"use strict";function e(t){return t&&"object"==typeof t&&"default"in t?t:{default:t}}var i=e(t),n=function(){this.init=function(){var t={};this.on=function(e,i){t[e]||(t[e]=[]),t[e]=t[e].concat(i)},this.off=function(e,i){var n;return!!t[e]&&(n=t[e].indexOf(i),t[e]=t[e].slice(),t[e].splice(n,1),n>-1)},this.trigger=function(e){var i,n,a,r;if(i=t[e])if(2===arguments.length)for(a=i.length,n=0;n<a;++n)i[n].call(this,arguments[1]);else{for(r=[],n=arguments.length,n=1;n<arguments.length;++n)r.push(arguments[n]);for(a=i.length,n=0;n<a;++n)i[n].apply(this,r)}},this.dispose=function(){t={}}}};n.prototype.pipe=function(t){return this.on("data",(function(e){t.push(e)})),this.on("done",(function(e){t.flush(e)})),this.on("partialdone",(function(e){t.partialFlush(e)})),this.on("endedtimeline",(function(e){t.endTimeline(e)})),this.on("reset",(function(e){t.reset(e)})),t},n.prototype.push=function(t){this.trigger("data",t)},n.prototype.flush=function(t){this.trigger("done",t)},n.prototype.partialFlush=function(t){this.trigger("partialdone",t)},n.prototype.endTimeline=function(t){this.trigger("endedtimeline",t)},n.prototype.reset=function(t){this.trigger("reset",t)};var a,r,s,o,d,h,p,u=n,l=9e4;d=function(t,e){return a(o(t,e))},h=function(t,e){return r(s(t),e)},p=function(t,e,i){return s(i?t:t-e)};var c,f=l,g=(a=function(t){return t*l},r=function(t,e){return t*e},s=function(t){return t/l}),m=(o=function(t,e){return t/e},d),y=h,b=p,v=f,S=[96e3,88200,64e3,48e3,44100,32e3,24e3,22050,16e3,12e3,11025,8e3,7350];(c=function(t){var e,i=0;c.prototype.init.call(this),this.skipWarn_=function(t,e){this.trigger("log",{level:"warn",message:"adts skiping bytes "+t+" to "+e+" in frame "+i+" outside syncword"})},this.push=function(n){var a,r,s,o,d,h=0;if(t||(i=0),"audio"===n.type){var p;for(e&&e.length?(s=e,(e=new Uint8Array(s.byteLength+n.data.byteLength)).set(s),e.set(n.data,s.byteLength)):e=n.data;h+7<e.length;)if(255===e[h]&&240==(246&e[h+1])){if("number"==typeof p&&(this.skipWarn_(p,h),p=null),r=2*(1&~e[h+1]),a=(3&e[h+3])<<11|e[h+4]<<3|(224&e[h+5])>>5,d=(o=1024*(1+(3&e[h+6])))*v/S[(60&e[h+2])>>>2],e.byteLength-h<a)break;this.trigger("data",{pts:n.pts+i*d,dts:n.dts+i*d,sampleCount:o,audioobjecttype:1+(e[h+2]>>>6&3),channelcount:(1&e[h+2])<<2|(192&e[h+3])>>>6,samplerate:S[(60&e[h+2])>>>2],samplingfrequencyindex:(60&e[h+2])>>>2,samplesize:16,data:e.subarray(h+7+r,h+a)}),i++,h+=a}else"number"!=typeof p&&(p=h),h++;"number"==typeof p&&(this.skipWarn_(p,h),p=null),e=e.subarray(h)}},this.flush=function(){i=0,this.trigger("done")},this.reset=function(){e=void 0,this.trigger("reset")},this.endTimeline=function(){e=void 0,this.trigger("endedtimeline")}}).prototype=new u;var w,T,_,k=c,U=function(t){var e=t.byteLength,i=0,n=0;this.length=function(){return 8*e},this.bitsAvailable=function(){return 8*e+n},this.loadWord=function(){var a=t.byteLength-e,r=new Uint8Array(4),s=Math.min(4,e);if(0===s)throw new Error("no bytes available");r.set(t.subarray(a,a+s)),i=new DataView(r.buffer).getUint32(0),n=8*s,e-=s},this.skipBits=function(t){var a;n>t?(i<<=t,n-=t):(t-=n,t-=8*(a=Math.floor(t/8)),e-=a,this.loadWord(),i<<=t,n-=t)},this.readBits=function(t){var a=Math.min(n,t),r=i>>>32-a;return(n-=a)>0?i<<=a:e>0&&this.loadWord(),(a=t-a)>0?r<<a|this.readBits(a):r},this.skipLeadingZeros=function(){var t;for(t=0;t<n;++t)if(0!=(i&2147483648>>>t))return i<<=t,n-=t,t;return this.loadWord(),t+this.skipLeadingZeros()},this.skipUnsignedExpGolomb=function(){this.skipBits(1+this.skipLeadingZeros())},this.skipExpGolomb=function(){this.skipBits(1+this.skipLeadingZeros())},this.readUnsignedExpGolomb=function(){var t=this.skipLeadingZeros();return this.readBits(t+1)-1},this.readExpGolomb=function(){var t=this.readUnsignedExpGolomb();return 1&t?1+t>>>1:-1*(t>>>1)},this.readBoolean=function(){return 1===this.readBits(1)},this.readUnsignedByte=function(){return this.readBits(8)},this.loadWord()};(T=function(){var t,e,i=0;T.prototype.init.call(this),this.push=function(n){var a;e?((a=new Uint8Array(e.byteLength+n.data.byteLength)).set(e),a.set(n.data,e.byteLength),e=a):e=n.data;for(var r=e.byteLength;i<r-3;i++)if(1===e[i+2]){t=i+5;break}for(;t<r;)switch(e[t]){case 0:if(0!==e[t-1]){t+=2;break}if(0!==e[t-2]){t++;break}i+3!==t-2&&this.trigger("data",e.subarray(i+3,t-2));do{t++}while(1!==e[t]&&t<r);i=t-2,t+=3;break;case 1:if(0!==e[t-1]||0!==e[t-2]){t+=3;break}this.trigger("data",e.subarray(i+3,t-2)),i=t-2,t+=3;break;default:t+=3}e=e.subarray(i),t-=i,i=0},this.reset=function(){e=null,i=0,this.trigger("reset")},this.flush=function(){e&&e.byteLength>3&&this.trigger("data",e.subarray(i+3)),e=null,i=0,this.trigger("done")},this.endTimeline=function(){this.flush(),this.trigger("endedtimeline")}}).prototype=new u,_={100:!0,110:!0,122:!0,244:!0,44:!0,83:!0,86:!0,118:!0,128:!0,138:!0,139:!0,134:!0},(w=function(){var t,e,i,n,a,r,s,o=new T;w.prototype.init.call(this),t=this,this.push=function(t){"video"===t.type&&(e=t.trackId,i=t.pts,n=t.dts,o.push(t))},o.on("data",(function(s){var o={trackId:e,pts:i,dts:n,data:s,nalUnitTypeCode:31&s[0]};switch(o.nalUnitTypeCode){case 5:o.nalUnitType="slice_layer_without_partitioning_rbsp_idr";break;case 6:o.nalUnitType="sei_rbsp",o.escapedRBSP=a(s.subarray(1));break;case 7:o.nalUnitType="seq_parameter_set_rbsp",o.escapedRBSP=a(s.subarray(1)),o.config=r(o.escapedRBSP);break;case 8:o.nalUnitType="pic_parameter_set_rbsp";break;case 9:o.nalUnitType="access_unit_delimiter_rbsp"}t.trigger("data",o)})),o.on("done",(function(){t.trigger("done")})),o.on("partialdone",(function(){t.trigger("partialdone")})),o.on("reset",(function(){t.trigger("reset")})),o.on("endedtimeline",(function(){t.trigger("endedtimeline")})),this.flush=function(){o.flush()},this.partialFlush=function(){o.partialFlush()},this.reset=function(){o.reset()},this.endTimeline=function(){o.endTimeline()},s=function(t,e){var i,n=8,a=8;for(i=0;i<t;i++)0!==a&&(a=(n+e.readExpGolomb()+256)%256),n=0===a?n:a},a=function(t){for(var e,i,n=t.byteLength,a=[],r=1;r<n-2;)0===t[r]&&0===t[r+1]&&3===t[r+2]?(a.push(r+2),r+=2):r++;if(0===a.length)return t;e=n-a.length,i=new Uint8Array(e);var s=0;for(r=0;r<e;s++,r++)s===a[0]&&(s++,a.shift()),i[r]=t[s];return i},r=function(t){var e,i,n,a,r,o,d,h,p,u,l,c,f=0,g=0,m=0,y=0,b=[1,1];if(i=(e=new U(t)).readUnsignedByte(),a=e.readUnsignedByte(),n=e.readUnsignedByte(),e.skipUnsignedExpGolomb(),_[i]&&(3===(r=e.readUnsignedExpGolomb())&&e.skipBits(1),e.skipUnsignedExpGolomb(),e.skipUnsignedExpGolomb(),e.skipBits(1),e.readBoolean()))for(l=3!==r?8:12,c=0;c<l;c++)e.readBoolean()&&s(c<6?16:64,e);if(e.skipUnsignedExpGolomb(),0===(o=e.readUnsignedExpGolomb()))e.readUnsignedExpGolomb();else if(1===o)for(e.skipBits(1),e.skipExpGolomb(),e.skipExpGolomb(),d=e.readUnsignedExpGolomb(),c=0;c<d;c++)e.skipExpGolomb();if(e.skipUnsignedExpGolomb(),e.skipBits(1),h=e.readUnsignedExpGolomb(),p=e.readUnsignedExpGolomb(),0===(u=e.readBits(1))&&e.skipBits(1),e.skipBits(1),e.readBoolean()&&(f=e.readUnsignedExpGolomb(),g=e.readUnsignedExpGolomb(),m=e.readUnsignedExpGolomb(),y=e.readUnsignedExpGolomb()),e.readBoolean()&&e.readBoolean()){switch(e.readUnsignedByte()){case 1:b=[1,1];break;case 2:b=[12,11];break;case 3:b=[10,11];break;case 4:b=[16,11];break;case 5:b=[40,33];break;case 6:b=[24,11];break;case 7:b=[20,11];break;case 8:b=[32,11];break;case 9:b=[80,33];break;case 10:b=[18,11];break;case 11:b=[15,11];break;case 12:b=[64,33];break;case 13:b=[160,99];break;case 14:b=[4,3];break;case 15:b=[3,2];break;case 16:b=[2,1];break;case 255:b=[e.readUnsignedByte()<<8|e.readUnsignedByte(),e.readUnsignedByte()<<8|e.readUnsignedByte()]}b&&(b[0],b[1])}return{profileIdc:i,levelIdc:n,profileCompatibility:a,width:16*(h+1)-2*f-2*g,height:(2-u)*(p+1)*16-2*m-2*y,sarRatio:b}}}).prototype=new u;var A,C,D,P,I,L,O,x,E,M,R,B,N,F,z,V,G,W,j,q,Y,H,X,K,$,Z,J,Q,tt,et,it,nt,at,rt,st,ot,dt,ht,pt,ut,lt={H264Stream:w,NalByteStream:T},ct={Adts:k,h264:lt},ft=Math.pow(2,32),gt={getUint64:function(t){var e,i=new DataView(t.buffer,t.byteOffset,t.byteLength);return i.getBigUint64?(e=i.getBigUint64(0))<Number.MAX_SAFE_INTEGER?Number(e):e:i.getUint32(0)*ft+i.getUint32(4)},MAX_UINT32:ft},mt=gt.MAX_UINT32;!function(){var t;if(H={avc1:[],avcC:[],btrt:[],dinf:[],dref:[],esds:[],ftyp:[],hdlr:[],mdat:[],mdhd:[],mdia:[],mfhd:[],minf:[],moof:[],moov:[],mp4a:[],mvex:[],mvhd:[],pasp:[],sdtp:[],smhd:[],stbl:[],stco:[],stsc:[],stsd:[],stsz:[],stts:[],styp:[],tfdt:[],tfhd:[],traf:[],trak:[],trun:[],trex:[],tkhd:[],vmhd:[]},"undefined"!=typeof Uint8Array){for(t in H)H.hasOwnProperty(t)&&(H[t]=[t.charCodeAt(0),t.charCodeAt(1),t.charCodeAt(2),t.charCodeAt(3)]);X=new Uint8Array(["i".charCodeAt(0),"s".charCodeAt(0),"o".charCodeAt(0),"m".charCodeAt(0)]),$=new Uint8Array(["a".charCodeAt(0),"v".charCodeAt(0),"c".charCodeAt(0),"1".charCodeAt(0)]),K=new Uint8Array([0,0,0,1]),Z=new Uint8Array([0,0,0,0,0,0,0,0,118,105,100,101,0,0,0,0,0,0,0,0,0,0,0,0,86,105,100,101,111,72,97,110,100,108,101,114,0]),J=new Uint8Array([0,0,0,0,0,0,0,0,115,111,117,110,0,0,0,0,0,0,0,0,0,0,0,0,83,111,117,110,100,72,97,110,100,108,101,114,0]),Q={video:Z,audio:J},it=new Uint8Array([0,0,0,0,0,0,0,1,0,0,0,12,117,114,108,32,0,0,0,1]),et=new Uint8Array([0,0,0,0,0,0,0,0]),nt=new Uint8Array([0,0,0,0,0,0,0,0]),at=nt,rt=new Uint8Array([0,0,0,0,0,0,0,0,0,0,0,0]),st=nt,tt=new Uint8Array([0,0,0,1,0,0,0,0,0,0,0,0])}}(),A=function(t){var e,i,n=[],a=0;for(e=1;e<arguments.length;e++)n.push(arguments[e]);for(e=n.length;e--;)a+=n[e].byteLength;for(i=new Uint8Array(a+8),new DataView(i.buffer,i.byteOffset,i.byteLength).setUint32(0,i.byteLength),i.set(t,4),e=0,a=8;e<n.length;e++)i.set(n[e],a),a+=n[e].byteLength;return i},C=function(){return A(H.dinf,A(H.dref,it))},D=function(t){return A(H.esds,new Uint8Array([0,0,0,0,3,25,0,0,0,4,17,64,21,0,6,0,0,0,218,192,0,0,218,192,5,2,t.audioobjecttype<<3|t.samplingfrequencyindex>>>1,t.samplingfrequencyindex<<7|t.channelcount<<3,6,1,2]))},z=function(t){return A(H.hdlr,Q[t])},F=function(t){var e=new Uint8Array([0,0,0,0,0,0,0,2,0,0,0,3,0,1,95,144,t.duration>>>24&255,t.duration>>>16&255,t.duration>>>8&255,255&t.duration,85,196,0,0]);return t.samplerate&&(e[12]=t.samplerate>>>24&255,e[13]=t.samplerate>>>16&255,e[14]=t.samplerate>>>8&255,e[15]=255&t.samplerate),A(H.mdhd,e)},N=function(t){return A(H.mdia,F(t),z(t.type),L(t))},I=function(t){return A(H.mfhd,new Uint8Array([0,0,0,0,(4278190080&t)>>24,(16711680&t)>>16,(65280&t)>>8,255&t]))},L=function(t){return A(H.minf,"video"===t.type?A(H.vmhd,tt):A(H.smhd,et),C(),G(t))},O=function(t,e){for(var i=[],n=e.length;n--;)i[n]=j(e[n]);return A.apply(null,[H.moof,I(t)].concat(i))},x=function(t){for(var e=t.length,i=[];e--;)i[e]=R(t[e]);return A.apply(null,[H.moov,M(4294967295)].concat(i).concat(E(t)))},E=function(t){for(var e=t.length,i=[];e--;)i[e]=q(t[e]);return A.apply(null,[H.mvex].concat(i))},M=function(t){var e=new Uint8Array([0,0,0,0,0,0,0,1,0,0,0,2,0,1,95,144,(4278190080&t)>>24,(16711680&t)>>16,(65280&t)>>8,255&t,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,64,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,255,255,255,255]);return A(H.mvhd,e)},V=function(t){var e,i,n=t.samples||[],a=new Uint8Array(4+n.length);for(i=0;i<n.length;i++)e=n[i].flags,a[i+4]=e.dependsOn<<4|e.isDependedOn<<2|e.hasRedundancy;return A(H.sdtp,a)},G=function(t){return A(H.stbl,W(t),A(H.stts,st),A(H.stsc,at),A(H.stsz,rt),A(H.stco,nt))},W=function(t){return A(H.stsd,new Uint8Array([0,0,0,0,0,0,0,1]),"video"===t.type?ot(t):dt(t))},ot=function(t){var e,i,n=t.sps||[],a=t.pps||[],r=[],s=[];for(e=0;e<n.length;e++)r.push((65280&n[e].byteLength)>>>8),r.push(255&n[e].byteLength),r=r.concat(Array.prototype.slice.call(n[e]));for(e=0;e<a.length;e++)s.push((65280&a[e].byteLength)>>>8),s.push(255&a[e].byteLength),s=s.concat(Array.prototype.slice.call(a[e]));if(i=[H.avc1,new Uint8Array([0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,(65280&t.width)>>8,255&t.width,(65280&t.height)>>8,255&t.height,0,72,0,0,0,72,0,0,0,0,0,0,0,1,19,118,105,100,101,111,106,115,45,99,111,110,116,114,105,98,45,104,108,115,0,0,0,0,0,0,0,0,0,0,0,0,0,24,17,17]),A(H.avcC,new Uint8Array([1,t.profileIdc,t.profileCompatibility,t.levelIdc,255].concat([n.length],r,[a.length],s))),A(H.btrt,new Uint8Array([0,28,156,128,0,45,198,192,0,45,198,192]))],t.sarRatio){var o=t.sarRatio[0],d=t.sarRatio[1];i.push(A(H.pasp,new Uint8Array([(4278190080&o)>>24,(16711680&o)>>16,(65280&o)>>8,255&o,(4278190080&d)>>24,(16711680&d)>>16,(65280&d)>>8,255&d])))}return A.apply(null,i)},dt=function(t){return A(H.mp4a,new Uint8Array([0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,(65280&t.channelcount)>>8,255&t.channelcount,(65280&t.samplesize)>>8,255&t.samplesize,0,0,0,0,(65280&t.samplerate)>>8,255&t.samplerate,0,0]),D(t))},B=function(t){var e=new Uint8Array([0,0,0,7,0,0,0,0,0,0,0,0,(4278190080&t.id)>>24,(16711680&t.id)>>16,(65280&t.id)>>8,255&t.id,0,0,0,0,(4278190080&t.duration)>>24,(16711680&t.duration)>>16,(65280&t.duration)>>8,255&t.duration,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,64,0,0,0,(65280&t.width)>>8,255&t.width,0,0,(65280&t.height)>>8,255&t.height,0,0]);return A(H.tkhd,e)},j=function(t){var e,i,n,a,r,s;return e=A(H.tfhd,new Uint8Array([0,0,0,58,(4278190080&t.id)>>24,(16711680&t.id)>>16,(65280&t.id)>>8,255&t.id,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0])),r=Math.floor(t.baseMediaDecodeTime/mt),s=Math.floor(t.baseMediaDecodeTime%mt),i=A(H.tfdt,new Uint8Array([1,0,0,0,r>>>24&255,r>>>16&255,r>>>8&255,255&r,s>>>24&255,s>>>16&255,s>>>8&255,255&s])),92,"audio"===t.type?(n=Y(t,92),A(H.traf,e,i,n)):(a=V(t),n=Y(t,a.length+92),A(H.traf,e,i,n,a))},R=function(t){return t.duration=t.duration||4294967295,A(H.trak,B(t),N(t))},q=function(t){var e=new Uint8Array([0,0,0,0,(4278190080&t.id)>>24,(16711680&t.id)>>16,(65280&t.id)>>8,255&t.id,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,1]);return"video"!==t.type&&(e[e.length-1]=0),A(H.trex,e)},ut=function(t,e){var i=0,n=0,a=0,r=0;return t.length&&(void 0!==t[0].duration&&(i=1),void 0!==t[0].size&&(n=2),void 0!==t[0].flags&&(a=4),void 0!==t[0].compositionTimeOffset&&(r=8)),[0,0,i|n|a|r,1,(4278190080&t.length)>>>24,(16711680&t.length)>>>16,(65280&t.length)>>>8,255&t.length,(4278190080&e)>>>24,(16711680&e)>>>16,(65280&e)>>>8,255&e]},pt=function(t,e){var i,n,a,r,s,o;for(e+=20+16*(r=t.samples||[]).length,a=ut(r,e),(n=new Uint8Array(a.length+16*r.length)).set(a),i=a.length,o=0;o<r.length;o++)s=r[o],n[i++]=(4278190080&s.duration)>>>24,n[i++]=(16711680&s.duration)>>>16,n[i++]=(65280&s.duration)>>>8,n[i++]=255&s.duration,n[i++]=(4278190080&s.size)>>>24,n[i++]=(16711680&s.size)>>>16,n[i++]=(65280&s.size)>>>8,n[i++]=255&s.size,n[i++]=s.flags.isLeading<<2|s.flags.dependsOn,n[i++]=s.flags.isDependedOn<<6|s.flags.hasRedundancy<<4|s.flags.paddingValue<<1|s.flags.isNonSyncSample,n[i++]=61440&s.flags.degradationPriority,n[i++]=15&s.flags.degradationPriority,n[i++]=(4278190080&s.compositionTimeOffset)>>>24,n[i++]=(16711680&s.compositionTimeOffset)>>>16,n[i++]=(65280&s.compositionTimeOffset)>>>8,n[i++]=255&s.compositionTimeOffset;return A(H.trun,n)},ht=function(t,e){var i,n,a,r,s,o;for(e+=20+8*(r=t.samples||[]).length,a=ut(r,e),(i=new Uint8Array(a.length+8*r.length)).set(a),n=a.length,o=0;o<r.length;o++)s=r[o],i[n++]=(4278190080&s.duration)>>>24,i[n++]=(16711680&s.duration)>>>16,i[n++]=(65280&s.duration)>>>8,i[n++]=255&s.duration,i[n++]=(4278190080&s.size)>>>24,i[n++]=(16711680&s.size)>>>16,i[n++]=(65280&s.size)>>>8,i[n++]=255&s.size;return A(H.trun,i)},Y=function(t,e){return"audio"===t.type?ht(t,e):pt(t,e)};var yt,bt,vt,St,wt,Tt,_t,kt={ftyp:P=function(){return A(H.ftyp,X,K,X,$)},mdat:function(t){return A(H.mdat,t)},moof:O,moov:x,initSegment:function(t){var e,i=P(),n=x(t);return(e=new Uint8Array(i.byteLength+n.byteLength)).set(i),e.set(n,i.byteLength),e}},Ut=function(t){return t>>>0},At=function(t){var e="";return e+=String.fromCharCode(t[0]),e+=String.fromCharCode(t[1]),e+=String.fromCharCode(t[2]),e+=String.fromCharCode(t[3])},Ct=Ut,Dt=function t(e,i){var n,a,r,s,o,d=[];if(!i.length)return null;for(n=0;n<e.byteLength;)a=Ct(e[n]<<24|e[n+1]<<16|e[n+2]<<8|e[n+3]),r=At(e.subarray(n+4,n+8)),s=a>1?n+a:e.byteLength,r===i[0]&&(1===i.length?d.push(e.subarray(n+8,s)):(o=t(e.subarray(n+8,s),i.slice(1))).length&&(d=d.concat(o))),n=s;return d},Pt=function(t){for(var e=0,i=String.fromCharCode(t[e]),n="";"\0"!==i;)n+=i,e++,i=String.fromCharCode(t[e]);return n+=i},It=gt.getUint64,Lt=function(t,e){var i="\0"!==e.scheme_id_uri,n=0===t&&Ot(e.presentation_time_delta)&&i,a=1===t&&Ot(e.presentation_time)&&i;return!(t>1)&&n||a},Ot=function(t){return void 0!==t||null!==t},xt=function(t){var e,i,n,a,r,s,o,d=4,h=t[0];if(0===h)d+=(e=Pt(t.subarray(d))).length,d+=(i=Pt(t.subarray(d))).length,n=(p=new DataView(t.buffer)).getUint32(d),d+=4,r=p.getUint32(d),d+=4,s=p.getUint32(d),d+=4,o=p.getUint32(d),d+=4;else if(1===h){var p;n=(p=new DataView(t.buffer)).getUint32(d),d+=4,a=It(t.subarray(d)),d+=8,s=p.getUint32(d),d+=4,o=p.getUint32(d),d+=4,d+=(e=Pt(t.subarray(d))).length,d+=(i=Pt(t.subarray(d))).length}var u={scheme_id_uri:e,value:i,timescale:n||1,presentation_time:a,presentation_time_delta:r,event_duration:s,id:o,message_data:new Uint8Array(t.subarray(d,t.byteLength))};return Lt(h,u)?u:void 0},Et=function(t,e,i,n){return t||0===t?t/e:n+i/e},Mt=function(t){var e,i=new DataView(t.buffer,t.byteOffset,t.byteLength),n={version:t[0],flags:new Uint8Array(t.subarray(1,4)),trackId:i.getUint32(4)},a=1&n.flags[2],r=2&n.flags[2],s=8&n.flags[2],o=16&n.flags[2],d=32&n.flags[2],h=65536&n.flags[0],p=131072&n.flags[0];return e=8,a&&(e+=4,n.baseDataOffset=i.getUint32(12),e+=4),r&&(n.sampleDescriptionIndex=i.getUint32(e),e+=4),s&&(n.defaultSampleDuration=i.getUint32(e),e+=4),o&&(n.defaultSampleSize=i.getUint32(e),e+=4),d&&(n.defaultSampleFlags=i.getUint32(e)),h&&(n.durationIsEmpty=!0),!a&&p&&(n.baseDataOffsetIsMoof=!0),n},Rt=function(t){return{isLeading:(12&t[0])>>>2,dependsOn:3&t[0],isDependedOn:(192&t[1])>>>6,hasRedundancy:(48&t[1])>>>4,paddingValue:(14&t[1])>>>1,isNonSyncSample:1&t[1],degradationPriority:t[2]<<8|t[3]}},Bt=function(t){var e,i={version:t[0],flags:new Uint8Array(t.subarray(1,4)),samples:[]},n=new DataView(t.buffer,t.byteOffset,t.byteLength),a=1&i.flags[2],r=4&i.flags[2],s=1&i.flags[1],o=2&i.flags[1],d=4&i.flags[1],h=8&i.flags[1],p=n.getUint32(4),u=8;for(a&&(i.dataOffset=n.getInt32(u),u+=4),r&&p&&(e={flags:Rt(t.subarray(u,u+4))},u+=4,s&&(e.duration=n.getUint32(u),u+=4),o&&(e.size=n.getUint32(u),u+=4),h&&(1===i.version?e.compositionTimeOffset=n.getInt32(u):e.compositionTimeOffset=n.getUint32(u),u+=4),i.samples.push(e),p--);p--;)e={},s&&(e.duration=n.getUint32(u),u+=4),o&&(e.size=n.getUint32(u),u+=4),d&&(e.flags=Rt(t.subarray(u,u+4)),u+=4),h&&(1===i.version?e.compositionTimeOffset=n.getInt32(u):e.compositionTimeOffset=n.getUint32(u),u+=4),i.samples.push(e);return i},Nt=Ut,Ft=gt.getUint64,zt=function(t){var e={version:t[0],flags:new Uint8Array(t.subarray(1,4))};return 1===e.version?e.baseMediaDecodeTime=Ft(t.subarray(4)):e.baseMediaDecodeTime=Nt(t[4]<<24|t[5]<<16|t[6]<<8|t[7]),e},Vt=function(t,e,i){if(!t)return-1;for(var n=i;n<t.length;n++)if(t[n]===e)return n;return-1},Gt=3,Wt=function(t,e,i){var n,a="";for(n=e;n<i;n++)a+="%"+("00"+t[n].toString(16)).slice(-2);return a},jt=function(t,e,i){return decodeURIComponent(Wt(t,e,i))},qt=function(t,e,i){return unescape(Wt(t,e,i))},Yt=function(t){return t[0]<<21|t[1]<<14|t[2]<<7|t[3]},Ht={APIC:function(t){var e,i,n=1;t.data[0]===Gt&&((e=Vt(t.data,0,n))<0||(t.mimeType=qt(t.data,n,e),n=e+1,t.pictureType=t.data[n],n++,(i=Vt(t.data,0,n))<0||(t.description=jt(t.data,n,i),n=i+1,"--\x3e"===t.mimeType?t.url=qt(t.data,n,t.data.length):t.pictureData=t.data.subarray(n,t.data.length))))},"T*":function(t){t.data[0]===Gt&&(t.value=jt(t.data,1,t.data.length).replace(/\0*$/,""),t.values=t.value.split("\0"))},TXXX:function(t){var e;t.data[0]===Gt&&-1!==(e=Vt(t.data,0,1))&&(t.description=jt(t.data,1,e),t.value=jt(t.data,e+1,t.data.length).replace(/\0*$/,""),t.data=t.value)},"W*":function(t){t.url=qt(t.data,0,t.data.length).replace(/\0.*$/,"")},WXXX:function(t){var e;t.data[0]===Gt&&-1!==(e=Vt(t.data,0,1))&&(t.description=jt(t.data,1,e),t.url=qt(t.data,e+1,t.data.length).replace(/\0.*$/,""))},PRIV:function(t){var e;for(e=0;e<t.data.length;e++)if(0===t.data[e]){t.owner=qt(t.data,0,e);break}t.privateData=t.data.subarray(e+1),t.data=t.privateData}},Xt={parseId3Frames:function(t){var e,i=10,n=0,a=[];if(!(t.length<10||t[0]!=="I".charCodeAt(0)||t[1]!=="D".charCodeAt(0)||t[2]!=="3".charCodeAt(0))){n=Yt(t.subarray(6,10)),n+=10,64&t[5]&&(i+=4,i+=Yt(t.subarray(10,14)),n-=Yt(t.subarray(16,20)));do{if((e=Yt(t.subarray(i+4,i+8)))<1)break;var r={id:String.fromCharCode(t[i],t[i+1],t[i+2],t[i+3]),data:t.subarray(i+10,i+e+10)};r.key=r.id,Ht[r.id]?Ht[r.id](r):"T"===r.id[0]?Ht["T*"](r):"W"===r.id[0]&&Ht["W*"](r),a.push(r),i+=10,i+=e}while(i<n);return a}},parseSyncSafeInteger:Yt,frameParsers:Ht},Kt=Ut,$t=function(t){return("00"+t.toString(16)).slice(-2)},Zt=gt.getUint64,Jt=Xt.parseId3Frames;yt=function(t){return Dt(t,["moov","trak"]).reduce((function(t,e){var i,n,a,r,s;return(i=Dt(e,["tkhd"])[0])?(n=i[0],r=Kt(i[a=0===n?12:20]<<24|i[a+1]<<16|i[a+2]<<8|i[a+3]),(s=Dt(e,["mdia","mdhd"])[0])?(a=0===(n=s[0])?12:20,t[r]=Kt(s[a]<<24|s[a+1]<<16|s[a+2]<<8|s[a+3]),t):null):null}),{})},bt=function(t,e){var n=Dt(e,["moof","traf"]).reduce((function(e,n){var a,r,s=Dt(n,["tfhd"])[0],o=Kt(s[4]<<24|s[5]<<16|s[6]<<8|s[7]),d=t[o]||9e4,h=Dt(n,["tfdt"])[0],p=new DataView(h.buffer,h.byteOffset,h.byteLength);return"bigint"==typeof(a=1===h[0]?Zt(h.subarray(4,12)):p.getUint32(4))?r=a/i.default.BigInt(d):"number"!=typeof a||isNaN(a)||(r=a/d),r<Number.MAX_SAFE_INTEGER&&(r=Number(r)),r<e&&(e=r),e}),1/0);return"bigint"==typeof n||isFinite(n)?n:0},vt=function(t,e){var n,a=Dt(e,["moof","traf"]),r=0,s=0;if(a&&a.length){var o=Dt(a[0],["tfhd"])[0],d=Dt(a[0],["trun"])[0],h=Dt(a[0],["tfdt"])[0];if(o)n=Mt(o).trackId;if(h)r=zt(h).baseMediaDecodeTime;if(d){var p=Bt(d);p.samples&&p.samples.length&&(s=p.samples[0].compositionTimeOffset||0)}}var u=t[n]||9e4;"bigint"==typeof r&&(s=i.default.BigInt(s),u=i.default.BigInt(u));var l=(r+s)/u;return"bigint"==typeof l&&l<Number.MAX_SAFE_INTEGER&&(l=Number(l)),l},St=function(t){var e=Dt(t,["moov","trak"]),i=[];return e.forEach((function(t){var e=Dt(t,["mdia","hdlr"]),n=Dt(t,["tkhd"]);e.forEach((function(t,e){var a,r,s=At(t.subarray(8,12)),o=n[e];"vide"===s&&(r=0===(a=new DataView(o.buffer,o.byteOffset,o.byteLength)).getUint8(0)?a.getUint32(12):a.getUint32(20),i.push(r))}))})),i},wt=function(t){var e=Dt(t,["moov","trak"]),i=[];return e.forEach((function(t){var e,n,a={},r=Dt(t,["tkhd"])[0];r&&(n=(e=new DataView(r.buffer,r.byteOffset,r.byteLength)).getUint8(0),a.id=0===n?e.getUint32(12):e.getUint32(20));var s=Dt(t,["mdia","hdlr"])[0];if(s){var o=At(s.subarray(8,12));a.type="vide"===o?"video":"soun"===o?"audio":o}var d=Dt(t,["mdia","minf","stbl","stsd"])[0];if(d){var h=d.subarray(8);a.codec=At(h.subarray(4,8));var p,u=Dt(h,[a.codec])[0];u&&(/^[asm]vc[1-9]$/i.test(a.codec)?(p=u.subarray(78),"avcC"===At(p.subarray(4,8))&&p.length>11?(a.codec+=".",a.codec+=$t(p[9]),a.codec+=$t(p[10]),a.codec+=$t(p[11])):a.codec="avc1.4d400d"):/^mp4[a,v]$/i.test(a.codec)?(p=u.subarray(28),"esds"===At(p.subarray(4,8))&&p.length>20&&0!==p[19]?(a.codec+="."+$t(p[19]),a.codec+="."+$t(p[20]>>>2&63).replace(/^0/,"")):a.codec="mp4a.40.2"):a.codec=a.codec.toLowerCase())}var l=Dt(t,["mdia","mdhd"])[0];l&&(a.timescale=Tt(l)),i.push(a)})),i},_t=function(t,e){return void 0===e&&(e=0),Dt(t,["emsg"]).map((function(t){var i=xt(new Uint8Array(t)),n=Jt(i.message_data);return{cueTime:Et(i.presentation_time,i.timescale,i.presentation_time_delta,e),duration:Et(i.event_duration,i.timescale),frames:n}}))};var Qt,te={findBox:Dt,parseType:At,timescale:yt,startTime:bt,compositionStartTime:vt,videoTrackIds:St,tracks:wt,getTimescaleFromMediaHeader:Tt=function(t){var e=0===t[0]?12:20;return Kt(t[e]<<24|t[e+1]<<16|t[e+2]<<8|t[e+3])},getEmsgID3:_t},ee=function(t,e){var i={size:0,flags:{isLeading:0,dependsOn:1,isDependedOn:0,hasRedundancy:0,degradationPriority:0,isNonSyncSample:1}};return i.dataOffset=e,i.compositionTimeOffset=t.pts-t.dts,i.duration=t.duration,i.size=4*t.length,i.size+=t.byteLength,t.keyFrame&&(i.flags.dependsOn=2,i.flags.isNonSyncSample=0),i},ie=function(t){var e,i,n=[],a=[];for(a.byteLength=0,a.nalCount=0,a.duration=0,n.byteLength=0,e=0;e<t.length;e++)"access_unit_delimiter_rbsp"===(i=t[e]).nalUnitType?(n.length&&(n.duration=i.dts-n.dts,a.byteLength+=n.byteLength,a.nalCount+=n.length,a.duration+=n.duration,a.push(n)),(n=[i]).byteLength=i.data.byteLength,n.pts=i.pts,n.dts=i.dts):("slice_layer_without_partitioning_rbsp_idr"===i.nalUnitType&&(n.keyFrame=!0),n.duration=i.dts-n.dts,n.byteLength+=i.data.byteLength,n.push(i));return a.length&&(!n.duration||n.duration<=0)&&(n.duration=a[a.length-1].duration),a.byteLength+=n.byteLength,a.nalCount+=n.length,a.duration+=n.duration,a.push(n),a},ne=function(t){var e,i,n=[],a=[];for(n.byteLength=0,n.nalCount=0,n.duration=0,n.pts=t[0].pts,n.dts=t[0].dts,a.byteLength=0,a.nalCount=0,a.duration=0,a.pts=t[0].pts,a.dts=t[0].dts,e=0;e<t.length;e++)(i=t[e]).keyFrame?(n.length&&(a.push(n),a.byteLength+=n.byteLength,a.nalCount+=n.nalCount,a.duration+=n.duration),(n=[i]).nalCount=i.length,n.byteLength=i.byteLength,n.pts=i.pts,n.dts=i.dts,n.duration=i.duration):(n.duration+=i.duration,n.nalCount+=i.length,n.byteLength+=i.byteLength,n.push(i));return a.length&&n.duration<=0&&(n.duration=a[a.length-1].duration),a.byteLength+=n.byteLength,a.nalCount+=n.nalCount,a.duration+=n.duration,a.push(n),a},ae=function(t){var e;return!t[0][0].keyFrame&&t.length>1&&(e=t.shift(),t.byteLength-=e.byteLength,t.nalCount-=e.nalCount,t[0][0].dts=e.dts,t[0][0].pts=e.pts,t[0][0].duration+=e.duration),t},re=function(t,e){var i,n,a,r,s,o=e||0,d=[];for(i=0;i<t.length;i++)for(r=t[i],n=0;n<r.length;n++)s=r[n],o+=(a=ee(s,o)).size,d.push(a);return d},se=function(t){var e,i,n,a,r,s,o=0,d=t.byteLength,h=t.nalCount,p=new Uint8Array(d+4*h),u=new DataView(p.buffer);for(e=0;e<t.length;e++)for(a=t[e],i=0;i<a.length;i++)for(r=a[i],n=0;n<r.length;n++)s=r[n],u.setUint32(o,s.data.byteLength),o+=4,p.set(s.data,o),o+=s.data.byteLength;return p},oe=function(t,e){var i,n=[];return i=ee(t,e||0),n.push(i),n},de=function(t){var e,i,n=0,a=t.byteLength,r=t.length,s=new Uint8Array(a+4*r),o=new DataView(s.buffer);for(e=0;e<t.length;e++)i=t[e],o.setUint32(n,i.data.byteLength),n+=4,s.set(i.data,n),n+=i.data.byteLength;return s},he=[33,16,5,32,164,27],pe=[33,65,108,84,1,2,4,8,168,2,4,8,17,191,252],ue=function(t){for(var e=[];t--;)e.push(0);return e},le=function(){if(!Qt){var t={96e3:[he,[227,64],ue(154),[56]],88200:[he,[231],ue(170),[56]],64e3:[he,[248,192],ue(240),[56]],48e3:[he,[255,192],ue(268),[55,148,128],ue(54),[112]],44100:[he,[255,192],ue(268),[55,163,128],ue(84),[112]],32e3:[he,[255,192],ue(268),[55,234],ue(226),[112]],24e3:[he,[255,192],ue(268),[55,255,128],ue(268),[111,112],ue(126),[224]],16e3:[he,[255,192],ue(268),[55,255,128],ue(268),[111,255],ue(269),[223,108],ue(195),[1,192]],12e3:[pe,ue(268),[3,127,248],ue(268),[6,255,240],ue(268),[13,255,224],ue(268),[27,253,128],ue(259),[56]],11025:[pe,ue(268),[3,127,248],ue(268),[6,255,240],ue(268),[13,255,224],ue(268),[27,255,192],ue(268),[55,175,128],ue(108),[112]],8e3:[pe,ue(268),[3,121,16],ue(47),[7]]};e=t,Qt=Object.keys(e).reduce((function(t,i){return t[i]=new Uint8Array(e[i].reduce((function(t,e){return t.concat(e)}),[])),t}),{})}var e;return Qt},ce=function(t,e,i,n){var a,r,s,o,d,h=0,p=0,u=0;if(e.length&&(a=m(t.baseMediaDecodeTime,t.samplerate),r=Math.ceil(f/(t.samplerate/1024)),i&&n&&(h=a-Math.max(i,n),u=(p=Math.floor(h/r))*r),!(p<1||u>f/2))){for((s=le()[t.samplerate])||(s=e[0].data),o=0;o<p;o++)d=e[0],e.splice(0,0,{data:s,dts:d.dts-r,pts:d.pts-r});return t.baseMediaDecodeTime-=Math.floor(y(u,t.samplerate)),u}},fe=function(t,e,i){return e.minSegmentDts>=i?t:(e.minSegmentDts=1/0,t.filter((function(t){return t.dts>=i&&(e.minSegmentDts=Math.min(e.minSegmentDts,t.dts),e.minSegmentPts=e.minSegmentDts,!0)})))},ge=function(t){var e,i,n=[];for(e=0;e<t.length;e++)i=t[e],n.push({size:i.data.byteLength,duration:1024});return n},me=function(t){var e,i,n=0,a=new Uint8Array(function(t){var e,i=0;for(e=0;e<t.length;e++)i+=t[e].data.byteLength;return i}(t));for(e=0;e<t.length;e++)i=t[e],a.set(i.data,n),n+=i.data.byteLength;return a},ye=f,be=function(t){delete t.minSegmentDts,delete t.maxSegmentDts,delete t.minSegmentPts,delete t.maxSegmentPts},ve=function(t,e){var i,n=t.minSegmentDts;return e||(n-=t.timelineStartInfo.dts),i=t.timelineStartInfo.baseMediaDecodeTime,i+=n,i=Math.max(0,i),"audio"===t.type&&(i*=t.samplerate/ye,i=Math.floor(i)),i},Se=function(t,e){"number"==typeof e.pts&&(void 0===t.timelineStartInfo.pts&&(t.timelineStartInfo.pts=e.pts),void 0===t.minSegmentPts?t.minSegmentPts=e.pts:t.minSegmentPts=Math.min(t.minSegmentPts,e.pts),void 0===t.maxSegmentPts?t.maxSegmentPts=e.pts:t.maxSegmentPts=Math.max(t.maxSegmentPts,e.pts)),"number"==typeof e.dts&&(void 0===t.timelineStartInfo.dts&&(t.timelineStartInfo.dts=e.dts),void 0===t.minSegmentDts?t.minSegmentDts=e.dts:t.minSegmentDts=Math.min(t.minSegmentDts,e.dts),void 0===t.maxSegmentDts?t.maxSegmentDts=e.dts:t.maxSegmentDts=Math.max(t.maxSegmentDts,e.dts))},we=function(t){for(var e=0,i={payloadType:-1,payloadSize:0},n=0,a=0;e<t.byteLength&&128!==t[e];){for(;255===t[e];)n+=255,e++;for(n+=t[e++];255===t[e];)a+=255,e++;if(a+=t[e++],!i.payload&&4===n){if("GA94"===String.fromCharCode(t[e+3],t[e+4],t[e+5],t[e+6])){i.payloadType=n,i.payloadSize=a,i.payload=t.subarray(e,e+a);break}i.payload=void 0}e+=a,n=0,a=0}return i},Te=function(t){return 181!==t.payload[0]||49!=(t.payload[1]<<8|t.payload[2])||"GA94"!==String.fromCharCode(t.payload[3],t.payload[4],t.payload[5],t.payload[6])||3!==t.payload[7]?null:t.payload.subarray(8,t.payload.length-1)},_e=function(t,e){var i,n,a,r,s=[];if(!(64&e[0]))return s;for(n=31&e[0],i=0;i<n;i++)r={type:3&e[(a=3*i)+2],pts:t},4&e[a+2]&&(r.ccData=e[a+3]<<8|e[a+4],s.push(r));return s},ke=function(t){for(var e,i,n=t.byteLength,a=[],r=1;r<n-2;)0===t[r]&&0===t[r+1]&&3===t[r+2]?(a.push(r+2),r+=2):r++;if(0===a.length)return t;e=n-a.length,i=new Uint8Array(e);var s=0;for(r=0;r<e;s++,r++)s===a[0]&&(s++,a.shift()),i[r]=t[s];return i},Ue=4,Ae=function t(e){e=e||{},t.prototype.init.call(this),this.parse708captions_="boolean"!=typeof e.parse708captions||e.parse708captions,this.captionPackets_=[],this.ccStreams_=[new Re(0,0),new Re(0,1),new Re(1,0),new Re(1,1)],this.parse708captions_&&(this.cc708Stream_=new Le({captionServices:e.captionServices})),this.reset(),this.ccStreams_.forEach((function(t){t.on("data",this.trigger.bind(this,"data")),t.on("partialdone",this.trigger.bind(this,"partialdone")),t.on("done",this.trigger.bind(this,"done"))}),this),this.parse708captions_&&(this.cc708Stream_.on("data",this.trigger.bind(this,"data")),this.cc708Stream_.on("partialdone",this.trigger.bind(this,"partialdone")),this.cc708Stream_.on("done",this.trigger.bind(this,"done")))};(Ae.prototype=new u).push=function(t){var e,i,n;if("sei_rbsp"===t.nalUnitType&&(e=we(t.escapedRBSP)).payload&&e.payloadType===Ue&&(i=Te(e)))if(t.dts<this.latestDts_)this.ignoreNextEqualDts_=!0;else{if(t.dts===this.latestDts_&&this.ignoreNextEqualDts_)return this.numSameDts_--,void(this.numSameDts_||(this.ignoreNextEqualDts_=!1));n=_e(t.pts,i),this.captionPackets_=this.captionPackets_.concat(n),this.latestDts_!==t.dts&&(this.numSameDts_=0),this.numSameDts_++,this.latestDts_=t.dts}},Ae.prototype.flushCCStreams=function(t){this.ccStreams_.forEach((function(e){return"flush"===t?e.flush():e.partialFlush()}),this)},Ae.prototype.flushStream=function(t){this.captionPackets_.length?(this.captionPackets_.forEach((function(t,e){t.presortIndex=e})),this.captionPackets_.sort((function(t,e){return t.pts===e.pts?t.presortIndex-e.presortIndex:t.pts-e.pts})),this.captionPackets_.forEach((function(t){t.type<2?this.dispatchCea608Packet(t):this.dispatchCea708Packet(t)}),this),this.captionPackets_.length=0,this.flushCCStreams(t)):this.flushCCStreams(t)},Ae.prototype.flush=function(){return this.flushStream("flush")},Ae.prototype.partialFlush=function(){return this.flushStream("partialFlush")},Ae.prototype.reset=function(){this.latestDts_=null,this.ignoreNextEqualDts_=!1,this.numSameDts_=0,this.activeCea608Channel_=[null,null],this.ccStreams_.forEach((function(t){t.reset()}))},Ae.prototype.dispatchCea608Packet=function(t){this.setsTextOrXDSActive(t)?this.activeCea608Channel_[t.type]=null:this.setsChannel1Active(t)?this.activeCea608Channel_[t.type]=0:this.setsChannel2Active(t)&&(this.activeCea608Channel_[t.type]=1),null!==this.activeCea608Channel_[t.type]&&this.ccStreams_[(t.type<<1)+this.activeCea608Channel_[t.type]].push(t)},Ae.prototype.setsChannel1Active=function(t){return 4096==(30720&t.ccData)},Ae.prototype.setsChannel2Active=function(t){return 6144==(30720&t.ccData)},Ae.prototype.setsTextOrXDSActive=function(t){return 256==(28928&t.ccData)||4138==(30974&t.ccData)||6186==(30974&t.ccData)},Ae.prototype.dispatchCea708Packet=function(t){this.parse708captions_&&this.cc708Stream_.push(t)};var Ce={127:9834,4128:32,4129:160,4133:8230,4138:352,4140:338,4144:9608,4145:8216,4146:8217,4147:8220,4148:8221,4149:8226,4153:8482,4154:353,4156:339,4157:8480,4159:376,4214:8539,4215:8540,4216:8541,4217:8542,4218:9168,4219:9124,4220:9123,4221:9135,4222:9126,4223:9121,4256:12600},De=function(t){return 32<=t&&t<=127||160<=t&&t<=255},Pe=function(t){this.windowNum=t,this.reset()};Pe.prototype.reset=function(){this.clearText(),this.pendingNewLine=!1,this.winAttr={},this.penAttr={},this.penLoc={},this.penColor={},this.visible=0,this.rowLock=0,this.columnLock=0,this.priority=0,this.relativePositioning=0,this.anchorVertical=0,this.anchorHorizontal=0,this.anchorPoint=0,this.rowCount=1,this.virtualRowCount=this.rowCount+1,this.columnCount=41,this.windowStyle=0,this.penStyle=0},Pe.prototype.getText=function(){return this.rows.join("\n")},Pe.prototype.clearText=function(){this.rows=[""],this.rowIdx=0},Pe.prototype.newLine=function(t){for(this.rows.length>=this.virtualRowCount&&"function"==typeof this.beforeRowOverflow&&this.beforeRowOverflow(t),this.rows.length>0&&(this.rows.push(""),this.rowIdx++);this.rows.length>this.virtualRowCount;)this.rows.shift(),this.rowIdx--},Pe.prototype.isEmpty=function(){return 0===this.rows.length||1===this.rows.length&&""===this.rows[0]},Pe.prototype.addText=function(t){this.rows[this.rowIdx]+=t},Pe.prototype.backspace=function(){if(!this.isEmpty()){var t=this.rows[this.rowIdx];this.rows[this.rowIdx]=t.substr(0,t.length-1)}};var Ie=function(t,e,i){this.serviceNum=t,this.text="",this.currentWindow=new Pe(-1),this.windows=[],this.stream=i,"string"==typeof e&&this.createTextDecoder(e)};Ie.prototype.init=function(t,e){this.startPts=t;for(var i=0;i<8;i++)this.windows[i]=new Pe(i),"function"==typeof e&&(this.windows[i].beforeRowOverflow=e)},Ie.prototype.setCurrentWindow=function(t){this.currentWindow=this.windows[t]},Ie.prototype.createTextDecoder=function(t){if("undefined"==typeof TextDecoder)this.stream.trigger("log",{level:"warn",message:"The `encoding` option is unsupported without TextDecoder support"});else try{this.textDecoder_=new TextDecoder(t)}catch(e){this.stream.trigger("log",{level:"warn",message:"TextDecoder could not be created with "+t+" encoding. "+e})}};var Le=function t(e){e=e||{},t.prototype.init.call(this);var i,n=this,a=e.captionServices||{},r={};Object.keys(a).forEach((function(t){i=a[t],/^SERVICE/.test(t)&&(r[t]=i.encoding)})),this.serviceEncodings=r,this.current708Packet=null,this.services={},this.push=function(t){3===t.type?(n.new708Packet(),n.add708Bytes(t)):(null===n.current708Packet&&n.new708Packet(),n.add708Bytes(t))}};Le.prototype=new u,Le.prototype.new708Packet=function(){null!==this.current708Packet&&this.push708Packet(),this.current708Packet={data:[],ptsVals:[]}},Le.prototype.add708Bytes=function(t){var e=t.ccData,i=e>>>8,n=255&e;this.current708Packet.ptsVals.push(t.pts),this.current708Packet.data.push(i),this.current708Packet.data.push(n)},Le.prototype.push708Packet=function(){var t=this.current708Packet,e=t.data,i=null,n=null,a=0,r=e[a++];for(t.seq=r>>6,t.sizeCode=63&r;a<e.length;a++)n=31&(r=e[a++]),7===(i=r>>5)&&n>0&&(i=r=e[a++]),this.pushServiceBlock(i,a,n),n>0&&(a+=n-1)},Le.prototype.pushServiceBlock=function(t,e,i){var n,a=e,r=this.current708Packet.data,s=this.services[t];for(s||(s=this.initService(t,a));a<e+i&&a<r.length;a++)n=r[a],De(n)?a=this.handleText(a,s):24===n?a=this.multiByteCharacter(a,s):16===n?a=this.extendedCommands(a,s):128<=n&&n<=135?a=this.setCurrentWindow(a,s):152<=n&&n<=159?a=this.defineWindow(a,s):136===n?a=this.clearWindows(a,s):140===n?a=this.deleteWindows(a,s):137===n?a=this.displayWindows(a,s):138===n?a=this.hideWindows(a,s):139===n?a=this.toggleWindows(a,s):151===n?a=this.setWindowAttributes(a,s):144===n?a=this.setPenAttributes(a,s):145===n?a=this.setPenColor(a,s):146===n?a=this.setPenLocation(a,s):143===n?s=this.reset(a,s):8===n?s.currentWindow.backspace():12===n?s.currentWindow.clearText():13===n?s.currentWindow.pendingNewLine=!0:14===n?s.currentWindow.clearText():141===n&&a++},Le.prototype.extendedCommands=function(t,e){var i=this.current708Packet.data[++t];return De(i)&&(t=this.handleText(t,e,{isExtended:!0})),t},Le.prototype.getPts=function(t){return this.current708Packet.ptsVals[Math.floor(t/2)]},Le.prototype.initService=function(t,e){var i,n,a=this;return(i="SERVICE"+t)in this.serviceEncodings&&(n=this.serviceEncodings[i]),this.services[t]=new Ie(t,n,a),this.services[t].init(this.getPts(e),(function(e){a.flushDisplayed(e,a.services[t])})),this.services[t]},Le.prototype.handleText=function(t,e,i){var n,a,r,s,o=i&&i.isExtended,d=i&&i.isMultiByte,h=this.current708Packet.data,p=o?4096:0,u=h[t],l=h[t+1],c=e.currentWindow;return e.textDecoder_&&!o?(d?(a=[u,l],t++):a=[u],n=e.textDecoder_.decode(new Uint8Array(a))):(s=Ce[r=p|u]||r,n=4096&r&&r===s?"":String.fromCharCode(s)),c.pendingNewLine&&!c.isEmpty()&&c.newLine(this.getPts(t)),c.pendingNewLine=!1,c.addText(n),t},Le.prototype.multiByteCharacter=function(t,e){var i=this.current708Packet.data,n=i[t+1],a=i[t+2];return De(n)&&De(a)&&(t=this.handleText(++t,e,{isMultiByte:!0})),t},Le.prototype.setCurrentWindow=function(t,e){var i=7&this.current708Packet.data[t];return e.setCurrentWindow(i),t},Le.prototype.defineWindow=function(t,e){var i=this.current708Packet.data,n=i[t],a=7&n;e.setCurrentWindow(a);var r=e.currentWindow;return n=i[++t],r.visible=(32&n)>>5,r.rowLock=(16&n)>>4,r.columnLock=(8&n)>>3,r.priority=7&n,n=i[++t],r.relativePositioning=(128&n)>>7,r.anchorVertical=127&n,n=i[++t],r.anchorHorizontal=n,n=i[++t],r.anchorPoint=(240&n)>>4,r.rowCount=15&n,n=i[++t],r.columnCount=63&n,n=i[++t],r.windowStyle=(56&n)>>3,r.penStyle=7&n,r.virtualRowCount=r.rowCount+1,t},Le.prototype.setWindowAttributes=function(t,e){var i=this.current708Packet.data,n=i[t],a=e.currentWindow.winAttr;return n=i[++t],a.fillOpacity=(192&n)>>6,a.fillRed=(48&n)>>4,a.fillGreen=(12&n)>>2,a.fillBlue=3&n,n=i[++t],a.borderType=(192&n)>>6,a.borderRed=(48&n)>>4,a.borderGreen=(12&n)>>2,a.borderBlue=3&n,n=i[++t],a.borderType+=(128&n)>>5,a.wordWrap=(64&n)>>6,a.printDirection=(48&n)>>4,a.scrollDirection=(12&n)>>2,a.justify=3&n,n=i[++t],a.effectSpeed=(240&n)>>4,a.effectDirection=(12&n)>>2,a.displayEffect=3&n,t},Le.prototype.flushDisplayed=function(t,e){for(var i=[],n=0;n<8;n++)e.windows[n].visible&&!e.windows[n].isEmpty()&&i.push(e.windows[n].getText());e.endPts=t,e.text=i.join("\n\n"),this.pushCaption(e),e.startPts=t},Le.prototype.pushCaption=function(t){""!==t.text&&(this.trigger("data",{startPts:t.startPts,endPts:t.endPts,text:t.text,stream:"cc708_"+t.serviceNum}),t.text="",t.startPts=t.endPts)},Le.prototype.displayWindows=function(t,e){var i=this.current708Packet.data[++t],n=this.getPts(t);this.flushDisplayed(n,e);for(var a=0;a<8;a++)i&1<<a&&(e.windows[a].visible=1);return t},Le.prototype.hideWindows=function(t,e){var i=this.current708Packet.data[++t],n=this.getPts(t);this.flushDisplayed(n,e);for(var a=0;a<8;a++)i&1<<a&&(e.windows[a].visible=0);return t},Le.prototype.toggleWindows=function(t,e){var i=this.current708Packet.data[++t],n=this.getPts(t);this.flushDisplayed(n,e);for(var a=0;a<8;a++)i&1<<a&&(e.windows[a].visible^=1);return t},Le.prototype.clearWindows=function(t,e){var i=this.current708Packet.data[++t],n=this.getPts(t);this.flushDisplayed(n,e);for(var a=0;a<8;a++)i&1<<a&&e.windows[a].clearText();return t},Le.prototype.deleteWindows=function(t,e){var i=this.current708Packet.data[++t],n=this.getPts(t);this.flushDisplayed(n,e);for(var a=0;a<8;a++)i&1<<a&&e.windows[a].reset();return t},Le.prototype.setPenAttributes=function(t,e){var i=this.current708Packet.data,n=i[t],a=e.currentWindow.penAttr;return n=i[++t],a.textTag=(240&n)>>4,a.offset=(12&n)>>2,a.penSize=3&n,n=i[++t],a.italics=(128&n)>>7,a.underline=(64&n)>>6,a.edgeType=(56&n)>>3,a.fontStyle=7&n,t},Le.prototype.setPenColor=function(t,e){var i=this.current708Packet.data,n=i[t],a=e.currentWindow.penColor;return n=i[++t],a.fgOpacity=(192&n)>>6,a.fgRed=(48&n)>>4,a.fgGreen=(12&n)>>2,a.fgBlue=3&n,n=i[++t],a.bgOpacity=(192&n)>>6,a.bgRed=(48&n)>>4,a.bgGreen=(12&n)>>2,a.bgBlue=3&n,n=i[++t],a.edgeRed=(48&n)>>4,a.edgeGreen=(12&n)>>2,a.edgeBlue=3&n,t},Le.prototype.setPenLocation=function(t,e){var i=this.current708Packet.data,n=i[t],a=e.currentWindow.penLoc;return e.currentWindow.pendingNewLine=!0,n=i[++t],a.row=15&n,n=i[++t],a.column=63&n,t},Le.prototype.reset=function(t,e){var i=this.getPts(t);return this.flushDisplayed(i,e),this.initService(e.serviceNum,t)};var Oe={42:225,92:233,94:237,95:243,96:250,123:231,124:247,125:209,126:241,127:9608,304:174,305:176,306:189,307:191,308:8482,309:162,310:163,311:9834,312:224,313:160,314:232,315:226,316:234,317:238,318:244,319:251,544:193,545:201,546:211,547:218,548:220,549:252,550:8216,551:161,552:42,553:39,554:8212,555:169,556:8480,557:8226,558:8220,559:8221,560:192,561:194,562:199,563:200,564:202,565:203,566:235,567:206,568:207,569:239,570:212,571:217,572:249,573:219,574:171,575:187,800:195,801:227,802:205,803:204,804:236,805:210,806:242,807:213,808:245,809:123,810:125,811:92,812:94,813:95,814:124,815:126,816:196,817:228,818:214,819:246,820:223,821:165,822:164,823:9474,824:197,825:229,826:216,827:248,828:9484,829:9488,830:9492,831:9496},xe=function(t){return null===t?"":(t=Oe[t]||t,String.fromCharCode(t))},Ee=[4352,4384,4608,4640,5376,5408,5632,5664,5888,5920,4096,4864,4896,5120,5152],Me=function(){for(var t=[],e=15;e--;)t.push("");return t},Re=function t(e,i){t.prototype.init.call(this),this.field_=e||0,this.dataChannel_=i||0,this.name_="CC"+(1+(this.field_<<1|this.dataChannel_)),this.setConstants(),this.reset(),this.push=function(t){var e,i,n,a,r;if((e=32639&t.ccData)!==this.lastControlCode_){if(4096==(61440&e)?this.lastControlCode_=e:e!==this.PADDING_&&(this.lastControlCode_=null),n=e>>>8,a=255&e,e!==this.PADDING_)if(e===this.RESUME_CAPTION_LOADING_)this.mode_="popOn";else if(e===this.END_OF_CAPTION_)this.mode_="popOn",this.clearFormatting(t.pts),this.flushDisplayed(t.pts),i=this.displayed_,this.displayed_=this.nonDisplayed_,this.nonDisplayed_=i,this.startPts_=t.pts;else if(e===this.ROLL_UP_2_ROWS_)this.rollUpRows_=2,this.setRollUp(t.pts);else if(e===this.ROLL_UP_3_ROWS_)this.rollUpRows_=3,this.setRollUp(t.pts);else if(e===this.ROLL_UP_4_ROWS_)this.rollUpRows_=4,this.setRollUp(t.pts);else if(e===this.CARRIAGE_RETURN_)this.clearFormatting(t.pts),this.flushDisplayed(t.pts),this.shiftRowsUp_(),this.startPts_=t.pts;else if(e===this.BACKSPACE_)"popOn"===this.mode_?this.nonDisplayed_[this.row_]=this.nonDisplayed_[this.row_].slice(0,-1):this.displayed_[this.row_]=this.displayed_[this.row_].slice(0,-1);else if(e===this.ERASE_DISPLAYED_MEMORY_)this.flushDisplayed(t.pts),this.displayed_=Me();else if(e===this.ERASE_NON_DISPLAYED_MEMORY_)this.nonDisplayed_=Me();else if(e===this.RESUME_DIRECT_CAPTIONING_)"paintOn"!==this.mode_&&(this.flushDisplayed(t.pts),this.displayed_=Me()),this.mode_="paintOn",this.startPts_=t.pts;else if(this.isSpecialCharacter(n,a))r=xe((n=(3&n)<<8)|a),this[this.mode_](t.pts,r),this.column_++;else if(this.isExtCharacter(n,a))"popOn"===this.mode_?this.nonDisplayed_[this.row_]=this.nonDisplayed_[this.row_].slice(0,-1):this.displayed_[this.row_]=this.displayed_[this.row_].slice(0,-1),r=xe((n=(3&n)<<8)|a),this[this.mode_](t.pts,r),this.column_++;else if(this.isMidRowCode(n,a))this.clearFormatting(t.pts),this[this.mode_](t.pts," "),this.column_++,14==(14&a)&&this.addFormatting(t.pts,["i"]),1==(1&a)&&this.addFormatting(t.pts,["u"]);else if(this.isOffsetControlCode(n,a))this.column_+=3&a;else if(this.isPAC(n,a)){var s=Ee.indexOf(7968&e);"rollUp"===this.mode_&&(s-this.rollUpRows_+1<0&&(s=this.rollUpRows_-1),this.setRollUp(t.pts,s)),s!==this.row_&&(this.clearFormatting(t.pts),this.row_=s),1&a&&-1===this.formatting_.indexOf("u")&&this.addFormatting(t.pts,["u"]),16==(16&e)&&(this.column_=4*((14&e)>>1)),this.isColorPAC(a)&&14==(14&a)&&this.addFormatting(t.pts,["i"])}else this.isNormalChar(n)&&(0===a&&(a=null),r=xe(n),r+=xe(a),this[this.mode_](t.pts,r),this.column_+=r.length)}else this.lastControlCode_=null}};Re.prototype=new u,Re.prototype.flushDisplayed=function(t){var e=this.displayed_.map((function(t,e){try{return t.trim()}catch(t){return this.trigger("log",{level:"warn",message:"Skipping a malformed 608 caption at index "+e+"."}),""}}),this).join("\n").replace(/^\n+|\n+$/g,"");e.length&&this.trigger("data",{startPts:this.startPts_,endPts:t,text:e,stream:this.name_})},Re.prototype.reset=function(){this.mode_="popOn",this.topRow_=0,this.startPts_=0,this.displayed_=Me(),this.nonDisplayed_=Me(),this.lastControlCode_=null,this.column_=0,this.row_=14,this.rollUpRows_=2,this.formatting_=[]},Re.prototype.setConstants=function(){0===this.dataChannel_?(this.BASE_=16,this.EXT_=17,this.CONTROL_=(20|this.field_)<<8,this.OFFSET_=23):1===this.dataChannel_&&(this.BASE_=24,this.EXT_=25,this.CONTROL_=(28|this.field_)<<8,this.OFFSET_=31),this.PADDING_=0,this.RESUME_CAPTION_LOADING_=32|this.CONTROL_,this.END_OF_CAPTION_=47|this.CONTROL_,this.ROLL_UP_2_ROWS_=37|this.CONTROL_,this.ROLL_UP_3_ROWS_=38|this.CONTROL_,this.ROLL_UP_4_ROWS_=39|this.CONTROL_,this.CARRIAGE_RETURN_=45|this.CONTROL_,this.RESUME_DIRECT_CAPTIONING_=41|this.CONTROL_,this.BACKSPACE_=33|this.CONTROL_,this.ERASE_DISPLAYED_MEMORY_=44|this.CONTROL_,this.ERASE_NON_DISPLAYED_MEMORY_=46|this.CONTROL_},Re.prototype.isSpecialCharacter=function(t,e){return t===this.EXT_&&e>=48&&e<=63},Re.prototype.isExtCharacter=function(t,e){return(t===this.EXT_+1||t===this.EXT_+2)&&e>=32&&e<=63},Re.prototype.isMidRowCode=function(t,e){return t===this.EXT_&&e>=32&&e<=47},Re.prototype.isOffsetControlCode=function(t,e){return t===this.OFFSET_&&e>=33&&e<=35},Re.prototype.isPAC=function(t,e){return t>=this.BASE_&&t<this.BASE_+8&&e>=64&&e<=127},Re.prototype.isColorPAC=function(t){return t>=64&&t<=79||t>=96&&t<=127},Re.prototype.isNormalChar=function(t){return t>=32&&t<=127},Re.prototype.setRollUp=function(t,e){if("rollUp"!==this.mode_&&(this.row_=14,this.mode_="rollUp",this.flushDisplayed(t),this.nonDisplayed_=Me(),this.displayed_=Me()),void 0!==e&&e!==this.row_)for(var i=0;i<this.rollUpRows_;i++)this.displayed_[e-i]=this.displayed_[this.row_-i],this.displayed_[this.row_-i]="";void 0===e&&(e=this.row_),this.topRow_=e-this.rollUpRows_+1},Re.prototype.addFormatting=function(t,e){this.formatting_=this.formatting_.concat(e);var i=e.reduce((function(t,e){return t+"<"+e+">"}),"");this[this.mode_](t,i)},Re.prototype.clearFormatting=function(t){if(this.formatting_.length){var e=this.formatting_.reverse().reduce((function(t,e){return t+"</"+e+">"}),"");this.formatting_=[],this[this.mode_](t,e)}},Re.prototype.popOn=function(t,e){var i=this.nonDisplayed_[this.row_];i+=e,this.nonDisplayed_[this.row_]=i},Re.prototype.rollUp=function(t,e){var i=this.displayed_[this.row_];i+=e,this.displayed_[this.row_]=i},Re.prototype.shiftRowsUp_=function(){var t;for(t=0;t<this.topRow_;t++)this.displayed_[t]="";for(t=this.row_+1;t<15;t++)this.displayed_[t]="";for(t=this.topRow_;t<this.row_;t++)this.displayed_[t]=this.displayed_[t+1];this.displayed_[this.row_]=""},Re.prototype.paintOn=function(t,e){var i=this.displayed_[this.row_];i+=e,this.displayed_[this.row_]=i};var Be={CaptionStream:Ae,Cea608Stream:Re,Cea708Stream:Le},Ne={H264_STREAM_TYPE:27,ADTS_STREAM_TYPE:15,METADATA_STREAM_TYPE:21},Fe="shared",ze=function(t,e){var i=1;for(t>e&&(i=-1);Math.abs(e-t)>4294967296;)t+=8589934592*i;return t},Ve=function t(e){var i,n;t.prototype.init.call(this),this.type_=e||Fe,this.push=function(t){this.type_!==Fe&&t.type!==this.type_||(void 0===n&&(n=t.dts),t.dts=ze(t.dts,n),t.pts=ze(t.pts,n),i=t.dts,this.trigger("data",t))},this.flush=function(){n=i,this.trigger("done")},this.endTimeline=function(){this.flush(),this.trigger("endedtimeline")},this.discontinuity=function(){n=void 0,i=void 0},this.reset=function(){this.discontinuity(),this.trigger("reset")}};Ve.prototype=new u;var Ge,We=Ve,je=ze;(Ge=function(t){var e,i={descriptor:t&&t.descriptor},n=0,a=[],r=0;if(Ge.prototype.init.call(this),this.dispatchType=Ne.METADATA_STREAM_TYPE.toString(16),i.descriptor)for(e=0;e<i.descriptor.length;e++)this.dispatchType+=("00"+i.descriptor[e].toString(16)).slice(-2);this.push=function(t){var e,i,s,o,d;if("timed-metadata"===t.type)if(t.dataAlignmentIndicator&&(r=0,a.length=0),0===a.length&&(t.data.length<10||t.data[0]!=="I".charCodeAt(0)||t.data[1]!=="D".charCodeAt(0)||t.data[2]!=="3".charCodeAt(0)))this.trigger("log",{level:"warn",message:"Skipping unrecognized metadata packet"});else if(a.push(t),r+=t.data.byteLength,1===a.length&&(n=Xt.parseSyncSafeInteger(t.data.subarray(6,10)),n+=10),!(r<n)){for(e={data:new Uint8Array(n),frames:[],pts:a[0].pts,dts:a[0].dts},d=0;d<n;)e.data.set(a[0].data.subarray(0,n-d),d),d+=a[0].data.byteLength,r-=a[0].data.byteLength,a.shift();i=10,64&e.data[5]&&(i+=4,i+=Xt.parseSyncSafeInteger(e.data.subarray(10,14)),n-=Xt.parseSyncSafeInteger(e.data.subarray(16,20)));do{if((s=Xt.parseSyncSafeInteger(e.data.subarray(i+4,i+8)))<1){this.trigger("log",{level:"warn",message:"Malformed ID3 frame encountered. Skipping remaining metadata parsing."});break}if((o={id:String.fromCharCode(e.data[i],e.data[i+1],e.data[i+2],e.data[i+3]),data:e.data.subarray(i+10,i+s+10)}).key=o.id,Xt.frameParsers[o.id]?Xt.frameParsers[o.id](o):"T"===o.id[0]?Xt.frameParsers["T*"](o):"W"===o.id[0]&&Xt.frameParsers["W*"](o),"com.apple.streaming.transportStreamTimestamp"===o.owner){var h=o.data,p=(1&h[3])<<30|h[4]<<22|h[5]<<14|h[6]<<6|h[7]>>>2;p*=4,p+=3&h[7],o.timeStamp=p,void 0===e.pts&&void 0===e.dts&&(e.pts=o.timeStamp,e.dts=o.timeStamp),this.trigger("timestamp",o)}e.frames.push(o),i+=10,i+=s}while(i<n);this.trigger("data",e)}}}).prototype=new u;var qe,Ye,He,Xe=Ge,Ke=We,$e=188;(qe=function(){var t=new Uint8Array($e),e=0;qe.prototype.init.call(this),this.push=function(i){var n,a=0,r=$e;for(e?((n=new Uint8Array(i.byteLength+e)).set(t.subarray(0,e)),n.set(i,e),e=0):n=i;r<n.byteLength;)71!==n[a]||71!==n[r]?(a++,r++):(this.trigger("data",n.subarray(a,r)),a+=$e,r+=$e);a<n.byteLength&&(t.set(n.subarray(a),0),e=n.byteLength-a)},this.flush=function(){e===$e&&71===t[0]&&(this.trigger("data",t),e=0),this.trigger("done")},this.endTimeline=function(){this.flush(),this.trigger("endedtimeline")},this.reset=function(){e=0,this.trigger("reset")}}).prototype=new u,(Ye=function(){var t,e,i,n;Ye.prototype.init.call(this),n=this,this.packetsWaitingForPmt=[],this.programMapTable=void 0,t=function(t,n){var a=0;n.payloadUnitStartIndicator&&(a+=t[a]+1),"pat"===n.type?e(t.subarray(a),n):i(t.subarray(a),n)},e=function(t,e){e.section_number=t[7],e.last_section_number=t[8],n.pmtPid=(31&t[10])<<8|t[11],e.pmtPid=n.pmtPid},i=function(t,e){var i,a;if(1&t[5]){for(n.programMapTable={video:null,audio:null,"timed-metadata":{}},i=3+((15&t[1])<<8|t[2])-4,a=12+((15&t[10])<<8|t[11]);a<i;){var r=t[a],s=(31&t[a+1])<<8|t[a+2];r===Ne.H264_STREAM_TYPE&&null===n.programMapTable.video?n.programMapTable.video=s:r===Ne.ADTS_STREAM_TYPE&&null===n.programMapTable.audio?n.programMapTable.audio=s:r===Ne.METADATA_STREAM_TYPE&&(n.programMapTable["timed-metadata"][s]=r),a+=5+((15&t[a+3])<<8|t[a+4])}e.programMapTable=n.programMapTable}},this.push=function(e){var i={},n=4;if(i.payloadUnitStartIndicator=!!(64&e[1]),i.pid=31&e[1],i.pid<<=8,i.pid|=e[2],(48&e[3])>>>4>1&&(n+=e[n]+1),0===i.pid)i.type="pat",t(e.subarray(n),i),this.trigger("data",i);else if(i.pid===this.pmtPid)for(i.type="pmt",t(e.subarray(n),i),this.trigger("data",i);this.packetsWaitingForPmt.length;)this.processPes_.apply(this,this.packetsWaitingForPmt.shift());else void 0===this.programMapTable?this.packetsWaitingForPmt.push([e,n,i]):this.processPes_(e,n,i)},this.processPes_=function(t,e,i){i.pid===this.programMapTable.video?i.streamType=Ne.H264_STREAM_TYPE:i.pid===this.programMapTable.audio?i.streamType=Ne.ADTS_STREAM_TYPE:i.streamType=this.programMapTable["timed-metadata"][i.pid],i.type="pes",i.data=t.subarray(e),this.trigger("data",i)}}).prototype=new u,Ye.STREAM_TYPES={h264:27,adts:15},(He=function(){var t,e=this,i=!1,n={data:[],size:0},a={data:[],size:0},r={data:[],size:0},s=function(t,i,n){var a,r,s=new Uint8Array(t.size),o={type:i},d=0,h=0;if(t.data.length&&!(t.size<9)){for(o.trackId=t.data[0].pid,d=0;d<t.data.length;d++)r=t.data[d],s.set(r.data,h),h+=r.data.byteLength;var p,u,l,c;u=o,c=(p=s)[0]<<16|p[1]<<8|p[2],u.data=new Uint8Array,1===c&&(u.packetLength=6+(p[4]<<8|p[5]),u.dataAlignmentIndicator=0!=(4&p[6]),192&(l=p[7])&&(u.pts=(14&p[9])<<27|(255&p[10])<<20|(254&p[11])<<12|(255&p[12])<<5|(254&p[13])>>>3,u.pts*=4,u.pts+=(6&p[13])>>>1,u.dts=u.pts,64&l&&(u.dts=(14&p[14])<<27|(255&p[15])<<20|(254&p[16])<<12|(255&p[17])<<5|(254&p[18])>>>3,u.dts*=4,u.dts+=(6&p[18])>>>1)),u.data=p.subarray(9+p[8])),a="video"===i||o.packetLength<=t.size,(n||a)&&(t.size=0,t.data.length=0),a&&e.trigger("data",o)}};He.prototype.init.call(this),this.push=function(o){({pat:function(){},pes:function(){var t,e;switch(o.streamType){case Ne.H264_STREAM_TYPE:t=n,e="video";break;case Ne.ADTS_STREAM_TYPE:t=a,e="audio";break;case Ne.METADATA_STREAM_TYPE:t=r,e="timed-metadata";break;default:return}o.payloadUnitStartIndicator&&s(t,e,!0),t.data.push(o),t.size+=o.data.byteLength},pmt:function(){var n={type:"metadata",tracks:[]};null!==(t=o.programMapTable).video&&n.tracks.push({timelineStartInfo:{baseMediaDecodeTime:0},id:+t.video,codec:"avc",type:"video"}),null!==t.audio&&n.tracks.push({timelineStartInfo:{baseMediaDecodeTime:0},id:+t.audio,codec:"adts",type:"audio"}),i=!0,e.trigger("data",n)}})[o.type]()},this.reset=function(){n.size=0,n.data.length=0,a.size=0,a.data.length=0,this.trigger("reset")},this.flushStreams_=function(){s(n,"video"),s(a,"audio"),s(r,"timed-metadata")},this.flush=function(){if(!i&&t){var n={type:"metadata",tracks:[]};null!==t.video&&n.tracks.push({timelineStartInfo:{baseMediaDecodeTime:0},id:+t.video,codec:"avc",type:"video"}),null!==t.audio&&n.tracks.push({timelineStartInfo:{baseMediaDecodeTime:0},id:+t.audio,codec:"adts",type:"audio"}),e.trigger("data",n)}i=!1,this.flushStreams_(),this.trigger("done")}}).prototype=new u;var Ze={PAT_PID:0,MP2T_PACKET_LENGTH:$e,TransportPacketStream:qe,TransportParseStream:Ye,ElementaryStream:He,TimestampRolloverStream:Ke,CaptionStream:Be.CaptionStream,Cea608Stream:Be.Cea608Stream,Cea708Stream:Be.Cea708Stream,MetadataStream:Xe};for(var Je in Ne)Ne.hasOwnProperty(Je)&&(Ze[Je]=Ne[Je]);var Qe,ti=Ze,ei=[96e3,88200,64e3,48e3,44100,32e3,24e3,22050,16e3,12e3,11025,8e3,7350],ii=function(t,e){var i=t[e+6]<<21|t[e+7]<<14|t[e+8]<<7|t[e+9];return i=i>=0?i:0,(16&t[e+5])>>4?i+20:i+10},ni=function t(e,i){return e.length-i<10||e[i]!=="I".charCodeAt(0)||e[i+1]!=="D".charCodeAt(0)||e[i+2]!=="3".charCodeAt(0)?i:t(e,i+=ii(e,i))},ai=function(t){return t[0]<<21|t[1]<<14|t[2]<<7|t[3]},ri={isLikelyAacData:function(t){var e=ni(t,0);return t.length>=e+2&&255==(255&t[e])&&240==(240&t[e+1])&&16==(22&t[e+1])},parseId3TagSize:ii,parseAdtsSize:function(t,e){var i=(224&t[e+5])>>5,n=t[e+4]<<3;return 6144&t[e+3]|n|i},parseType:function(t,e){return t[e]==="I".charCodeAt(0)&&t[e+1]==="D".charCodeAt(0)&&t[e+2]==="3".charCodeAt(0)?"timed-metadata":!0&t[e]&&240==(240&t[e+1])?"audio":null},parseSampleRate:function(t){for(var e=0;e+5<t.length;){if(255===t[e]&&240==(246&t[e+1]))return ei[(60&t[e+2])>>>2];e++}return null},parseAacTimestamp:function(t){var e,i,n;e=10,64&t[5]&&(e+=4,e+=ai(t.subarray(10,14)));do{if((i=ai(t.subarray(e+4,e+8)))<1)return null;if("PRIV"===String.fromCharCode(t[e],t[e+1],t[e+2],t[e+3])){n=t.subarray(e+10,e+i+10);for(var a=0;a<n.byteLength;a++)if(0===n[a]){if("com.apple.streaming.transportStreamTimestamp"===unescape(function(t,e,i){var n,a="";for(n=e;n<i;n++)a+="%"+("00"+t[n].toString(16)).slice(-2);return a}(n,0,a))){var r=n.subarray(a+1),s=(1&r[3])<<30|r[4]<<22|r[5]<<14|r[6]<<6|r[7]>>>2;return s*=4,s+=3&r[7]}break}}e+=10,e+=i}while(e<t.byteLength);return null}};(Qe=function(){var t=new Uint8Array,e=0;Qe.prototype.init.call(this),this.setTimestamp=function(t){e=t},this.push=function(i){var n,a,r,s,o=0,d=0;for(t.length?(s=t.length,(t=new Uint8Array(i.byteLength+s)).set(t.subarray(0,s)),t.set(i,s)):t=i;t.length-d>=3;)if(t[d]!=="I".charCodeAt(0)||t[d+1]!=="D".charCodeAt(0)||t[d+2]!=="3".charCodeAt(0))if(255!=(255&t[d])||240!=(240&t[d+1]))d++;else{if(t.length-d<7)break;if(d+(o=ri.parseAdtsSize(t,d))>t.length)break;r={type:"audio",data:t.subarray(d,d+o),pts:e,dts:e},this.trigger("data",r),d+=o}else{if(t.length-d<10)break;if(d+(o=ri.parseId3TagSize(t,d))>t.length)break;a={type:"timed-metadata",data:t.subarray(d,d+o)},this.trigger("data",a),d+=o}n=t.length-d,t=n>0?t.subarray(d):new Uint8Array},this.reset=function(){t=new Uint8Array,this.trigger("reset")},this.endTimeline=function(){t=new Uint8Array,this.trigger("endedtimeline")}}).prototype=new u;var si,oi,di,hi,pi=Qe,ui=["audioobjecttype","channelcount","samplerate","samplingfrequencyindex","samplesize"],li=["width","height","profileIdc","levelIdc","profileCompatibility","sarRatio"],ci=lt.H264Stream,fi=ri.isLikelyAacData,gi=f,mi=function(t,e){e.stream=t,this.trigger("log",e)},yi=function(t,e){for(var i=Object.keys(e),n=0;n<i.length;n++){var a=i[n];"headOfPipeline"!==a&&e[a].on&&e[a].on("log",mi.bind(t,a))}},bi=function(t,e){var i;if(t.length!==e.length)return!1;for(i=0;i<t.length;i++)if(t[i]!==e[i])return!1;return!0},vi=function(t,e,i,n,a,r){return{start:{dts:t,pts:t+(i-e)},end:{dts:t+(n-e),pts:t+(a-i)},prependedContentDuration:r,baseMediaDecodeTime:t}};(oi=function(t,e){var i,n=[],a=0,r=0,s=1/0;i=(e=e||{}).firstSequenceNumber||0,oi.prototype.init.call(this),this.push=function(e){Se(t,e),t&&ui.forEach((function(i){t[i]=e[i]})),n.push(e)},this.setEarliestDts=function(t){a=t},this.setVideoBaseMediaDecodeTime=function(t){s=t},this.setAudioAppendStart=function(t){r=t},this.flush=function(){var o,d,h,p,u,l,c;0!==n.length?(o=fe(n,t,a),t.baseMediaDecodeTime=ve(t,e.keepOriginalTimestamps),c=ce(t,o,r,s),t.samples=ge(o),h=kt.mdat(me(o)),n=[],d=kt.moof(i,[t]),p=new Uint8Array(d.byteLength+h.byteLength),i++,p.set(d),p.set(h,d.byteLength),be(t),u=Math.ceil(1024*gi/t.samplerate),o.length&&(l=o.length*u,this.trigger("segmentTimingInfo",vi(m(t.baseMediaDecodeTime,t.samplerate),o[0].dts,o[0].pts,o[0].dts+l,o[0].pts+l,c||0)),this.trigger("timingInfo",{start:o[0].pts,end:o[0].pts+l})),this.trigger("data",{track:t,boxes:p}),this.trigger("done","AudioSegmentStream")):this.trigger("done","AudioSegmentStream")},this.reset=function(){be(t),n=[],this.trigger("reset")}}).prototype=new u,(si=function(t,e){var i,n,a,r=[],s=[];i=(e=e||{}).firstSequenceNumber||0,si.prototype.init.call(this),delete t.minPTS,this.gopCache_=[],this.push=function(e){Se(t,e),"seq_parameter_set_rbsp"!==e.nalUnitType||n||(n=e.config,t.sps=[e.data],li.forEach((function(e){t[e]=n[e]}),this)),"pic_parameter_set_rbsp"!==e.nalUnitType||a||(a=e.data,t.pps=[e.data]),r.push(e)},this.flush=function(){for(var n,a,o,d,h,p,u,l,c=0;r.length&&"access_unit_delimiter_rbsp"!==r[0].nalUnitType;)r.shift();if(0===r.length)return this.resetStream_(),void this.trigger("done","VideoSegmentStream");if(n=ie(r),(o=ne(n))[0][0].keyFrame||((a=this.getGopForFusion_(r[0],t))?(c=a.duration,o.unshift(a),o.byteLength+=a.byteLength,o.nalCount+=a.nalCount,o.pts=a.pts,o.dts=a.dts,o.duration+=a.duration):o=ae(o)),s.length){var f;if(!(f=e.alignGopsAtEnd?this.alignGopsAtEnd_(o):this.alignGopsAtStart_(o)))return this.gopCache_.unshift({gop:o.pop(),pps:t.pps,sps:t.sps}),this.gopCache_.length=Math.min(6,this.gopCache_.length),r=[],this.resetStream_(),void this.trigger("done","VideoSegmentStream");be(t),o=f}Se(t,o),t.samples=re(o),h=kt.mdat(se(o)),t.baseMediaDecodeTime=ve(t,e.keepOriginalTimestamps),this.trigger("processedGopsInfo",o.map((function(t){return{pts:t.pts,dts:t.dts,byteLength:t.byteLength}}))),u=o[0],l=o[o.length-1],this.trigger("segmentTimingInfo",vi(t.baseMediaDecodeTime,u.dts,u.pts,l.dts+l.duration,l.pts+l.duration,c)),this.trigger("timingInfo",{start:o[0].pts,end:o[o.length-1].pts+o[o.length-1].duration}),this.gopCache_.unshift({gop:o.pop(),pps:t.pps,sps:t.sps}),this.gopCache_.length=Math.min(6,this.gopCache_.length),r=[],this.trigger("baseMediaDecodeTime",t.baseMediaDecodeTime),this.trigger("timelineStartInfo",t.timelineStartInfo),d=kt.moof(i,[t]),p=new Uint8Array(d.byteLength+h.byteLength),i++,p.set(d),p.set(h,d.byteLength),this.trigger("data",{track:t,boxes:p}),this.resetStream_(),this.trigger("done","VideoSegmentStream")},this.reset=function(){this.resetStream_(),r=[],this.gopCache_.length=0,s.length=0,this.trigger("reset")},this.resetStream_=function(){be(t),n=void 0,a=void 0},this.getGopForFusion_=function(e){var i,n,a,r,s,o=1/0;for(s=0;s<this.gopCache_.length;s++)a=(r=this.gopCache_[s]).gop,t.pps&&bi(t.pps[0],r.pps[0])&&t.sps&&bi(t.sps[0],r.sps[0])&&(a.dts<t.timelineStartInfo.dts||(i=e.dts-a.dts-a.duration)>=-1e4&&i<=45e3&&(!n||o>i)&&(n=r,o=i));return n?n.gop:null},this.alignGopsAtStart_=function(t){var e,i,n,a,r,o,d,h;for(r=t.byteLength,o=t.nalCount,d=t.duration,e=i=0;e<s.length&&i<t.length&&(n=s[e],a=t[i],n.pts!==a.pts);)a.pts>n.pts?e++:(i++,r-=a.byteLength,o-=a.nalCount,d-=a.duration);return 0===i?t:i===t.length?null:((h=t.slice(i)).byteLength=r,h.duration=d,h.nalCount=o,h.pts=h[0].pts,h.dts=h[0].dts,h)},this.alignGopsAtEnd_=function(t){var e,i,n,a,r,o,d;for(e=s.length-1,i=t.length-1,r=null,o=!1;e>=0&&i>=0;){if(n=s[e],a=t[i],n.pts===a.pts){o=!0;break}n.pts>a.pts?e--:(e===s.length-1&&(r=i),i--)}if(!o&&null===r)return null;if(0===(d=o?i:r))return t;var h=t.slice(d),p=h.reduce((function(t,e){return t.byteLength+=e.byteLength,t.duration+=e.duration,t.nalCount+=e.nalCount,t}),{byteLength:0,duration:0,nalCount:0});return h.byteLength=p.byteLength,h.duration=p.duration,h.nalCount=p.nalCount,h.pts=h[0].pts,h.dts=h[0].dts,h},this.alignGopsWith=function(t){s=t}}).prototype=new u,(hi=function(t,e){this.numberOfTracks=0,this.metadataStream=e,void 0!==(t=t||{}).remux?this.remuxTracks=!!t.remux:this.remuxTracks=!0,"boolean"==typeof t.keepOriginalTimestamps?this.keepOriginalTimestamps=t.keepOriginalTimestamps:this.keepOriginalTimestamps=!1,this.pendingTracks=[],this.videoTrack=null,this.pendingBoxes=[],this.pendingCaptions=[],this.pendingMetadata=[],this.pendingBytes=0,this.emittedTracks=0,hi.prototype.init.call(this),this.push=function(t){return t.text?this.pendingCaptions.push(t):t.frames?this.pendingMetadata.push(t):(this.pendingTracks.push(t.track),this.pendingBytes+=t.boxes.byteLength,"video"===t.track.type&&(this.videoTrack=t.track,this.pendingBoxes.push(t.boxes)),void("audio"===t.track.type&&(this.audioTrack=t.track,this.pendingBoxes.unshift(t.boxes))))}}).prototype=new u,hi.prototype.flush=function(t){var e,i,n,a,r=0,s={captions:[],captionStreams:{},metadata:[],info:{}},o=0;if(this.pendingTracks.length<this.numberOfTracks){if("VideoSegmentStream"!==t&&"AudioSegmentStream"!==t)return;if(this.remuxTracks)return;if(0===this.pendingTracks.length)return this.emittedTracks++,void(this.emittedTracks>=this.numberOfTracks&&(this.trigger("done"),this.emittedTracks=0))}if(this.videoTrack?(o=this.videoTrack.timelineStartInfo.pts,li.forEach((function(t){s.info[t]=this.videoTrack[t]}),this)):this.audioTrack&&(o=this.audioTrack.timelineStartInfo.pts,ui.forEach((function(t){s.info[t]=this.audioTrack[t]}),this)),this.videoTrack||this.audioTrack){for(1===this.pendingTracks.length?s.type=this.pendingTracks[0].type:s.type="combined",this.emittedTracks+=this.pendingTracks.length,n=kt.initSegment(this.pendingTracks),s.initSegment=new Uint8Array(n.byteLength),s.initSegment.set(n),s.data=new Uint8Array(this.pendingBytes),a=0;a<this.pendingBoxes.length;a++)s.data.set(this.pendingBoxes[a],r),r+=this.pendingBoxes[a].byteLength;for(a=0;a<this.pendingCaptions.length;a++)(e=this.pendingCaptions[a]).startTime=b(e.startPts,o,this.keepOriginalTimestamps),e.endTime=b(e.endPts,o,this.keepOriginalTimestamps),s.captionStreams[e.stream]=!0,s.captions.push(e);for(a=0;a<this.pendingMetadata.length;a++)(i=this.pendingMetadata[a]).cueTime=b(i.pts,o,this.keepOriginalTimestamps),s.metadata.push(i);for(s.metadata.dispatchType=this.metadataStream.dispatchType,this.pendingTracks.length=0,this.videoTrack=null,this.pendingBoxes.length=0,this.pendingCaptions.length=0,this.pendingBytes=0,this.pendingMetadata.length=0,this.trigger("data",s),a=0;a<s.captions.length;a++)e=s.captions[a],this.trigger("caption",e);for(a=0;a<s.metadata.length;a++)i=s.metadata[a],this.trigger("id3Frame",i)}this.emittedTracks>=this.numberOfTracks&&(this.trigger("done"),this.emittedTracks=0)},hi.prototype.setRemux=function(t){this.remuxTracks=t},(di=function(t){var e,i,n=this,a=!0;di.prototype.init.call(this),t=t||{},this.baseMediaDecodeTime=t.baseMediaDecodeTime||0,this.transmuxPipeline_={},this.setupAacPipeline=function(){var a={};this.transmuxPipeline_=a,a.type="aac",a.metadataStream=new ti.MetadataStream,a.aacStream=new pi,a.audioTimestampRolloverStream=new ti.TimestampRolloverStream("audio"),a.timedMetadataTimestampRolloverStream=new ti.TimestampRolloverStream("timed-metadata"),a.adtsStream=new k,a.coalesceStream=new hi(t,a.metadataStream),a.headOfPipeline=a.aacStream,a.aacStream.pipe(a.audioTimestampRolloverStream).pipe(a.adtsStream),a.aacStream.pipe(a.timedMetadataTimestampRolloverStream).pipe(a.metadataStream).pipe(a.coalesceStream),a.metadataStream.on("timestamp",(function(t){a.aacStream.setTimestamp(t.timeStamp)})),a.aacStream.on("data",(function(r){"timed-metadata"!==r.type&&"audio"!==r.type||a.audioSegmentStream||(i=i||{timelineStartInfo:{baseMediaDecodeTime:n.baseMediaDecodeTime},codec:"adts",type:"audio"},a.coalesceStream.numberOfTracks++,a.audioSegmentStream=new oi(i,t),a.audioSegmentStream.on("log",n.getLogTrigger_("audioSegmentStream")),a.audioSegmentStream.on("timingInfo",n.trigger.bind(n,"audioTimingInfo")),a.adtsStream.pipe(a.audioSegmentStream).pipe(a.coalesceStream),n.trigger("trackinfo",{hasAudio:!!i,hasVideo:!!e}))})),a.coalesceStream.on("data",this.trigger.bind(this,"data")),a.coalesceStream.on("done",this.trigger.bind(this,"done")),yi(this,a)},this.setupTsPipeline=function(){var a={};this.transmuxPipeline_=a,a.type="ts",a.metadataStream=new ti.MetadataStream,a.packetStream=new ti.TransportPacketStream,a.parseStream=new ti.TransportParseStream,a.elementaryStream=new ti.ElementaryStream,a.timestampRolloverStream=new ti.TimestampRolloverStream,a.adtsStream=new k,a.h264Stream=new ci,a.captionStream=new ti.CaptionStream(t),a.coalesceStream=new hi(t,a.metadataStream),a.headOfPipeline=a.packetStream,a.packetStream.pipe(a.parseStream).pipe(a.elementaryStream).pipe(a.timestampRolloverStream),a.timestampRolloverStream.pipe(a.h264Stream),a.timestampRolloverStream.pipe(a.adtsStream),a.timestampRolloverStream.pipe(a.metadataStream).pipe(a.coalesceStream),a.h264Stream.pipe(a.captionStream).pipe(a.coalesceStream),a.elementaryStream.on("data",(function(r){var s;if("metadata"===r.type){for(s=r.tracks.length;s--;)e||"video"!==r.tracks[s].type?i||"audio"!==r.tracks[s].type||((i=r.tracks[s]).timelineStartInfo.baseMediaDecodeTime=n.baseMediaDecodeTime):(e=r.tracks[s]).timelineStartInfo.baseMediaDecodeTime=n.baseMediaDecodeTime;e&&!a.videoSegmentStream&&(a.coalesceStream.numberOfTracks++,a.videoSegmentStream=new si(e,t),a.videoSegmentStream.on("log",n.getLogTrigger_("videoSegmentStream")),a.videoSegmentStream.on("timelineStartInfo",(function(e){i&&!t.keepOriginalTimestamps&&(i.timelineStartInfo=e,a.audioSegmentStream.setEarliestDts(e.dts-n.baseMediaDecodeTime))})),a.videoSegmentStream.on("processedGopsInfo",n.trigger.bind(n,"gopInfo")),a.videoSegmentStream.on("segmentTimingInfo",n.trigger.bind(n,"videoSegmentTimingInfo")),a.videoSegmentStream.on("baseMediaDecodeTime",(function(t){i&&a.audioSegmentStream.setVideoBaseMediaDecodeTime(t)})),a.videoSegmentStream.on("timingInfo",n.trigger.bind(n,"videoTimingInfo")),a.h264Stream.pipe(a.videoSegmentStream).pipe(a.coalesceStream)),i&&!a.audioSegmentStream&&(a.coalesceStream.numberOfTracks++,a.audioSegmentStream=new oi(i,t),a.audioSegmentStream.on("log",n.getLogTrigger_("audioSegmentStream")),a.audioSegmentStream.on("timingInfo",n.trigger.bind(n,"audioTimingInfo")),a.audioSegmentStream.on("segmentTimingInfo",n.trigger.bind(n,"audioSegmentTimingInfo")),a.adtsStream.pipe(a.audioSegmentStream).pipe(a.coalesceStream)),n.trigger("trackinfo",{hasAudio:!!i,hasVideo:!!e})}})),a.coalesceStream.on("data",this.trigger.bind(this,"data")),a.coalesceStream.on("id3Frame",(function(t){t.dispatchType=a.metadataStream.dispatchType,n.trigger("id3Frame",t)})),a.coalesceStream.on("caption",this.trigger.bind(this,"caption")),a.coalesceStream.on("done",this.trigger.bind(this,"done")),yi(this,a)},this.setBaseMediaDecodeTime=function(n){var a=this.transmuxPipeline_;t.keepOriginalTimestamps||(this.baseMediaDecodeTime=n),i&&(i.timelineStartInfo.dts=void 0,i.timelineStartInfo.pts=void 0,be(i),a.audioTimestampRolloverStream&&a.audioTimestampRolloverStream.discontinuity()),e&&(a.videoSegmentStream&&(a.videoSegmentStream.gopCache_=[]),e.timelineStartInfo.dts=void 0,e.timelineStartInfo.pts=void 0,be(e),a.captionStream.reset()),a.timestampRolloverStream&&a.timestampRolloverStream.discontinuity()},this.setAudioAppendStart=function(t){i&&this.transmuxPipeline_.audioSegmentStream.setAudioAppendStart(t)},this.setRemux=function(e){var i=this.transmuxPipeline_;t.remux=e,i&&i.coalesceStream&&i.coalesceStream.setRemux(e)},this.alignGopsWith=function(t){e&&this.transmuxPipeline_.videoSegmentStream&&this.transmuxPipeline_.videoSegmentStream.alignGopsWith(t)},this.getLogTrigger_=function(t){var e=this;return function(i){i.stream=t,e.trigger("log",i)}},this.push=function(t){if(a){var e=fi(t);e&&"aac"!==this.transmuxPipeline_.type?this.setupAacPipeline():e||"ts"===this.transmuxPipeline_.type||this.setupTsPipeline(),a=!1}this.transmuxPipeline_.headOfPipeline.push(t)},this.flush=function(){a=!0,this.transmuxPipeline_.headOfPipeline.flush()},this.endTimeline=function(){this.transmuxPipeline_.headOfPipeline.endTimeline()},this.reset=function(){this.transmuxPipeline_.headOfPipeline&&this.transmuxPipeline_.headOfPipeline.reset()},this.resetCaptions=function(){this.transmuxPipeline_.captionStream&&this.transmuxPipeline_.captionStream.reset()}}).prototype=new u;var Si,wi={Transmuxer:di,VideoSegmentStream:si,AudioSegmentStream:oi,AUDIO_PROPERTIES:ui,VIDEO_PROPERTIES:li,generateSegmentTimingInfo:vi},Ti=ke,_i=Be.CaptionStream,ki=function(t,e){for(var i=t,n=0;n<e.length;n++){var a=e[n];if(i<a.size)return a;i-=a.size}return null},Ui=function(t,e){var n=Dt(t,["moof","traf"]),a=Dt(t,["mdat"]),r={},s=[];return a.forEach((function(t,e){var i=n[e];s.push({mdat:t,traf:i})})),s.forEach((function(t){var n,a=t.mdat,s=t.traf,o=Dt(s,["tfhd"]),d=Mt(o[0]),h=d.trackId,p=Dt(s,["tfdt"]),u=p.length>0?zt(p[0]).baseMediaDecodeTime:0,l=Dt(s,["trun"]);e===h&&l.length>0&&(n=function(t,e,i){var n,a,r,s,o=new DataView(t.buffer,t.byteOffset,t.byteLength),d={logs:[],seiNals:[]};for(a=0;a+4<t.length;a+=r)if(r=o.getUint32(a),a+=4,!(r<=0))switch(31&t[a]){case 6:var h=t.subarray(a+1,a+1+r),p=ki(a,e);if(n={nalUnitType:"sei_rbsp",size:r,data:h,escapedRBSP:Ti(h),trackId:i},p)n.pts=p.pts,n.dts=p.dts,s=p;else{if(!s){d.logs.push({level:"warn",message:"We've encountered a nal unit without data at "+a+" for trackId "+i+". See mux.js#223."});break}n.pts=s.pts,n.dts=s.dts}d.seiNals.push(n)}return d}(a,function(t,e,n){var a=e,r=n.defaultSampleDuration||0,s=n.defaultSampleSize||0,o=n.trackId,d=[];return t.forEach((function(t){var e=Bt(t).samples;e.forEach((function(t){void 0===t.duration&&(t.duration=r),void 0===t.size&&(t.size=s),t.trackId=o,t.dts=a,void 0===t.compositionTimeOffset&&(t.compositionTimeOffset=0),"bigint"==typeof a?(t.pts=a+i.default.BigInt(t.compositionTimeOffset),a+=i.default.BigInt(t.duration)):(t.pts=a+t.compositionTimeOffset,a+=t.duration)})),d=d.concat(e)})),d}(l,u,d),h),r[h]||(r[h]={seiNals:[],logs:[]}),r[h].seiNals=r[h].seiNals.concat(n.seiNals),r[h].logs=r[h].logs.concat(n.logs))})),r},Ai={generator:kt,probe:te,Transmuxer:wi.Transmuxer,AudioSegmentStream:wi.AudioSegmentStream,VideoSegmentStream:wi.VideoSegmentStream,CaptionParser:function(){var t,e,i,n,a,r,s=!1;this.isInitialized=function(){return s},this.init=function(e){t=new _i,s=!0,r=!!e&&e.isPartial,t.on("data",(function(t){t.startTime=t.startPts/n,t.endTime=t.endPts/n,a.captions.push(t),a.captionStreams[t.stream]=!0})),t.on("log",(function(t){a.logs.push(t)}))},this.isNewInit=function(t,e){return!(t&&0===t.length||e&&"object"==typeof e&&0===Object.keys(e).length)&&(i!==t[0]||n!==e[i])},this.parse=function(t,r,s){var o;if(!this.isInitialized())return null;if(!r||!s)return null;if(this.isNewInit(r,s))i=r[0],n=s[i];else if(null===i||!n)return e.push(t),null;for(;e.length>0;){var d=e.shift();this.parse(d,r,s)}return(o=function(t,e,i){if(null===e)return null;var n=Ui(t,e)[e]||{};return{seiNals:n.seiNals,logs:n.logs,timescale:i}}(t,i,n))&&o.logs&&(a.logs=a.logs.concat(o.logs)),null!==o&&o.seiNals?(this.pushNals(o.seiNals),this.flushStream(),a):a.logs.length?{logs:a.logs,captions:[],captionStreams:[]}:null},this.pushNals=function(e){if(!this.isInitialized()||!e||0===e.length)return null;e.forEach((function(e){t.push(e)}))},this.flushStream=function(){if(!this.isInitialized())return null;r?t.partialFlush():t.flush()},this.clearParsedCaptions=function(){a.captions=[],a.captionStreams={},a.logs=[]},this.resetCaptionStream=function(){if(!this.isInitialized())return null;t.reset()},this.clearAllCaptions=function(){this.clearParsedCaptions(),this.resetCaptionStream()},this.reset=function(){e=[],i=null,n=null,a?this.clearParsedCaptions():a={captions:[],captionStreams:{},logs:[]},this.resetCaptionStream()},this.reset()}};(Si=function(t,e){var i,n=0,a=16384,r=function(t,e){var i,n=t.position+e;n<t.bytes.byteLength||((i=new Uint8Array(2*n)).set(t.bytes.subarray(0,t.position),0),t.bytes=i,t.view=new DataView(t.bytes.buffer))},s=Si.widthBytes||new Uint8Array("width".length),o=Si.heightBytes||new Uint8Array("height".length),d=Si.videocodecidBytes||new Uint8Array("videocodecid".length);if(!Si.widthBytes){for(i=0;i<"width".length;i++)s[i]="width".charCodeAt(i);for(i=0;i<"height".length;i++)o[i]="height".charCodeAt(i);for(i=0;i<"videocodecid".length;i++)d[i]="videocodecid".charCodeAt(i);Si.widthBytes=s,Si.heightBytes=o,Si.videocodecidBytes=d}switch(this.keyFrame=!1,t){case Si.VIDEO_TAG:this.length=16,a*=6;break;case Si.AUDIO_TAG:this.length=13,this.keyFrame=!0;break;case Si.METADATA_TAG:this.length=29,this.keyFrame=!0;break;default:throw new Error("Unknown FLV tag type")}this.bytes=new Uint8Array(a),this.view=new DataView(this.bytes.buffer),this.bytes[0]=t,this.position=this.length,this.keyFrame=e,this.pts=0,this.dts=0,this.writeBytes=function(t,e,i){var n,a=e||0;n=a+(i=i||t.byteLength),r(this,i),this.bytes.set(t.subarray(a,n),this.position),this.position+=i,this.length=Math.max(this.length,this.position)},this.writeByte=function(t){r(this,1),this.bytes[this.position]=t,this.position++,this.length=Math.max(this.length,this.position)},this.writeShort=function(t){r(this,2),this.view.setUint16(this.position,t),this.position+=2,this.length=Math.max(this.length,this.position)},this.negIndex=function(t){return this.bytes[this.length-t]},this.nalUnitSize=function(){return 0===n?0:this.length-(n+4)},this.startNalUnit=function(){if(n>0)throw new Error("Attempted to create new NAL wihout closing the old one");n=this.length,this.length+=4,this.position=this.length},this.endNalUnit=function(t){var e,i;this.length===n+4?this.length-=4:n>0&&(e=n+4,i=this.length-e,this.position=n,this.view.setUint32(this.position,i),this.position=this.length,t&&t.push(this.bytes.subarray(e,e+i))),n=0},this.writeMetaDataDouble=function(t,e){var i;if(r(this,2+t.length+9),this.view.setUint16(this.position,t.length),this.position+=2,"width"===t)this.bytes.set(s,this.position),this.position+=5;else if("height"===t)this.bytes.set(o,this.position),this.position+=6;else if("videocodecid"===t)this.bytes.set(d,this.position),this.position+=12;else for(i=0;i<t.length;i++)this.bytes[this.position]=t.charCodeAt(i),this.position++;this.position++,this.view.setFloat64(this.position,e),this.position+=8,this.length=Math.max(this.length,this.position),++n},this.writeMetaDataBoolean=function(t,e){var i;for(r(this,2),this.view.setUint16(this.position,t.length),this.position+=2,i=0;i<t.length;i++)r(this,1),this.bytes[this.position]=t.charCodeAt(i),this.position++;r(this,2),this.view.setUint8(this.position,1),this.position++,this.view.setUint8(this.position,e?1:0),this.position++,this.length=Math.max(this.length,this.position),++n},this.finalize=function(){var t,i;switch(this.bytes[0]){case Si.VIDEO_TAG:this.bytes[11]=7|(this.keyFrame||e?16:32),this.bytes[12]=e?0:1,t=this.pts-this.dts,this.bytes[13]=(16711680&t)>>>16,this.bytes[14]=(65280&t)>>>8,this.bytes[15]=(255&t)>>>0;break;case Si.AUDIO_TAG:this.bytes[11]=175,this.bytes[12]=e?0:1;break;case Si.METADATA_TAG:this.position=11,this.view.setUint8(this.position,2),this.position++,this.view.setUint16(this.position,10),this.position+=2,this.bytes.set([111,110,77,101,116,97,68,97,116,97],this.position),this.position+=10,this.bytes[this.position]=8,this.position++,this.view.setUint32(this.position,n),this.position=this.length,this.bytes.set([0,0,9],this.position),this.position+=3,this.length=this.position}return i=this.length-11,this.bytes[1]=(16711680&i)>>>16,this.bytes[2]=(65280&i)>>>8,this.bytes[3]=(255&i)>>>0,this.bytes[4]=(16711680&this.dts)>>>16,this.bytes[5]=(65280&this.dts)>>>8,this.bytes[6]=(255&this.dts)>>>0,this.bytes[7]=(4278190080&this.dts)>>>24,this.bytes[8]=0,this.bytes[9]=0,this.bytes[10]=0,r(this,4),this.view.setUint32(this.length,this.length),this.length+=4,this.position+=4,this.bytes=this.bytes.subarray(0,this.length),this.frameTime=Si.frameTime(this.bytes),this}}).AUDIO_TAG=8,Si.VIDEO_TAG=9,Si.METADATA_TAG=18,Si.isAudioFrame=function(t){return Si.AUDIO_TAG===t[0]},Si.isVideoFrame=function(t){return Si.VIDEO_TAG===t[0]},Si.isMetaData=function(t){return Si.METADATA_TAG===t[0]},Si.isKeyFrame=function(t){return Si.isVideoFrame(t)?23===t[11]:!!Si.isAudioFrame(t)||!!Si.isMetaData(t)},Si.frameTime=function(t){var e=t[4]<<16;return e|=t[5]<<8,e|=t[6]<<0,e|=t[7]<<24};var Ci=Si,Di=function t(e){this.numberOfTracks=0,this.metadataStream=e.metadataStream,this.videoTags=[],this.audioTags=[],this.videoTrack=null,this.audioTrack=null,this.pendingCaptions=[],this.pendingMetadata=[],this.pendingTracks=0,this.processedTracks=0,t.prototype.init.call(this),this.push=function(t){return t.text?this.pendingCaptions.push(t):t.frames?this.pendingMetadata.push(t):("video"===t.track.type&&(this.videoTrack=t.track,this.videoTags=t.tags,this.pendingTracks++),void("audio"===t.track.type&&(this.audioTrack=t.track,this.audioTags=t.tags,this.pendingTracks++)))}};(Di.prototype=new u).flush=function(t){var e,i,n,a,r={tags:{},captions:[],captionStreams:{},metadata:[]};if(this.pendingTracks<this.numberOfTracks){if("VideoSegmentStream"!==t&&"AudioSegmentStream"!==t)return;if(0===this.pendingTracks&&(this.processedTracks++,this.processedTracks<this.numberOfTracks))return}if(this.processedTracks+=this.pendingTracks,this.pendingTracks=0,!(this.processedTracks<this.numberOfTracks)){for(this.videoTrack?a=this.videoTrack.timelineStartInfo.pts:this.audioTrack&&(a=this.audioTrack.timelineStartInfo.pts),r.tags.videoTags=this.videoTags,r.tags.audioTags=this.audioTags,n=0;n<this.pendingCaptions.length;n++)(i=this.pendingCaptions[n]).startTime=i.startPts-a,i.startTime/=9e4,i.endTime=i.endPts-a,i.endTime/=9e4,r.captionStreams[i.stream]=!0,r.captions.push(i);for(n=0;n<this.pendingMetadata.length;n++)(e=this.pendingMetadata[n]).cueTime=e.pts-a,e.cueTime/=9e4,r.metadata.push(e);r.metadata.dispatchType=this.metadataStream.dispatchType,this.videoTrack=null,this.audioTrack=null,this.videoTags=[],this.audioTags=[],this.pendingCaptions.length=0,this.pendingMetadata.length=0,this.pendingTracks=0,this.processedTracks=0,this.trigger("data",r),this.trigger("done")}};var Pi,Ii,Li,Oi,xi,Ei,Mi=Di,Ri=function(){var t=this;this.list=[],this.push=function(t){this.list.push({bytes:t.bytes,dts:t.dts,pts:t.pts,keyFrame:t.keyFrame,metaDataTag:t.metaDataTag})},Object.defineProperty(this,"length",{get:function(){return t.list.length}})},Bi=lt.H264Stream;Oi=function(t,e){"number"==typeof e.pts&&(void 0===t.timelineStartInfo.pts?t.timelineStartInfo.pts=e.pts:t.timelineStartInfo.pts=Math.min(t.timelineStartInfo.pts,e.pts)),"number"==typeof e.dts&&(void 0===t.timelineStartInfo.dts?t.timelineStartInfo.dts=e.dts:t.timelineStartInfo.dts=Math.min(t.timelineStartInfo.dts,e.dts))},xi=function(t,e){var i=new Ci(Ci.METADATA_TAG);return i.dts=e,i.pts=e,i.writeMetaDataDouble("videocodecid",7),i.writeMetaDataDouble("width",t.width),i.writeMetaDataDouble("height",t.height),i},Ei=function(t,e){var i,n=new Ci(Ci.VIDEO_TAG,!0);for(n.dts=e,n.pts=e,n.writeByte(1),n.writeByte(t.profileIdc),n.writeByte(t.profileCompatibility),n.writeByte(t.levelIdc),n.writeByte(255),n.writeByte(225),n.writeShort(t.sps[0].length),n.writeBytes(t.sps[0]),n.writeByte(t.pps.length),i=0;i<t.pps.length;++i)n.writeShort(t.pps[i].length),n.writeBytes(t.pps[i]);return n},(Li=function(t){var e,i=[],n=[];Li.prototype.init.call(this),this.push=function(e){Oi(t,e),t&&(t.audioobjecttype=e.audioobjecttype,t.channelcount=e.channelcount,t.samplerate=e.samplerate,t.samplingfrequencyindex=e.samplingfrequencyindex,t.samplesize=e.samplesize,t.extraData=t.audioobjecttype<<11|t.samplingfrequencyindex<<7|t.channelcount<<3),e.pts=Math.round(e.pts/90),e.dts=Math.round(e.dts/90),i.push(e)},this.flush=function(){var a,r,s,o=new Ri;if(0!==i.length){for(s=-1/0;i.length;)a=i.shift(),n.length&&a.pts>=n[0]&&(s=n.shift(),this.writeMetaDataTags(o,s)),(t.extraData!==e||a.pts-s>=1e3)&&(this.writeMetaDataTags(o,a.pts),e=t.extraData,s=a.pts),(r=new Ci(Ci.AUDIO_TAG)).pts=a.pts,r.dts=a.dts,r.writeBytes(a.data),o.push(r.finalize());n.length=0,e=null,this.trigger("data",{track:t,tags:o.list}),this.trigger("done","AudioSegmentStream")}else this.trigger("done","AudioSegmentStream")},this.writeMetaDataTags=function(e,i){var n;(n=new Ci(Ci.METADATA_TAG)).pts=i,n.dts=i,n.writeMetaDataDouble("audiocodecid",10),n.writeMetaDataBoolean("stereo",2===t.channelcount),n.writeMetaDataDouble("audiosamplerate",t.samplerate),n.writeMetaDataDouble("audiosamplesize",16),e.push(n.finalize()),(n=new Ci(Ci.AUDIO_TAG,!0)).pts=i,n.dts=i,n.view.setUint16(n.position,t.extraData),n.position+=2,n.length=Math.max(n.length,n.position),e.push(n.finalize())},this.onVideoKeyFrame=function(t){n.push(t)}}).prototype=new u,(Ii=function(t){var e,i,n=[];Ii.prototype.init.call(this),this.finishFrame=function(n,a){if(a){if(e&&t&&t.newMetadata&&(a.keyFrame||0===n.length)){var r=xi(e,a.dts).finalize(),s=Ei(t,a.dts).finalize();r.metaDataTag=s.metaDataTag=!0,n.push(r),n.push(s),t.newMetadata=!1,this.trigger("keyframe",a.dts)}a.endNalUnit(),n.push(a.finalize()),i=null}},this.push=function(e){Oi(t,e),e.pts=Math.round(e.pts/90),e.dts=Math.round(e.dts/90),n.push(e)},this.flush=function(){for(var a,r=new Ri;n.length&&"access_unit_delimiter_rbsp"!==n[0].nalUnitType;)n.shift();if(0!==n.length){for(;n.length;)"seq_parameter_set_rbsp"===(a=n.shift()).nalUnitType?(t.newMetadata=!0,e=a.config,t.width=e.width,t.height=e.height,t.sps=[a.data],t.profileIdc=e.profileIdc,t.levelIdc=e.levelIdc,t.profileCompatibility=e.profileCompatibility,i.endNalUnit()):"pic_parameter_set_rbsp"===a.nalUnitType?(t.newMetadata=!0,t.pps=[a.data],i.endNalUnit()):"access_unit_delimiter_rbsp"===a.nalUnitType?(i&&this.finishFrame(r,i),(i=new Ci(Ci.VIDEO_TAG)).pts=a.pts,i.dts=a.dts):("slice_layer_without_partitioning_rbsp_idr"===a.nalUnitType&&(i.keyFrame=!0),i.endNalUnit()),i.startNalUnit(),i.writeBytes(a.data);i&&this.finishFrame(r,i),this.trigger("data",{track:t,tags:r.list}),this.trigger("done","VideoSegmentStream")}else this.trigger("done","VideoSegmentStream")}}).prototype=new u,(Pi=function(t){var e,i,n,a,r,s,o,d,h,p,u,l,c=this;Pi.prototype.init.call(this),t=t||{},this.metadataStream=new ti.MetadataStream,t.metadataStream=this.metadataStream,e=new ti.TransportPacketStream,i=new ti.TransportParseStream,n=new ti.ElementaryStream,a=new ti.TimestampRolloverStream("video"),r=new ti.TimestampRolloverStream("audio"),s=new ti.TimestampRolloverStream("timed-metadata"),o=new k,d=new Bi,l=new Mi(t),e.pipe(i).pipe(n),n.pipe(a).pipe(d),n.pipe(r).pipe(o),n.pipe(s).pipe(this.metadataStream).pipe(l),u=new ti.CaptionStream(t),d.pipe(u).pipe(l),n.on("data",(function(t){var e,i,n;if("metadata"===t.type){for(e=t.tracks.length;e--;)"video"===t.tracks[e].type?i=t.tracks[e]:"audio"===t.tracks[e].type&&(n=t.tracks[e]);i&&!h&&(l.numberOfTracks++,h=new Ii(i),d.pipe(h).pipe(l)),n&&!p&&(l.numberOfTracks++,p=new Li(n),o.pipe(p).pipe(l),h&&h.on("keyframe",p.onVideoKeyFrame))}})),this.push=function(t){e.push(t)},this.flush=function(){e.flush()},this.resetCaptions=function(){u.reset()},l.on("data",(function(t){c.trigger("data",t)})),l.on("done",(function(){c.trigger("done")}))}).prototype=new u;var Ni=function(t,e,i){var n,a,r,s=new Uint8Array(9),o=new DataView(s.buffer);return t=t||0,e=void 0===e||e,i=void 0===i||i,o.setUint8(0,70),o.setUint8(1,76),o.setUint8(2,86),o.setUint8(3,1),o.setUint8(4,(e?4:0)|(i?1:0)),o.setUint32(5,s.byteLength),t<=0?((a=new Uint8Array(s.byteLength+4)).set(s),a.set([0,0,0,0],s.byteLength),a):((n=new Ci(Ci.METADATA_TAG)).pts=n.dts=0,n.writeMetaDataDouble("duration",t),r=n.finalize().length,(a=new Uint8Array(s.byteLength+r)).set(s),a.set(o.byteLength,r),a)},Fi={tag:Ci,Transmuxer:Pi,getFlvHeader:Ni},zi=ti,Vi=f,Gi=function t(e,i){var n=[],a=0,r=0,s=0,o=1/0,d=null,h=null;i=i||{},t.prototype.init.call(this),this.push=function(t){Se(e,t),e&&ui.forEach((function(i){e[i]=t[i]})),n.push(t)},this.setEarliestDts=function(t){r=t},this.setVideoBaseMediaDecodeTime=function(t){o=t},this.setAudioAppendStart=function(t){s=t},this.processFrames_=function(){var t,p,u,l,c;0!==n.length&&0!==(t=fe(n,e,r)).length&&(e.baseMediaDecodeTime=ve(e,i.keepOriginalTimestamps),ce(e,t,s,o),e.samples=ge(t),u=kt.mdat(me(t)),n=[],p=kt.moof(a,[e]),a++,e.initSegment=kt.initSegment([e]),(l=new Uint8Array(p.byteLength+u.byteLength)).set(p),l.set(u,p.byteLength),be(e),null===d&&(h=d=t[0].pts),h+=t.length*(1024*Vi/e.samplerate),c={start:d},this.trigger("timingInfo",c),this.trigger("data",{track:e,boxes:l}))},this.flush=function(){this.processFrames_(),this.trigger("timingInfo",{start:d,end:h}),this.resetTiming_(),this.trigger("done","AudioSegmentStream")},this.partialFlush=function(){this.processFrames_(),this.trigger("partialdone","AudioSegmentStream")},this.endTimeline=function(){this.flush(),this.trigger("endedtimeline","AudioSegmentStream")},this.resetTiming_=function(){be(e),d=null,h=null},this.reset=function(){this.resetTiming_(),n=[],this.trigger("reset")}};Gi.prototype=new u;var Wi=Gi,ji=function t(e,i){var n,a,r,s=0,o=[],d=[],h=null,p=null,u=!0;i=i||{},t.prototype.init.call(this),this.push=function(t){Se(e,t),void 0===e.timelineStartInfo.dts&&(e.timelineStartInfo.dts=t.dts),"seq_parameter_set_rbsp"!==t.nalUnitType||n||(n=t.config,e.sps=[t.data],li.forEach((function(t){e[t]=n[t]}),this)),"pic_parameter_set_rbsp"!==t.nalUnitType||a||(a=t.data,e.pps=[t.data]),o.push(t)},this.processNals_=function(t){var n;for(o=d.concat(o);o.length&&"access_unit_delimiter_rbsp"!==o[0].nalUnitType;)o.shift();if(0!==o.length){var a=ie(o);if(a.length)if(d=a[a.length-1],t&&(a.pop(),a.duration-=d.duration,a.nalCount-=d.length,a.byteLength-=d.byteLength),a.length){if(this.trigger("timelineStartInfo",e.timelineStartInfo),u){if(!(r=ne(a))[0][0].keyFrame){if(!(r=ae(r))[0][0].keyFrame)return o=[].concat.apply([],a).concat(d),void(d=[]);(a=[].concat.apply([],r)).duration=r.duration}u=!1}for(null===h&&(h=a[0].pts,p=h),p+=a.duration,this.trigger("timingInfo",{start:h,end:p}),n=0;n<a.length;n++){var l=a[n];e.samples=oe(l);var c=kt.mdat(de(l));be(e),Se(e,l),e.baseMediaDecodeTime=ve(e,i.keepOriginalTimestamps);var f=kt.moof(s,[e]);s++,e.initSegment=kt.initSegment([e]);var g=new Uint8Array(f.byteLength+c.byteLength);g.set(f),g.set(c,f.byteLength),this.trigger("data",{track:e,boxes:g,sequence:s,videoFrameDts:l.dts,videoFramePts:l.pts})}o=[]}else o=[]}},this.resetTimingAndConfig_=function(){n=void 0,a=void 0,h=null,p=null},this.partialFlush=function(){this.processNals_(!0),this.trigger("partialdone","VideoSegmentStream")},this.flush=function(){this.processNals_(!1),this.resetTimingAndConfig_(),this.trigger("done","VideoSegmentStream")},this.endTimeline=function(){this.flush(),this.trigger("endedtimeline","VideoSegmentStream")},this.reset=function(){this.resetTimingAndConfig_(),d=[],o=[],u=!0,this.trigger("reset")}};ji.prototype=new u;var qi=ji,Yi=ri.isLikelyAacData,Hi=function(t){return t.prototype=new u,t.prototype.init.call(t),t},Xi=function(t,e){t.on("data",e.trigger.bind(e,"data")),t.on("done",e.trigger.bind(e,"done")),t.on("partialdone",e.trigger.bind(e,"partialdone")),t.on("endedtimeline",e.trigger.bind(e,"endedtimeline")),t.on("audioTimingInfo",e.trigger.bind(e,"audioTimingInfo")),t.on("videoTimingInfo",e.trigger.bind(e,"videoTimingInfo")),t.on("trackinfo",e.trigger.bind(e,"trackinfo")),t.on("id3Frame",(function(i){i.dispatchType=t.metadataStream.dispatchType,i.cueTime=g(i.pts),e.trigger("id3Frame",i)})),t.on("caption",(function(t){e.trigger("caption",t)}))},Ki=function t(e){var i=null,n=!0;e=e||{},t.prototype.init.call(this),e.baseMediaDecodeTime=e.baseMediaDecodeTime||0,this.push=function(t){if(n){var a=Yi(t);!a||i&&"aac"===i.type?a||i&&"ts"===i.type||(i=function(t){var e={type:"ts",tracks:{audio:null,video:null},packet:new ti.TransportPacketStream,parse:new ti.TransportParseStream,elementary:new ti.ElementaryStream,timestampRollover:new ti.TimestampRolloverStream,adts:new ct.Adts,h264:new ct.h264.H264Stream,captionStream:new ti.CaptionStream(t),metadataStream:new ti.MetadataStream};return e.headOfPipeline=e.packet,e.packet.pipe(e.parse).pipe(e.elementary).pipe(e.timestampRollover),e.timestampRollover.pipe(e.h264),e.h264.pipe(e.captionStream),e.timestampRollover.pipe(e.metadataStream),e.timestampRollover.pipe(e.adts),e.elementary.on("data",(function(i){if("metadata"===i.type){for(var n=0;n<i.tracks.length;n++)e.tracks[i.tracks[n].type]||(e.tracks[i.tracks[n].type]=i.tracks[n],e.tracks[i.tracks[n].type].timelineStartInfo.baseMediaDecodeTime=t.baseMediaDecodeTime);e.tracks.video&&!e.videoSegmentStream&&(e.videoSegmentStream=new qi(e.tracks.video,t),e.videoSegmentStream.on("timelineStartInfo",(function(i){e.tracks.audio&&!t.keepOriginalTimestamps&&e.audioSegmentStream.setEarliestDts(i.dts-t.baseMediaDecodeTime)})),e.videoSegmentStream.on("timingInfo",e.trigger.bind(e,"videoTimingInfo")),e.videoSegmentStream.on("data",(function(t){e.trigger("data",{type:"video",data:t})})),e.videoSegmentStream.on("done",e.trigger.bind(e,"done")),e.videoSegmentStream.on("partialdone",e.trigger.bind(e,"partialdone")),e.videoSegmentStream.on("endedtimeline",e.trigger.bind(e,"endedtimeline")),e.h264.pipe(e.videoSegmentStream)),e.tracks.audio&&!e.audioSegmentStream&&(e.audioSegmentStream=new Wi(e.tracks.audio,t),e.audioSegmentStream.on("data",(function(t){e.trigger("data",{type:"audio",data:t})})),e.audioSegmentStream.on("done",e.trigger.bind(e,"done")),e.audioSegmentStream.on("partialdone",e.trigger.bind(e,"partialdone")),e.audioSegmentStream.on("endedtimeline",e.trigger.bind(e,"endedtimeline")),e.audioSegmentStream.on("timingInfo",e.trigger.bind(e,"audioTimingInfo")),e.adts.pipe(e.audioSegmentStream)),e.trigger("trackinfo",{hasAudio:!!e.tracks.audio,hasVideo:!!e.tracks.video})}})),e.captionStream.on("data",(function(i){var n;n=e.tracks.video&&e.tracks.video.timelineStartInfo.pts||0,i.startTime=b(i.startPts,n,t.keepOriginalTimestamps),i.endTime=b(i.endPts,n,t.keepOriginalTimestamps),e.trigger("caption",i)})),(e=Hi(e)).metadataStream.on("data",e.trigger.bind(e,"id3Frame")),e}(e),Xi(i,this)):(i=function(t){var e={type:"aac",tracks:{audio:null},metadataStream:new ti.MetadataStream,aacStream:new pi,audioRollover:new ti.TimestampRolloverStream("audio"),timedMetadataRollover:new ti.TimestampRolloverStream("timed-metadata"),adtsStream:new k(!0)};return e.headOfPipeline=e.aacStream,e.aacStream.pipe(e.audioRollover).pipe(e.adtsStream),e.aacStream.pipe(e.timedMetadataRollover).pipe(e.metadataStream),e.metadataStream.on("timestamp",(function(t){e.aacStream.setTimestamp(t.timeStamp)})),e.aacStream.on("data",(function(i){"timed-metadata"!==i.type&&"audio"!==i.type||e.audioSegmentStream||(e.tracks.audio=e.tracks.audio||{timelineStartInfo:{baseMediaDecodeTime:t.baseMediaDecodeTime},codec:"adts",type:"audio"},e.audioSegmentStream=new Wi(e.tracks.audio,t),e.audioSegmentStream.on("data",(function(t){e.trigger("data",{type:"audio",data:t})})),e.audioSegmentStream.on("partialdone",e.trigger.bind(e,"partialdone")),e.audioSegmentStream.on("done",e.trigger.bind(e,"done")),e.audioSegmentStream.on("endedtimeline",e.trigger.bind(e,"endedtimeline")),e.audioSegmentStream.on("timingInfo",e.trigger.bind(e,"audioTimingInfo")),e.adtsStream.pipe(e.audioSegmentStream),e.trigger("trackinfo",{hasAudio:!!e.tracks.audio,hasVideo:!!e.tracks.video}))})),(e=Hi(e)).metadataStream.on("data",e.trigger.bind(e,"id3Frame")),e}(e),Xi(i,this)),n=!1}i.headOfPipeline.push(t)},this.flush=function(){i&&(n=!0,i.headOfPipeline.flush())},this.partialFlush=function(){i&&i.headOfPipeline.partialFlush()},this.endTimeline=function(){i&&i.headOfPipeline.endTimeline()},this.reset=function(){i&&i.headOfPipeline.reset()},this.setBaseMediaDecodeTime=function(t){e.keepOriginalTimestamps||(e.baseMediaDecodeTime=t),i&&(i.tracks.audio&&(i.tracks.audio.timelineStartInfo.dts=void 0,i.tracks.audio.timelineStartInfo.pts=void 0,be(i.tracks.audio),i.audioRollover&&i.audioRollover.discontinuity()),i.tracks.video&&(i.videoSegmentStream&&(i.videoSegmentStream.gopCache_=[]),i.tracks.video.timelineStartInfo.dts=void 0,i.tracks.video.timelineStartInfo.pts=void 0,be(i.tracks.video)),i.timestampRollover&&i.timestampRollover.discontinuity())},this.setRemux=function(t){e.remux=t,i&&i.coalesceStream&&i.coalesceStream.setRemux(t)},this.setAudioAppendStart=function(t){i&&i.tracks.audio&&i.audioSegmentStream&&i.audioSegmentStream.setAudioAppendStart(t)},this.alignGopsWith=function(t){}};Ki.prototype=new u;var $i,Zi,Ji={Transmuxer:Ki},Qi=gt.getUint64,tn=gt.getUint64,en=function(t){return new Date(1e3*t-20828448e5)},nn=function(t){var e,i,n=new DataView(t.buffer,t.byteOffset,t.byteLength),a=[];for(e=0;e+4<t.length;e+=i)if(i=n.getUint32(e),e+=4,i<=0)a.push("<span style='color:red;'>MALFORMED DATA</span>");else switch(31&t[e]){case 1:a.push("slice_layer_without_partitioning_rbsp");break;case 5:a.push("slice_layer_without_partitioning_rbsp_idr");break;case 6:a.push("sei_rbsp");break;case 7:a.push("seq_parameter_set_rbsp");break;case 8:a.push("pic_parameter_set_rbsp");break;case 9:a.push("access_unit_delimiter_rbsp");break;default:a.push("UNKNOWN NAL - "+t[e]&31)}return a},an={avc1:function(t){var e=new DataView(t.buffer,t.byteOffset,t.byteLength);return{dataReferenceIndex:e.getUint16(6),width:e.getUint16(24),height:e.getUint16(26),horizresolution:e.getUint16(28)+e.getUint16(30)/16,vertresolution:e.getUint16(32)+e.getUint16(34)/16,frameCount:e.getUint16(40),depth:e.getUint16(74),config:$i(t.subarray(78,t.byteLength))}},avcC:function(t){var e,i,n,a,r=new DataView(t.buffer,t.byteOffset,t.byteLength),s={configurationVersion:t[0],avcProfileIndication:t[1],profileCompatibility:t[2],avcLevelIndication:t[3],lengthSizeMinusOne:3&t[4],sps:[],pps:[]},o=31&t[5];for(n=6,a=0;a<o;a++)i=r.getUint16(n),n+=2,s.sps.push(new Uint8Array(t.subarray(n,n+i))),n+=i;for(e=t[n],n++,a=0;a<e;a++)i=r.getUint16(n),n+=2,s.pps.push(new Uint8Array(t.subarray(n,n+i))),n+=i;return s},btrt:function(t){var e=new DataView(t.buffer,t.byteOffset,t.byteLength);return{bufferSizeDB:e.getUint32(0),maxBitrate:e.getUint32(4),avgBitrate:e.getUint32(8)}},edts:function(t){return{boxes:$i(t)}},elst:function(t){var e,i=new DataView(t.buffer,t.byteOffset,t.byteLength),n={version:i.getUint8(0),flags:new Uint8Array(t.subarray(1,4)),edits:[]},a=i.getUint32(4);for(e=8;a;a--)0===n.version?(n.edits.push({segmentDuration:i.getUint32(e),mediaTime:i.getInt32(e+4),mediaRate:i.getUint16(e+8)+i.getUint16(e+10)/65536}),e+=12):(n.edits.push({segmentDuration:tn(t.subarray(e)),mediaTime:tn(t.subarray(e+8)),mediaRate:i.getUint16(e+16)+i.getUint16(e+18)/65536}),e+=20);return n},esds:function(t){return{version:t[0],flags:new Uint8Array(t.subarray(1,4)),esId:t[6]<<8|t[7],streamPriority:31&t[8],decoderConfig:{objectProfileIndication:t[11],streamType:t[12]>>>2&63,bufferSize:t[13]<<16|t[14]<<8|t[15],maxBitrate:t[16]<<24|t[17]<<16|t[18]<<8|t[19],avgBitrate:t[20]<<24|t[21]<<16|t[22]<<8|t[23],decoderConfigDescriptor:{tag:t[24],length:t[25],audioObjectType:t[26]>>>3&31,samplingFrequencyIndex:(7&t[26])<<1|t[27]>>>7&1,channelConfiguration:t[27]>>>3&15}}}},ftyp:function(t){for(var e=new DataView(t.buffer,t.byteOffset,t.byteLength),i={majorBrand:At(t.subarray(0,4)),minorVersion:e.getUint32(4),compatibleBrands:[]},n=8;n<t.byteLength;)i.compatibleBrands.push(At(t.subarray(n,n+4))),n+=4;return i},dinf:function(t){return{boxes:$i(t)}},dref:function(t){return{version:t[0],flags:new Uint8Array(t.subarray(1,4)),dataReferences:$i(t.subarray(8))}},hdlr:function(t){var e={version:new DataView(t.buffer,t.byteOffset,t.byteLength).getUint8(0),flags:new Uint8Array(t.subarray(1,4)),handlerType:At(t.subarray(8,12)),name:""},i=8;for(i=24;i<t.byteLength;i++){if(0===t[i]){i++;break}e.name+=String.fromCharCode(t[i])}return e.name=decodeURIComponent(escape(e.name)),e},mdat:function(t){return{byteLength:t.byteLength,nals:nn(t)}},mdhd:function(t){var e,i=new DataView(t.buffer,t.byteOffset,t.byteLength),n=4,a={version:i.getUint8(0),flags:new Uint8Array(t.subarray(1,4)),language:""};return 1===a.version?(n+=4,a.creationTime=en(i.getUint32(n)),n+=8,a.modificationTime=en(i.getUint32(n)),n+=4,a.timescale=i.getUint32(n),n+=8,a.duration=i.getUint32(n)):(a.creationTime=en(i.getUint32(n)),n+=4,a.modificationTime=en(i.getUint32(n)),n+=4,a.timescale=i.getUint32(n),n+=4,a.duration=i.getUint32(n)),n+=4,e=i.getUint16(n),a.language+=String.fromCharCode(96+(e>>10)),a.language+=String.fromCharCode(96+((992&e)>>5)),a.language+=String.fromCharCode(96+(31&e)),a},mdia:function(t){return{boxes:$i(t)}},mfhd:function(t){return{version:t[0],flags:new Uint8Array(t.subarray(1,4)),sequenceNumber:t[4]<<24|t[5]<<16|t[6]<<8|t[7]}},minf:function(t){return{boxes:$i(t)}},mp4a:function(t){var e=new DataView(t.buffer,t.byteOffset,t.byteLength),i={dataReferenceIndex:e.getUint16(6),channelcount:e.getUint16(16),samplesize:e.getUint16(18),samplerate:e.getUint16(24)+e.getUint16(26)/65536};return t.byteLength>28&&(i.streamDescriptor=$i(t.subarray(28))[0]),i},moof:function(t){return{boxes:$i(t)}},moov:function(t){return{boxes:$i(t)}},mvex:function(t){return{boxes:$i(t)}},mvhd:function(t){var e=new DataView(t.buffer,t.byteOffset,t.byteLength),i=4,n={version:e.getUint8(0),flags:new Uint8Array(t.subarray(1,4))};return 1===n.version?(i+=4,n.creationTime=en(e.getUint32(i)),i+=8,n.modificationTime=en(e.getUint32(i)),i+=4,n.timescale=e.getUint32(i),i+=8,n.duration=e.getUint32(i)):(n.creationTime=en(e.getUint32(i)),i+=4,n.modificationTime=en(e.getUint32(i)),i+=4,n.timescale=e.getUint32(i),i+=4,n.duration=e.getUint32(i)),i+=4,n.rate=e.getUint16(i)+e.getUint16(i+2)/16,i+=4,n.volume=e.getUint8(i)+e.getUint8(i+1)/8,i+=2,i+=2,i+=8,n.matrix=new Uint32Array(t.subarray(i,i+36)),i+=36,i+=24,n.nextTrackId=e.getUint32(i),n},pdin:function(t){var e=new DataView(t.buffer,t.byteOffset,t.byteLength);return{version:e.getUint8(0),flags:new Uint8Array(t.subarray(1,4)),rate:e.getUint32(4),initialDelay:e.getUint32(8)}},sdtp:function(t){var e,i={version:t[0],flags:new Uint8Array(t.subarray(1,4)),samples:[]};for(e=4;e<t.byteLength;e++)i.samples.push({dependsOn:(48&t[e])>>4,isDependedOn:(12&t[e])>>2,hasRedundancy:3&t[e]});return i},sidx:function(t){var e=new DataView(t.buffer,t.byteOffset,t.byteLength),i={version:t[0],flags:new Uint8Array(t.subarray(1,4)),references:[],referenceId:e.getUint32(4),timescale:e.getUint32(8)},n=12;0===i.version?(i.earliestPresentationTime=e.getUint32(n),i.firstOffset=e.getUint32(n+4),n+=8):(i.earliestPresentationTime=Qi(t.subarray(n)),i.firstOffset=Qi(t.subarray(n+8)),n+=16),n+=2;var a=e.getUint16(n);for(n+=2;a>0;n+=12,a--)i.references.push({referenceType:(128&t[n])>>>7,referencedSize:2147483647&e.getUint32(n),subsegmentDuration:e.getUint32(n+4),startsWithSap:!!(128&t[n+8]),sapType:(112&t[n+8])>>>4,sapDeltaTime:268435455&e.getUint32(n+8)});return i},smhd:function(t){return{version:t[0],flags:new Uint8Array(t.subarray(1,4)),balance:t[4]+t[5]/256}},stbl:function(t){return{boxes:$i(t)}},ctts:function(t){var e,i=new DataView(t.buffer,t.byteOffset,t.byteLength),n={version:i.getUint8(0),flags:new Uint8Array(t.subarray(1,4)),compositionOffsets:[]},a=i.getUint32(4);for(e=8;a;e+=8,a--)n.compositionOffsets.push({sampleCount:i.getUint32(e),sampleOffset:i[0===n.version?"getUint32":"getInt32"](e+4)});return n},stss:function(t){var e,i=new DataView(t.buffer,t.byteOffset,t.byteLength),n={version:i.getUint8(0),flags:new Uint8Array(t.subarray(1,4)),syncSamples:[]},a=i.getUint32(4);for(e=8;a;e+=4,a--)n.syncSamples.push(i.getUint32(e));return n},stco:function(t){var e,i=new DataView(t.buffer,t.byteOffset,t.byteLength),n={version:t[0],flags:new Uint8Array(t.subarray(1,4)),chunkOffsets:[]},a=i.getUint32(4);for(e=8;a;e+=4,a--)n.chunkOffsets.push(i.getUint32(e));return n},stsc:function(t){var e,i=new DataView(t.buffer,t.byteOffset,t.byteLength),n=i.getUint32(4),a={version:t[0],flags:new Uint8Array(t.subarray(1,4)),sampleToChunks:[]};for(e=8;n;e+=12,n--)a.sampleToChunks.push({firstChunk:i.getUint32(e),samplesPerChunk:i.getUint32(e+4),sampleDescriptionIndex:i.getUint32(e+8)});return a},stsd:function(t){return{version:t[0],flags:new Uint8Array(t.subarray(1,4)),sampleDescriptions:$i(t.subarray(8))}},stsz:function(t){var e,i=new DataView(t.buffer,t.byteOffset,t.byteLength),n={version:t[0],flags:new Uint8Array(t.subarray(1,4)),sampleSize:i.getUint32(4),entries:[]};for(e=12;e<t.byteLength;e+=4)n.entries.push(i.getUint32(e));return n},stts:function(t){var e,i=new DataView(t.buffer,t.byteOffset,t.byteLength),n={version:t[0],flags:new Uint8Array(t.subarray(1,4)),timeToSamples:[]},a=i.getUint32(4);for(e=8;a;e+=8,a--)n.timeToSamples.push({sampleCount:i.getUint32(e),sampleDelta:i.getUint32(e+4)});return n},styp:function(t){return an.ftyp(t)},tfdt:zt,tfhd:Mt,tkhd:function(t){var e=new DataView(t.buffer,t.byteOffset,t.byteLength),i=4,n={version:e.getUint8(0),flags:new Uint8Array(t.subarray(1,4))};return 1===n.version?(i+=4,n.creationTime=en(e.getUint32(i)),i+=8,n.modificationTime=en(e.getUint32(i)),i+=4,n.trackId=e.getUint32(i),i+=4,i+=8,n.duration=e.getUint32(i)):(n.creationTime=en(e.getUint32(i)),i+=4,n.modificationTime=en(e.getUint32(i)),i+=4,n.trackId=e.getUint32(i),i+=4,i+=4,n.duration=e.getUint32(i)),i+=4,i+=8,n.layer=e.getUint16(i),i+=2,n.alternateGroup=e.getUint16(i),i+=2,n.volume=e.getUint8(i)+e.getUint8(i+1)/8,i+=2,i+=2,n.matrix=new Uint32Array(t.subarray(i,i+36)),i+=36,n.width=e.getUint16(i)+e.getUint16(i+2)/65536,i+=4,n.height=e.getUint16(i)+e.getUint16(i+2)/65536,n},traf:function(t){return{boxes:$i(t)}},trak:function(t){return{boxes:$i(t)}},trex:function(t){var e=new DataView(t.buffer,t.byteOffset,t.byteLength);return{version:t[0],flags:new Uint8Array(t.subarray(1,4)),trackId:e.getUint32(4),defaultSampleDescriptionIndex:e.getUint32(8),defaultSampleDuration:e.getUint32(12),defaultSampleSize:e.getUint32(16),sampleDependsOn:3&t[20],sampleIsDependedOn:(192&t[21])>>6,sampleHasRedundancy:(48&t[21])>>4,samplePaddingValue:(14&t[21])>>1,sampleIsDifferenceSample:!!(1&t[21]),sampleDegradationPriority:e.getUint16(22)}},trun:Bt,"url ":function(t){return{version:t[0],flags:new Uint8Array(t.subarray(1,4))}},vmhd:function(t){var e=new DataView(t.buffer,t.byteOffset,t.byteLength);return{version:t[0],flags:new Uint8Array(t.subarray(1,4)),graphicsmode:e.getUint16(4),opcolor:new Uint16Array([e.getUint16(6),e.getUint16(8),e.getUint16(10)])}}},rn={inspect:$i=function(t){for(var e,i,n,a,r,s=0,o=[],d=new ArrayBuffer(t.length),h=new Uint8Array(d),p=0;p<t.length;++p)h[p]=t[p];for(e=new DataView(d);s<t.byteLength;)i=e.getUint32(s),n=At(t.subarray(s+4,s+8)),a=i>1?s+i:t.byteLength,(r=(an[n]||function(t){return{data:t}})(t.subarray(s+8,a))).size=i,r.type=n,o.push(r),s=a;return o},textify:Zi=function(t,e){var i;return e=e||0,i=new Array(2*e+1).join(" "),t.map((function(t,n){return i+t.type+"\n"+Object.keys(t).filter((function(t){return"type"!==t&&"boxes"!==t})).map((function(e){var n=i+"  "+e+": ",a=t[e];if(a instanceof Uint8Array||a instanceof Uint32Array){var r=Array.prototype.slice.call(new Uint8Array(a.buffer,a.byteOffset,a.byteLength)).map((function(t){return" "+("00"+t.toString(16)).slice(-2)})).join("").match(/.{1,24}/g);return r?1===r.length?n+"<"+r.join("").slice(1)+">":n+"<\n"+r.map((function(t){return i+"  "+t})).join("\n")+"\n"+i+"  >":n+"<>"}return n+JSON.stringify(a,null,2).split("\n").map((function(t,e){return 0===e?t:i+"  "+t})).join("\n")})).join("\n")+(t.boxes?"\n"+Zi(t.boxes,e+1):"")})).join("\n")},parseType:At,findBox:Dt,parseTraf:an.traf,parseTfdt:an.tfdt,parseHdlr:an.hdlr,parseTfhd:an.tfhd,parseTrun:an.trun,parseSidx:an.sidx},sn={8:"audio",9:"video",18:"metadata"},on=function(t){for(var e,i=[];t.byteLength>0;)e=0,i.push("0x"+("00"+t[e++].toString(16)).slice(-2).toUpperCase()),t=t.subarray(1);return i.join(" ")},dn=function(t,e){var i=t[0]&parseInt("00001111",2);return(e=e||{}).frameType=["Unknown","Keyframe (for AVC, a seekable frame)","Inter frame (for AVC, a nonseekable frame)","Disposable inter frame (H.263 only)","Generated keyframe (reserved for server use only)","Video info/command frame"][(t[0]&parseInt("11110000",2))>>>4],e.codecID=i,7===i?function(t,e){var i=t[1]&parseInt("01111111",2)<<16|t[2]<<8|t[3];return(e=e||{}).avcPacketType=["AVC Sequence Header","AVC NALU","AVC End-of-Sequence"][t[0]],e.CompositionTime=t[1]&parseInt("10000000",2)?-i:i,1===t[0]?e.nalUnitTypeRaw=on(t.subarray(4,100)):e.data=on(t.subarray(4)),e}(t.subarray(1),e):e},hn=function(t,e){var i=(t[0]&parseInt("11110000",2))>>>4;return(e=e||{}).soundFormat=["Linear PCM, platform endian","ADPCM","MP3","Linear PCM, little endian","Nellymoser 16-kHz mono","Nellymoser 8-kHz mono","Nellymoser","G.711 A-law logarithmic PCM","G.711 mu-law logarithmic PCM","reserved","AAC","Speex","MP3 8-Khz","Device-specific sound"][i],e.soundRate=["5.5-kHz","11-kHz","22-kHz","44-kHz"][(t[0]&parseInt("00001100",2))>>>2],e.soundSize=(t[0]&parseInt("00000010",2))>>>1?"16-bit":"8-bit",e.soundType=t[0]&parseInt("00000001",2)?"Stereo":"Mono",10===i?function(t,e){return(e=e||{}).aacPacketType=["AAC Sequence Header","AAC Raw"][t[0]],e.data=on(t.subarray(1)),e}(t.subarray(1),e):e},pn=function(t){var e=function(t){return{tagType:sn[t[0]],dataSize:t[1]<<16|t[2]<<8|t[3],timestamp:t[7]<<24|t[4]<<16|t[5]<<8|t[6],streamID:t[8]<<16|t[9]<<8|t[10]}}(t);switch(t[0]){case 8:hn(t.subarray(11),e);break;case 9:dn(t.subarray(11),e)}return e},un={inspectTag:pn,inspect:function(t){var e,i,n=9,a=[];for(n+=4;n<t.byteLength;)e=t[n+1]<<16,e|=t[n+2]<<8,e|=t[n+3],e+=11,i=t.subarray(n,n+e),a.push(pn(i)),n+=e+4;return a},textify:function(t){return JSON.stringify(t,null,2)}},ln=function(t){var e=31&t[1];return e<<=8,e|=t[2]},cn=function(t){return!!(64&t[1])},fn=function(t){var e=0;return(48&t[3])>>>4>1&&(e+=t[4]+1),e},gn=function(t){switch(t){case 5:return"slice_layer_without_partitioning_rbsp_idr";case 6:return"sei_rbsp";case 7:return"seq_parameter_set_rbsp";case 8:return"pic_parameter_set_rbsp";case 9:return"access_unit_delimiter_rbsp";default:return null}},mn={parseType:function(t,e){var i=ln(t);return 0===i?"pat":i===e?"pmt":e?"pes":null},parsePat:function(t){var e=cn(t),i=4+fn(t);return e&&(i+=t[i]+1),(31&t[i+10])<<8|t[i+11]},parsePmt:function(t){var e={},i=cn(t),n=4+fn(t);if(i&&(n+=t[n]+1),1&t[n+5]){var a;a=3+((15&t[n+1])<<8|t[n+2])-4;for(var r=12+((15&t[n+10])<<8|t[n+11]);r<a;){var s=n+r;e[(31&t[s+1])<<8|t[s+2]]=t[s],r+=5+((15&t[s+3])<<8|t[s+4])}return e}},parsePayloadUnitStartIndicator:cn,parsePesType:function(t,e){switch(e[ln(t)]){case Ne.H264_STREAM_TYPE:return"video";case Ne.ADTS_STREAM_TYPE:return"audio";case Ne.METADATA_STREAM_TYPE:return"timed-metadata";default:return null}},parsePesTime:function(t){if(!cn(t))return null;var e=4+fn(t);if(e>=t.byteLength)return null;var i,n=null;return 192&(i=t[e+7])&&((n={}).pts=(14&t[e+9])<<27|(255&t[e+10])<<20|(254&t[e+11])<<12|(255&t[e+12])<<5|(254&t[e+13])>>>3,n.pts*=4,n.pts+=(6&t[e+13])>>>1,n.dts=n.pts,64&i&&(n.dts=(14&t[e+14])<<27|(255&t[e+15])<<20|(254&t[e+16])<<12|(255&t[e+17])<<5|(254&t[e+18])>>>3,n.dts*=4,n.dts+=(6&t[e+18])>>>1)),n},videoPacketContainsKeyFrame:function(t){for(var e=4+fn(t),i=t.subarray(e),n=0,a=0,r=!1;a<i.byteLength-3;a++)if(1===i[a+2]){n=a+5;break}for(;n<i.byteLength;)switch(i[n]){case 0:if(0!==i[n-1]){n+=2;break}if(0!==i[n-2]){n++;break}a+3!==n-2&&"slice_layer_without_partitioning_rbsp_idr"===gn(31&i[a+3])&&(r=!0);do{n++}while(1!==i[n]&&n<i.length);a=n-2,n+=3;break;case 1:if(0!==i[n-1]||0!==i[n-2]){n+=3;break}"slice_layer_without_partitioning_rbsp_idr"===gn(31&i[a+3])&&(r=!0),a=n-2,n+=3;break;default:n+=3}return i=i.subarray(a),n-=a,a=0,i&&i.byteLength>3&&"slice_layer_without_partitioning_rbsp_idr"===gn(31&i[a+3])&&(r=!0),r}},yn=je,bn={};bn.ts=mn,bn.aac=ri;var vn=f,Sn=188,wn=71,Tn=function(t,e,i){for(var n,a,r,s,o=0,d=Sn,h=!1;d<=t.byteLength;)if(t[o]!==wn||t[d]!==wn&&d!==t.byteLength)o++,d++;else{switch(n=t.subarray(o,d),bn.ts.parseType(n,e.pid)){case"pes":a=bn.ts.parsePesType(n,e.table),r=bn.ts.parsePayloadUnitStartIndicator(n),"audio"===a&&r&&(s=bn.ts.parsePesTime(n))&&(s.type="audio",i.audio.push(s),h=!0)}if(h)break;o+=Sn,d+=Sn}for(o=(d=t.byteLength)-Sn,h=!1;o>=0;)if(t[o]!==wn||t[d]!==wn&&d!==t.byteLength)o--,d--;else{switch(n=t.subarray(o,d),bn.ts.parseType(n,e.pid)){case"pes":a=bn.ts.parsePesType(n,e.table),r=bn.ts.parsePayloadUnitStartIndicator(n),"audio"===a&&r&&(s=bn.ts.parsePesTime(n))&&(s.type="audio",i.audio.push(s),h=!0)}if(h)break;o-=Sn,d-=Sn}},_n=function(t,e,i){for(var n,a,r,s,o,d,h,p=0,u=Sn,l=!1,c={data:[],size:0};u<t.byteLength;)if(t[p]!==wn||t[u]!==wn)p++,u++;else{switch(n=t.subarray(p,u),bn.ts.parseType(n,e.pid)){case"pes":if(a=bn.ts.parsePesType(n,e.table),r=bn.ts.parsePayloadUnitStartIndicator(n),"video"===a&&(r&&!l&&(s=bn.ts.parsePesTime(n))&&(s.type="video",i.video.push(s),l=!0),!i.firstKeyFrame)){if(r&&0!==c.size){for(o=new Uint8Array(c.size),d=0;c.data.length;)h=c.data.shift(),o.set(h,d),d+=h.byteLength;if(bn.ts.videoPacketContainsKeyFrame(o)){var f=bn.ts.parsePesTime(o);f?(i.firstKeyFrame=f,i.firstKeyFrame.type="video"):console.warn("Failed to extract PTS/DTS from PES at first keyframe. This could be an unusual TS segment, or else mux.js did not parse your TS segment correctly. If you know your TS segments do contain PTS/DTS on keyframes please file a bug report! You can try ffprobe to double check for yourself.")}c.size=0}c.data.push(n),c.size+=n.byteLength}}if(l&&i.firstKeyFrame)break;p+=Sn,u+=Sn}for(p=(u=t.byteLength)-Sn,l=!1;p>=0;)if(t[p]!==wn||t[u]!==wn)p--,u--;else{switch(n=t.subarray(p,u),bn.ts.parseType(n,e.pid)){case"pes":a=bn.ts.parsePesType(n,e.table),r=bn.ts.parsePayloadUnitStartIndicator(n),"video"===a&&r&&(s=bn.ts.parsePesTime(n))&&(s.type="video",i.video.push(s),l=!0)}if(l)break;p-=Sn,u-=Sn}},kn=function(t){var e={pid:null,table:null},i={};for(var n in function(t,e){for(var i,n=0,a=Sn;a<t.byteLength;)if(t[n]!==wn||t[a]!==wn)n++,a++;else{switch(i=t.subarray(n,a),bn.ts.parseType(i,e.pid)){case"pat":e.pid=bn.ts.parsePat(i);break;case"pmt":var r=bn.ts.parsePmt(i);e.table=e.table||{},Object.keys(r).forEach((function(t){e.table[t]=r[t]}))}n+=Sn,a+=Sn}}(t,e),e.table){if(e.table.hasOwnProperty(n))switch(e.table[n]){case Ne.H264_STREAM_TYPE:i.video=[],_n(t,e,i),0===i.video.length&&delete i.video;break;case Ne.ADTS_STREAM_TYPE:i.audio=[],Tn(t,e,i),0===i.audio.length&&delete i.audio}}return i},Un={inspect:function(t,e){var i;return(i=bn.aac.isLikelyAacData(t)?function(t){for(var e,i=!1,n=0,a=null,r=null,s=0,o=0;t.length-o>=3;){switch(bn.aac.parseType(t,o)){case"timed-metadata":if(t.length-o<10){i=!0;break}if((s=bn.aac.parseId3TagSize(t,o))>t.length){i=!0;break}null===r&&(e=t.subarray(o,o+s),r=bn.aac.parseAacTimestamp(e)),o+=s;break;case"audio":if(t.length-o<7){i=!0;break}if((s=bn.aac.parseAdtsSize(t,o))>t.length){i=!0;break}null===a&&(e=t.subarray(o,o+s),a=bn.aac.parseSampleRate(e)),n++,o+=s;break;default:o++}if(i)return null}if(null===a||null===r)return null;var d=vn/a;return{audio:[{type:"audio",dts:r,pts:r},{type:"audio",dts:r+1024*n*d,pts:r+1024*n*d}]}}(t):kn(t))&&(i.audio||i.video)?(function(t,e){if(t.audio&&t.audio.length){var i=e;(void 0===i||isNaN(i))&&(i=t.audio[0].dts),t.audio.forEach((function(t){t.dts=yn(t.dts,i),t.pts=yn(t.pts,i),t.dtsTime=t.dts/vn,t.ptsTime=t.pts/vn}))}if(t.video&&t.video.length){var n=e;if((void 0===n||isNaN(n))&&(n=t.video[0].dts),t.video.forEach((function(t){t.dts=yn(t.dts,n),t.pts=yn(t.pts,n),t.dtsTime=t.dts/vn,t.ptsTime=t.pts/vn})),t.firstKeyFrame){var a=t.firstKeyFrame;a.dts=yn(a.dts,n),a.pts=yn(a.pts,n),a.dtsTime=a.dts/vn,a.ptsTime=a.pts/vn}}}(i,e),i):null},parseAudioPes_:Tn},An={codecs:ct,mp4:Ai,flv:Fi,mp2t:zi,partial:Ji};return An.mp4.tools=rn,An.flv.tools=un,An.mp2t.tools=Un,An}));
      })(mod, mod.exports, function (id) { return id === 'global/window' ? window : {}; }, void 0);
      MUX = mod.exports && mod.exports.mp4 ? mod.exports : null;
    } catch (e) {
      MUX = null;
      log('mux.js 载入失败', e);
    }
    return MUX;
  }

  // TS → fMP4：Transmuxer 按 PES 时间戳重排，remux 让音视频交织进同一段；逐片 push 以便立刻丢掉输入。
  function createTsSink() {
    var mux = getMux();
    if (!mux || typeof mux.mp4.Transmuxer !== 'function') return null;
    var t = new mux.mp4.Transmuxer({ remux: true });
    var init = null;
    var parts = [];
    var failed = null;
    t.on('data', function (seg) {
      try {
        if (!init && seg.initSegment && seg.initSegment.byteLength) init = seg.initSegment;
        if (seg.data && seg.data.byteLength) parts.push(seg.data);
      } catch (e) { failed = e; }
    });
    return {
      push: function (u8) {
        if (!u8 || !u8.length) return;
        try { t.push(u8); } catch (e) { failed = e; }
      },
      finish: function () {
        try { t.flush(); } catch (e) { failed = e; }
        if (failed || !init || !parts.length) return null;
        return [init].concat(parts);
      }
    };
  }

  // 有些站点的 .ts 其实是裸 AAC 或别的容器，先看同步字节再决定要不要封装。
  function looksLikeTs(u8) {
    if (!u8 || u8.length < 188) return false;
    for (var i = 0; i + 188 <= u8.length && i < 188 * 4; i += 188) {
      if (u8[i] !== 0x47) return false;
    }
    return true;
  }

  // 不少 CDN 每片分片都从同一个 PTS 起算，直接交给 mux.js 会算出几十小时。
  // 这里按播放列表里的时长累加，把每片的 PES 时间戳搬到它该在的位置。
  var TS_TICKS = 90000;
  var TS_WRAP = 8589934592;

  function tsPts(b, i) {
    return ((b[i] >> 1) & 0x07) * 1073741824 + (b[i + 1] & 0xff) * 4194304 +
      ((b[i + 2] >> 1) & 0x7f) * 32768 + (b[i + 3] & 0xff) * 128 + ((b[i + 4] & 0xfe) >> 1);
  }

  function tsWritePts(b, i, v) {
    v = ((v % TS_WRAP) + TS_WRAP) % TS_WRAP;
    b[i] = (b[i] & 0xf0) | ((((v / 1073741824) | 0) & 0x07) << 1) | 1;
    b[i + 1] = (v >> 22) & 0xff;
    b[i + 2] = ((((v >> 15) & 0x7f) << 1) | 1) & 0xff;
    b[i + 3] = (v >> 7) & 0xff;
    b[i + 4] = (((v & 0x7f) << 1) | 1) & 0xff;
  }

  function eachTsPes(u8, cb) {
    for (var p = 0; p + 188 <= u8.length; p += 188) {
      if (u8[p] !== 0x47) continue;
      if (!(u8[p + 1] & 0x40)) continue;
      var afc = (u8[p + 3] >> 4) & 3;
      var body = p + 4;
      if (afc & 2) body += 1 + u8[body];
      if (body + 9 > p + 188) continue;
      if (u8[body] !== 0 || u8[body + 1] !== 0 || u8[body + 2] !== 1) continue;
      var sid = u8[body + 3];
      if (sid < 0xc0 || sid > 0xef) continue;
      var flags = (u8[body + 7] >> 6) & 3;
      if (flags === 2) cb(body + 9);
      else if (flags === 3) { cb(body + 9); cb(body + 14); }
    }
  }

  function tsFirstPts(u8) {
    var found = -1;
    eachTsPes(u8, function (at) {
      if (found < 0) found = tsPts(u8, at);
    });
    return found;
  }

  function tsShift(u8, delta) {
    var out = new Uint8Array(u8.length);
    out.set(u8);
    if (!delta) return out;
    eachTsPes(out, function (at) {
      tsWritePts(out, at, tsPts(out, at) + delta);
    });
    return out;
  }

  // 按 EXTINF 累加出每片应有的起点（90kHz 刻度），缺时长的分片沿用前一片。
  function rebasePlan(segments) {
    var plan = [];
    var acc = 0;
    var fallback = 2;
    for (var i = 0; i < segments.length; i++) {
      var d = Number(segments[i] && segments[i].duration) || 0;
      if (d > 0) fallback = d;
      plan.push({ start: acc, duration: d > 0 ? d : fallback });
      acc += plan[plan.length - 1].duration;
    }
    return plan;
  }

  var DEFAULTS = {
    enabled: true,
    captureM3u8: true,
    captureMp4: true,
    autoResolve: true,
    minDuration: 15,
    maxQueue: 300,
    maxMergeMB: 400,
    saveSubs: true,
    showBubble: true,
    forceTop: true,
    panelPos: 'bottom',
    theme: 'auto',
    gopeedEnabled: false,
    gopeedUrl: 'http://127.0.0.1:9999',
    gopeedToken: ''
  };

  function log() {
    if (!DEBUG || typeof console === 'undefined') return;
    var args = Array.prototype.slice.call(arguments);
    args.unshift('[MMS]');
    console.log.apply(console, args);
  }

  // 队列必须跟着脚本走，不能跟着某个网页的 localStorage 走：
  // 页面存储会随「清站点数据、换个源、任务页换地址」一起消失，用户看到的就是「下了但任务页说没有」。
  // 扩展里能拿到 chrome.storage.local 就优先用它（跨源同一份），拿不到才退回页面存储。
  var EXT = (function () {
    try {
      if (typeof chrome === 'object' && chrome && chrome.storage && chrome.storage.local) return chrome.storage.local;
    } catch (e) {}
    return null;
  })();
  var extCache = {};

  var GM = {
    ext: !!EXT,
    get: function (key, fallback) {
      if (EXT) return Object.prototype.hasOwnProperty.call(extCache, key) ? extCache[key] : fallback;
      try {
        if (typeof GM_getValue === 'function') {
          var v = GM_getValue(key);
          return v === undefined ? fallback : v;
        }
        var raw = window.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) {
        return fallback;
      }
    },
    set: function (key, value) {
      if (EXT) {
        var clone;
        try {
          // 存的是快照：扩展存储里是深拷贝，内存里那份之后还会继续改（进度、want 位），
          // 直接塞同一个数组会让本地的读回看到「存储里其实没有」的新值。
          clone = JSON.parse(JSON.stringify(value));
        } catch (e) {
          clone = value;
        }
        extCache[key] = clone;
        try {
          var patch = {};
          patch[key] = clone;
          var p = EXT.set(patch);
          if (p && p.catch) p.catch(function (err) { log('ext save failed', err); });
        } catch (e) { log('ext save failed', e); }
        return;
      }
      try {
        if (typeof GM_setValue === 'function') {
          GM_setValue(key, value);
          return;
        }
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch (e) {
        log('save failed', e);
      }
    },
    onValueChange: function (key, fn) {
      try {
        if (typeof GM_addValueChangeListener === 'function') {
          GM_addValueChangeListener(key, function (name, oldValue, newValue, remote) {
            fn(newValue, remote);
          });
        }
      } catch (e) {}
    },
    watchable: typeof GM_addValueChangeListener === 'function' || !!EXT,
    // 存储后端的异步预热：扩展存储要先读进内存，其他初始化（读队列、读设置）必须排在它后面。
    ready: EXT ? new Promise(function (resolve) {
      try {
        var p = EXT.get(null);
        if (!p || !p.then) { resolve(false); return; }
        p.then(function (all) {
          extCache = all || {};
          resolve(true);
        }, function () { resolve(false); });
      } catch (e) { resolve(false); }
      // 兜底：扩展存储迟迟不回就按「没读到」，界面先起来，别让整份脚本卡在等待上。
      setTimeout(function () { resolve(false); }, 3000);
    }) : Promise.resolve(true),
    fromStorage: function (changes) {
      var keys = Object.keys(changes || {});
      for (var i = 0; i < keys.length; i++) extCache[keys[i]] = changes[keys[i]].newValue;
    },
    menu: function (label, fn) {
      try {
        if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand(label, fn);
      } catch (e) {}
    }
  };

  function loadSettings() {
    var stored = GM.get(K_SETTINGS, null);
    var out = {};
    var k;
    for (k in DEFAULTS) {
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) out[k] = DEFAULTS[k];
    }
    if (stored && typeof stored === 'object') {
      for (k in out) {
        if (Object.prototype.hasOwnProperty.call(out, k) && Object.prototype.hasOwnProperty.call(stored, k)) {
          out[k] = stored[k];
        }
      }
    }
    return out;
  }

  function loadQueue() {
    var raw = GM.get(K_QUEUE, []);
    if (!Array.isArray(raw)) return [];
    var dead = loadGone();
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      if (!raw[i] || typeof raw[i].url !== 'string') continue;
      if (isHlsInitSegment(raw[i].url)) continue;
      if (raw[i].id && dead[raw[i].id]) continue;
      out.push(normalizeItem(raw[i]));
    }
    return out;
  }

  function loadGone() {
    var raw = GM.get(K_TOMB, {});
    var out = {};
    var now = Date.now();
    var k;
    if (!raw || typeof raw !== 'object') return out;
    for (k in raw) {
      if (!Object.prototype.hasOwnProperty.call(raw, k)) continue;
      if (now - Number(raw[k] || 0) > GONE_TTL) continue;
      out[k] = 1;
    }
    return out;
  }

  // 记下要删的 id 并立刻落盘：只放在内存里，刷新或别的标签页覆盖就失效了。
  function buryIds(ids) {
    var now = Date.now();
    for (var i = 0; i < ids.length; i++) goneIds[ids[i]] = now;
    var dead = loadGone();
    var raw = GM.get(K_TOMB, {});
    var out = {};
    var k;
    if (raw && typeof raw === 'object') {
      for (k in raw) {
        if (!Object.prototype.hasOwnProperty.call(raw, k)) continue;
        if (now - Number(raw[k] || 0) <= GONE_TTL) out[k] = raw[k];
      }
    }
    for (k in dead) {
      if (Object.prototype.hasOwnProperty.call(dead, k)) out[k] = Number(raw && raw[k]) || now;
    }
    for (var j = 0; j < ids.length; j++) out[ids[j]] = now;
    GM.set(K_TOMB, out);
  }

  function normalizeItem(it) {
    it.id = it.id || uid();
    it.kind = it.kind === 'hls' ? 'hls' : 'file';
    it.pageUrl = typeof it.pageUrl === 'string' ? it.pageUrl : '';
    it.pageKey = it.pageKey || pageKeyOf(it.pageUrl);
    it.groupKey = it.groupKey || groupKeyOf(it.url);
    it.title = typeof it.title === 'string' ? it.title : '';
    it.host = it.host || hostOf(it.url);
    it.name = it.name || guessBaseName(it.url, it.title);
    // 老版本存下来的站点名、作者名、播放器说明都不算名字，换成按域名+时间的标签，免得整列都叫同一个。
    if (badName(it.name)) {
      it.name = fallbackLabel(it.kind, it.url, it.pageUrl);
      it.nameFallback = 1;
    }
    it.nameFallback = it.nameFallback ? 1 : 0;
    it.nameWeak = it.nameWeak ? 1 : 0;
    it.properTitle = typeof it.properTitle === 'string' ? it.properTitle : '';
    it.tweetUrl = typeof it.tweetUrl === 'string' ? it.tweetUrl : '';
    it.titleTried = it.titleTried ? 1 : 0;
    it.titleAt = Number(it.titleAt) || 0;
    it.titleFails = Number(it.titleFails) || 0;
    it.titleError = typeof it.titleError === 'string' ? it.titleError : '';
    it.titleNext = Number(it.titleNext) || 0;
    // 'text' = 正文，'author' = 只能拿到作者名（年龄限制内容挡住了正文）。作者名可以被正文顶掉。
    it.titleKind = it.titleKind === 'author' ? 'author' : (it.titleKind === 'text' ? 'text' : (it.titleKind === 'page' ? 'page' : ''));
    // 早先的版本把标题判掉后忘了把「弱名字」标回来，这些条目从此再也不会被重命名，
    // 永远停在「video.twimg.com 视频流 06-43」。占位名 + 没有真标题就是弱名字。
    if (!it.properTitle && it.nameFallback) it.nameWeak = 1;
    if (it.properTitle && usableContext(it.properTitle) !== safeFileName(it.properTitle)) {
      // 旧版本把作者名、播放器说明当标题存了下来；判掉之后名字也要一起退回占位标签。
      if (it.name === safeFileName(it.properTitle)) {
        it.name = fallbackLabel(it.kind, it.url, it.pageUrl);
        it.nameFallback = 1;
      }
      // 名字判掉之后必须重新变回「弱名字」，否则 retitleWeak 再也不会碰它，
      // 条目就永远停在「video.twimg.com 视频流 06-43」。
      it.nameWeak = 1;
      it.properTitle = '';
    }
    it.variants = Array.isArray(it.variants) ? it.variants : [];
    it.audios = Array.isArray(it.audios) ? it.audios : [];
    it.subs = Array.isArray(it.subs) ? it.subs : [];
    it.audioSep = !!it.audioSep;
    it.audioUrl = typeof it.audioUrl === 'string' ? it.audioUrl : '';
    it.covered = Array.isArray(it.covered) ? it.covered : [];
    it.encrypted = !!it.encrypted;
    it.duration = Number(it.duration) || 0;
    it.segments = Number(it.segments) || 0;
    it.tries = Number(it.tries) || 0;
    it.status = it.status || 'pending';
    // 上次页面在解析途中被关掉，状态会停在 resolving；重载时退回 pending 才能接着解析。
    if (it.status === 'resolving') it.status = 'pending';
    it.error = typeof it.error === 'string' ? it.error : '';
    it.sent = !!it.sent;
    it.picked = Number(it.picked) || 0;
    it.savedName = typeof it.savedName === 'string' ? it.savedName : '';
    it.savedAt = Number(it.savedAt) || 0;
    it.want = it.want ? 1 : 0;
    it.needDuration = it.needDuration ? 1 : 0;
    it.dlDid = Number(it.dlDid) || 0;
    // 进度只在内存里推进；刷新后重置，避免卡在「下载中」。
    it.dl = null;
    it.ts = Number(it.ts) || Date.now();
    return it;
  }

  function uid() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hostOf(url) {
    try { return new URL(url).host; } catch (e) { return ''; }
  }

  function pageKeyOf(url) {
    try {
      var target = url || (IS_BROWSER ? location.href : '');
      var u = new URL(target);
      return u.origin + u.pathname;
    } catch (e) {
      return '';
    }
  }

  function resolveUrl(uri, base) {
    try {
      return new URL(uri, base || (IS_BROWSER ? location.href : undefined)).href;
    } catch (e) {
      return uri;
    }
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function durationText(sec) {
    var total = Math.max(0, Math.round(Number(sec) || 0));
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    if (h > 0) return h + ':' + pad2(m) + ':' + pad2(s);
    return m + ':' + pad2(s);
  }

  function resolveUrlSafe(uri, base) {
    try { return new URL(uri, base).href; } catch (e) { return uri; }
  }

  // X 的视频由「一条 master（只有画面）+ 若干纯音频轨」组成，音频轨会被单独嗅探到；
  // 它们不是用户想下载的东西，混进队列只会让一页冒出 14 条。只在 twimg 上按路径判。
  function isTwimgAudioOnly(url) {
    var u;
    try { u = new URL(url); } catch (e) { return false; }
    if (!/(^|\.)twimg\.com$/i.test(u.hostname)) return false;
    return /\/pl\/mp4a\//i.test(u.pathname) || /\/aud\//i.test(u.pathname);
  }

  // X 的 fMP4 播放列表里 #EXT-X-MAP 指向 .../vid/avc1/0/0/<res>/<hash>.mp4，
  // 那是初始化段（800 来字节，只有 ftyp+moov），不是能播放的文件；单独下载出来是坏文件。
  function isHlsInitSegment(url) {
    var u;
    try { u = new URL(url); } catch (e) { return false; }
    if (!/(^|\.)twimg\.com$/i.test(u.hostname)) return false;
    return /\/amplify_video\/\d+\/vid\/[^/]+\/\d+\/\d+\//i.test(u.pathname) && /\.mp4$/i.test(u.pathname);
  }

  // 同一条推文的画面、音频、不同档位共用一个 id；命名和时长靠它对齐。
  // tweet_video 的 GIF 文件名与它的封面图同名，也按它分组，否则一条推文里十几个 GIF
  // 会全部叫同一个推文正文，分不出哪个是哪个。
  // 沉浸式视频页（/status/<id>/mediaViewer）里一条推文都没渲染，正文和作者都拿不到，
  // 只剩播放器；但每个播放器的容器上带着这条推文的 permalink。把 media id 对到它，
  // 之后再用 permalink 的 og:description 取正文。
  function tweetUrlForMedia(mediaId) {
    if (!IS_BROWSER || !mediaId) return '';
    var id = String(mediaId);
    try {
      var vids = document.querySelectorAll('video');
      for (var i = 0; i < vids.length; i++) {
        var v = vids[i];
        var blob = (v.getAttribute('poster') || '') + ' ' + (v.currentSrc || v.src || '');
        if (blob.indexOf(id) < 0) continue;
        var holder = v.closest('[data-immersive-translate-ai-subtitle-url]');
        var link = holder ? holder.getAttribute('data-immersive-translate-ai-subtitle-url') : '';
        if (!link) {
          link = v.getAttribute('data-immersive-translate-ai-subtitle-url') || '';
        }
        if (/^https?:\/\//.test(link)) return link;
        var cell = v.closest('[data-testid^="cellInnerDiv-tweet-"]');
        var cid = cell ? String(cell.getAttribute('data-testid')).replace('cellInnerDiv-tweet-', '') : '';
        if (/^\d{6,}$/.test(cid)) return 'https://x.com/i/status/' + cid;
      }
    } catch (e) {}
    return '';
  }

  // 沉浸式视频页（/status/<id>/mediaViewer）本身就是那一篇帖子的播放视图，页面地址里
  // 带着它的 id。视频已经滚出 DOM 时从这里退回，比永远叫「video.twimg.com 视频流」有用。
  function videoCount() {
    if (!IS_BROWSER) return 0;
    try { return document.querySelectorAll('video').length; } catch (e) { return 0; }
  }

  function tweetUrlFromPageUrl(url) {
    var s = String(url || '');
    if (!/\/mediaviewer\/?([?#]|$)/i.test(s)) return '';
    var m = s.match(/\/status\/(\d{6,})/);
    return m ? 'https://x.com/i/status/' + m[1] : '';
  }

  function tweetUserOf(tweetUrl) {
    var m = String(tweetUrl || '').match(/^https?:\/\/[^/]+\/([A-Za-z0-9_]{1,24})\/status\//);
    if (!m) return '';
    if (/^i$/i.test(m[1])) return '';
    return m[1];
  }

  function groupKeyOf(url) {
    var s = String(url || '');
    var m = s.match(/\/amplify_video\/(\d{6,})\//);
    if (m) return 'tw-' + m[1];
    var g = s.match(/\/tweet_video(?:_thumb)?\/([A-Za-z0-9_-]{8,})\.(?:mp4|jpg)/);
    return g ? 'twv-' + g[1] : '';
  }

  function classifyUrl(raw, base) {
    if (!raw || typeof raw !== 'string') return null;
    if (/^(blob|data|mediastream|about):/i.test(raw)) return null;
    var url;
    try {
      url = new URL(raw, base || (IS_BROWSER ? location.href : undefined)).href;
    } catch (e) {
      return null;
    }
    if (!/^https?:/i.test(url)) return null;
    if (isTwimgAudioOnly(url)) return null;
    if (isHlsInitSegment(url)) return null;
    var clean = url.split('#')[0];
    if (/\.(ts|m4s|key|aac|vtt|srt|jpg|jpeg|png|gif|webp|css|js|woff2?)(\?|$)/i.test(clean)) return null;
    if (/\.m3u8(\?|$)/i.test(clean)) return { url: url, kind: 'hls' };
    if (/\.(mp4|m4v|mov|webm)(\?|$)/i.test(clean)) return { url: url, kind: 'file' };
    return null;
  }

  function parseAttrs(text) {
    var out = {};
    var re = /([A-Za-z0-9-]+)=("[^"]*"|[^,]*)/g;
    var m;
    while ((m = re.exec(text))) {
      var v = m[2].trim();
      if (v.charAt(0) === '"') v = v.slice(1, -1);
      out[m[1].toUpperCase()] = v;
    }
    return out;
  }

  function parseM3U8(text, baseUrl) {
    var result = { type: 'unknown', variants: [], duration: 0, segments: 0, encrypted: false };
    if (!text || typeof text !== 'string') return result;
    var lines = text.split(/\r?\n/);
    var first = '';
    var i0;
    for (i0 = 0; i0 < lines.length; i0++) {
      if (lines[i0].trim()) { first = lines[i0].trim(); break; }
    }
    if (!/^#EXTM3U/i.test(first)) return result;

    var variants = [];
    var audios = [];
    var subs = [];
    var duration = 0;
    var segments = 0;
    var encrypted = false;
    var sawMedia = false;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (line.indexOf('#EXT-X-STREAM-INF:') === 0) {
        var attrs = parseAttrs(line.slice(line.indexOf(':') + 1));
        var j = i + 1;
        while (j < lines.length && (!lines[j].trim() || lines[j].trim().charAt(0) === '#')) j++;
        var uri = j < lines.length ? lines[j].trim() : '';
        if (uri && uri.charAt(0) !== '#') {
          var bw = parseInt(attrs.BANDWIDTH || attrs['AVERAGE-BANDWIDTH'] || '0', 10);
          if (!isFinite(bw) || bw < 0) bw = 0;
          variants.push({
            url: resolveUrl(uri, baseUrl),
            bandwidth: bw,
            resolution: attrs.RESOLUTION || '',
            codecs: attrs.CODECS || '',
            name: attrs.NAME || '',
            audioGroup: attrs.AUDIO || '',
            subtitleGroup: attrs.SUBTITLES || ''
          });
          i = j;
        }
      } else if (line.indexOf('#EXTINF:') === 0) {
        sawMedia = true;
        segments++;
        var dur = parseFloat(line.slice(line.indexOf(':') + 1));
        if (isFinite(dur) && dur > 0) duration += dur;
      } else if (line.indexOf('#EXT-X-KEY:') === 0) {
        var kattrs = parseAttrs(line.slice(line.indexOf(':') + 1));
        if (kattrs.METHOD && String(kattrs.METHOD).toUpperCase() !== 'NONE') encrypted = true;
      } else if (line.indexOf('#EXT-X-MEDIA:') === 0) {
        // 音轨/字幕经常是独立 rendition，不在 STREAM-INF 的分片里。
        var mattrs = parseAttrs(line.slice(line.indexOf(':') + 1));
        var kindMedia = String(mattrs.TYPE || '').toUpperCase();
        if (mattrs.URI && (kindMedia === 'AUDIO' || kindMedia === 'SUBTITLES')) {
          var row = {
            url: resolveUrl(mattrs.URI, baseUrl),
            group: mattrs['GROUP-ID'] || '',
            name: mattrs.NAME || '',
            language: mattrs.LANGUAGE || '',
            def: String(mattrs.DEFAULT || '').toUpperCase() === 'YES'
          };
          if (kindMedia === 'AUDIO') audios.push(row);
          else subs.push(row);
        }
      }
    }

    variants.sort(function (a, b) { return b.bandwidth - a.bandwidth; });
    result.variants = variants;
    result.audios = audios;
    result.subs = subs;
    result.duration = Math.round(duration * 10) / 10;
    result.segments = segments;
    result.encrypted = encrypted;
    result.type = variants.length ? 'master' : (sawMedia ? 'media' : 'unknown');
    return result;
  }

  // ---- 文件名 ----
  // 同类工具用 URL 末段取名，HLS 就落成 index.mp4；这里优先用页面标题，再退回 URL。
  function metaContent(sel) {
    try {
      var el = document.querySelector(sel);
      return el && el.getAttribute ? String(el.getAttribute('content') || '').trim() : '';
    } catch (e) {
      return '';
    }
  }

  function ldJsonName() {
    var out = '';
    try {
      var nodes = document.querySelectorAll('script[type="application/ld+json"]');
      for (var i = 0; i < nodes.length && !out; i++) {
        var txt = nodes[i].textContent || '';
        if (txt.indexOf('"name"') < 0) continue;
        var m = txt.match(/"name"\s*:\s*"((?:[^"\\]|\\.){2,160})"/);
        if (m) {
          out = m[1].replace(/\\"/g, '"').replace(/\\u([0-9a-fA-F]{4})/g, function (_, h) {
            return String.fromCharCode(parseInt(h, 16));
          });
        }
      }
    } catch (e) {}
    return out;
  }

  var GENERIC_NAME = /^(index|playlist|master|media|main|video|out|hls|chunklist|manifest|segment|file|stream|movie|download|index-fmp4|prog_index)\w*$/i;
  // 站点自己的标题（"主页 / X"、"首页"…）对用户没有意义，等同没取到。
  var SITE_NAME = /^(主页|首页|home|homepage|twitter|x|视频|video|videos|watch|播放|播放器|媒体|直播|加载中|loading)(\s|$|[-|·/])/i;
  // 站点导航栏的标题（X 主页的 h1 就是「你的主页时间线」）会被当成视频名，必须单独挡掉。
  var NAV_NAME = /^(你的|我的|this)?\s*(主页时间线|时间线|主页|首页|探索|通知|消息|私信|书签|列表|个人资料|设置|更多|为你推荐|推荐关注|关注|for you|following|explore|notifications|messages|bookmarks|profile|timeline|home)$/i;

  function safeFileName(value) {
    var s = String(value == null ? '' : value);
    s = s.replace(/[\u0000-\u001f\u007f]+/g, ' ');
    s = s.replace(/[\\/:*?"<>|]+/g, ' ');
    s = s.replace(/\s+/g, ' ').trim();
    s = s.replace(/^[.\s]+|[.\s]+$/g, '');
    s = s.replace(/\.(m3u8|mp4|m4v|mov|webm|ts|m4s)$/i, '');
    if (s.length > 90) s = s.slice(0, 90).trim();
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(s)) s = 'video ' + s;
    return s;
  }

  // 逐个候选源取，不要先取第一个非空再判断：X 的 og:title 是作者名，挡住它之后
  // 还要继续往下试，而不是直接判定「没标题」。
  function pageTitleCandidates() {
    if (!IS_BROWSER) return [];
    var out = [];
    var push = function (v) { if (v) out.push(safeFileName(v)); };
    push(metaContent('meta[property="og:title"]'));
    push(metaContent('meta[name="twitter:title"]'));
    push(metaContent('meta[itemprop="name"]'));
    push(ldJsonName());
    var h1 = document.querySelector('h1');
    if (h1 && h1.textContent) push(h1.textContent);
    push(document.title || '');
    return out;
  }

  function pageTitleRaw() {
    var list = pageTitleCandidates();
    return list.length ? list[0] : '';
  }

  function isGenericName(value) {
    var s = safeFileName(value);
    if (!s) return true;
    if (GENERIC_NAME.test(s)) return true;
    if (SITE_NAME.test(s)) return true;
    if (NAV_NAME.test(s)) return true;
    return false;
  }

  // X 这类站点会把正文放在 og:description 里，og:title 只剩作者名。
  function ogDescription() {
    var t = metaContent('meta[property="og:description"]') || metaContent('meta[name="description"]');
    var s = String(t || '');
    s = s.replace(/https?:\/\/\S+/g, ' ');
    s = s.split(/[\r\n]+/)[0];
    s = s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    s = safeFileName(s);
    if (s.length > 60) s = s.slice(0, 60).trim();
    return s;
  }

  // 作者名当标题等于没名字：纯字母数字下划线、单段、和 URL 里的某一段一致。
  function looksLikeHandle(value, pathArg) {
    var s = String(value || '').replace(/^@/, '').trim();
    if (!/^[A-Za-z0-9_]{1,24}$/.test(s)) return false;
    var path = typeof pathArg === 'string' ? pathArg : '';
    if (!path) {
      try { path = location.pathname || ''; } catch (e) {}
    }
    if (!path) return false;
    var segs = path.split('/');
    for (var i = 0; i < segs.length; i++) {
      if (segs[i] && segs[i].toLowerCase() === s.toLowerCase()) return true;
    }
    return false;
  }

  // 播放器自带的说明（"嵌入式视频"、组件名、作者名）不是标题，取到也要挡掉。
  function usableContext(value) {
    var s = safeFileName(value);
    if (!s || s.length < 2) return '';
    if (isGenericName(s) || looksLikeHandle(s) || looksLikeComponent(s)) return '';
    if (/^(嵌入式视频|视频播放器|embed|player|video player)$/i.test(s)) return '';
    return s;
  }

  function contextTitle(node) {
    var out = '';
    try {
      var attrs = ['aria-label', 'title', 'data-title', 'alt'];
      for (var a = 0; a < attrs.length && !out; a++) {
        var v = node && node.getAttribute ? node.getAttribute(attrs[a]) : '';
        if (v && String(v).length > 1) out = v;
      }
      if (!out && node && node.closest) {
        var scope = node.closest('article, figure, [role="article"], li, section, [data-testid="tweet"]');
        if (scope) {
          var pick = scope.querySelector('[data-testid="tweetText"], figcaption, h1, h2, h3, [role="heading"]');
          if (pick && pick.textContent) out = pick.textContent;
        }
      }
    } catch (e) {}
    out = String(out || '').replace(/\s+/g, ' ').trim();
    if (!out) return '';
    var tweet = out.match(/^X\s*上的\s*.+?[:：]\s*([\s\S]+)$/);
    if (tweet) out = tweet[1];
    return usableContext(out);
  }

  // 不少 CDN 的视频文件名就是一段哈希（X 的 9bKq2mTx1R7vLp0z、各家 CDN 的 32 位十六进制串），当标题显示等于没名字。
  function charClass(ch) {
    if (ch >= '0' && ch <= '9') return 'd';
    if (ch >= 'A' && ch <= 'Z') return 'u';
    if (ch >= 'a' && ch <= 'z') return 'l';
    return 'o';
  }

  function looksLikeHash(value) {
    var s = String(value || '');
    if (s.length < 12) return false;
    if (/[0-9a-f]{16,}/i.test(s)) return true;
    if (s.length > 64 || !/^[0-9A-Za-z]+$/.test(s)) return false;
    var digits = (s.match(/[0-9]/g) || []).length;
    var upper = (s.match(/[A-Z]/g) || []).length;
    var lower = (s.match(/[a-z]/g) || []).length;
    if (digits < 2 || upper < 2 || lower < 2) return false;
    var flips = 0;
    for (var i = 1; i < s.length; i++) {
      if (charClass(s.charAt(i)) !== charClass(s.charAt(i - 1))) flips++;
    }
    return flips / s.length >= 0.6;
  }

  function fallbackLabel(kind, url, pageUrl) {
    var host = hostOf(url) || hostOf(pageUrl) || '';
    var now = new Date();
    // 冒号在文件名里非法，会被 safeFileName 抹成空格；这里直接用连字符。
    var stamp = pad2(now.getHours()) + '-' + pad2(now.getMinutes());
    return (host ? host + ' ' : '') + (kind === 'hls' ? '视频流' : '视频') + ' ' + stamp;
  }

  var lastMediaNode = null;

  function pickActiveVideo() {
    if (!IS_BROWSER) return null;
    try {
      if (lastMediaNode && lastMediaNode.isConnected) return lastMediaNode;
    } catch (e) {}
    var best = null;
    var bestArea = 0;
    try {
      var vids = document.querySelectorAll('video');
      for (var i = 0; i < vids.length; i++) {
        var v = vids[i];
        var r = v.getBoundingClientRect ? v.getBoundingClientRect() : null;
        var area = r ? r.width * r.height : 0;
        if (area > bestArea) { bestArea = area; best = v; }
      }
    } catch (e) {}
    return best;
  }

  // 页面标题只在真的描述了这条视频时才算数；"主页 / X" 这种站点名要退到播放器附近和描述里找。
  // 前端框架会把组件名写进 h1（X 的 "ImmersiveMediaViewer"），那不是标题。
  function looksLikeComponent(value) {
    var s = String(value || '').trim();
    if (s.length < 8 || /\s/.test(s)) return false;
    return /^[A-Z][a-z]+(?:[A-Z][a-z0-9]*){1,4}$/.test(s);
  }

  function badName(value) {
    var s = safeFileName(value);
    if (!s) return true;
    if (isGenericName(s) || looksLikeHandle(s) || looksLikeComponent(s)) return true;
    return !usableContext(s);
  }

  function manyVideos() {
    try { return document.querySelectorAll('video').length > 1; } catch (e) { return false; }
  }

  function usableTitle(value) {
    var s = safeFileName(value);
    if (!s || isGenericName(s) || looksLikeHandle(s) || looksLikeComponent(s)) return '';
    return s;
  }

  // 媒体查看页是盖在时间线上面的一层，DOM 里同时挂着几十条推文；
  // 必须按 URL 里的 status id 找到本页那条，抓第一条一定抓错。
  function currentStatusId() {
    var id = '';
    try {
      var m = location.pathname.match(/\/status\/(\d{6,})/);
      if (m) id = m[1];
      if (!id) {
        var q = new URLSearchParams(location.search).get('currentTweet');
        if (q && /^\d{6,}$/.test(q)) id = q;
      }
    } catch (e) {}
    return id;
  }

  // X 的媒体查看页把 og:title/og:description 全删了，正文只留在推文节点里。
  function tweetTextTitle(node) {
    var sel = '[data-testid="tweetText"]';
    var el = null;
    var sid = currentStatusId();
    try {
      if (sid) {
        var links = document.querySelectorAll('a[href*="/status/' + sid + '"]');
        for (var li = 0; li < links.length && !el; li++) {
          var art = links[li].closest('article, [data-testid="tweet"]');
          if (art) el = art.querySelector(sel);
        }
      }
      if (!el && node && node.closest) {
        var scope = node.closest('article, [data-testid="tweet"]');
        if (scope) el = scope.querySelector(sel);
      }
      if (!el) {
        // 只有一条推文时不会有歧义；多条就不猜了。
        var all = document.querySelectorAll(sel);
        if (all.length === 1) el = all[0];
      }
    } catch (e) {}
    if (!el || !el.textContent) return '';
    var s = String(el.textContent).replace(/\s+/g, ' ').trim();
    s = s.replace(/https?:\/\/\S+/g, ' ').replace(/@[A-Za-z0-9_]{1,24}/g, ' ');
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length < 2) return '';
    if (s.length > 60) s = s.slice(0, 60).trim();
    return safeFileName(s);
  }

  // 同一条时间线上几十个视频，页面级标题对谁都不对。X 把视频的 media id 写进
  // poster 的 URL（amplify_video_thumb/<id>），与播放列表里的 amplify_video/<id> 同值，
  // 顺着这条线找回它所在的推文，名字才是这条视频自己的。
  // 一条推文的正文就写在它自己的 article 里，相邻的推文各有各的。所以只在
  // 「这一条视频所在的 article」里取正文，绝不动别人的。
  function decodeEntities(s) {
    return String(s || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#x27;/gi, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/&#x([0-9a-f]+);/gi, function (all, hex) {
        var n = parseInt(hex, 16);
        return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : all;
      })
      .replace(/&#(\d+);/g, function (all, dec) {
        var n = parseInt(dec, 10);
        return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : all;
      });
  }

  // 只有 X 用；permalink 的 og:description 就是这条推文的正文（X 登录会话下是完整原文，
  // 未登录时是「受年龄限制…」这类提示，那种一律不要）。
  function tweetTextFromHtml(html) {
    var t = String(html || '');
    // 同一页里可能同时挂着登录墙和正文（X 的 og 标签能出现两遍），逐个试，
    // 取第一个能用的，而不是看到第一个不能用的就放弃。
    var re = /<meta[^>]*og:description[^>]*>/gi;
    var tags = t.match(re) || [];
    for (var i = 0; i < tags.length; i++) {
      var m = tags[i].match(/content=["']([\s\S]*?)["']/i);
      if (!m) continue;
      var s = decodeEntities(m[1]);
      s = s.replace(/https?:\/\/\S+/g, ' ');
      s = s.split(/[\r\n]+/)[0] || '';
      s = s.replace(/\s+/g, ' ').trim();
      if (!s) continue;
      if (/^(受年龄限制|要查看该媒体|You must be 18|Age-restricted|This post is unavailable|该帖子|此内容)/i.test(s)) continue;
      if (s.length > 60) s = s.slice(0, 60).trim();
      var ok = usableContext(s);
      if (ok) return ok;
    }
    return '';
  }

  // 正文取不到时（X 对未登录请求只给登录墙）至少把作者名留下：
  // og:title 是 "X 上的 そんひょん🔞 (@sunhyun3715)"，登录墙挡不住它。
  function tweetAuthorFromHtml(html) {
    var t = String(html || '');
    var m = t.match(/<meta[^>]*og:title[^>]*>/i);
    if (!m) return '';
    var c = m[0].match(/content=["']([\s\S]*?)["']/i);
    if (!c) return '';
    var s = decodeEntities(c[1]);
    s = s.replace(/^X\s*上的\s*/i, '');
    s = s.replace(/\s*[@(（][^)）]{0,30}[)）]\s*$/, '');
    s = s.replace(/\s+/g, ' ').trim();
    if (!s || s.length > 30) return '';
    return usableContext(s);
  }

  var tweetTextCache = {};

  function titleForGroup(groupKey) {
    if (!IS_BROWSER || !groupKey) return '';
    var id = String(groupKey).replace(/^twv?-/, '');
    if (!id) return '';
    try {
      var vids = document.querySelectorAll('video');
      for (var i = 0; i < vids.length; i++) {
        var v = vids[i];
        var blob = (v.getAttribute('poster') || '') + ' ' + (v.currentSrc || v.src || '');
        if (!blob || blob.indexOf(id) < 0) continue;
        var scope = v.closest('article, [data-testid="tweet"], [role="article"]');
        if (!scope) continue;
        var el = scope.querySelector('[data-testid="tweetText"]');
        if (!el) continue;
        var text = String(el.textContent || '').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
        if (text.length > 60) text = text.slice(0, 60).trim();
        var ok = usableContext(text);
        if (ok) return ok;
      }
      // 视频页（mediaviewer）里只有一条视频、没有 article 包着，正文常常整个不在 DOM 里；
      // 这时才看整个页面，而且只在页面上确实只有一条视频时用，避免张冠李戴。
      if (vids.length === 1) {
        var pid = (vids[0].getAttribute('poster') || '');
        if (pid.indexOf(id) >= 0) return usableTitle(tweetTextTitle(vids[0])) || '';
      }
    } catch (e) {}
    return '';
  }

  function pageTitleRawFiltered(node) {
    var list = pageTitleCandidates();
    for (var i = 0; i < list.length; i++) {
      var ok = usableTitle(list[i]);
      if (ok) return ok;
    }
    var active = node || pickActiveVideo();
    var ctx = usableTitle(contextTitle(active));
    if (ctx) return ctx;
    var tweet = usableTitle(tweetTextTitle(active));
    if (tweet) return tweet;
    return usableTitle(ogDescription());
  }

  function qualityTag(item) {
    var idx = Number(item && item.picked) || 0;
    var v = item && item.variants && item.variants[idx];
    var res = v && v.resolution ? String(v.resolution) : '';
    var m = res.match(/\d{3,4}x(\d{3,4})/);
    if (m) return m[1] + 'p';
    if (v && v.bandwidth) return Math.round(v.bandwidth / 1000) + 'k';
    return '';
  }

  var usedNames = {};
  function uniqueName(base) {
    var name = base;
    var n = 2;
    while (usedNames[name.toLowerCase()]) {
      name = base + ' (' + n + ')';
      n++;
    }
    usedNames[name.toLowerCase()] = 1;
    return name;
  }

  function baseTitleFor(item) {
    var base = safeFileName(item && item.name ? item.name : '');
    if (!base || isGenericName(base) || looksLikeHash(base)) {
      base = safeFileName(item && item.properTitle ? item.properTitle : '') || pageTitleRaw() ||
        safeFileName(item && item.title ? item.title : '') || 'video';
    }
    return base || 'video';
  }

  function downloadName(item, ext, opts) {
    // 同一条目重试下载应该给同一个名字，不要每次加 (2)；换档位才算另一个文件。
    var key = ext + '|' + (opts && opts.silent ? 's' : '') + '|' + (Number(item && item.picked) || 0);
    if (item && item.dlNames && item.dlNames[key]) return item.dlNames[key];
    var base = baseTitleFor(item);
    var q = qualityTag(item);
    if (q && base.toLowerCase().indexOf(q.toLowerCase()) < 0) base = base + ' ' + q;
    if (opts && opts.silent) base = base + ' 无音轨';
    var name = uniqueName(safeFileName(base) || 'video') + '.' + ext;
    if (item) {
      if (!item.dlNames) item.dlNames = {};
      item.dlNames[key] = name;
    }
    return name;
  }

  function guessBaseName(url, title) {
    var base = '';
    try {
      var u = new URL(url);
      var parts = u.pathname.split('/').filter(Boolean);
      base = parts.length ? decodeURIComponent(parts[parts.length - 1]) : '';
    } catch (e) {}
    base = base.replace(/\.(m3u8|mp4|m4v|mov|webm)$/i, '');
    if (!base || /^(index|playlist|master|media|main|video|out|hls|chunklist|manifest)$/i.test(base)) {
      base = String(title || 'video');
    }
    base = base.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim();
    if (base.length > 80) base = base.slice(0, 80);
    return base || 'video';
  }

  function fileNameFor(item) {
    if (item.kind === 'hls') return downloadName(item, 'mp4');
    var m = String(item.url).match(/\.(mp4|m4v|mov|webm)(?:\?|#|$)/i);
    return downloadName(item, m ? m[1].toLowerCase() : 'mp4');
  }

  function normalizeBase(url) {
    var value = String(url || '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(value)) return '';
    return value;
  }

  var settings = loadSettings();
  // 扩展存储是异步的：先给一份缺省值，等 GM.ready 之后再一并读回来。
  var queue = [];
  var IS_WORKER = false;
  try {
    IS_WORKER = IS_BROWSER && new RegExp('[?&]' + WORKER_FLAG + '=1').test(location.search);
  } catch (e) { IS_WORKER = false; }
  var state = {
    open: false,
    tab: 'page',
    sel: {},
    hooked: false,
    host: null,
    shadow: null,
    toastTimer: null,
    prevOverflow: null,
    dlTick: null,
    mergeResult: null,
    lastFault: null,
    tick: null,
    pendingRun: null,
    seen: {}
  };
  var resolvePending = [];
  var resolvingCount = 0;
  var saveTimer = null;

  var WORKER_BASE = 'https://worker.mobile-media-sniffer.invalid/';

  // 任务页必须和发起下载的页面同一个源：脚本猫的存储按源隔离，换到固定域名就看不到队列，也拉不到防盗链的分片。
  function workerUrl() {
    try {
      return location.origin + location.pathname + '?mms-worker=1';
    } catch (e) {
      return WORKER_BASE + '?mms-worker=1';
    }
  }

  var WORKER_URL = workerUrl();

  function workerAlive() {
    var raw = GM.get(K_WORKER, null);
    if (!raw || typeof raw !== 'object') return false;
    return Date.now() - Number(raw.beat || 0) < 25000;
  }

  function beatWorker() {
    if (!IS_WORKER) return;
    GM.set(K_WORKER, { tab: state.workerTab || 0, beat: Date.now() });
  }

  function watchQueueStore() {
    // 扩展存储没有 GM 那种回调，用 chrome.storage 的变化事件顶上。
    if (EXT && chrome.storage.onChanged && chrome.storage.onChanged.addListener) {
      try {
        chrome.storage.onChanged.addListener(function (changes, area) {
          if (area && area !== 'local') return;
          if (!changes || !changes[K_QUEUE]) return;
          GM.fromStorage(changes);
          receiveQueue(changes[K_QUEUE].newValue);
        });
      } catch (e) {}
    }
    GM.onValueChange(K_QUEUE, receiveQueue);
  }

  function receiveQueue(value) {
    if (!Array.isArray(value)) return;
    var out = [];
    var seen = {};
    for (var i = 0; i < value.length; i++) {
      var raw = value[i];
      if (!raw || typeof raw.url !== 'string' || !raw.id) continue;
      if (goneIds[raw.id]) continue;
      var it = normalizeItem(raw);
      // normalizeItem 会清掉内存态进度；跨标签同步时进度恰恰是唯一有效的信息，得补回来。
      if (raw.dl) it.dl = raw.dl;
      it.want = raw.want ? 1 : 0;
      seen[it.id] = 1;
      out.push(it);
    }
    // 别的标签写回来的快照可能是几秒前的：同一 id 的两份合并取长补短，
    // 本页刚抓到的、还没落盘的条目补回去，都不整份替换。
    var outIds = {};
    for (var b = 0; b < out.length; b++) outIds[out[b].id] = out[b];
    for (var j = 0; j < queue.length; j++) {
      var mine = queue[j];
      if (goneIds[mine.id]) continue;
      var incoming = outIds[mine.id];
      if (!incoming) { out.push(mine); continue; }
      absorbItem(mine, incoming);
      absorbItem(incoming, mine);
      adoptDownload(incoming, { dl: mine.dl, want: mine.want });
      adoptDownload(mine, { dl: incoming.dl, want: incoming.want });
    }
    queue = out;
    if (shareGroupTitles()) saveQueue();
    render();
  }

  // 带 noopener 打开，新页面与当前页互不拥有：关掉本页不会连带关掉它，下载才真能跑完。
  // 代价是拿不到窗口引用，只能靠心跳确认它起来了。
  // 下载任务页固定在一个地址上，跟用户点的是哪个视频、哪个站点无关：
  // 以前复用「同一站点」的后台页，结果它会跟着用户点过的视频页面来回跳，还会被导航带走。
  // 窗口名不能复用：手机浏览器把窗口名当历史条目，带 noopener 再打开同一个名字时，
  // 会把列表里那个已经导航到任务页的旧条目又克隆一份出来，结果任务页越点越多、全是空壳。
  // 反正也拿不到窗口引用，每次用新名字，靠心跳判断有没有活着的任务页。
  function spawnWorker() {
    if (!workerUrl()) return false;
    if (workerAlive()) return true;
    try {
      // noopener 必须留着，否则关掉原页会把任务页一起带走。
      var w = window.open(workerUrl(), 'mms_worker_' + Date.now().toString(36), 'noopener,width=420,height=320,left=40,top=40');
      if (!w) { relayToTop({ type: 'ensure' }); return false; }
      return true;
    } catch (e) {
      return false;
    }
  }

  // 任务页跨域打开时脚本管理器不一定注入，点按钮时再从当前页面顶一个新窗口顶上（名称相同会复用它）。
  function openWorkerDirect() {
    if (IS_WORKER || !workerUrl()) return;
    try {
      var w = window.open(workerUrl(), 'mms_worker_' + Date.now().toString(36), 'width=420,height=320,left=40,top=40');
      if (!w) { relayToTop({ type: 'ensure' }); return; }
      try { w.focus(); } catch (e) {}
      toast('任务页已打开');
    } catch (e) {
      toast('打不开任务页：' + (e && e.message ? e.message : String(e)));
    }
  }

  // 批量点下去时会有多个调用同时找后台页，只允许弹出一次，其余等同一个结果。
  function ensureWorker() {
    if (IS_WORKER) return Promise.resolve(true);
    if (workerAlive()) return Promise.resolve(true);
    if (state.workerPending) return state.workerPending;
    if (!spawnWorker()) return Promise.resolve(false);
    state.workerPending = new Promise(function (resolve) {
      var tries = 0;
      var timer = setInterval(function () {
        tries++;
        if (workerAlive()) { clearInterval(timer); state.workerPending = null; resolve(true); return; }
        if (tries >= 15) { clearInterval(timer); state.workerPending = null; resolve(false); }
      }, 200);
    });
    return state.workerPending;
  }

  // 多个页面共享一份队列：直接整份覆盖会让晚写的那一方把这期间新增的条目抹掉，
  // 所以写之前先读回来合并，只丢掉明确删掉的 id。
  // 墓碑要在模块一加载就接上：下面几条 setInterval 比 init 先跑，等到 init 才赋值会读到 undefined。
  var goneIds = loadGone();
  var GONE_TTL = 7 * 24 * 3600 * 1000;

  // 两条记录谁更全：时长、分片、档位、标题都是别处算出来而这里还没有的信息。
  function itemScore(it) {
    var v = (it.variants || []).length;
    return (Number(it.duration) > 0 ? 4 : 0) + (v ? 2 : 0) + (Number(it.segments) > 0 ? 1 : 0) +
      (it.properTitle ? 2 : 0) + (it.status === 'ready' ? 1 : 0);
  }

  // 下载进度是后台页写的，前台内存里那份停在「等待下载」：合并时只有比本页发起时间更新的进度才认，
  // 否则前台任何一次落盘都会把后台跑出来的进度顶回队列状态，后台又把它当新任务重下一遍。
  function adoptDownload(mine, raw) {
    if (!mine || !raw || !raw.dl) return false;
    var rawTs = Number(raw.dl.ts || 0);
    var mineTs = Math.max(Number(mine.dlDid || 0), Number(mine.dl && mine.dl.ts || 0));
    // 没有时间戳的进度是「刚发起、还没跑起来」的副本，它比任何已有进度都旧，不能拿来覆盖。
    if (!rawTs) return false;
    if (rawTs < mineTs) return false;
    mine.dl = raw.dl;
    mine.want = raw.want ? 1 : 0;
    mine.dlDid = 0;
    return true;
  }

  // 同一 id 的两份副本取长补短，不要整份替换：正在下载的进度只在本页内存里。
  function absorbItem(target, other) {
    if (!target || !other) return false;
    if (itemScore(other) <= itemScore(target)) return false;
    // 直链文件和播放列表是两种东西：播放列表的时长/分片数套到文件上会得到几百上千秒的假数。
    if (target.kind !== other.kind) return false;
    if (!(Number(target.duration) > 0) && Number(other.duration) > 0) target.duration = Number(other.duration);
    if (!(target.variants || []).length && (other.variants || []).length) target.variants = other.variants;
    if (!(Number(target.segments) > 0) && Number(other.segments) > 0) target.segments = Number(other.segments);
    if (!target.properTitle && other.properTitle && !badName(other.properTitle)) {
      target.properTitle = other.properTitle;
      target.name = other.properTitle;
      target.nameWeak = 0;
      target.nameFallback = 0;
    }
    if (target.status !== 'ready' && other.status === 'ready' && (other.variants || []).length) {
      target.status = 'ready';
      target.error = '';
    }
    return true;
  }

  // 同一条推文的画面/音轨/各档位是同一批条目：任何一条拿到名字，整组都跟着改。
  // 多标签页各抢到一部分时，靠这一步把标题补齐，免得一列里一半有名字一半没有。
  function shareGroupTitles() {
    var best = {};
    var bestKind = {};
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      if (!it.groupKey || !it.properTitle || badName(it.properTitle)) continue;
      // 正文优先：同组里有一条拿到了正文，就别让整页标题或作者名盖过去。
      if (!best[it.groupKey] || (it.titleKind === 'text' && bestKind[it.groupKey] !== 'text')) {
        best[it.groupKey] = it.properTitle;
        bestKind[it.groupKey] = it.titleKind === 'text' ? 'text' : (it.titleKind === 'author' ? 'author' : 'page');
      }
    }
    var changed = false;
    for (var j = 0; j < queue.length; j++) {
      var row = queue[j];
      if (!row.groupKey || row.properTitle) continue;
      var title = best[row.groupKey];
      if (!title) continue;
      row.properTitle = title;
      row.titleKind = bestKind[row.groupKey] || 'text';
      row.name = title;
      row.nameWeak = 0;
      row.nameFallback = 0;
      changed = true;
    }
    return changed;
  }

  // 整页标题（og:description 的第一行）会同时落在这一页的每一条上：X 的沉浸式视频页
  // 就把第一个视频的正文给了整页。一句话同时出现在三条以上互不相干的视频上，
  // 那它描述的就不是其中任何一条，降回「弱名字」，等各自那条推文的真名来换。
  function demoteSharedPageTitles() {
    // 只降明确标了来源是整页标题的条目。作者名与正文不参与：
    // 同一个人发三条视频、同一条推文带十几个 GIF，它们本来就该同名。
    var ok = function (it) {
      return !!it.properTitle && it.titleKind === 'page';
    };
    var groups = {};
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      if (!ok(it)) continue;
      var g = it.properTitle;
      if (!groups[g]) groups[g] = {};
      groups[g][it.groupKey || it.id] = 1;
    }
    var changed = false;
    for (var j = 0; j < queue.length; j++) {
      var row = queue[j];
      if (!ok(row)) continue;
      var seen = groups[row.properTitle];
      if (!seen || Object.keys(seen).length < 3) continue;
      // 名字撤回到这个条目自己知道的东西：permalink 的作者名，否则就是域名标签。
      var author = tweetUserOf(row.tweetUrl);
      row.properTitle = '';
      row.titleKind = '';
      row.name = author || fallbackLabel(row.kind, row.url, row.pageUrl);
      row.nameFallback = author ? 0 : 1;
      row.nameWeak = 1;
      changed = true;
    }
    return changed;
  }

  // 同一组（X 的一条推文）只保留一条：多开的标签页会各自把同一条推文抓进来，
  // 合并写入时按组去重，优先留已经解析出档位的那条。
  function dedupeGroups(list) {
    var best = {};
    var order = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (!it.groupKey) { order.push(it); continue; }
      var prev = best[it.groupKey];
      if (!prev) { best[it.groupKey] = it; order.push(it); continue; }
      var keepPrev = itemScore(prev) >= itemScore(it);
      if (keepPrev) absorbItem(prev, it);
      else {
        absorbItem(it, prev);
        order[order.indexOf(prev)] = it;
        best[it.groupKey] = it;
      }
    }
    return order;
  }

  function writeStore() {
    var deduped = dedupeGroups(queue);
    if (deduped.length !== queue.length) {
      queue = deduped;
      render();
    }
    var stored = GM.get(K_QUEUE, null);
    if (Array.isArray(stored)) {
      var have = {};
      for (var i = 0; i < queue.length; i++) have[queue[i].id] = 1;
      var haveGroups = {};
      for (var g = 0; g < queue.length; g++) {
        if (queue[g].groupKey) haveGroups[queue[g].groupKey] = 1;
      }
      for (var j = 0; j < stored.length; j++) {
        var raw = stored[j];
        if (!raw || typeof raw.url !== 'string' || !raw.id) continue;
        if (goneIds[raw.id]) continue;
        if (isHlsInitSegment(raw.url)) continue;
        if (have[raw.id]) {
          // 同一个条目可能被几个标签页各持一份：后写的整份快照会把别人刚算出来的
          // 时长、档位、标题覆盖回旧值，面板上就是「时长一会儿有一会儿没有」。
          var mine = null;
          for (var m = 0; m < queue.length; m++) {
            if (queue[m].id === raw.id) { mine = queue[m]; break; }
          }
          if (mine) {
            absorbItem(mine, raw);
            adoptDownload(mine, raw);
          }
          continue;
        }
        var rgk = raw.groupKey || groupKeyOf(raw.url);
        if (rgk && haveGroups[rgk]) continue;
        if (rgk) haveGroups[rgk] = 1;
        have[raw.id] = 1;
        queue.push(normalizeItem(raw));
      }
      // 内存里空、存储里还有没被显式删掉的条目，说明这一页没读到旧数据（换域名、
      // 存储读取失败都算）；这时写空数组等于把用户的队列抹掉，先把旧的接回来。
      if (!queue.length && stored.length) {
        for (var k = 0; k < stored.length; k++) {
          var keep = stored[k];
          if (!keep || typeof keep.url !== 'string' || !keep.id || goneIds[keep.id]) continue;
          if (isHlsInitSegment(keep.url)) continue;
          queue.push(normalizeItem(keep));
        }
        if (queue.length) render();
      }
    }
    // 本页刚删掉的任务不会再出现（墓碑挡着），所以存储里多出来的条目都是别的页面
    // 名下的：直接照旧写回，只把本页记着的完成结果按时间合并进去（adoptDownload 用 ts 判新旧）。
    var out = [];
    var mineIds = {};
    for (var q = 0; q < queue.length; q++) mineIds[queue[q].id] = 1;
    if (Array.isArray(stored)) {
      for (var z = 0; z < stored.length; z++) {
        var extra = stored[z];
        if (!extra || typeof extra.url !== 'string' || !extra.id) continue;
        if (mineIds[extra.id] || goneIds[extra.id]) continue;
        if (isHlsInitSegment(extra.url)) continue;
        out.push(extra);
        mineIds[extra.id] = 1;
      }
    }
    for (var w = 0; w < queue.length; w++) out.push(queue[w]);
    GM.set(K_QUEUE, out);
  }

  function saveQueue() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      writeStore();
    }, 250);
  }

  function flushQueue() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    writeStore();
  }

  function saveSettings() {
    GM.set(K_SETTINGS, settings);
  }

  function trimQueue() {
    var max = Math.max(20, Number(settings.maxQueue) || 300);
    while (queue.length > max) {
      var removed = queue.pop();
      if (removed) {
        buryIds([removed.id]);
        delete state.sel[removed.id];
      }
    }
  }

  function makeItem(url, kind, meta) {
    var pageUrl = (meta && meta.pageUrl) || (IS_BROWSER ? location.href : '');
    var title = (meta && meta.title) || (IS_BROWSER ? document.title : '');
    var gk = groupKeyOf(url);
    // 一页挂着好几条视频时，整页的标题只能对上其中一条（X 的 og:description 就是第一条推文的正文），
    // 套到其余条目上就是张冠李戴；这种时候只认按 media id 找回来的本条正文。
    var own = titleForGroup(gk);
    var pageOnly = false;
    var proper = own;
    if (!proper && !manyVideos()) {
      proper = pageTitleRawFiltered();
      pageOnly = !!proper;
    }
    // 沉浸式视频页拿不到正文时，permalink 里的作者名至少能把这一列区分开；
    // 它仍然算「弱名字」，正文取到之后会被换掉。
    var tweetUrl = gk ? tweetUrlForMedia(String(gk).replace(/^tw-/, '')) : '';
    var author = proper ? '' : tweetUserOf(tweetUrl);
    var name = proper || author || guessBaseName(url, title);
    var fallback = false;
    if (isGenericName(name) || looksLikeHash(name)) {
      name = fallbackLabel(kind, url, pageUrl);
      fallback = true;
    }
    return {
      id: uid(),
      url: url,
      kind: kind,
      pageUrl: pageUrl,
      pageKey: (meta && meta.pageKey) || pageKeyOf(pageUrl),
      groupKey: groupKeyOf(url),
      title: String(title || '').slice(0, 120),
      properTitle: proper,
      titleKind: proper ? (pageOnly ? 'page' : 'text') : '',
      // 沉浸式页一条推文都不渲染，permalink 只在视频还在 DOM 里的时候能对上；
      // 抓到的这一刻正是它在播放的时候，错过就再也找不回来了。
      tweetUrl: tweetUrl,
      titleTried: 0,
      titleFails: 0,
      titleError: '',
      host: hostOf(url),
      name: name,
      nameFallback: fallback ? 1 : 0,
      // 名字不是从正文来的（作者名、URL 末段、播放器说明、域名标签），
      // 就还有机会在正文取到之后改掉。
      nameWeak: proper && !pageOnly ? 0 : 1,
      variants: [],
      covered: [],
      encrypted: false,
      duration: 0,
      segments: 0,
      status: 'pending',
      error: '',
      sent: false,
      ts: Date.now()
    };
  }

  // 同一条推文的画面/音轨/各档位是同一批条目：任何一条拿到名字，整组都跟着改，
  // 免得一列里一半「嵌入式视频」一半正文。
  function setGroupTitle(item, title, kind) {
    if (!item || !title) return false;
    var k = kind === 'author' ? 'author' : 'text';
    var changed = false;
    var take = function (it) {
      if (it.properTitle) {
        // 作者名和整页标题都是正文缺席时的替补：本条正文到了换掉两者，
        // 而整页标题套在这个条目上本来就是错的，作者名也比它准。
        // 老版本没记来源的条目按「整页标题」算：那种名字对不上具体哪条视频。
        var have = it.titleKind || 'page';
        var replaceable = k === 'text'
          ? (have === 'author' || have === 'page')
          : (k === 'author' && have === 'page');
        if (replaceable && it.properTitle !== title) {
          it.properTitle = title;
          it.titleKind = k;
          it.name = title;
          it.nameWeak = 0;
          return true;
        }
        return false;
      }
      it.properTitle = title;
      it.titleKind = k;
      it.name = title;
      it.nameWeak = 0;
      it.nameFallback = 0;
      return true;
    };
    if (take(item)) changed = true;
    if (item.groupKey) {
      for (var i = 0; i < queue.length; i++) {
        var it = queue[i];
        if (it === item || it.groupKey !== item.groupKey) continue;
        if (take(it)) changed = true;
      }
    }
    return changed;
  }

  // 正文取不到时（登录墙、X 直接回了没有 og 标签的壳页），permalink 里的作者名
  // 至少能把这一列区分开，比「video.twimg.com 视频流 09-15」有用；正文到手会被换掉。
  function applyAuthorFallback(item) {
    if (!item || !item.tweetUrl) return false;
    if (item.properTitle && item.titleKind === 'text') return false;
    if (item.titleKind === 'author' && item.properTitle) return false;
    var author = tweetUserOf(item.tweetUrl);
    if (!author) return false;
    item.properTitle = author;
    item.titleKind = 'author';
    item.name = author;
    item.nameWeak = 0;
    item.nameFallback = 0;
    return true;
  }

  // 名字是占位标签或 URL 末段的条目，页面正文渲染出来后还有机会换成真正的标题。
  function retitleWeak() {
    var mine = pageKeyOf(location.href);
    var pending = [];
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      if (it.properTitle) continue;
      if (it.nameWeak || it.nameFallback) pending.push(it);
    }
    if (!pending.length) return false;
    var pageTitle = '';
    try {
      if (document.querySelectorAll('video').length === 1) pageTitle = pageTitleRawFiltered();
    } catch (e) {}
    var changed = false;
    for (var j = 0; j < pending.length; j++) {
      var row = pending[j];
      // 按组取名对谁都能用（组 = 这条视频自己）；页面标题只对从本页抓来的条目成立，
      // 拿这一页的标题去改别的页面的条目一定是错的。两者要分开记来源：
      // 整页标题只能算「这一页的标题」，不能被当成这条视频自己的正文。
      var own = titleForGroup(row.groupKey);
      var kind = 'text';
      if (!own && row.pageKey === mine) { own = pageTitle; kind = 'page'; }
      if (own && setGroupTitle(row, own, kind)) changed = true;
    }
    if (changed) saveQueue();
    return changed;
  }

  var titleBusy = false;

  function fetchTweetTitles() {
    if (!IS_BROWSER || titleBusy || !settings.autoResolve) return;
    // 手机上切走页面就算后台，早期的「只让可见页取」会让整列停在占位名。
    // 改成谁都取：每页一次只发一条（titleBusy），结果按条目合并，重复取到同一条不会打架。

    var target = null;
    var backfilled = false;
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      // 拿到了正文就不再管它；只有作者名（正文被登录墙挡住）的，再试几次，正文到了就换掉。
      if (it.titleKind === 'text') continue;
      // 请求发出去之后页面被关掉或重载，titleTried 会一直挂着；超过一分钟就当它没试过。
      if (it.titleTried && Date.now() - (Number(it.titleAt) || 0) < 60000) continue;
      if (Number(it.titleNext) > Date.now()) continue;
      // 早先抓下来的条目没记 permalink（那时还不会记）。视频刚好又出现在这一页上时补回来，
      // 否则这些条目永远停在「video.twimg.com 视频流」。
      if (!it.tweetUrl) {
        var found = it.groupKey ? tweetUrlForMedia(String(it.groupKey).replace(/^tw-/, '')) : '';
        // 只在这一页真的只有一条视频时用页面地址兜底：mediaViewer 页后面还压着时间线里的
        // 其它视频，把整页的 permalink 贴给它们会让名字张冠李戴。
        if (!found && videoCount() === 1) found = tweetUrlFromPageUrl(it.pageUrl);
        if (found) { it.tweetUrl = found; backfilled = true; }
      }
      if (!it.tweetUrl) continue;
      if (tweetTextCache[it.tweetUrl]) continue;
      target = it;
      break;
    }
    if (backfilled) saveQueue();
    if (!target) return;
    titleBusy = true;
    var url = target.tweetUrl;
    var lastStatus = '';
    var lastLen = 0;
    var lastOg = false;
    target.titleTried = 1;
    target.titleAt = Date.now();
    saveQueue();
    gmXhr({ url: url, timeout: 25000, credentials: 'omit', withCredentials: false, forceFetch: true, cache: 'no-store' })
      .then(function (res) {
        lastLen = (res.text || '').length;
        lastOg = /og:description/.test(res.text || '');
        if (res.status < 200 || res.status >= 300) { lastStatus = 'HTTP ' + res.status; return; }
        var title = tweetTextFromHtml(res.text);
        if (title) tweetTextCache[url] = { title: title, kind: 'text' };
        else {
          // 正文被登录墙挡住（X 的年龄限制内容）时，作者名比「video.twimg.com 视频流」有用。
          var author = tweetAuthorFromHtml(res.text);
          if (author) tweetTextCache[url] = { title: author, kind: 'author' };
        }
      })
      .catch(function (err) {
        // 「取不到正文」和「请求挂了」要分开记：前者是登录墙，后者是网络或超时。
        lastStatus = String((err && err.message) || err || '');
      })
      .then(function () {
        titleBusy = false;
        var hit = tweetTextCache[url];
        if (!hit) {
          for (var k = 0; k < queue.length; k++) {
            var r2 = queue[k];
            if (r2.tweetUrl !== url) continue;
            r2.titleFails = (Number(r2.titleFails) || 0) + 1;
            r2.titleTried = 0;
            r2.titleError = (lastStatus || '没有取到正文') + ' · ' + lastLen + 'B' + (lastOg ? ' · og' : ' · 无og');
            // 失败多半是被限流，别每三秒再来一次；上限压到 8 分钟，
            // 登录墙挡住的正文在装上修好 credentials 的版本后第一轮就该拿到作者名，不该等半小时。
            r2.titleNext = Date.now() + 60000 * Math.pow(2, Math.min(3, r2.titleFails));
            if (applyAuthorFallback(r2)) changed = true;
          }
          saveQueue();
          render();
          return;
        }
        var changed = false;
        for (var j = 0; j < queue.length; j++) {
          var row = queue[j];
          if (row.tweetUrl !== url) continue;
          if (setGroupTitle(row, hit.title, hit.kind)) changed = true;
        }
        if (changed) { saveQueue(); render(); }
      });
  }

  // 直链 mp4 的时长只有播放器解码过才知道，X 时间线上没点开过的那几条永远是 0。
  // mp4 的 moov 一般在前 128 KB 里，取一段字节读 mvhd 就够了，不用整段下载。
  function mp4DurationFromHead(u8) {
    var b = toU8(u8);
    if (!b || b.length < 16) return 0;
    var view = new DataView(b.buffer, b.byteOffset, b.byteLength);
    var off = 0;
    var moovAt = -1;
    var moovSize = 0;
    while (off + 8 <= b.length) {
      var size = view.getUint32(off);
      var type = String.fromCharCode(b[off + 4], b[off + 5], b[off + 6], b[off + 7]);
      if (type === 'moov') { moovAt = off + 8; moovSize = size > 1 ? size : b.length - off; break; }
      if (size <= 1) break;
      off += size;
    }
    if (moovAt < 0) return 0;
    var end = Math.min(b.length, moovAt + moovSize - 8);
    var p = moovAt;
    while (p + 8 <= end) {
      var s2 = view.getUint32(p);
      var t2 = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
      if (t2 === 'mvhd') {
        var q = p + 8;
        var ver = b[q];
        var ts, du;
        if (ver === 1) {
          ts = view.getUint32(q + 20);
          du = view.getUint32(q + 24) * 4294967296 + view.getUint32(q + 28);
        } else {
          ts = view.getUint32(q + 12);
          du = view.getUint32(q + 16);
        }
        if (!ts) return 0;
        var sec = du / ts;
        return isFinite(sec) && sec > 0 ? Math.round(sec * 10) / 10 : 0;
      }
      if (s2 <= 1) break;
      p += s2;
    }
    return 0;
  }

  function fillFileDuration(it) {
    if (!it || it.kind !== 'file' || Number(it.duration) > 0) return Promise.resolve(false);
    var u = String(it.url || '');
    if (!/\.(mp4|m4v)(\?|$)/i.test(u.split('#')[0])) return Promise.resolve(false);
    // moov 一般就在文件头，先只要前 128 KB；Range 是跨域时需要预检的头，
    // 被拒（分片请求失败或服务端不支持）时退回整段下载，体积小也无所谓。
    var apply = function (res) {
      if (!res || res.status < 200 || res.status >= 300) return false;
      var sec = mp4DurationFromHead(res.buffer);
      if (!(sec > 0)) return false;
      if (Math.abs(Number(it.duration) - sec) < 0.05) return false;
      it.duration = sec;
      it.needDuration = 0;
      return true;
    };
    return gmXhrBinary(it.url, { Range: 'bytes=0-131071' }, 12000)
      .then(apply, function () {
        return gmXhrBinary(it.url, {}, 20000).then(apply, function () { return false; });
      });
  }

  function isCovered(url) {
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      if (it.url === url) return true;
      if (it.variants && it.variants.length) {
        for (var j = 0; j < it.variants.length; j++) {
          if (it.variants[j].url === url) return true;
        }
      }
      if (it.covered && it.covered.indexOf(url) >= 0) return true;
    }
    return false;
  }

  function capture(rawUrl, meta) {
    if (IS_WORKER) return;
    if (!settings.enabled) return;
    meta = meta || {};
    var base = meta.pageUrl || (IS_BROWSER ? location.href : undefined);
    var c = classifyUrl(rawUrl, base);
    if (!c) return;
    if (c.kind === 'hls' && !settings.captureM3u8) return;
    if (c.kind === 'file' && !settings.captureMp4) return;

    if (IS_BROWSER && !IS_TOP) {
      try {
        window.top.postMessage({
          __mms: 1,
          type: 'capture',
          url: c.url,
          pageUrl: meta.pageUrl || location.href,
          title: meta.title || document.title
        }, '*');
      } catch (e) {}
      return;
    }

    if (state.seen[c.url] || isCovered(c.url)) return;
    // X 会把同一条推文的播放列表用不同的 query 反复塞给页面，按 URL 去重挡不住；
    // 一页能抓到几十条，所以同一组只留一条：已经有 master 的直接跳过，
    // 还没解析出结果的就把 URL 换成新抓到的，让它有机会换成带档位的 master。
    var gk = groupKeyOf(c.url);
    // 这一页的视频在滚动时会卸载，permalink 只有它还在 DOM 里的时候对得上；
    // 每次重新抓到同一组时顺手补一次，老条目才有机会拿到名字。
    var mapUrl = gk ? tweetUrlForMedia(String(gk).replace(/^tw-/, '')) : '';
    if (gk) {
      for (var gi = 0; gi < queue.length; gi++) {
        var ex = queue[gi];
        if (ex.groupKey !== gk || ex === undefined) continue;
        if (!ex.tweetUrl && mapUrl) { ex.tweetUrl = mapUrl; ex.titleTried = 0; saveQueue(); }
        if (ex.variants && ex.variants.length) return;
        if (ex.kind === c.kind && ex.url === c.url) return;
        ex.url = c.url;
        ex.kind = c.kind;
        ex.status = 'pending';
        ex.error = '';
        scheduleResolve(ex);
        render();
        return;
      }
    }
    state.seen[c.url] = 1;

    var item = makeItem(c.url, c.kind, meta);
    queue.unshift(item);
    trimQueue();
    saveQueue();
    scheduleResolve(item);
    render();
  }

  // iframe 里的播放器和跨域的下载中转页都往顶层窗口 postMessage 条目，
  // 打开/关闭同一个下载任务也走这条通道。
  function relayToTop(msg) {
    try {
      window.top.postMessage(Object.assign({ __mms: 1 }, msg), '*');
    } catch (e) {}
  }

  function onWindowMessage(e) {
    var d = e && e.data;
    if (!d || d.__mms !== 1) return;
    if (d.type === 'capture' && typeof d.url === 'string') {
      capture(d.url, {
        pageUrl: typeof d.pageUrl === 'string' ? d.pageUrl : '',
        title: typeof d.title === 'string' ? d.title : '',
        pageKey: pageKeyOf(location.href)
      });
      return;
    }
    if (d.type === 'ensure') { pumpWorker(); return; }
    if (d.type === 'kick') { runWorkerTick(); }
  }

  function scanMedia() {
    if (!IS_BROWSER) return;
    try {
      var nodes = document.querySelectorAll('video, audio, source');
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n.src) capture(n.src, {});
        if (n.currentSrc && n.currentSrc !== n.src) capture(n.currentSrc, {});
      }
    } catch (e) {}
  }

  function installHooks() {
    if (!IS_BROWSER || state.hooked) return;
    state.hooked = true;

    try {
      var origFetch = window.fetch;
      if (typeof origFetch === 'function') {
        window.fetch = function (input, init) {
          try {
            var u = typeof input === 'string' ? input : (input && input.url);
            if (u) capture(u, {});
          } catch (e) {}
          return origFetch.apply(this, arguments);
        };
      }
    } catch (e) {}

    try {
      var XHR = window.XMLHttpRequest;
      if (XHR && XHR.prototype && XHR.prototype.open) {
        var origOpen = XHR.prototype.open;
        XHR.prototype.open = function (method, url) {
          try { if (url) capture(url, {}); } catch (e) {}
          return origOpen.apply(this, arguments);
        };
      }
    } catch (e) {}

    try {
      if (window.PerformanceObserver) {
        var po = new PerformanceObserver(function (list) {
          var entries = list.getEntries();
          for (var i = 0; i < entries.length; i++) {
            try { if (entries[i].name) capture(entries[i].name, {}); } catch (e) {}
          }
        });
        po.observe({ type: 'resource', buffered: true });
      }
    } catch (e) {}

    try {
      document.addEventListener('loadedmetadata', function (ev) {
        var t = ev.target;
        if (t && (t.tagName === 'VIDEO' || t.tagName === 'AUDIO')) lastMediaNode = t;
        if (t && t.src) capture(t.src, {});
        if (t && t.currentSrc) capture(t.currentSrc, {});
        if (t && isFinite(t.duration) && t.duration > 0) {
          adoptDuration(t.currentSrc || t.src, t.duration);
        }
      }, true);
      // 直链 mp4 不走 m3u8，时长只能从播放器本身拿；否则面板上就是空白或瞎凑的数。
      document.addEventListener('durationchange', function (ev) {
        var t = ev.target;
        if (t && isFinite(t.duration) && t.duration > 0) adoptDuration(t.currentSrc || t.src, t.duration);
      }, true);
    } catch (e) {}

    try {
      window.addEventListener('pagehide', flushQueue, false);
    } catch (e) {}
  }

  // 播放器已经解码出时长，直接采用；同一 URL 的条目跟着改，比猜分片数准得多。
  function adoptDuration(url, seconds) {
    if (!url || !(seconds > 0)) return false;
    var clean = String(url).split('#')[0];
    var changed = false;
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      if (it.kind !== 'file') continue;
      if (it.url !== clean && String(it.url).split('?')[0] !== clean.split('?')[0]) continue;
      if (Math.abs((Number(it.duration) || 0) - seconds) < 0.6) continue;
      it.duration = Math.round(seconds * 10) / 10;
      it.needDuration = 0;
      changed = true;
    }
    if (changed) { saveQueue(); render(); }
    return changed;
  }

  function gmXhr(options) {
    return new Promise(function (resolve, reject) {
      var method = options.method || 'GET';
      var headers = options.headers || {};
      var timeout = options.timeout || 20000;
      // 扩展自己的 timeout 不保证会回调（真机上见过既不 onload 也不 ontimeout 的情况），
      // 那样这个 Promise 永远不结算，两条解析槽会被一起占死。外层再掐一道。
      var settled = false;
      var guard = setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error('请求超时'));
      }, timeout + 5000);
      var ok = function (value) {
        if (settled) return;
        settled = true;
        clearTimeout(guard);
        resolve(value);
      };
      var bad = function (err) {
        if (settled) return;
        settled = true;
        clearTimeout(guard);
        reject(err);
      };
      // 脚本猫的 GM 通道会连站点 cookie 一起发出去；X 认得登录态，回的是一整页 SPA 空壳，
      // 里面没有 og 标签。要拿预览页就得强制走 fetch，那边 credentials 说了算。
      if (typeof GM_xmlhttpRequest === 'function' && !options.forceFetch) {
        GM_xmlhttpRequest({
          method: method,
          url: options.url,
          headers: headers,
          data: options.data,
          timeout: timeout,
          withCredentials: options.withCredentials !== false,
          onload: function (res) {
            ok({ status: res.status, text: res.responseText || '', headers: res.responseHeaders || '' });
          },
          onerror: function () { bad(new Error('网络错误')); },
          ontimeout: function () { bad(new Error('请求超时')); },
          onabort: function () { bad(new Error('已取消')); }
        });
        return;
      }
      // 没有 GM_xmlhttpRequest 时只剩 fetch：跨域带 credentials 会被 CORS 直接拒掉
      // （"Failed to fetch"，拿到 X 的播放列表时每次必挂），同源才带 cookie。
      // fetch 本身没有超时，请求卡住时 Promise 永远不结算，两条解析槽会一起哑掉、
      // 队列里留两条 pending 再也不动；必须自己掐。
      var ctrl = null;
      var timer = null;
      try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
      timer = setTimeout(function () {
        if (ctrl) { try { ctrl.abort(); } catch (e) {} }
        reject(new Error('请求超时'));
      }, timeout);
      fetch(options.url, {
        method: method,
        headers: fetchHeaders(headers),
        body: options.data,
        credentials: options.credentials || 'same-origin',
        // X 对同一地址按有没有登录态回两种页面（预览页 / 一整页 SPA 空壳），响应里却不带 Vary，
        // 带 cookie 的那份会被 HTTP 缓存按地址复用，之后不带 cookie 的请求也拿到空壳。
        cache: options.cache || 'default',
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        return res.text().then(function (txt) {
          clearTimeout(timer);
          ok({ status: res.status, text: txt, headers: '' });
        });
      }).catch(function (err) {
        clearTimeout(timer);
        bad(err && err.name === 'AbortError' ? new Error('请求超时') : err);
      });
    });
  }

  // Referer 在 fetch 里是禁止的头（浏览器会静默丢掉或直接报 Failed to fetch），
  // 拉片时不要带；防盗链需要它能走 GM_xmlhttpRequest，那边单独传。
  function requestHeaders(item) {
    var h = {};
    if (IS_BROWSER && navigator && navigator.userAgent) h['User-Agent'] = navigator.userAgent;
    return h;
  }

  // Referer/Origin/Cookie 在 fetch 里属于禁止头，带上会直接变成 "Failed to fetch"；
  // 只有走 GM_xmlhttpRequest 时才加。
  var FETCH_FORBIDDEN = { referer: 1, origin: 1, cookie: 1, host: 1 };

  function gmHeaders(item) {
    var h = requestHeaders(item);
    if (item && item.pageUrl) h.Referer = item.pageUrl;
    return h;
  }

  function fetchHeaders(headers) {
    var out = {};
    for (var k in headers) {
      if (!Object.prototype.hasOwnProperty.call(headers, k)) continue;
      if (FETCH_FORBIDDEN[String(k).toLowerCase()]) continue;
      out[k] = headers[k];
    }
    return out;
  }

  function removeItem(id, silent) {
    buryIds([id]);
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].id === id) {
        queue.splice(i, 1);
        break;
      }
    }
    delete state.sel[id];
    saveQueue();
    if (!silent) render();
  }

  function resolveItem(item) {
    if (item.status !== 'pending') return Promise.resolve();
    if (item.kind === 'file') {
      item.status = 'ready';
      saveQueue();
      render();
      return Promise.resolve();
    }
    item.status = 'resolving';
    render();
    return gmXhr({ url: item.url, headers: gmHeaders(item), timeout: 15000 })
      .then(function (res) {
        if (res.status < 200 || res.status >= 300) throw new Error('HTTP ' + res.status);
        var parsed = parseM3U8(res.text, item.url);
        if (parsed.type === 'unknown') throw new Error('不是有效的 m3u8');
        item.variants = parsed.variants;
        item.audios = parsed.audios || [];
        item.subs = parsed.subs || [];
        item.encrypted = parsed.encrypted;
        item.duration = parsed.duration;
        item.segments = parsed.segments;
        item.status = 'ready';
        item.error = '';
        // 抓到时页面多半还没把推文正文渲染出来，解析这几百毫秒之后再补一次名字。
        if (!item.properTitle && (item.nameWeak || item.nameFallback)) {
          var lateOwn = titleForGroup(item.groupKey);
          if (lateOwn) setGroupTitle(item, lateOwn, 'text');
          else if (!manyVideos()) {
            var latePage = pageTitleRawFiltered();
            if (latePage) setGroupTitle(item, latePage, 'page');
          }
        }
        // 分离音轨（EXT-X-MEDIA TYPE=AUDIO 带 URI）意味着分片里只有画面：单路 Transmuxer 合不出声音，只能标出来。
        var chosenAudioGroup = '';
        var pickedVariant = item.variants[Number(item.picked) || 0];
        if (pickedVariant && pickedVariant.audioGroup) chosenAudioGroup = pickedVariant.audioGroup;
        var sepAudio = null;
        for (var ai = 0; ai < item.audios.length; ai++) {
          if (!chosenAudioGroup || item.audios[ai].group === chosenAudioGroup) { sepAudio = item.audios[ai]; break; }
        }
        item.audioSep = !!sepAudio;
        item.audioUrl = sepAudio ? sepAudio.url : '';
        if (parsed.type === 'master') {
          item.covered = parsed.variants.map(function (v) { return v.url; });
          var coveredPaths = item.covered.map(function (u) { return String(u).split('?')[0]; });
          for (var i = queue.length - 1; i >= 0; i--) {
            var other = queue[i];
            if (other === item) continue;
            var dup = item.covered.indexOf(other.url) >= 0;
            // X 的每条推文只有一个视频，同组的其余播放列表都是它的档位或音轨；
            // 页面给档位换过 query，URL 比对兜不住，同组一律收掉。
            if (!dup && item.groupKey && other.groupKey === item.groupKey && other.kind === 'hls') {
              dup = coveredPaths.indexOf(String(other.url).split('?')[0]) >= 0 || !(other.variants && other.variants.length);
            }
            if (dup) {
              queue.splice(i, 1);
              delete state.sel[other.id];
            }
          }
          // master 本身不带 EXTINF，时长只能落到档位播放列表里；不补这一步，面板先显示 0 或音轨时长，
          // 下载合并时又被真实时长覆盖，用户看到的就是「时长乱跳」。
          var top = parsed.variants[Number(item.picked) || 0] || parsed.variants[0];
          if (top && !(item.duration > 0)) {
            // 页面刚起来时这一发经常被挤掉；失败了不留痕迹，下一轮补回来。
            return gmXhr({ url: top.url, headers: gmHeaders(item), timeout: 15000 })
              .then(function (res2) {
                if (res2.status < 200 || res2.status >= 300) {
                  item.needDuration = 1;
                  return;
                }
                var sub = parseM3U8(res2.text, top.url);
                if (sub.duration > 0) { item.duration = sub.duration; item.needDuration = 0; }
                else item.needDuration = 1;
              })
              .catch(function () { item.needDuration = 1; });
          }
        }
      })
      .then(function () {
        if (settings.minDuration > 0 && item.duration > 0 && item.duration < settings.minDuration) {
          removeItem(item.id, true);
        }
      })
      .catch(function (err) {
        // 页面刚载入时并发拉播放列表容易被抢断，重试两次再判失败。
        item.tries = (item.tries || 0) + 1;
        if (item.tries <= 2) {
          item.status = 'pending';
          item.error = '';
          setTimeout(function () {
            if (item.status === 'pending') scheduleResolve(item);
          }, 1200 * item.tries);
          return;
        }
        item.tries = 0;
        item.status = 'error';
        item.error = (err && err.message) ? err.message : '解析失败';
      })
      .then(function () {
        saveQueue();
        render();
      });
  }

  function scheduleResolve(item) {
    if (!settings.autoResolve) return;
    resolvePending.push(item);
    pumpResolve();
  }

  function hasWanted() {
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].want) return true;
    }
    return false;
  }

  // 抓到时页面可能马上就被关掉，解析没跑完就停在 pending；只要还有任何一个页面载着脚本，就把它捡起来跑。
  function resumePendingResolve() {
    if (!settings.autoResolve) return;
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      if (it.kind === 'hls' && it.status === 'pending') scheduleResolve(it);
    }
  }

  // 旧版本拉播放列表时会在跨域上带 credentials，必然 "Failed to fetch"，条目就永久卡在 error。
  // 每次载入给一次重试机会，不然后台页永远下载不了这些老条目。
  function retryErrored() {
    if (!settings.autoResolve) return;
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      if (it.kind !== 'hls' || it.status !== 'error') continue;
      if (it.variants && it.variants.length) continue;
      it.status = 'pending';
      it.error = '';
      it.tries = 0;
      scheduleResolve(it);
    }
  }

  // 补时长：master 本身不带 EXTINF，时长只落在档位播放列表里。抓的那一刻页面往往还在
  // 加载，这一发经常失败；只补一次就永远显示 0，所以要挑回来重试。
  var durationBusy = false;
  function fillMissingDurations() {
    if (durationBusy || !settings.autoResolve) return;
    var target = null;
    var fileTarget = null;
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      if (it.status !== 'ready') continue;
      if (it.duration > 0) { if (it.needDuration) it.needDuration = 0; continue; }
      if (it.kind === 'file') { if (!fileTarget) fileTarget = it; continue; }
      var v = (it.variants || [])[Number(it.picked) || 0] || (it.variants || [])[0];
      if (!v || !v.url) continue;
      target = { item: it, url: v.url };
      break;
    }
    if (!target) {
      if (!fileTarget) return;
      durationBusy = true;
      fillFileDuration(fileTarget).then(function (changed) {
        durationBusy = false;
        if (changed) { saveQueue(); render(); }
      });
      return;
    }
    durationBusy = true;
    var it2 = target.item;
    gmXhr({ url: target.url, headers: gmHeaders(it2), timeout: 15000 })
      .then(function (res) {
        if (res.status < 200 || res.status >= 300) return;
        var sub = parseM3U8(res.text, target.url);
        if (sub.duration > 0) { it2.duration = sub.duration; it2.needDuration = 0; saveQueue(); render(); }
      })
      .catch(function () {})
      .then(function () { durationBusy = false; });
  }

  // 解析槽只有两个，任何一个 Promise 不结算都会让整个队列停摆（真机上看到过两条
  // pending 一直不动、tries 还是 0）。这里按时间判死，超时就当它已经结束。
  var resolveSince = 0;

  function pumpResolve() {
    if (resolvingCount > 0) {
      if (!resolveSince) resolveSince = Date.now();
      else if (Date.now() - resolveSince > 90000) {
        resolvingCount = 0;
        resolveSince = 0;
      }
    } else {
      resolveSince = 0;
    }
    while (resolvingCount < 2 && resolvePending.length) {
      var it = resolvePending.shift();
      if (!it || it.status !== 'pending') continue;
      resolvingCount++;
      resolveItem(it).then(function () {
        resolvingCount--;
        pumpResolve();
      }, function () {
        resolvingCount--;
        pumpResolve();
      });
    }
  }

  var CSS = [
    ':host{all:initial}',
    '*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}',
    '.wrap{position:fixed;inset:0;pointer-events:none;z-index:2147483646;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans SC",sans-serif;font-size:14px;line-height:1.45;color:var(--fg)}',
    '.wrap{--bg:#ffffff;--fg:#16181d;--muted:#6b7280;--line:rgba(0,0,0,.09);--card:#f4f5f7;--accent:#2563eb;--danger:#dc2626;--ok:#059669;--warn:#d97706}',
    '@media (prefers-color-scheme:dark){.wrap{--bg:#16181d;--fg:#eef0f4;--muted:#9aa1ad;--line:rgba(255,255,255,.12);--card:#22252c;--accent:#3b82f6;--danger:#f87171;--ok:#34d399;--warn:#fbbf24}}',
    '.wrap[data-theme=light]{--bg:#ffffff;--fg:#16181d;--muted:#6b7280;--line:rgba(0,0,0,.09);--card:#f4f5f7;--accent:#2563eb;--danger:#dc2626;--ok:#059669;--warn:#d97706}',
    '.wrap[data-theme=dark]{--bg:#16181d;--fg:#eef0f4;--muted:#9aa1ad;--line:rgba(255,255,255,.12);--card:#22252c;--accent:#3b82f6;--danger:#f87171;--ok:#34d399;--warn:#fbbf24}',
    '.bubble{position:fixed;right:14px;bottom:calc(18px + env(safe-area-inset-bottom));width:52px;height:52px;border-radius:26px;border:none;background:var(--accent);color:#fff;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-direction:column;pointer-events:auto;box-shadow:0 6px 18px rgba(0,0,0,.28);cursor:pointer}',
    '.bubble.hide{display:none}',
    '.bubble .n{font-size:15px;line-height:1}',
    '.bubble .u{font-size:9px;line-height:1;opacity:.85;margin-top:2px}',
    '.backdrop{position:fixed;inset:0;background:rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:opacity .2s}',
    '.backdrop.on{opacity:1;pointer-events:auto}',
    '.sheet{position:fixed;left:0;right:0;bottom:0;max-height:86vh;display:flex;flex-direction:column;background:var(--bg);border-radius:18px 18px 0 0;transform:translateY(112%);transition:transform .24s ease;pointer-events:auto;box-shadow:0 -8px 30px rgba(0,0,0,.35);padding-bottom:env(safe-area-inset-bottom)}',
    '.sheet.on{transform:translateY(0)}',
    '.sheet.top{top:0;bottom:auto;border-radius:0 0 18px 18px;transform:translateY(-112%);box-shadow:0 8px 30px rgba(0,0,0,.35);padding-top:env(safe-area-inset-top);padding-bottom:0}',
    '.sheet.top.on{transform:translateY(0)}',
    '.bubble.top{top:calc(14px + env(safe-area-inset-top));bottom:auto}',
    '.toast.top{top:calc(84px + env(safe-area-inset-top));bottom:auto;transform:translate(-50%,-14px)}',
    '.toast.top.on{transform:translate(-50%,0)}',
    '.bar{height:3px;border-radius:2px;background:var(--line);margin-top:5px;overflow:hidden}',
    '.bar i{display:block;height:100%;background:var(--accent);transition:width .2s}',
    '.pick{flex:1 1 auto;display:block;min-width:0;width:100%;height:28px;min-height:0;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--fg);font-size:12px;padding:0 6px}',
    '.grab{width:36px;height:4px;border-radius:2px;background:var(--line);margin:8px auto 2px}',
    '.head{display:flex;align-items:center;justify-content:space-between;padding:4px 16px 6px}',
    '.head .t{font-size:16px;font-weight:700}',
    '.head .x{width:40px;height:40px;border:none;background:transparent;color:var(--muted);font-size:24px;line-height:1;cursor:pointer}',
    '.head .hactions{display:flex;align-items:center;gap:4px}',
    '.head .hbtn{min-height:36px;padding:0 12px;border-radius:10px;border:1px solid var(--line);background:transparent;color:var(--muted);font-size:13px;cursor:pointer}',
    '.tabs{display:flex;gap:6px;padding:0 14px 10px}',
    '.tab{flex:1;min-height:40px;border:none;border-radius:10px;background:transparent;color:var(--muted);font-size:14px;font-weight:600;cursor:pointer}',
    '.tab.on{background:var(--card);color:var(--fg)}',
    '.body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 14px 10px}',
    '.item{background:var(--card);border-radius:12px;padding:5px 10px 4px;margin-bottom:6px}',
    '.r1{display:flex;gap:8px;align-items:center}',
    '.ck{flex:0 0 auto;width:32px;height:32px;display:flex;align-items:center;justify-content:center;margin:-3px -6px -3px -8px}',
    '.ck input{width:20px;height:20px;accent-color:var(--accent)}',
    '.meta{flex:1;min-width:0}',
    '.nm{font-weight:600;word-break:break-all;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}',
    '.sub{color:var(--muted);font-size:12px;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.sub2{display:flex;align-items:center;min-height:28px;color:var(--muted);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.badge{display:inline-block;padding:1px 6px;border-radius:6px;font-size:11px;margin-right:6px;background:var(--bg);color:var(--muted)}',
    '.badge.hls{color:var(--accent)}',
    '.badge.err{color:var(--danger)}',
    '.badge.enc{color:var(--warn)}',
    '.badge.ok{color:var(--ok)}',
    '.nmrow{display:flex;align-items:center;gap:6px}',
    '.nmrow .nm{flex:1;min-width:0}',
    '.web{flex:0 0 auto;min-height:26px;padding:0 8px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--muted);font-size:11px;cursor:pointer}',
    '.r2{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px}',
    '.r2 .btn{flex:1 1 0;min-width:0;min-height:30px;padding:0 6px;border-radius:8px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.btn{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--fg);font-size:14px;cursor:pointer}',
    '.btn.pri{background:var(--accent);border-color:transparent;color:#fff}',
    '.btn.danger{color:var(--danger)}',
    '.btn:disabled{opacity:.45}',
    '.empty{padding:36px 16px;text-align:center;color:var(--muted);font-size:13px}',
'.fault{display:flex;align-items:center;gap:8px;margin:8px 12px;padding:8px 10px;border-radius:8px;background:rgba(217,119,6,.14);color:var(--warn);font-size:12px;line-height:1.4}',
'.fault span{flex:1 1 auto;min-width:0;word-break:break-all}',
'.fbtn{flex:0 0 auto;height:26px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:inherit;font-size:12px;font-family:inherit}',
    '.batchbar{display:none;gap:8px;padding:8px 14px 10px;border-top:1px solid var(--line);flex-wrap:wrap}',
    '.batchbar.on{display:flex}',
    '.batchbar .btn{flex:1;min-width:84px;min-height:44px;font-size:13px}',
    '.set{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 2px;border-bottom:1px solid var(--line)}',
    '.set .lab{font-size:14px}',
    '.set .hint{color:var(--muted);font-size:12px;margin-top:1px}',
    '.set input[type=number],.set input[type=text],.set input[type=password],.set select{min-height:40px;min-width:110px;max-width:60%;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--fg);padding:0 10px;font-size:14px}',
    '.sw{position:relative;flex:0 0 auto;width:50px;height:30px}',
    '.sw input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}',
    '.sw .tr{position:absolute;inset:0;border-radius:15px;background:var(--line);transition:background .18s;pointer-events:none}',
    '.sw .tr:after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:12px;background:#fff;transition:transform .18s;box-shadow:0 1px 3px rgba(0,0,0,.3)}',
    '.sw input:checked + .tr{background:var(--accent)}',
    '.sw input:checked + .tr:after{transform:translateX(20px)}',
    '.wstat{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;background:var(--bg);color:var(--fg);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans SC",sans-serif;font-size:14px;padding:24px;text-align:center}',
    '.wstat .wt{font-size:17px;font-weight:700}',
    '.wstat .wd{color:var(--muted);font-size:13px;word-break:break-all;max-width:80vw}',
    '.wstat .wfoot{margin-top:4px}',
    '.wstat .wlist{width:min(560px,92vw);max-height:70vh;overflow-y:auto;text-align:left;display:flex;flex-direction:column;gap:6px;padding:2px}',
    '.wstat .tsec{color:var(--muted);font-size:12px;margin:10px 2px 2px}',
    '.wstat .tempty{color:var(--muted);font-size:12px;padding:10px 2px}',
    '.wstat .trow{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:10px;background:var(--card)}',
    '.wstat .trow.fin{opacity:.72}',
    '.wstat .trow.bad{outline:1px solid var(--danger)}',
    '.wstat .tmain{flex:1 1 auto;min-width:0}',
    '.wstat .tnm{font-size:13px;font-weight:600;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.wstat .tmeta{color:var(--muted);font-size:12px;margin-top:2px;word-break:break-all}',
    '.wstat .trow.bad .tmeta{color:var(--danger)}',
    '.wstat .tbar{margin-top:6px;height:3px;border-radius:2px;background:var(--line);overflow:hidden}',
    '.wstat .tbar i{display:block;height:100%;background:var(--accent);transition:width .2s}',
    '.wstat .tbtn{flex:0 0 auto;height:30px;padding:0 10px;border:0;border-radius:8px;background:var(--line);color:var(--fg);font-size:12px;font-family:inherit}',
    '.toast{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translate(-50%,14px);max-width:86vw;padding:10px 16px;border-radius:12px;background:rgba(20,22,26,.94);color:#fff;font-size:13px;opacity:0;pointer-events:none;transition:opacity .18s,transform .18s;word-break:break-all}',
    '.toast.on{opacity:1;transform:translate(-50%,0)}',
    '.foot{color:var(--muted);font-size:11px;text-align:center;padding:4px 0 10px}'
  ].join('\n');

  function bytesText(n) {
    var v = Number(n) || 0;
    if (v < 1024) return v + ' B';
    if (v < 1024 * 1024) return (v / 1024).toFixed(1) + ' KB';
    if (v < 1024 * 1024 * 1024) return (v / 1024 / 1024).toFixed(1) + ' MB';
    return (v / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }

  function toU8(buf) {
    if (!buf) return new Uint8Array(0);
    if (typeof buf === 'string') return new Uint8Array(0);
    if (buf instanceof Uint8Array) return buf;
    if (buf.byteLength !== undefined && buf.byteOffset !== undefined && buf.buffer) {
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    try { return new Uint8Array(buf); } catch (e) { return new Uint8Array(0); }
  }

  function u8ToHex(u8) {
    var out = '';
    for (var i = 0; i < u8.length; i++) out += (u8[i] < 16 ? '0' : '') + u8[i].toString(16);
    return out;
  }

  function hexToU8(hex) {
    var s = String(hex || '').replace(/^0x/i, '');
    if (s.length % 2) s = '0' + s;
    var out = new Uint8Array(s.length / 2);
    for (var i = 0; i < out.length; i++) {
      var b = parseInt(s.substr(i * 2, 2), 16);
      out[i] = isFinite(b) ? b : 0;
    }
    return out;
  }

  function seqToIv(seq) {
    var iv = new Uint8Array(16);
    var n = Math.max(0, Number(seq) || 0);
    for (var i = 15; i >= 0 && n > 0; i--) {
      iv[i] = n % 256;
      n = Math.floor(n / 256);
    }
    return iv;
  }


  // ---- AES-128-CBC ----
  // crypto.subtle 只在安全上下文（https / localhost / file）提供；http:// 站点上它不存在，
  // 而这类站点又最常见 AES-128 加密的 HLS，所以这里带一份纯 JS 实现兜底。
  function aesTables() {
    var exp = new Uint8Array(512), log = new Uint8Array(256), sbox = new Uint8Array(256), inv = new Uint8Array(256);
    var x = 1, i, b, s;
    for (i = 0; i < 255; i++) {
      exp[i] = x; log[x] = i;
      x ^= (x << 1);
      if (x & 0x100) x ^= 0x11b;
      x &= 0xff;
    }
    for (i = 0; i < 256; i++) exp[255 + i] = exp[i];
    function mul(a, c) { return (a === 0 || c === 0) ? 0 : exp[log[a] + log[c]]; }
    function rotl8(v, n) { return ((v << n) | (v >>> (8 - n))) & 0xff; }
    sbox[0] = 0x63;
    for (i = 1; i < 256; i++) {
      b = exp[255 - log[i]];
      s = b ^ rotl8(b, 1) ^ rotl8(b, 2) ^ rotl8(b, 3) ^ rotl8(b, 4) ^ 0x63;
      sbox[i] = s & 0xff;
    }
    for (i = 0; i < 256; i++) inv[sbox[i]] = i;
    return { sbox: sbox, inv: inv, mul: mul };
  }

  var AES_T = null;
  function aesT() {
    if (!AES_T) AES_T = aesTables();
    return AES_T;
  }

  function aesExpandKey(key) {
    var T = aesT();
    var nk = 4, nr = 10, w = new Uint8Array(16 * (nr + 1));
    var i, rcon = 1, t = new Uint8Array(4), sbox = T.sbox;
    w.set(key, 0);
    for (i = nk; i < 4 * (nr + 1); i++) {
      t[0] = w[(i - 1) * 4]; t[1] = w[(i - 1) * 4 + 1]; t[2] = w[(i - 1) * 4 + 2]; t[3] = w[(i - 1) * 4 + 3];
      if (i % nk === 0) {
        var tmp = t[0];
        t[0] = sbox[t[1]] ^ rcon; t[1] = sbox[t[2]]; t[2] = sbox[t[3]]; t[3] = sbox[tmp];
        rcon = T.mul(rcon, 2);
      }
      for (var j = 0; j < 4; j++) w[i * 4 + j] = w[(i - nk) * 4 + j] ^ t[j];
    }
    return w;
  }

  function aesDecryptBlock(w, block) {
    var T = aesT();
    var s = new Uint8Array(block), r;
    function addRoundKey(round) { for (var k = 0; k < 16; k++) s[k] ^= w[round * 16 + k]; }
    function invSubBytes() { for (var k = 0; k < 16; k++) s[k] = T.inv[s[k]]; }
    function invShiftRows() {
      var t = new Uint8Array(s);
      s[1] = t[13]; s[5] = t[1]; s[9] = t[5]; s[13] = t[9];
      s[2] = t[10]; s[6] = t[14]; s[10] = t[2]; s[14] = t[6];
      s[3] = t[7]; s[7] = t[11]; s[11] = t[15]; s[15] = t[3];
    }
    function invMixColumns() {
      for (var c = 0; c < 4; c++) {
        var a0 = s[c * 4], a1 = s[c * 4 + 1], a2 = s[c * 4 + 2], a3 = s[c * 4 + 3];
        s[c * 4] = T.mul(a0, 14) ^ T.mul(a1, 11) ^ T.mul(a2, 13) ^ T.mul(a3, 9);
        s[c * 4 + 1] = T.mul(a0, 9) ^ T.mul(a1, 14) ^ T.mul(a2, 11) ^ T.mul(a3, 13);
        s[c * 4 + 2] = T.mul(a0, 13) ^ T.mul(a1, 9) ^ T.mul(a2, 14) ^ T.mul(a3, 11);
        s[c * 4 + 3] = T.mul(a0, 11) ^ T.mul(a1, 13) ^ T.mul(a2, 9) ^ T.mul(a3, 14);
      }
    }
    addRoundKey(10);
    for (r = 9; r >= 1; r--) {
      invShiftRows(); invSubBytes(); addRoundKey(r); invMixColumns();
    }
    invShiftRows(); invSubBytes(); addRoundKey(0);
    return s;
  }

  function stripPkcs7(buf) {
    if (!buf.length) return buf;
    var pad = buf[buf.length - 1];
    if (pad > 16 || pad < 1) return buf;
    for (var i = buf.length - pad; i < buf.length; i++) {
      if (buf[i] !== pad) return buf;
    }
    return buf.subarray(0, buf.length - pad);
  }

  function aesCbcDecrypt(key, iv, data) {
    var w = aesExpandKey(key);
    var out = new Uint8Array(data.length);
    var prev = new Uint8Array(iv);
    for (var off = 0; off + 16 <= data.length; off += 16) {
      var block = new Uint8Array(16);
      for (var k = 0; k < 16; k++) block[k] = data[off + k];
      var plain = aesDecryptBlock(w, block);
      for (k = 0; k < 16; k++) out[off + k] = plain[k] ^ prev[k];
      prev = block;
    }
    return stripPkcs7(out);
  }

  function gmXhrBinary(url, headers, timeout) {
    return new Promise(function (resolve, reject) {
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'GET',
          url: url,
          headers: headers || {},
          timeout: timeout || 30000,
          responseType: 'arraybuffer',
          withCredentials: true,
          onload: function (res) { resolve({ status: res.status, buffer: res.response }); },
          onerror: function () { reject(new Error('网络错误')); },
          ontimeout: function () { reject(new Error('请求超时')); },
          onabort: function () { reject(new Error('已取消')); }
        });
        return;
      }
      var ctrl = null;
      try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
      var timer = setTimeout(function () {
        if (ctrl) { try { ctrl.abort(); } catch (e) {} }
        reject(new Error('请求超时'));
      }, timeout || 30000);
      fetch(url, { headers: fetchHeaders(headers || {}), credentials: 'same-origin', signal: ctrl ? ctrl.signal : undefined })
        .then(function (res) {
          return res.arrayBuffer().then(function (buf) {
            clearTimeout(timer);
            resolve({ status: res.status, buffer: buf });
          });
        })
        .catch(function (err) {
          clearTimeout(timer);
          reject(err && err.name === 'AbortError' ? new Error('请求超时') : err);
        });
    });
  }

  // 媒体播放列表（含分片、密钥、init 段）。parseM3U8 只出统计，这里出可下载的细节。
  function parseSegments(text, baseUrl) {
    var out = { segments: [], map: '', duration: 0, type: 'unknown' };
    if (!text || typeof text !== 'string') return out;
    var lines = text.split(/\r?\n/);
    var seq = 0;
    var curKey = null;
    var dur = 0;
    var pending = 0;
    var sawInf = false;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (line.indexOf('#EXT-X-MEDIA-SEQUENCE:') === 0) {
        var s = parseInt(line.slice(line.indexOf(':') + 1), 10);
        if (isFinite(s)) seq = s;
      } else if (line.indexOf('#EXT-X-KEY:') === 0) {
        var ka = parseAttrs(line.slice(line.indexOf(':') + 1));
        var method = String(ka.METHOD || '').toUpperCase();
        curKey = (method && method !== 'NONE' && ka.URI)
          ? { method: method, uri: resolveUrl(ka.URI, baseUrl), iv: ka.IV || '' }
          : null;
      } else if (line.indexOf('#EXT-X-MAP:') === 0) {
        var ma = parseAttrs(line.slice(line.indexOf(':') + 1));
        if (ma.URI) out.map = resolveUrl(ma.URI, baseUrl);
      } else if (line.indexOf('#EXTINF:') === 0) {
        sawInf = true;
        pending = parseFloat(line.slice(line.indexOf(':') + 1)) || 0;
        dur += pending;
      } else if (line.charAt(0) !== '#') {
        out.segments.push({ url: resolveUrl(line, baseUrl), duration: pending, seq: seq, key: curKey });
        seq++;
        pending = 0;
      }
    }
    out.duration = Math.round(dur * 10) / 10;
    out.type = out.map ? 'fmp4' : (sawInf ? 'ts' : 'unknown');
    return out;
  }

  function pickVariantUrl(item) {
    var idx = Number(item.picked) || 0;
    if (item.variants && item.variants.length && item.variants[idx] && item.variants[idx].url) {
      return item.variants[idx].url;
    }
    return item.url;
  }

  var aesKeyCache = {};

  function loadKeyBytes(url, headers) {
    if (aesKeyCache[url]) return Promise.resolve(aesKeyCache[url]);
    return gmXhrBinary(url, headers, 15000).then(function (res) {
      if (res.status < 200 || res.status >= 300) throw new Error('取密钥失败 HTTP ' + res.status);
      var raw = toU8(res.buffer);
      if (!raw.length) throw new Error('密钥为空');
      aesKeyCache[url] = raw;
      return raw;
    });
  }

  function decryptAes128(keyBytes, iv, data) {
    var subtle = IS_BROWSER && window.crypto ? window.crypto.subtle : null;
    if (subtle && typeof subtle.importKey === 'function') {
      try {
        return subtle.importKey('raw', keyBytes, { name: 'AES-CBC' }, false, ['decrypt'])
          .then(function (key) {
            return subtle.decrypt({ name: 'AES-CBC', iv: iv }, key, data);
          })
          .then(function (plain) { return new Uint8Array(plain); });
      } catch (e) {
        // 少数环境暴露了 subtle 却拒绝调用（老 WebView），继续走纯 JS。
        log('subtle 不可用，改用纯 JS 解密', e);
      }
    }
    return Promise.resolve().then(function () {
      return aesCbcDecrypt(keyBytes, iv, data);
    });
  }

  // 片源站点的长尾延迟很重：255 片里总有几片要三十秒以上，不重试就会整片被判失败。
  function retryLater(fn, left) {
    return fn().catch(function (err) {
      if (left <= 0) throw err;
      return retryLater(fn, left - 1);
    });
  }

  // 用户点了取消之后，还没发出去的请求不该再发：重试和并发槽位都会先看一眼这个标记。
  function cancelled(item) {
    return !!(item && item.dl && (item.dl.state === 'error' || item.dl.abort));
  }

  function loadSegment(seg, item) {
    return retryLater(function () {
      if (cancelled(item)) throw new Error('已取消');
      return gmXhrBinary(seg.url, gmHeaders(item), 30000).then(function (res) {
        if (res.status < 200 || res.status >= 300) throw new Error('分片 HTTP ' + res.status);
        var data = toU8(res.buffer);
        if (!seg.key) return data;
        return loadKeyBytes(seg.key.uri, gmHeaders(item)).then(function (key) {
          var iv = seg.key.iv ? hexToU8(seg.key.iv) : seqToIv(seg.seq);
          return decryptAes128(key, iv, data);
        });
      });
    }, 3);
  }

  function hlsFileName(item, type) {
    var base = item.name || guessBaseName(item.url, item.title);
    base = String(base).replace(/\.(mp4|ts|m4s|m3u8)$/i, '');
    return base + (type === 'fmp4' ? '.mp4' : '.ts');
  }

  function anchorDownload(href, name) {
    var a = document.createElement('a');
    a.href = href;
    a.download = name;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 1000);
  }

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var revoke = function () {
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 120000);
    };
    return new Promise(function (resolve) {
      if (typeof GM_download !== 'function') {
        anchorDownload(url, name);
        revoke();
        resolve();
        return;
      }
      var done = false;
      var fallback = function () {
        if (done) return;
        done = true;
        anchorDownload(url, name);
        revoke();
        resolve();
      };
      try {
        GM_download({
          url: url,
          name: name,
          onload: function () { if (!done) { done = true; revoke(); resolve(); } },
          onerror: fallback,
          ontimeout: fallback
        });
      } catch (e) {
        fallback();
      }
    });
  }

  // 有独立字幕轨时尽力另存一份 .vtt；失败不影响视频本身。
  function saveSubs(item, videoName) {
    var subs = item && item.subs;
    if (!subs || !subs.length) return Promise.resolve('');
    if (settings.saveSubs === false) return Promise.resolve('');
    var pick = null;
    for (var i = 0; i < subs.length; i++) {
      if (subs[i].def) { pick = subs[i]; break; }
    }
    if (!pick) pick = subs[0];
    var hdrs = gmHeaders(item);
    return gmXhr({ url: pick.url, headers: hdrs, timeout: 20000 }).then(function (res) {
      if (res.status < 200 || res.status >= 300) throw new Error('字幕列表 HTTP ' + res.status);
      var list = parseSegments(res.text, pick.url);
      if (!list.segments.length) return '';
      var bodies = new Array(list.segments.length);
      var nextSeg = 0;
      var load = function () {
        var idx = nextSeg++;
        if (idx >= list.segments.length) return Promise.resolve();
        return gmXhr({ url: list.segments[idx].url, headers: hdrs, timeout: 20000 }).then(function (r2) {
          bodies[idx] = String(r2.text || '').replace(/^WEBVTT[^\n]*\n+/, '').trim();
          return load();
        });
      };
      var workers = [];
      var width = Math.min(3, list.segments.length);
      for (var w = 0; w < width; w++) workers.push(load());
      return Promise.all(workers).then(function () {
        var body = bodies.filter(Boolean).join('\n\n');
        if (!body) return '';
        var vtt = 'WEBVTT\n\n' + body + '\n';
        var name = String(videoName).replace(/\.[^.]+$/, '') + '.vtt';
        return saveBlob(new Blob([vtt], { type: 'text/vtt' }), name).then(function () {
          return name;
        });
      });
    });
  }

  function mergeTick(item) {
    if (cancelled(item)) return;
    item.dl.ts = Date.now();
    // 前端界面与后台页各看各的内存对象，进度要落进共享存储，前台才知道后台跑到哪。
    saveQueue();
    if (state.dlTick) return;
    state.dlTick = setTimeout(function () {
      state.dlTick = null;
      render();
    }, 350);
  }

  function mergeHls(item, opts) {
    var options = opts || {};
    var hdrs = gmHeaders(item);
    var limit = Math.max(20, Number(settings.maxMergeMB) || 400) * 1024 * 1024;
    item.dl = { state: 'parsing', done: 0, total: 0, bytes: 0, error: '', saved: '', ts: Date.now() };
    saveQueue();
    render();
    var listUrl = pickVariantUrl(item);
    return gmXhr({ url: listUrl, headers: hdrs, timeout: 20000 }).then(function (res) {
      if (res.status < 200 || res.status >= 300) throw new Error('播放列表 HTTP ' + res.status);
      var list = parseSegments(res.text, listUrl);
      if (!list.segments.length) throw new Error('播放列表里没有分片（可能是直播流）');
      item.dl.total = list.segments.length;
      item.dl.type = list.type;
      item.dl.quality = qualityTag(item);
      item.dl.state = 'downloading';
      if (list.duration > 0) item.duration = list.duration;
      item.segments = list.segments.length;
      saveQueue();
      render();

      var parts = new Array(list.segments.length);
      var sink = list.type === 'ts' ? createTsSink() : null;
      var plan = sink ? rebasePlan(list.segments) : null;
      var next = 1;
      var aborted = false;

      // 分片是用并发拉回来的，交给 sink 的顺序必须按分片序号；先到的不立刻推，排队等轮到自己。
      var pending = {};
      var pushed = 0;
      var drain = function () {
        while (sink && pending[pushed]) {
          var u8 = pending[pushed];
          pending[pushed] = null;
          var first = tsFirstPts(u8);
          var delta = first < 0 ? 0 : Math.round(plan[pushed].start * TS_TICKS) - first;
          sink.push(delta ? tsShift(u8, delta) : u8);
          pushed++;
        }
      };

      var worker = function () {
        if (aborted) return Promise.resolve();
        if (item.dl.abort) { aborted = true; return Promise.resolve(); }
        var i = next++;
        if (i >= list.segments.length) return Promise.resolve();
        return loadSegment(list.segments[i], item).then(function (u8) {
          if (sink) {
            pending[i] = u8;
            drain();
          } else {
            parts[i] = u8;
          }
          item.dl.done++;
          var prevAt = item.dl.at || 0;
          var prevBytes = item.dl.bytes || 0;
          item.dl.bytes += u8.length;
          item.dl.at = Date.now();
          if (prevAt) {
            var inst = (item.dl.bytes - prevBytes) * 1000 / Math.max(200, item.dl.at - prevAt);
            item.dl.bps = item.dl.bps ? Math.round(item.dl.bps * 0.7 + inst * 0.3) : Math.round(inst);
          }
          if (item.dl.bytes > limit) {
            aborted = true;
            throw new Error('超过单个文件上限 ' + settings.maxMergeMB + ' MB，请改用 Gopeed 或调高上限');
          }
          mergeTick(item);
          return worker();
        });
      };

      // 先拿第一个分片再决定封装方式：只有真带 188 字节同步字的 TS 才交给 mux.js，
      // 否则（裸 AAC、HLS 里塞 mp4 分片）退回原始拼接，别把数据喂坏。
      return loadSegment(list.segments[0], item).then(function (u8) {
        if (sink && looksLikeTs(u8)) {
          pending[0] = u8;
          drain();
        } else {
          if (sink) log('分片不是标准 TS，退回原始拼接');
          sink = null;
          pending = {};
          plan = null;
          parts[0] = u8;
        }
        item.dl.done = 1;
        item.dl.bytes = u8.length;
        mergeTick(item);
        var workers = [];
        var width = Math.min(3, Math.max(0, list.segments.length - 1));
        for (var w = 0; w < width; w++) workers.push(worker());
        return Promise.all(workers);
      }).then(function () {
        if (item.dl.abort || aborted) throw new Error('已取消');
        if (sink) {
          var merged = sink.finish();
          if (!merged) throw new Error('MP4 封装失败（分片可能不是标准 TS），请改用 Gopeed');
          return { chunks: merged, type: 'video/mp4', ext: 'mp4' };
        }
        var chunks = [];
        return (list.map ? gmXhrBinary(list.map, hdrs, 20000).then(function (mres) {
          if (mres.status < 200 || mres.status >= 300) throw new Error('init 段 HTTP ' + mres.status);
          chunks.push(toU8(mres.buffer));
        }) : Promise.resolve()).then(function () {
          for (var k = 0; k < parts.length; k++) {
            if (parts[k]) chunks.push(parts[k]);
            parts[k] = null;
          }
          var isMp4 = list.type === 'fmp4';
          return { chunks: chunks, type: isMp4 ? 'video/mp4' : 'video/mp2t', ext: isMp4 ? 'mp4' : 'ts' };
        });
      }).then(function (made) {
          if (!made.chunks || !made.chunks.length) throw new Error('合并结果为空');
          var blob = new Blob(made.chunks, { type: made.type });
          state.lastMergeBlob = blob;
          var name = downloadName(item, made.ext, { silent: !!item.audioSep });
          item.dl.state = 'done';
          item.dl.bytes = blob.size;
          item.dl.saved = name;
          saveQueue();
          var info = { bytes: blob.size, type: made.type, name: name, segments: list.segments.length, sha256: '', audioSep: !!item.audioSep };
          var digest = (IS_BROWSER && window.crypto && window.crypto.subtle && blob.arrayBuffer)
            ? blob.arrayBuffer().then(function (ab) { return window.crypto.subtle.digest('SHA-256', ab); })
                .then(function (h) { info.sha256 = u8ToHex(new Uint8Array(h)); })
                .catch(function () {})
            : Promise.resolve();
          return digest.then(function () {
            if (options.autoSave === false) {
              render();
              return info;
            }
            return saveBlob(blob, name).then(function () {
              item.dl.saved = name;
              item.savedName = name;
              item.savedAt = Date.now();
              saveQueue();
              if (!IS_WORKER) toast('已保存 ' + name + '（' + bytesText(blob.size) + '）');
              render();
              return saveSubs(item, name).then(function () { return info; }, function () { return info; });
            });
          });
        });
    }).catch(function (err) {
      var msg = (err && err.message) ? err.message : '合并失败';
      item.dl = { state: 'error', done: 0, total: 0, bytes: 0, error: msg, saved: '', ts: Date.now(), quality: item.dl ? item.dl.quality : '' };
      saveQueue();
      render();
      throw err;
    });
  }

  // 后台页被关掉时条目会一直停在「下载中」，靠进度时间戳判死，用户可以再点一次重来。
  function dlStale(it) {
    var dl = it && it.dl;
    if (!dl) return false;
    if (dl.state !== 'parsing' && dl.state !== 'downloading' && dl.state !== 'queued') return false;
    if (IS_WORKER || workerAlive()) return false;
    return Date.now() - Number(dl.ts || 0) > 45000;
  }

  function startDownload(it, opts) {
    if (!it) return;
    // 别的页面正在下同一条：再置一次 want 会让两个页面一起跑，最后落两个文件。
    if (!IS_WORKER && busyElsewhere(it.id)) { toast('这条正在下载中'); return; }
    var quiet = !!(opts && opts.silent);
    if (dlStale(it)) { it.dl = null; it.want = 0; }
    if (it.dl && (it.dl.state === 'parsing' || it.dl.state === 'downloading')) { toast('这条正在下载中'); return; }
    if (it.dl && it.dl.state === 'queued' && workerAlive()) { toast('已排队，任务页正在处理'); return; }
    if (it.dl && it.dl.state === 'queued') {
      // 后台页已经被关掉，条目标记还停在「等待下载」：试着再拉一个，拉不起来就退回本页跑。
      ensureWorker().then(function (ready) {
        if (ready) return;
        it.want = 0;
        it.dl = null;
        saveQueue();
        render();
        mergeItem(it).catch(function (err) {
          if (!quiet) toast((err && err.message) ? err.message : '下载失败');
        });
      });
      return;
    }
    if (it.kind !== 'hls') { downloadItem(it); return; }
    if (!it.segments && !(it.variants && it.variants.length)) { scheduleResolve(it); }
    // 先把「要下」写进共享存储再去找后台页：用户可能下一秒就退出，存储里的标记不随页面消失。
    it.want = 1;
    it.dl = { state: 'queued', done: 0, total: 0, bytes: 0, error: '', saved: '', ts: Date.now() };
    it.dlDid = it.dl.ts;
    // 这里必须同步落盘：后台页一开就会读存储，用户也可能立刻退出，等防抖就赶不上。
    flushQueue();
    render();
    if (IS_WORKER) { if (!quiet) toast('已开始下载，可以关掉本页'); return; }
    ensureWorker().then(function (ready) {
      if (ready) { if (!quiet) toast('已开始下载，可以关掉本页'); return; }
      // 任务页要等用户点一下才开得起来：任务先留在队列里，点「任务页」就把衔接着跑完。
      if (!quiet) toast('已排队，点「任务页」开始下载');
      render();
    });
  }

  // 同一 id 是否正被别的页面下载：前后台一起合并会互相盖进度，最后落两个同名文件。
  function busyElsewhere(id) {
    var stored = GM.get(K_QUEUE, null);
    if (!Array.isArray(stored)) return false;
    for (var i = 0; i < stored.length; i++) {
      var raw = stored[i];
      if (!raw || raw.id !== id || !raw.dl) continue;
      if (raw.dl.state !== 'downloading' && raw.dl.state !== 'parsing') continue;
      return Date.now() - Number(raw.dl.ts || 0) < 45000;
    }
    return false;
  }

  // 抢任务：谁最后把归属写进存储谁干活。写入后等一会儿再读回，读到的不是自己就放弃——
  // 前台页和后台页会同时被同一条任务触发，不抢归属就会各自合并一遍、落两个文件。
  var CLAIM_OWNER = uid();
  function claimTask(id) {
    var stamp = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    var stored = GM.get(K_QUEUE, null);
    if (!Array.isArray(stored)) return Promise.resolve(false);
    var hit = null;
    for (var i = 0; i < stored.length; i++) {
      if (stored[i] && stored[i].id === id) { hit = stored[i]; break; }
    }
    if (!hit) return Promise.resolve(true);
    hit.dl = { state: 'parsing', done: 0, total: 0, bytes: 0, error: '', saved: '', ts: Date.now(), owner: CLAIM_OWNER, stamp: stamp };
    hit.want = 0;
    GM.set(K_QUEUE, stored);
    // 写完之后隔两次读回：另一个页面可能正在同一时刻写，只读一次会被自己的写入骗过。
    var still = function () {
      var now = GM.get(K_QUEUE, null);
      if (!Array.isArray(now)) return false;
      for (var j = 0; j < now.length; j++) {
        if (now[j] && now[j].id === id) return !!(now[j].dl && now[j].dl.stamp === stamp);
      }
      return false;
    };
    return new Promise(function (resolve) {
      setTimeout(function () {
        if (!still()) { resolve(false); return; }
        setTimeout(function () { resolve(still()); }, 1200);
      }, 600);
    });
  }

  function mergeItem(item) {
    if (!item || item.kind !== 'hls') return Promise.resolve(null);
    if (item.dl && (item.dl.state === 'downloading' || item.dl.state === 'parsing')) return Promise.resolve(null);
    // 任务页只管跑 doDownload 交过来的活：自己开头的队列任务不能从轮询里挑，否则一开工就被自己的 tick 判成「已经在下」卡住。
    if (!IS_WORKER && busyElsewhere(item.id)) return Promise.resolve(null);
    return claimTask(item.id).then(function (mine) {
      if (!mine) {
        // 别处抢到了：本页把标记交出去，别再触发第二轮。
        item.want = 0;
        item.dl = null;
        saveQueue();
        render();
        return null;
      }
      return mergeOwned(item).catch(function (err) {
        var again = GM.get(K_QUEUE, null);
        var kept = '这条重新排队，下一轮接着下';
        if (Array.isArray(again)) {
          for (var i = 0; i < again.length; i++) {
            if (again[i] && again[i].id === item.id && again[i].dl && again[i].dl.state === 'downloading') { kept = '任务页还在跑'; break; }
          }
        }
        state.lastFault = { name: displayName(item), error: (err && err.message) ? err.message : '未知错误', note: kept, ts: Date.now() };
        render();
        throw err;
      });
    });
  }

  function mergeOwned(item) {
    return mergeHls(item, {}).then(function (info) {
      state.mergeResult = info;
      return info;
    });
  }

  var HOST_STYLE = [
    'position:fixed',
    'inset:0',
    'width:auto',
    'height:auto',
    'margin:0',
    'padding:0',
    'border:0',
    'background:transparent',
    'overflow:visible',
    'color:inherit',
    'z-index:2147483647',
    'pointer-events:none'
  ].join(';') + ';';

  function isTopLayerOpen(el) {
    try {
      return !!el && el.matches(':popover-open');
    } catch (e) {
      return false;
    }
  }

  // 网站的浮层常用 z-index 2147483647 或后插入的 fixed 元素压住面板；顶层弹出层（popover）不受 z-index 影响。
  function setTopLayer(on) {
    var host = state.host;
    if (!host) return;
    var can = false;
    try { can = typeof host.showPopover === 'function' && typeof host.hidePopover === 'function'; } catch (e) { can = false; }
    if (!can) return;
    if (!on) {
      try {
        if (isTopLayerOpen(host)) host.hidePopover();
        host.removeAttribute('popover');
      } catch (e) {}
      return;
    }
    try {
      if (host.getAttribute('popover') !== 'manual') host.setAttribute('popover', 'manual');
      if (!isTopLayerOpen(host)) host.showPopover();
    } catch (e) {
      log('top layer failed', e);
      try { host.removeAttribute('popover'); } catch (e2) {}
    }
  }

  function refreshTopLayer() {
    var host = state.host;
    if (!host || settings.forceTop === false) return;
    if (!isTopLayerOpen(host)) {
      setTopLayer(true);
      return;
    }
    try {
      host.hidePopover();
      host.showPopover();
    } catch (e) {
      log('top layer refresh failed', e);
    }
  }

  function applyPanelMode() {
    if (!state.host || !state.shadow) return;
    var atTop = settings.panelPos === 'top';
    var names = ['bubble', 'sheet', 'toast'];
    for (var i = 0; i < names.length; i++) {
      var el = state.shadow.querySelector('.' + names[i]);
      if (el) el.classList.toggle('top', atTop);
    }
    state.host.style.zIndex = settings.forceTop === false ? '2147483646' : '2147483647';
    setTopLayer(settings.forceTop !== false);
  }

  function renderBubble() {
    if (!state.shadow) return;
    var b = state.shadow.querySelector('.bubble');
    if (!b) return;
    // 面板打开时遮罩已经盖住悬浮球，再画出来就是压在列表上的一个洞；收起时再露出。
    var shown = settings.showBubble !== false && !state.open;
    b.classList.toggle('hide', !shown);
    var n = queue.length;
    b.innerHTML = '<span class="n">' + (n > 99 ? '99+' : String(n)) + '</span><span class="u">媒体</span>';
  }

  function statusText(it) {
    if (it.status === 'resolving') return '解析播放列表…';
    if (it.status === 'error') return '失败: ' + (it.error || '未知错误');
    if (it.dl && it.dl.state === 'queued') return '等待下载';
    if (it.dl && it.dl.state === 'parsing') return '读取分片列表…';
    if (it.dl && it.dl.state === 'downloading') return '下载中 ' + it.dl.done + '/' + it.dl.total + ' · ' + bytesText(it.dl.bytes);
    if (it.dl && it.dl.state === 'error') return '下载失败: ' + (it.dl.error || '未知错误');
    if (it.dl && it.dl.state === 'done') return '已下载 ' + bytesText(it.dl.bytes) + ' · ' + (it.dl.saved || '');
    if (it.savedAt) return '已下载' + (it.savedName ? ' · ' + it.savedName : '');
    if (it.status === 'pending') return '待解析';
    if (it.kind === 'hls') {
      var bits = [];
      if (it.duration > 0) bits.push(durationText(it.duration));
      if (it.segments > 0) bits.push(it.segments + ' 片');
      if (it.variants && it.variants.length) bits.push(it.variants.length + ' 档');
      if (it.encrypted) bits.push('AES');
      return bits.length ? bits.join(' / ') : '媒体列表已就绪';
    }
    return '直链文件';
  }

  function badgeHTML(it) {
    var out = [];
    if (it.kind === 'hls') {
      out.push('<span class="badge hls">HLS</span>');
    } else {
      out.push('<span class="badge">文件</span>');
    }
    if (it.encrypted) out.push('<span class="badge enc">加密</span>');
    if (it.audioSep) out.push('<span class="badge enc">音视频分离</span>');
    if (it.savedAt && !(it.dl && it.dl.state === 'done')) out.push('<span class="badge ok">已下载</span>');
    if (it.status === 'error') out.push('<span class="badge err">失败</span>');
    return out.join('');
  }

  function variantOptions(it) {
    var out = [];
    for (var i = 0; i < it.variants.length; i++) {
      var v = it.variants[i] || {};
      var label = v.resolution || (v.bandwidth ? Math.round(v.bandwidth / 1000) + ' kbps' : '第 ' + (i + 1) + ' 档');
      if (i === 0) label = '最高 ' + label;
      out.push('<option value="' + i + '"' + (Number(it.picked) === i ? ' selected' : '') + '>' + esc(label) + '</option>');
    }
    return out.join('');
  }

  function mergeRatio(it) {
    var dl = it.dl;
    if (!dl) return 0;
    if (dl.state === 'parsing') return 3;
    if (!dl.total) return 0;
    return Math.max(3, Math.min(100, Math.round(dl.done * 100 / dl.total)));
  }

  // 名字里没有可用信息时按域名与时间凑一个，至少能区分是哪条。
  function displayName(it) {
    var name = safeFileName(it && it.name ? it.name : '');
    if (name && !isGenericName(name) && !looksLikeHash(name) && usableContext(name)) return name;
    return fallbackLabel(it && it.kind, it && it.url, it && it.pageUrl);
  }

  function itemHTML(it) {
    var checked = state.sel[it.id] ? ' checked' : '';
    var canDownload = it.kind !== 'hls' && it.status !== 'resolving';
    var merging = !!(it.dl && (it.dl.state === 'parsing' || it.dl.state === 'downloading' || it.dl.state === 'queued')) && !dlStale(it);
    var actions = [];
    if (it.kind === 'hls') {
      actions.push('<button class="btn pri" data-act="merge" data-id="' + it.id + '"' + (it.status === 'ready' && !merging ? '' : ' disabled') + '>' + (merging ? '下载中' : '下载') + '</button>');
      if (merging) actions.push('<button class="btn danger" data-act="cancelmerge" data-id="' + it.id + '">取消</button>');
      actions.push('<button class="btn" data-act="copy" data-id="' + it.id + '"' + (it.status === 'resolving' ? ' disabled' : '') + '>链接</button>');
      actions.push('<button class="btn" data-act="share" data-id="' + it.id + '">分享</button>');
      if (settings.gopeedEnabled) {
        actions.push('<button class="btn" data-act="send" data-id="' + it.id + '"' + (it.status === 'resolving' ? ' disabled' : '') + '>发 Gopeed</button>');
      }
    } else {
      actions.push('<button class="btn pri" data-act="download" data-id="' + it.id + '"' + (canDownload ? '' : ' disabled') + '>下载</button>');
      actions.push('<button class="btn" data-act="copy" data-id="' + it.id + '">复制</button>');
      actions.push('<button class="btn" data-act="share" data-id="' + it.id + '">分享</button>');
      if (settings.gopeedEnabled) {
        actions.push('<button class="btn" data-act="send" data-id="' + it.id + '">发 Gopeed</button>');
      }
    }
    if (it.status === 'error') {
      actions.push('<button class="btn" data-act="resolve" data-id="' + it.id + '">重试</button>');
    }
    actions.push('<button class="btn danger" data-act="del" data-id="' + it.id + '">删除</button>');

    return [
      '<div class="item" data-item="' + it.id + '">',
      '<div class="r1">',
      '<label class="ck"><input type="checkbox" data-act="sel" data-id="' + it.id + '"' + checked + '></label>',
      '<div class="meta">',
      '<div class="nmrow">',
      '<div class="nm" title="' + esc(it.url) + '">' + esc(displayName(it)) + '</div>',
      (it.pageUrl ? '<button class="web" data-act="openpage" data-id="' + it.id + '" title="' + esc(it.pageUrl) + '">网页</button>' : ''),
      '</div>',
      '<div class="sub">' + badgeHTML(it) + esc(it.host) + (statusText(it) ? ' · ' + esc(statusText(it)) : '') + '</div>',
      (it.kind === 'hls' && it.variants && it.variants.length > 1 && !merging ? '<div class="sub2"><select class="pick" data-pick="' + it.id + '">' + variantOptions(it) + '</select></div>' : ''),
      (merging ? '<div class="bar"><i style="width:' + mergeRatio(it) + '%"></i></div>' : ''),
      '</div>',
      '</div>',
      '<div class="r2">' + actions.join('') + '</div>',
      '</div>'
    ].join('');
  }

  function pageItems() {
    var key = pageKeyOf(IS_BROWSER ? location.href : '');
    var out = [];
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].pageKey === key) out.push(queue[i]);
    }
    return out;
  }

  function visibleItems() {
    if (state.tab === 'queue') return queue.slice();
    return pageItems();
  }

  function faultHTML() {
    var f = state.lastFault;
    if (!f) return '';
    return '<div class="fault"><span>' + esc(f.name) + '：' + esc(f.error) + '</span><button class="fbtn" data-act="droptask" aria-label="收起提示">收起</button></div>';
  }

  function renderList() {
    var items = visibleItems();
    if (!items.length) {
      var msg = state.tab === 'page'
        ? '本页还没抓到视频。播放一下页面里的视频，或等页面加载完再打开面板。'
        : '队列为空。去有视频的页面播放一会儿，抓到的链接会自动进这里。';
      return faultHTML() + '<div class="empty">' + esc(msg) + '</div>';
    }
    var out = [];
    out.push(faultHTML());
    for (var i = 0; i < items.length; i++) out.push(itemHTML(items[i]));
    out.push('<div class="foot">共 ' + items.length + ' 条</div>');
    return out.join('');
  }

  function swHTML(key, on) {
    return '<label class="sw"><input type="checkbox" data-set="' + key + '"' + (on ? ' checked' : '') + '><span class="tr"></span></label>';
  }

  function setRow(label, hint, control) {
    return '<div class="set"><div><div class="lab">' + esc(label) + '</div>' + (hint ? '<div class="hint">' + esc(hint) + '</div>' : '') + '</div>' + control + '</div>';
  }

  function renderSettings() {
    var out = [];
    out.push('<div class="set"><div><div class="lab">启用嗅探</div><div class="hint">关掉后不再记录新链接</div></div>' + swHTML('enabled', settings.enabled) + '</div>');
    out.push(setRow('抓取 m3u8', '流媒体播放列表', swHTML('captureM3u8', settings.captureM3u8)));
    out.push(setRow('抓取 mp4/webm', '直链可交给浏览器或下载器', swHTML('captureMp4', settings.captureMp4)));
    out.push(setRow('自动解析 m3u8', '抓到即请求播放列表，解析清晰度与时长', swHTML('autoResolve', settings.autoResolve)));
    out.push(setRow('显示悬浮球', '关掉后从脚本菜单打开面板', swHTML('showBubble', settings.showBubble)));
    out.push(setRow('强制置顶', '用浏览器顶层弹出层压住网站广告与遮挡', swHTML('forceTop', settings.forceTop)));
    out.push(setRow('面板位置', '从屏幕底部或顶部弹出', '<select data-set="panelPos"><option value="bottom"' + (settings.panelPos === 'top' ? '' : ' selected') + '>底部</option><option value="top"' + (settings.panelPos === 'top' ? ' selected' : '') + '>顶部</option></select>'));
    out.push(setRow('最短时长', '单位秒，0 表示不过滤，用来跳过贴片广告', '<input type="number" min="0" max="3600" step="1" data-set="minDuration" value="' + esc(settings.minDuration) + '">'));
    out.push(setRow('队列上限', '超出后从最早的一条开始丢', '<input type="number" min="20" max="2000" step="10" data-set="maxQueue" value="' + esc(settings.maxQueue) + '">'));
    out.push(setRow('单个文件上限', '单位 MB，下载中的文件超过这个体积就停下', '<input type="number" min="20" max="4096" step="50" data-set="maxMergeMB" value="' + esc(settings.maxMergeMB) + '">'));
    out.push(setRow('外观', '跟随系统或强制深浅', '<select data-set="theme"><option value="auto"' + (settings.theme === 'auto' ? ' selected' : '') + '>跟随系统</option><option value="dark"' + (settings.theme === 'dark' ? ' selected' : '') + '>深色</option><option value="light"' + (settings.theme === 'light' ? ' selected' : '') + '>浅色</option></select>'));
    out.push(setRow('发送到 Gopeed', '安卓 Gopeed 需开启远程 API，协议选 TCP', swHTML('gopeedEnabled', settings.gopeedEnabled)));
    out.push(setRow('Gopeed 地址', '例如 http://127.0.0.1:9999', '<input type="text" inputmode="url" data-set="gopeedUrl" value="' + esc(settings.gopeedUrl) + '">'));
    out.push(setRow('API Token', 'Gopeed 设置里生成的令牌', '<input type="password" data-set="gopeedToken" value="' + esc(settings.gopeedToken) + '">'));
    out.push('<div class="set"><div><div class="lab">测试连接</div><div class="hint">请求 Gopeed 任务列表</div></div><button class="btn" data-act="test">测试</button></div>');
    out.push(setRow('导出队列', '复制为 JSON，便于备份或换机', '<button class="btn" data-act="export">复制</button>'));
    out.push('<div class="foot">移动端媒体嗅探器 v' + VERSION + '</div>');
    return out.join('');
  }

  function renderTabs() {
    if (!state.shadow) return;
    var tabs = state.shadow.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('on', tabs[i].getAttribute('data-tab') === state.tab);
    }
  }

  function renderBatchBar() {
    if (!state.shadow) return;
    var bar = state.shadow.querySelector('.batchbar');
    if (!bar) return;
    var n = 0;
    for (var k in state.sel) {
      if (Object.prototype.hasOwnProperty.call(state.sel, k) && state.sel[k]) n++;
    }
    bar.classList.toggle('on', n > 0);
    if (!n) {
      bar.innerHTML = '';
      return;
    }
    bar.innerHTML = [
      '<button class="btn" data-act="selall">全选</button>',
      '<button class="btn" data-act="copysel">复制链接</button>',
      '<button class="btn" data-act="downloadsel">下载所选</button>',
      '<button class="btn danger" data-act="delsel">删除所选</button>'
    ].join('');
  }

  function dlActive(it) {
    var dl = it && it.dl;
    if (!dl) return false;
    return dl.state === 'queued' || dl.state === 'parsing' || dl.state === 'downloading' || dl.state === 'saving';
  }

  function dlPct(it) {
    var dl = it && it.dl;
    if (!dl) return 0;
    if (dl.state === 'done') return 100;
    if (dl.state === 'saving') return 99;
    if (!dl.total) return 0;
    return Math.max(0, Math.min(99, Math.round((dl.done || 0) * 100 / dl.total)));
  }

  // 任务页只列出与下载有关的条目：正在跑的、排队的、失败的和已经存下来的，其余没动过的抓取结果不在这里出现。
  function dlRows() {
    var active = [];
    var past = [];
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      if (dlActive(it) || it.want) { active.push(it); continue; }
      var dl = it.dl || {};
      if (dl.state === 'error' || dl.state === 'done' || it.savedAt) { past.push(it); continue; }
      // 播放列表打不开的条目在「本页」里只是个红色的失败标记，用户点下载也下不了，任务页必须把它摆出来并说明原因。
      if (it.status === 'error') { past.push(it); continue; }
      // 还在解析、或者解析完等下载的条目也要列出来，否则任务页看起来什么都没接住。
      if (it.kind === 'hls' && (it.status === 'resolving' || it.status === 'pending')) active.push(it);
      else if (it.kind === 'hls' && it.dlDid) active.push(it);
    }
    past.sort(function (a, b) {
      var ta = Math.max((a.dl && a.dl.ts) || 0, a.savedAt || 0);
      var tb = Math.max((b.dl && b.dl.ts) || 0, b.savedAt || 0);
      return tb - ta;
    });
    return { active: active, past: past };
  }

  function whenText(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return (d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function taskRowHTML(it) {
    var dl = it.dl || {};
    var pct = dlPct(it);
    if (it.status === 'error' && !it.dl) {
      var why = it.error || '播放列表打不开';
      return '<div class="trow bad"><div class="tmain"><div class="tnm">' + esc(displayName(it)) + '</div><div class="tmeta">解析失败 · ' + esc(why) + '</div></div>' +
        '<button class="tbtn" data-act="twresolve" data-id="' + esc(it.id) + '">重试</button></div>';
    }
    if (!it.want && !it.dl && (it.status === 'resolving' || it.status === 'pending' || it.dlDid)) {
      var note = it.status === 'resolving' ? '解析播放列表中…' : (it.dlDid ? '下载已中断' : '待解析');
      var resume = (it.status === 'pending' || it.dlDid) ? '<button class="tbtn" data-act="twretry" data-id="' + esc(it.id) + '">继续</button>' : '';
      return '<div class="trow"><div class="tmain"><div class="tnm">' + esc(displayName(it)) + '</div><div class="tmeta">' + esc(note) + '</div></div>' + resume + '</div>';
    }
    var state = '等待中';
    if (dl.state === 'parsing') state = '读取分片列表…';
    else if (dl.state === 'saving') state = '保存到本地…';
    else if (dl.state === 'done') state = '已完成';
    else if (dl.state === 'error') state = '失败';
    else if (dl.state === 'downloading') state = '下载中';
    var bits = [];
    if (dl.total) bits.push((dl.done || 0) + '/' + dl.total + ' 片');
    if (dl.bytes) bits.push(bytesText(dl.bytes));
    if (dl.state === 'downloading' && dl.bps) bits.push(bytesText(dl.bps) + '/s');
    if (dl.quality) bits.push(dl.quality);
    var meta = bits.join(' · ');
    if (dl.state === 'done') {
      meta = bytesText(dl.bytes) + (dl.quality ? ' · ' + dl.quality : '') + (it.savedAt ? ' · ' + whenText(it.savedAt) : '');
    } else if (dl.state === 'error') {
      meta = dl.error || '未知错误';
    }
    var cls = 'trow' + (dl.state === 'error' ? ' bad' : '') + (dl.state === 'done' ? ' fin' : '');
    var act = dl.state === 'error' ? '<button class="tbtn" data-act="twretry" data-id="' + esc(it.id) + '">重试</button>' : (dlActive(it) ? '<button class="tbtn" data-act="twcancel" data-id="' + esc(it.id) + '">取消</button>' : '');
    return '<div class="' + cls + '"><div class="tmain"><div class="tnm">' + esc(displayName(it)) + '</div><div class="tmeta">' + esc(state) + (meta ? ' · ' + esc(meta) : '') + '</div>' +
      (dl.state === 'downloading' || dl.state === 'parsing' || dl.state === 'saving' ? '<div class="tbar"><i style="width:' + Math.max(2, pct) + '%"></i></div>' : '') +
      '</div>' + act + '</div>';
  }

  // 列表上的「重试」「取消」都从这里落地：重试先清掉上一次的结果，再按普通下载重交一次，由 tick 在本页接手。
  function onWorkerClick(e) {
    var node = e.target;
    while (node && node.getAttribute && !node.getAttribute('data-act')) node = node.parentNode;
    if (!node || !node.getAttribute) return;
    var act = node.getAttribute('data-act');
    var it = findItem(node.getAttribute('data-id') || '');
    if (act === 'twretry' && it) {
      it.dl = null;
      it.want = 1;
      saveQueue();
      // 没下载过或被打断的条目先走一遍解析，再交给本页的 tick。
      if (!it.segments && !(it.variants && it.variants.length)) scheduleResolve(it);
      state.pendingRun = function () { return mergeItem(it); };
      runWorkerTick();
      render();
      e.preventDefault();
    } else if (act === 'twresolve' && it) {
      it.status = 'pending';
      it.error = '';
      it.tries = 0;
      saveQueue();
      scheduleResolve(it);
      render();
      e.preventDefault();
    } else if (act === 'twcancel' && it && it.dl) {
      it.dl.abort = true;
      it.dl.state = 'error';
      it.dl.error = '已取消';
      it.dl.abort = false;
      it.dl.ts = Date.now();
      it.dlDid = it.dl.ts;
      it.want = 0;
      flushQueue();
      render();
      e.preventDefault();
    }
  }

  function renderWorker() {
    if (!state.shadow) return;
    // 任务页可能是刚开出来的空壳，内存里还没队列：每次都从存储读一份再合进内存。
    // 只读不用队列替换：发起页可能刚清掉 want，而存储里那份还带着，先渲染再清才是对的。
    var fromStore = loadQueue();
    if (fromStore.length) {
      var byId = {};
      for (var q = 0; q < queue.length; q++) byId[queue[q].id] = queue[q];
      for (var s = 0; s < fromStore.length; s++) {
        var row = fromStore[s];
        var mine = byId[row.id];
        if (!mine) { queue.unshift(row); continue; }
        if (!mine.dl && row.want) mine.want = 1;
      }
    }
    var rows = dlRows();
    var head = state.shadow.querySelector('#whead');
    var list = state.shadow.querySelector('#wlist');
    if (head) {
      head.textContent = rows.active.length ? '正在下载 ' + rows.active.length + ' 项' : '没有正在下载的任务';
    }
    if (!list) return;
    var out = [];
    for (var i = 0; i < rows.active.length; i++) out.push(taskRowHTML(rows.active[i]));
    if (!rows.active.length) out.push('<div class="tempty">下载任务都在这里排队，关掉原网页不影响。</div>');
    if (rows.past.length) {
      out.push('<div class="tsec">下载记录 ' + rows.past.length + ' 条</div>');
      var cap = Math.min(rows.past.length, 50);
      for (var j = 0; j < cap; j++) out.push(taskRowHTML(rows.past[j]));
      if (rows.past.length > cap) out.push('<div class="tempty">只显示最近 ' + cap + ' 条</div>');
    }
    var html = out.join('');
    if (list.innerHTML !== html) list.innerHTML = html;
  }

  function render() {
    if (!IS_BROWSER || !state.shadow) return;
    if (IS_WORKER) { renderWorker(); return; }
    renderBubble();
    renderTabs();
    if (!state.open) return;
    var ae = state.shadow.activeElement;
    var editing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT');
    if (!editing) {
      var body = state.shadow.querySelector('.body');
      if (body) body.innerHTML = state.tab === 'settings' ? renderSettings() : renderList();
    }
    renderBatchBar();
  }


  function findItem(id) {
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].id === id) return queue[i];
    }
    return null;
  }

  function ensureUI() {
    if (!IS_BROWSER || state.host) return;
    try {
      var host = document.createElement('div');
      host.id = IS_WORKER ? 'mms-host-task' : 'mms-host';
      host.setAttribute('data-mms', IS_WORKER ? 'task' : 'panel');
      // 任务页里同一份脚本可能被注入两遍；普通面板摆进来会盖住下载清单，直接清掉。
      if (IS_WORKER) {
        try {
          var stale = document.querySelectorAll('#mms-host');
          for (var si = 0; si < stale.length; si++) stale[si].parentNode.removeChild(stale[si]);
        } catch (e) {}
      }
      host.style.cssText = HOST_STYLE;
      var shadow = host.attachShadow({ mode: 'open' });
      var adopted = false;
      try {
        if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in shadow && typeof CSSStyleSheet.prototype.replaceSync === 'function') {
          var sheet = new CSSStyleSheet();
          sheet.replaceSync(CSS);
          shadow.adoptedStyleSheets = [sheet];
          adopted = true;
        }
      } catch (e) {}
      if (!adopted) {
        var style = document.createElement('style');
        style.textContent = CSS;
        shadow.appendChild(style);
      }
      var wrap = document.createElement('div');
      wrap.className = 'wrap';
      wrap.setAttribute('data-theme', settings.theme || 'auto');
      if (IS_WORKER) {
        wrap.innerHTML = [
          '<div class="wstat">',
          '<div class="wt">下载任务</div>',
          '<div class="wd" id="whead">正在准备…</div>',
          '<div class="wlist" id="wlist"></div>',
          '<div class="wd wfoot">关掉原网页不影响这里的下载</div>',
          '</div>'
        ].join('');
        shadow.appendChild(wrap);
        state.host = host;
        state.shadow = shadow;
        // 任务页整页都要给这份面板用，挂到 body 上；站点脚本清的是 <html> 的子节点，碰不到这里。
        (document.body || document.documentElement).appendChild(host);
        // 面板已经挂上再清空站点自己的节点，下载清单不会跟着原页面一起被抹掉。
        // 留一个空容器：质检脚本常在 <body> 末尾追加自己的报告节点，
        // 站点脚本以后只要往里填内容，就往这个容器里填，不会把清单顶出整页。
        try {
          // 页面自己的 <script> 不算内容：原件还留着，删掉后它的文本会落到 body 里，
          // 任务页就会混进一整页脚本源码。
          var kids = document.body ? document.body.childNodes : [];
          for (var bi = kids.length - 1; bi >= 0; bi--) {
            var node = kids[bi];
            if (node === host) continue;
            if (node.nodeType === 1 && node.tagName === 'SCRIPT') continue;
            document.body.removeChild(node);
          }
          if (document.body) document.body.appendChild(document.createElement('div'));
        } catch (e) {}
        host.addEventListener('click', onWorkerClick, true);
        applyTheme();
        applyPanelMode();
        renderWorker();
        return;
      }
      wrap.innerHTML = [
        '<div class="backdrop" data-act="close"></div>',
        '<button class="bubble" data-act="open" aria-label="打开媒体面板"></button>',
        '<section class="sheet" role="dialog" aria-label="媒体队列">',
        '<div class="grab"></div>',
        '<div class="head"><div class="t">媒体嗅探</div><div class="hactions"><button class="hbtn" data-act="opentask" aria-label="打开任务页">任务页</button><button class="hbtn" data-act="clearall" aria-label="清空队列">清空</button><button class="x" data-act="close" aria-label="关闭">\u00d7</button></div></div>',
        '<nav class="tabs">',
        '<button class="tab" data-tab="page">本页</button>',
        '<button class="tab" data-tab="queue">队列</button>',
        '<button class="tab" data-tab="settings">设置</button>',
        '</nav>',
        '<div class="body"></div>',
        '<div class="batchbar"></div>',
        '</section>',
        '<div class="toast"></div>'
      ].join('');
      shadow.appendChild(wrap);
      document.documentElement.appendChild(host);
      state.host = host;
      state.shadow = shadow;
      shadow.addEventListener('click', onClick, true);
      shadow.addEventListener('change', onChange, true);
      applyTheme();
      applyPanelMode();
      render();
    } catch (e) {
      log('ui failed', e);
    }
  }

  function applyTheme() {
    if (!state.shadow) return;
    var wrap = state.shadow.querySelector('.wrap');
    if (wrap) wrap.setAttribute('data-theme', settings.theme || 'auto');
  }

  function openPanel() {
    ensureUI();
    if (!state.shadow) return;
    // 默认停在「本页」，但从别的标签页或重开浏览器后打开时本页多半是空的，
    // 用户看到的就是"队列里什么都没有"。队列有东西就自动切到队列。
    if (state.tab === 'page' && queue.length && !pageItems().length) state.tab = 'queue';
    refreshTopLayer();
    if (!state.open) {
      state.open = true;
      var bd = state.shadow.querySelector('.backdrop');
      var sh = state.shadow.querySelector('.sheet');
      if (bd) bd.classList.add('on');
      if (sh) sh.classList.add('on');
      lockScroll(true);
    }
    render();
  }

  function closePanel() {
    if (!state.shadow) return;
    state.open = false;
    var bd = state.shadow.querySelector('.backdrop');
    var sh = state.shadow.querySelector('.sheet');
    if (bd) bd.classList.remove('on');
    if (sh) sh.classList.remove('on');
    lockScroll(false);
    renderBubble();
  }

  function lockScroll(on) {
    try {
      var de = document.documentElement;
      if (on) {
        if (state.prevOverflow === null) state.prevOverflow = de.style.overflow;
        de.style.overflow = 'hidden';
      } else if (state.prevOverflow !== null) {
        de.style.overflow = state.prevOverflow;
        state.prevOverflow = null;
      }
    } catch (e) {}
  }

  function onClick(e) {
    var t = e.target;
    var tabEl = t && t.closest ? t.closest('[data-tab]') : null;
    if (tabEl) {
      e.preventDefault();
      state.tab = tabEl.getAttribute('data-tab');
      render();
      return;
    }
    var actEl = t && t.closest ? t.closest('[data-act]') : null;
    if (!actEl) return;
    var act = actEl.getAttribute('data-act');
    if (act === 'sel') return;
    e.preventDefault();
    handleAction(act, actEl.getAttribute('data-id'), actEl);
  }

  function onChange(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var key = t.getAttribute('data-set');
    if (key) {
      var isBool = t.type === 'checkbox';
      setSetting(key, isBool ? t.checked : t.value);
      return;
    }
    var pickId = t.getAttribute('data-pick');
    if (pickId) {
      var pick = findItem(pickId);
      if (pick) {
        pick.picked = parseInt(t.value, 10) || 0;
        saveQueue();
        render();
      }
      return;
    }
    if (t.getAttribute('data-act') === 'sel') {
      var id = t.getAttribute('data-id');
      if (!id) return;
      if (t.checked) state.sel[id] = 1;
      else delete state.sel[id];
      renderBatchBar();
    }
  }

  function setSetting(key, value) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULTS, key)) return;
    if (key === 'minDuration') {
      var d = parseInt(value, 10);
      if (!isFinite(d)) d = DEFAULTS.minDuration;
      settings[key] = Math.max(0, Math.min(3600, d));
    } else if (key === 'maxQueue') {
      var m = parseInt(value, 10);
      if (!isFinite(m)) m = DEFAULTS.maxQueue;
      settings[key] = Math.max(20, Math.min(2000, m));
      trimQueue();
    } else if (key === 'maxMergeMB') {
      var mb = parseInt(value, 10);
      if (!isFinite(mb)) mb = DEFAULTS.maxMergeMB;
      settings[key] = Math.max(20, Math.min(4096, mb));
    } else if (key === 'gopeedUrl' || key === 'gopeedToken') {
      settings[key] = String(value == null ? '' : value).trim();
    } else if (key === 'theme') {
      settings[key] = String(value);
      applyTheme();
    } else if (key === 'panelPos') {
      settings[key] = value === 'top' ? 'top' : 'bottom';
      applyPanelMode();
    } else if (key === 'forceTop' || key === 'gopeedEnabled' || key === 'enabled' || key === 'captureM3u8' || key === 'captureMp4' || key === 'autoResolve' || key === 'showBubble') {
      settings[key] = !!value;
      if (key === 'forceTop') applyPanelMode();
    } else {
      settings[key] = value;
    }
    saveSettings();
    if (key === 'showBubble' || key === 'enabled') render();
  }

  function handleAction(act, id, el) {
    if (act === 'open') { openPanel(); return; }
    if (act === 'close') { closePanel(); return; }
    if (act === 'opentask') { openWorkerDirect(); return; }
    if (act === 'droptask') { state.lastFault = null; render(); return; }
    if (act === 'selall') { selectAllVisible(); return; }
    if (act === 'test') { testGopeed(); return; }
    if (act === 'export') { exportQueue(); return; }
    if (act === 'copysel') {
      var s1 = selectedItems();
      var urls = [];
      for (var i = 0; i < s1.length; i++) urls.push(s1[i].url);
      copyText(urls.join('\n'), '已复制 ' + urls.length + ' 条链接');
      return;
    }
    if (act === 'delsel') {
      var s2 = selectedItems();
      if (!s2.length) return;
      var doomed = [];
      for (var j = 0; j < s2.length; j++) doomed.push(s2[j].id);
      buryIds(doomed);
      var drop = {};
      for (var j2 = 0; j2 < s2.length; j2++) drop[s2[j2].id] = 1;
      var kept = [];
      for (var k = 0; k < queue.length; k++) {
        if (!drop[queue[k].id]) kept.push(queue[k]);
      }
      queue = kept;
      state.sel = {};
      saveQueue();
      render();
      toast('已删除 ' + s2.length + ' 条');
      return;
    }
    if (act === 'clearall') {
      if (!queue.length) { toast('队列已经是空的'); return; }
      var n = queue.length;
      var allIds = [];
      for (var c = 0; c < queue.length; c++) allIds.push(queue[c].id);
      buryIds(allIds);
      queue = [];
      state.sel = {};
      flushQueue();
      render();
      toast('已清空 ' + n + ' 条');
      return;
    }
    if (act === 'downloadsel') {
      var s3 = selectedItems();
      var files = [];
      var streams = [];
      for (var n = 0; n < s3.length; n++) {
        if (s3[n].kind === 'hls') streams.push(s3[n]);
        else files.push(s3[n]);
      }
      if (!files.length && !streams.length) { toast('所选里没有可下载的条目'); return; }
      for (var q = 0; q < files.length; q++) {
        (function (offset, item) {
          setTimeout(function () { browserDownload(item, fileNameFor(item)); }, offset * 350);
        })(q, files[q]);
      }
      if (files.length) toast('发起 ' + files.length + ' 个直链下载');
      if (streams.length) {
        for (var m = 0; m < streams.length; m++) startDownload(streams[m], { silent: true });
        toast('已开始下载 ' + streams.length + ' 个，可以关掉本页');
      }
      return;
    }
    var it = findItem(id);
    if (!it) return;
    if (act === 'del') { removeItem(id); return; }
    if (act === 'resolve') {
      it.status = 'pending';
      it.error = '';
      scheduleResolve(it);
      render();
      return;
    }
    if (act === 'download') { downloadItem(it); return; }
    if (act === 'merge') {
      startDownload(it);
      return;
    }
    if (act === 'cancelmerge') {
      if (it.dl) {
        it.dl.abort = true;
        it.dl.state = 'error';
        it.dl.error = '已取消';
        it.dl.abort = false;
        it.dl.ts = Date.now();
        it.dlDid = it.dl.ts;
      }
      it.want = 0;
      flushQueue();
      toast('已取消');
      render();
      return;
    }
    if (act === 'copy') { copyText(it.url, '链接已复制'); return; }
    if (act === 'openpage') { openPageOf(it); return; }
    if (act === 'share') { shareItem(it); return; }
    if (act === 'send') { gopeedSend(it, false); return; }
  }

  function selectAllVisible() {
    var items = visibleItems();
    if (!items.length) return;
    var all = true;
    var i;
    for (i = 0; i < items.length; i++) {
      if (!state.sel[items[i].id]) { all = false; break; }
    }
    for (i = 0; i < items.length; i++) {
      if (all) delete state.sel[items[i].id];
      else state.sel[items[i].id] = 1;
    }
    render();
  }

  function selectedItems() {
    var out = [];
    for (var i = 0; i < queue.length; i++) {
      if (state.sel[queue[i].id]) out.push(queue[i]);
    }
    return out;
  }

  function toast(text) {
    if (!state.shadow) return;
    var el = state.shadow.querySelector('.toast');
    if (!el) return;
    el.textContent = String(text || '');
    el.classList.add('on');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.classList.remove('on');
      state.toastTimer = null;
    }, 2200);
  }

  function downloadItem(it) {
    if (!it) return;
    var name = fileNameFor(it);
    if (typeof GM_download === 'function') {
      var started = false;
      try {
        GM_download({
          url: it.url,
          name: name,
          headers: gmHeaders(it),
          onload: function () { toast('下载完成'); },
          onerror: function () {
            if (!started) { started = true; toast('扩展下载失败，改用浏览器下载'); browserDownload(it, name); }
          },
          ontimeout: function () {
            if (!started) { started = true; browserDownload(it, name); }
          }
        });
        toast('已交给下载器');
        return;
      } catch (e) {}
    }
    browserDownload(it, name);
  }

  // 下载链接要新开标签接管，但绝不能把用户正在看的页面顶掉：onclick 里返回 false 拦住默认导航，
  // 再用特性串 noopener 打开（拦 window.open 的浏览器会退化成普通导航到同一地址，结果一样）。
  function browserDownload(it, name) {
    var a;
    try {
      a = document.createElement('a');
      a.href = it.url;
      a.download = name;
      a.rel = 'noopener';
      a.target = '_blank';
      a.style.display = 'none';
      a.onclick = function () {
        try {
          var w = window.open(it.url, '_blank', 'noopener,noreferrer');
          if (w) return false;
        } catch (err) {}
        return true;
      };
      document.body.appendChild(a);
      a.click();
      toast('已发起浏览器下载');
    } catch (e) {
      toast('下载失败：' + (e && e.message ? e.message : String(e)));
    }
    setTimeout(function () {
      if (a && a.parentNode) a.parentNode.removeChild(a);
    }, 1000);
  }

  // 条目自己的页面：当前页就是它时没什么可开的，否则在后台开一个新标签，当前页保持不动。
  function openPageOf(it) {
    var target = it && it.pageUrl ? String(it.pageUrl) : '';
    if (!target) { toast('这条没有记下来自哪个页面'); return; }
    if (pageKeyOf(target) === pageKeyOf(location.href) && target.split('#')[0] === location.href.split('#')[0]) {
      toast('已经在这个页面上');
      return;
    }
    try {
      var w = window.open(target, '_blank', 'noopener');
      if (w) { toast('已在后台打开'); return; }
      var a = document.createElement('a');
      a.href = target;
      a.target = '_blank';
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 1000);
      toast('已打开');
    } catch (e) {
      toast('打不开：' + (e && e.message ? e.message : String(e)));
    }
  }

  function copyText(text, msg) {
    if (!text) { toast('没有可复制的内容'); return; }
    var done = function () { toast(msg || '已复制'); };
    try {
      if (typeof GM_setClipboard === 'function') {
        GM_setClipboard(text, 'text');
        done();
        return;
      }
    } catch (e) {}
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
        return;
      }
    } catch (e) {}
    fallbackCopy(text, done);
  }

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) done();
      else toast('复制失败，请长按链接手动复制');
    } catch (e) {
      toast('复制失败');
    }
  }

  function shareItem(it) {
    if (!it) return;
    try {
      if (navigator.share) {
        navigator.share({ title: it.name, text: it.name, url: it.url }).catch(function () {});
        return;
      }
    } catch (e) {}
    copyText(it.url, '不支持系统分享，链接已复制');
  }

  function gopeedSend(it, silent) {
    var base = normalizeBase(settings.gopeedUrl);
    if (!base) {
      if (!silent) toast('先在设置里填 Gopeed 地址');
      return Promise.reject(new Error('缺少 Gopeed 地址'));
    }
    var body = {
      req: { url: it.url, extra: { header: gmHeaders(it) } },
      opts: { name: fileNameFor(it) }
    };
    var headers = { 'Content-Type': 'application/json' };
    if (settings.gopeedToken) headers['X-Api-Token'] = settings.gopeedToken;
    return gmXhr({
      method: 'POST',
      url: base + '/api/v1/tasks',
      headers: headers,
      data: JSON.stringify(body),
      timeout: 20000
    }).then(function (res) {
      if (res.status < 200 || res.status >= 300) throw new Error('HTTP ' + res.status);
      it.sent = true;
      saveQueue();
      if (!silent) {
        toast('已发送到 Gopeed');
        render();
      }
    }).catch(function (err) {
      if (!silent) toast('发送失败：' + (err && err.message ? err.message : String(err)));
      throw err;
    });
  }

  function sendItems(items) {
    if (!items || !items.length) return;
    var index = 0;
    var ok = 0;
    var next = function () {
      if (index >= items.length) {
        toast('已发送 ' + ok + ' / ' + items.length);
        render();
        return;
      }
      var it = items[index++];
      gopeedSend(it, true).then(function () {
        ok++;
        next();
      }, function () {
        next();
      });
    };
    next();
  }

  function testGopeed() {
    var base = normalizeBase(settings.gopeedUrl);
    if (!base) { toast('先填 Gopeed 地址'); return; }
    var headers = {};
    if (settings.gopeedToken) headers['X-Api-Token'] = settings.gopeedToken;
    toast('正在连接...');
    gmXhr({ url: base + '/api/v1/tasks', headers: headers, timeout: 8000 }).then(function (res) {
      if (res.status >= 200 && res.status < 300) toast('连接成功，Token 有效');
      else if (res.status === 401 || res.status === 403) toast('能连上，但 Token 不对');
      else toast('连接失败：HTTP ' + res.status);
    }).catch(function (err) {
      toast('连接失败：' + (err && err.message ? err.message : String(err)));
    });
  }

  function exportQueue() {
    var data = [];
    for (var i = 0; i < queue.length; i++) {
      var it = queue[i];
      data.push({
        url: it.url,
        kind: it.kind,
        name: it.name,
        pageUrl: it.pageUrl,
        duration: it.duration,
        encrypted: it.encrypted
      });
    }
    copyText(JSON.stringify(data, null, 2), '队列已复制为 JSON');
  }

  function muteWorkerMedia() {
    var els = document.querySelectorAll('video,audio');
    for (var i = 0; i < els.length; i++) {
      try { els[i].muted = true; els[i].pause(); } catch (e) {}
    }
  }

  // 任何页面（顶层或 iframe）都能喊任务页去开窗口、立刻跑一轮。
  function pumpWorker() {
    if (IS_WORKER) return;
    if (workerAlive()) return;
    try {
      window.open(workerUrl(), 'mms_worker_' + Date.now().toString(36), 'width=420,height=320,left=40,top=40');
    } catch (e) {}
  }

  function runWorkerTick() {
    if (!IS_WORKER) return;
    if (!workerAlive()) beatWorker();
    if (state.tick) state.tick();
  }

  function runWorker() {
    state.workerTab = Date.now() % 100000;
    // 后台页载入的是同一个站点，不拦一下会跟着自动播放、甚至出声，用户在别的页面看着莫名其妙。
    try { document.title = '下载中 · 别关闭此页'; } catch (e) {}
    document.addEventListener('play', function (e) {
      try { e.target.muted = true; e.target.pause(); } catch (err) {}
    }, true);
    setInterval(muteWorkerMedia, 1500);
    muteWorkerMedia();
    beatWorker();
    setInterval(beatWorker, 8000);
    watchQueueStore();
    // 页面一打开就把存储接进来：发起的页面刚写下 want，本页的内存队列还是空的，等轮询会先空 1.2 秒。
    queue = loadQueue();
    render();
    var ticking = false;
    var tick = state.tick = function () {
      if (ticking) return;
      if (state.pendingRun) {
        ticking = true;
        var run = state.pendingRun;
        state.pendingRun = null;
        run().catch(function () {}).then(function () { ticking = false; });
        return;
      }
      var next = null;
      for (var i = 0; i < queue.length; i++) {
        var it = queue[i];
        // 已经有结果（跑完 / 报错）的条目不再自动重来：用户再点一次下载会重置 dl，那时才该跑。
        if (!it.want || it.kind !== 'hls') continue;
        var st = it.dl && it.dl.state;
        if (st === 'downloading' || st === 'parsing' || st === 'done' || st === 'error') continue;
        next = it;
        break;
      }
      if (!next) { ticking = false; return; }
      ticking = true;
      next.want = 0;
      saveQueue();
      mergeItem(next).catch(function () {}).then(function () {
        ticking = false;
        setTimeout(tick, 300);
      });
    };
    setInterval(function () { if (state.tick) state.tick(); }, 1200);
    // 没有 GM 值变更事件时（退回 localStorage 的环境），后台页只能靠轮询发现新任务。
    if (!GM.watchable) {
      setInterval(function () {
        var stored = loadQueue();
        for (var i = 0; i < stored.length; i++) {
          var s = stored[i];
          if (!s.want) continue;
          var mine = findItem(s.id);
          // 存储里带着比本页更新的进度就以存储为准：前台退出前留下的旧快照 want=1、dl=null，
          // 无脑跟着置 want 会让已经跑完（或正在跑）的任务再下一遍。
          if (mine) {
            if (adoptDownload(mine, s)) continue;
            if (!mine.dl && s.want) mine.want = 1;
            continue;
          }
          queue.unshift(s);
        }
      }, 2000);
    }
    tick();
    resumePendingResolve();
    setInterval(resumePendingResolve, 5000);
    // 列表空了就收摊：后台页常驻会一直占一个标签，用户还得自己记得关。
    var idleSince = Date.now();
    setInterval(function () {
      var busy = false;
      for (var i = 0; i < queue.length; i++) {
        var dl = queue[i].dl;
        if (queue[i].want || queue[i].status === 'resolving' || queue[i].status === 'pending' || (dl && (dl.state === 'parsing' || dl.state === 'downloading'))) { busy = true; break; }
      }
      if (busy) { idleSince = Date.now(); return; }
      if (Date.now() - idleSince < 60000) return;
      renderWorker();
      // 不给 window.close 兜底：关不掉时心跳还在，前台就不会再开第二个页面抢同一批任务。
      try { window.close(); } catch (e) {}
    }, 5000);
    setInterval(function () { if (state.shadow) renderWorker(); }, 700);
  }

  function init() {
    if (!IS_BROWSER || state.inited) return;
    state.inited = true;
    installHooks();
    if (IS_WORKER) {
      ensureUI();
      runWorker();
      return;
    }
    if (!IS_TOP) {
      scanMedia();
      return;
    }
    try { window.addEventListener('message', onWindowMessage, false); } catch (e) {}
    GM.menu('打开媒体面板', function () { openPanel(); });
    GM.menu('扫描本页媒体', function () { scanMedia(); toast('已扫描本页视频标签'); });
    GM.menu('清空本页记录', function () {
      var key = pageKeyOf(location.href);
      var kept = [];
      var dropIds = [];
      for (var i = 0; i < queue.length; i++) {
        if (queue[i].pageKey !== key) kept.push(queue[i]);
        else dropIds.push(queue[i].id);
      }
      buryIds(dropIds);
      queue = kept;
      state.sel = {};
      saveQueue();
      render();
      toast('已清空本页记录');
    });
    watchQueueStore();
    resumePendingResolve();
    retryErrored();
    shareGroupTitles();
    if (demoteSharedPageTitles()) saveQueue();
    setInterval(fillMissingDurations, 2500);
    setInterval(fetchTweetTitles, 3000);
    setInterval(function () {
      var a = demoteSharedPageTitles();
      var b = shareGroupTitles();
      // 取正文失败过的条目至少挂上作者名，免得整列都是「video.twimg.com 视频流」。
      var c = false;
      for (var q = 0; q < queue.length; q++) {
        if (!queue[q].properTitle && Number(queue[q].titleFails) > 0 && applyAuthorFallback(queue[q])) c = true;
      }
      if (a || b || c) { saveQueue(); render(); }
    }, 4000);
    // 用户点了下载却在上面的弹窗起来之前就关掉了页面，任务还留在队列里；下次任意页面载入时补上。
    if (hasWanted() && !workerAlive()) ensureWorker();
    applyTheme();
    scanMedia();
    setTimeout(function () { scanMedia(); ensureUI(); }, 600);
    setTimeout(function () { scanMedia(); render(); }, 2500);
    // 单页应用的标题和正文常常比视频更晚出现，抓到之后再补几轮名字。
    var retitles = [1500, 4000, 8000];
    for (var ri = 0; ri < retitles.length; ri++) {
      setTimeout(function () {
        if (retitleWeak()) render();
      }, retitles[ri]);
    }
    window.addEventListener('pagehide', flushQueue, false);
    document.addEventListener('fullscreenchange', function () {
      refreshTopLayer();
    }, false);
  }

  if (!IS_BROWSER && typeof module !== 'undefined' && module.exports) {
    module.exports = {
      rebasePlan: rebasePlan,
      tsFirstPts: tsFirstPts,
      tsShift: tsShift,
      parseM3U8: parseM3U8,
      parseSegments: parseSegments,
      seqToIv: seqToIv,
      hexToU8: hexToU8,
      parseAttrs: parseAttrs,
      resolveUrl: resolveUrl,
      classifyUrl: classifyUrl,
      guessBaseName: guessBaseName,
      fileNameFor: fileNameFor,
      safeFileName: safeFileName,
      qualityTag: qualityTag,
      downloadName: downloadName,
      aesCbcDecrypt: aesCbcDecrypt,
      durationText: durationText,
      normalizeBase: normalizeBase,
      isTwimgAudioOnly: isTwimgAudioOnly,
      isHlsInitSegment: isHlsInitSegment,
      mp4DurationFromHead: mp4DurationFromHead,
      groupKeyOf: groupKeyOf,
      looksLikeHandle: looksLikeHandle,
      looksLikeComponent: looksLikeComponent,
      looksLikeHash: looksLikeHash,
      tweetUserOf: tweetUserOf,
      tweetTextFromHtml: tweetTextFromHtml,
      tweetAuthorFromHtml: tweetAuthorFromHtml,
      tweetUrlFromPageUrl: tweetUrlFromPageUrl,
      retryLater: retryLater
    };
  }

  if (IS_BROWSER) {
    try {
      root.__MMS_TEST__ = {
        inject: function (list) {
          for (var i = 0; i < list.length; i++) {
            var raw = list[i] || {};
            var c = classifyUrl(raw.url);
            if (!c) continue;
            var item = makeItem(c.url, raw.kind === 'hls' ? 'hls' : c.kind, {
              pageUrl: raw.pageUrl || location.href,
              title: raw.title || document.title
            });
            if (raw.title && !isGenericName(raw.title)) {
              item.name = safeFileName(raw.title);
              item.properTitle = raw.title;
              item.titleKind = raw.titleKind === 'page' ? 'page' : 'text';
            }
            item.status = raw.pending ? 'pending' : (raw.status || 'ready');
            item.duration = Number(raw.duration) || 0;
            item.segments = Number(raw.segments) || 0;
            item.encrypted = !!raw.encrypted;
            if (raw.variants) item.variants = raw.variants;
            if (raw.dl) item.dl = raw.dl;
            if (raw.dlError) item.error = raw.dlError;
            if (raw.want) item.want = 1;
            if (raw.savedAt) { item.savedAt = raw.savedAt; item.savedName = raw.savedName || ''; }
            // 早先抓下来的条目没记 permalink；同一条视频又出现在这一页时补回来。
            if (!item.tweetUrl && item.groupKey) {
              var mapped = tweetUrlForMedia(String(item.groupKey).replace(/^tw-/, ''));
              if (mapped) { item.tweetUrl = mapped; item.titleTried = 0; }
            }
            queue.push(item);
            if (raw.pending) scheduleResolve(item);
            if (raw.keepStatus) item.status = raw.status;
          }
          render();
        },
        open: openPanel,
        close: closePanel,
        download: function (id) { startDownload(findItem(id)); },
        stored: function () { flushQueue(); return GM.get(K_QUEUE, []); },
        lastBlob: function () { return state.lastMergeBlob || null; },
        clear: function () { return handleAction('clearall'); },
        share: function () { var c = shareGroupTitles(); if (c) saveQueue(); return c; },
        demote: function () { var c = demoteSharedPageTitles(); if (c) saveQueue(); return c; },
        titleKinds: function () { return queue.map(function (it) { return it.titleKind || ''; }); },
        tweetHtml: function (html) { return tweetTextFromHtml(html); },
        tweetUrlOf: function (id) { return tweetUrlForMedia(id); },
        names: function () { return queue.map(function (it) { return { id: it.id, name: it.name, shown: displayName(it) }; }); },
        store: function () { return GM.get(K_QUEUE, null); },
        backend: function () { return GM.ext ? 'extension' : (typeof GM_getValue === 'function' ? 'gm' : 'local'); },
        // 模拟「别的页面写回来的快照」，用来验存储后端与合并逻辑，不碰页面存储。
        pushStore: function (list) {
          var copy = JSON.parse(JSON.stringify(list || []));
          GM.set(K_QUEUE, copy);
          receiveQueue(copy);
          return GM.get(K_QUEUE, null);
        },
        mux: function () { return getMux(); },
        adopt: function (url, sec) { return adoptDuration(url, sec); },
        fault: function (name, error) { state.lastFault = { name: name, error: error, note: '', ts: Date.now() }; render(); },
        dlNow: function () { return dlRows().active.map(function (it) { return displayName(it); }); },
        dlPast: function () { return dlRows().past.map(function (it) { return displayName(it); }); },
        adoptDl: adoptDownload,
        busyElsewhere: busyElsewhere,
        flush: function () { flushQueue(); return GM.get(K_QUEUE, null); },
        titleForGroup: titleForGroup,
        probe: function (url) {
          return gmXhr({ url: url, headers: {}, timeout: 12000 }).then(function (res) {
            return { ok: true, status: res.status, len: res.text.length };
          }, function (err) {
            return { ok: false, error: String((err && err.message) || err) };
          });
        },
        realm: function () {
          var out = { origin: '', fetchType: typeof fetch, hasUnsafeWindow: typeof unsafeWindow, url: location.href };
          try { out.origin = String(window.origin); } catch (e) {}
          try { out.isSecureContext = window.isSecureContext; } catch (e) {}
          return out;
        },
        env: function () {
          return {
            gmXhr: typeof GM_xmlhttpRequest,
            gmSet: typeof GM_setValue,
            gmGet: typeof GM_getValue,
            gmDownload: typeof GM_download,
            gm: typeof GM,
            gmXhr2: typeof (typeof GM !== 'undefined' && GM && GM.xmlHttpRequest)
          };
        },
        dump: function () { return JSON.parse(JSON.stringify(queue)); },
        merge: function (id, autoSave) {
          var it = findItem(id);
          if (!it) return Promise.reject(new Error('item not found'));
          var saved = settings.maxMergeMB;
          return mergeHls(it, { autoSave: autoSave === true }).then(function (info) {
            settings.maxMergeMB = saved;
            state.mergeResult = info;
            return info;
          });
        },
        items: function () {
          return queue.map(function (it) {
            return { id: it.id, url: it.url, kind: it.kind, status: it.status, variants: (it.variants || []).length, duration: it.duration, segments: it.segments };
          });
        },
        set: function (patch) {
          for (var k in patch) {
            if (Object.prototype.hasOwnProperty.call(patch, k)) settings[k] = patch[k];
          }
          applyTheme();
          applyPanelMode();
          render();
        },
        panel: function () {
          var host = state.host;
          return {
            zIndex: host ? host.style.zIndex : '',
            popover: host ? (host.getAttribute('popover') || '') : '',
            topLayer: isTopLayerOpen(host),
            panelPos: settings.panelPos || 'bottom',
            forceTop: settings.forceTop !== false,
            hasSheet: !!(state.shadow && state.shadow.querySelector('.sheet'))
          };
        }
      };
    } catch (e) {}
  }

  function boot() {
    settings = loadSettings();
    queue = loadQueue();
  }

  if (IS_BROWSER) {
    var started = false;
    var start = function () {
      if (started) return;
      started = true;
      boot();
      init();
    };
    // 扩展里脚本自己调扩展 API 要等后台那一侧就绪；手机上直接连调会被丢，先等一会儿再开始。
    // 扩展里脚本自己调扩展 API 要等后台那一侧就绪；手机上直接连调会被丢，先等一会儿再开始。
    // 任务页是刚打开的空白页，让它先挂出来，别等存储。
    var bootDelay = GM.ext && !IS_WORKER ? 150 : 0;
    setTimeout(function () { GM.ready.then(start, start); }, bootDelay);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      setTimeout(start, 0);
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);

