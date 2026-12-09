//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_transfer_effect_dto.dart';
import 'package:brightpath_api/src/model/employment_transfer_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_transfer_result_dto.g.dart';

/// EmploymentTransferResultDto
///
/// Properties:
/// * [transfer]
/// * [effect]
@BuiltValue()
abstract class EmploymentTransferResultDto
    implements
        Built<EmploymentTransferResultDto, EmploymentTransferResultDtoBuilder> {
  @BuiltValueField(wireName: r'transfer')
  EmploymentTransferRowDto get transfer;

  @BuiltValueField(wireName: r'effect')
  EmploymentTransferEffectDto get effect;

  EmploymentTransferResultDto._();

  factory EmploymentTransferResultDto([
    void updates(EmploymentTransferResultDtoBuilder b),
  ]) = _$EmploymentTransferResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentTransferResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentTransferResultDto> get serializer =>
      _$EmploymentTransferResultDtoSerializer();
}

class _$EmploymentTransferResultDtoSerializer
    implements PrimitiveSerializer<EmploymentTransferResultDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentTransferResultDto,
    _$EmploymentTransferResultDto,
  ];

  @override
  final String wireName = r'EmploymentTransferResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentTransferResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'transfer';
    yield serializers.serialize(
      object.transfer,
      specifiedType: const FullType(EmploymentTransferRowDto),
    );
    yield r'effect';
    yield serializers.serialize(
      object.effect,
      specifiedType: const FullType(EmploymentTransferEffectDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentTransferResultDto object, {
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
    required EmploymentTransferResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'transfer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(EmploymentTransferRowDto),
                  )
                  as EmploymentTransferRowDto;
          result.transfer.replace(valueDes);
          break;
        case r'effect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(EmploymentTransferEffectDto),
                  )
                  as EmploymentTransferEffectDto;
          result.effect.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentTransferResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentTransferResultDtoBuilder();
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
