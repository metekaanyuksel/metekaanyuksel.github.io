---
layout: post
title:  "A note on Simony & Kennedy <em>PLoS Biology</em> 2026"
date:   2026-11-29
author: Mete Yuksel
categories: musings
---

Earlier this year, I wrote a perspective piece with one of my advisers
about a [recent (very interesting!) paper from Brandon Simony and David
Kennedy](https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.3003640).
Using a simple mathematical model, the authors ask if a pathogen that
spills over into humans often but has not yet emerged (i.e., sustained
human-to-human transmission) is more likely to emerge than one that
spills over rarely. The answer is no! As they put it in the abstract,

> “1) the riskiest pathogens can be those that spill over at low,
> intermediate, or high rates, and 2) as the rate of spillover gets
> large, the information gained from past spillovers is exactly
> counterbalanced by the increased number of future spillovers.”

While emergence risk need not be increasing with spillover *rate* in the
frequent-spillover limit, *the window of time* that a pathogen has been
able to spill over does predict emergence risk. This parameter — the
“spillover novelty” of the pathogen — is a bit tricky to think about
(see the
[perspective](https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.3003682)),
but their argument shows that an understanding of how often pathogens
fail to emerge in their current form is useful for reasoning about
future emergence risk.

**When I was writing the perspective, I thought that there might be a
way of generalizing the analysis using Laplace transforms. I have
finally gotten around to doing that!**

## The model

As the authors note,

> “It is worth acknowledging that despite all the complexities of
> biology, a successful \[emergence event\] can be exactly distilled
> into a simple two-part process. First, a pathogen must spill over into
> a novel host thereby infecting it, and second, the pathogen must
> spread sufficiently well as to establish sustained transmission in the
> novel host population.”

This motivates the construction & assumptions of the mathematical model
they use. Suppose

1.  the rate of spillovers $\lambda$ is constant in time
2.  the outcomes of distinct spillovers are independent
3.  the probability of emergence given a spillover event, $\phi$, is
    constant in time

and we, as observers of many failed spillovers, would like to update our
collective prior on $\phi$ using these data. Modeling spillovers as a
*Poisson process* (note there are other stochastic processes that could
be used to this end, but the Poisson process is very natural!), the
posterior distribution of $\phi$ given it has been spilling over at rate
$\lambda$ for a window of time $T_P$ and has not yet emerged is

$$\pi(\phi|\lambda,T_P,H_P=0) = Z \pi(\phi) \exp(-\phi \lambda T_P)$$

where $H_P$ is the number of successful spillovers in window $T_P$,
$\pi(\phi)$ was our prior before knowing that $H_P=0$, and $Z$ is a
normalizing constant that doesn’t depend on $\phi$. The probability of
emergence in a future window $T_F$ is thus

$$P_{\text{emerge}} = \Pr(H_F > 0 | \lambda, T_P, \pi(\cdot), H_P = 0) = 1-Z \int_0^1 \pi(\phi) \exp(-\phi \lambda (T_P+T_F)) d \phi$$

where $H_F$ is the number of successful spillovers in window $T_F$. The
authors characterize, for a very large class of priors, how this
probability depends on $\lambda$ and $T_F$, including in the slightly
more general case where future spillovers are more frequent than past
ones.

## The Beta distribution is great

The authors parameterize the prior $\pi(\phi)$ using finite mixtures of
Beta distributions. The Beta is a flexible distribution on the unit
interval and is commonly used as a prior for probabilities. Mixtures of
Betas have the very nice property that they are dense in the space of
densities on the unit interval. For any finite Beta mixture prior, the
authors show that

$$\lim_{\lambda \to \infty} P_{\text{emerge}} = 1-\frac{1}{(1+T_F/T_P)^{a_{\min}}}$$

when there is a smallest shape parameter $a_j$ among those in the
mixture. It doesn’t matter too much what the exact formula is. What they
show is that, for a large class of priors, the limiting probability of
successful emergence given a history of failed attempts does not depend
on the spillover rate. (By computing the integrals in the future
emergence probability numerically, the authors show further that this
probability is not necessarily maximized at $\lambda = \infty$ and if
this probability increases or decreases to its asymptotic value depends
on the exact choice of prior.)

## The Laplace transform: also great!

