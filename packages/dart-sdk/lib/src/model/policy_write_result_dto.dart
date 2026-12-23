//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/policy_receipt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'policy_write_result_dto.g.dart';

/// PolicyWriteResultDto
///
/// Properties:
/// * [replayed]
/// * [receipt]
@BuiltValue()
abstract class PolicyWriteResultDto
    implements Built<PolicyWriteResultDto, PolicyWriteResultDtoBuilder> {
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'receipt')
  PolicyReceiptDto get receipt;

  PolicyWriteResultDto._();

  factory PolicyWriteResultDto([void updates(PolicyWriteResultDtoBuilder b)]) =
      _$PolicyWriteResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PolicyWriteResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PolicyWriteResultDto> get serializer =>
      _$PolicyWriteResultDtoSerializer();
}

class _$PolicyWriteResultDtoSerializer
    implements PrimitiveSerializer<PolicyWriteResultDto> {
  @override
  final Iterable<Type> types = const [
    PolicyWriteResultDto,
    _$PolicyWriteResultDto
  ];

  @override
  final String wireName = r'PolicyWriteResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PolicyWriteResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'receipt';
    yield serializers.serialize(
      object.receipt,
      specifiedType: const FullType(PolicyReceiptDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PolicyWriteResultDto object, {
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
    required PolicyWriteResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        case r'receipt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PolicyReceiptDto),
          ) as PolicyReceiptDto;
          result.receipt.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PolicyWriteResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PolicyWriteResultDtoBuilder();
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
