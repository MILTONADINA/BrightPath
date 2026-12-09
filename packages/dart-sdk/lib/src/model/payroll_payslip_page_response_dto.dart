//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payroll_payslip_list_item_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_payslip_page_response_dto.g.dart';

/// PayrollPayslipPageResponseDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [notice]
@BuiltValue()
abstract class PayrollPayslipPageResponseDto
    implements
        Built<
          PayrollPayslipPageResponseDto,
          PayrollPayslipPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<PayrollPayslipListItemResponseDto> get items;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'notice')
  String get notice;

  PayrollPayslipPageResponseDto._();

  factory PayrollPayslipPageResponseDto([
    void updates(PayrollPayslipPageResponseDtoBuilder b),
  ]) = _$PayrollPayslipPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollPayslipPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollPayslipPageResponseDto> get serializer =>
      _$PayrollPayslipPageResponseDtoSerializer();
}

class _$PayrollPayslipPageResponseDtoSerializer
    implements PrimitiveSerializer<PayrollPayslipPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollPayslipPageResponseDto,
    _$PayrollPayslipPageResponseDto,
  ];

  @override
  final String wireName = r'PayrollPayslipPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollPayslipPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(PayrollPayslipListItemResponseDto),
      ]),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notice';
    yield serializers.serialize(
      object.notice,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollPayslipPageResponseDto object, {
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
    required PayrollPayslipPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PayrollPayslipListItemResponseDto),
                    ]),
                  )
                  as BuiltList<PayrollPayslipListItemResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notice = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollPayslipPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollPayslipPageResponseDtoBuilder();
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