Because Beta mixtures can approximate any prior, it is natural to ask if
the result can be generalized. Is it true that for *all* priors on
$[0,1]$, future emergence risk does not depend on $\lambda$ and is of
the form above? I was wondering about this when I first read the paper
and, while the authors do not make such a claim, that the result holds
for finite Beta mixture priors does not imply it does for any $\pi$.
This requires an interchange of limits in $\lambda \to \infty$ and
$M \to \infty$, where $M$ is the number of Beta mixture components
(approximating some target prior).[^1]

Given a Poisson process is used to model spillovers and emergence
events, $Z$ and $P_{\text{emerge}}$ depend on integrals of the prior
against exponential functions. This got me to wonder if *the Laplace
transform* can be used to reason about emergence risk in the
fast-spillover limit. The Laplace transform of a function $f(t)$ on
$[0,\infty)$ is defined as

$$\mathcal{L} [f](s) = \int_0^\infty e^{-st} f(t) dt$$

and, when $f$ is a probability density, this is nothing but the
expectation of $g(t) = e^{-st}$ over this density. In particular, the
Laplace transform of the prior $\pi(\phi)$ is

$$\Pi(s) = \int_0^1 e^{-s \phi} \pi(\phi) d\phi = \mathbf{E}_{\phi \sim \pi}[e^{-s \phi}].$$

A straightforward calculation shows that $1/Z = \Pi(\lambda T_P)$ and

$$P_{\text{emerge}} = 1 - \frac{\Pi(\lambda (T_P+T_F))}{\Pi(\lambda T_P)}.$$

In words, the probability of no emergence can be written as a ratio of
Laplace transforms and the calculation in S5 amounts to computing the
limit of this quantity as $\lambda \to \infty$. A nice thing about this
formulation is that if one were interested in asking how the future
emergence probability behaves under an arbitrary choice of prior, there
would be no need to take a limit in the number of Beta mixture
components. Trying to do this, I learned a couple things…

## 1. For many choices of prior, spillover novelty predicts emergence risk as well as spillover rate: not at all!

One thing that writing $P_{\text{emerge}}$ in terms of Laplace
transforms helped me understand is that **spillover novelty need not
predict emergence risk in the high-spillover limit for all choices of
prior**. In fact, the set of priors such that the probability of future
emergence does not depend on spillover novelty $T_P$ at all in the limit
is quite large!

To see what I mean, consider the following classes of prior:

1.  $\pi(\phi)$ such that $\pi(\phi) = 0$ at all $\phi < \phi_0$ for
    some $\phi_0 > 0$[^2]
2.  $\pi(\phi) = p \delta_0(\phi) + (1-p) g(\phi)$ where $p>0$, $\delta$
    is the Dirac delta, and $g$ is a density on the unit interval which
    does not place mass on zero[^3]
3.  $\pi(\phi) = \phi^{a-1} h(\phi)$ where $a>0$, $h$ is continuous on
    $[0,1)$, and $h(0) > 0$.

The third class of prior includes all finite mixtures of Betas as a
special case[^4].

How should we think about the first and second choices of prior, which
are not described by finite Beta mixtures? The first class describes a
pathogen that we believe will emerge with probability at least $\phi_0$
given it has spilled over. The second class describes a pathogen that,
with probability $p$, will never emerge given it has spilled over.

