// bake.c: the light inside the house, traced on a grid of points (build.mjs runs it: cc -O3 -march=native -ffast-math).
//   bake DIR SPP THREADS: reads DIR/scene.txt, tri.bin, col.bin, mask.bin; writes DIR/probes.f32 and DIR/open.f32
// Source 0 is an even white sky, the next ones a white sun each, the last the lamps. For each: how much light passes a
// point and which way it mostly comes from. mask: 1 a point indoors (all of it), 0 outdoors (only how much open sky it
// has round it and the lamps' own light, for the porch and the walls outside).
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <pthread.h>
typedef struct{float x,y,z;}V;static inline V v(float x,float y,float z){V a={x,y,z};return a;}
#define OP(n,o) static inline V n(V a,V b){return v(a.x o b.x,a.y o b.y,a.z o b.z);}
OP(add,+)OP(sub,-)OP(mul,*)
static inline V sc(V a,float s){return v(a.x*s,a.y*s,a.z*s);}static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}static inline V cr(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}static inline V nz(V a){return sc(a,1/sqrtf(dot(a,a)+1e-30f));}
typedef struct{V p,a,b,n;V c;float f;}T;typedef struct{float lo[3];int l;float hi[3];int n;}N;
static T*t;static N*nd;static int nn,nt;static float*cen;static int*ix;static float*tl,*th;
static int build(int s,int e){int id=nn++;N*q=&nd[id];for(int k=0;k<3;k++){q->lo[k]=1e9;q->hi[k]=-1e9;}float cl[3]={1e9,1e9,1e9},ch[3]={-1e9,-1e9,-1e9};for(int i=s;i<e;i++)for(int k=0;k<3;k++){int j=ix[i]*3+k;if(tl[j]<q->lo[k])q->lo[k]=tl[j];if(th[j]>q->hi[k])q->hi[k]=th[j];if(cen[j]<cl[k])cl[k]=cen[j];if(cen[j]>ch[k])ch[k]=cen[j];}
 if(e-s<=4){q->l=s;q->n=e-s;return id;}
 float best=1e30;int bk=-1,bb=0;for(int k=0;k<3;k++){float w=ch[k]-cl[k];if(w<1e-6)continue;enum{B=16};float lo[B][3],hi[B][3];int c[B]={0};for(int b=0;b<B;b++)for(int m=0;m<3;m++){lo[b][m]=1e9;hi[b][m]=-1e9;}for(int i=s;i<e;i++){int b=(cen[ix[i]*3+k]-cl[k])/w*B;if(b>B-1)b=B-1;c[b]++;for(int m=0;m<3;m++){float a=tl[ix[i]*3+m],z=th[ix[i]*3+m];if(a<lo[b][m])lo[b][m]=a;if(z>hi[b][m])hi[b][m]=z;}}
  float ra[B];int rc[B];float L[3]={1e9,1e9,1e9},H[3]={-1e9,-1e9,-1e9};int n=0;for(int b=B-1;b>0;b--){n+=c[b];for(int m=0;m<3;m++){L[m]=fminf(L[m],lo[b][m]);H[m]=fmaxf(H[m],hi[b][m]);}float x=H[0]-L[0],y=H[1]-L[1],z=H[2]-L[2];ra[b]=n?x*y+y*z+z*x:0;rc[b]=n;}
  for(int m=0;m<3;m++){L[m]=1e9;H[m]=-1e9;}n=0;for(int b=0;b<B-1;b++){n+=c[b];for(int m=0;m<3;m++){L[m]=fminf(L[m],lo[b][m]);H[m]=fmaxf(H[m],hi[b][m]);}if(!n||!rc[b+1])continue;float x=H[0]-L[0],y=H[1]-L[1],z=H[2]-L[2],co=(x*y+y*z+z*x)*n+ra[b+1]*rc[b+1];if(co<best){best=co;bk=k;bb=b;}}}
 int m;if(bk<0)m=(s+e)/2;else{float w=ch[bk]-cl[bk];int i=s,j=e-1;while(i<=j){int b=(cen[ix[i]*3+bk]-cl[bk])/w*16;if(b>15)b=15;if(b<=bb)i++;else{int x=ix[i];ix[i]=ix[j];ix[j--]=x;}}m=i;if(m==s||m==e)m=(s+e)/2;}
 build(s,m);int r=build(m,e);nd[id].l=r;nd[id].n=0;return id;}
