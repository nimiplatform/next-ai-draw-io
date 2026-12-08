(function () {
    var p = Node.prototype
    var r = p.removeChild
    var i = p.insertBefore
    p.removeChild = function (c) {
        return c.parentNode === this ? r.apply(this, arguments) : c
    }
    p.insertBefore = function (n, b) {
        return !b || b.parentNode === this ? i.apply(this, arguments) : n
    }
})()
