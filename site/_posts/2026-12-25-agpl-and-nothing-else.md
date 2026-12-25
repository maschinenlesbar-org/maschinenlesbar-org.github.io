---
title: AGPL, and nothing else
ref: agpl-only
seo_title: "maschinenlesbar.org drops dual licensing: the code is AGPL-3.0-or-later only"
description: >-
  The commercial licence is gone. The API wrappers, MCP servers, plugins and websites of
  maschinenlesbar.org are licensed under the AGPL-3.0-or-later, and only under it.
---

Until now the code of maschinenlesbar.org was dual-licensed: under the AGPL-3.0-or-later, or under a commercial licence for anyone who wanted to build it into a proprietary product. The commercial licence is gone. The 33 API wrappers with their MCP servers, the Claude Code plugins and the websites are licensed under the AGPL, and there is no other option.

## Why

A dual licence sets two sets of rules: one for those who share their changes, and one for those who pay to keep them to themselves. That makes two classes of users. With the AGPL alone there is one: the same rights and the same obligations for everyone, whether a single person, a public authority or a company. Nobody can buy their way out of sharing.

## What changes

The licence of the code stays the same. What goes is the paid way around it. Before, there was a choice: use the code under the AGPL, or buy a licence that waived its obligations. Now the AGPL is the only way to use it.

For anyone using the code under the AGPL, nothing changes. Nobody ever bought a commercial licence, so nobody is left on other terms either.

## What the AGPL asks

You may use, change and pass on the code. If you distribute it, or a work based on it, you pass on the source under the same licence. On top of the GPL, the AGPL has one more obligation, its §13: if you run a modified version as a service for others over a network, the users of that service get the source of your modified version. Running the tools as they are, for yourself or inside your organisation, asks nothing of you.

What has been released under the AGPL stays under it: the licence for a version can't be taken back.

The data the tools fetch isn't covered by the code's licence. Each API sets its own terms, and each repository documents them in its `DATA_LICENSE.md`. That hasn't changed.

## Contributions

We still don't accept external code contributions, and there has never been a contributor agreement. Bug reports are welcome, and so are forks under the AGPL.

Each repository's `LICENSING.md` has the details. What is open source and what is a service is on the [open source page]({{ '/open-source/' | relative_url }}).