typedef struct{unsigned long long s;}R;static inline float rf(R*r){r->s^=r->s<<13;r->s^=r->s>>7;r->s^=r->s<<17;return (r->s>>40)*(1.f/16777216.f);}
static inline int tr(V o,V d,float mx,float*ot,int any,R*rg){float iv[3]={1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z)},O[3]={o.x,o.y,o.z};int st[64],sp=0,c=0,hit=-1;for(;;){N*q=&nd[c];float a=1e-4f,b=mx;for(int k=0;k<3;k++){float x=(q->lo[k]-O[k])*iv[k],y=(q->hi[k]-O[k])*iv[k];a=fmaxf(a,fminf(x,y));b=fminf(b,fmaxf(x,y));}
  if(a<=b*1.00001f){if(!q->n){float da=0;int ax=0;/*order by nearer child centre*/int l=c+1,r=q->l;float dl=0,dr=0;for(int k=0;k<3;k++){float dk=((float*)&d)[k];dl+=(nd[l].lo[k]+nd[l].hi[k])*dk;dr+=(nd[r].lo[k]+nd[r].hi[k])*dk;}if(dl<dr){st[sp++]=r;c=l;}else{st[sp++]=l;c=r;}continue;}
   for(int i=q->l;i<q->l+q->n;i++){T*u=&t[i];V p=cr(d,u->b);float dt=dot(u->a,p);if(fabsf(dt)<1e-12f)continue;float id=1/dt;V s=sub(o,u->p);float U=dot(s,p)*id;if(U<0||U>1)continue;V Q=cr(s,u->a);float W=dot(d,Q)*id;if(W<0||U+W>1)continue;float z=dot(u->b,Q)*id;if(z>1e-4f&&z<mx){if(u->f>0&&rf(rg)<.5f)continue;if(any)return i;mx=z;hit=i;}}}
  if(!sp)break;c=st[--sp];}
 *ot=mx;return hit;}
#define MK 12
static int G[3],NK,NL;static float g0[3],gs;static V sd[MK],si[MK];static V lp[128],lc[128];static float*out;static unsigned char*bad;static int SPP;static int NS;
static inline int b_nan(float x){return !(x<1e6f);}
static unsigned char*mask;static float*opn;
static inline V cosd(V n,R*r){float a=6.2831853f*rf(r),z=2*rf(r)-1,s=sqrtf(1-z*z);return nz(add(n,v(cosf(a)*s,sinf(a)*s,z*.999f)));}
static void shade(V p,V n,V al,V*L,R*r){float z;for(int k=0;k<NK;k++){float c=dot(n,sd[k]);if(c<=0||si[k].x<=0)continue;V d=nz(add(sd[k],sc(v(rf(r)-.5f,rf(r)-.5f,rf(r)-.5f),.01f)));if(tr(p,d,200,&z,1,r)<0)L[k]=add(L[k],mul(al,sc(si[k],c*.31831f)));}
 /*lamps: pick two by unshadowed strength*/float w[128],sum=0;for(int i=0;i<NL;i++){V d=sub(lp[i],p);float d2=dot(d,d)+.02f;float c=dot(n,d);w[i]=c>0?(lc[i].x+lc[i].y)*c/(d2*sqrtf(d2)):0;sum+=w[i];}if(sum>0)for(int s=0;s<2;s++){float x=rf(r)*sum;int i=0;while(i<NL-1&&(x-=w[i])>0)i++;if(w[i]<=0)continue;V q=add(lp[i],sc(v(rf(r)-.5f,rf(r)-.5f,rf(r)-.5f),.22f)),d=sub(q,p);float D=sqrtf(dot(d,d));if(tr(p,sc(d,1/D),D-.02f,&z,1,r)<0){float g=w[i]/(lc[i].x+lc[i].y);L[NK]=add(L[NK],mul(al,sc(lc[i],g*.31831f*sum/w[i]*.5f)));}}}
