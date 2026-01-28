#!/bin/bash
# Cross-platform script to get local network IP address

get_ip() {
    local ip=""
    
    case "$(uname -s)" in
        Darwin)
            # macOS
            ip=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)
            ;;
        Linux)
            # Linux
            ip=$(hostname -I 2>/dev/null | awk '{print $1}')
            if [ -z "$ip" ]; then
                ip=$(ip route get 1 2>/dev/null | awk '{print $7}' | head -1)
            fi
            ;;
        MINGW*|MSYS*|CYGWIN*)
            # Windows (Git Bash, MSYS, Cygwin)
            ip=$(ipconfig 2>/dev/null | grep -A 10 "Wireless\|Ethernet" | grep "IPv4" | head -1 | awk -F: '{print $2}' | tr -d ' \r')
            if [ -z "$ip" ]; then
                ip=$(powershell.exe -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { \$_.InterfaceAlias -notmatch 'Loopback' -and \$_.IPAddress -notmatch '^169' } | Select-Object -First 1).IPAddress" 2>/dev/null | tr -d '\r')
            fi
            ;;
    esac
    
    # Fallback to localhost if no IP found
    if [ -z "$ip" ] || [ "$ip" = "127.0.0.1" ]; then
        ip="localhost"
    fi
    
    echo "$ip"
}

get_ip
