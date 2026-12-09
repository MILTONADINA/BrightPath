//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'medication_safety_check_dto.g.dart';

/// MedicationSafetyCheckDto
///
/// Properties:
/// * [checkCode] - Configured check code
/// * [passed] - True only when the check was confirmed
@BuiltValue()
abstract class MedicationSafetyCheckDto
    implements
        Built<MedicationSafetyCheckDto, MedicationSafetyCheckDtoBuilder> {
  /// Configured check code
  @BuiltValueField(wireName: r'check_code')
  String get checkCode;

  /// True only when the check was confirmed
  @BuiltValueField(wireName: r'passed')
  bool get passed;

  MedicationSafetyCheckDto._();

  factory MedicationSafetyCheckDto([
    void updates(MedicationSafetyCheckDtoBuilder b),
  ]) = _$MedicationSafetyCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MedicationSafetyCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MedicationSafetyCheckDto> get serializer =>
      _$MedicationSafetyCheckDtoSerializer();
}

class _$MedicationSafetyCheckDtoSerializer
    implements PrimitiveSerializer<MedicationSafetyCheckDto> {
  @override
  final Iterable<Type> types = const [
    MedicationSafetyCheckDto,
    _$MedicationSafetyCheckDto,
  ];

  @override
  final String wireName = r'MedicationSafetyCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MedicationSafetyCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'check_code';
    yield serializers.serialize(
      object.checkCode,
      specifiedType: const FullType(String),
    );
    yield r'passed';
    yield serializers.serialize(
      object.passed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MedicationSafetyCheckDto object, {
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
    required MedicationSafetyCheckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'check_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checkCode = valueDes;
          break;
        case r'passed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.passed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MedicationSafetyCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MedicationSafetyCheckDtoBuilder();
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
