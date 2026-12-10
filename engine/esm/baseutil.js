// Copyright 2023 the .NET Foundation
// Licensed under the MIT License

// Miscellaneous utilities.

import { registerType } from "./typesystem.js";
import { ss } from "./ss.js";
import { StateType, WebFile } from "./web_file.js";

// wwtlib.Util

export function Util() {
}

// Assumptions for this function:
// - Delimiters are literal strings (not regex)
// - Delimiters can be multiple characters
// - When multiple delimiters match at the same position, the longer delimiter is preferred
// - Empty-string delimiters ("") are ignored (or treated as no-op)
Util.splitString = function (target, split) {
    var parts = [];
    var start = 0;
    var end = 0;
    // NB: We don't sort in-place as the caller may still need the list of delimiters
    // We also don't use `toSorted` to maintain IE compatibility
    var sortedSplit = split.slice().sort((a, b) => b.length - a.length);
    for (var i = 0; i < target.length; i++) {
        var foundLength = 0;
        for (var j = 0; j < sortedSplit.length; j++) {
            var delimiter = sortedSplit[j];
            var substr = target.substring(end, end + delimiter.length);
            if (substr == delimiter) {
                if (end > start) {
                  parts.push(target.substring(start, end));
                }
                foundLength = delimiter.length;
                end += foundLength;
                start = end;
                break;
            }
        }
        if (foundLength == 0) {
            end++;
        }
    }
    end = target.length;
    if (end > start) {
        parts.push(target.substring(start, end));
    }
    return parts;
};

Util.stringContains = function (target, chars) {
    for (var i = 0; i < chars.length; i++) {
        if (target.indexOf(chars[i]) > -1) {
            return true;
        }
    }
    return false;
};

Util.getHashCode = function (target) {
    var hash = 0;
    if (!target.length) {
        return hash;
    }
    for (var i = 0; i < target.length; i++) {
        var c = target.charCodeAt(i);
        hash = ((hash << 5) - hash) + c;
    }
    return hash;
};

Util.compare = function (l, r) {
    if (l === r) {
        return 0;
    }
    if (l > r) {
        return 1;
    }
    return -1;
};

Util.logN = function (num, b) {
    return Math.log(num) / Math.log(b);
};

// Parse timespan into int with milliseconds
Util.parseTimeSpan = function (timespan) {
    var val = 0;
    var parts = timespan.split(':');
    if (parts.length === 3) {
        val += parseInt(parts[0]) * 3600000;
        val += parseInt(parts[1]) * 60000;
        val += ss.truncate((parseFloat(parts[2]) * 1000));
    }
    return val;
};

// convert duration to HH:MM:SS.S
Util.xmlDuration = function (duration) {
    var s = duration / 1000;
    var hours = Math.floor(s / 3600);
    var min = Math.floor(s / 60) - (hours * 60);
    var sec = s - ((hours * 3600) + min * 60);
    return ss.format('{0}:{1}:{2}', hours, min, sec);
};

Util.xmlDate = function (d) {
    var hours = d.getHours();
    var amPm = 'AM';
    if (hours > 12) {
        hours -= 12;
        amPm = 'PM';
    }
    return (d.getMonth() + 1).toString() + '/' + d.getDate().toString() + '/' + d.getFullYear().toString() + ' ' + hours.toString() + ':' + d.getMinutes().toString() + ':' + d.getSeconds().toString() + ' ' + amPm;
};

Util.selectSingleNode = function (parent, name) {
    var node = null;
    var $enum1 = ss.enumerate(parent.childNodes);
    while ($enum1.moveNext()) {
        var child = $enum1.current;
        if (child.nodeName === name) {
            node = child;
            break;
        }
    }
    return node;
};

Util.selectChildNodes = function (parent, name) {
    var nodes = [];
    var $enum1 = ss.enumerate(parent.childNodes);
    while ($enum1.moveNext()) {
        var child = $enum1.current;
        if (child.nodeName === name) {
            nodes.push(child);
        }
    }
    return nodes;
};

Util.getInnerText = function (node) {
    if (ss.emptyString(node.text)) {
        var cn = node;
        return cn.textContent;
    }
    else {
        return node.text;
    }
};

Util.getWrappedText = function (ctx, text, width) {
    var lines = [];
    lines.push(text);
    return lines;
};

Util.toHex = function (number) {
    var num = Math.max(0, Math.min(ss.truncate(number), 255));
    return '0123456789ABCDEF'.substr((num - num % 16) / 16, 1) + '0123456789ABCDEF'.substr(num % 16, 1);
};

