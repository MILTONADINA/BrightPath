//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'financial_student_profile_response_dto.g.dart';

/// FinancialStudentProfileResponseDto
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class FinancialStudentProfileResponseDto
    implements
        Built<
          FinancialStudentProfileResponseDto,
          FinancialStudentProfileResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'full_name')
  JsonObject? get fullName;

  FinancialStudentProfileResponseDto._();

  factory FinancialStudentProfileResponseDto([
    void updates(FinancialStudentProfileResponseDtoBuilder b),
  ]) = _$FinancialStudentProfileResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinancialStudentProfileResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinancialStudentProfileResponseDto> get serializer =>
      _$FinancialStudentProfileResponseDtoSerializer();
}

class _$FinancialStudentProfileResponseDtoSerializer
    implements PrimitiveSerializer<FinancialStudentProfileResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinancialStudentProfileResponseDto,
    _$FinancialStudentProfileResponseDto,
  ];

  @override
  final String wireName = r'FinancialStudentProfileResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinancialStudentProfileResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(JsonObject),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinancialStudentProfileResponseDto object, {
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
    required FinancialStudentProfileResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinancialStudentProfileResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinancialStudentProfileResponseDtoBuilder();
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
