import {expansionTankSpecs} from '../expansion-tanks.mjs';
const lessons=[
  {title:'Locate the exchangers',text:'The three exchangers sit in the upper frame. Rotate the CDU to see how they sit above the pumps and connect to the pipework.'},
  {title:'Follow the two streams',text:'IT return starts at the upper right and primary water starts at the lower right. Each stream crosses its channel, turns at the end and continues in the opposite direction through its next channel.'},
  {title:'Heat crosses the plates',text:'IT return cools from orange to gold. Primary water warms from blue to light blue. Each stream keeps its temperature colour through the turn and changes gradually along the next channel.'}
];
const pumpLessons=[
  {title:'Locate the installed pumps',text:'Two horizontal pumps sit on the lower frame. Select a pump, then open its section to inspect the mechanism in place.'},
  {title:'Inspect the pump head',text:'The opening reveals the impeller, shaft and inner passage inside the installed pump. Suction and discharge stay connected to the CDU pipework.'},
  {title:'Follow water through the pump',text:'Water enters along the shaft axis and moves outward between the rotating vanes. The volute collects the flow and carries it into the upward discharge.'}
];
const filterLessons = {
  bank: [
    {title:'Locate the four-filter bank',text:'Four angle filters sit below the exchangers. They share an inlet manifold from the pumps and an outlet manifold to the exchangers. Select 1–4 to inspect each installed filter.'},
    {title:'Inspect the angle filter',text:'The casing window follows your view around the cylindrical screen. The axial inlet connects to the front manifold; the side outlet turns upward toward the exchangers. The other three filters stay assembled.'},
    {title:'Follow water through the screen',text:'Water enters the basket axially, crosses the screen and collects in the surrounding passage. The side outlet carries it upward toward the exchangers. Orange follows the secondary circuit.'}
  ],
  y: [
    {title:'Locate the Y-strainer',text:'The Y-strainer is installed on the primary circuit at the side of the CDU. Its screen occupies the diagonal branch between the upper inlet and lower outlet.'},
    {title:'Inspect the Y-strainer',text:'The opening reveals the perforated basket inside the diagonal branch. The upper and lower connections remain attached, and the end cover stays in its installed position.'},
    {title:'Follow the primary water',text:'Blue water arrives through the upper connection, enters the angled basket and passes through its screen. It collects in the surrounding passage and leaves through the lower connection. The moving highlights show the flow direction.'}
  ]
};

export function componentView(state){return {
    overview: { name:'System overview', title:'CDU system overview', id:'overview', section:'', checked:false, angles:['overview','service','ports','rear'],
      description:'Assembly shows the exchanger, filter bank and pump together. Switch to Rear for the Y-strainer and expansion tanks.',
      footer:'Cutaways and fluid motion illustrate how the installed components work. The three expansion tanks are exterior reconstructions.',
      aria:'Assembled CDU with independently selectable exchanger, pump, filter, pipe and tank label effects.' },
    exchanger: {name:'Plate heat exchanger',title:'Heat transfer inside the CDU',id:'plate-heat-exchanger',section:'Thermal section',checked:state.xray,angles:['iso','service','ports','rear'],
      description:'Select a pipe to show its flow. Select it again to hide the flow. In the Ports view, the primary connections are on the left and the secondary connections are on the right.',
      footer:'The supplied CDU model defines the pipe routes and port positions. The S-shaped section and operating values illustrate the flow.',
      aria:'Complete assembled CDU with flow and heat animation in the installed exchangers.'},
    pump: {name:'Pump',title:'Inside the CDU pump',id:'pump',section:'Pump section',checked:state.pumpSection,angles:['pump','pump-detail','iso','rear'],
      description:'Select Flow and press Play to follow water through the installed pump. Pump detail brings the mechanism closer; Assembly restores the complete CDU.',
      footer:'The supplied CDU CAD defines the housing and installation. The internal geometry and slowed playback illustrate the pump mechanism.',
      aria:'Complete CDU with a cutaway, rotating impeller and flowing water in the selected installed pump.'},
    filters: {name:'Filters',title:'Inside the CDU filters',id:'filters',section:'Filter section',checked:state.filterSection,angles:['filters','filter-detail','iso','rear'],
      description:'Select Flow and press Play to follow water through the installed filter. Filter detail brings the screen closer; Assembly restores the complete CDU.',
      footer:'Filter housings and installation positions come from the supplied CDU CAD. Screens are simplified, and fluid motion illustrates the filtration path.',
      aria:'Complete CDU with flowing water through the screen in the selected installed angle filter or Y-strainer.'},
    tanks: {name:'Expansion tanks',title:'Expansion tanks in the CDU',id:'expansion-tanks',section:'Exterior review',checked:false,angles:['tanks','tank-detail','iso','rear'],
      description:'Select a capacity to inspect the vessel in place. Assembly restores the complete CDU. Drag to rotate and check the installation.',
      footer:'The three vessels are exterior reconstructions from the supplied image. Capacities follow its labels; dimensions and mounting details are approximate. The original CDU parts retain their positions.',
      aria:'Complete assembled CDU with two vertical expansion tanks on bottom trays and a horizontal cylindrical reservoir. Exterior review, paused.'}
  }[state.component];}
export function lessonView(s){return s.component==='overview'?{title:'',text:''}:s.component==='pump'?pumpLessons[s.pumpLesson]:s.component==='filters'?filterLessons[s.filter===4?'y':'bank'][s.filterLesson]:s.component==='tanks'?{title:expansionTankSpecs[s.tank]?.name??'Three reference vessels',text:expansionTankSpecs[s.tank]?.text??'Two vertical vessels stand on bottom support trays. The 5 gal reservoir is a horizontal cylindrical tank above the pumps. Select a capacity to inspect its installed shape and supports.'}:lessons[s.lesson];}
