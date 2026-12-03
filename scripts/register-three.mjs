import {registerHooks} from 'node:module';
const three=new URL('../public/vendor/three.module.js',import.meta.url).href;
registerHooks({resolve(specifier,context,next){
 if(specifier==='three')return {url:three,shortCircuit:true};
 return next(specifier,context);
}});
