//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_catalogue_course_view.g.dart';

/// CourseCatalogueCourseView
///
/// Properties:
/// * [id]
/// * [departmentId]
/// * [code]
/// * [name]
/// * [description]
/// * [credits]
/// * [lectureHours]
/// * [labHours]
/// * [tutorialHours]
/// * [state]
/// * [version]
@BuiltValue()
abstract class CourseCatalogueCourseView
    implements
        Built<CourseCatalogueCourseView, CourseCatalogueCourseViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'department_id')
  String get departmentId;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'credits')
  num get credits;

  @BuiltValueField(wireName: r'lecture_hours')
  num get lectureHours;

  @BuiltValueField(wireName: r'lab_hours')
  num get labHours;

  @BuiltValueField(wireName: r'tutorial_hours')
  num get tutorialHours;

  @BuiltValueField(wireName: r'state')
  CourseCatalogueCourseViewStateEnum get state;
  // enum stateEnum {  published,  retired,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  CourseCatalogueCourseView._();

  factory CourseCatalogueCourseView(
          [void updates(CourseCatalogueCourseViewBuilder b)]) =
      _$CourseCatalogueCourseView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseCatalogueCourseViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseCatalogueCourseView> get serializer =>
      _$CourseCatalogueCourseViewSerializer();
}

class _$CourseCatalogueCourseViewSerializer
    implements PrimitiveSerializer<CourseCatalogueCourseView> {
  @override
  final Iterable<Type> types = const [
    CourseCatalogueCourseView,
    _$CourseCatalogueCourseView
  ];

  @override
  final String wireName = r'CourseCatalogueCourseView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseCatalogueCourseView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'department_id';
    yield serializers.serialize(
      object.departmentId,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'credits';
    yield serializers.serialize(
      object.credits,
      specifiedType: const FullType(num),
    );
    yield r'lecture_hours';
    yield serializers.serialize(
      object.lectureHours,
      specifiedType: const FullType(num),
    );
    yield r'lab_hours';
    yield serializers.serialize(
      object.labHours,
      specifiedType: const FullType(num),
    );
    yield r'tutorial_hours';
    yield serializers.serialize(
      object.tutorialHours,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(CourseCatalogueCourseViewStateEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseCatalogueCourseView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CourseCatalogueCourseViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'department_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.departmentId = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'credits':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.credits = valueDes;
          break;
        case r'lecture_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.lectureHours = valueDes;
          break;
        case r'lab_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.labHours = valueDes;
          break;
        case r'tutorial_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.tutorialHours = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CourseCatalogueCourseViewStateEnum),
          ) as CourseCatalogueCourseViewStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseCatalogueCourseView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseCatalogueCourseViewBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class CourseCatalogueCourseViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const CourseCatalogueCourseViewStateEnum published =
      _$courseCatalogueCourseViewStateEnum_published;
  @BuiltValueEnumConst(wireName: r'retired')
  static const CourseCatalogueCourseViewStateEnum retired =
      _$courseCatalogueCourseViewStateEnum_retired;

  static Serializer<CourseCatalogueCourseViewStateEnum> get serializer =>
      _$courseCatalogueCourseViewStateEnumSerializer;

  const CourseCatalogueCourseViewStateEnum._(String name) : super(name);

  static BuiltSet<CourseCatalogueCourseViewStateEnum> get values =>
      _$courseCatalogueCourseViewStateEnumValues;
  static CourseCatalogueCourseViewStateEnum valueOf(String name) =>
      _$courseCatalogueCourseViewStateEnumValueOf(name);
}
