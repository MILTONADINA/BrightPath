//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'mark_installment_paid_dto.g.dart';

/// MarkInstallmentPaidDto
///
/// Properties:
/// * [status] - Target installment status
@BuiltValue()
abstract class MarkInstallmentPaidDto
    implements Built<MarkInstallmentPaidDto, MarkInstallmentPaidDtoBuilder> {
  /// Target installment status
  @BuiltValueField(wireName: r'status')
  MarkInstallmentPaidDtoStatusEnum get status;
  // enum statusEnum {  paid,  };

  MarkInstallmentPaidDto._();

  factory MarkInstallmentPaidDto([
    void updates(MarkInstallmentPaidDtoBuilder b),
  ]) = _$MarkInstallmentPaidDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MarkInstallmentPaidDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MarkInstallmentPaidDto> get serializer =>
      _$MarkInstallmentPaidDtoSerializer();
}

class _$MarkInstallmentPaidDtoSerializer
    implements PrimitiveSerializer<MarkInstallmentPaidDto> {
  @override
  final Iterable<Type> types = const [
    MarkInstallmentPaidDto,
    _$MarkInstallmentPaidDto,
  ];

  @override
  final String wireName = r'MarkInstallmentPaidDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MarkInstallmentPaidDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(MarkInstallmentPaidDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MarkInstallmentPaidDto object, {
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
    required MarkInstallmentPaidDtoBuilder result,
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
                      MarkInstallmentPaidDtoStatusEnum,
                    ),
                  )
                  as MarkInstallmentPaidDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MarkInstallmentPaidDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MarkInstallmentPaidDtoBuilder();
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

class MarkInstallmentPaidDtoStatusEnum extends EnumClass {
  /// Target installment status
  @BuiltValueEnumConst(wireName: r'paid')
  static const MarkInstallmentPaidDtoStatusEnum paid =
      _$markInstallmentPaidDtoStatusEnum_paid;

  static Serializer<MarkInstallmentPaidDtoStatusEnum> get serializer =>
      _$markInstallmentPaidDtoStatusEnumSerializer;

  const MarkInstallmentPaidDtoStatusEnum._(String name) : super(name);

  static BuiltSet<MarkInstallmentPaidDtoStatusEnum> get values =>
      _$markInstallmentPaidDtoStatusEnumValues;
  static MarkInstallmentPaidDtoStatusEnum valueOf(String name) =>
      _$markInstallmentPaidDtoStatusEnumValueOf(name);
}
