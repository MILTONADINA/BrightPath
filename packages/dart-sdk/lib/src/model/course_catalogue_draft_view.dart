//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_catalogue_draft_view.g.dart';

/// CourseCatalogueDraftView
///
/// Properties:
/// * [id]
/// * [courseId]
/// * [departmentId]
/// * [version]
/// * [state]
/// * [revision]
/// * [code]
/// * [name]
/// * [description]
/// * [credits]
/// * [lectureHours]
/// * [labHours]
/// * [tutorialHours]
/// * [writtenByMe] - The caller wrote or edited this draft
/// * [canDiscard] - The caller began this open first version
@BuiltValue()
abstract class CourseCatalogueDraftView
    implements
        Built<CourseCatalogueDraftView, CourseCatalogueDraftViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'course_id')
  String get courseId;

  @BuiltValueField(wireName: r'department_id')
  String get departmentId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  CourseCatalogueDraftViewStateEnum get state;
  // enum stateEnum {  draft,  published,  };

  @BuiltValueField(wireName: r'revision')
  num get revision;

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

  /// The caller wrote or edited this draft
  @BuiltValueField(wireName: r'written_by_me')
  bool get writtenByMe;

  /// The caller began this open first version
  @BuiltValueField(wireName: r'can_discard')
  bool get canDiscard;

  CourseCatalogueDraftView._();

  factory CourseCatalogueDraftView(
          [void updates(CourseCatalogueDraftViewBuilder b)]) =
      _$CourseCatalogueDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseCatalogueDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseCatalogueDraftView> get serializer =>
      _$CourseCatalogueDraftViewSerializer();
}

class _$CourseCatalogueDraftViewSerializer
    implements PrimitiveSerializer<CourseCatalogueDraftView> {
  @override
  final Iterable<Type> types = const [
    CourseCatalogueDraftView,
    _$CourseCatalogueDraftView
  ];

  @override
  final String wireName = r'CourseCatalogueDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseCatalogueDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'course_id';
    yield serializers.serialize(
      object.courseId,
      specifiedType: const FullType(String),
    );
    yield r'department_id';
    yield serializers.serialize(
      object.departmentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(CourseCatalogueDraftViewStateEnum),
    );
    yield r'revision';
    yield serializers.serialize(
      object.revision,
      specifiedType: const FullType(num),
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
    yield r'written_by_me';
    yield serializers.serialize(
      object.writtenByMe,
      specifiedType: const FullType(bool),
    );
    yield r'can_discard';
    yield serializers.serialize(
      object.canDiscard,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseCatalogueDraftView object, {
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
    required CourseCatalogueDraftViewBuilder result,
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
        case r'course_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.courseId = valueDes;
          break;
        case r'department_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.departmentId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CourseCatalogueDraftViewStateEnum),
          ) as CourseCatalogueDraftViewStateEnum;
          result.state = valueDes;
          break;
        case r'revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.revision = valueDes;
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
        case r'written_by_me':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.writtenByMe = valueDes;
          break;
        case r'can_discard':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canDiscard = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseCatalogueDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseCatalogueDraftViewBuilder();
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

class CourseCatalogueDraftViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const CourseCatalogueDraftViewStateEnum draft =
      _$courseCatalogueDraftViewStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const CourseCatalogueDraftViewStateEnum published =
      _$courseCatalogueDraftViewStateEnum_published;

  static Serializer<CourseCatalogueDraftViewStateEnum> get serializer =>
      _$courseCatalogueDraftViewStateEnumSerializer;

  const CourseCatalogueDraftViewStateEnum._(String name) : super(name);

  static BuiltSet<CourseCatalogueDraftViewStateEnum> get values =>
      _$courseCatalogueDraftViewStateEnumValues;
  static CourseCatalogueDraftViewStateEnum valueOf(String name) =>
      _$courseCatalogueDraftViewStateEnumValueOf(name);
}
