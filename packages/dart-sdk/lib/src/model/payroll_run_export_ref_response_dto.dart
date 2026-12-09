//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_run_export_ref_response_dto.g.dart';

/// PayrollRunExportRefResponseDto
///
/// Properties:
/// * [exportId]
/// * [purpose]
/// * [contentDigest]
/// * [employeeCount]
@BuiltValue()
abstract class PayrollRunExportRefResponseDto
    implements
        Built<
          PayrollRunExportRefResponseDto,
          PayrollRunExportRefResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'exportId')
  String get exportId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'contentDigest')
  String get contentDigest;

  @BuiltValueField(wireName: r'employeeCount')
  num get employeeCount;

  PayrollRunExportRefResponseDto._();

  factory PayrollRunExportRefResponseDto([
    void updates(PayrollRunExportRefResponseDtoBuilder b),
  ]) = _$PayrollRunExportRefResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollRunExportRefResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollRunExportRefResponseDto> get serializer =>
      _$PayrollRunExportRefResponseDtoSerializer();
}

class _$PayrollRunExportRefResponseDtoSerializer
    implements PrimitiveSerializer<PayrollRunExportRefResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollRunExportRefResponseDto,
    _$PayrollRunExportRefResponseDto,
  ];

  @override
  final String wireName = r'PayrollRunExportRefResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollRunExportRefResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exportId';
    yield serializers.serialize(
      object.exportId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'contentDigest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'employeeCount';
    yield serializers.serialize(
      object.employeeCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollRunExportRefResponseDto object, {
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
    required PayrollRunExportRefResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exportId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exportId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'contentDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'employeeCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.employeeCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollRunExportRefResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollRunExportRefResponseDtoBuilder();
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
