import argparse
import getpass
import json
import os
import subprocess
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from openai import APIConnectionError, APIError, APIStatusError, APITimeoutError, OpenAI

from reading_prompts import system_prompt

ROOT = Path(__file__).resolve().parent
# Private deployment override. Keep this empty in Git and fill it only on the server.
DEPLOYMENT_API_KEY = ''
BASE_URL = 'https://wochovy.cc/v1'
MODEL = 'deepseek-v4.1-flash-1214'
KEYCHAIN_SERVICE = 'WOCHOVY_API_KEY'


def configured_key():
    key = os.getenv(KEYCHAIN_SERVICE, '').strip() or DEPLOYMENT_API_KEY.strip()
    if key:
        return key
    try:
        result = subprocess.run(
            ['/usr/bin/security', 'find-generic-password', '-a', getpass.getuser(),
             '-s', KEYCHAIN_SERVICE, '-w'],
            capture_output=True, text=True, timeout=5, check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return ''
    return result.stdout.strip() if result.returncode == 0 else ''


def configure():
    if not Path('/usr/bin/security').is_file():
        raise SystemExit('Set WOCHOVY_API_KEY in the server environment.')
    subprocess.run(['/usr/bin/security', 'add-generic-password', '-U', '-a', getpass.getuser(),
                    '-s', KEYCHAIN_SERVICE, '-w'], check=True)


def messages_for(data):
    fields = {'route', 'language', 'topic', 'question', 'spread', 'cards'}
    route, language = data['route'], data['language']
    if route not in ('tarot_only', 'tarot_and_natal_chart') or language not in ('中文', 'English'):
        raise ValueError
    if route == 'tarot_and_natal_chart':
        fields.update(('natal_chart', 'local_summary'))
        chart = data['natal_chart']
        allowed = {'time_known', 'placements'}
        if chart['time_known'] is True:
            allowed.update(('houses', 'aspects'))
        if (not isinstance(chart['time_known'], bool) or set(chart) - allowed
                or not isinstance(chart['placements'], list) or not isinstance(data['local_summary'], dict)):
            raise ValueError
    cards = data['cards']
    spread = data['spread']
    if (set(data) != fields or not isinstance(data['question'], str) or not data['question'].strip()
            or not isinstance(data['topic'], str) or not isinstance(spread['id'], str)
            or not isinstance(cards, list) or not 1 <= len(cards) <= 78
            or spread['positions'] != [card['position'] for card in cards]
            or not all(isinstance(card[k], str) and card[k].strip()
                       for card in cards for k in ('position', 'card', 'orientation'))):
        raise ValueError
    return [
        {'role': 'system', 'content': system_prompt(route, language)},
        {'role': 'user', 'content': json.dumps(data, ensure_ascii=False, allow_nan=False)},
    ]


def complete(messages, key):
    with OpenAI(base_url=BASE_URL, api_key=key, timeout=100, max_retries=0) as client:
        completion = client.chat.completions.create(model=MODEL, messages=messages)
    choices = getattr(completion, 'choices', None)
    if not choices:
        return 502, {'error': 'EMPTY_RESPONSE'}
    choice = choices[0]
    if choice.finish_reason == 'length':
        return 502, {'error': 'LENGTH'}
    content = getattr(choice.message, 'content', None)
    if not isinstance(content, str) or not content.strip():
        return 502, {'error': 'EMPTY_RESPONSE'}
    return 200, {'content': content}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def reply(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_head(self):
        path = Path(self.translate_path(self.path)).resolve()
        if path == ROOT:
            path = ROOT / 'index.html'
        if not path.is_relative_to(ROOT) or not path.is_file():
            self.send_error(404)
            return None
        relative = path.relative_to(ROOT)
        if relative.as_posix() not in {'index.html', 'cards.json', 'waite.json'} and (
                relative.parts[0] not in {'src', 'art', 'vendor', 'data'}
                or path.suffix not in {'.js', '.css', '.webp', '.json', '.txt'}
                or any(part.startswith('.') for part in relative.parts)):
            self.send_error(404)
            return None
        return super().send_head()

    def do_GET(self):
        if self.path == '/api/reading':
            return self.reply(200, {'configured': bool(configured_key()), 'model': MODEL})
        super().do_GET()

    def do_POST(self):
        if self.path != '/api/reading':
            return self.reply(404, {'error': 'NOT_FOUND'})
        host = self.headers.get('Host')
        port = self.server.server_port
        if host not in {f'localhost:{port}', f'127.0.0.1:{port}'} or self.headers.get('Origin') != f'http://{host}':
            return self.reply(403, {'error': 'ORIGIN'})
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 98304 or self.headers.get_content_type() != 'application/json':
                raise ValueError
            messages = messages_for(json.loads(self.rfile.read(size)))
        except (TypeError, KeyError, ValueError, RecursionError):
            return self.reply(400, {'error': 'BAD_INPUT'})
        key = configured_key()
        if not key:
            return self.reply(503, {'error': 'KEY_REQUIRED'})
        try:
            status, result = complete(messages, key)
        except APIStatusError as exc:
            code = {401: 'AUTH', 403: 'DENIED', 404: 'MODEL', 429: 'RATE'}.get(exc.status_code, 'UPSTREAM')
            return self.reply(429 if code == 'RATE' else 502, {'error': code})
        except APITimeoutError:
            return self.reply(504, {'error': 'TIMEOUT'})
        except APIConnectionError:
            return self.reply(502, {'error': 'CONNECTION'})
        except APIError:
            return self.reply(502, {'error': 'UPSTREAM'})
        self.reply(status, result)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--configure', action='store_true', help='Store the Wochovy key in macOS Keychain')
    if parser.parse_args().configure:
        configure()
    else:
        with ThreadingHTTPServer(('127.0.0.1', 8000), Handler) as server:
            print('ARCANA: http://localhost:8000', flush=True)
            server.serve_forever()
