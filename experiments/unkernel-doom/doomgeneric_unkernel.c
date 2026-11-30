/* SPDX-License-Identifier: GPL-2.0-or-later */
#include "doomgeneric.h"
#include "doomkeys.h"
#include <fcntl.h>
#include <linux/fb.h>
#include <stdio.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <time.h>
#include <unistd.h>
#include <stdint.h>
static unsigned char *pixels;
static unsigned stride;
static int input;
struct key_event { long sec,usec; uint16_t type,code; int32_t value; };
static void fail(const char *msg){perror(msg);exit(1);}
void DG_Init(void){
 struct fb_fix_screeninfo fixed;
 struct fb_var_screeninfo var;
 int fb=open("/dev/fb0",O_RDWR);
 if(fb<0||ioctl(fb,FBIOGET_VSCREENINFO,&var)<0||ioctl(fb,FBIOGET_FSCREENINFO,&fixed)<0)fail("framebuffer");
 if(var.xres<DOOMGENERIC_RESX||var.yres<DOOMGENERIC_RESY||var.bits_per_pixel!=32||fixed.line_length<DOOMGENERIC_RESX*4){fputs("unsupported framebuffer mode\n",stderr);exit(1);}
 stride=fixed.line_length;
 pixels=mmap(NULL,stride*var.yres,PROT_READ|PROT_WRITE,MAP_SHARED,fb,0);
 if(pixels==MAP_FAILED)fail("framebuffer mmap");
 input=open("/dev/input/event0",O_RDONLY|O_NONBLOCK);
 if(input<0)fail("keyboard evdev");
 fprintf(stderr,"DOOM_AARCH64_READY %ux%u\n",var.xres,var.yres);
}
// The host sends a one-byte tick duration over the guest's stdin.
static uint32_t ticks=1;
void DG_DrawFrame(void){for(unsigned y=0;y<DOOMGENERIC_RESY;y++)memcpy(pixels+y*stride,DG_ScreenBuffer+y*DOOMGENERIC_RESX,DOOMGENERIC_RESX*4);}
void DG_SleepMs(uint32_t ms){ticks+=ms;}
uint32_t DG_GetTicksMs(void){return ticks++;}
int DG_GetKey(int *pressed,unsigned char *key){
 struct key_event e;while(read(input,&e,sizeof(e))==sizeof(e)){
 if(e.type!=1||e.value==2)continue;
 switch(e.code){case 103:*key=KEY_UPARROW;break;case 108:*key=KEY_DOWNARROW;break;case 105:*key=KEY_LEFTARROW;break;case 106:*key=KEY_RIGHTARROW;break;
 case 29:*key=KEY_FIRE;break;case 57:*key=KEY_USE;break;case 28:*key=KEY_ENTER;break;case 1:*key=KEY_ESCAPE;break;
 case 42:*key=KEY_RSHIFT;break;case 30:*key=KEY_STRAFE_L;break;case 32:*key=KEY_STRAFE_R;break;default:continue;}
 *pressed=e.value!=0;return 1;
 }return 0;
}
void DG_SetWindowTitle(const char *t){(void)t;}
int main(int argc,char **argv){
 doomgeneric_Create(argc,argv);
 unsigned char dt;
 while(read(STDIN_FILENO,&dt,1)==1){ticks+=dt;doomgeneric_Tick();}
 return 0;
}
