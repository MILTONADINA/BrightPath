//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'progression_policy_approval_dto.g.dart';

/// ProgressionPolicyApprovalDto
///
/// Properties:
/// * [reasonRef]
/// * [evidenceRef]
/// * [provenanceRef]
/// * [intentId]
/// * [baseVersionId] - The approved version this one replaces; null when the school has none
@BuiltValue()
abstract class ProgressionPolicyApprovalDto
    implements
        Built<ProgressionPolicyApprovalDto,
            ProgressionPolicyApprovalDtoBuilder> {
  @BuiltValueField(wireName: r'reason_ref')
  String get reasonRef;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'provenance_ref')
  String get provenanceRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The approved version this one replaces; null when the school has none
  @BuiltValueField(wireName: r'base_version_id')
  String? get baseVersionId;

  ProgressionPolicyApprovalDto._();

  factory ProgressionPolicyApprovalDto(
          [void updates(ProgressionPolicyApprovalDtoBuilder b)]) =
      _$ProgressionPolicyApprovalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgressionPolicyApprovalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgressionPolicyApprovalDto> get serializer =>
      _$ProgressionPolicyApprovalDtoSerializer();
}

class _$ProgressionPolicyApprovalDtoSerializer
    implements PrimitiveSerializer<ProgressionPolicyApprovalDto> {
  @override
  final Iterable<Type> types = const [
    ProgressionPolicyApprovalDto,
    _$ProgressionPolicyApprovalDto
  ];

  @override
  final String wireName = r'ProgressionPolicyApprovalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgressionPolicyApprovalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason_ref';
    yield serializers.serialize(
      object.reasonRef,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'provenance_ref';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version_id';
    yield object.baseVersionId == null
        ? null
        : serializers.serialize(
            object.baseVersionId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgressionPolicyApprovalDto object, {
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
    required ProgressionPolicyApprovalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasonRef = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'provenance_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenanceRef = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'base_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.baseVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgressionPolicyApprovalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgressionPolicyApprovalDtoBuilder();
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
