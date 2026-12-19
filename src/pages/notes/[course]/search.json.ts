import { courses, nodesOf, type CourseId } from '../../../notes/shared/courses';

export const getStaticPaths = () => Object.keys(courses).map((course) => ({ params: { course } }));

export const GET = ({ params }: { params: { course: CourseId } }) =>
	new Response(JSON.stringify(nodesOf(params.course)), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
