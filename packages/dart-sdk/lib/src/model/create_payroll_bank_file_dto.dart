//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_payroll_bank_file_dto.g.dart';

/// CreatePayrollBankFileDto
///
/// Properties:
/// * [periodId] - The approved payroll period a bank file is requested for
@BuiltValue()
abstract class CreatePayrollBankFileDto
    implements
        Built<CreatePayrollBankFileDto, CreatePayrollBankFileDtoBuilder> {
  /// The approved payroll period a bank file is requested for
  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  CreatePayrollBankFileDto._();

  factory CreatePayrollBankFileDto([
    void updates(CreatePayrollBankFileDtoBuilder b),
  ]) = _$CreatePayrollBankFileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePayrollBankFileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePayrollBankFileDto> get serializer =>
      _$CreatePayrollBankFileDtoSerializer();
}

class _$CreatePayrollBankFileDtoSerializer
    implements PrimitiveSerializer<CreatePayrollBankFileDto> {
  @override
  final Iterable<Type> types = const [
    CreatePayrollBankFileDto,
    _$CreatePayrollBankFileDto,
  ];

  @override
  final String wireName = r'CreatePayrollBankFileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePayrollBankFileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePayrollBankFileDto object, {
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
    required CreatePayrollBankFileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'period_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.periodId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePayrollBankFileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePayrollBankFileDtoBuilder();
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
