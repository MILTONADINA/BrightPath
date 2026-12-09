//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/staff_payroll_recovery_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_recovery_controller_instruction_states200_response.g.dart';

/// PayrollRecoveryControllerInstructionStates200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class PayrollRecoveryControllerInstructionStates200Response
    implements
        Built<
          PayrollRecoveryControllerInstructionStates200Response,
          PayrollRecoveryControllerInstructionStates200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  StaffPayrollRecoveryResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  PayrollRecoveryControllerInstructionStates200Response._();

  factory PayrollRecoveryControllerInstructionStates200Response([
    void updates(
      PayrollRecoveryControllerInstructionStates200ResponseBuilder b,
    ),
  ]) = _$PayrollRecoveryControllerInstructionStates200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    PayrollRecoveryControllerInstructionStates200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollRecoveryControllerInstructionStates200Response>
  get serializer =>
      _$PayrollRecoveryControllerInstructionStates200ResponseSerializer();
}

class _$PayrollRecoveryControllerInstructionStates200ResponseSerializer
    implements
        PrimitiveSerializer<
          PayrollRecoveryControllerInstructionStates200Response
        > {
  @override
  final Iterable<Type> types = const [
    PayrollRecoveryControllerInstructionStates200Response,
    _$PayrollRecoveryControllerInstructionStates200Response,
  ];

  @override
  final String wireName =
      r'PayrollRecoveryControllerInstructionStates200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollRecoveryControllerInstructionStates200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(StaffPayrollRecoveryResponseDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollRecoveryControllerInstructionStates200Response object, {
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
    required PayrollRecoveryControllerInstructionStates200ResponseBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollRecoveryResponseDto,
                    ),
                  )
                  as StaffPayrollRecoveryResponseDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollRecoveryControllerInstructionStates200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        PayrollRecoveryControllerInstructionStates200ResponseBuilder();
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
