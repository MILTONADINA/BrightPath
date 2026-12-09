//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_course_draft_version_dto.g.dart';

/// CreateCourseDraftVersionDto
///
/// Properties:
/// * [intentId] - Idempotency key for this draft intent
/// * [organizationId] - Leaf school owning the course
/// * [courseKey]
/// * [baseVersion] - Latest version the author read for this course key in this school (0 when none exists)
/// * [prerequisites] - Prerequisite course keys in the same school
/// * [corequisites] - Co-requisite course keys in the same school
/// * [equivalencies] - Equivalency course keys in the same school
/// * [loadUnits] - Exact load units keyed by load kind (for example credits, contact_hours); values are integers and carry no default
@BuiltValue()
abstract class CreateCourseDraftVersionDto
    implements
        Built<CreateCourseDraftVersionDto, CreateCourseDraftVersionDtoBuilder> {
  /// Idempotency key for this draft intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school owning the course
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'course_key')
  String get courseKey;

  /// Latest version the author read for this course key in this school (0 when none exists)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Prerequisite course keys in the same school
  @BuiltValueField(wireName: r'prerequisites')
  BuiltList<String>? get prerequisites;

  /// Co-requisite course keys in the same school
  @BuiltValueField(wireName: r'corequisites')
  BuiltList<String>? get corequisites;

  /// Equivalency course keys in the same school
  @BuiltValueField(wireName: r'equivalencies')
  BuiltList<String>? get equivalencies;

  /// Exact load units keyed by load kind (for example credits, contact_hours); values are integers and carry no default
  @BuiltValueField(wireName: r'load_units')
  JsonObject get loadUnits;

  CreateCourseDraftVersionDto._();

  factory CreateCourseDraftVersionDto([
    void updates(CreateCourseDraftVersionDtoBuilder b),
  ]) = _$CreateCourseDraftVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCourseDraftVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCourseDraftVersionDto> get serializer =>
      _$CreateCourseDraftVersionDtoSerializer();
}

class _$CreateCourseDraftVersionDtoSerializer
    implements PrimitiveSerializer<CreateCourseDraftVersionDto> {
  @override
  final Iterable<Type> types = const [
    CreateCourseDraftVersionDto,
    _$CreateCourseDraftVersionDto,
  ];

  @override
  final String wireName = r'CreateCourseDraftVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCourseDraftVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'course_key';
    yield serializers.serialize(
      object.courseKey,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    if (object.prerequisites != null) {
      yield r'prerequisites';
      yield serializers.serialize(
        object.prerequisites,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.corequisites != null) {
      yield r'corequisites';
      yield serializers.serialize(
        object.corequisites,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.equivalencies != null) {
      yield r'equivalencies';
      yield serializers.serialize(
        object.equivalencies,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'load_units';
    yield serializers.serialize(
      object.loadUnits,
      specifiedType: const FullType(JsonObject),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCourseDraftVersionDto object, {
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
    required CreateCourseDraftVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'course_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseKey = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'prerequisites':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.prerequisites.replace(valueDes);
          break;
        case r'corequisites':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.corequisites.replace(valueDes);
          break;
        case r'equivalencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.equivalencies.replace(valueDes);
          break;
        case r'load_units':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.loadUnits = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCourseDraftVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCourseDraftVersionDtoBuilder();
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
