//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'allocate_section_dto.g.dart';

/// AllocateSectionDto
///
/// Properties:
/// * [intentId] - Idempotency key for this allocation
/// * [organizationId] - Leaf school of the offering
/// * [offeringId] - Published offering
/// * [studentId] - Learner being placed
/// * [sectionId] - Section of the offering
/// * [policyVersion] - Placement policy version the caller read; a changed policy refuses
@BuiltValue()
abstract class AllocateSectionDto
    implements Built<AllocateSectionDto, AllocateSectionDtoBuilder> {
  /// Idempotency key for this allocation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school of the offering
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Published offering
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Learner being placed
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Section of the offering
  @BuiltValueField(wireName: r'section_id')
  String get sectionId;

  /// Placement policy version the caller read; a changed policy refuses
  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  AllocateSectionDto._();

  factory AllocateSectionDto([void updates(AllocateSectionDtoBuilder b)]) =
      _$AllocateSectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AllocateSectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AllocateSectionDto> get serializer =>
      _$AllocateSectionDtoSerializer();
}

class _$AllocateSectionDtoSerializer
    implements PrimitiveSerializer<AllocateSectionDto> {
  @override
  final Iterable<Type> types = const [AllocateSectionDto, _$AllocateSectionDto];

  @override
  final String wireName = r'AllocateSectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AllocateSectionDto object, {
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
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'section_id';
    yield serializers.serialize(
      object.sectionId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AllocateSectionDto object, {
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
    required AllocateSectionDtoBuilder result,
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
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sectionId = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.policyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AllocateSectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AllocateSectionDtoBuilder();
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
