#!/usr/bin/env bash
# Install NVIDIA userspace, and the kernel module when the loaded driver is
# older than r615. GPU fractioning needs MPS v3 (driver major >= 615). The
# k3d GPU node bind-mounts /lib/x86_64-linux-gnu, so the device plugin sees
# these libraries. The GPU Operator driver container stays disabled because a
# module reload inside the k3d node kills that node.
set -euo pipefail

R615_MAJOR=615
version=""
state_dir=""
dry_run=false
plan=""
install_version=""
kernel_version=""
kernel_major=""
kernel_cc=""

while [[ $# -gt 0 ]]; do
    case "$1" in
        --version)
            if [[ -z ${2-} || $2 == --* ]]; then
                printf 'ERROR: --version requires a value\n' >&2
                exit 2
            fi
            version="$2"
            shift 2
            ;;
        --state-dir)
            if [[ -z ${2-} || $2 == --* ]]; then
                printf 'ERROR: --state-dir requires a value\n' >&2
                exit 2
            fi
            state_dir="$2"
            shift 2
            ;;
        --dry-run)
            dry_run=true
            shift
            ;;
        *)
            printf 'ERROR: Unknown option: %s\n' "$1" >&2
            exit 2
            ;;
    esac
done

if [[ -z $version ]]; then
    printf 'ERROR: --version is required\n' >&2
    exit 2
fi

device="${NVIDIA_DEVICE:-/dev/nvidia0}"
version_file="${NVIDIA_DRIVER_VERSION_FILE:-/proc/driver/nvidia/version}"

if [[ ! -e $device ]]; then
    printf 'ERROR: /dev/nvidia0 is missing. This lab needs a VM with one NVIDIA GPU.\n' >&2
    exit 1
fi

module_loaded=true
if [[ ! -r $version_file ]]; then
    # A failed replace unloads nvidia.ko and leaves the device nodes behind.
    module_loaded=false
fi

read_kernel_version() {
    awk 'NR==1 {
        if (match($0, /[0-9]+\.[0-9]+\.[0-9]+/)) {
            print substr($0, RSTART, RLENGTH)
            exit 0
        }
        exit 1
    }' "$version_file"
}

userspace_version() {
    command -v nvidia-smi >/dev/null 2>&1 || return 1
    local reported
    reported="$(nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>/dev/null \
        | awk 'NR==1 { gsub(/[[:space:]]/, ""); print }')"
    [[ -n $reported ]] || return 1
    printf '%s\n' "$reported"
}

on_disk_version() {
    command -v modinfo >/dev/null 2>&1 || return 1
    local reported
    reported="$(modinfo -F version nvidia 2>/dev/null \
        | awk 'NR==1 { gsub(/[[:space:]]/, ""); print }')"
    [[ -n $reported ]] || return 1
    printf '%s\n' "$reported"
}

version_major() {
    local major="${1%%.*}"
    [[ $major =~ ^[0-9]+$ ]] || return 1
    printf '%s\n' "$major"
}

