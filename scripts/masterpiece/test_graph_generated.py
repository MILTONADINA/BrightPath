"""Synthetic generator process boundary; real source/SQLite/scope/inverse replay."""
import base64
import copy
import hashlib
import io
import json
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_generated as generated
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import graph_product_execution as product
from scripts.masterpiece import graph_product_declarations as declarations
from scripts.masterpiece import graph_product_tasks as tasks
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import graph_execution as execution
from scripts.masterpiece import graph_repairs as repairs
REAL_GROUP_ALIVE = runtime.group_alive
from scripts.masterpiece import test_graph_product_execution as product_fixture


class GeneratedLifecycle(unittest.TestCase):
    def setUp(self):
        self.flow = product_fixture.SpecificationLifecycle()
        self.flow.variant = (product.MULTISURFACE, ['backend/src/synthetic.ts'],
            'VITEST-CASE apps/portal/src/unit.test.ts::synthetic case')
        self.flow.setUp()
        self.addCleanup(self.flow.doCleanups)
        f = self.f = self.flow.flow
        handoffs.append(f.directory, f.active['id'], 'synthetic-owner', 0, 'RELEASED', {'reason':'synthetic generated owner'})
        self.catalogue = 'docs/product/GENERATED_CONTRACT_PATHS.json'
        self.output = 'backend/openapi.json'
        self.sdk = 'packages/dart-sdk/mobile/lib/new.dart'
        self.original = b' ' * (2 * 1024 * 1024) + b'{"SYNTHETIC":"original"}\n'
        self.after = b' ' * (2 * 1024 * 1024) + b'{"SYNTHETIC":"generated"}\n'
        f.write(self.output, self.original)
        (f.root / self.sdk).parent.mkdir(parents=True, exist_ok=True)
        raw = generated.encoded({'schema_version':1,'kind':'GENERATED-CONTRACT-V1','paths':[self.output,self.sdk]})
        f.write(self.catalogue,raw)
        for helper in ('graph_generated.py','graph_product_generated.py'):
            f.write('scripts/masterpiece/'+helper,(Path(generated.__file__).parent/helper).read_bytes())
        f.task['package']='D3'
        f.task['generated_contract']={'kind':'GENERATED-CONTRACT-V1','catalogue':{
            'path':self.catalogue,'sha256':hashlib.sha256(raw).hexdigest(),'anchor':'GENERATED-CONTRACT-V1'}}
        f.task['input_paths'].append(self.catalogue)
        for node in f.base['nodes']:
            if node['id']=='D1':node['id']='D3'
        for edge in f.base['edges']:
            if edge['from']=='D1':edge['from']='D3'
        f.write(tasks.DEVELOPMENT_PATH,json.dumps({'schema_version':1,'kind':'PRODUCT_TASK_DECLARATIONS','tasks':[f.task]}).encode())
        boundary={'package':'D3','authority':'engineering','requirement_ids':f.task['requirement_ids'],
            'input_paths':f.task['input_paths'],'write_paths':f.task['write_paths'],'requires':f.task['requires'],
            'source':{**f.task['trace']['outcome'],'anchor':'Boundary'}}
        f.write(tasks.BOUNDARIES_PATH,json.dumps({'schema_version':1,'kind':'PRODUCT_TASK_BOUNDARIES','boundaries':[boundary]}).encode())
        f.s0=workspace.snapshot(f.root)
        f.identity['source']={'head':f.s0['git']['head'],'fingerprint':graph.digest(f.s0)}
        f.active=handoffs.assign(f.directory,'synthetic-owner',expected_graph=graph.digest(f.build()),review_round=f.ref)['active']
        self.escape = None
        f.patch(generated,'environment',lambda:f.env.copy())
        base_step = product_fixture.SurfaceRecipes().process_double
        def step(item,work,run,captured):
            result=base_step(item,work,run,captured)
            if item.name=='canonical-openapi-generation':(work/self.output).write_bytes(self.after)
            if item.name=='canonical-mobile-generation':
                target=work/(self.escape or self.sdk);target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(b'SYNTHETIC GENERATED DART\n')
            return result
        f.patch(product,'execute_step',step)
        f.patch(execution.subprocess,'Popen',self.spawn)

    def spawn(self,argv,**kwargs):
        if argv[0] == '/bin/ps':return self.f.real_popen(argv,**kwargs)
        if 'graph_generated.py' not in ' '.join(map(str,argv)):
            return self.f.spawn(argv,**kwargs)
        fixture=self
        class Process:
            pid=424244
            returncode=None
            def communicate(self,input=None,timeout=None):
                if input is not None:
                    fixture.assertIsNone(timeout, "generation completion has no elapsed deadline")
                try:
                    from scripts.masterpiece import graph_blueprint_capture as capture
                    class Input(io.StringIO):
                        def fileno(self):return 0
                    with patch.object(capture,'census',return_value={self.pid:{'pid':self.pid,'group':self.pid}}),patch.object(generated.select,'select',return_value=([0],[],[])),patch.object(capture,'self_process',return_value={'pid':self.pid,'group':self.pid,'uid':os.getuid(),'started':'SYNTHETIC','host':'SYNTHETIC'}),patch.object(os,'getpid',return_value=self.pid),patch.object(os,'getpgrp',return_value=self.pid),patch.object(sys,'stdin',Input(input.decode())):
                        generated.worker(fixture.f.directory,argv[-2],tuple(map(int,argv[-1].split(','))))
                    self.returncode=0
                except (ValueError,OSError) as error:
                    kwargs['stdout'].write(str(error).encode());self.returncode=1
                kwargs['stdout'].write(b'\nSYNTHETIC PROCESS BOUNDARY; NOT GENERATOR OR PRODUCT EVIDENCE\n')
        return Process()

    def propose(self, *, retry=False):
        f=self.f
        return generated.proposal(f.directory,'synthetic-owner',f.active['id'],0,
            {'changes':[{'path':'backend/src/synthetic.ts','after_base64':base64.b64encode(b'SYNTHETIC ordinary authored source\n').decode()}]}, retry=retry)

    def test_generated_same_scope_review_publication_joined_checks_and_exact_large_inverse(self):
        f=self.f;proposal=self.propose()
        self.assertEqual(workspace.snapshot(f.root),f.s0)
        self.assertEqual({c['path'] for c in proposal['capsule']['changes']},{'backend/src/synthetic.ts',self.output,self.sdk})
        self.assertFalse(proposal['implementation_authority'])
        requested=scopes.create(f.directory,'synthetic-owner',f.active['id'],0,'synthetic-independent',proposal)
        response=f.response(requested)
        response['changes'].pop()
        with self.assertRaises(graph.GraphError):f.record(requested,response)
        f.record(requested)
        applied=f.apply(requested)['executions'][0];self.assertEqual(applied['state'],'MATCHES_PROPOSAL',applied)
        self.assertEqual((f.root/self.output).read_bytes(),self.after)
        f.close(requested)
        key=applied['id']
        for task in execution.PLAN:f.joined_graph_check(key,task)
        result=execution.check(f.directory,'synthetic-owner',f.active['id'],0,key,product.CHECK)
        self.assertEqual(result['check']['state'],'PASSED')
        from scripts.masterpiece import graph_completion as completion, graph_controller as controller
        _, _, completed = self.flow.review_completion()
        self.assertEqual(controller.next_work(f.directory)['action'],'RELEASE_EVIDENCED_HANDOFF')
        self.assertFalse(completed['product_complete'])
        f.write('outside.txt',b'SYNTHETIC later unrelated change\n')
        recovery={'origin_scope':requested['request']['id'],'clause':'INV-VERIFY-052','diagnosis':'SYNTHETIC exact generation rollback'}
        inverse=repairs.prepare_recovery(f.directory,'synthetic-owner',f.active['id'],0,recovery,{'before_images':[]})
        self.assertEqual(inverse['capsule']['generation'],proposal['capsule']['generation'])
        recovered=scopes.create(f.directory,'synthetic-owner',f.active['id'],0,'synthetic-independent',inverse,recovery=recovery)
        f.record(recovered);self.assertEqual(f.apply(recovered)['executions'][0]['state'],'MATCHES_PROPOSAL')
        self.assertEqual((f.root/self.output).read_bytes(),self.original)
        self.assertFalse((f.root/self.sdk).exists())
        self.assertEqual((f.root/'outside.txt').read_bytes(),b'SYNTHETIC later unrelated change\n')

    def test_real_owned_worker_handshake_and_inherited_lease(self):
        import uuid
        f=self.f
        attempt=str(uuid.uuid4());run=f.directory/attempt;run.mkdir(mode=0o700)
        generated.write(run/'request.json',{'environment':f.env,'context':{'proposal':{'owner':'synthetic'}}})
        with runtime.connect(f.directory,writable=True) as db:
            db.execute('INSERT INTO attempts VALUES (?,?,?,?,NULL,NULL,NULL,NULL)',(attempt,generated.TASK,'synthetic','RUNNING'))
        from scripts.masterpiece import graph_blueprint_capture as capture
        read_fd=os.open(f.directory/'execution.lock',os.O_RDONLY)
        self.addCleanup(os.close,read_fd)
        generated.write(run/'intent.json',{'protocol':'OWNED_GENERATION_V1','attempt':attempt,
            'request_sha256':hashlib.sha256(generated.read(run/'request.json')).hexdigest(),
            'parent':capture.self_process(),'lease':capture.lease_identity(f.directory)})
        code="""
import json,os,pathlib,sys
sys.path.insert(0,sys.argv[1])
from scripts.masterpiece import graph_generated as g
root=pathlib.Path(sys.argv[2]);identifier=sys.argv[3];fd=int(sys.argv[4])
g.context_current=lambda *a:None # explicitly synthetic semantic boundary
g.environment=lambda:json.loads((root/identifier/'request.json').read_text())['environment']
def fixed(source,run,request):
 os.fstat(fd)
 (run/'synthetic-worker-observed').write_text('actual fresh process and inherited fd; no generator proof')
g.fixed_worker=fixed
g.worker(root,identifier,(fd,))
"""
        proc=f.real_popen([sys.executable,'-I','-B','-c',code,str(Path(generated.__file__).resolve().parents[2]),str(f.directory),attempt,str(read_fd)],
            stdin=__import__('subprocess').PIPE,stdout=__import__('subprocess').PIPE,stderr=__import__('subprocess').PIPE,
            start_new_session=True,pass_fds=(read_fd,),env={'PATH':'/usr/bin:/bin'})
        with runtime.connect(f.directory,writable=True) as db:db.execute('UPDATE attempts SET process_group=? WHERE id=?',(proc.pid,attempt))
        generated.write(run/'ack.json',{'attempt':attempt,'pid':proc.pid,'intent_sha256':hashlib.sha256(generated.read(run/'intent.json')).hexdigest()})
        out,err=proc.communicate((attempt+'\n').encode(),timeout=None)
        self.assertEqual(proc.returncode,0,err.decode())
        self.assertTrue((run/'synthetic-worker-observed').is_file())
        with runtime.connect(f.directory,writable=True) as db:db.execute('UPDATE attempts SET state=? WHERE id=?',('INDETERMINATE',attempt))

    def test_timeout_cleans_only_owned_unreaped_worker_and_descendant(self):
        import subprocess
        f=self.f;owned=[]
        def spawn(argv,**kwargs):
            if 'graph_generated.py' not in ' '.join(map(str,argv)):return self.spawn(argv,**kwargs)
            run=f.directory/argv[-2]
            child_code="import os,pathlib,signal,time,sys; signal.signal(signal.SIGTERM,signal.SIG_IGN); pathlib.Path(sys.argv[1]).write_text(str(os.getpid())); time.sleep(30)"
            parent_code="import subprocess,sys,time; subprocess.Popen([sys.executable,'-c',sys.argv[1],sys.argv[2]],pass_fds=tuple(map(int,sys.argv[3].split(',')))); sys.stdin.readline(); time.sleep(30)"
            process=f.real_popen([sys.executable,'-I','-B','-c',parent_code,child_code,str(run/'synthetic-descendant.pid'),argv[-1]],**kwargs)
            owned.append(process);return process
        with patch.object(generated.subprocess,'Popen',side_effect=spawn),patch.object(generated,'TIMEOUT',0.5),             patch.object(runtime,'group_alive',REAL_GROUP_ALIVE),patch.object(runtime,'OWNED_WORKER_TERM_GRACE_SECONDS',0.05):
            with self.assertRaises(graph.GraphError):self.propose()
        self.assertEqual(len(owned),1)
        self.assertIsNotNone(owned[0].returncode)
        rows=[row for row in runtime.rows(f.directory) if row['task']==generated.TASK]
        self.assertEqual(rows[-1]['state'],'INDETERMINATE')
        self.assertIsNone(rows[-1]['report_sha'])
        self.assertTrue((f.directory/rows[-1]['id']/'synthetic-descendant.pid').is_file())
        self.assertEqual(workspace.snapshot(f.root),f.s0)

    def test_exiting_owned_worker_kills_remaining_descendants_before_reap(self):
        import subprocess
        f=self.f;owned=[]
        code="""
import json,pathlib,subprocess,sys,time
sys.path.insert(0,sys.argv[1])
from scripts.masterpiece import graph_generated as g
root=pathlib.Path(sys.argv[2]);identifier=sys.argv[3];fds=tuple(map(int,sys.argv[4].split(',')))
g.context_current=lambda *a:None
g.environment=lambda:json.loads((root/identifier/'request.json').read_text())['environment']
def fixed(source,run,request):
 child="import os,pathlib,signal,sys,time; signal.signal(signal.SIGTERM,signal.SIG_IGN); pathlib.Path(sys.argv[1]).write_text(str(os.getpid())); time.sleep(30)"
 subprocess.Popen([sys.executable,'-I','-B','-c',child,str(run/'synthetic-descendant.pid')],pass_fds=fds)
 deadline=time.monotonic()+5
 while not (run/'synthetic-descendant.pid').exists():
  if time.monotonic()>deadline:raise ValueError('child did not start')
  time.sleep(.01)
 # Returning with a child is not successful generation or product evidence.
g.fixed_worker=fixed
g.worker(root,identifier,fds)
"""
        def spawn(argv,**kwargs):
            if 'graph_generated.py' not in ' '.join(map(str,argv)):return self.spawn(argv,**kwargs)
            process=f.real_popen([sys.executable,'-I','-B','-c',code,str(Path(generated.__file__).resolve().parents[2]),str(f.directory),argv[-2],argv[-1]],**kwargs)
            owned.append(process);return process
        with patch.object(generated.subprocess,'Popen',side_effect=spawn),patch.object(runtime,'group_alive',REAL_GROUP_ALIVE):
            with self.assertRaises(graph.GraphError):self.propose()
        self.assertEqual(len(owned),1)
        self.assertEqual(owned[0].returncode,-9)
        row=[row for row in runtime.rows(f.directory) if row['task']==generated.TASK][-1]
        self.assertEqual(row['state'],'INDETERMINATE')
        self.assertIsNone(row['report_sha'])
        run=f.directory/row['id']
        self.assertEqual(graph.strict_json(generated.read(run/'descendant-refusal.json'))['reason'],'LIVE_DESCENDANTS')
        self.assertFalse(REAL_GROUP_ALIVE(owned[0].pid))
        self.assertEqual(workspace.snapshot(f.root),f.s0)

    def test_intent_failure_cannot_strand_an_attempt_or_launch_worker(self):
        f=self.f;original_write=generated.write
        for boundary in ('intent-write','after_intent_before_attempt'):
            def write(path,value):
                if boundary=='intent-write' and Path(path).name=='intent.json':raise OSError('synthetic intent fsync failure')
                return original_write(path,value)
            def point(name):
                if name==boundary:raise OSError('synthetic durable intent prefix interruption')
            with patch.object(generated,'write',side_effect=write),patch.object(generated,'point',side_effect=point):
                with self.assertRaises(OSError):self.propose()
            self.assertFalse([row for row in runtime.rows(f.directory) if row['task']==generated.TASK])
            self.assertFalse(list(f.directory.glob('*/owned.json')))
            self.assertEqual(workspace.snapshot(f.root),f.s0)

    def test_fresh_parent_death_before_and_after_ack_has_no_generation_effect(self):
        import subprocess,time
        f=self.f
        worker_code="""
import json,pathlib,sys
sys.path.insert(0,sys.argv[1])
from scripts.masterpiece import graph_generated as g
root=pathlib.Path(sys.argv[2]);identifier=sys.argv[3];fd=int(sys.argv[4])
g.context_current=lambda *a:None
g.environment=lambda:{'synthetic':'NO PRODUCT AUTHORITY'}
g.fixed_worker=lambda source,run,request:(run/'forbidden-effect').write_text('must never execute without permit')
g.worker(root,identifier,(fd,))
"""
        parent_code="""
import fcntl,hashlib,os,pathlib,subprocess,sys,uuid
sys.path.insert(0,sys.argv[1])
from scripts.masterpiece import graph_generated as g, graph_blueprint_capture as c, graph_repairs as r
root=pathlib.Path(sys.argv[2]);stage=sys.argv[3];identifier=str(uuid.uuid4());run=root/identifier;run.mkdir(mode=0o700)
fd=os.open(root/'execution.lock',os.O_RDONLY);fcntl.flock(fd,fcntl.LOCK_EX)
g.write(run/'request.json',{'environment':{'synthetic':'NO PRODUCT AUTHORITY'},'context':{'proposal':{}}})
g.write(run/'intent.json',{'protocol':'OWNED_GENERATION_V1','attempt':identifier,'request_sha256':hashlib.sha256(g.read(run/'request.json')).hexdigest(),'parent':c.self_process(),'lease':c.lease_identity(root)})
with g.runtime.connect(root,writable=True) as db:
 r.ensure_attempt_epochs(db);epoch=r.recovery_epoch(db)
 db.execute('INSERT INTO attempts VALUES (?,?,?,?,NULL,NULL,NULL,NULL)',(identifier,g.TASK,'synthetic-parent-death','RUNNING'))
 db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)',(identifier,epoch))
(root/('death-'+stage)).write_text(identifier)
with (run/'worker.log').open('wb') as log:
 proc=subprocess.Popen([sys.executable,'-I','-B','-c',sys.argv[4],sys.argv[1],str(root),identifier,str(fd)],stdin=subprocess.PIPE,stdout=log,stderr=log,start_new_session=True,pass_fds=(fd,))
 if stage=='after-ack':
  with g.runtime.connect(root,writable=True) as db:db.execute('UPDATE attempts SET process_group=? WHERE id=?',(proc.pid,identifier))
  g.write(run/'ack.json',{'attempt':identifier,'pid':proc.pid,'intent_sha256':hashlib.sha256(g.read(run/'intent.json')).hexdigest()})
 os._exit(23)
"""
        for stage in ('before-ack','after-ack'):
            proc=f.real_popen([sys.executable,'-I','-B','-c',parent_code,str(Path(generated.__file__).resolve().parents[2]),str(f.directory),stage,worker_code],
                stdout=subprocess.PIPE,stderr=subprocess.PIPE,env={'PATH':'/usr/bin:/bin'})
            out,err=proc.communicate(timeout=None)
            self.assertEqual(proc.returncode,23,err.decode())
            identifier=(f.directory/('death-'+stage)).read_text();run=f.directory/identifier
            deadline=time.monotonic()+20
            while True:
                try:
                    result=generated.reconcile(f.directory,identifier);break
                except graph.GraphError:
                    if time.monotonic()>deadline:raise
                    time.sleep(0.05)
            self.assertEqual(result['state'],'INDETERMINATE')
            self.assertFalse((run/'forbidden-effect').exists())
            self.assertEqual(workspace.snapshot(f.root),f.s0)

    def test_manual_forged_stale_failed_origin_and_unknown_outputs_refuse(self):
        f=self.f
        with self.assertRaises(graph.GraphError):
            workspace.propose(f.s0,[self.output],{self.output:self.after})
        with self.assertRaises(graph.GraphError):workspace.after_identity(self.after,None,'sha1')
        proposal=self.propose();capsule=proposal['capsule']
        for mutation in ('bytes','missing','extra','reference','log'):
            bad=copy.deepcopy(capsule)
            if mutation=='bytes':
                item=next(c for c in bad['changes'] if c['path']==self.output)
                item['after_base64']=base64.b64encode(b'hand authored').decode()
                item['after']=workspace.after_identity(b'hand authored',item['before'],f.s0['git']['object_format'],generated=True)
            elif mutation=='missing':bad['changes'].pop()
            elif mutation=='extra':bad['changes'][0]['path']='packages/dart-sdk/tool/contract_surface.mjs'
            elif mutation=='reference':bad['generation']['attempt']='00000000-0000-4000-8000-000000000000'
            else:
                path=f.directory/bad['generation']['attempt']/'canonical-mobile-generation.stdout';original=path.read_bytes();path.write_bytes(b'forged')
            with self.subTest(mutation=mutation),self.assertRaises((graph.GraphError,KeyError)):
                workspace.compare(f.s0,bad,f.s0)
            if mutation=='log':path.write_bytes(original)
        with patch.object(generated,'environment',return_value={'changed':'tool'}),self.assertRaises(graph.GraphError):
            scopes.create(f.directory,'synthetic-owner',f.active['id'],0,'synthetic-independent',proposal)
        f.write('outside.txt',b'SYNTHETIC stale source\n')
        with self.assertRaises(graph.GraphError):scopes.create(f.directory,'synthetic-owner',f.active['id'],0,'synthetic-independent',proposal)
        f.write('outside.txt',b'preserve\n')
        reference=capsule['generation']
        with runtime.connect(f.directory,writable=True) as db:db.execute('UPDATE attempts SET state=? WHERE id=?',('FAILED',reference['attempt']))
        with self.assertRaises(graph.GraphError):generated.proof(reference)
        self.assertEqual(workspace.snapshot(f.root),f.s0)

    def test_generator_escape_refuses_before_any_canonical_change(self):
        for index, escape in enumerate(('packages/dart-sdk/mobile/lib/undeclared.dart','packages/dart-sdk/tool/escaped.mjs','packages/dart-sdk/mobile/.gitignore','backend/src/synthetic.ts')):
            self.escape=escape
            with self.subTest(escape=escape),self.assertRaises(graph.GraphError):self.propose(retry=index > 0)
            self.assertEqual(workspace.snapshot(self.f.root),self.f.s0)

    def test_reboot_renumbered_origin_and_interrupted_attempt_recover_but_replaced_lock_refuses(self):
        import subprocess
        from scripts.masterpiece import graph_blueprint_capture as capture
        from scripts.masterpiece.test_graph_blueprint_capture import renumbered_volume, replace_lock
        f=self.f;proposal=self.propose();reference=proposal['capsule']['generation']
        recorded=graph.strict_json(generated.read(f.directory/reference['attempt']/'intent.json'))['lease']
        # After a reboot the evidence volume has a new device number. The
        # completed origin still replays at proof, comparison and scope
        # admission because its retained lease names this lock by inode.
        with renumbered_volume():
            self.assertNotEqual(capture.lease_identity(f.directory)['device'],recorded['device'])
            generated.proof(reference)
            self.assertEqual(workspace.compare(f.s0,proposal['capsule'],f.s0)['state'],'NOT_APPLIED')
            scopes.create(f.directory,'synthetic-owner',f.active['id'],0,'synthetic-independent',proposal)
        # The parent dies after its durable intent and RUNNING row, before launch.
        parent_code="""
import fcntl,hashlib,os,pathlib,sys,uuid
sys.path.insert(0,sys.argv[1])
from scripts.masterpiece import graph_generated as g, graph_blueprint_capture as c, graph_repairs as r
root=pathlib.Path(sys.argv[2]);identifier=str(uuid.uuid4());run=root/identifier;run.mkdir(mode=0o700)
fd=os.open(root/'execution.lock',os.O_RDONLY);fcntl.flock(fd,fcntl.LOCK_EX)
g.write(run/'request.json',{'environment':{'synthetic':'NO PRODUCT AUTHORITY'},'context':{'proposal':{}}})
g.write(run/'intent.json',{'protocol':'OWNED_GENERATION_V1','attempt':identifier,'request_sha256':hashlib.sha256(g.read(run/'request.json')).hexdigest(),'parent':c.self_process(),'lease':c.lease_identity(root)})
with g.runtime.connect(root,writable=True) as db:
 r.ensure_attempt_epochs(db);epoch=r.recovery_epoch(db)
 db.execute('INSERT INTO attempts VALUES (?,?,?,?,NULL,NULL,NULL,NULL)',(identifier,g.TASK,'synthetic-parent-death','RUNNING'))
 db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)',(identifier,epoch))
sys.stdout.write(identifier);sys.stdout.flush();os._exit(0)
"""
        proc=f.real_popen([sys.executable,'-I','-B','-c',parent_code,str(Path(generated.__file__).resolve().parents[2]),str(f.directory)],
            stdout=subprocess.PIPE,stderr=subprocess.PIPE,env={'PATH':'/usr/bin:/bin'})
        out,err=proc.communicate(timeout=None)
        self.assertEqual(proc.returncode,0,err.decode())
        interrupted=out.decode()
        # A check a worker makes on the descriptor it inherited, against its own launch
        # intent, stays exact: a descriptor that reports another device is not that lease.
        from scripts.masterpiece.test_graph_blueprint_capture import _renumbered
        descriptor=os.open(f.directory/'execution.lock',os.O_RDONLY);self.addCleanup(os.close,descriptor)
        real_fstat=os.fstat
        class PastTheLeaseCheck(Exception):pass
        with patch.object(os,'getpgrp',return_value=os.getpid()),patch.object(generated.runtime,'INHERITED_LEASES',()), \
                patch.object(generated,'write',side_effect=PastTheLeaseCheck):
            with self.assertRaises(PastTheLeaseCheck):generated.worker(f.directory,interrupted,(descriptor,))
            only_the_lease=lambda fd,*a,**k:(_renumbered if fd==descriptor else lambda result:result)(real_fstat(fd,*a,**k))
            with patch.object(os,'fstat',only_the_lease), \
                    self.assertRaisesRegex(graph.GraphError,'generation worker intent/lease/request changed'):
                generated.worker(f.directory,interrupted,(descriptor,))
        # Its retained lease was recorded before the renumbering, too.
        with renumbered_volume():
            self.assertEqual(generated.reconcile(f.directory,interrupted)['state'],'INDETERMINATE')
        # A replaced lock is a different lock; nothing replays or reconciles.
        replace_lock(f.directory)
        for operation in (lambda:generated.proof(reference),
                          lambda:workspace.compare(f.s0,proposal['capsule'],f.s0),
                          lambda:generated.reconcile(f.directory,interrupted)):
            with self.assertRaisesRegex(graph.GraphError,'generation launch intent or lease changed'):operation()
        self.assertEqual(workspace.snapshot(f.root),f.s0)



