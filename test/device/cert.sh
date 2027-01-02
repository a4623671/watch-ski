#!/bin/sh
# A certificate for the made-up address of the test page, and the authority the test build trusts. Made anew every time, never kept.
set -e
cd "$(dirname "$0")"
raw=../../phone/app/src/debug/res/raw
mkdir -p made "$raw"
openssl req -x509 -newkey rsa:2048 -nodes -days 3 -keyout made/ca.key -out made/ca.pem -subj "/CN=ski test" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign" 2>/dev/null
openssl req -newkey rsa:2048 -nodes -keyout made/page.key -out made/page.csr -subj "/CN=ski.example.com" 2>/dev/null
printf 'subjectAltName=DNS:ski.example.com,DNS:other.example.com\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n' > made/page.ext
openssl x509 -req -in made/page.csr -CA made/ca.pem -CAkey made/ca.key -CAcreateserial -days 3 -extfile made/page.ext -out made/page.pem 2>/dev/null
cp made/ca.pem "$raw/test_ca.pem"