static int nx;static pthread_mutex_t mu=PTHREAD_MUTEX_INITIALIZER;
static void*work(void*_){for(;;){pthread_mutex_lock(&mu);int j=nx++;pthread_mutex_unlock(&mu);if(j>=G[1]*G[2])return 0;int y=j%G[1],zz=j/G[1];for(int x=0;x<G[0];x++){int id=x+G[0]*(y+G[1]*zz);R r={(id+1)*0x9E3779B97F4A7C15ull|1};for(int i=0;i<4;i++)rf(&r);V o=v(g0[0]+gs*x,g0[1]+gs*y,g0[2]+gs*zz);float*q=out+(size_t)id*NS*6;int bk=0,ht=0,in=mask[id];float op=0;float rot=rf(&r),rz=rf(&r);
   /*lamps lighting the probe directly*/float zt;for(int i=0;i<NL;i++){V d=sub(lp[i],o);float d2=dot(d,d);if(d2>90)continue;int vis=0;for(int s=0;s<4;s++){V e=sub(add(lp[i],sc(v(rf(&r)-.5f,rf(&r)-.5f,rf(&r)-.5f),.22f)),o);float D=sqrtf(dot(e,e));if(tr(o,sc(e,1/D),D-.02f,&zt,1,&r)<0)vis++;}if(!vis)continue;float w=vis/4.f/(d2+.06f)/12.566f;V n=nz(d);float*u=q+NK*6;u[0]+=lc[i].x*w;u[1]+=lc[i].y*w;u[2]+=lc[i].z*w;float l=(lc[i].x*.3f+lc[i].y*.6f+lc[i].z*.1f)*w;u[3]+=l*n.x;u[4]+=l*n.y;u[5]+=l*n.z;}
   for(int s=0;s<SPP;s++){float a=(s*.61803398875f+rot)*6.2831853f,c=1-2*(s+rz)/SPP,sn=sqrtf(fmaxf(0,1-c*c));V d0=v(cosf(a)*sn,c,sinf(a)*sn),d=d0,p=o,th=v(1,1,1),L[MK+1];memset(L,0,sizeof L);for(int b=0;b<(in?4:1);b++){float z;int h=tr(p,d,300,&z,0,&r);if(h<0){if(d.y>0){L[0]=add(L[0],th);if(!b)op+=1.f/SPP;}break;}T*u=&t[h];V n=u->n;if(dot(n,d)>0){if(!b&&u->f==0)bk++;n=sc(n,-1);}if(!b)ht++;p=add(add(p,sc(d,z)),sc(n,.002f));if(!in)break;V al=u->c;V E[MK+1];memset(E,0,sizeof E);shade(p,n,al,E,&r);for(int k=0;k<NS;k++)L[k]=add(L[k],mul(th,E[k]));th=mul(th,al);if(b==3)break;d=cosd(n,&r);}
    for(int k=0;k<NS;k++){float w=1.f/SPP;float m=L[k].x+L[k].y+L[k].z;if(b_nan(m))continue;q[k*6]+=L[k].x*w;q[k*6+1]+=L[k].y*w;q[k*6+2]+=L[k].z*w;float l=(L[k].x*.3f+L[k].y*.6f+L[k].z*.1f)*w;q[k*6+3]+=l*d0.x;q[k*6+4]+=l*d0.y;q[k*6+5]+=l*d0.z;}}
   bad[id]=bk>SPP*.28f;opn[id]=fminf(1,op*2);}}}