Util.fromHex = function (data) {
    var val = 0;
    switch (data.substr(1, 1).toUpperCase()) {
        case 'A':
            val += 10;
            break;
        case 'B':
            val += 11;
            break;
        case 'C':
            val += 12;
            break;
        case 'D':
            val += 13;
            break;
        case 'E':
            val += 14;
            break;
        case 'F':
            val += 15;
            break;
        default:
            val += parseInt(data.substr(1, 1));
            break;
    }
    switch (data.substr(0, 1).toUpperCase()) {
        case 'A':
            val += 10 * 16;
            break;
        case 'B':
            val += 11 * 16;
            break;
        case 'C':
            val += 12 * 16;
            break;
        case 'D':
            val += 13 * 16;
            break;
        case 'E':
            val += 14 * 16;
            break;
        case 'F':
            val += 15 * 16;
            break;
        default:
            val += parseInt(data.substr(0, 1)) * 16;
            break;
    }
    return val;
};

Util._openUrl = function (url) {
    window.open(url);
};

Util.log10 = function (num) {
    return Math.log(num) / 2.30258509299405;
};

Util.sign = function (num) {
    if (num < 0) {
        return -1;
    }
    return 1;
};

// Try each URL in `urls` in priority order. Calls `onSuccess(url, webFile)`
// with the first one that loads successfully, or `onFailure(messages)` if
// none do.
Util.fetchFirstAvailable = function(urls, onSuccess, onFailure) {
    var results = [];
    var messages = [];
    var settled = false;

    if (!urls.length) {
        onFailure(messages);
        return;
    }

    var check = function () {
        if (settled) {
            return;
        }

        for (let j = 0; j < urls.length; j++) {
            if (results[j] === undefined) {
                return;  // a higher-priority URL is still pending
            }
            if (results[j]) {
                settled = true;
                onSuccess(urls[j], j);
                return;
            }
        }

        settled = true;  // everything failed
        onFailure(messages);
    };

    var finish = function (index, ok) {
        if (results[index] !== undefined) {
            return;
        }
        results[index] = ok;
        if (!ok) {
            messages[index] = file.get_message() || ('Error loading ' + url);
        }
        check();
    };

    var onStateChange = function (index) {
        var state = this.get_state();
        if (state === StateType.received) {
            finish(index, true);
        } else if (state === StateType.error) {
            finish(index, false);
        }
    };

    for (let i = 0; i < urls.length; i++) {
        var url = urls[i];
        var file = new WebFile(url);

        file.onStateChange = onStateChange.bind(file, i);

        try {
            file.send();
        } catch (e) {
            finish(i, false);
        }
    }
}

Util.levenshteinDistance = function (a, b) {
    if (a.length == 0) return b.length;
    if (b.length == 0) return a.length;

    if (a.length > b.length) {
        var temp = a;
        a = b;
        b = temp;
    }

    var row = [];
    for (var k = 0; k <= a.length; k++) {
        row[k] = k;
    }

    for (var i = 1; i <= b.length; i++) {
        var prev = i;
        for (var j = 1; j <= a.length; j++) {
            var val = b.charAt(i - 1) == a.charAt(j - 1)
              ? row[j - 1]
              : Math.min(
                    row[j - 1] + 1,  // substitution
                    prev + 1,  // insertion
                    row[j] + 1  // deletion
                );
            row[j - 1] = prev;
            prev = val;
        }
        row[a.length] = prev;
    }
    return row[a.length];
}

Util.closestDamerauLevenshtein = function (query, candidates) {
  
    var size = query.length + 1;
    var rows = [
      new Int32Array(size),
      new Int32Array(size),
      new Int32Array(size),
    ];
  
    function dlDistance(a, b) {
        if (a.length == 0) return b.length;
        if (b.length == 0) return a.length;
        
        if (a.length < b.length) {
            var temp = a;
            a = b;
            b = temp;
        }
  
        for (var j = 0; j <=n; j++) {
            rows[1][j] = j;
        }
  
        for (var i = 1; i <= a.length; i++) {
            rows[2] = i;
            var ai = a.charCodeAt(i - 1);
            for (var j = 1; j <= n; j++) {
                var bj = b.charCodeAt(j - 1);
                var subCost = (ai === bj) ? 0 : 1; 
                var value = Math.min(
                  rows[1][j] + 1,   // deletion
                  rows[2][j-1] + 1,  // insertion
                  rows[1][j-1] + subCost  // substitution
                );
  
                // This handles the adjacent swap case, which DL treats as cost 1,
                // rather than the 2 in default Levenshtein (deletion + insertion (at shifted position))
                if (i > 1 && j > 1 && ai === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === bj) {
                    value = Math.min(value, rows[0][j - 2] + 1);
                }
                rows[2][j] = value;
            }
  
            // Rotate the three rows
            var temp = rows[0];
            rows[0] = rows[1];
            rows[1] = rows[2];
            rows[2] = temp;
        }
        return rows[1][b.length];
    }
  
    var closest = null;
    var minimumDistance = Infinity;
    var $enum1 = ss.enumerate(candidates);
    while ($enum1.moveNext()) {
        var candidate = $enum1.current;
        var dist = dlDistance(query, candidate);
        if (dist < minimumDistance) {
            minimumDistance = dist;
            closest = candidate;
        }
        if (dist === 0) {
            return [0, candidate];
        }
    }
    return [minimumDistance, closest];
};

var Util$ = {};

registerType("Util", [Util, Util$, null]);
