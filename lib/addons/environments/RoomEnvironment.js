/* Small room used to make soft image-based lighting (reflections) with PMREMGenerator.
   Same idea and API as three.js examples/jsm/environments/RoomEnvironment.js (r160). */
import {BackSide,BoxGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,PointLight,Scene} from 'three';

class RoomEnvironment extends Scene{
  constructor(){
    super();
    const geometry=new BoxGeometry();geometry.deleteAttribute('uv');
    const roomMaterial=new MeshStandardMaterial({side:BackSide});
    const boxMaterial=new MeshStandardMaterial();
    const mainLight=new PointLight(0xffffff,900,28,2);mainLight.position.set(0.418,16.199,0.300);this.add(mainLight);
    const room=new Mesh(geometry,roomMaterial);room.position.set(-0.757,13.219,0.717);room.scale.set(31.713,28.305,28.591);this.add(room);
    const boxes=[[-10.906,2.009,1.846,-0.195,2.426,2.425,1.031],[-5.607,-0.754,-0.758,0.994,1.735,1.535,3.299],[6.167,0.857,7.803,0.561,3.857,3.392,2.656],[-2.017,0.018,6.124,0.333,2.661,1.071,2.200],[-2.202,0.355,-0.573,0.002,1.098,0.966,1.081],[1.973,0.316,-2.900,0.000,0.919,0.904,0.837]];
    for(const [x,y,z,ry,sx,sy,sz] of boxes){const b=new Mesh(geometry,boxMaterial);b.position.set(x,y,z);b.rotation.set(0,ry,0);b.scale.set(sx,sy,sz);this.add(b)}
    const lights=[[[-16.116,14.37,8.208],[0.1,2.428,2.739],50],[[-16.109,18.021,-8.207],[0.1,2.425,2.751],50],[[14.904,12.198,-1.832],[0.15,4.265,6.331],17],[[-0.462,8.89,14.520],[4.38,5.441,0.088],43],[[3.235,11.486,-12.541],[2.5,2.0,0.1],20],[[0.0,20.0,0.0],[1.0,0.1,1.0],100]];
    for(const [p,s,i] of lights){const m=new Mesh(geometry,new MeshBasicMaterial({color:0xffffff}));m.material.color.setScalar(i);m.position.set(...p);m.scale.set(...s);this.add(m)}
  }
  dispose(){const seen=new Set();this.traverse(o=>{if(o.isMesh){if(!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose()}o.material.dispose()}})}
}
export {RoomEnvironment};
