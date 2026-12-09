//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_projection_conflict_dto.g.dart';

/// TimetableProjectionConflictDto
///
/// Properties:
/// * [kind]
/// * [publishedPolicyVersionId] - Policy conflicts only: the policy the version was published under
/// * [currentPolicyVersionId] - Policy conflicts only: the policy now in force
@BuiltValue()
abstract class TimetableProjectionConflictDto
    implements
        Built<
          TimetableProjectionConflictDto,
          TimetableProjectionConflictDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  TimetableProjectionConflictDtoKindEnum get kind;
  // enum kindEnum {  allocation_policy,  policy_version,  section_version,  };

  /// Policy conflicts only: the policy the version was published under
  @BuiltValueField(wireName: r'published_policy_version_id')
  String? get publishedPolicyVersionId;

  /// Policy conflicts only: the policy now in force
  @BuiltValueField(wireName: r'current_policy_version_id')
  String? get currentPolicyVersionId;

  TimetableProjectionConflictDto._();

  factory TimetableProjectionConflictDto([
    void updates(TimetableProjectionConflictDtoBuilder b),
  ]) = _$TimetableProjectionConflictDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableProjectionConflictDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableProjectionConflictDto> get serializer =>
      _$TimetableProjectionConflictDtoSerializer();
}

class _$TimetableProjectionConflictDtoSerializer
    implements PrimitiveSerializer<TimetableProjectionConflictDto> {
  @override
  final Iterable<Type> types = const [
    TimetableProjectionConflictDto,
    _$TimetableProjectionConflictDto,
  ];

  @override
  final String wireName = r'TimetableProjectionConflictDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableProjectionConflictDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TimetableProjectionConflictDtoKindEnum),
    );
    if (object.publishedPolicyVersionId != null) {
      yield r'published_policy_version_id';
      yield serializers.serialize(
        object.publishedPolicyVersionId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.currentPolicyVersionId != null) {
      yield r'current_policy_version_id';
      yield serializers.serialize(
        object.currentPolicyVersionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableProjectionConflictDto object, {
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
    required TimetableProjectionConflictDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableProjectionConflictDtoKindEnum,
                    ),
                  )
                  as TimetableProjectionConflictDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'published_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishedPolicyVersionId = valueDes;
          break;
        case r'current_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentPolicyVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableProjectionConflictDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableProjectionConflictDtoBuilder();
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

class TimetableProjectionConflictDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'allocation_policy')
  static const TimetableProjectionConflictDtoKindEnum allocationPolicy =
      _$timetableProjectionConflictDtoKindEnum_allocationPolicy;
  @BuiltValueEnumConst(wireName: r'policy_version')
  static const TimetableProjectionConflictDtoKindEnum policyVersion =
      _$timetableProjectionConflictDtoKindEnum_policyVersion;
  @BuiltValueEnumConst(wireName: r'section_version')
  static const TimetableProjectionConflictDtoKindEnum sectionVersion =
      _$timetableProjectionConflictDtoKindEnum_sectionVersion;

  static Serializer<TimetableProjectionConflictDtoKindEnum> get serializer =>
      _$timetableProjectionConflictDtoKindEnumSerializer;

  const TimetableProjectionConflictDtoKindEnum._(String name) : super(name);

  static BuiltSet<TimetableProjectionConflictDtoKindEnum> get values =>
      _$timetableProjectionConflictDtoKindEnumValues;
  static TimetableProjectionConflictDtoKindEnum valueOf(String name) =>
      _$timetableProjectionConflictDtoKindEnumValueOf(name);
}
