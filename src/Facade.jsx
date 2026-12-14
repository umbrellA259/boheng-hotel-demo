export function Facade(){
  const floors = Array.from({length:7},(_,index)=>index)
  function wing(xStart,top,width,slant,columns,levels,step){
    const point=(column,row)=>[xStart+width*column/columns,top+slant*column/columns+row*step]
    return <g><polygon points={[point(0,0),point(columns,0),point(columns,levels),point(0,levels)].join(' ')} fill="#144a45"/>
      {floors.slice(0,levels).map(row=><g key={row}><polyline points={[point(0,row),point(columns,row)].join(' ')} strokeWidth="1.3"/>
        {Array.from({length:columns},(_,column)=><g key={column}><polygon points={[point(column+0.12,row+0.17),point(column+0.85,row+0.17),point(column+0.85,row+0.91),point(column+0.12,row+0.91)].join(' ')} fill={(row+column*4)%9===0?'#daae70':'none'} fillOpacity=".36"/><polyline points={[point(column+0.49,row+0.17),point(column+0.49,row+0.91)].join(' ')}/></g>)}
        <polyline strokeWidth=".7" points={[point(0,row+0.66),point(columns,row+0.66)].join(' ')}/></g>)}
      <polyline strokeWidth="1.15" points={[point(0,0),point(0,-.22),point(columns,-.22),point(columns,0)].join(' ')}/></g>
  }
  return <svg className="facade" viewBox="0 0 480 192" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><g fill="none" stroke="#a2cebb" strokeWidth=".65"><circle cx="327" cy="93" r="80" stroke="#d5b988" strokeDasharray="2 3"/><path d="M45 139 173 82 373 107 475 62M36 146 464 28M180 33V184M311 4v181M391 42v143" opacity=".38"/><path d="M323 18h-70m12 6h-23m154 16h58m-24-7h41" opacity=".6"/>
    {wing(311,29,80,31,5,7,24)}{wing(180,71,131,-42,6,7,24)}{wing(390,98,91,24,6,5,22)}{wing(55,139,112,-32,6,4,22)}{wing(167,107,59,17,3,4,22)}{wing(226,124,82,-19,4,4,22)}{wing(308,105,74,20,4,4,22)}
    <path d="m284 33 27-9 81 31M122 119V94l17-6 23 8v10m195-68v-9l-23-10-19 5M170 182l142-31 98 22v6l-98-21-142 32z" fill="#144a45"/>
    {[28,44,68,104,412,434,445,473].map((base,index)=><g key={base} transform={'translate('+base+' '+(165+index%3*12)+')'}><path d="M0 27v-40m-8 6L0 5l8-13m-20 9 12 11L12 0"/><path d="M0 15C-18 13-19-1-12-6c-3-10 5-11 6-17 3-11 12-9 14 3 10 4 6 13 9 18 3 10-6 15-17 17Z"/></g>)}</g></svg>
}