older_than_r615() {
    local major=""
    major="$(version_major "$1")" || return 1
    (( 10#$major < R615_MAJOR ))
}

decide_plan() {
    local disk="" userspace=""
    if [[ $module_loaded != true ]]; then
        kernel_version="0.0.0"
        kernel_major=0
        plan=kernel
        install_version="$version"
        return
    fi
    kernel_version="$(read_kernel_version)" || {
        printf 'ERROR: Could not parse the NVIDIA kernel module version from %s\n' "$version_file" >&2
        exit 1
    }
    kernel_major="$(version_major "$kernel_version")" || {
        printf 'ERROR: Could not parse the NVIDIA kernel module major version from %s\n' "$kernel_version" >&2
        exit 1
    }
    disk="$(on_disk_version || true)"
    # GCP images keep linux-modules-nvidia-595-* on disk. A failed .run load can
    # leave 615 in RAM while modprobe still finds 595, so check both.
    if older_than_r615 "$kernel_version" || older_than_r615 "$disk"; then
        plan=kernel
        install_version="$version"
        return
    fi
    userspace="$(userspace_version || true)"
    if [[ -n $userspace && $userspace == "$kernel_version" ]]; then
        plan=unchanged
        install_version=""
        return
    fi
    # Kernel is already r615+. Keep it and install matching userspace.
    plan=userspace
    install_version="$kernel_version"
}

print_plan() {
    printf 'kernel_version=%s\n' "$kernel_version"
    printf 'kernel_major=%s\n' "$kernel_major"
    printf 'plan=%s\n' "$plan"
    if [[ -n $install_version ]]; then
        printf 'install_version=%s\n' "$install_version"
    fi
}

ensure_nvidia_modeset() {
    # CDI specs name this node. The module is loaded, but udev does not create
    # it on this VM, so GPU containers fail before they start.
    if [[ ! -e /dev/nvidia-modeset ]]; then
        mknod -m 666 /dev/nvidia-modeset c 195 254
    fi
}

record_state() {
    local name="$1"
    [[ -n $state_dir ]] || return 0
    mkdir -p "$state_dir"
    printf '%s\n' "$install_version" >"$state_dir/$name"
}

record_apt_package() {
    local pkg="$1" file
    [[ -n $state_dir ]] || return 0
    mkdir -p "$state_dir"
    file="$state_dir/apt-packages"
    if [[ -f $file ]] && grep -qx "$pkg" "$file"; then
        return 0
    fi
    printf '%s\n' "$pkg" >>"$file"
}

# GCP Ubuntu 22.04 HWE 6.8 is built with gcc-12. build-essential is gcc-11,
# which rejects -ftrivial-auto-var-init=zero from that kernel's kbuild.
resolve_kernel_cc() {
    local config="/lib/modules/$(uname -r)/build/.config"
    local text="" first=""
    if [[ -r $config ]]; then
        text="$(sed -n 's/^CONFIG_CC_VERSION_TEXT="\([^"]*\)".*/\1/p' "$config")"
    fi
    first="${text%% *}"
    if [[ $first == x86_64-linux-gnu-gcc-* || $first == gcc-* ]]; then
        kernel_cc="$first"
        return
    fi
    if [[ $text =~ gcc[[:space:]]version[[:space:]]([0-9]+) ]]; then
        kernel_cc="gcc-${BASH_REMATCH[1]}"
        return
    fi
    if [[ $first =~ gcc-([0-9]+)$ ]]; then
        kernel_cc="$first"
        return
    fi
    if [[ $first == gcc || $first == cc ]] && command -v "$first" >/dev/null 2>&1; then
        kernel_cc="$first"
        return
    fi
    printf 'ERROR: Could not determine the compiler used to build kernel %s.\n' "$(uname -r)" >&2
    printf 'CONFIG_CC_VERSION_TEXT=%s\n' "$text" >&2
    exit 1
}

gcc_package_for_compiler() {
    local compiler="$1"
    if [[ $compiler =~ gcc-([0-9]+)$ ]]; then
        printf 'gcc-%s\n' "${BASH_REMATCH[1]}"
    fi
}

ensure_kernel_build_deps() {
    local pkg missing=() gcc_pkg=""
    resolve_kernel_cc
    gcc_pkg="$(gcc_package_for_compiler "$kernel_cc")"
    for pkg in "linux-headers-$(uname -r)" build-essential $gcc_pkg; do
        [[ -n $pkg ]] || continue
        if dpkg-query -W -f='${Status}' "$pkg" 2>/dev/null | grep -q 'install ok installed'; then
            continue
        fi
        missing+=("$pkg")
    done
    if (( ${#missing[@]} > 0 )); then
        apt-get update
        # apt's needrestart would bounce CrowdStrike (falcon-sensor) here.
        # --no-install-recommends and NEEDRESTART_MODE=l keep a libc6 upgrade
        # from re-execing systemd and cutting off Brev's lifecycle wait.
        env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l NEEDRESTART_SUSPEND=1 \
            apt-get install -y --no-install-recommends "${missing[@]}"
        for pkg in "${missing[@]}"; do
            record_apt_package "$pkg"
        done
    fi
    if ! command -v "$kernel_cc" >/dev/null 2>&1; then
        gcc_pkg="$(gcc_package_for_compiler "$kernel_cc")"
        if [[ -n $gcc_pkg ]] && command -v "$gcc_pkg" >/dev/null 2>&1; then
            kernel_cc="$gcc_pkg"
        else
            printf 'ERROR: The kernel compiler %s is not on PATH after installing build dependencies.\n' "$kernel_cc" >&2
            exit 1
        fi
    fi
    kernel_cc="$(command -v "$kernel_cc")"
    # nvidia-installer selects the C compiler from CC and from `cc` on PATH.
    mkdir -p "$work/cc-bin"
    ln -sfn "$kernel_cc" "$work/cc-bin/cc"
    ln -sfn "$kernel_cc" "$work/cc-bin/gcc"
    export PATH="$work/cc-bin:$PATH"
    export CC="$kernel_cc" HOSTCC="$kernel_cc"
}

report_installer_log() {
    if [[ -r /var/log/nvidia-installer.log ]]; then
        printf 'ERROR: NVIDIA driver installation failed. Last lines of /var/log/nvidia-installer.log:\n' >&2
        tail -n 40 /var/log/nvidia-installer.log >&2 || true
    fi
}

blacklist_nouveau() {
    local conf=/etc/modprobe.d/runai-oss-lab-blacklist-nouveau.conf
    if [[ ! -f $conf ]]; then
        printf 'blacklist nouveau\noptions nouveau modeset=0\n' >"$conf"
    fi
    if [[ -d /sys/module/nouveau ]]; then
        rmmod nouveau || {
            printf 'ERROR: nouveau is loaded and could not be unloaded.\n' >&2
            exit 1
        }
    fi
}

mask_nvidia_cdi_refresh() {
    # The image ships a regular file at /etc/systemd/system/nvidia-cdi-refresh.service
    # whose ExecStartPost restarts Docker. systemctl mask cannot replace that
    # file with a symlink until it is moved aside. After a driver replace the
    # path unit fires on depmod; the Docker restart kills k3d (k3s exits with
    # "failed to find interface with specified node ip") and kubectl returns EOF.
    local unit=/etc/systemd/system/nvidia-cdi-refresh.service
    local saved="${state_dir:-/var/lib/runai-oss-lab}/nvidia-cdi-refresh.service.disabled"
    if [[ -f $unit && ! -L $unit ]]; then
        mkdir -p "$(dirname "$saved")"
        if [[ ! -e $saved ]]; then
            mv "$unit" "$saved"
        else
            rm -f "$unit"
        fi
        systemctl daemon-reload >/dev/null 2>&1 || true
    fi
    systemctl mask --now nvidia-cdi-refresh.path nvidia-cdi-refresh.service \
        >/dev/null 2>&1 || true
}

mask_nvidia_services() {
    local unit
    # persistenced holds /dev/nvidia*. cdi-refresh.path also starts nvidia-smi,
    # which blocks module unload during the .run load.
    mask_nvidia_cdi_refresh
    for unit in nvidia-persistenced.service nvidia-fabricmanager.service \
        nvidia-dcgm.service gpu-manager.service; do
        systemctl mask --now "$unit" >/dev/null 2>&1 || true
    done
}

stop_nvidia_users() {
    local unit
    mask_nvidia_services
    for unit in nvidia-persistenced nvidia-fabricmanager nvidia-dcgm \
        nvidia-dcgm-exporter gpu-manager nvidia-gridd nvidia-imex; do
        if systemctl is-active --quiet "$unit" 2>/dev/null; then
            systemctl stop "$unit" || true
        fi
    done
    pkill -TERM -x nvidia-smi >/dev/null 2>&1 || true
    pkill -TERM -x nvidia-persistenced >/dev/null 2>&1 || true
    sleep 1
    pkill -KILL -x nvidia-smi >/dev/null 2>&1 || true
    pkill -KILL -x nvidia-persistenced >/dev/null 2>&1 || true
    if command -v fuser >/dev/null 2>&1; then
        fuser -k /dev/nvidia0 /dev/nvidiactl /dev/nvidia-modeset \
            /dev/nvidia-uvm /dev/nvidia-uvm-tools >/dev/null 2>&1 || true
    fi
}

unmask_nvidia_services() {
    local unit
    # Leave the CDI refresh units masked. Unmasking them after a kernel
    # replace restarts Docker and takes down the k3d API.
    for unit in nvidia-persistenced.service nvidia-fabricmanager.service \
        nvidia-dcgm.service gpu-manager.service; do
        systemctl unmask "$unit" >/dev/null 2>&1 || true
    done
}

# linux-modules-nvidia-595-server-open-* stays on GCP images. depmod indexes
# every .ko under /lib/modules, so renaming in-tree is not enough: the .run
# insmods 615 nvidia.ko, then modprobe nvidia-modeset still loads 595.
hide_distro_nvidia_modules() {
    local kver dest_root dir dest
    kver="$(uname -r)"
    dest_root="${state_dir:-/var/lib/runai-oss-lab}/hidden-nvidia-modules/${kver}"
    mkdir -p "$dest_root"
    while IFS= read -r -d '' dir; do
        dest="$dest_root/$(basename "$dir" .runai-hidden)"
        if [[ -e $dest ]]; then
            rm -rf "$dir"
        else
            mv "$dir" "$dest"
        fi
    done < <(find "/lib/modules/${kver}/kernel" -maxdepth 1 -type d \
        \( -name 'nvidia-*' -o -name 'nvidia-*.runai-hidden' \) -print0 2>/dev/null)
    depmod -a
}

report_nvidia_holders() {
    lsmod | grep -E '^nvidia' || true
    if command -v lsof >/dev/null 2>&1; then
        lsof /dev/nvidia* 2>/dev/null || true
    fi
    if command -v fuser >/dev/null 2>&1; then
        fuser -v /dev/nvidia* 2>/dev/null || true
    fi
}

unload_nvidia_modules() {
    local pass mod remaining
    for pass in 1 2 3; do
        remaining=false
        for mod in nvidia_fs nvidia_peermem nvidia_vgpu_vfio nvidia_uvm \
            nvidia_drm nvidia_modeset nvidia_nvlink nvidia; do
            if [[ -d /sys/module/$mod ]]; then
                if ! rmmod "$mod" 2>/dev/null; then
                    remaining=true
                fi
            fi
        done
        if [[ $remaining == false ]]; then
            return 0
        fi
        sleep 1
    done
    printf 'ERROR: NVIDIA kernel modules are in use and could not be unloaded.\n' >&2
    printf 'Stop processes using the GPU, or reboot the VM, then re-run setup.\n' >&2
    report_nvidia_holders >&2
    exit 1
}

extract_runfile() {
    local image="nvcr.io/nvidia/driver:${install_version}-ubuntu22.04"
    local runfile="NVIDIA-Linux-x86_64-${install_version}.run"
    docker pull "$image" >/dev/null
    container="$(docker create "$image")"
    docker cp "$container:/drivers/${runfile}" "$work/${runfile}"
    chmod 755 "$work/${runfile}"
    runfile_path="$work/${runfile}"
}

run_installer() {
    local runfile_path="$1"
    local -a flags=(
        --silent
        --accept-license
        --no-nouveau-check
        --no-rpms
        --no-backup
        --no-check-for-alternate-installs
        --no-libglx-indirect
        --no-install-libglvnd
    )
    rm -f /var/log/nvidia-installer.log
    if [[ $plan == kernel ]]; then
        # GCP kernels omit DRM HDCP symbols nvidia-drm needs. Compute and
        # GPU fractioning use nvidia.ko / nvidia-modeset / nvidia-uvm only.
        flags+=(--kernel-module-type=open --no-dkms --no-cc-version-check --no-drm)
        if ! IGNORE_CC_MISMATCH=1 CC="$kernel_cc" HOSTCC="$kernel_cc" \
            "$runfile_path" "${flags[@]}"; then
            report_installer_log
            exit 1
        fi
    else
        flags+=(--no-kernel-module --no-nvidia-modprobe)
        if ! "$runfile_path" "${flags[@]}"; then
            report_installer_log
            exit 1
        fi
    fi
}

load_nvidia_modules() {
    modprobe nvidia
    modprobe nvidia_modeset || true
    modprobe nvidia_uvm || true
}

decide_plan
if [[ $dry_run == true ]]; then
    print_plan
    if [[ $plan == unchanged ]]; then
        echo "status=unchanged"
    else
        echo "status=changed"
    fi
    exit 0
fi

if [[ $plan == unchanged ]]; then
    ensure_nvidia_modeset
    mask_nvidia_cdi_refresh
    echo "status=unchanged"
    exit 0
fi

work="$(mktemp -d)"
container=""
cleanup() {
    if [[ -n $container ]]; then
        docker rm -f "$container" >/dev/null 2>&1 || true
        docker image rm "nvcr.io/nvidia/driver:${install_version}-ubuntu22.04" >/dev/null 2>&1 || true
    fi
    rm -rf "$work"
}
trap cleanup EXIT

if [[ $plan == kernel ]]; then
    ensure_kernel_build_deps
    blacklist_nouveau
    stop_nvidia_users
    hide_distro_nvidia_modules
    unload_nvidia_modules
else
    ensure_nvidia_modeset
fi

runfile_path=""
extract_runfile
run_installer "$runfile_path"

if [[ $plan == kernel ]]; then
    load_nvidia_modules
fi
ensure_nvidia_modeset
record_state nvidia-userspace
if [[ $plan == kernel ]]; then
    record_state nvidia-kernel
fi
unmask_nvidia_services
nvidia-smi --query-gpu=driver_version,name --format=csv,noheader
print_plan
echo "status=changed"
