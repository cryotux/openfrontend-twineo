import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeGqlFailure, parseVodResponse } from '../src/utils/parseVods';
import { fetchVods } from '../src/utils/fetchVodList';

const node = (id: string, extra = {}) => ({
    node: {
        id,
        previewThumbnailURL: `https://img/${id}.jpg`,
        publishedAt: '2024-01-01T00:00:00Z',
        title: `vod ${id}`,
        viewCount: 5,
        lengthSeconds: 60,
        game: { name: 'Chess' },
        ...extra,
    },
});
const good = { data: { user: { videos: { edges: [node('1'), node('2')] } } } };

test('parses a normal response', () => {
    const vods = parseVodResponse(good)!;
    assert.equal(vods.length, 2);
    assert.equal(vods[0].game, 'Chess');
    assert.equal(vods[1].title, 'vod 2');
});

// the original crash: "Cannot read properties of undefined (reading 'user')"
for (const [name, body] of Object.entries({
    'no data field (persisted query rejected)': {
        errors: [{ message: 'PersistedQueryNotFound' }],
    },
    'data is null': { data: null },
    'user is null (unknown channel)': { data: { user: null } },
    'plain error object': { error: 'Unauthorized', status: 401 },
    'empty object': {},
    'null body': null,
    'undefined body': undefined,
    'html string body': '<html>blocked</html>',
    'array body': [],
    'videos missing': { data: { user: {} } },
    'edges not an array': { data: { user: { videos: { edges: null } } } },
}))
    test(`parseVodResponse does not throw: ${name}`, () => {
        assert.equal(parseVodResponse(body), null);
    });

test('skips broken entries and fills missing fields', () => {
    const vods = parseVodResponse({
        data: {
            user: {
                videos: {
                    edges: [
                        null,
                        { node: null },
                        { node: {} },
                        node('7', { game: null, viewCount: null }),
                    ],
                },
            },
        },
    })!;
    assert.equal(vods.length, 1);
    assert.equal(vods[0].game, '');
    assert.equal(vods[0].viewCount, 0);
});

test('describeGqlFailure explains refused queries', () => {
    assert.equal(describeGqlFailure(500, {}), 'HTTP 500');
    assert.equal(
        describeGqlFailure(200, {
            errors: [{ message: 'PersistedQueryNotFound' }],
        }),
        'PersistedQueryNotFound'
    );
    assert.equal(
        describeGqlFailure(200, { data: { user: null } }),
        'user not found'
    );
    assert.equal(describeGqlFailure(200, {}), 'response has no "data" field');
});

const silent = () => {
    const w = console.warn;
    console.warn = () => {};
    return () => (console.warn = w);
};

test('fetchVods falls back to the plain query when the persisted one is refused', async () => {
    const restore = silent();
    const calls: any[] = [];
    const res = await fetchVods('x', 5, 'ALL', async (_u, body) => {
        calls.push(body);
        return calls.length === 1
            ? {
                  status: 200,
                  data: { errors: [{ message: 'PersistedQueryNotFound' }] },
              }
            : { status: 200, data: good };
    });
    restore();
    assert.equal(res.valid, true);
    assert.equal(res.data!.length, 2);
    assert.equal(calls.length, 2);
    assert.ok((calls[1] as any).query.includes('videos('));
});

test('fetchVods returns valid:false (no throw) when everything fails', async () => {
    const restore = silent();
    for (const reply of [
        { status: 200, data: {} },
        { status: 200, data: undefined },
        { status: 403, data: 'forbidden' },
    ]) {
        const res = await fetchVods('x', 5, 'ARCHIVE', async () => reply);
        assert.deepEqual(res, { valid: false });
    }
    const res = await fetchVods('x', 5, 'ARCHIVE', async () => {
        throw new Error('network down');
    });
    restore();
    assert.deepEqual(res, { valid: false });
});

test('fetchVods does not retry for an unknown channel', async () => {
    let n = 0;
    const res = await fetchVods('nobody', 5, 'ALL', async () => {
        n++;
        return { status: 200, data: { data: { user: null } } };
    });
    assert.deepEqual(res, { valid: false });
    assert.equal(n, 1);
});

test('fetchVods maps the ALL filter to a null broadcast type', async () => {
    let body: any;
    await fetchVods(
        'x',
        3,
        'ALL',
        async (_u, b) => ((body = b), { status: 200, data: good })
    );
    assert.equal(body.variables.broadcastType, null);
    assert.equal(body.variables.limit, 3);
});
