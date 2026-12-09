//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_ops_typed_reference_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_work_order_complete_dto.g.dart';

/// SecurityOpsWorkOrderCompleteDto
///
/// Properties:
/// * [intentId]
/// * [evidence]
@BuiltValue()
abstract class SecurityOpsWorkOrderCompleteDto
    implements
        Built<
          SecurityOpsWorkOrderCompleteDto,
          SecurityOpsWorkOrderCompleteDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'evidence')
  BuiltList<SecurityOpsTypedReferenceDto> get evidence;

  SecurityOpsWorkOrderCompleteDto._();

  factory SecurityOpsWorkOrderCompleteDto([
    void updates(SecurityOpsWorkOrderCompleteDtoBuilder b),
  ]) = _$SecurityOpsWorkOrderCompleteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsWorkOrderCompleteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsWorkOrderCompleteDto> get serializer =>
      _$SecurityOpsWorkOrderCompleteDtoSerializer();
}

class _$SecurityOpsWorkOrderCompleteDtoSerializer
    implements PrimitiveSerializer<SecurityOpsWorkOrderCompleteDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsWorkOrderCompleteDto,
    _$SecurityOpsWorkOrderCompleteDto,
  ];

  @override
  final String wireName = r'SecurityOpsWorkOrderCompleteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsWorkOrderCompleteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltList, [
        FullType(SecurityOpsTypedReferenceDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityOpsWorkOrderCompleteDto object, {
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
    required SecurityOpsWorkOrderCompleteDtoBuilder result,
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
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SecurityOpsTypedReferenceDto),
                    ]),
                  )
                  as BuiltList<SecurityOpsTypedReferenceDto>;
          result.evidence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityOpsWorkOrderCompleteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsWorkOrderCompleteDtoBuilder();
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
