This is a exam guard system.

## Run client

First, run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Run server

Run Janus WebRTC Server:

```bash
docker run -it --rm \
  -p 8088:8088 \
  -p 8188:8188 \
  -p 8089:8089 \
  -p 8889:8889 \
  -p 8000:8000 \
  -p 7088:7088 \
  -p 7089:7089 \
  -p 10000-10200:10000-10200/udp \
  canyan/janus-gateway
```
