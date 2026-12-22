# Run python3 generate_pages.py after editing pages.template.html or the page metadata below.
# index.html (the home page) is written by hand and is not generated.
from pathlib import Path
import re
root=Path(__file__).resolve().parent
h=(root/'pages.template.html').read_text().replace('<body data-entry="home">','<body>')
meta={
'home':['index','Data engineering and native iOS apps','Infinity Tech builds cloud data platforms and native iOS apps in the Greater Toronto Area.','img/og-glass.jpg'],
'data':['data-engineering','Data engineering','Explore cloud migration, data quality and analytics engineering. Run a sample data pipeline.','home/og-data.jpg'],
'apps':['ios-development','Native iOS development','Explore Pages & Places and Bodhi Path, two native apps for iPhone and iPad.','motion/journal.webp'],
'work':['our-work','Selected projects','One enterprise migration and two native iOS products by Infinity Tech.','img/og-glass.jpg'],
'case':['snowflake-migration','Snowflake migration case study','How one enterprise reduced Snowflake compute costs by 35–40%.','img/og-glass.jpg'],
'about':['about','About Infinity Tech','Meet the engineering company building data platforms and native apps in the Greater Toronto Area.','motion/city.webp'],
'contact':['contact','Start a project','Talk to Infinity Tech about data platforms or native iOS development.','img/og-glass.jpg'],
'pages':['pages-and-places','Pages & Places','A private travel journal with maps, handwriting, photos and audio.','motion/journal.webp'],
'bodhi':['bodhi-path','Bodhi Path','Illustrated Buddhist stories and quizzes for families.','motion/bp-01-d-hare-moon-9.jpg']}
mapping={k:v[0]+'.html' for k,v in meta.items()}
def render(key):
 file,title,desc,image=meta[key]
 url='https://infinitytech.ca/'+('' if key=='home' else file+'.html')
 page=h.replace('<body>',f'<body data-entry="{key}">')
 if key!='home':
  page=page.replace('<script src="motion/earth.js"></script><script src="motion/glass.js"></script>','')
  page=page.replace('id="home" class="page"','id="home" class="page" hidden').replace(f'id="{key}" class="page" hidden',f'id="{key}" class="page"')
 page=page.replace('href="#pipeline-demo"','href="data-engineering.html#pipeline-demo"')
 for name,file in mapping.items():page=page.replace('href="#'+name+'"','href="'+file+'"')
 page=page.replace('<title>Data engineering and native iOS apps | Infinity Tech Inc.</title>','<title>'+title+' | Infinity Tech Inc.</title>')
 page=re.sub('(<link rel="canonical" href=")[^"]+',lambda a:a[1]+url,page)
 for prop,val in [('og:description',desc),('description',desc),('og:image','https://infinitytech.ca/'+image),('og:title',title+' | Infinity Tech Inc.'),('og:url',url)]:
  page=re.sub('(<meta (?:property|name)="'+prop+'" content=")[^"]+',lambda a:a[1]+val,page)
 return page

for key,file in mapping.items():
 if key!='home':(root/file).write_text(render(key))