Like the Beta finite mixture prior that Simony and Kennedy consider,
priors of the first and second kind require specification of
hyperparameters (and possibly hyper-priors) and are not meant to
describe a particular system. One can squint and make them make sense.
For example, it is conceivable that through an *incredibly* unlikely
sequence of mutations rabies can mutate into a human seasonal flu and
hence we assign no probability below *some* $\phi_0 > 0$.[^5] Similarly,
we can justify the second class of priors by considering the classic
branching process approximation to the stochastic SIR epidemic model.
This approximation [tells
us](https://www.sciencedirect.com/science/article/pii/S2468042716300495?via%3Dihub)
that the probability a pathogen causes a major outbreak is $1-1/R_0^j$,
where $R_0 > 1$ is the basic reproductive number of the pathogen and $j$
is the number of individuals that are initially infected, and this
probability is *zero* otherwise. So, if we assign a prior to $R_0$ and
use the branching process theory to inform our prior on $\phi$, putting
mass on values of $R_0 \leq 1$ implies that the prior on $\phi$ will be
of the second form.[^6]

The Laplace transform comes in handy when reasoning about the behavior
of $P_{\text{emerge}}(\lambda,T_P)$ in the limit where
$\lambda \to \infty$ for each kind of prior. For a prior of the first
kind,

$$P_{\text{emerge}} = 1 - \frac{\mathbf{E}_{\phi \sim \pi}  [e^{-(\lambda (T_P+T_F))\phi}]}{\mathbf{E}_{\phi \sim \pi}  [e^{-\lambda T_P \phi}]} \geq 1-e^{-\lambda T_F \phi_0}$$

due to the fact $\pi$ puts no mass on $\phi < \phi_0$.[^7] Thus,
$\lim_{\lambda \to \infty} P_{\text{emerge}} = 1$ for all priors of the
first kind. The limit neither depends on $\lambda$ nor $T_P$. This
result can be understood as saying that for pathogens that always have
some probability of emerging upon spillover, regardless of how small
that probability is, the pathogen will emerge given enough spillover
events.

For a prior of the second kind,

$$P_{\text{emerge}} = 1 - \frac{p +(1-p)G(\lambda (T_P+T_F))}{p+(1-p)G(\lambda T_P)},$$

where $G$ is the Laplace transform of $g$. Since $e^{-s\phi} \leq 1$ and
approaches zero as $s \to \infty$, we have $G(s) \to 0$ as
$s \to \infty$ (using, e.g., the dominated convergence theorem) and
hence

$$\lim_{\lambda \to \infty} P_{\text{emerge}} = 1 - \frac{p}{p} = 0.$$

In other words, if we believed the pathogen would never be able to
emerge regardless of the number of opportunities it got, a large number
of past failures would convince us that it will never be able to emerge
in the future! Consequently, the limit is independent of both $\lambda$
and $T_P$.

The behavior of $P_{\text{emerge}}$ with respect to $\lambda$ and $T_P$
for priors of the first and second kind (i.e., those not considered by
Simony & Kennedy) are plotted below.

<figure>
<img
src="/assets/posts/2026-11-29-A-note-on-Simony---Kennedy-Plos-Bio-2026-unnamed-chunk-1-1.svg"
class="full-height-fig" style="width:100.0%"
alt="Figure 1. Future emergence probability as a function of spillover rate (middle column) and historical association T_P (right column), for two classes of prior on the emergence-given-spillover probability \phi (rows). Left column shows the prior density. In the right column, solid lines correspond to low spillover rate (\lambda = 10) and dashed lines to high spillover rate (\lambda = 100{,}000); the future window is fixed at T_F = 1. Row 1: Uniform(\phi_0, 1) prior with \phi_0 = 0.1. Row 2: p\,\delta_0(\phi) + (1-p)\,\text{Beta}(2,5) prior with p = 0.3." />
<figcaption aria-hidden="true"><strong>Figure 1.</strong> Future
emergence probability as a function of spillover rate (middle column)
and historical association <span
class="math inline"><em>T</em><sub><em>P</em></sub></span> (right
column), for two classes of prior on the emergence-given-spillover
probability <span class="math inline"><em>ϕ</em></span> (rows). Left
column shows the prior density. In the right column, solid lines
correspond to low spillover rate (<span
class="math inline"><em>λ</em> = 10</span>) and dashed lines to high
spillover rate (<span class="math inline"><em>λ</em> = 100, 000</span>);
the future window is fixed at <span
class="math inline"><em>T</em><sub><em>F</em></sub> = 1</span>.
<strong>Row 1:</strong> Uniform<span
class="math inline">(<em>ϕ</em><sub>0</sub>,1)</span> prior with <span
class="math inline"><em>ϕ</em><sub>0</sub> = 0.1</span>. <strong>Row
2:</strong> <span
class="math inline"><em>p</em> <em>δ</em><sub>0</sub>(<em>ϕ</em>) + (1−<em>p</em>) Beta(2,5)</span>
prior with <span
class="math inline"><em>p</em> = 0.3</span>.</figcaption>
</figure>

We can generalize the results of Simony & Kennedy to priors of the third
kind (which include as a special case finite Beta mixtures) by writing
the integrals in $P_{\text{emerge}}$ in terms of $u = \lambda \phi$.
Since $h(u/\lambda) \to h(0) > 0$ as $\lambda \to \infty$, we have

$$
\begin{aligned}
\lim_{\lambda \to \infty} P_{\text{emerge}}
&= 1 - \lim_{\lambda \to \infty}
   \frac{\int_0^\lambda u^{a-1}\, h(u/\lambda)\, e^{-(T_P+T_F)u}\, du}
        {\int_0^\lambda u^{a-1}\, h(u/\lambda)\, e^{-T_P u}\, du} \\[6pt]
&= 1 - \frac{h(0)\,\Gamma(a)\,(T_P+T_F)^{-a}}{h(0)\,\Gamma(a)\,T_P^{-a}} \\[6pt]
&= 1 - \left( \frac{T_P}{T_P+T_F} \right)^{a}.
\end{aligned}
$$

Indeed, this is the limit which Simony & Kennedy get by using a finite
Beta mixture prior. It is only limit among the three kinds of prior
which depends on $T_P$.

An interesting consequence of writing this out this way is that we can
approximate the *posterior* for $\phi$ in the fast spillover limit. In
particular, the density of $U = \lambda \phi$ converges to

$$\pi_U(u) = \frac{T_P^a}{\Gamma(a)} u^{a-1} e^{-T_Pu},$$

the density of a $\text{Gamma}(a, T_P)$ random variable. Equivalently,
when spillovers are frequent and the prior is of the third kind, the
posterior for the emergence-given-spillover probability $\phi$ is
approximately $\text{Gamma}(a, \lambda T_P)$. To check this, I drew many
values of $\phi$ from a $\text{Beta}(2,5)$ prior, simulated a window
$T_P = 1$ of the Poisson spillover/emergence process for each one, and
retained draws of $\phi$ for which no spillover led to emergence. I did
this twice at spillover rates of $\lambda = 20$ (left) and
$\lambda = 100$ (right). The histograms are the draws of $\phi$ such
that there were no emergence events and the curves are the approximate
Gamma posterior. It does an alright job describing the posterior at
$\lambda = 20$ and gets better as $\lambda$ grows.

<img
src="/assets/posts/2026-11-29-A-note-on-Simony---Kennedy-Plos-Bio-2026-unnamed-chunk-2-1.svg"
class="full-height-fig" style="width:100.0%" />

## 2. Mechanistic descriptions of processes that underlie spillover and emergence matter for specifying a prior on $\phi$ and figuring anything out

I think it is quite interesting that the behavior $P_{\text{emerge}}$
and importance of spillover rate vs. novelty depends on the choice of
prior. For those of the form $\pi(\phi) = \phi^{a-1} h(\phi)$, the
results of Simony and Kennedy (2026) generalize; the emergence
probability changes with spillover novelty but not spillover rate in the
fast-spillover limit. For the other kinds of priors considered, however,
neither parameter affects the emergence probability. As a result, the
spillover rate is as predictive as novelty. Arguments can be made that
these priors seem reasonable; those of the first kind reflect a lack of
information (or ignorance!) beyond the fact it is theoretically possible
that with *some* positive probability a pathogen will emerge given
enough tries.

What to make of this? One way to interpret these findings is to say that
there is really no meaningful way to compare the prior classes
considered and thus the relative importance of spillover rate and
novelty. As we point out in our perspective, the novelty parameter is
quite challenging to think about already:

> “The H5N1 lineage circulating in live bird markets in 2017 was clade
> 2.3.2.1a \[8\], but the lineage causing massive outbreaks in wild
> birds, poultry and various mammal species is a sister clade, 2.3.4.4b
> \[9\]. The analysis of Simony and Kennedy \[6\] would suggest that,
> all else equal, we should be more scared of 2.3.4.4b since it has been
> circulating, with opportunities for spillover, for less time. Herein
> lies one challenge with trying to apply their analysis to a particular
> pathogen (which, we emphasize, was not their goal): to what extent
> does a new lineage represent a novel pathogen (a past spillover
> timescale of zero years, in the formalism of the paper)? Given a
> shared common ancestor, does the failure of 2.3.2.1a to emerge over
> the last decade give us confidence that 2.3.4.4b will also fail? Or
> are these sufficiently different viruses that our past history with
> 2.3.2.1a is irrelevant?”

A useful conceptual shift could lie in thinking about viral and host
traits. If past failures to emerge tell us about trait combinations
which are barriers to emergence, then we might be able to avoid
challenges associated with working in an infinite dimensional space of
priors. As I see it, priors of the first and second kind are based on
mechanism while the Beta finite mixtures are not. (Not to say that they
are meaningfully mechanistic…) **Understanding the relationship of the
probability of disease emergence using the Bayesian framework introduced
by Simony and Kennedy will likely require whittling down the set of all
priors to a set based on mechanistic domain knowledge. Trait-based
thinking may be one way to do this.** Indeed, there is already a
considerable literature on host and viral traits that are associated
with emergence ([Geoghegan et
al. 2016](https://www.pnas.org/doi/10.1073/pnas.1521582113); [Olival et
al. 2017](https://www.nature.com/articles/nature22975)). Recently,
Lessler and Metcalf (2026) made [an important advance in this
direction](https://www.science.org/doi/10.1126/sciadv.aef2194). Using
similar techniques to Simony and Kennedy, they suggest that the most
changeable drivers of emergence risk may be “phenomena that alter
fitness landscapes, such as viral ecology in bridge species and human
immunological landscapes.”

------------------------------------------------------------------------

<div class="summary-box" markdown="1">

# Summary!

I really enjoyed engaging with Simony and Kennedy (2026) and realized a
couple things trying to generalize the main findings to any choice of
prior:

-   **The result that $P_{\text{emerge}}$ does not depend on the
    spillover rate $\lambda$ in the fast spillover limit holds for all
    kinds of prior described above** on the emergence-given-spillover
    probability $\phi$. Writing $P_{\text{emerge}}$ using Laplace
    transforms proved useful for showing this.

-   For the third class of priors, including those considered by Simony
    and Kennedy, the posterior of $\phi$ is approximately Gamma in the
    fast-spillover limit.

-   **The result that $P_{\text{emerge}}$ is predicted by the spillover
    novelty $T_P$ does NOT hold for all choices of prior.** In fact,
    $P_{\text{emerge}}$ does not depend on the spillover rate *or*
    novelty for a large class of priors (which either assert a pathogen
    will emerge with probability at least $\phi_0 > 0$ or, with some
    probability $p$, will never emerge).

-   **The space of priors is too vast to draw confident conclusions
    from, so mechanistic knowledge is probably the way forward.**
    Getting more out of the Bayesian tools deployed by Simony and
    Kennedy, and more recently by Lessler and Metcalf, will require
    priors built from measurable features of pathogen and host biology
    and from the processes that drive transmission within and between
    historical and novel hosts.

AI was used to assist in the coding, calculations, and improving the
spelling and grammar of this post. I checked all generated content. Any
thoughts welcome!

</div>

[^1]: It is not always possible to exchange limits like this.

[^2]: A special case is the prior $\text{Uniform}(\phi_0,1)$

[^3]: A special case is the prior
    $p \delta_0 + (1-p) \text{Beta}(\alpha,\beta)$

[^4]: This is because the finite Beta mixture

    $$
    \pi(\phi) = \sum_j \frac{p_j}{B(a_j,b_j)} \phi^{a_j-1}(1-\phi)^{b_j-1}
    $$

    can be written as $\phi^{a-1} h(\phi)$ when $a = \min_j a_j$ and

    $$
    h(\phi) = \sum_j \frac{p_j}{B(a_j,b_j)} \phi^{a_j-a}(1-\phi)^{b_j-1}.
    $$

    It is straightforward to verify that $h$ is continuous on $[0,1)$
    and does not vanish at zero.

[^5]: Just to be clear…this scenario is incredibly contrived!

[^6]: This is because $p$ will be non-zero.

[^7]: Since $\pi(\phi)=0$ when $\phi \leq \phi_0 \leq 1$,
    $e^{-\lambda (T_P+T_F)\phi} = e^{-\lambda T_P \phi} e^{-\lambda T_F \phi} \leq e^{-\lambda T_P \phi} e^{-\lambda T_F \phi_0}$.
