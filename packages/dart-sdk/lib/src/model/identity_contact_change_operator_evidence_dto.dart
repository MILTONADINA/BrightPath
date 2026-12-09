//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_contact_change_operator_evidence_dto.g.dart';

/// IdentityContactChangeOperatorEvidenceDto
///
/// Properties:
/// * [callbackRef] - Opaque reference of the call-back to the number in the signed agreement (LB-06-F08)
@BuiltValue()
abstract class IdentityContactChangeOperatorEvidenceDto
    implements
        Built<
          IdentityContactChangeOperatorEvidenceDto,
          IdentityContactChangeOperatorEvidenceDtoBuilder
        > {
  /// Opaque reference of the call-back to the number in the signed agreement (LB-06-F08)
  @BuiltValueField(wireName: r'callback_ref')
  String get callbackRef;

  IdentityContactChangeOperatorEvidenceDto._();

  factory IdentityContactChangeOperatorEvidenceDto([
    void updates(IdentityContactChangeOperatorEvidenceDtoBuilder b),
  ]) = _$IdentityContactChangeOperatorEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityContactChangeOperatorEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityContactChangeOperatorEvidenceDto> get serializer =>
      _$IdentityContactChangeOperatorEvidenceDtoSerializer();
}

class _$IdentityContactChangeOperatorEvidenceDtoSerializer
    implements PrimitiveSerializer<IdentityContactChangeOperatorEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    IdentityContactChangeOperatorEvidenceDto,
    _$IdentityContactChangeOperatorEvidenceDto,
  ];

  @override
  final String wireName = r'IdentityContactChangeOperatorEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityContactChangeOperatorEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'callback_ref';
    yield serializers.serialize(
      object.callbackRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityContactChangeOperatorEvidenceDto object, {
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
    required IdentityContactChangeOperatorEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'callback_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.callbackRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityContactChangeOperatorEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityContactChangeOperatorEvidenceDtoBuilder();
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
