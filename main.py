import http.server
import socketserver
import webbrowser
import os
import sys

def main():
    # Configuration
    PORT = 8000
    directory = os.path.dirname(os.path.abspath(__file__))
    
    # Change to script directory to serve correct files
    os.chdir(directory)
    
    class Handler(http.server.SimpleHTTPRequestHandler):
        pass

    # Create server
    try:
        with socketserver.TCPServer(("", PORT), Handler) as httpd:
            url = f"http://localhost:{PORT}"
            print(f"Serving Modrinth Review Checker at {url}")
            print("Press Ctrl+C to stop.")
            
            # Open browser automatically
            webbrowser.open(url)
            
            # Start loop
            httpd.serve_forever()
    except OSError as e:
        if e.errno == 98:
            print(f"Error: Port {PORT} is already in use.")
        else:
            raise
    except KeyboardInterrupt:
        print("\nServer stopped.")

if __name__ == "__main__":
    main()
