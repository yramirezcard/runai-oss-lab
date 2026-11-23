#include <cuda_runtime.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
int main(int argc,char**argv){
 int ordinal=0; if(cudaGetDevice(&ordinal)!=cudaSuccess)return 10;
 cudaDeviceProp props; if(cudaGetDeviceProperties(&props,ordinal)!=cudaSuccess)return 11;
 size_t freeBytes=0,totalBytes=0;
 if(cudaMemGetInfo(&freeBytes,&totalBytes)!=cudaSuccess)return 12;
 printf("VISIBLE_DEVICE=%s TOTAL_MIB=%zu FREE_MIB=%zu\n",props.name,totalBytes/1048576,freeBytes/1048576);fflush(stdout);
 // A 2 GiB fraction must not expose the entire 80 GiB H100 memory to CUDA.
 if(totalBytes>size_t(2300)*1048576){fprintf(stderr,"FAIL: memory is not fenced to the requested fraction\n");return 13;}
 bool overflow=argc>1; size_t mib=overflow?3072:256;void*ptr=NULL;
 cudaError_t result=cudaMalloc(&ptr,mib*size_t(1048576));
 if(overflow){if(result==cudaSuccess){cudaFree(ptr);fprintf(stderr,"FAIL: allocation beyond 2 GiB succeeded\n");return 14;}printf("EXPECTED_CUDA_DENIAL=%s\n",cudaGetErrorString(result));return 0;}
 if(result!=cudaSuccess){fprintf(stderr,"FAIL: allocation inside fraction failed: %s\n",cudaGetErrorString(result));return 15;}
 printf("PASS: real CUDA allocation of 256 MiB inside a 2 GiB fraction\n");fflush(stdout);
 sleep(180);cudaFree(ptr);return 0;
}
