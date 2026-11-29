{{#hero}}<p align="center">{{{hero_html}}}</p>

{{/hero}}{{#socials}}<p align="center">
{{{socials_html}}}
</p>

{{/socials}}{{#about_row}}<p align="center">{{{about_row_html}}}</p>

{{/about_row}}{{#about}}<table><tr>
{{#ascii}}<td width="300" valign="top">{{{ascii_html}}}</td>
{{/ascii}}<td valign="top">
<h3>👾 About</h3>
<ul>
{{{about_html}}}
</ul>
</td>
</tr></table>

{{/about}}{{#cards}}{{{cards_html}}}

{{/cards}}{{#monthly}}<p align="center">{{{monthly_html}}}</p>

{{/monthly}}{{#terminal}}<p align="center">{{{terminal_html}}}</p>

{{/terminal}}{{#projects}}<h3>🚀 Projects</h3>
{{{projects_html}}}

{{/projects}}{{#stack}}<h3>💻 Tech Stack</h3>
<p align="center"><a href="{{stack_href}}"><img src="https://skillicons.dev/icons?i={{stack_icons}}&perline={{stack_perline}}" alt="Tech stack: {{stack_list}}"></a></p>

{{/stack}}{{#stats}}<h3>📊 GitHub Stats</h3>
<table><tr>
{{{stats_html}}}
</tr></table>

{{/stats}}{{#snake}}<h3>🐍 Contribution snake</h3>
<p align="center">{{{snake_html}}}</p>

{{/snake}}{{#activity}}<h3>⚡ Recent activity</h3>
{{{activity_html}}}

{{/activity}}{{#footer}}<hr>
<p align="center"><sub>{{{footer_html}}}</sub></p>
{{/footer}}
