//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_course_draft_view.g.dart';

/// UniversityTertiaryCourseDraftView
///
/// Properties:
/// * [status]
/// * [courseKey]
/// * [organizationId]
/// * [version]
@BuiltValue()
abstract class UniversityTertiaryCourseDraftView
    implements
        Built<
          UniversityTertiaryCourseDraftView,
          UniversityTertiaryCourseDraftViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiaryCourseDraftViewStatusEnum get status;
  // enum statusEnum {  applied,  replayed,  };

  @BuiltValueField(wireName: r'course_key')
  String get courseKey;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  int get version;

  UniversityTertiaryCourseDraftView._();

  factory UniversityTertiaryCourseDraftView([
    void updates(UniversityTertiaryCourseDraftViewBuilder b),
  ]) = _$UniversityTertiaryCourseDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryCourseDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryCourseDraftView> get serializer =>
      _$UniversityTertiaryCourseDraftViewSerializer();
}

class _$UniversityTertiaryCourseDraftViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryCourseDraftView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryCourseDraftView,
    _$UniversityTertiaryCourseDraftView,
  ];

  @override
  final String wireName = r'UniversityTertiaryCourseDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryCourseDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiaryCourseDraftViewStatusEnum,
      ),
    );
    yield r'course_key';
    yield serializers.serialize(
      object.courseKey,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryCourseDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UniversityTertiaryCourseDraftViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryCourseDraftViewStatusEnum,
                    ),
                  )
                  as UniversityTertiaryCourseDraftViewStatusEnum;
          result.status = valueDes;
          break;
        case r'course_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseKey = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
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
  UniversityTertiaryCourseDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryCourseDraftViewBuilder();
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

class UniversityTertiaryCourseDraftViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'applied')
  static const UniversityTertiaryCourseDraftViewStatusEnum applied =
      _$universityTertiaryCourseDraftViewStatusEnum_applied;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiaryCourseDraftViewStatusEnum replayed =
      _$universityTertiaryCourseDraftViewStatusEnum_replayed;

  static Serializer<UniversityTertiaryCourseDraftViewStatusEnum>
  get serializer => _$universityTertiaryCourseDraftViewStatusEnumSerializer;

  const UniversityTertiaryCourseDraftViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryCourseDraftViewStatusEnum> get values =>
      _$universityTertiaryCourseDraftViewStatusEnumValues;
  static UniversityTertiaryCourseDraftViewStatusEnum valueOf(String name) =>
      _$universityTertiaryCourseDraftViewStatusEnumValueOf(name);
}
