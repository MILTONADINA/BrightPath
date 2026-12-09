//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_instructions_created_response_dto.g.dart';

/// StaffPayrollInstructionsCreatedResponseDto
///
/// Properties:
/// * [created] - Instructions created by this intent
/// * [instructions] - Instructions held by the run
@BuiltValue()
abstract class StaffPayrollInstructionsCreatedResponseDto
    implements
        Built<
          StaffPayrollInstructionsCreatedResponseDto,
          StaffPayrollInstructionsCreatedResponseDtoBuilder
        > {
  /// Instructions created by this intent
  @BuiltValueField(wireName: r'created')
  num get created;

  /// Instructions held by the run
  @BuiltValueField(wireName: r'instructions')
  num get instructions;

  StaffPayrollInstructionsCreatedResponseDto._();

  factory StaffPayrollInstructionsCreatedResponseDto([
    void updates(StaffPayrollInstructionsCreatedResponseDtoBuilder b),
  ]) = _$StaffPayrollInstructionsCreatedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollInstructionsCreatedResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollInstructionsCreatedResponseDto>
  get serializer => _$StaffPayrollInstructionsCreatedResponseDtoSerializer();
}

class _$StaffPayrollInstructionsCreatedResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollInstructionsCreatedResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollInstructionsCreatedResponseDto,
    _$StaffPayrollInstructionsCreatedResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollInstructionsCreatedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollInstructionsCreatedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'created';
    yield serializers.serialize(
      object.created,
      specifiedType: const FullType(num),
    );
    yield r'instructions';
    yield serializers.serialize(
      object.instructions,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollInstructionsCreatedResponseDto object, {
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
    required StaffPayrollInstructionsCreatedResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'created':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.created = valueDes;
          break;
        case r'instructions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.instructions = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollInstructionsCreatedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollInstructionsCreatedResponseDtoBuilder();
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
