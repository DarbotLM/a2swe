import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {discoverPluginDirectories, discoverPlugins, discoverProjects} from '../../library/integrations/copilot/helpers.ts';

test('project discovery preserves the requested Contoso transformation title independently of its canonical company and brand',async()=>{
  const workspace=await mkdtemp(path.join(tmpdir(),'a2swe-project-discovery-'));
  const id='contoso-insurance-copilot-transformation';
  const root=path.join(workspace,'projects',id,'canonical');
  try{
    await mkdir(root,{recursive:true});
    const domain=JSON.stringify({schemaVersion:'1.0.0',canonicalName:'Contoso Insurance',kind:'company'});
    const brand=JSON.stringify({brandName:'Contoso Insurance',brandUrl:'https://www.contoso.com/'});
    const request=JSON.stringify({schemaVersion:'1.0.0',id,name:'Contoso Insurance Copilot Transformation',kind:'company',brandUrl:'https://www.contoso.com/'});
    await writeFile(path.join(root,'domain-pack.json'),domain);
    await writeFile(path.join(root,'generation-request.json'),request);
    await writeFile(path.join(root,'render-theme.json'),brand);
    const {projects}=await discoverProjects(workspace);
    assert.equal(projects[0].id,id);
    assert.equal(projects[0].name,'Contoso Insurance Copilot Transformation');
    assert.equal(projects[0].path,`projects/${id}`);
    assert.equal(await readFile(path.join(root,'domain-pack.json'),'utf8'),domain);
    assert.equal(await readFile(path.join(root,'generation-request.json'),'utf8'),request);
    assert.equal(await readFile(path.join(root,'render-theme.json'),'utf8'),brand);
    // Historical projects and unusable display titles retain compatible fallbacks.
    for(const value of [undefined,'   ',42,null]){
      await writeFile(path.join(root,'generation-request.json'),JSON.stringify({name:value}));
      assert.equal((await discoverProjects(workspace)).projects[0].name,'Contoso Insurance');
    }
    await writeFile(path.join(root,'domain-pack.json'),'{}');
    assert.equal((await discoverProjects(workspace)).projects[0].name,id);
  }finally{await rm(workspace,{recursive:true,force:true});}
});

test('plugin discovery validates manifests and every advertised component path',async()=>{
  const workspace=await mkdtemp(path.join(tmpdir(),'a2swe-plugin-discovery-'));
  const plugin=path.join(workspace,'library','plugins','example');
  try{
    await mkdir(path.join(plugin,'agents'),{recursive:true});
    await mkdir(path.join(plugin,'skills'),{recursive:true});
    await writeFile(path.join(plugin,'plugin.json'),JSON.stringify({name:'example',version:'1.2.3',description:'Fixture plugin',agents:'agents',skills:['skills']}));
    const discovered=await discoverPlugins(workspace);
    assert.equal(discovered[0]?.name,'example');
    assert.equal(discovered[0]?.version,'1.2.3');
    assert.deepEqual(await discoverPluginDirectories(workspace),[plugin]);
    await writeFile(path.join(plugin,'plugin.json'),JSON.stringify({name:'example',version:'1.2.3',agents:'../outside'}));
    await assert.rejects(discoverPlugins(workspace),/path_escapes/);
    await writeFile(path.join(plugin,'plugin.json'),'{bad json');
    await assert.rejects(discoverPlugins(workspace),/invalid_json/);
  }finally{await rm(workspace,{recursive:true,force:true});}
});

test('plugin discovery reads a2swe Agent Plugin 1.0 manifests, including the shipped plugin',async()=>{
  const workspace=await mkdtemp(path.join(tmpdir(),'a2swe-agent-plugin-discovery-'));
  const plugin=path.join(workspace,'library','plugins','a2swe');
  try{
    await mkdir(path.join(plugin,'skills'),{recursive:true});
    const manifest={$schema:'a2swe:///schemas/plugin-1.0.schema.json',type:'A2swePlugin',id:'a2swe.plugin',title:'a2swe local plugin',productVersion:'0.6.0',version:'1.0',description:'Fixture'};
    await writeFile(path.join(plugin,'plugin.json'),JSON.stringify(manifest));
    const discovered=await discoverPlugins(workspace);
    assert.equal(discovered[0]?.name,'a2swe.plugin');
    assert.equal(discovered[0]?.version,'0.6.0');
    assert.deepEqual(discovered[0]?.manifest.skills,['skills/']);
    assert.equal(discovered[0]?.manifest.agents,undefined);
    await writeFile(path.join(plugin,'plugin.json'),JSON.stringify({...manifest,id:''}));
    await assert.rejects(discoverPlugins(workspace),/plugin_manifest_name_missing/);
    await writeFile(path.join(plugin,'plugin.json'),JSON.stringify({...manifest,version:'2'}));
    await assert.rejects(discoverPlugins(workspace),/plugin_manifest_version_invalid/);
  }finally{await rm(workspace,{recursive:true,force:true});}
  const shipped=(await discoverPlugins(path.resolve(import.meta.dirname,'..','..'))).find((entry)=>entry.id==='a2swe');
  assert.equal(shipped?.name,'a2swe.plugin');
  assert.match(shipped?.version ?? '',/^\d+\.\d+\.\d+$/);
});