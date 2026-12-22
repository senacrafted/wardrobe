# Static test server that lets the page use several cores, and stores its result in one fixed file.
import http.server,sys
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(s):
        for k,v in (('Cache-Control','no-store'),('Cross-Origin-Opener-Policy','same-origin'),('Cross-Origin-Embedder-Policy','credentialless')): s.send_header(k,v)
        super().end_headers()
    def log_message(s,*a): pass
    def do_POST(s):
        n=int(s.headers.get('content-length') or 0)
        if s.path!='/save' or n>2e7: s.send_error(400); return
        open('labels.json','wb').write(s.rfile.read(n)); s.send_response(200); s.send_header('Content-Length','0'); s.end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),H).serve_forever()
