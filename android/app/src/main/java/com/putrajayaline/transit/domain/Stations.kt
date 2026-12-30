package com.putrajayaline.transit.domain

data class Station(
    val code: String,
    val name: String,
    val index: Int,
    val zone: String,
    val areaHint: String,
    val hasParkAndRide: Boolean,
    val isUnderground: Boolean
)

/**
 * Exact 36 MRT Putrajaya Line stations in operational list order.
 * Gaps in station codes (PY02, PY25, PY26, PY30, PY35) are intentional.
 * No interchanges are invented.
 */
object PutrajayaStations {
    val all: List<Station> = listOf(
        Station("PY01", "Kwasa Damansara", 0, "North", "Terminal depot & park-and-ride", true, false),
        Station("PY03", "Kampung Selamat", 1, "North", "Sungai Buloh North", false, false),
        Station("PY04", "Sungai Buloh", 2, "North", "Jalan Kuala Selangor corridor", true, false),
        Station("PY05", "Damansara Damai", 3, "North", "Damansara Damai residential hub", false, false),
        Station("PY06", "Sri Damansara Barat", 4, "North", "Bandar Sri Damansara West", true, false),
        Station("PY07", "Sri Damansara Sentral", 5, "North", "Persiaran Perdana", true, false),
        Station("PY08", "Sri Damansara Timur", 6, "North", "Jalan Lingkaran Tengah 2", false, false),
        Station("PY09", "Metro Prima", 7, "Kepong", "Kepong commercial centre", false, false),
        Station("PY10", "Kepong Baru", 8, "Kepong", "Kepong Baru town centre", false, false),
        Station("PY11", "Jinjang", 9, "Kepong", "Jalan Kepong", true, false),
        Station("PY12", "Sri Delima", 10, "Kepong", "Jalan Kuching frontage", false, false),
        Station("PY13", "Kampung Batu", 11, "Sentul", "Jalan Ipoh North", false, false),
        Station("PY14", "Kentonmen", 12, "Sentul", "Jalan Ipoh corridor", false, false),
        Station("PY15", "Jalan Ipoh", 13, "Sentul", "Batu & Jalan Ipoh", false, true),
        Station("PY16", "Sentul Barat", 14, "Sentul", "Sentul West district", false, true),
        Station("PY17", "Titiwangsa", 15, "City Centre", "Titiwangsa civic hub", false, true),
        Station("PY18", "Hospital Kuala Lumpur", 16, "City Centre", "Medical campus access", false, true),
        Station("PY19", "Raja Uda", 17, "City Centre", "Kampung Baru North", false, true),
        Station("PY20", "Ampang Park", 18, "City Centre", "Jalan Ampang business strip", false, true),
        Station("PY21", "Persiaran KLCC", 19, "City Centre", "KLCC East precinct", false, true),
        Station("PY22", "Conlay", 20, "City Centre", "Jalan Conlay arts district", false, true),
        Station("PY23", "Tun Razak Exchange", 21, "City Centre", "Financial district", false, true),
        Station("PY24", "Chan Sow Lin", 22, "City Centre", "South city corridor", false, true),
        Station("PY27", "Kuchai", 23, "South KL", "Kuchai Lama commercial zone", true, false),
        Station("PY28", "Taman Naga Emas", 24, "South KL", "Salak South Garden", true, false),
        Station("PY29", "Sungai Besi", 25, "South KL", "Sungai Besi town", true, false),
        Station("PY31", "Serdang Raya Utara", 26, "Serdang", "Serdang Raya North", true, false),
        Station("PY32", "Serdang Raya Selatan", 27, "Serdang", "Serdang Raya South", false, false),
        Station("PY33", "Serdang Jaya", 28, "Serdang", "Seri Kembangan", false, false),
        Station("PY34", "UPM", 29, "Serdang", "University campus access", true, false),
        Station("PY36", "Taman Equine", 30, "Serdang", "Equine Park commercial area", true, false),
        Station("PY37", "Putra Permai", 31, "Serdang", "Putra Permai neighbourhood", false, false),
        Station("PY38", "16 Sierra", 32, "Cyberjaya", "16 Sierra residential precinct", false, false),
        Station("PY39", "Cyberjaya Utara", 33, "Cyberjaya", "Cyberjaya North tech park", true, false),
        Station("PY40", "Cyberjaya City Centre", 34, "Cyberjaya", "Cyberjaya civic core", false, false),
        Station("PY41", "Putrajaya Sentral", 35, "Putrajaya", "Southern terminal station", true, false)
    )

    fun byCode(code: String): Station? = all.firstOrNull { it.code.equals(code, ignoreCase = true) }

    fun indexOf(code: String): Int = byCode(code)?.index ?: -1

    fun search(query: String): List<Station> {
        val q = query.trim().lowercase()
        if (q.isEmpty()) return all
        return all.filter {
            it.name.lowercase().contains(q) || it.code.lowercase().contains(q)
        }
    }
}