class GeneratedContractTests(unittest.TestCase):
    def test_missing_tools_and_ordinary_protected_names_remain_closed(self):
        with patch.object(generated.shutil,'which',return_value=None),patch.object(generated.subprocess,'run') as launch:
            with self.assertRaisesRegex(graph.GraphError,'missing.*executable'):generated.environment()
            launch.assert_not_called()
        for path in ('packages/dart-sdk/tool/x.mjs','packages/dart-sdk/test/x.dart','packages/dart-sdk/mobile/.gitignore',
                     'packages/dart-sdk/mobile/.openapi-generator-ignore','packages/dart-sdk/mobile/README.md',
                     'packages/dart-sdk/lib/../tool/x.dart','backend/other/openapi.json'):
            self.assertFalse(generated.generated_path(path),path)
        for path in generated.METADATA:self.assertTrue(generated.generated_path(path))
        with self.assertRaises(graph.GraphError):generated.worker(Path('/nonexistent'),'synthetic',())


class GeneratedReaderTests(unittest.TestCase):
    def test_fifo_symlink_hardlink_and_size_substitution_refuse_without_blocking(self):
        import tempfile
        with tempfile.TemporaryDirectory() as temporary:
            root=Path(temporary).resolve();source=root/'capture';other=root/'other'
            other.write_bytes(b'other')
            for kind in ('fifo','symlink','hardlink','growth'):
                if source.exists() or source.is_symlink():source.unlink()
                source.write_bytes(b'original')
                def mutate(name):
                    if name!='before_capture_open':return
                    source.unlink()
                    if kind=='fifo':os.mkfifo(source)
                    elif kind=='symlink':source.symlink_to(other)
                    elif kind=='hardlink':os.link(other,source)
                    else:source.write_bytes(b'x'*32)
                with self.subTest(kind=kind),patch.object(generated,'point',side_effect=mutate),self.assertRaises(graph.GraphError):
                    generated.read(source,16)
                source.unlink()
            source.write_bytes(b'retained')
            self.assertEqual(generated.read(source,8),b'retained')
            with self.assertRaises(graph.GraphError):generated.read(source,7)
