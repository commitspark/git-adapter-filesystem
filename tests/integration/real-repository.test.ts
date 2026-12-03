import { ErrorCode } from '@commitspark/git-adapter'
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { createAdapter } from '../../src'

// runs against a real Git repository in a temporary folder to verify the Git plumbing used for committing
describe('Writing to a real repository', () => {
  let repositoryPath: string
  let originalWorkspace: string | undefined

  const git = (...args: string[]): string =>
    execFileSync('git', args, { cwd: repositoryPath, encoding: 'utf8' }).trim()

  const writeFile = (relativePath: string, content: string): void => {
    const absolutePath = path.join(repositoryPath, relativePath)
    fs.mkdirSync(path.dirname(absolutePath), { recursive: true })
    fs.writeFileSync(absolutePath, content)
  }

  beforeEach(() => {
    repositoryPath = fs.mkdtempSync(
      path.join(os.tmpdir(), 'commitspark-test-repository-'),
    )
    git('init', '--quiet', '--initial-branch=main')
    git('config', 'user.name', 'Test')
    git('config', 'user.email', 'test@example.com')
    writeFile('commitspark/entries/a.yaml', 'metadata:\n  type: A\ndata: {}\n')
    writeFile('commitspark/entries/b.yaml', 'metadata:\n  type: A\ndata: {}\n')
    git('add', '.')
    git('commit', '--quiet', '--message=Initial commit')

    originalWorkspace = process.env.GITHUB_WORKSPACE
    process.env.GITHUB_WORKSPACE = repositoryPath
  })

  afterEach(() => {
    if (originalWorkspace === undefined) {
      delete process.env.GITHUB_WORKSPACE
    } else {
      process.env.GITHUB_WORKSPACE = originalWorkspace
    }
    fs.rmSync(repositoryPath, { recursive: true, force: true })
  })

  it('should commit entry changes on top of the parent commit and leave unrelated changes untouched', async () => {
    const parentSha = git('rev-parse', 'HEAD')
    writeFile('unrelated.txt', 'staged\n')
    git('add', 'unrelated.txt')
    writeFile('untracked.txt', 'untracked\n')

    const { commitHash } = await createAdapter({}).createCommit({
      ref: 'main',
      parentSha: parentSha,
      message: 'Change entries',
      entries: [
        {
          id: 'a',
          metadata: { type: 'A' },
          data: { field: 'value' },
          deletion: false,
        },
        { id: 'b', metadata: { type: 'A' }, data: {}, deletion: true },
        {
          id: 'blog/c',
          metadata: { type: 'A' },
          data: {},
          deletion: false,
        },
      ],
    })

    expect(git('rev-parse', 'HEAD')).toEqual(commitHash)
    expect(git('rev-parse', 'HEAD^')).toEqual(parentSha)
    expect(git('log', '-1', '--format=%B')).toEqual('Change entries')
    expect(
      git('diff-tree', '--no-commit-id', '--name-status', '-r', 'HEAD'),
    ).toEqual(
      [
        'M\tcommitspark/entries/a.yaml',
        'D\tcommitspark/entries/b.yaml',
        'A\tcommitspark/entries/blog/c.yaml',
      ].join('\n'),
    )
    expect(git('show', 'HEAD:commitspark/entries/a.yaml')).toEqual(
      'metadata:\n  type: A\ndata:\n  field: value',
    )
    // working tree and index match the new commit for entry files, other changes are kept
    expect(git('status', '--porcelain')).toEqual(
      ['A  unrelated.txt', '?? untracked.txt'].join('\n'),
    )
  })

  it('should commit the schema of a commit draft together with entry changes', async () => {
    writeFile('commitspark/schema/schema.graphql', 'type A { a: String }\n')
    git('add', '.')
    git('commit', '--quiet', '--message=Add schema')

    await createAdapter({}).createCommit({
      ref: 'main',
      parentSha: git('rev-parse', 'HEAD'),
      message: 'Rename field',
      schema: 'type A { b: String }\n',
      entries: [
        {
          id: 'a',
          metadata: { type: 'A' },
          data: { b: 'value' },
          deletion: false,
        },
      ],
    })

    expect(
      git('diff-tree', '--no-commit-id', '--name-status', '-r', 'HEAD'),
    ).toEqual(
      [
        'M\tcommitspark/entries/a.yaml',
        'M\tcommitspark/schema/schema.graphql',
      ].join('\n'),
    )
    expect(git('show', 'HEAD:commitspark/schema/schema.graphql')).toEqual(
      'type A { b: String }',
    )
    expect(git('status', '--porcelain')).toEqual('')
  })

  it('should commit message and body separated by a blank line', async () => {
    await createAdapter({}).createCommit({
      ref: 'main',
      parentSha: git('rev-parse', 'HEAD'),
      message: 'Change entry',
      body: 'Change details\n\nMore details',
      entries: [{ id: 'a', metadata: { type: 'A' }, data: {}, deletion: true }],
    })

    expect(git('log', '-1', '--format=%s')).toEqual('Change entry')
    expect(git('log', '-1', '--format=%b')).toEqual(
      'Change details\n\nMore details',
    )
    expect(git('reflog', '-1', '--format=%gs', 'main')).toEqual(
      'commit: Change entry',
    )
  })

  it('should record the author of a commit draft as author and keep the configured identity as committer', async () => {
    await createAdapter({}).createCommit({
      ref: 'main',
      parentSha: git('rev-parse', 'HEAD'),
      message: 'Change entry',
      author: { name: 'Jane Doe', email: 'jane@example.com' },
      entries: [{ id: 'a', metadata: { type: 'A' }, data: {}, deletion: true }],
    })

    expect(git('log', '-1', '--format=%an <%ae>|%cn <%ce>|%B')).toEqual(
      'Jane Doe <jane@example.com>|Test <test@example.com>|Change entry',
    )
  })

  it('should record the configured identity as author if a commit draft has no author', async () => {
    await createAdapter({}).createCommit({
      ref: 'main',
      parentSha: git('rev-parse', 'HEAD'),
      message: 'Change entry',
      entries: [{ id: 'a', metadata: { type: 'A' }, data: {}, deletion: true }],
    })

    expect(git('log', '-1', '--format=%an <%ae>|%cn <%ce>')).toEqual(
      'Test <test@example.com>|Test <test@example.com>',
    )
  })

  it('should throw GitAdapterError with CONFLICT and leave the branch unchanged when the parent is outdated', async () => {
    const parentSha = git('rev-parse', 'HEAD')
    writeFile('commitspark/entries/b.yaml', 'metadata:\n  type: B\ndata: {}\n')
    git('commit', '--quiet', '--all', '--message=Concurrent commit')
    const concurrentSha = git('rev-parse', 'HEAD')

    await expect(
      createAdapter({}).createCommit({
        ref: 'main',
        parentSha: parentSha,
        message: 'Change entry',
        entries: [
          { id: 'a', metadata: { type: 'A' }, data: {}, deletion: true },
        ],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.CONFLICT })

    expect(git('rev-parse', 'HEAD')).toEqual(concurrentSha)
    expect(git('status', '--porcelain')).toEqual('')
  })
})