int main(int c,char**a){char pn[512];
#define IN(n) (snprintf(pn,512,"%s/%s",a[1],n),fopen(pn,"rb"))
 SPP=atoi(a[2]);FILE*f=IN("scene.txt");if(fscanf(f,"%d %d %d %d %f %f %f %f %d",&nt,G,G+1,G+2,g0,g0+1,g0+2,&gs,&NK)!=9)return 1;NS=NK+1;
 for(int k=0;k<NK;k++)if(fscanf(f,"%f %f %f %f",&sd[k].x,&sd[k].y,&sd[k].z,&si[k].x)!=4)return 1;else si[k].y=si[k].z=si[k].x;
 if(fscanf(f,"%d",&NL)!=1)return 1;for(int i=0;i<NL;i++)if(fscanf(f,"%f %f %f %f %f %f",&lp[i].x,&lp[i].y,&lp[i].z,&lc[i].x,&lc[i].y,&lc[i].z)!=6)return 1;fclose(f);
 float*P=malloc(nt*36ul),*C=malloc(nt*16ul);f=IN("tri.bin");fread(P,36,nt,f);fclose(f);f=IN("col.bin");fread(C,16,nt,f);fclose(f);T*s=malloc(nt*sizeof(T));tl=malloc(nt*12ul);th=malloc(nt*12ul);cen=malloc(nt*12ul);ix=malloc(nt*4ul);for(int i=0;i<nt;i++){float*q=P+i*9;ix[i]=i;for(int k=0;k<3;k++){tl[i*3+k]=fminf(q[k],fminf(q[3+k],q[6+k]))-1e-4f;th[i*3+k]=fmaxf(q[k],fmaxf(q[3+k],q[6+k]))+1e-4f;cen[i*3+k]=(tl[i*3+k]+th[i*3+k])*.5f;}V p=v(q[0],q[1],q[2]);s[i].p=p;s[i].a=sub(v(q[3],q[4],q[5]),p);s[i].b=sub(v(q[6],q[7],q[8]),p);s[i].n=nz(cr(s[i].a,s[i].b));s[i].c=v(fminf(.85f,C[i*4]),fminf(.85f,C[i*4+1]),fminf(.85f,C[i*4+2]));s[i].f=C[i*4+3];}
 nd=malloc(sizeof(N)*2ul*nt);build(0,nt);t=malloc(nt*sizeof(T));for(int i=0;i<nt;i++)t[i]=s[ix[i]];fprintf(stderr,"bvh %d nodes\n",nn);
 size_t n=(size_t)G[0]*G[1]*G[2];out=calloc(n*NS*6,4);bad=calloc(n,1);pthread_t q[8];int J=atoi(a[3]);mask=malloc(n);opn=calloc(n,4);f=IN("mask.bin");if(fread(mask,1,n,f)!=n)return 1;fclose(f);for(int i=0;i<J;i++)pthread_create(q+i,0,work,0);for(int i=0;i<J;i++)pthread_join(q[i],0);
 /*smooth between probes that can see each other*/R r={99};int st[3]={1,G[0],G[0]*G[1]};unsigned char*see=calloc(n,1);for(size_t i=0;i<n;i++){int X[3]={i%G[0],(i/G[0])%G[1],i/st[2]};for(int k=0;k<3;k++)if(X[k]<G[k]-1&&!bad[i]&&!bad[i+st[k]]&&mask[i]==mask[i+st[k]]){V o=v(g0[0]+gs*X[0],g0[1]+gs*X[1],g0[2]+gs*X[2]),d=v(k==0,k==1,k==2);float z;if(tr(o,d,gs,&z,1,&r)<0)see[i]|=1<<k;}}
 float*tmp=malloc(n*NS*24);for(int it=0;it<2;it++)for(int k=0;k<3;k++){for(size_t i=0;i<n;i++)for(int j=0;j<NS*6;j++){float w=2,s=2*out[i*NS*6+j];if(see[i]>>k&1){w++;s+=out[(i+st[k])*NS*6+j];}if(i>=(size_t)st[k]&&see[i-st[k]]>>k&1){w++;s+=out[(i-st[k])*NS*6+j];}tmp[i*NS*6+j]=s/w;}float*x=out;out=tmp;tmp=x;}
 /*fill probes buried in walls from their neighbours*/int nb=0;for(size_t i=0;i<n;i++)nb+=bad[i];for(int it=0;it<6;it++){unsigned char*b2=malloc(n);memcpy(b2,bad,n);for(size_t i=0;i<n;i++)if(bad[i]){int X[3]={i%G[0],(i/G[0])%G[1],i/st[2]};float w=0,s[96]={0};for(int k=0;k<3;k++)for(int e=-1;e<2;e+=2){if(X[k]+e<0||X[k]+e>=G[k])continue;size_t m=i+e*st[k];if(bad[m]||mask[m]!=mask[i])continue;w++;for(int j=0;j<NS*6;j++)s[j]+=out[m*NS*6+j];}if(w>0){for(int j=0;j<NS*6;j++)out[i*NS*6+j]=s[j]/w;b2[i]=0;}}memcpy(bad,b2,n);free(b2);}
 fprintf(stderr,"buried %d of %zu\n",nb,n);f=(snprintf(pn,512,"%s/probes.f32",a[1]),fopen(pn,"wb"));fwrite(out,24*NS,n,f);fclose(f);snprintf(pn,512,"%s/open.f32",a[1]);f=fopen(pn,"wb");fwrite(opn,4,n,f);fclose(f);return 0;}
